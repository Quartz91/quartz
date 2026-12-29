import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  BASE_TITLE,
  HOME_ROUTE,
  getModule,
  isValidRoute
} from '../data/modules.js';
import { routeFromLocation } from '../lib/routes.js';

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

let animePromise = null;

function loadAnime() {
  if (!animePromise) {
    animePromise = import('animejs').catch((error) => {
      animePromise = null;
      throw error;
    });
  }
  return animePromise;
}

function clearStyles(element) {
  if (!element) return;
  element.style.removeProperty('opacity');
  element.style.removeProperty('transform');
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export function useViewRouter() {
  const initialRoute = routeFromLocation() ?? HOME_ROUTE;
  const [route, setRoute] = useState(initialRoute);
  const routeRef = useRef(initialRoute);
  const targetRef = useRef(initialRoute);
  const busyRef = useRef(false);
  const pendingRef = useRef(null);
  const homeRef = useRef(null);
  const moduleRef = useRef(null);
  const initialScrollDone = useRef(false);

  const focusRoute = useCallback((nextRoute) => {
    const view = nextRoute === HOME_ROUTE ? homeRef.current : moduleRef.current;
    if (view && document.activeElement !== view) {
      view.focus({ preventScroll: true });
    }
  }, []);

  const transition = useCallback(async (previousRoute, nextRoute) => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let anime = null;

    if (!reducedMotion) {
      try {
        anime = await loadAnime();
      } catch (error) {
        console.warn('[Quartz] anime.js 加载失败，模块切换将直接显示', error);
      }
    }

    function commit() {
      flushSync(() => {
        routeRef.current = nextRoute;
        setRoute(nextRoute);
      });
    }

    scrollToTop();

    if (!anime?.animate) {
      commit();
      return;
    }

    const { animate } = anime;
    const previousPanel = previousRoute === HOME_ROUTE ? null : document.getElementById(previousRoute);
    const nextPanel = nextRoute === HOME_ROUTE ? null : document.getElementById(nextRoute);

    try {
      if (nextRoute === HOME_ROUTE) {
        if (previousPanel) {
          await animate(previousPanel, OUTGOING);
          clearStyles(previousPanel);
        }

        commit();

        if (homeRef.current) {
          clearStyles(homeRef.current);
          await animate(homeRef.current, HOME_IN);
          clearStyles(homeRef.current);
        }
        return;
      }

      if (previousRoute === HOME_ROUTE) {
        if (homeRef.current) {
          await animate(homeRef.current, HOME_OUT);
          clearStyles(homeRef.current);
        }
      } else if (previousPanel) {
        await animate(previousPanel, OUTGOING);
        clearStyles(previousPanel);
      }

      commit();

      if (nextPanel) {
        clearStyles(nextPanel);
        await animate(nextPanel, INCOMING);
        clearStyles(nextPanel);
      }
    } catch (error) {
      console.warn('[Quartz] 模块动画失败，直接切换视图', error);
      commit();
      clearStyles(previousPanel);
      clearStyles(nextPanel);
      clearStyles(homeRef.current);
    }
  }, []);

  const navigate = useCallback((nextRoute, { push = true } = {}) => {
    if (!isValidRoute(nextRoute)) return;

    if (nextRoute === targetRef.current) {
      if (!busyRef.current) scrollToTop();
      return;
    }

    if (push) {
      const nextUrl = nextRoute === HOME_ROUTE
        ? `${window.location.pathname}${window.location.search}`
        : `#${nextRoute}`;
      window.history.pushState({ route: nextRoute }, '', nextUrl);
    }

    targetRef.current = nextRoute;

    if (busyRef.current) {
      pendingRef.current = nextRoute;
      return;
    }

    busyRef.current = true;

    void (async () => {
      try {
        let current = nextRoute;

        while (current) {
          await transition(routeRef.current, current);
          focusRoute(current);

          const pending = pendingRef.current;
          pendingRef.current = null;
          if (!pending || pending === current) break;
          current = pending;
        }
      } finally {
        busyRef.current = false;
      }
    })();
  }, [focusRoute, transition]);

  const syncFromLocation = useCallback(() => {
    const next = routeFromLocation();
    if (!next || next === targetRef.current) return;
    navigate(next, { push: false });
  }, [navigate]);

  useEffect(() => {
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, [syncFromLocation]);

  useEffect(() => {
    const active = route === HOME_ROUTE ? null : getModule(route);
    document.title = active ? `Quartz · ${active.title}` : BASE_TITLE;
  }, [route]);

  useEffect(() => {
    if (initialScrollDone.current) return;
    initialScrollDone.current = true;
    if (initialRoute !== HOME_ROUTE) scrollToTop();
  }, [initialRoute]);

  return {
    route,
    navigate,
    homeRef,
    moduleRef
  };
}
