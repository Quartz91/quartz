/* =========================================================
   技能条进入视口动画
   ========================================================= */
export function initSkillBars() {
  const bars = Array.from(document.querySelectorAll('.skill-bar'));
  if (!bars.length) return;

  const reveal = (bar) => {
    const fill = bar.querySelector('.skill-fill');
    if (!fill) return;
    fill.style.width = fill.dataset.width ?? '0%';
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !('IntersectionObserver' in window)) {
    bars.forEach(reveal);
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      reveal(entry.target);
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.4 });

  bars.forEach((bar) => observer.observe(bar));
}
