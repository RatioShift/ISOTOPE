/* Lightweight History API SPA Router with global history-aware Back stack */
const routes = [];
const navStack = [];
let onNotFound = () => {};
let currentCleanup = null;

function currentFullPath() {
  return window.location.pathname + window.location.search;
}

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

export function navigate(path, { replace = false, _fromBack = false } = {}) {
  const prev = currentFullPath();
  if (!_fromBack && prev && prev !== path) {
    if (replace) {
      if (navStack.length > 0 && navStack[navStack.length - 1] === prev) navStack.pop();
    } else {
      navStack.push(prev);
      if (navStack.length > 40) navStack.shift();
    }
  }
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  resolveRoute();
}

export function goBack(fallbackHref = '/') {
  if (navStack.length > 0) {
    const target = navStack.pop();
    navigate(target, { replace: false, _fromBack: true });
    return;
  }
  navigate(fallbackHref, { replace: true, _fromBack: true });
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
    const backBtn = e.target.closest('a[data-back]');
    if (backBtn) {
      e.preventDefault();
      goBack(backBtn.getAttribute('href') || '/');
      return;
    }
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
