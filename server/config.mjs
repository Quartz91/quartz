/* =========================================================
   服务端配置
   .env 只保存在服务器上，.gitignore 已忽略，不能提交到仓库。
   ========================================================= */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function integerEnv(env, name, fallback, min = 1) {
  const value = Number.parseInt(env[name] ?? '', 10);
  return Number.isFinite(value) && value >= min ? value : fallback;
}

function booleanEnv(env, name, fallback = false) {
  const value = String(env[name] ?? '').trim().toLowerCase();
  if (!value) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value);
}

function listEnv(env, name) {
  return String(env[name] ?? '')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function loadEnvFile(filePath = resolve(projectRoot, '.env')) {
  let content;

  try {
    content = readFileSync(filePath, 'utf8');
  } catch (error) {
    return false;
  }

  content = content.replace(/^\uFEFF/, '');

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;

    const [, name, rawValue] = match;
    let value = rawValue.trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[name] === undefined) {
      process.env[name] = value;
    }
  }

  return true;
}

export function loadConfig(env = process.env) {
  const quotaOffset = Number.parseInt(env.QUOTA_TIMEZONE_OFFSET_MINUTES ?? '', 10);
  const distRoot = resolve(projectRoot, 'dist');
  const configuredStaticRoot = String(env.STATIC_ROOT ?? '').trim();
  const staticRoot = configuredStaticRoot
    ? resolve(projectRoot, configuredStaticRoot)
    : (existsSync(resolve(distRoot, 'index.html')) ? distRoot : projectRoot);

  return {
    root: staticRoot,
    host: String(env.HOST ?? '').trim() || '127.0.0.1',
    port: integerEnv(env, 'PORT', 5173),
    deepseek: {
      apiKey: String(env.DEEPSEEK_API_KEY ?? '').trim(),
      apiUrl: String(env.DEEPSEEK_API_URL ?? '').trim() || 'https://api.deepseek.com/chat/completions',
      model: String(env.DEEPSEEK_MODEL ?? '').trim() || 'deepseek-flash',
      thinking: String(env.DEEPSEEK_THINKING ?? '').trim().toLowerCase() === 'enabled' ? 'enabled' : 'disabled',
      maxTokens: integerEnv(env, 'MAX_TOKENS', 800),
      timeoutMs: integerEnv(env, 'DEEPSEEK_TIMEOUT_MS', 30000)
    },
    auth: {
      password: String(env.ACCESS_PASSWORD ?? '').trim(),
      sessionTtlHours: integerEnv(env, 'ACCESS_SESSION_TTL_HOURS', 168),
      cookieSecure: booleanEnv(env, 'SESSION_COOKIE_SECURE', false),
      loginMaxAttempts: integerEnv(env, 'LOGIN_MAX_ATTEMPTS', 5),
      loginWindowMinutes: integerEnv(env, 'LOGIN_WINDOW_MINUTES', 15)
    },
    limits: {
      rateLimitPerMinute: integerEnv(env, 'RATE_LIMIT_PER_MINUTE', 10),
      rateLimitPerDay: integerEnv(env, 'RATE_LIMIT_PER_DAY', 50),
      dailyTokenLimit: integerEnv(env, 'DAILY_TOKEN_LIMIT', 50000),
      maxInputChars: integerEnv(env, 'MAX_INPUT_CHARS', 4000),
      maxTotalChars: integerEnv(env, 'MAX_TOTAL_CHARS', 12000),
      maxHistoryMessages: integerEnv(env, 'MAX_HISTORY_MESSAGES', 12),
      maxRequestBytes: integerEnv(env, 'MAX_REQUEST_BYTES', 64000)
    },
    trustProxy: booleanEnv(env, 'TRUST_PROXY', false),
    allowedOrigins: listEnv(env, 'ALLOWED_ORIGINS'),
    systemPrompt: String(env.SYSTEM_PROMPT ?? '').trim(),
    quotaTimezoneOffsetMinutes: Number.isFinite(quotaOffset) ? quotaOffset : 480
  };
}

export { projectRoot };
