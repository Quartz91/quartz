import { useEffect, useRef, useState } from 'react';
import { MARKDOWN_SAMPLE } from '../../../js/data/samples.js';
import { renderMarkdown } from '../../../js/modules/markdown.js';
import { readStorage, writeStorage } from '../../../js/utils/storage.js';
import { useToast } from '../../context/ToastContext.jsx';
import { handleInternalLinkClick } from '../../lib/internalLinks.js';

const STORAGE_KEY = 'quartz.markdown';

export function MarkdownPanel({ active, onNavigate }) {
  const notify = useToast();
  const [value, setValue] = useState(() => {
    const stored = readStorage(STORAGE_KEY, null);
    return stored !== null ? stored : MARKDOWN_SAMPLE;
  });
  const inputRef = useRef(null);
  const previewRef = useRef(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      writeStorage(STORAGE_KEY, value);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    const flush = () => writeStorage(STORAGE_KEY, valueRef.current);
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  function focusEditor() {
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  function resetPreviewScroll() {
    if (previewRef.current) previewRef.current.scrollTop = 0;
  }

  function handleReset() {
    setValue(MARKDOWN_SAMPLE);
    resetPreviewScroll();
    writeStorage(STORAGE_KEY, MARKDOWN_SAMPLE);
    focusEditor();
    notify('已载入 Markdown 示例');
  }

  function handleClear() {
    setValue('');
    resetPreviewScroll();
    writeStorage(STORAGE_KEY, '');
    focusEditor();
    notify('编辑区已清空');
  }

  const lineCount = value ? value.split('\n').length : 0;
  const previewHtml = value.trim()
    ? renderMarkdown(value)
    : '<p class="md-empty">开始输入 Markdown，预览会出现在这里。</p>';

  return (
    <section
      id="markdown"
      className={`module-panel lab-section${active ? ' is-active' : ''}`}
      hidden={!active}
      aria-labelledby="markdown-title"
    >
      <div className="section-head">
        <div>
          <h2 className="section-title" id="markdown-title">Markdown 实验室</h2>
          <p className="section-hint">左侧编辑，右侧实时渲染。支持标题、列表、表格、引用、任务清单与代码块高亮。</p>
        </div>
        <div className="section-actions">
          <button className="mini-btn" id="markdownReset" type="button" onClick={handleReset}>载入示例</button>
          <button className="mini-btn" id="markdownClear" type="button" onClick={handleClear}>清空</button>
        </div>
      </div>

      <div className="markdown-lab" id="markdownLab">
        <div className="lab-pane">
          <div className="pane-head">
            <span className="pane-title">MARKDOWN</span>
            <span className="pane-meta" id="markdownCount">{lineCount} 行 · {value.length} 字</span>
          </div>
          <textarea
            id="markdownInput"
            className="lab-textarea"
            spellCheck="false"
            placeholder="在这里写 Markdown…"
            aria-label="Markdown 源文"
            ref={inputRef}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onBlur={() => writeStorage(STORAGE_KEY, value)}
          />
        </div>
        <div className="lab-pane">
          <div className="pane-head">
            <span className="pane-title">PREVIEW</span>
            <span className="pane-meta">实时渲染</span>
          </div>
          <article
            id="markdownPreview"
            className="markdown-body"
            aria-label="Markdown 预览"
            ref={previewRef}
            onClick={(event) => handleInternalLinkClick(event, onNavigate)}
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        </div>
      </div>
    </section>
  );
}
