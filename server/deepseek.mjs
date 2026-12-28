/* =========================================================
   DeepSeek API 客户端
   使用 OpenAI 兼容的 /chat/completions 接口，API Key 只在服务端出现。
   ========================================================= */
export class DeepSeekError extends Error {
  constructor(message, { status = 502, code = 'deepseek_error', cause } = {}) {
    super(message, { cause });
    this.name = 'DeepSeekError';
    this.status = status;
    this.code = code;
  }
}

export async function createChatCompletion({
  apiKey,
  apiUrl,
  model,
  messages,
  maxTokens,
  thinking = 'disabled',
  timeoutMs = 30000,
  fetchImpl = fetch
}) {
  if (!apiKey) {
    throw new DeepSeekError('服务端未配置 DEEPSEEK_API_KEY', {
      status: 503,
      code: 'missing_api_key'
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(apiUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        max_tokens: maxTokens,
        thinking: {
          type: thinking === 'enabled' ? 'enabled' : 'disabled'
        }
      }),
      signal: controller.signal
    });

    const raw = await response.text();
    let data = null;

    try {
      data = raw ? JSON.parse(raw) : null;
    } catch (error) {
      data = null;
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new DeepSeekError('DeepSeek API 认证失败，请检查服务端 API Key。', {
          status: 502,
          code: 'deepseek_auth_error'
        });
      }

      if (response.status === 429) {
        throw new DeepSeekError('DeepSeek API 当前请求过多，请稍后再试。', {
          status: 502,
          code: 'deepseek_rate_limited'
        });
      }

      if (response.status === 402) {
        throw new DeepSeekError('DeepSeek API 账户余额不足，请检查 API 账户。', {
          status: 502,
          code: 'deepseek_insufficient_balance'
        });
      }

      if (response.status >= 500) {
        throw new DeepSeekError('DeepSeek API 暂时不可用，请稍后再试。', {
          status: 502,
          code: 'deepseek_unavailable'
        });
      }

      if (response.status === 400 || response.status === 404 || response.status === 422) {
        throw new DeepSeekError('DeepSeek API 请求参数错误，请检查服务端模型配置。', {
          status: 502,
          code: 'deepseek_bad_request'
        });
      }

      throw new DeepSeekError('DeepSeek API 请求失败，请稍后再试。', {
        status: 502,
        code: 'deepseek_error'
      });
    }

    const message = data?.choices?.[0]?.message ?? {};
    const reply = String(message.content || message.reasoning_content || '').trim();

    if (!reply) {
      throw new DeepSeekError('DeepSeek API 返回了空回复。', {
        status: 502,
        code: 'deepseek_empty'
      });
    }

    const usage = data?.usage ?? {};
    const promptTokens = Number(usage.prompt_tokens) || 0;
    const completionTokens = Number(usage.completion_tokens) || 0;
    const totalTokens = Number(usage.total_tokens) || promptTokens + completionTokens;

    return {
      reply,
      model: data?.model || model,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens
      }
    };
  } catch (error) {
    if (error instanceof DeepSeekError) throw error;

    if (error?.name === 'AbortError') {
      throw new DeepSeekError('DeepSeek API 响应超时，请稍后再试。', {
        status: 504,
        code: 'deepseek_timeout',
        cause: error
      });
    }

    throw new DeepSeekError('无法连接 DeepSeek API，请稍后再试。', {
      status: 502,
      code: 'deepseek_unreachable',
      cause: error
    });
  } finally {
    clearTimeout(timeout);
  }
}
