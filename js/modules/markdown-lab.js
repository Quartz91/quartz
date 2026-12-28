/* =========================================================
   Markdown 实验室
   负责编辑区事件、实时预览、字数统计与本地保存。
   ========================================================= */
import { MARKDOWN_SAMPLE } from '../data/samples.js';
import { renderMarkdown } from './markdown.js';
import { readStorage, writeStorage } from '../utils/storage.js';
import { showToast } from '../ui/toast.js';

const STORAGE_KEY = 'quartz.markdown';

export function initMarkdownLab() {
  const input = document.getElementById('markdownInput');
  const preview = document.getElementById('markdownPreview');
  const count = document.getElementById('markdownCount');
  const resetButton = document.getElementById('markdownReset');
  const clearButton = document.getElementById('markdownClear');

  if (!input || !preview) return;

  const stored = readStorage(STORAGE_KEY, null);
  input.value = stored !== null ? stored : (input.value || MARKDOWN_SAMPLE);

  let frameId = 0;
  let saveTimer = 0;

  function render() {
    const value = input.value;
    preview.innerHTML = renderMarkdown(value);

    if (!value.trim()) {
      preview.innerHTML = '<p class="md-empty">开始输入 Markdown，预览会出现在这里。</p>';
    }

    if (count) {
      const lines = value ? value.split('\n').length : 0;
      count.textContent = `${lines} 行 · ${value.length} 字`;
    }
  }

  function save() {
    writeStorage(STORAGE_KEY, input.value);
  }

  function scheduleRender() {
    if (frameId) return;
    frameId = window.requestAnimationFrame(() => {
      frameId = 0;
      render();
    });
  }

  function scheduleSave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(save, 280);
  }

  function flushSave() {
    window.clearTimeout(saveTimer);
    saveTimer = 0;
    save();
  }

  input.addEventListener('input', () => {
    scheduleRender();
    scheduleSave();
  });

  input.addEventListener('blur', () => {
    flushSave();
  });

  resetButton?.addEventListener('click', () => {
    input.value = MARKDOWN_SAMPLE;
    preview.scrollTop = 0;
    render();
    save();
    input.focus();
    showToast('已载入 Markdown 示例');
  });

  clearButton?.addEventListener('click', () => {
    input.value = '';
    preview.scrollTop = 0;
    render();
    save();
    input.focus();
    showToast('编辑区已清空');
  });

  render();

  window.addEventListener('pagehide', flushSave);
}
