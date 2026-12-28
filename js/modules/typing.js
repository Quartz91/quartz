/* =========================================================
   Hero 打字机效果
   用户开启“减少动态效果”时直接显示静态文案。
   ========================================================= */
const TEXTS = ['全栈开发者', '用代码描绘幻想世界 ✨', 'Quartz'];

export function initTyping() {
  const element = document.getElementById('typing');
  if (!element) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    element.textContent = TEXTS[0];
    return;
  }

  let textIndex = 0;
  let characterIndex = 0;
  let deleting = false;

  function tick() {
    const current = TEXTS[textIndex];

    if (!deleting) {
      characterIndex += 1;
      element.textContent = current.slice(0, characterIndex);

      if (characterIndex === current.length) {
        deleting = true;
        window.setTimeout(tick, 1600);
        return;
      }

      window.setTimeout(tick, 80);
      return;
    }

    characterIndex -= 1;
    element.textContent = current.slice(0, characterIndex);

    if (characterIndex === 0) {
      deleting = false;
      textIndex = (textIndex + 1) % TEXTS.length;
      window.setTimeout(tick, 300);
      return;
    }

    window.setTimeout(tick, 40);
  }

  tick();
}
