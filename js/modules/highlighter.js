/* =========================================================
   轻量语法高亮器
   - 纯正则 Sticky 扫描，不依赖 Prism / highlight.js
   - 所有输出都经过 HTML 转义，避免代码内容注入
   - 与 Markdown 代码块共用同一套 token 样式
   ========================================================= */

const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ESCAPE_MAP[character]);
}

const JS_KEYWORDS = /\b(?:as|async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|from|function|get|if|import|in|instanceof|let|new|of|return|set|static|super|switch|this|throw|try|typeof|var|void|while|with|yield)\b/;
const JS_LITERALS = /\b(?:false|Infinity|NaN|null|true|undefined)\b/;
const JS_NUMBERS = /\b(?:0[bB][01]+|0[oO][0-7]+|0[xX][\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?n?)\b/;
const JS_FUNCTION = /\b[A-Za-z_$][\w$]*(?=\s*\()/;

const STYLES = {
  javascript: [
    { type: 'comment', re: /\/\*[\s\S]*?\*\/|\/\/[^\n]*/ },
    { type: 'string', re: /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/ },
    { type: 'keyword', re: JS_KEYWORDS },
    { type: 'boolean', re: JS_LITERALS },
    { type: 'number', re: JS_NUMBERS },
    { type: 'function', re: JS_FUNCTION },
    { type: 'punctuation', re: /[{}()[\].,;]/ },
    { type: 'operator', re: /=>|===|!==|==|!=|<=|>=|&&|\|\||\?\?|[+\-*/%=<>!&|^~?:]/ }
  ],

  html: [
    { type: 'comment', re: /<!--[\s\S]*?-->/ },
    { type: 'keyword', re: /<!DOCTYPE[^>]*>/i },
    { type: 'tag', re: /<\/?[A-Za-z][\w:-]*/ },
    { type: 'attr', re: /[A-Za-z_:][\w:.-]*(?=\s*=)/ },
    { type: 'string', re: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/ },
    { type: 'operator', re: /=/ },
    { type: 'punctuation', re: /\/?>/ }
  ],

  css: [
    { type: 'comment', re: /\/\*[\s\S]*?\*\// },
    { type: 'string', re: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/ },
    { type: 'keyword', re: /@[\w-]+/ },
    { type: 'constant', re: /#[\da-fA-F]{3,8}\b/ },
    { type: 'number', re: /-?(?:\d+\.?\d*|\.\d+)(?:%|px|em|rem|vh|vw|vmin|vmax|s|ms|deg|rad|turn|fr)?/i },
    { type: 'property', re: /[-\w]+(?=\s*:)/ },
    { type: 'function', re: /[-\w]+(?=\()/ },
    { type: 'punctuation', re: /[{}();:,]/ },
    { type: 'operator', re: /[>+~*=\/]/ }
  ],

  json: [
    { type: 'property', re: /"(?:\\.|[^"\\])*"(?=\s*:)/ },
    { type: 'string', re: /"(?:\\.|[^"\\])*"/ },
    { type: 'number', re: /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/ },
    { type: 'boolean', re: /\b(?:false|null|true)\b/ },
    { type: 'punctuation', re: /[{}[\],:]/ }
  ]
};

const RULES = Object.fromEntries(
  Object.entries(STYLES).map(([language, rules]) => [
    language,
    rules.map(({ type, re }) => ({
      type,
      re: new RegExp(re.source, `${re.flags}y`)
    }))
  ])
);

const ALIASES = {
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'javascript',
  tsx: 'javascript',
  htm: 'html',
  xml: 'html',
  svg: 'html',
  scss: 'css',
  sass: 'css',
  less: 'css',
  jsonc: 'json'
};

const LANGUAGE_NAMES = {
  javascript: 'JavaScript',
  html: 'HTML',
  css: 'CSS',
  json: 'JSON'
};

export function normalizeLanguage(language) {
  const normalized = String(language ?? '')
    .trim()
    .toLowerCase()
    .replace(/^language-/, '');

  if (!normalized) return 'text';
  if (RULES[normalized]) return normalized;
  return ALIASES[normalized] ?? normalized;
}

export function getLanguageLabel(language) {
  const normalized = normalizeLanguage(language);
  if (LANGUAGE_NAMES[normalized]) return LANGUAGE_NAMES[normalized];
  if (normalized === 'text') return 'TEXT';
  return normalized.toUpperCase();
}

function tokenize(code, rules) {
  const output = [];
  let index = 0;
  let plainStart = 0;

  while (index < code.length) {
    let matched = null;

    for (const rule of rules) {
      rule.re.lastIndex = index;
      const match = rule.re.exec(code);
      if (match && match[0].length > 0) {
        matched = { type: rule.type, text: match[0] };
        break;
      }
    }

    if (!matched) {
      index += 1;
      continue;
    }

    if (index > plainStart) {
      output.push(escapeHtml(code.slice(plainStart, index)));
    }

    output.push(`<span class="tok-${matched.type}">${escapeHtml(matched.text)}</span>`);
    index += matched.text.length;
    plainStart = index;
  }

  if (plainStart < code.length) {
    output.push(escapeHtml(code.slice(plainStart)));
  }

  return output.join('');
}

export function highlight(code, language = 'text') {
  const source = String(code ?? '');
  const normalized = normalizeLanguage(language);
  const rules = RULES[normalized];

  if (!rules) return escapeHtml(source);
  return tokenize(source, rules);
}
