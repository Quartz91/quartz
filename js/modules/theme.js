/* =========================================================
   主题切换
   - 默认保持原站的深色星夜主题
   - 支持 light / dark 切换与 localStorage 持久化
   - 监听 storage 事件，实现多标签页同步
   ========================================================= */
import { readStorage, writeStorage } from '../utils/storage.js';

const STORAGE_KEY = 'quartz.theme';
const THEME_COLORS = {
  dark: '#1a1033',
  light: '#fff7fd'
};

function normalizeTheme(value) {
  return value === 'light' || value === 'dark' ? value : null;
}

export function initTheme() {
  const root = document.documentElement;
  const button = document.getElementById('themeToggle');
  const themeColor = document.getElementById('themeColor');

  let current = normalizeTheme(root.dataset.theme) ?? normalizeTheme(readStorage(STORAGE_KEY)) ?? 'dark';

  function applyTheme(theme) {
    current = theme === 'light' ? 'light' : 'dark';
    root.dataset.theme = current;

    if (themeColor) {
      themeColor.setAttribute('content', THEME_COLORS[current]);
    }

    if (button) {
      const label = current === 'dark' ? '切换到浅色主题' : '切换到深色主题';
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
    }
  }

  applyTheme(current);

  button?.addEventListener('click', () => {
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    writeStorage(STORAGE_KEY, next);

    document.dispatchEvent(new CustomEvent('quartz:themechange', {
      detail: { theme: next }
    }));
  });

  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next = normalizeTheme(event.newValue) ?? 'dark';
    if (next !== current) applyTheme(next);
  });
}
