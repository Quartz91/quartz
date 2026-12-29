import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { CODE_LANGUAGES, CODE_SAMPLES } from '../../../js/data/samples.js';
import { getLanguageLabel, highlight, normalizeLanguage } from '../../../js/modules/highlighter.js';
import { readStorage, writeStorage } from '../../../js/utils/storage.js';
import { copyText } from '../../../js/utils/clipboard.js';
import { useToast } from '../../context/ToastContext.jsx';
import { downloadFile } from '../../lib/download.js';

const LANGUAGE_KEY = 'quartz.code.language';
const CODE_KEY_PREFIX = 'quartz.code.';
const VALID_LANGUAGES = new Set(Object.keys(CODE_LANGUAGES));

function initialLanguage() {
  const stored = readStorage(LANGUAGE_KEY, null);
  const normalizedStored = stored ? normalizeLanguage(stored) : null;
  if (normalizedStored && VALID_LANGUAGES.has(normalizedStored)) return normalizedStored;

  const normalized = normalizeLanguage('javascript');
  return VALID_LANGUAGES.has(normalized) ? normalized : 'javascript';
}

function initialCodes() {
  const next = {};

  for (const language of VALID_LANGUAGES) {
    const stored = readStorage(`${CODE_KEY_PREFIX}${language}`, null);
    next[language] = stored !== null ? stored : CODE_SAMPLES[language];
  }

  return next;
}

