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

async function login(baseUrl, password = 'test-pass') {
  const response = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({ password })
  });

  const payload = await response.json().catch(() => null);
  const setCookie = response.headers.get('set-cookie') ?? '';

  return {
    response,
    payload,
    setCookie,
    cookie: setCookie.split(';')[0]
  };
}

const ENV = {
  DEEPSEEK_API_KEY: 'test-key',
  DEEPSEEK_MODEL: 'deepseek-flash',
  ACCESS_PASSWORD: 'test-pass',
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
    const session = await login(baseUrl);
    assert.equal(session.response.status, 200);
    assert.match(session.setCookie, /HttpOnly/);
    assert.match(session.setCookie, /SameSite=Lax/);

    const body = JSON.stringify({
      messages: [{ role: 'user', content: '你好' }]
    });

    const first = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.10',
        Cookie: session.cookie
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
        'X-Forwarded-For': '203.0.113.10',
        Cookie: session.cookie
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
        'X-Forwarded-For': '203.0.113.11',
        Cookie: session.cookie
      },
      body
    });
    assert.equal(anotherIp.status, 200);
    assert.equal(upstreamCalls, 2);

    const usage = await fetch(`${baseUrl}/api/usage`, {
      headers: {
        'X-Forwarded-For': '203.0.113.10',
        Cookie: session.cookie
      }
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
    const session = await login(baseUrl);

    const chat = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: session.cookie
      },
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
    const session = await login(baseUrl);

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
        Cookie: session.cookie,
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

test('AI 接口需要访问口令，登录后可访问，退出后失效', async () => {
  const { baseUrl, close } = await startServer(ENV, fetch);

  try {
    const authBefore = await fetch(`${baseUrl}/api/auth`);
    const authBeforeData = await authBefore.json();

    assert.equal(authBefore.status, 200);
    assert.equal(authBeforeData.authConfigured, true);
    assert.equal(authBeforeData.authenticated, false);

    const unauthUsage = await fetch(`${baseUrl}/api/usage`);
    const unauthUsageData = await unauthUsage.json();

    assert.equal(unauthUsage.status, 401);
    assert.equal(unauthUsageData.error.code, 'auth_required');

    const unauthChat = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: '你好' }] })
    });

    assert.equal(unauthChat.status, 401);

    const wrong = await login(baseUrl, 'wrong-pass');
    assert.equal(wrong.response.status, 401);
    assert.equal(wrong.payload.error.code, 'invalid_password');

    const session = await login(baseUrl);
    assert.equal(session.response.status, 200);
    assert.match(session.setCookie, /HttpOnly/);
    assert.match(session.setCookie, /SameSite=Lax/);

    const authAfter = await fetch(`${baseUrl}/api/auth`, {
      headers: { Cookie: session.cookie }
    });
    const authAfterData = await authAfter.json();

    assert.equal(authAfterData.authenticated, true);

    const usage = await fetch(`${baseUrl}/api/usage`, {
      headers: { Cookie: session.cookie }
    });
    assert.equal(usage.status, 200);

    const logout = await fetch(`${baseUrl}/api/logout`, {
      method: 'POST',
      headers: { Cookie: session.cookie }
    });
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie') ?? '', /Max-Age=0/);

    const afterLogout = await fetch(`${baseUrl}/api/usage`, {
      headers: { Cookie: session.cookie }
    });
    assert.equal(afterLogout.status, 401);
  } finally {
    await close();
  }
});

test('未配置 ACCESS_PASSWORD 时关闭 AI 接口', async () => {
  const { baseUrl, close } = await startServer({ ...ENV, ACCESS_PASSWORD: '' }, fetch);

  try {
    const auth = await fetch(`${baseUrl}/api/auth`);
    const authData = await auth.json();

    assert.equal(auth.status, 200);
    assert.equal(authData.authConfigured, false);
    assert.equal(authData.authenticated, false);

    const loginAttempt = await fetch(`${baseUrl}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'anything' })
    });
    const loginData = await loginAttempt.json();
    assert.equal(loginAttempt.status, 503);
    assert.equal(loginData.error.code, 'access_not_configured');

    for (const path of ['/api/usage', '/api/chat']) {
      const response = await fetch(`${baseUrl}${path}`, {
        method: path.endsWith('/chat') ? 'POST' : 'GET',
        headers: path.endsWith('/chat') ? { 'Content-Type': 'application/json' } : undefined,
        body: path.endsWith('/chat')
          ? JSON.stringify({ messages: [{ role: 'user', content: '你好' }] })
          : undefined
      });
      const data = await response.json();

      assert.equal(response.status, 503);
      assert.equal(data.error.code, 'access_not_configured');
    }
  } finally {
    await close();
  }
});

test('访问口令错误次数过多会触发登录限制', async () => {
  const { baseUrl, close } = await startServer({
    ...ENV,
    LOGIN_MAX_ATTEMPTS: '2',
    LOGIN_WINDOW_MINUTES: '1'
  }, fetch);

  try {
    const first = await login(baseUrl, 'wrong');
    assert.equal(first.response.status, 401);

    const second = await login(baseUrl, 'wrong');
    assert.equal(second.response.status, 401);

    const blocked = await login(baseUrl, 'wrong');
    assert.equal(blocked.response.status, 429);
    assert.ok(Number(blocked.response.headers.get('retry-after')) > 0);
    assert.equal(blocked.payload.error.code, 'login_rate_limited');

    const correct = await login(baseUrl);
    assert.equal(correct.response.status, 429);
  } finally {
    await close();
  }
});
