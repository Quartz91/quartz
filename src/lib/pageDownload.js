/* =========================================================
   下载当前页面为可离线打开的静态 HTML 快照
   - 把当前生效的 CSS 内联进文件
   - 去掉 React/Vite 入口脚本，保留当前视图的 DOM
   - 把 textarea 当前值写入标签，避免丢失编辑内容
   ========================================================= */
function collectRules(sheet) {
  let css = '';

  try {
    for (const rule of sheet.cssRules) {
      if (rule.type === CSSRule.IMPORT_RULE && rule.styleSheet) {
        css += `${collectRules(rule.styleSheet)}\n`;
      } else {
        css += `${rule.cssText}\n`;
      }
    }
  } catch (error) {
    return '';
  }

  return css;
}

function collectStyleText() {
  return Array.from(document.styleSheets)
    .map(collectRules)
    .filter(Boolean)
    .join('\n');
}

function writeTextareaValue(clone, id) {
  const source = document.getElementById(id);
  const target = clone.querySelector(`#${id}`);
  if (source && target) target.textContent = source.value;
}

export function downloadCurrentPage() {
  const clone = document.documentElement.cloneNode(true);
  const styleElement = document.createElement('style');
  styleElement.textContent = collectStyleText();

  clone.querySelectorAll('script, style, link[rel="stylesheet"], link[rel="modulepreload"], #fileNotice, #toastRegion, .toast, .sakura').forEach((element) => {
    element.remove();
  });

  clone.querySelector('head')?.appendChild(styleElement);

  ['markdownInput', 'codeInput', 'aiPrompt'].forEach((id) => {
    writeTextareaValue(clone, id);
  });

  const sourceLanguage = document.getElementById('codeLanguage');
  const clonedLanguage = clone.querySelector('#codeLanguage');
  if (sourceLanguage && clonedLanguage) {
    Array.from(clonedLanguage.options).forEach((option) => {
      if (option.value === sourceLanguage.value) option.setAttribute('selected', '');
      else option.removeAttribute('selected');
    });
  }

  clone.querySelector('#codeGutter')?.removeAttribute('style');

  const html = `<!DOCTYPE html>\n${clone.outerHTML}`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = 'page.html';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
