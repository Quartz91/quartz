/* =========================================================
   DeepSeek API 对话
   - 浏览器只请求本站 /api/chat，API Key 永远留在服务端
   - 服务端按 IP 限流，并在每个响应里返回剩余额度
   - AI 回复继续走本站的 Markdown 渲染器，代码块可直接高亮
   ========================================================= */
import { apiUrl } from '../config.js';
import { renderMarkdown } from './markdown.js';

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

export function initAiChat() {
  const form = document.getElementById('aiForm');
  const input = document.getElementById('aiPrompt');
  const sendButton = document.getElementById('aiSend');
  const clearButton = document.getElementById('aiClear');
  const messagesContainer = document.getElementById('aiMessages');
  const quotaElement = document.getElementById('aiQuota');
  const connectionElement = document.getElementById('aiConnection');

  if (!form || !input || !sendButton || !messagesContainer) return;

  const history = [];
  let configured = false;
  let busy = false;
  let cooldownUntil = 0;
  let cooldownTimer = 0;

  function updateControls() {
    const label = sendButton.querySelector('span');
    const blocked = busy || !configured || Date.now() < cooldownUntil;

    sendButton.disabled = blocked;
    if (clearButton) clearButton.disabled = busy;
    if (label) label.textContent = busy ? '思考中…' : '发送';
  }

  function setConnection(state, text) {
    if (!connectionElement) return;
    connectionElement.textContent = text;
    connectionElement.classList.toggle('is-ready', state === 'ready');
    connectionElement.classList.toggle('is-error', state === 'error');
  }

  function renderQuota(quota) {
    if (!quotaElement) return;

    if (!quota?.minute || !quota?.day) {
      quotaElement.textContent = '额度未知';
      quotaElement.removeAttribute('title');
      return;
    }

    const { minute, day, tokens } = quota;
    quotaElement.textContent = `本分钟剩 ${minute.remaining} 次 · 今日剩 ${day.remaining} 次`;

    const details = [
      `本分钟 ${minute.used}/${minute.limit} 次`,
      `今日 ${day.used}/${day.limit} 次`
    ];
    if (tokens) details.push(`今日 tokens ${tokens.used}/${tokens.limit}`);
    quotaElement.title = details.join(' · ');
  }

  function scrollToBottom(smooth = true) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    messagesContainer.scrollTo({
      top: messagesContainer.scrollHeight,
      behavior: smooth && !reduceMotion ? 'smooth' : 'auto'
    });
  }

  function createMessage(role, options = {}) {
    const { text = '', markdown = false, error = false, loading = false } = options;
    const item = document.createElement('div');
    const roleLabel = document.createElement('span');
    const bubble = document.createElement('div');

    item.className = `ai-message is-${role}${error ? ' is-error' : ''}${loading ? ' is-loading' : ''}`;
    roleLabel.className = 'ai-message-role';
    roleLabel.textContent = role === 'user' ? '你' : (error ? '提示' : 'DeepSeek');
    bubble.className = 'ai-bubble';

    if (loading) {
      bubble.innerHTML = '<span class="ai-typing" role="status" aria-label="DeepSeek 正在思考"><i></i><i></i><i></i></span>';
    } else if (markdown) {
      const content = document.createElement('div');
      content.className = 'markdown-body';
      content.innerHTML = renderMarkdown(text);
      bubble.appendChild(content);
    } else {
      bubble.textContent = text;
    }

    item.append(roleLabel, bubble);
    messagesContainer.appendChild(item);
    return item;
  }

  function renderWelcome() {
    messagesContainer.replaceChildren();
    createMessage('assistant', { text: WELCOME_TEXT, markdown: true });
    scrollToBottom(false);
  }

  function startCooldown(seconds) {
    const safeSeconds = Math.max(1, Math.ceil(seconds));
    cooldownUntil = Date.now() + safeSeconds * 1000;
    window.clearTimeout(cooldownTimer);
    cooldownTimer = window.setTimeout(() => {
      cooldownUntil = 0;
      cooldownTimer = 0;
      updateControls();
    }, safeSeconds * 1000);
    updateControls();
  }

  async function refreshUsage({ announce = true } = {}) {
    try {
      const response = await fetch(apiUrl('/api/usage'), {
        headers: { Accept: 'application/json' }
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error?.message || `HTTP ${response.status}`);
      }

      configured = Boolean(data.configured);
      renderQuota(data.quota);

      if (configured) {
        setConnection('ready', `已连接 · ${data.model || 'DeepSeek'}`);
      } else {
        setConnection('error', '服务端未配置 DEEPSEEK_API_KEY');
        if (announce) {
          createMessage('assistant', {
            text: 'AI 服务尚未配置。请在服务端 `.env` 中设置 `DEEPSEEK_API_KEY`，然后重启服务。',
            error: true
          });
          scrollToBottom(false);
        }
      }
    } catch (error) {
      configured = false;
      setConnection('error', 'AI 服务未连接');
      if (quotaElement) quotaElement.textContent = '当前部署没有 API 服务';
      if (announce) {
        createMessage('assistant', {
          text: '当前页面没有连接到 AI API。请通过 Node 服务运行，或把 `quartz-api-base` 指向你的 API 地址。',
          error: true
        });
        scrollToBottom(false);
      }
    } finally {
      updateControls();
    }
  }

  async function sendMessage() {
    if (busy || !configured) return;

    if (Date.now() < cooldownUntil) {
      createMessage('assistant', {
        text: '额度暂时用完了，请稍后再试。',
        error: true
      });
      scrollToBottom();
      return;
    }

    const text = input.value.trim();
    if (!text) return;

    busy = true;
    updateControls();
    createMessage('user', { text });
    input.value = '';
    scrollToBottom();

    const requestMessages = buildRequestMessages(history, text);
    const loadingMessage = createMessage('assistant', { loading: true });
    scrollToBottom();

    try {
      const response = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ messages: requestMessages })
      });
      const data = await response.json().catch(() => null);

      if (data?.quota) renderQuota(data.quota);

      if (!response.ok || !data?.ok) {
        const problem = data?.error ?? {};
        const message = problem.message || `请求失败（HTTP ${response.status}）`;
        const retryAfter = Number(problem.retryAfterSeconds ?? response.headers.get('Retry-After') ?? 0);

        loadingMessage.remove();
        createMessage('assistant', { text: message, error: true });
        if (retryAfter > 0) startCooldown(retryAfter);
        return;
      }

      const reply = String(data.reply ?? '').trim();
      if (!reply) throw new Error('AI 返回了空回复');

      history.push(
        { role: 'user', content: text },
        { role: 'assistant', content: reply }
      );
      trimHistory(history);

      loadingMessage.remove();
      createMessage('assistant', { text: reply, markdown: true });
    } catch (error) {
      loadingMessage.remove();
      createMessage('assistant', {
        text: `请求失败：${error.message || '网络错误'}`,
        error: true
      });
    } finally {
      busy = false;
      updateControls();
      input.focus();
      scrollToBottom();
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void sendMessage();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (!sendButton.disabled) form.requestSubmit();
    }
  });

  clearButton?.addEventListener('click', () => {
    if (busy) return;
    history.length = 0;
    renderWelcome();
    input.focus();
  });

  renderWelcome();
  updateControls();
  void refreshUsage();
}
