import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../server/config.mjs';
import { createQuartzServer } from '../server/app.mjs';

async function startServer(env, fetchImpl) {
  const config = loadConfig(env);
  const server = createQuartzServer({ config, fetchImpl });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  return {
    server,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    })
  };
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

const ENV = {
  DEEPSEEK_API_KEY: 'test-key',
  DEEPSEEK_MODEL: 'deepseek-flash',
  RATE_LIMIT_PER_MINUTE: '1',
  RATE_LIMIT_PER_DAY: '10',
  DAILY_TOKEN_LIMIT: '1000',
  TRUST_PROXY: 'true',
  ALLOWED_ORIGINS: 'https://frontend.example'
};

test('API 代理、按 IP 限流与 usage 响应', async () => {
  let upstreamCalls = 0;
  const fakeFetch = async () => {
    upstreamCalls += 1;
    return jsonResponse({
      model: 'deepseek-flash',
      choices: [{ message: { content: '你好，我是 DeepSeek。' } }],
      usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 }
    });
  };

  const { baseUrl, close } = await startServer(ENV, fakeFetch);

  try {
    const body = JSON.stringify({
      messages: [{ role: 'user', content: '你好' }]
    });

    const first = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.10'
      },
      body
    });
    const firstData = await first.json();

    assert.equal(first.status, 200);
    assert.equal(firstData.ok, true);
    assert.equal(firstData.reply, '你好，我是 DeepSeek。');
    assert.equal(firstData.quota.minute.remaining, 0);
    assert.equal(firstData.quota.tokens.used, 20);
    assert.equal(upstreamCalls, 1);

    const limited = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.10'
      },
      body
    });
    const limitedData = await limited.json();

    assert.equal(limited.status, 429);
    assert.equal(limitedData.error.code, 'rate_limited');
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
    assert.equal(upstreamCalls, 1);

    const anotherIp = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.11'
      },
      body
    });
    assert.equal(anotherIp.status, 200);
    assert.equal(upstreamCalls, 2);

    const usage = await fetch(`${baseUrl}/api/usage`, {
      headers: { 'X-Forwarded-For': '203.0.113.10' }
    });
    const usageData = await usage.json();

    assert.equal(usage.status, 200);
    assert.equal(usageData.configured, true);
    assert.equal(usageData.quota.day.used, 1);
    assert.equal(usageData.quota.tokens.used, 20);
  } finally {
    await close();
  }
});

test('没有 API Key 时返回 503，静态入口与敏感文件处理正确', async () => {
  const { baseUrl, close } = await startServer({ ...ENV, DEEPSEEK_API_KEY: '' }, fetch);

  try {
    const chat = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: '你好' }]
      })
    });
    const chatData = await chat.json();

    assert.equal(chat.status, 503);
    assert.equal(chatData.error.code, 'missing_api_key');

    const page = await fetch(`${baseUrl}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Quartz/);

    const dotfile = await fetch(`${baseUrl}/.env.example`);
    assert.equal(dotfile.status, 404);
  } finally {
    await close();
  }
});

test('允许来源的 CORS 预检与错误响应头', async () => {
  const fakeFetch = async () => jsonResponse({
    choices: [{ message: { content: 'ok' } }],
    usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }
  });
  const { baseUrl, close } = await startServer(ENV, fakeFetch);

  try {
    const preflight = await fetch(`${baseUrl}/api/chat`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://frontend.example',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type'
      }
    });

    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://frontend.example');

    const invalid = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        Origin: 'https://frontend.example',
        'Content-Type': 'text/plain'
      },
      body: 'not json'
    });

    assert.equal(invalid.status, 415);
    assert.equal(invalid.headers.get('access-control-allow-origin'), 'https://frontend.example');
  } finally {
    await close();
  }
});
