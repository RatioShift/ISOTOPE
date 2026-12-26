/* Isotope HTTP Server — lightweight router, security headers, static server & SPA fallback */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { HOST, PORT, PUBLIC_DIR, IS_PROD, APP_ENV, DB_PATH } from './config.js';
import { getDb, closeDb } from './db/index.js';
import { seedIfEmpty } from './db/seed.js';
import { runHousekeeping } from './services/security.service.js';
import { attachAuth, requireCsrf } from './middleware/auth.js';
import { sendJson, sendError, readJsonBody, securityHeaders, HttpError } from './utils/http.js';
import { registerAuthRoutes } from './routes/auth.routes.js';
import { registerHubRoutes } from './routes/hub.routes.js';
import { registerMessRoutes } from './routes/mess.routes.js';
import { registerAccountRoutes } from './routes/account.routes.js';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function createRouter() {
  const routes = [];
  const add = (method, pattern, handler) => {
    const paramNames = [];
    const regexStr = '^' + pattern.replace(/:([A-Za-z0-9_]+)/g, (_m, name) => {
      paramNames.push(name);
      return '([^/]+)';
    }) + '$';
    routes.push({ method, regex: new RegExp(regexStr), paramNames, handler });
  };
  return {
    get: (p, h) => add('GET', p, h),
    post: (p, h) => add('POST', p, h),
    put: (p, h) => add('PUT', p, h),
    patch: (p, h) => add('PATCH', p, h),
    delete: (p, h) => add('DELETE', p, h),
    match(method, pathname) {
      for (const r of routes) {
        if (r.method !== method) continue;
        const m = pathname.match(r.regex);
        if (m) {
          const params = {};
          r.paramNames.forEach((n, i) => { params[n] = decodeURIComponent(m[i + 1]); });
          return { handler: r.handler, params };
        }
      }
      return null;
    },
  };
}

function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? '/index.html' : pathname;
  const normalized = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = path.join(PUBLIC_DIR, normalized);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  // SPA fallback for client-side routes without file extension
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (!path.extname(pathname)) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    } else {
      res.writeHead(404);
      return res.end('Not found');
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const data = fs.readFileSync(filePath);
  const cacheHeader = ext === '.html' ? 'no-cache' : 'public, max-age=3600';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': cacheHeader,
    ...securityHeaders(false),
  });
  res.end(data);
}

export function createAppServer() {
  getDb();
  // Security rule: NEVER seed demo accounts or sample data into production!
  if (!IS_PROD) {
    seedIfEmpty();
  }
  runHousekeeping();

  const router = createRouter();
  registerAuthRoutes(router);
  registerHubRoutes(router);
  registerMessRoutes(router);
  registerAccountRoutes(router);

  router.get('/api/health', (_req, res) => sendJson(res, 200, { ok: true }));

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    // Apply baseline security headers to every response
    const sec = securityHeaders(false);
    for (const [k, v] of Object.entries(sec)) res.setHeader(k, v);

    if (pathname.startsWith('/api/')) {
      try {
        attachAuth(req);
        requireCsrf(req);
        const match = router.match(req.method || 'GET', pathname);
        if (!match) throw new HttpError(404, 'NOT_FOUND', 'API endpoint not found.');
        const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readJsonBody(req) : {};
        await match.handler(req, res, body, match.params);
      } catch (err) {
        sendError(res, err);
      }
      return;
    }

    serveStatic(req, res, pathname);
  });

  return server;
}

// Start server only when executed directly
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createAppServer();
  const interval = setInterval(() => {
    try { runHousekeeping(); } catch { /* keep server alive */ }
  }, 60 * 60 * 1000);
  interval.unref();

  server.listen(PORT, HOST, () => {
    console.log(`Isotope server running at http://${HOST}:${PORT} [env=${APP_ENV}, db=${path.basename(DB_PATH)}]`);
  });

  const shutdown = () => {
    clearInterval(interval);
    server.close(() => {
      closeDb();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
