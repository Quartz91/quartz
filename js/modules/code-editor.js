/* =========================================================
   带语法高亮的代码编辑器
   - textarea 负责输入，底层 pre/code 负责高亮显示
   - 支持 Tab / Shift+Tab、Enter 自动缩进
   - 四种语言独立保存，复制与下载
   ========================================================= */
import { CODE_LANGUAGES, CODE_SAMPLES } from '../data/samples.js';
import { getLanguageLabel, highlight, normalizeLanguage } from './highlighter.js';
import { readStorage, writeStorage } from '../utils/storage.js';
import { copyText } from '../utils/clipboard.js';
import { showToast } from '../ui/toast.js';

const LANGUAGE_KEY = 'quartz.code.language';
const CODE_KEY_PREFIX = 'quartz.code.';
const VALID_LANGUAGES = new Set(Object.keys(CODE_LANGUAGES));

function initialLanguage(select) {
  const stored = readStorage(LANGUAGE_KEY, null);
  const normalizedStored = stored ? normalizeLanguage(stored) : null;
  if (normalizedStored && VALID_LANGUAGES.has(normalizedStored)) return normalizedStored;

  const fromSelect = normalizeLanguage(select?.value ?? 'javascript');
  return VALID_LANGUAGES.has(fromSelect) ? fromSelect : 'javascript';
}

