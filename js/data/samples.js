/* =========================================================
   演示数据：集中存放默认内容，组件只负责交互与渲染。
   ========================================================= */

export const MARKDOWN_SAMPLE = [
  '# 你好，Quartz ✨',
  '',
  '这是一个由**原生 ES Module** 驱动的 Markdown 渲染器。左侧输入，右侧即时预览。',
  '',
  '## 它能做什么',
  '',
  '- [x] 标题、段落、强调与删除线',
  '- [x] 链接、引用、表格与代码块',
  '- [x] 嵌套列表',
  '  - 支持 **粗体**、*斜体*、~~删除线~~ 与 `行内代码`',
  '  - 任务清单会自动渲染成复选框',
  '- [ ] 更多语法等你来补充',
  '',
  '> 灵感来自星夜与樱花，也来自每一次敲下回车。',
  '',
  '### 代码高亮',
  '',
  '```javascript',
  "const themes = ['dark', 'light'];",
  '',
  'function greet(name) {',
  '  return `你好，${name}！`;',
  '}',
  '',
  "console.log(greet('Quartz'));",
  '```',
  '',
  '| 模块 | 职责 |',
  '| --- | --- |',
  '| `theme.js` | 主题切换与持久化 |',
  '| `markdown.js` | 安全渲染 Markdown |',
  '| `code-editor.js` | 带高亮的代码编辑器 |',
  '',
  '---',
  '',
  '[前往 DeepSeek](https://www.deepseek.com/) · [打开代码编辑器](#code) · [和 AI 对话](#ai)'
].join('\n');

export const CODE_LANGUAGES = {
  javascript: {
    label: 'JavaScript',
    file: 'script.js',
    mime: 'text/javascript'
  },
  html: {
    label: 'HTML',
    file: 'index.html',
    mime: 'text/html'
  },
  css: {
    label: 'CSS',
    file: 'style.css',
    mime: 'text/css'
  },
  json: {
    label: 'JSON',
    file: 'data.json',
    mime: 'application/json'
  }
};

export const CODE_SAMPLES = {
  javascript: [
    '// 主题切换：把选择保存到本地',
    "const STORAGE_KEY = 'quartz.theme';",
    '',
    'const themes = {',
    "  dark: { label: '星夜', accent: '#ff9ec4' },",
    "  light: { label: '晨光', accent: '#d85f95' }",
    '};',
    '',
    'function applyTheme(theme) {',
    "  const next = theme === 'light' ? 'light' : 'dark';",
    '  document.documentElement.dataset.theme = next;',
    '  localStorage.setItem(STORAGE_KEY, next);',
    '  return themes[next];',
    '}',
    '',
    "document.querySelector('#themeToggle')?.addEventListener('click', () => {",
    "  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');",
    '});'
  ].join('\n'),

  html: [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '  <meta charset="UTF-8" />',
    '  <title>Quartz</title>',
    '  <link rel="stylesheet" href="style.css" />',
    '</head>',
    '<body>',
    '  <main class="container">',
    '    <h1>你好，星野 ✨</h1>',
    '    <p>慢慢来，比较快。</p>',
    '  </main>',
    '</body>',
    '</html>'
  ].join('\n'),

  css: [
    ':root {',
    '  --pink: #ff9ec4;',
    '  --purple: #b18cff;',
    '  --bg: #1a1033;',
    '}',
    '',
    '.hero {',
    '  display: flex;',
    '  gap: 1.5rem;',
    '  padding: 2rem;',
    '  border-radius: 28px;',
    '  background: rgba(255, 255, 255, 0.08);',
    '  backdrop-filter: blur(16px);',
    '}'
  ].join('\n'),

  json: [
    '{',
    '  "name": "Quartz",',
    '  "themes": ["dark", "light"],',
    '  "modules": {',
    '    "markdown": true,',
    '    "editor": true,',
    '    "ai": "https://www.deepseek.com/"',
    '  }',
    '}'
  ].join('\n')
};
