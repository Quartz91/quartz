import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatCompletion } from '../server/deepseek.mjs';

const baseArguments = {
  apiKey: 'test-key',
  apiUrl: 'https://example.test/chat/completions',
  model: 'deepseek-flash',
  messages: [{ role: 'user', content: '你好' }],
  maxTokens: 128
};

test('调用 OpenAI 兼容接口并解析回复与 usage', async () => {
  let request = null;
  const fakeFetch = async (url, init) => {
    request = { url, init };
    return new Response(JSON.stringify({
      model: 'deepseek-flash',
      choices: [{ message: { content: '你好，我是 DeepSeek。' } }],
      usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 }
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };

  const result = await createChatCompletion({ ...baseArguments, fetchImpl: fakeFetch });
  const body = JSON.parse(request.init.body);

  assert.equal(request.url, baseArguments.apiUrl);
  assert.equal(request.init.method, 'POST');
  assert.equal(request.init.headers.Authorization, 'Bearer test-key');
  assert.equal(body.model, 'deepseek-flash');
  assert.equal(body.stream, false);
  assert.equal(body.max_tokens, 128);
  assert.deepEqual(body.thinking, { type: 'disabled' });
  assert.deepEqual(body.messages, baseArguments.messages);
  assert.equal(result.reply, '你好，我是 DeepSeek。');
  assert.deepEqual(result.usage, {
    promptTokens: 12,
    completionTokens: 8,
    totalTokens: 20
  });
});

test('缺失 API Key 时返回 503 错误', async () => {
  await assert.rejects(
    () => createChatCompletion({ ...baseArguments, apiKey: '', fetchImpl: fetch }),
    (error) => error.status === 503 && error.code === 'missing_api_key'
  );
});

test('上游认证失败时返回脱敏错误', async () => {
  const fakeFetch = async () => new Response(JSON.stringify({
    error: { message: 'Authentication Fails, your key is invalid' }
  }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' }
  });

  await assert.rejects(
    () => createChatCompletion({ ...baseArguments, fetchImpl: fakeFetch }),
    (error) => {
      assert.equal(error.status, 502);
      assert.equal(error.code, 'deepseek_auth_error');
      assert.ok(!error.message.includes('test-key'));
      return true;
    }
  );
});

test('空回复和网络错误会被转换为可控错误', async () => {
  const emptyFetch = async () => new Response(JSON.stringify({
    choices: [{ message: { content: '' } }]
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });

  await assert.rejects(
    () => createChatCompletion({ ...baseArguments, fetchImpl: emptyFetch }),
    (error) => error.code === 'deepseek_empty'
  );

  const failingFetch = async () => {
    throw new Error('network down');
  };

  await assert.rejects(
    () => createChatCompletion({ ...baseArguments, fetchImpl: failingFetch }),
    (error) => error.code === 'deepseek_unreachable' && error.status === 502
  );
});

test('上游超时返回 504', async () => {
  const hangingFetch = (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => {
      const error = new Error('aborted');
      error.name = 'AbortError';
      reject(error);
    });
  });

  await assert.rejects(
    () => createChatCompletion({ ...baseArguments, timeoutMs: 20, fetchImpl: hangingFetch }),
    (error) => error.code === 'deepseek_timeout' && error.status === 504
  );
});
