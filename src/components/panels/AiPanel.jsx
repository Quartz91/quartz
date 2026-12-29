import { useCallback, useEffect, useRef, useState } from 'react';
import { apiUrl } from '../../../js/config.js';
import { renderMarkdown } from '../../../js/modules/markdown.js';
import { handleInternalLinkClick } from '../../lib/internalLinks.js';

const MAX_HISTORY_MESSAGES = 12;
const WELCOME_TEXT = '你好，我是 **DeepSeek**。有什么想聊的？';

function trimHistory(messages) {
  while (messages.length > MAX_HISTORY_MESSAGES) {
    messages.shift();
  }

  while (messages.length && messages[0].role !== 'user') {
    messages.shift();
  }
}

function buildRequestMessages(history, userText) {
  const messages = [...history, { role: 'user', content: userText }].slice(-MAX_HISTORY_MESSAGES);

  while (messages.length && messages[0].role !== 'user') {
    messages.shift();
  }

  return messages;
}

function createWelcomeMessage() {
  return {
    id: 0,
    role: 'assistant',
    text: WELCOME_TEXT,
    markdown: true,
    error: false,
    loading: false
  };
}

export function AiPanel({ active, onNavigate }) {
  const [messages, setMessages] = useState(() => [createWelcomeMessage()]);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [quota, setQuota] = useState(null);
  const [quotaUnavailable, setQuotaUnavailable] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [connection, setConnection] = useState({
    tone: 'idle',
    text: '正在连接 API…'
  });

  const [authState, setAuthState] = useState('checking');
  const [authError, setAuthError] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const nextIdRef = useRef(0);
  const historyRef = useRef([]);
  const busyRef = useRef(false);
  const configuredRef = useRef(false);
  const cooldownRef = useRef(0);
  const cooldownTimerRef = useRef(0);
  const didInitRef = useRef(false);
  const messagesRef = useRef(null);
  const inputRef = useRef(null);
  const loginInputRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    const container = messagesRef.current;
    if (!container) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: reduceMotion ? 'auto' : 'smooth'
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => () => {
    window.clearTimeout(cooldownTimerRef.current);
  }, []);

  useEffect(() => {
    if (authState !== 'required' || !active) return;
    window.requestAnimationFrame(() => loginInputRef.current?.focus());
  }, [active, authState]);

  function createMessage(role, options = {}) {
    nextIdRef.current += 1;
    return {
      id: nextIdRef.current,
      role,
      text: '',
      markdown: false,
      error: false,
      loading: false,
      ...options
    };
  }

  function addMessage(message) {
    setMessages((current) => [...current, message]);
  }

  function replaceMessage(id, patch) {
    setMessages((current) => current.map((message) => (
      message.id === id ? { ...message, ...patch } : message
    )));
  }

  function startCooldown(seconds) {
    const safeSeconds = Math.max(1, Math.ceil(Number(seconds) || 0));
    const until = Date.now() + safeSeconds * 1000;

    cooldownRef.current = until;
    setCooldownUntil(until);
    window.clearTimeout(cooldownTimerRef.current);
    cooldownTimerRef.current = window.setTimeout(() => {
      cooldownRef.current = 0;
      cooldownTimerRef.current = 0;
      setCooldownUntil(0);
    }, safeSeconds * 1000);
  }

  function resetChat() {
    historyRef.current = [];
    setMessages([createWelcomeMessage()]);
    setQuota(null);
    setQuotaUnavailable(false);
    setPrompt('');
  }

  async function refreshUsage() {
    try {
      const response = await fetch(apiUrl('/api/usage'), {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin'
      });
      const data = await response.json().catch(() => null);

      if (response.status === 401) {
        configuredRef.current = false;
        setConfigured(false);
        setAuthState('required');
        setAuthError('访问会话已过期，请重新输入访问口令。');
        return;
      }

      if (!response.ok || !data?.ok) {
        if (data?.error?.code === 'access_not_configured') {
          setAuthState('unconfigured');
          return;
        }
        throw new Error(data?.error?.message || `HTTP ${response.status}`);
      }

      const isConfigured = Boolean(data.configured);
      configuredRef.current = isConfigured;
      setConfigured(isConfigured);
      setQuota(data.quota ?? null);
      setQuotaUnavailable(false);

      if (isConfigured) {
        setConnection({
          tone: 'ready',
          text: `已连接 · ${data.model || 'DeepSeek'}`
        });
      } else {
        setConnection({
          tone: 'error',
          text: '服务端未配置 DEEPSEEK_API_KEY'
        });
        addMessage(createMessage('assistant', {
          text: 'AI 服务尚未配置。请在服务端 `.env` 中设置 `DEEPSEEK_API_KEY`，然后重启服务。',
          error: true
        }));
      }
    } catch (error) {
      configuredRef.current = false;
      setConfigured(false);
      setConnection({
        tone: 'error',
        text: 'AI 服务未连接'
      });
      setQuota(null);
      setQuotaUnavailable(true);
      addMessage(createMessage('assistant', {
        text: '当前页面没有连接到 AI API。请通过 Node 服务运行，或把 `quartz-api-base` 指向你的 API 地址。',
        error: true
      }));
    }
  }

  async function checkAuth() {
    setAuthState('checking');
    setAuthError('');

    try {
      const response = await fetch(apiUrl('/api/auth'), {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin'
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error?.message || `HTTP ${response.status}`);
      }

      if (!data.authConfigured) {
        setAuthState('unconfigured');
        return;
      }

      if (!data.authenticated) {
        setAuthState('required');
        return;
      }

      setAuthState('authenticated');
      await refreshUsage();
    } catch (error) {
      setAuthState('error');
      setAuthError(error.message || '无法检查访问权限');
    }
  }

  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    void checkAuth();
  }, []);

  async function handleLogin(event) {
    event.preventDefault();
    if (loginBusy) return;

    const password = loginPassword;
    if (!password) {
      setAuthError('请输入访问口令');
      return;
    }

    setLoginBusy(true);
    setAuthError('');

    try {
      const response = await fetch(apiUrl('/api/login'), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify({ password })
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.ok) {
        if (data?.error?.code === 'access_not_configured') {
          setAuthState('unconfigured');
          return;
        }
        throw new Error(data?.error?.message || `解锁失败（HTTP ${response.status}）`);
      }

      setLoginPassword('');
      setAuthState('authenticated');
      await refreshUsage();
      window.requestAnimationFrame(() => inputRef.current?.focus());
    } catch (error) {
      setAuthError(error.message || '访问口令错误');
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleLogout() {
    if (busyRef.current) return;

    try {
      await fetch(apiUrl('/api/logout'), {
        method: 'POST',
        headers: { Accept: 'application/json' },
        credentials: 'same-origin'
      });
    } catch (error) {
      /* 即使请求失败，也先锁定当前界面。 */
    }

    configuredRef.current = false;
    setConfigured(false);
    setConnection({
      tone: 'idle',
      text: '正在连接 API…'
    });
    setLoginPassword('');
    setAuthError('');
    resetChat();
    setAuthState('required');
  }

  async function sendMessage() {
    const text = prompt.trim();
    if (!text || busyRef.current || !configuredRef.current) return;

    if (cooldownRef.current > Date.now()) {
      addMessage(createMessage('assistant', {
        text: '额度暂时用完了，请稍后再试。',
        error: true
      }));
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setPrompt('');

    const userMessage = createMessage('user', { text });
    const loadingMessage = createMessage('assistant', { loading: true });
    setMessages((current) => [...current, userMessage, loadingMessage]);

    const requestMessages = buildRequestMessages(historyRef.current, text);

    try {
      const response = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify({ messages: requestMessages })
      });
      const data = await response.json().catch(() => null);

      if (response.status === 401) {
        replaceMessage(loadingMessage.id, {
          loading: false,
          error: true,
          text: '访问会话已过期，请重新解锁 AI 功能。'
        });
        configuredRef.current = false;
        setConfigured(false);
        setAuthState('required');
        setAuthError('访问会话已过期，请重新输入访问口令。');
        return;
      }

      if (data?.quota) {
        setQuota(data.quota);
        setQuotaUnavailable(false);
      }

      if (!response.ok || !data?.ok) {
        const problem = data?.error ?? {};
        const message = problem.message || `请求失败（HTTP ${response.status}）`;
        const retryAfter = Number(
          problem.retryAfterSeconds ?? response.headers.get('Retry-After') ?? 0
        );

        replaceMessage(loadingMessage.id, {
          loading: false,
          error: true,
          text: message
        });
        if (retryAfter > 0) startCooldown(retryAfter);
        return;
      }

      const reply = String(data.reply ?? '').trim();
      if (!reply) throw new Error('AI 返回了空回复');

      historyRef.current.push(
        { role: 'user', content: text },
        { role: 'assistant', content: reply }
      );
      trimHistory(historyRef.current);

      replaceMessage(loadingMessage.id, {
        loading: false,
        markdown: true,
        text: reply
      });
    } catch (error) {
      replaceMessage(loadingMessage.id, {
        loading: false,
        error: true,
        text: `请求失败：${error.message || '网络错误'}`
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    void sendMessage();
  }

  function handlePromptKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    if (!busyRef.current && configured && cooldownRef.current <= Date.now()) {
      void sendMessage();
    }
  }

  function handleClear() {
    if (busyRef.current) return;
    resetChat();
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  const cooldownActive = Date.now() < cooldownUntil;
  const sendDisabled = busy || !configured || cooldownActive;
  const quotaLabel = quota?.minute && quota?.day
    ? `本分钟剩 ${quota.minute.remaining} 次 · 今日剩 ${quota.day.remaining} 次`
    : quotaUnavailable
      ? '当前部署没有 API 服务'
      : '额度加载中…';
  const quotaTitle = quota?.minute && quota?.day
    ? [
      `本分钟 ${quota.minute.used}/${quota.minute.limit} 次`,
      `今日 ${quota.day.used}/${quota.day.limit} 次`,
      quota.tokens ? `今日 tokens ${quota.tokens.used}/${quota.tokens.limit}` : null
    ].filter(Boolean).join(' · ')
    : undefined;

  return (
    <section
      id="ai"
      className={`module-panel ai-section${active ? ' is-active' : ''}`}
      hidden={!active}
      aria-labelledby="ai-title"
    >
      <div className="section-head">
        <div>
          <h2 className="section-title" id="ai-title">AI 对话</h2>
          <p className="section-hint">
            通过本站服务端调用 DeepSeek API。API Key 只保存在服务端环境变量中，不会发到浏览器；每个 IP 都受分钟、每日请求数与每日 token 额度限制。
          </p>
        </div>
        {authState === 'authenticated' && (
          <div className="section-actions">
            <button className="mini-btn" id="aiClear" type="button" onClick={handleClear} disabled={busy}>
              清空对话
            </button>
            <button className="mini-btn" id="aiLogout" type="button" onClick={() => void handleLogout()} disabled={busy}>
              锁定 AI
            </button>
          </div>
        )}
      </div>

      {authState === 'authenticated' ? (
        <div className="ai-chat" id="aiChat">
          <div className="ai-chat-head">
            <div className="ai-identity">
              <span className="ai-orb" aria-hidden="true" />
              <div>
                <strong>DeepSeek</strong>
                <span
                  className={[
                    'ai-connection',
                    connection.tone === 'ready' ? 'is-ready' : '',
                    connection.tone === 'error' ? 'is-error' : ''
                  ].filter(Boolean).join(' ')}
                  id="aiConnection"
                >
                  {connection.text}
                </span>
              </div>
            </div>
            <span className="ai-quota" id="aiQuota" title={quotaTitle}>{quotaLabel}</span>
          </div>

          <div
            className="ai-messages"
            id="aiMessages"
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            ref={messagesRef}
          >
            {messages.map((message) => (
              <div
                className={[
                  'ai-message',
                  `is-${message.role}`,
                  message.error ? 'is-error' : '',
                  message.loading ? 'is-loading' : ''
                ].filter(Boolean).join(' ')}
                key={message.id}
              >
                <span className="ai-message-role">
                  {message.role === 'user' ? '你' : (message.error ? '提示' : 'DeepSeek')}
                </span>
                <div className="ai-bubble">
                  {message.loading ? (
                    <span className="ai-typing" role="status" aria-label="DeepSeek 正在思考">
                      <i /><i /><i />
                    </span>
                  ) : message.markdown ? (
                    <div
                      className="markdown-body"
                      onClick={(event) => handleInternalLinkClick(event, onNavigate)}
                      dangerouslySetInnerHTML={{ __html: renderMarkdown(message.text) }}
                    />
                  ) : (
                    message.text
                  )}
                </div>
              </div>
            ))}
          </div>

          <form className="ai-composer" id="aiForm" aria-label="DeepSeek 对话" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="aiPrompt">输入你的问题</label>
            <textarea
              id="aiPrompt"
              rows="2"
              maxLength="4000"
              placeholder="问问 DeepSeek…"
              aria-describedby="aiHint"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={handlePromptKeyDown}
              ref={inputRef}
            />
            <button className="ai-send" id="aiSend" type="submit" disabled={sendDisabled}>
              <span>{busy ? '思考中…' : '发送'}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </form>

          <div className="ai-chat-foot">
            <span id="aiHint">Enter 发送 · Shift+Enter 换行 · AI 生成内容可能有误</span>
            <a href="https://www.deepseek.com/" target="_blank" rel="noopener noreferrer">DeepSeek 官网 ↗</a>
          </div>
        </div>
      ) : (
        <div className="ai-gate" id="aiChat">
          <span className="ai-orb" aria-hidden="true" />

          {authState === 'checking' && (
            <>
              <h3>正在检查访问权限…</h3>
              <p>请稍候。</p>
            </>
          )}

          {authState === 'required' && (
            <>
              <h3>AI 对话已锁定</h3>
              <p>输入访问口令后才能调用 DeepSeek。解锁状态保存在 HttpOnly Cookie 中，页面脚本无法读取。</p>
              <form className="ai-gate-form" onSubmit={handleLogin}>
                <label className="sr-only" htmlFor="aiAccessPassword">AI 访问口令</label>
                <input
                  id="aiAccessPassword"
                  type="password"
                  autoComplete="current-password"
                  placeholder="输入访问口令"
                  maxLength="200"
                  value={loginPassword}
                  onChange={(event) => setLoginPassword(event.target.value)}
                  disabled={loginBusy}
                  ref={loginInputRef}
                />
                <button className="ai-send" type="submit" disabled={loginBusy || !loginPassword}>
                  {loginBusy ? '验证中…' : '解锁'}
                </button>
              </form>
              {authError && <p className="ai-gate-error" role="alert">{authError}</p>}
            </>
          )}

          {authState === 'unconfigured' && (
            <>
              <h3>AI 访问口令未配置</h3>
              <p>请在服务端 <code>.env</code> 中设置 <code>ACCESS_PASSWORD</code>，然后重启 Node 服务。</p>
            </>
          )}

          {authState === 'error' && (
            <>
              <h3>无法检查访问权限</h3>
              <p>{authError || '请确认 Node 服务正在运行，或检查 Nginx 的 /api/ 代理。'}</p>
              <button className="mini-btn" type="button" onClick={() => void checkAuth()}>
                重新检查
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
