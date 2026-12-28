/* =========================================================
   下载当前页面为 HTML
   导出前清理运行时 DOM，避免飘落花瓣、动画样式等污染源码。
   ========================================================= */
export function initPageDownload() {
  const button = document.getElementById('downloadHtml');
  if (!button) return;

  button.addEventListener('click', () => {
    const clone = document.documentElement.cloneNode(true);

    clone.querySelectorAll('.sakura, .toast').forEach((element) => element.remove());
    clone.querySelectorAll('.skill-fill').forEach((element) => element.removeAttribute('style'));

    // 导出时把 textarea 的当前值写入标签内容，下载后的页面在没有
    // localStorage 的新域名/文件位置下也能恢复当前编辑内容。
    ['markdownInput', 'codeInput', 'aiPrompt'].forEach((id) => {
      const source = document.getElementById(id);
      const target = clone.querySelector(`#${id}`);
      if (source && target) target.textContent = source.value;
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

    const typing = clone.querySelector('#typing');
    if (typing) typing.textContent = typing.dataset.initial ?? '';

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
  });
}
