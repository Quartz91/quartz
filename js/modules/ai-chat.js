/* =========================================================
   DeepSeek AI 对话入口
   DeepSeek 官网不适合被 iframe 嵌入，因此这里使用官方跳转：
   - 页面内直接把问题复制到剪贴板
   - 在新标签页打开 https://www.deepseek.com/
   ========================================================= */
import { copyText } from '../utils/clipboard.js';
import { showToast } from '../ui/toast.js';

const DEEPSEEK_URL = 'https://www.deepseek.com/';

function openDeepSeek() {
  const anchor = document.createElement('a');
  anchor.href = DEEPSEEK_URL;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function initAiChat() {
  const input = document.getElementById('aiPrompt');
  const button = document.getElementById('aiOpen');
  if (!button) return;

  async function openWithPrompt() {
    const prompt = input?.value.trim() ?? '';

    if (!prompt) {
      openDeepSeek();
      showToast('已打开 DeepSeek，登录后即可开始对话');
      return;
    }

    // 先发起复制请求，再打开新标签页：Clipboard API 要求文档仍处于聚焦状态。
    const copyResult = copyText(prompt);
    openDeepSeek();
    const copied = await copyResult;
    showToast(
      copied
        ? '问题已复制，到 DeepSeek 里粘贴即可发送'
        : '已打开 DeepSeek，自动复制失败，请手动复制问题',
      copied ? 'success' : 'error'
    );
  }

  button.addEventListener('click', openWithPrompt);

  input?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      openWithPrompt();
    }
  });
}
