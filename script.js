/* ===== 1. 打字机效果 ===== */
(function initTyping(){
  const texts = ["全栈开发者", "用代码描绘幻想世界 ✨", "Quartz"];
  const typingEl = document.getElementById('typing');
  if(!typingEl) return;
  let ti = 0, ci = 0, deleting = false;

  function typeLoop(){
    const cur = texts[ti];
    if(!deleting){
      typingEl.textContent = cur.slice(0, ++ci);
      if(ci === cur.length){
        deleting = true;
        setTimeout(typeLoop, 1600);
        return;
      }
      setTimeout(typeLoop, 80);
    }else{
      typingEl.textContent = cur.slice(0, --ci);
      if(ci === 0){
        deleting = false;
        ti = (ti + 1) % texts.length;
        setTimeout(typeLoop, 300);
        return;
      }
      setTimeout(typeLoop, 40);
    }
  }
  typeLoop();
})();

/* ===== 2. 技能条动画 ===== */
(function initSkillBars(){
  const fills = document.querySelectorAll('.skill-fill');
  if(!fills.length) return;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if(e.isIntersecting){
        e.target.style.width = e.target.dataset.width;
        observer.unobserve(e.target);
      }
    });
  }, {threshold: 0.4});
  fills.forEach(f => observer.observe(f));
})();

/* ===== 3. 樱花飘落 ===== */
(function initSakura(){
  const count = 18;
  const frag = document.createDocumentFragment();
  for(let i = 0; i < count; i++){
    const s = document.createElement('div');
    s.className = 'sakura';
    s.setAttribute('aria-hidden', 'true');
    s.style.left = Math.random() * 100 + 'vw';
    s.style.animationDuration = (6 + Math.random() * 8) + 's';
    s.style.animationDelay = (Math.random() * 10) + 's';
    const size = 8 + Math.random() * 10;
    s.style.width = size + 'px';
    s.style.height = size + 'px';
    frag.appendChild(s);
  }
  document.body.appendChild(frag);
})();

/* ===== 4. 下载当前页面为 HTML（导出干净源码） ===== */
(function initDownload(){
  const btn = document.getElementById('downloadHtml');
  if(!btn) return;

  btn.addEventListener('click', () => {
    const clone = document.documentElement.cloneNode(true);

    // 清理运行时 DOM 改动，避免导出文件被污染
    clone.querySelectorAll('.sakura').forEach(el => el.remove());
    clone.querySelectorAll('.skill-fill').forEach(el => el.removeAttribute('style'));

    const typing = clone.querySelector('#typing');
    if(typing) typing.textContent = typing.dataset.initial || '';

    const html = '<!DOCTYPE html>\n' + clone.outerHTML;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'page.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
})();