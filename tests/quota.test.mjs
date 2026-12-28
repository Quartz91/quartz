import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuotaStore } from '../server/quota.mjs';

test('每分钟请求额度和跨分钟恢复', () => {
  let time = Date.UTC(2026, 0, 1, 0, 0, 0);
  const store = createQuotaStore({
    perMinute: 2,
    perDay: 10,
    dailyTokens: 1000,
    now: () => time
  });

  assert.equal(store.consume('a').allowed, true);
  assert.equal(store.consume('a').allowed, true);

  const denied = store.consume('a');
  assert.equal(denied.allowed, false);
  assert.equal(denied.reason, 'minute');
  assert.ok(denied.retryAfterSeconds > 0);
  assert.equal(denied.quota.minute.remaining, 0);

  // 不同 IP 互不影响。
  assert.equal(store.consume('b').allowed, true);

  time += 60_000;
  assert.equal(store.consume('a').allowed, true);
});

test('每日请求额度和每日重置', () => {
  let time = Date.UTC(2026, 0, 1, 3, 0, 0);
  const store = createQuotaStore({
    perMinute: 100,
    perDay: 2,
    dailyTokens: 1000,
    now: () => time
  });

  assert.equal(store.consume('a').allowed, true);
  assert.equal(store.consume('a').allowed, true);

  const denied = store.consume('a');
  assert.equal(denied.allowed, false);
  assert.equal(denied.reason, 'day');

  time += 86_400_000;
  const restored = store.consume('a');
  assert.equal(restored.allowed, true);
  assert.equal(restored.quota.day.used, 1);
});

test('每日 token 额度和 addTokens', () => {
  let time = Date.UTC(2026, 0, 1, 3, 0, 0);
  const store = createQuotaStore({
    perMinute: 100,
    perDay: 10,
    dailyTokens: 100,
    now: () => time
  });

  assert.equal(store.consume('a').allowed, true);
  const afterTokens = store.addTokens('a', 100);
  assert.equal(afterTokens.tokens.remaining, 0);

  const denied = store.consume('a');
  assert.equal(denied.allowed, false);
  assert.equal(denied.reason, 'tokens');

  time += 86_400_000;
  assert.equal(store.consume('a').allowed, true);
});

test('请求失败时可以退回请求额度', () => {
  const store = createQuotaStore({
    perMinute: 1,
    perDay: 1,
    dailyTokens: 100,
    now: () => Date.UTC(2026, 0, 1, 3, 0, 0)
  });

  assert.equal(store.consume('a').allowed, true);
  store.refund('a');
  assert.equal(store.consume('a').allowed, true);
});

test('每日窗口按 UTC+8 切分', () => {
  const store = createQuotaStore({
    perMinute: 10,
    perDay: 10,
    dailyTokens: 1000,
    timezoneOffsetMinutes: 480,
    now: () => Date.UTC(2026, 0, 1, 15, 59, 0)
  });

  assert.equal(store.getUsage('a').day.resetAt, '2026-01-01T16:00:00.000Z');
});