export function CodePanel({ active }) {
  const notify = useToast();
  const [language, setLanguage] = useState(initialLanguage);
  const [codes, setCodes] = useState(initialCodes);
  const inputRef = useRef(null);
  const highlightRef = useRef(null);
  const gutterRef = useRef(null);
  const pendingSelectionRef = useRef(null);
  const pendingFocusRef = useRef(false);
  const latestRef = useRef({ language, codes });
  latestRef.current = { language, codes };

  const code = codes[language] ?? '';
  const lineCount = code.split('\n').length;
  const highlighted = useMemo(() => highlight(code, language), [code, language]);
  const meta = CODE_LANGUAGES[language];
  const statusLabel = getLanguageLabel(language);

  const syncScroll = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;

    if (highlightRef.current) {
      highlightRef.current.scrollTop = input.scrollTop;
      highlightRef.current.scrollLeft = input.scrollLeft;
    }

    if (gutterRef.current) {
      gutterRef.current.style.transform = `translateY(${-input.scrollTop}px)`;
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      writeStorage(`${CODE_KEY_PREFIX}${language}`, code);
    }, 280);

    return () => window.clearTimeout(timer);
  }, [code, language]);

  useEffect(() => {
    const flush = () => {
      const latest = latestRef.current;
      writeStorage(`${CODE_KEY_PREFIX}${latest.language}`, latest.codes[latest.language] ?? '');
    };

    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  useLayoutEffect(() => {
    const selection = pendingSelectionRef.current;
    if (!selection) return;

    if (inputRef.current) {
      inputRef.current.setSelectionRange(selection.start, selection.end);
    }
    pendingSelectionRef.current = null;
  }, [codes, language]);

  useLayoutEffect(() => {
    if (!pendingFocusRef.current) return;
    pendingFocusRef.current = false;

    const input = inputRef.current;
    if (input) {
      input.scrollTop = 0;
      input.scrollLeft = 0;
      input.focus({ preventScroll: true });
      input.setSelectionRange(0, 0);
    }
    syncScroll();
  }, [language, syncScroll]);

  useLayoutEffect(() => {
    syncScroll();
  }, [code, language, syncScroll]);

  function updateCode(nextValue, selection = null) {
    if (selection) pendingSelectionRef.current = selection;
    setCodes((current) => ({ ...current, [language]: nextValue }));
  }

  function handleTab(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();

    const input = event.currentTarget;
    const value = input.value;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = value.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = value.length;
    const block = value.slice(lineStart, lineEnd);

    if (event.shiftKey) {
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

      const offset = start - lineStart;
      const removedBeforeStart = Math.min(removedFromFirstLine, offset);
      const nextValue = value.slice(0, lineStart) + updated + value.slice(lineEnd);

      updateCode(nextValue, {
        start: Math.max(lineStart, start - removedBeforeStart),
        end: Math.max(lineStart, end - removedTotal)
      });
      return;
    }

    if (start === end) {
      const nextValue = `${value.slice(0, start)}  ${value.slice(end)}`;
      updateCode(nextValue, { start: start + 2, end: start + 2 });
      return;
    }

    const selectedLineCount = block.split('\n').length;
    const nextValue = value.slice(0, lineStart) + block.replace(/^/gm, '  ') + value.slice(lineEnd);

    updateCode(nextValue, {
      start: start + 2,
      end: end + selectedLineCount * 2
    });
  }

  function handleEnter(event) {
    if (event.isComposing || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;

    const input = event.currentTarget;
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
      language === 'html'
      && /<[A-Za-z][^>]*>$/.test(trimmed)
      && !/\/>$/.test(trimmed)
    ) {
      extraIndent = '  ';
    }

    event.preventDefault();
    const insert = `\n${indentation}${extraIndent}`;
    const nextValue = value.slice(0, start) + insert + value.slice(input.selectionEnd);
    updateCode(nextValue, { start: start + insert.length, end: start + insert.length });
  }

  function handleKeyDown(event) {
    if (event.key === 'Tab') {
      handleTab(event);
      return;
    }

    if (event.key === 'Enter') {
      handleEnter(event);
    }
  }

  function handleLanguageChange(event) {
    const next = normalizeLanguage(event.target.value);
    if (!VALID_LANGUAGES.has(next) || next === language) return;

    writeStorage(`${CODE_KEY_PREFIX}${language}`, code);
    writeStorage(LANGUAGE_KEY, next);
    pendingFocusRef.current = true;
    setLanguage(next);
  }

  async function handleCopy() {
    const copied = await copyText(code);
    notify(
      copied ? '代码已复制到剪贴板' : '复制失败，请手动选择代码复制',
      copied ? 'success' : 'error'
    );
  }

  function handleDownload() {
    downloadFile(meta.file, code, `${meta.mime};charset=utf-8`);
    notify(`已下载 ${meta.file}`);
  }

  function handleReset() {
    const sample = CODE_SAMPLES[language];
    setCodes((current) => ({ ...current, [language]: sample }));
    writeStorage(`${CODE_KEY_PREFIX}${language}`, sample);
    notify(`已恢复 ${statusLabel} 示例`);

    window.requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus({ preventScroll: true });
      input.setSelectionRange(0, 0);
      input.scrollTop = 0;
      input.scrollLeft = 0;
      syncScroll();
    });
  }

  function handleCodeChange(event) {
    updateCode(event.target.value);
  }

  return (
    <section
      id="code"
      className={`module-panel lab-section${active ? ' is-active' : ''}`}
      hidden={!active}
      aria-labelledby="code-title"
    >
      <div className="section-head">
        <div>
          <h2 className="section-title" id="code-title">代码编辑器</h2>
          <p className="section-hint">
            原生实现的高亮编辑器，不依赖任何外部库。支持 HTML、CSS、JavaScript 与 JSON，内容会自动保存在本地。
          </p>
        </div>
      </div>

      <div className="code-editor" id="codeEditor">
        <div className="code-toolbar">
          <div className="code-file">
            <span className="window-dots" aria-hidden="true"><i /><i /><i /></span>
            <span className="code-file-name" id="codeFileName">{meta.file}</span>
          </div>
          <div className="code-actions">
            <label className="sr-only" htmlFor="codeLanguage">代码语言</label>
            <span className="select-wrap">
              <select
                id="codeLanguage"
                className="mini-select"
                value={language}
                onChange={handleLanguageChange}
              >
                {Object.entries(CODE_LANGUAGES).map(([value, item]) => (
                  <option value={value} key={value}>{item.label}</option>
                ))}
              </select>
            </span>
            <button className="mini-btn" id="codeCopy" type="button" onClick={handleCopy}>复制</button>
            <button className="mini-btn" id="codeDownload" type="button" onClick={handleDownload}>下载</button>
            <button className="mini-btn" id="codeReset" type="button" onClick={handleReset}>示例</button>
          </div>
        </div>

        <div className="code-body">
          <div className="editor-gutter" aria-hidden="true">
            <div className="editor-gutter-inner" id="codeGutter" ref={gutterRef}>
              {Array.from({ length: lineCount }, (_, index) => (
                <span key={index + 1}>{index + 1}</span>
              ))}
            </div>
          </div>
          <div className="editor-stage">
            <pre className="editor-highlight" aria-hidden="true" ref={highlightRef}>
              <code
                id="codeHighlight"
                dangerouslySetInnerHTML={{ __html: highlighted }}
              />
            </pre>
            <textarea
              id="codeInput"
              className="editor-input"
              aria-label={`${statusLabel} 代码编辑器`}
              spellCheck="false"
              wrap="off"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              value={code}
              onChange={handleCodeChange}
              onKeyDown={handleKeyDown}
              onScroll={syncScroll}
              onBlur={() => writeStorage(`${CODE_KEY_PREFIX}${language}`, code)}
              ref={inputRef}
            />
          </div>
        </div>

        <div className="code-footer">
          <span id="codeStatus">{statusLabel} · {lineCount} 行</span>
          <span className="code-hint">Tab 缩进 · Enter 自动缩进 · 自动保存</span>
        </div>
      </div>
    </section>
  );
}