export function initCodeEditor() {
  const root = document.getElementById('codeEditor');
  const input = document.getElementById('codeInput');
  const highlightLayer = root?.querySelector('.editor-highlight');
  const highlightCode = document.getElementById('codeHighlight');
  const gutter = document.getElementById('codeGutter');
  const languageSelect = document.getElementById('codeLanguage');
  const fileName = document.getElementById('codeFileName');
  const status = document.getElementById('codeStatus');
  const copyButton = document.getElementById('codeCopy');
  const downloadButton = document.getElementById('codeDownload');
  const resetButton = document.getElementById('codeReset');

  if (!root || !input || !highlightLayer || !highlightCode || !gutter || !languageSelect) return;

  let currentLanguage = initialLanguage(languageSelect);
  const state = {};

  for (const language of VALID_LANGUAGES) {
    state[language] = readStorage(`${CODE_KEY_PREFIX}${language}`, null);
  }

  if (state[currentLanguage] === null) {
    state[currentLanguage] = input.value || CODE_SAMPLES[currentLanguage];
  }

  for (const language of VALID_LANGUAGES) {
    if (state[language] === null) state[language] = CODE_SAMPLES[language];
  }

  let frameId = 0;
  let saveTimer = 0;

  function persistCurrent() {
    state[currentLanguage] = input.value;
    writeStorage(`${CODE_KEY_PREFIX}${currentLanguage}`, input.value);
  }

  function flushSave() {
    if (saveTimer) {
      window.clearTimeout(saveTimer);
      saveTimer = 0;
    }
    persistCurrent();
  }

  function scheduleSave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      saveTimer = 0;
      persistCurrent();
    }, 280);
  }

  function syncScroll() {
    highlightLayer.scrollTop = input.scrollTop;
    highlightLayer.scrollLeft = input.scrollLeft;
    gutter.style.transform = `translateY(${-input.scrollTop}px)`;
  }

  function render() {
    const value = input.value;
    const lineCount = value.split('\n').length;

    highlightCode.innerHTML = highlight(value, currentLanguage);
    gutter.innerHTML = Array.from(
      { length: lineCount },
      (_, index) => `<span>${index + 1}</span>`
    ).join('');

    if (status) {
      status.textContent = `${CODE_LANGUAGES[currentLanguage].label} · ${lineCount} 行`;
    }

    syncScroll();
  }

  function scheduleRender() {
    if (frameId) return;
    frameId = window.requestAnimationFrame(() => {
      frameId = 0;
      render();
    });
  }

  function dispatchInput() {
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function getSelectedLineRange() {
    const value = input.value;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = value.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = value.length;
    return { start, end, lineStart, lineEnd };
  }

  function indentSelection() {
    if (input.selectionStart === input.selectionEnd) {
      input.setRangeText('  ', input.selectionStart, input.selectionEnd, 'end');
      dispatchInput();
      return;
    }

    const { start, end, lineStart, lineEnd } = getSelectedLineRange();
    const block = input.value.slice(lineStart, lineEnd);
    const lineCount = block.split('\n').length;

    input.setRangeText(block.replace(/^/gm, '  '), lineStart, lineEnd, 'preserve');
    input.selectionStart = start + 2;
    input.selectionEnd = end + lineCount * 2;
    dispatchInput();
  }

  function dedentSelection() {
    const { start, end, lineStart, lineEnd } = getSelectedLineRange();
    const block = input.value.slice(lineStart, lineEnd);
    const lines = block.split('\n');
    let removedFromFirstLine = 0;
    let removedTotal = 0;

    const updated = lines.map((line, index) => {
      const removal = /^ {1,2}/.exec(line)?.[0].length ?? 0;
      removedTotal += removal;
      if (index === 0) removedFromFirstLine = removal;
      return line.slice(removal);
    }).join('\n');

    if (!removedTotal) return;

    const offsetInFirstLine = start - lineStart;
    const removedBeforeStart = Math.min(removedFromFirstLine, offsetInFirstLine);

    input.setRangeText(updated, lineStart, lineEnd, 'preserve');
    input.selectionStart = Math.max(lineStart, start - removedBeforeStart);
    input.selectionEnd = Math.max(lineStart, end - removedTotal);
    dispatchInput();
  }

  function handleTab(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.shiftKey) dedentSelection();
    else indentSelection();
  }

  function handleEnter(event) {
    if (event.isComposing || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    if (input.selectionStart !== input.selectionEnd) return;

    const start = input.selectionStart;
    const value = input.value;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const beforeCursor = value.slice(lineStart, start);
    const indentation = /^[ \t]*/.exec(beforeCursor)?.[0] ?? '';
    const trimmed = beforeCursor.replace(/[ \t]+$/, '');

    let extraIndent = '';
    if (/[{[(]$/.test(trimmed)) {
      extraIndent = '  ';
    } else if (
      currentLanguage === 'html' &&
      /<[A-Za-z][^>]*>$/.test(trimmed) &&
      !/\/>$/.test(trimmed)
    ) {
      extraIndent = '  ';
    }

    event.preventDefault();
    input.setRangeText(`\n${indentation}${extraIndent}`, start, input.selectionEnd, 'end');
    dispatchInput();
  }

  function setLanguage(language) {
    const normalized = normalizeLanguage(language);
    if (!VALID_LANGUAGES.has(normalized)) return;

    flushSave();
    currentLanguage = normalized;
    languageSelect.value = normalized;
    input.value = state[normalized];
    if (fileName) fileName.textContent = CODE_LANGUAGES[normalized].file;
    input.setAttribute('aria-label', `${CODE_LANGUAGES[normalized].label} 代码编辑器`);
    writeStorage(LANGUAGE_KEY, normalized);

    render();
    input.scrollTop = 0;
    input.scrollLeft = 0;
    syncScroll();
    input.focus({ preventScroll: true });
  }

  languageSelect.value = currentLanguage;
  input.value = state[currentLanguage];
  if (fileName) fileName.textContent = CODE_LANGUAGES[currentLanguage].file;
  input.setAttribute('aria-label', `${CODE_LANGUAGES[currentLanguage].label} 代码编辑器`);

  input.addEventListener('input', () => {
    state[currentLanguage] = input.value;
    scheduleRender();
    scheduleSave();
  });

  input.addEventListener('scroll', syncScroll, { passive: true });
  input.addEventListener('blur', flushSave);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      handleTab(event);
      return;
    }

    if (event.key === 'Enter') {
      handleEnter(event);
    }
  });

  languageSelect.addEventListener('change', () => {
    setLanguage(languageSelect.value);
  });

  copyButton?.addEventListener('click', async () => {
    const copied = await copyText(input.value);
    showToast(
      copied ? '代码已复制到剪贴板' : '复制失败，请手动选择代码复制',
      copied ? 'success' : 'error'
    );
  });

  downloadButton?.addEventListener('click', () => {
    const language = CODE_LANGUAGES[currentLanguage];
    const blob = new Blob([input.value], { type: `${language.mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = language.file;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`已下载 ${language.file}`);
  });

  resetButton?.addEventListener('click', () => {
    input.value = CODE_SAMPLES[currentLanguage];
    state[currentLanguage] = input.value;
    persistCurrent();
    render();
    input.focus({ preventScroll: true });
    showToast(`已恢复 ${getLanguageLabel(currentLanguage)} 示例`);
  });

  window.addEventListener('pagehide', flushSave);

  render();
}
