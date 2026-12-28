/* =========================================================
   页面模块切换
   - 导航点击不再滚动页面，而是切换当前模块面板
   - 卡片飞入动画来自 anime.js（vendor/anime.esm.min.js）
   - 支持浏览器前进/后退、页面内 #module 链接和减少动态效果
   ========================================================= */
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

function clearAnimationStyles(element) {
  element.style.removeProperty('opacity');
  element.style.removeProperty('transform');
}

function currentHashModule() {
  const raw = window.location.hash.replace(/^#/, '');

  try {
    return decodeURIComponent(raw);
  } catch (error) {
    return raw;
  }
}

export function initModuleSwitcher() {
  const stage = document.getElementById('moduleStage');
  if (!stage) return;

  const panels = new Map(
    Array.from(stage.querySelectorAll('.module-panel')).map((panel) => [panel.id, panel])
  );
  const navLinks = Array.from(document.querySelectorAll('.page-nav [data-module]'));
  const status = document.getElementById('moduleStatus');
  if (!panels.size) return;

  const moduleNames = new Set(panels.keys());
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  let anime = null;
  let currentName = null;
  let isSwitching = false;
  let pendingName = null;

  const animeReady = import('../../vendor/anime.esm.min.js')
    .then((module) => {
      anime = module;
    })
    .catch((error) => {
      console.warn('[Quartz] anime.js 加载失败，模块切换将直接显示', error);
    });

  function changeMotionPreference(event) {
    reducedMotion = event.matches;
  }

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', changeMotionPreference);
  } else {
    motionQuery.addListener?.(changeMotionPreference);
  }

  function updateNav(name) {
    for (const link of navLinks) {
      if (link.dataset.module === name) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }

    if (status) {
      const activeLink = navLinks.find((link) => link.dataset.module === name);
      status.textContent = activeLink ? `已切换到${activeLink.textContent.trim()}` : '';
    }
  }

  function showOnly(name) {
    for (const [id, panel] of panels) {
      const active = id === name;
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
      clearAnimationStyles(panel);
    }

    currentName = name;
    updateNav(name);
  }

  function initialName() {
    const fromHash = currentHashModule();
    if (moduleNames.has(fromHash)) return fromHash;
    if (moduleNames.has('about')) return 'about';
    return panels.keys().next().value;
  }

  function navigate(name) {
    if (!moduleNames.has(name)) return;
    if (name === currentName) return;

    if (window.location.hash !== `#${name}`) {
      window.history.pushState({ module: name }, '', `#${name}`);
    }

    transitionTo(name);
  }

  function transitionTo(name) {
    if (!moduleNames.has(name) || name === currentName) return;

    if (isSwitching) {
      pendingName = name;
      return;
    }

    isSwitching = true;
    const previousName = currentName;
    const previousPanel = panels.get(previousName);
    const nextPanel = panels.get(name);

    currentName = name;
    updateNav(name);

    void (async () => {
      try {
        if (reducedMotion) {
          showOnly(name);
          return;
        }

        await animeReady;
        if (!anime) {
          showOnly(name);
          return;
        }

        await anime.animate(previousPanel, OUTGOING);
        clearAnimationStyles(previousPanel);
        previousPanel.hidden = true;
        previousPanel.classList.remove('is-active');

        nextPanel.hidden = false;
        nextPanel.classList.add('is-active');
        clearAnimationStyles(nextPanel);

        await anime.animate(nextPanel, INCOMING);
        clearAnimationStyles(nextPanel);
      } catch (error) {
        console.warn('[Quartz] 卡片入场动画失败，直接切换模块', error);
        showOnly(name);
      } finally {
        isSwitching = false;

        if (pendingName) {
          const next = pendingName;
          pendingName = null;
          transitionTo(next);
        }
      }
    })();
  }

  // 导航链接与 Markdown 里的 #code / #ai 等站内链接都走模块切换。
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const link = event.target.closest('a[href^="#"]');
    if (!link) return;

    const name = link.getAttribute('href').slice(1);
    if (!moduleNames.has(name)) return;

    event.preventDefault();
    navigate(name);
  });

  window.addEventListener('popstate', () => {
    const fromHash = currentHashModule();
    const next = moduleNames.has(fromHash) ? fromHash : initialName();
    if (next !== currentName) transitionTo(next);
  });

  showOnly(initialName());
}
