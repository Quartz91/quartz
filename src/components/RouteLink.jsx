import { routeHref } from '../lib/routes.js';

function isModifiedClick(event) {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

export function RouteLink({
  route,
  onNavigate,
  onClick,
  children,
  ...props
}) {
  function handleClick(event) {
    onClick?.(event);
    if (event.defaultPrevented || isModifiedClick(event) || event.button !== 0) return;
    event.preventDefault();
    onNavigate(route);
  }

  return (
    <a {...props} href={routeHref(route)} onClick={handleClick}>
      {children}
    </a>
  );
}
