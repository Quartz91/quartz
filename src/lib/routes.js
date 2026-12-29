import { HOME_ROUTE, MODULE_IDS } from '../data/modules.js';

function decode(value) {
  try {
    return decodeURIComponent(value);
  } catch (error) {
    return value;
  }
}

export function routeFromLocation() {
  const raw = window.location.hash.replace(/^#/, '');
  const value = decode(raw);

  if (!value || value === HOME_ROUTE) return HOME_ROUTE;
  return MODULE_IDS.has(value) ? value : null;
}

export function routeFromHref(href) {
  if (typeof href !== 'string' || !href.startsWith('#')) return null;

  const value = decode(href.slice(1));
  if (!value || value === HOME_ROUTE) return HOME_ROUTE;
  return MODULE_IDS.has(value) ? value : null;
}

export function routeHref(route) {
  return route === HOME_ROUTE ? '#home' : `#${route}`;
}
