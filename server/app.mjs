/* =========================================================
   Quartz HTTP 服务
   - 托管 index.html / js / styles 等静态资源
   - 提供 /api/usage 与 /api/chat
   - API Key 只在服务端读取，浏览器永远拿不到
   ========================================================= */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { createChatCompletion, DeepSeekError } from './deepseek.mjs';
import { createQuotaStore } from './quota.mjs';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  createLoginLimiter,
  createSessionCookie,
  createSessionStore,
  parseCookies,
  verifySecret
} from './auth.mjs';

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp'
};

const SECURITY_HEADERS = {
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff'
};

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

function normalizeIp(address) {
  return String(address ?? 'unknown').replace(/^::ffff:/, '');
}

function getClientIp(request, trustProxy) {
  if (trustProxy) {
    const forwarded = request.headers['x-forwarded-for'];
    const first = Array.isArray(forwarded) ? forwarded[0] : String(forwarded ?? '').split(',')[0];
    if (first?.trim()) return normalizeIp(first.trim());

    const realIp = request.headers['x-real-ip'];
    if (typeof realIp === 'string' && realIp.trim()) return normalizeIp(realIp.trim());
  }

  return normalizeIp(request.socket.remoteAddress);
}

function isSecureRequest(request, config) {
  if (config.auth.cookieSecure) return true;

  if (config.trustProxy) {
    const forwardedProto = String(request.headers['x-forwarded-proto'] ?? '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (forwardedProto === 'https') return true;
  }

  return Boolean(request.socket.encrypted);
}

function getSessionToken(request) {
  return parseCookies(request.headers.cookie)[SESSION_COOKIE_NAME] ?? '';
}

function corsHeaders(request, config) {
  const origin = request.headers.origin;
  if (!origin || !config.allowedOrigins.length) return {};

  const wildcard = config.allowedOrigins.includes('*');
  if (!wildcard && !config.allowedOrigins.includes(origin)) return {};

  return {
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Origin': wildcard ? '*' : origin,
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}

function jsonResponse(response, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    ...SECURITY_HEADERS,
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
    'Content-Type': 'application/json; charset=utf-8',
    ...headers
  });
  response.end(body);
}

function errorResponse(response, status, code, message, { retryAfter, quota, headers = {} } = {}) {
  const payload = {
    ok: false,
    error: {
      code,
      message
    }
  };

  if (retryAfter) {
    payload.error.retryAfterSeconds = retryAfter;
    headers = { ...headers, 'Retry-After': String(retryAfter) };
  }

  if (quota) payload.quota = quota;
  jsonResponse(response, status, payload, headers);
}

async function readJsonBody(request, maxBytes) {
  const contentType = String(request.headers['content-type'] ?? '').toLowerCase();
  if (!contentType.startsWith('application/json')) {
    throw new HttpError(415, 'unsupported_media_type', '请求体必须是 application/json');
  }

  const declaredLength = Number(request.headers['content-length'] ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new HttpError(413, 'payload_too_large', '请求体过大');
  }

  const chunks = [];
  let total = 0;

  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new HttpError(413, 'payload_too_large', '请求体过大');
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) {
    throw new HttpError(400, 'empty_body', '请求体不能为空');
  }

  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new HttpError(400, 'invalid_json', 'JSON 格式错误');
  }
}

function sanitizeMessages(input, limits) {
  if (!Array.isArray(input)) {
    throw new HttpError(400, 'invalid_messages', 'messages 必须是数组');
  }

  if (!input.length) {
    throw new HttpError(400, 'invalid_messages', 'messages 不能为空');
  }

  const messages = input.map((item) => {
    if (!item || typeof item !== 'object') {
      throw new HttpError(400, 'invalid_messages', '消息格式错误');
    }

    if (item.role !== 'user' && item.role !== 'assistant') {
      throw new HttpError(400, 'invalid_messages', '只允许 user 和 assistant 消息');
    }

    if (typeof item.content !== 'string') {
      throw new HttpError(400, 'invalid_messages', '消息内容必须是字符串');
    }

    const content = item.content.trim();
    if (!content) {
      throw new HttpError(400, 'invalid_messages', '消息内容不能为空');
    }

    if (content.length > limits.maxInputChars) {
      throw new HttpError(400, 'message_too_long', `单条消息不能超过 ${limits.maxInputChars} 个字符`);
    }

    return { role: item.role, content };
  });

  if (messages[messages.length - 1].role !== 'user') {
    throw new HttpError(400, 'invalid_messages', '最后一条消息必须来自用户');
  }

  const selected = messages.slice(-limits.maxHistoryMessages);
  let totalChars = selected.reduce((sum, message) => sum + message.content.length, 0);

  while (selected.length && selected[0].role !== 'user') {
    totalChars -= selected[0].content.length;
    selected.shift();
  }

  while (selected.length > 1 && totalChars > limits.maxTotalChars) {
    totalChars -= selected[0].content.length;
    selected.shift();

    while (selected.length && selected[0].role !== 'user') {
      totalChars -= selected[0].content.length;
      selected.shift();
    }
  }

  if (!selected.length || selected[selected.length - 1].role !== 'user') {
    throw new HttpError(400, 'invalid_messages', '至少需要一条用户消息');
  }

  if (totalChars > limits.maxTotalChars) {
    throw new HttpError(400, 'context_too_long', '对话上下文过长，请缩短消息');
  }

  return selected;
}

