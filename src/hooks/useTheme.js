import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { readStorage, writeStorage } from '../../js/utils/storage.js';

const STORAGE_KEY = 'quartz.theme';
const THEME_COLORS = {
  dark: '#1a1033',
  light: '#fff7fd'
};

function normalizeTheme(value) {
  return value === 'light' || value === 'dark' ? value : null;
}

function initialTheme() {
  const rootTheme = normalizeTheme(document.documentElement.dataset.theme);
  const storedTheme = normalizeTheme(readStorage(STORAGE_KEY, null));
  return rootTheme ?? storedTheme ?? 'dark';
}

export function useTheme() {
  const [theme, setTheme] = useState(initialTheme);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const themeColor = document.getElementById('themeColor');

    root.dataset.theme = theme;
    themeColor?.setAttribute('content', THEME_COLORS[theme]);
    writeStorage(STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== STORAGE_KEY) return;
      setTheme(event.newValue === 'light' ? 'light' : 'dark');
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  return {
    theme,
    toggleTheme,
    themeLabel: theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'
  };
}
