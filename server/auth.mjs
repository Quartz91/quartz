/* =========================================================
   AI 功能访问口令
   - 口令只保存在服务端环境变量中
   - 登录成功后签发随机 HttpOnly Cookie
   - 会话只存在内存中，重启 Node 后需要重新输入口令
   ========================================================= */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE_NAME = 'quartz_ai_session';

function digest(value) {
  return createHash('sha256').update(String(value ?? '')).digest();
}

export function verifySecret(candidate, expected) {
  if (!expected) return false;
  return timingSafeEqual(digest(candidate), digest(expected));
}

export function createSessionStore({
  ttlMs = 7 * 24 * 60 * 60 * 1000,
  now = Date.now,
  randomToken = () => randomBytes(32).toString('hex')
} = {}) {
  const sessions = new Map();

  function create() {
    const token = randomToken();
    sessions.set(token, { expiresAt: now() + ttlMs });
    return token;
  }

  function get(token) {
    if (!token) return null;

    const session = sessions.get(token);
    if (!session) return null;

    if (session.expiresAt <= now()) {
      sessions.delete(token);
      return null;
    }

    return session;
  }

  function revoke(token) {
    if (token) sessions.delete(token);
  }

  function prune() {
    const time = now();
    for (const [token, session] of sessions) {
      if (session.expiresAt <= time) sessions.delete(token);
    }
  }

  return { create, get, revoke, prune };
}

export function createLoginLimiter({
  maxAttempts = 5,
  windowMs = 15 * 60 * 1000,
  now = Date.now
} = {}) {
  const entries = new Map();

  function check(ip) {
    const time = now();
    const entry = entries.get(ip);
    if (!entry) return { allowed: true, retryAfterSeconds: 0 };

    if (entry.resetAt <= time) {
      entries.delete(ip);
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (entry.attempts >= maxAttempts) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((entry.resetAt - time) / 1000)
      };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  }

  function fail(ip) {
    const time = now();
    let entry = entries.get(ip);

    if (!entry || entry.resetAt <= time) {
      entry = { attempts: 0, resetAt: time + windowMs };
    }

    entry.attempts += 1;
    entries.set(ip, entry);
    return check(ip);
  }

  function succeed(ip) {
    entries.delete(ip);
  }

  function prune() {
    const time = now();
    for (const [ip, entry] of entries) {
      if (entry.resetAt <= time) entries.delete(ip);
    }
  }

  return { check, fail, succeed, prune };
}

export function parseCookies(header) {
  const cookies = {};

  for (const part of String(header ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;

    const name = part.slice(0, separator).trim();
    const rawValue = part.slice(separator + 1).trim();
    if (!name) continue;

    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch (error) {
      cookies[name] = rawValue;
    }
  }

  return cookies;
}

export function createSessionCookie({ token, maxAgeSeconds, secure = false }) {
  const maxAge = Math.max(1, Math.floor(maxAgeSeconds));
  const attributes = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    `Max-Age=${maxAge}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax'
  ];

  if (secure) attributes.push('Secure');
  return attributes.join('; ');
}

export function clearSessionCookie({ secure = false } = {}) {
  const attributes = [
    `${SESSION_COOKIE_NAME}=`,
    'Max-Age=0',
    'Path=/',
    'HttpOnly',
    'SameSite=Lax'
  ];

  if (secure) attributes.push('Secure');
  return attributes.join('; ');
}
