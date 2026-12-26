/* Lightweight History API SPA Router */
const routes = [];
let onNotFound = () => {};
let currentCleanup = null;

export function registerRoute(pattern, handler) {
  const paramNames = [];
  const regexStr = '^' + pattern.replace(/:([A-Za-z0-9_]+)/g, (_m, name) => {
    paramNames.push(name);
    return '([^/]+)';
  }) + '$';
  routes.push({ regex: new RegExp(regexStr), paramNames, handler });
}

export function setNotFoundHandler(fn) {
  onNotFound = fn;
}

export function navigate(path, { replace = false } = {}) {
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  resolveRoute();
}

export async function resolveRoute() {
  if (typeof currentCleanup === 'function') {
    try { currentCleanup(); } catch { /* ignore */ }
    currentCleanup = null;
  }
  const url = new URL(window.location.href);
  const pathname = url.pathname;
  const query = Object.fromEntries(url.searchParams.entries());

  for (const r of routes) {
    const m = pathname.match(r.regex);
    if (m) {
      const params = {};
      r.paramNames.forEach((n, i) => { params[n] = decodeURIComponent(m[i + 1]); });
      window.scrollTo({ top: 0, behavior: 'instant' });
      const maybeCleanup = await r.handler({ pathname, params, query });
      if (typeof maybeCleanup === 'function') currentCleanup = maybeCleanup;
      return;
    }
  }
  await onNotFound({ pathname, query });
}

export function startRouter() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-link]');
    if (!link) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target === '_blank') return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('http')) return;
    e.preventDefault();
    navigate(href);
  });
  window.addEventListener('popstate', resolveRoute);
  resolveRoute();
}
