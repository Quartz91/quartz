import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig, loadEnvFile } from '../server/config.mjs';

test('默认配置覆盖额度、模型与代理设置', () => {
  const config = loadConfig({});

  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.port, 5173);
  assert.equal(config.deepseek.model, 'deepseek-flash');
  assert.equal(config.deepseek.thinking, 'disabled');
  assert.equal(config.deepseek.maxTokens, 800);
  assert.equal(config.auth.password, '');
  assert.equal(config.auth.sessionTtlHours, 168);
  assert.equal(config.auth.cookieSecure, false);
  assert.equal(config.auth.loginMaxAttempts, 5);
  assert.equal(config.auth.loginWindowMinutes, 15);
  assert.equal(config.limits.rateLimitPerMinute, 10);
  assert.equal(config.limits.rateLimitPerDay, 50);
  assert.equal(config.limits.dailyTokenLimit, 50000);
  assert.equal(config.trustProxy, false);
  assert.deepEqual(config.allowedOrigins, []);
  assert.equal(config.quotaTimezoneOffsetMinutes, 480);
});

test('环境变量可覆盖额度、布尔值和来源列表', () => {
  const config = loadConfig({
    DEEPSEEK_API_KEY: 'sk-test',
    DEEPSEEK_MODEL: 'deepseek-v4-pro',
    DEEPSEEK_THINKING: 'enabled',
    ACCESS_PASSWORD: 'test-access-password',
    ACCESS_SESSION_TTL_HOURS: '24',
    SESSION_COOKIE_SECURE: 'true',
    LOGIN_MAX_ATTEMPTS: '3',
    LOGIN_WINDOW_MINUTES: '5',
    RATE_LIMIT_PER_MINUTE: '3',
    RATE_LIMIT_PER_DAY: '20',
    DAILY_TOKEN_LIMIT: '4000',
    TRUST_PROXY: 'true',
    ALLOWED_ORIGINS: 'https://one.example/, https://two.example',
    QUOTA_TIMEZONE_OFFSET_MINUTES: '0'
  });

  assert.equal(config.deepseek.apiKey, 'sk-test');
  assert.equal(config.deepseek.model, 'deepseek-v4-pro');
  assert.equal(config.deepseek.thinking, 'enabled');
  assert.equal(config.auth.password, 'test-access-password');
  assert.equal(config.auth.sessionTtlHours, 24);
  assert.equal(config.auth.cookieSecure, true);
  assert.equal(config.auth.loginMaxAttempts, 3);
  assert.equal(config.auth.loginWindowMinutes, 5);
  assert.equal(config.limits.rateLimitPerMinute, 3);
  assert.equal(config.limits.rateLimitPerDay, 20);
  assert.equal(config.limits.dailyTokenLimit, 4000);
  assert.equal(config.trustProxy, true);
  assert.deepEqual(config.allowedOrigins, ['https://one.example', 'https://two.example']);
  assert.equal(config.quotaTimezoneOffsetMinutes, 0);
});

test('loadEnvFile 支持注释、引号和 export，但不覆盖已有变量', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'quartz-config-'));
  const file = join(directory, '.env');

  process.env.QUARTZ_TEST_EXISTING = 'keep';

  try {
    await writeFile(file, [
      '# comment',
      'QUARTZ_TEST_EXISTING=new',
      'export QUARTZ_TEST_EXPORTED=value',
      'QUARTZ_TEST_QUOTED="hello world"',
      "QUARTZ_TEST_SINGLE='single'"
    ].join('\n'));

    assert.equal(loadEnvFile(file), true);
    assert.equal(process.env.QUARTZ_TEST_EXISTING, 'keep');
    assert.equal(process.env.QUARTZ_TEST_EXPORTED, 'value');
    assert.equal(process.env.QUARTZ_TEST_QUOTED, 'hello world');
    assert.equal(process.env.QUARTZ_TEST_SINGLE, 'single');
  } finally {
    delete process.env.QUARTZ_TEST_EXISTING;
    delete process.env.QUARTZ_TEST_EXPORTED;
    delete process.env.QUARTZ_TEST_QUOTED;
    delete process.env.QUARTZ_TEST_SINGLE;
    await rm(directory, { recursive: true, force: true });
  }
});
