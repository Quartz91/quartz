/* =========================================================
   首页 / 模块详情路由
   - 首页展示模块卡片，点击卡片打开对应模块
   - 模块之间切换使用 anime.js 卡片飞出、飞入
   - 支持浏览器前进/后退、站内 #module 链接与移动端菜单
   ========================================================= */
const BASE_TITLE = 'Quartz · 个人主页';

const OUTGOING = {
  x: [0, -44],
  y: [0, -8],
  opacity: [1, 0],
  scale: [1, .98],
  duration: 160,
  ease: 'inQuad'
};

const INCOMING = {
  x: [64, 0],
  y: [18, 0],
  rotate: [1.2, 0],
  scale: [.965, 1],
  opacity: [0, 1],
  duration: 600,
  ease: 'outExpo'
};

const HOME_IN = {
  opacity: [0, 1],
  y: [12, 0],
  duration: 340,
  ease: 'outCubic'
};

const HOME_OUT = {
  opacity: [1, 0],
  y: [0, -14],
  duration: 150,
  ease: 'inQuad'
};

function clearAnimationStyles(element) {
  if (!element) return;
  element.style.removeProperty('opacity');
  element.style.removeProperty('transform');
}

function hashValue() {
  const raw = window.location.hash.replace(/^#/, '');

  try {
    return decodeURIComponent(raw);
  } catch (error) {
    return raw;
  }
}

export function initViewRouter() {
  const homeView = document.getElementById('homeView');
  const moduleView = document.getElementById('moduleView');
  const stage = document.getElementById('moduleStage');
  if (!homeView || !moduleView || !stage) return;

  const panels = new Map(
    Array.from(stage.querySelectorAll('.module-panel')).map((panel) => [panel.id, panel])
  );
  const moduleNames = new Set(panels.keys());
  const routeLinks = Array.from(document.querySelectorAll('.site-nav [data-nav], .header-cta[data-nav]'));
  const moduleViewName = document.getElementById('moduleViewName');
  const status = document.getElementById('moduleStatus');

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  let anime = null;
  let currentRoute = null;
  let isTransitioning = false;
  let pendingRoute = null;

  const animeReady = import('../../vendor/anime.esm.min.js')
    .then((module) => {
      anime = module;
    })
    .catch((error) => {
      console.warn('[Quartz] anime.js 加载失败，模块切换将直接显示', error);
    });

  function updateMotionPreference(event) {
    reducedMotion = event.matches;
  }

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', updateMotionPreference);
  } else {
    motionQuery.addListener?.(updateMotionPreference);
  }

  function validRoute(route) {
    return route === 'home' || moduleNames.has(route);
  }

  function routeFromLocation() {
    const value = hashValue();
    if (value === 'home' || !value) return 'home';
    return moduleNames.has(value) ? value : null;
  }

  function routeFromLink(link) {
    if (link.dataset.view === 'home') return 'home';

    const fromData = link.dataset.module;
    if (fromData && moduleNames.has(fromData)) return fromData;

    const href = link.getAttribute('href') ?? '';
    if (!href.startsWith('#')) return null;

    let value = href.slice(1);
    try {
      value = decodeURIComponent(value);
    } catch (error) {
      /* 保留原始 hash。 */
    }

    if (value === 'home' || !value) return 'home';
    return moduleNames.has(value) ? value : null;
  }

  function updateNav(route) {
    for (const link of routeLinks) {
      const target = link.dataset.view === 'home' ? 'home' : link.dataset.module;

      if (target === route) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  function moduleLabel(name) {
    const title = panels.get(name)?.querySelector('.section-title')?.textContent.trim();
    return title || name;
  }

  function updateModuleLabel(name) {
    if (moduleViewName) moduleViewName.textContent = name ? moduleLabel(name) : '';
    if (status) status.textContent = name ? `已打开${moduleLabel(name)}` : '';
    document.title = name ? `Quartz · ${moduleLabel(name)}` : BASE_TITLE;
  }

  function activatePanel(name) {
    for (const [id, panel] of panels) {
      const active = id === name;
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
      clearAnimationStyles(panel);
    }
  }

  function applyRouteStatic(route) {
    const isHome = route === 'home';

    homeView.classList.toggle('is-active', isHome);
    moduleView.classList.toggle('is-active', !isHome);
    clearAnimationStyles(homeView);
    clearAnimationStyles(moduleView);

    if (!isHome) {
      activatePanel(route);
      updateModuleLabel(route);
    } else {
      updateModuleLabel(null);
    }

    currentRoute = route;
    updateNav(route);
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function focusView(route) {
    const view = route === 'home' ? homeView : moduleView;
    if (view && document.activeElement !== view) {
      view.focus({ preventScroll: true });
    }
  }

  async function animateRoute(previousRoute, route) {
    if (reducedMotion) {
      applyRouteStatic(route);
      return;
    }

    await animeReady;
    if (!anime?.animate) {
      applyRouteStatic(route);
      return;
    }

    const { animate } = anime;

    if (route === 'home') {
      if (previousRoute !== 'home') {
        const previousPanel = panels.get(previousRoute);
        await animate(previousPanel, OUTGOING);
        clearAnimationStyles(previousPanel);
      }

      homeView.classList.add('is-active');
      moduleView.classList.remove('is-active');
      clearAnimationStyles(homeView);
      await animate(homeView, HOME_IN);
      clearAnimationStyles(homeView);
      return;
    }

    if (previousRoute === 'home') {
      await animate(homeView, HOME_OUT);
      clearAnimationStyles(homeView);
    } else {
      const previousPanel = panels.get(previousRoute);
      await animate(previousPanel, OUTGOING);
      clearAnimationStyles(previousPanel);
    }

    homeView.classList.remove('is-active');
    moduleView.classList.add('is-active');
    activatePanel(route);
    updateModuleLabel(route);

    const nextPanel = panels.get(route);
    await animate(nextPanel, INCOMING);
    clearAnimationStyles(nextPanel);
  }

  function transitionTo(route) {
    if (!validRoute(route) || route === currentRoute) return;

    if (isTransitioning) {
      pendingRoute = route;
      return;
    }

    const previousRoute = currentRoute;
    currentRoute = route;
    isTransitioning = true;
    updateNav(route);
    if (route !== 'home') updateModuleLabel(route);
    else updateModuleLabel(null);
    scrollToTop();

    void (async () => {
      try {
        await animateRoute(previousRoute, route);
      } catch (error) {
        console.warn('[Quartz] 模块动画失败，直接切换视图', error);
        applyRouteStatic(route);
      } finally {
        isTransitioning = false;
        focusView(route);

        if (pendingRoute) {
          const next = pendingRoute;
          pendingRoute = null;
          transitionTo(next);
        }
      }
    })();
  }

  function navigate(route) {
    if (!validRoute(route)) return;

    if (route === currentRoute) {
      if (!isTransitioning) scrollToTop();
      return;
    }

    const nextUrl = route === 'home'
      ? `${window.location.pathname}${window.location.search}`
      : `#${route}`;

    window.history.pushState({ route }, '', nextUrl);
    transitionTo(route);
  }

  function syncFromLocation() {
    const route = routeFromLocation();
    if (!route) return;
    if (route === currentRoute) return;

    if (isTransitioning) {
      pendingRoute = route;
      return;
    }

    transitionTo(route);
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest('a');
    if (!link) return;

    const route = routeFromLink(link);
    if (!route) return;

    event.preventDefault();
    navigate(route);
  });

  window.addEventListener('popstate', syncFromLocation);
  window.addEventListener('hashchange', syncFromLocation);

  const initial = routeFromLocation() ?? 'home';
  applyRouteStatic(initial);
  if (initial !== 'home') scrollToTop();
}
