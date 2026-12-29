import { routeFromHref } from './routes.js';

export function handleInternalLinkClick(event, onNavigate) {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const target = event.target instanceof Element ? event.target : null;
  const anchor = target?.closest('a');
  if (!anchor) return;

  const route = routeFromHref(anchor.getAttribute('href'));
  if (!route) return;

  event.preventDefault();
  onNavigate(route);
}
