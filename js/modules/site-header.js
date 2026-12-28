/* =========================================================
   吸顶导航：移动端菜单、滚动状态
   ========================================================= */
export function initSiteHeader() {
  const header = document.getElementById('siteHeader');
  const toggle = document.getElementById('menuToggle');
  const nav = document.getElementById('siteNav');
  if (!header || !toggle || !nav) return;

  const desktopQuery = window.matchMedia('(min-width: 901px)');

  function setOpen(open) {
    header.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
  }

  function close() {
    if (header.classList.contains('nav-open')) setOpen(false);
  }

  toggle.addEventListener('click', () => {
    setOpen(!header.classList.contains('nav-open'));
  });

  header.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) close();
  });

  document.addEventListener('click', (event) => {
    if (event.target instanceof Node && !header.contains(event.target)) close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !header.classList.contains('nav-open')) return;
    close();
    toggle.focus();
  });

  const handleDesktopChange = (event) => {
    if (event.matches) close();
  };

  if (typeof desktopQuery.addEventListener === 'function') {
    desktopQuery.addEventListener('change', handleDesktopChange);
  } else {
    desktopQuery.addListener?.(handleDesktopChange);
  }

  function updateScrollState() {
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  }

  window.addEventListener('scroll', updateScrollState, { passive: true });
  updateScrollState();
}