function quotaDeniedMessage(reason) {
  if (reason === 'minute') return '请求过于频繁，本分钟额度已用完，请稍后再试。';
  if (reason === 'tokens') return '该 IP 今日 token 额度已用完，请在额度重置后再试。';
  return '该 IP 今日对话额度已用完，请在额度重置后再试。';
}

function canServeStatic(pathname) {
  const segments = pathname.split(/[\\/]+/).filter(Boolean);
  return !segments.some((segment) => segment.startsWith('.'));
}

export function createQuartzServer({
  config,
  quotaStore = createQuotaStore({
    perMinute: config.limits.rateLimitPerMinute,
    perDay: config.limits.rateLimitPerDay,
    dailyTokens: config.limits.dailyTokenLimit,
    timezoneOffsetMinutes: config.quotaTimezoneOffsetMinutes
  }),
  fetchImpl = fetch,
  sessionStore,
  loginLimiter
}) {
  const root = resolve(config.root);
  const sessions = sessionStore ?? createSessionStore({
    ttlMs: config.auth.sessionTtlHours * 60 * 60 * 1000
  });
  const logins = loginLimiter ?? createLoginLimiter({
    maxAttempts: config.auth.loginMaxAttempts,
    windowMs: config.auth.loginWindowMinutes * 60 * 1000
  });
  const sessionTtlSeconds = config.auth.sessionTtlHours * 60 * 60;

  const server = createServer(async (request, response) => {
    let cors = {};

    try {
      const requestUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
      const pathname = decodeURIComponent(requestUrl.pathname);
      const apiPath = pathname.replace(/\/+$/, '') || '/';

      if (apiPath.startsWith('/api/')) {
        cors = corsHeaders(request, config);

        if (request.method === 'OPTIONS') {
          if (request.headers.origin && !cors['Access-Control-Allow-Origin']) {
            errorResponse(response, 403, 'origin_not_allowed', '请求来源不在允许列表中');
            return;
          }

          response.writeHead(204, { ...SECURITY_HEADERS, ...cors });
          response.end();
          return;
        }

        if (apiPath === '/api/auth') {
          if (request.method !== 'GET') {
            errorResponse(response, 405, 'method_not_allowed', '只支持 GET', { headers: cors });
            return;
          }

          const token = getSessionToken(request);
          const authConfigured = Boolean(config.auth.password);
          jsonResponse(response, 200, {
            ok: true,
            authConfigured,
            authenticated: authConfigured && Boolean(sessions.get(token))
          }, cors);
          return;
        }

        if (apiPath === '/api/login') {
          if (request.method !== 'POST') {
            errorResponse(response, 405, 'method_not_allowed', '只支持 POST', { headers: cors });
            return;
          }

          if (!config.auth.password) {
            errorResponse(
              response,
              503,
              'access_not_configured',
              '服务端尚未配置 ACCESS_PASSWORD',
              { headers: cors }
            );
            return;
          }

          const ip = getClientIp(request, config.trustProxy);
          const allowance = logins.check(ip);
          if (!allowance.allowed) {
            errorResponse(
              response,
              429,
              'login_rate_limited',
              '访问口令尝试次数过多，请稍后再试',
              { retryAfter: allowance.retryAfterSeconds, headers: cors }
            );
            return;
          }

          const body = await readJsonBody(request, config.limits.maxRequestBytes);
          const password = typeof body?.password === 'string' ? body.password : '';

          if (!verifySecret(password, config.auth.password)) {
            logins.fail(ip);
            errorResponse(response, 401, 'invalid_password', '访问口令错误', { headers: cors });
            return;
          }

          logins.succeed(ip);
          const token = sessions.create();
          const setCookie = createSessionCookie({
            token,
            maxAgeSeconds: sessionTtlSeconds,
            secure: isSecureRequest(request, config)
          });

          jsonResponse(response, 200, { ok: true, authenticated: true }, {
            ...cors,
            'Set-Cookie': setCookie
          });
          return;
        }

        if (apiPath === '/api/logout') {
          if (request.method !== 'POST') {
            errorResponse(response, 405, 'method_not_allowed', '只支持 POST', { headers: cors });
            return;
          }

          const token = getSessionToken(request);
          if (token) sessions.revoke(token);

          jsonResponse(response, 200, { ok: true, authenticated: false }, {
            ...cors,
            'Set-Cookie': clearSessionCookie({ secure: isSecureRequest(request, config) })
          });
          return;
        }

        if (!config.auth.password) {
          errorResponse(
            response,
            503,
            'access_not_configured',
            '服务端尚未配置 ACCESS_PASSWORD',
            { headers: cors }
          );
          return;
        }

        if (!sessions.get(getSessionToken(request))) {
          errorResponse(
            response,
            401,
            'auth_required',
            'AI 功能已锁定，请先输入访问口令',
            { headers: cors }
          );
          return;
        }

        if (apiPath === '/api/usage') {
          if (request.method !== 'GET') {
            errorResponse(response, 405, 'method_not_allowed', '只支持 GET', { headers: cors });
            return;
          }

          const ip = getClientIp(request, config.trustProxy);
          jsonResponse(response, 200, {
            ok: true,
            configured: Boolean(config.deepseek.apiKey),
            model: config.deepseek.model,
            quota: quotaStore.getUsage(ip)
          }, cors);
          return;
        }

        if (apiPath === '/api/chat') {
          if (request.method !== 'POST') {
            errorResponse(response, 405, 'method_not_allowed', '只支持 POST', { headers: cors });
            return;
          }

          if (!config.deepseek.apiKey) {
            errorResponse(response, 503, 'missing_api_key', '服务端未配置 DEEPSEEK_API_KEY', { headers: cors });
            return;
          }

          const body = await readJsonBody(request, config.limits.maxRequestBytes);
          const messages = sanitizeMessages(body?.messages, config.limits);
          const ip = getClientIp(request, config.trustProxy);
          const gate = quotaStore.consume(ip);

          if (!gate.allowed) {
            errorResponse(
              response,
              429,
              gate.reason === 'minute' ? 'rate_limited' : 'quota_exhausted',
              quotaDeniedMessage(gate.reason),
              {
                retryAfter: gate.retryAfterSeconds,
                quota: gate.quota,
                headers: cors
              }
            );
            return;
          }

          const requestMessages = config.systemPrompt
            ? [{ role: 'system', content: config.systemPrompt }, ...messages]
            : messages;

          try {
            const result = await createChatCompletion({
              apiKey: config.deepseek.apiKey,
              apiUrl: config.deepseek.apiUrl,
              model: config.deepseek.model,
              messages: requestMessages,
              maxTokens: config.deepseek.maxTokens,
              thinking: config.deepseek.thinking,
              timeoutMs: config.deepseek.timeoutMs,
              fetchImpl
            });

            const quota = quotaStore.addTokens(ip, result.usage.totalTokens);
            jsonResponse(response, 200, {
              ok: true,
              reply: result.reply,
              model: result.model,
              usage: result.usage,
              quota
            }, cors);
          } catch (error) {
            quotaStore.refund(ip);
            const quota = quotaStore.getUsage(ip);
            const status = error instanceof DeepSeekError ? error.status : 502;
            const code = error instanceof DeepSeekError ? error.code : 'deepseek_error';
            const message = error instanceof DeepSeekError
              ? error.message
              : 'DeepSeek API 请求失败，请稍后再试。';

            console.error(`[api/chat] ${code}: ${message}`);
            errorResponse(response, status, code, message, { quota, headers: cors });
          }
          return;
        }

        errorResponse(response, 404, 'api_not_found', 'API 路径不存在', { headers: cors });
        return;
      }

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        errorResponse(response, 405, 'method_not_allowed', '只支持 GET 和 HEAD');
        return;
      }

      let path = pathname;
      if (path === '/') path = '/index.html';

      if (!canServeStatic(path)) {
        errorResponse(response, 404, 'not_found', '页面不存在');
        return;
      }

      const filePath = resolve(root, `.${path}`);
      if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) {
        errorResponse(response, 403, 'forbidden', '禁止访问');
        return;
      }

      const fileInfo = await stat(filePath).catch(() => null);
      if (!fileInfo || !fileInfo.isFile()) {
        errorResponse(response, 404, 'not_found', '页面不存在');
        return;
      }

      const data = await readFile(filePath);
      const contentType = MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream';

      response.writeHead(200, {
        ...SECURITY_HEADERS,
        'Cache-Control': 'no-store',
        'Content-Length': data.length,
        'Content-Type': contentType
      });

      if (request.method === 'HEAD') {
        response.end();
        return;
      }

      response.end(data);
    } catch (error) {
      if (error instanceof HttpError) {
        errorResponse(response, error.status, error.code, error.message, { headers: cors });
        return;
      }

      console.error(error);
      if (!response.headersSent) {
        errorResponse(response, 500, 'internal_error', '服务器内部错误');
      } else {
        response.end();
      }
    }
  });

  const cleanupTimer = setInterval(() => quotaStore.prune(), 10 * 60_000);
  cleanupTimer.unref?.();
  const authCleanupTimer = setInterval(() => {
    sessions.prune();
    logins.prune();
  }, 10 * 60_000);
  authCleanupTimer.unref?.();
  server.on('close', () => {
    clearInterval(cleanupTimer);
    clearInterval(authCleanupTimer);
  });

  return server;
}
