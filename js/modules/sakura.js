/* =========================================================
   樱花飘落装饰层
   ========================================================= */
export function initSakura() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const smallScreen = window.matchMedia('(max-width: 640px)').matches;
  const count = smallScreen ? 12 : 18;
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < count; index += 1) {
    const petal = document.createElement('div');
    const size = 8 + Math.random() * 10;

    petal.className = 'sakura';
    petal.setAttribute('aria-hidden', 'true');
    petal.style.left = `${Math.random() * 100}vw`;
    petal.style.width = `${size}px`;
    petal.style.height = `${size}px`;
    petal.style.animationDuration = `${6 + Math.random() * 8}s`;
    petal.style.animationDelay = `${Math.random() * 10}s`;
    fragment.appendChild(petal);
  }

  document.body.appendChild(fragment);
}
