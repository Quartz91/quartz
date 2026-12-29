import { useEffect, useRef, useState } from 'react';
import { MODULES, HOME_ROUTE } from '../data/modules.js';
import { RouteLink } from './RouteLink.jsx';

export function SiteHeader({ route, onNavigate, themeLabel, onToggleTheme }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);

  useEffect(() => {
    const updateScrollState = () => setScrolled(window.scrollY > 8);
    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollState);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [route]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const onDocumentClick = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };

    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocumentClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    const desktopQuery = window.matchMedia('(min-width: 901px)');
    const onChange = (event) => {
      if (event.matches) setMenuOpen(false);
    };

    if (typeof desktopQuery.addEventListener === 'function') {
      desktopQuery.addEventListener('change', onChange);
      return () => desktopQuery.removeEventListener('change', onChange);
    }

    desktopQuery.addListener?.(onChange);
    return () => desktopQuery.removeListener?.(onChange);
  }, []);

  const closeMenu = () => setMenuOpen(false);
  const navModules = MODULES.filter((module) => module.inNav);

  return (
    <header
      className={`site-header${scrolled ? ' is-scrolled' : ''}${menuOpen ? ' nav-open' : ''}`}
      id="siteHeader"
      ref={headerRef}
    >
      <div className="site-header-inner">
        <RouteLink
          className="brand"
          route={HOME_ROUTE}
          onNavigate={onNavigate}
          onClick={closeMenu}
          data-view="home"
          aria-label="Quartz 首页"
        >
          <span className="brand-mark" aria-hidden="true">星</span>
          <span className="brand-text">
            <strong>Quartz</strong>
            <span>个人主页</span>
          </span>
        </RouteLink>

        <nav className="site-nav" id="siteNav" aria-label="主导航">
          <RouteLink
            route={HOME_ROUTE}
            onNavigate={onNavigate}
            onClick={closeMenu}
            data-view="home"
            data-nav
            aria-current={route === HOME_ROUTE ? 'page' : undefined}
          >
            首页
          </RouteLink>

          {navModules.map((module) => (
            <RouteLink
              key={module.id}
              route={module.id}
              onNavigate={onNavigate}
              onClick={closeMenu}
              data-module={module.id}
              data-nav
              aria-current={route === module.id ? 'page' : undefined}
            >
              {module.navLabel}
            </RouteLink>
          ))}
        </nav>

        <div className="header-actions">
          <RouteLink
            className="header-cta"
            route="ai"
            onNavigate={onNavigate}
            onClick={closeMenu}
            data-module="ai"
            data-nav
            aria-current={route === 'ai' ? 'page' : undefined}
            aria-label="打开 AI 对话"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
              <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
            </svg>
            <span>AI 对话</span>
          </RouteLink>

          <button
            className="quick-action theme-toggle"
            id="themeToggle"
            type="button"
            onClick={onToggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
          >
            <svg className="quick-icon icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
            </svg>
            <svg className="quick-icon icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
            </svg>
          </button>

          <button
            className="menu-toggle"
            id="menuToggle"
            type="button"
            aria-controls="siteNav"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? '关闭导航菜单' : '打开导航菜单'}
            ref={menuButtonRef}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>
    </header>
  );
}
