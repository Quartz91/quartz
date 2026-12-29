import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearSessionCookie,
  createLoginLimiter,
  createSessionCookie,
  createSessionStore,
  parseCookies,
  verifySecret
} from '../server/auth.mjs';

test('口令校验使用常量时间比较', () => {
  assert.equal(verifySecret('correct-password', 'correct-password'), true);
  assert.equal(verifySecret('wrong-password', 'correct-password'), false);
  assert.equal(verifySecret('', 'correct-password'), false);
  assert.equal(verifySecret('correct-password', ''), false);
});

test('会话支持创建、读取、过期和撤销', () => {
  let time = 1_000;
  const store = createSessionStore({
    ttlMs: 1_000,
    now: () => time,
    randomToken: () => 'fixed-token'
  });

  const token = store.create();
  assert.equal(token, 'fixed-token');
  assert.ok(store.get(token));

  store.revoke(token);
  assert.equal(store.get(token), null);

  const second = store.create();
  time = 2_001;
  assert.equal(store.get(second), null);
});

test('同一 IP 连续输错会触发登录限制，窗口过期后恢复', () => {
  let time = 10_000;
  const limiter = createLoginLimiter({
    maxAttempts: 2,
    windowMs: 1_000,
    now: () => time
  });

  assert.equal(limiter.check('1.2.3.4').allowed, true);
  limiter.fail('1.2.3.4');
  assert.equal(limiter.check('1.2.3.4').allowed, true);
  limiter.fail('1.2.3.4');

  const blocked = limiter.check('1.2.3.4');
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  limiter.fail('5.6.7.8');
  limiter.succeed('5.6.7.8');

  time = 11_001;
  assert.equal(limiter.check('1.2.3.4').allowed, true);
});

test('Cookie 解析和 HttpOnly 会话 Cookie 格式正确', () => {
  assert.deepEqual(parseCookies('a=1; quartz_ai_session=abc%2Fdef; b=2'), {
    a: '1',
    quartz_ai_session: 'abc/def',
    b: '2'
  });

  const cookie = createSessionCookie({
    token: 'abc/def',
    maxAgeSeconds: 3600,
    secure: true
  });

  assert.match(cookie, /^quartz_ai_session=abc%2Fdef;/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Secure/);

  const cleared = clearSessionCookie();
  assert.match(cleared, /Max-Age=0/);
  assert.doesNotMatch(cleared, /Secure/);
});
