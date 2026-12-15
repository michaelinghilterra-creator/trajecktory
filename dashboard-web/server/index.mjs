import './node-floor.mjs';
import { initCrashCapture, serverStats, countRequest, countStatus5xx } from './crash-capture.mjs';
initCrashCapture();

import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import path from 'path';
import { randomBytes } from 'crypto';
import { existsSync } from 'fs';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { DATA_DIR, STATIC, OUTPUT_DIR, PORT, HOST } from './config.mjs';
import { logWritesEnabled, withLogRead } from '../../lib/log-writes.mjs';
import { router as applicationsRoutes } from './routes/applications.mjs';
import { router as followupsRoutes } from './routes/followups.mjs';
import { bumpDataGeneration, NON_DATA_GETS, requestWritesData } from './lib/data-generation.mjs';
import { prewarm } from './lib/prewarm.mjs';
import { requestFullSpeed } from './lib/full-speed.mjs';
import { router as applyRoutes, applyJobs } from './routes/apply.mjs';
import { router as workflowRoutes, workflowJobs } from './routes/workflow.mjs';
import { router as agentRoutes, agentJobs } from './routes/agent.mjs';
import { router as discoveryRoutes } from './routes/discovery.mjs';
import { router as sourcerWatchRoutes } from './routes/sourcer-watch.mjs';
import { router as draftsRoutes } from './routes/drafts.mjs';
import { router as referralsRoutes } from './routes/referrals.mjs';
import { router as targetTalentRoutes } from './routes/target-talent.mjs';
import { router as ttReconcileRoutes } from './routes/tt-reconcile.mjs';
import { router as linkedinSsiRoutes } from './routes/linkedin-ssi.mjs';
import { router as linkedinDraftsRoutes } from './routes/linkedin-drafts.mjs';
import { router as reportsRoutes } from './routes/reports.mjs';
import { router as insightsRoutes } from './routes/insights.mjs';
import { router as setupRoutes } from './routes/setup.mjs';
import { router as setupModulesRoutes } from './routes/setup-modules.mjs';
import { router as eventStoreRoutes } from './routes/event-store.mjs';
import { router as weeklyReviewRoutes } from './routes/weekly-review.mjs';
import { router as eventActionsRoutes } from './routes/event-actions.mjs';
import { router as notesRoutes } from './routes/notes.mjs';
import { router as cadenceRoutes } from './routes/cadence.mjs';
import { router as resumeCadenceRoutes } from './routes/resume-cadence.mjs';
import { router as todosRoutes } from './routes/todos.mjs';
import { router as postsRoutes } from './routes/posts.mjs';
import { router as bufferRoutes } from './routes/buffer.mjs';
import { router as coachRoutes } from './routes/coach.mjs';
import { router as interviewRoutes } from './routes/interview.mjs';
import { router as googleRoutes } from './routes/google.mjs';
import { router as reviewRoutes } from './routes/review.mjs';
import { router as buildFloorRoutes } from './routes/build-floor.mjs';
import { router as systemRoutes, updateJobs } from './routes/system.mjs';
import { router as sequencesRoutes } from './routes/sequences.mjs';
import { router as searchRoutes } from './routes/search.mjs';
import { router as peopleRoutes } from './routes/people.mjs';
import { router as personMessagesRoutes } from './routes/person-messages.mjs';
import { getIdentity, getArchetypeNames } from './lib/profile.mjs';
import { catchUpEventStore } from './lib/event-store-startup.mjs';
import { normalizeGuardPath, isOwnLoopbackOrigin } from './lib/request-guard.mjs';
export { normalizeGuardPath } from './lib/request-guard.mjs';

// Process-level safety nets (unhandledRejection, uncaughtException, exit,
// signals) are registered in crash-capture.mjs, which also tees all console
// output to a persistent log file. No duplicate handlers needed here.

const app = express();

// The dashboard has no user accounts; it is a local single-user tool. These
// two controls keep it that way even though it speaks HTTP:
//   1. CORS accepts only this server's exact loopback origin, including port, so
//      another local web app cannot read or write the dashboard's API.
//   2. A per-start token, delivered as a SameSite=Strict cookie when the
//      dashboard HTML loads, is required on every state-changing request.
//      The browser sends the cookie automatically on same-origin requests, so
//      the UI needs no changes; a cross-site (CSRF) request never carries it.
//      CLI/curl callers can instead pass the x-tjk-token header printed at
//      startup. The token rotates on restart, so reload the page after one.
const AUTH_TOKEN = randomBytes(24).toString('hex');
const AUTH_COOKIE = 'tjk_token';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
// GET endpoints that LOOK like reads but carry a side effect: each reaches out to
// an external API (Claude, Google, Buffer, TrueTalent) and so spends quota or makes
// a network call. A plain <img>/simple-GET from any page the user is browsing would
// otherwise trigger these cross-origin (CSRF), because GET normally skips the token
// guard below. They demand the token too — and the SameSite=Strict cookie is not
// sent on a cross-site subresource request, so a drive-by is refused while the
// same-origin dashboard fetch (cookie present) still works.
const SIDE_EFFECT_GETS = new Set([
  '/api/coach/brief',
  '/api/google/replies',
  '/api/google/health',
  '/api/google/calendar/today',
  '/api/setup/changelog',
  '/api/buffer/channels',
  '/api/tt-reconcile/credit-balances',
]);

function guardedRequest(req) {
  const requestPath = normalizeGuardPath(req.path);
  return MUTATING_METHODS.has(req.method) || (req.method === 'GET' && SIDE_EFFECT_GETS.has(requestPath));
}

// Host-header allow-list — the DNS-rebinding defense (security: CWE-346). The
// CORS/token guards below key on Origin, but a rebound domain becomes same-origin
// and carries no Origin header on reads, slipping past them; rejecting any Host
// that is not a loopback host here (before routing) makes a rebound hostname fail
// even when the browser treats it as same-origin.
// Loopback ONLY: if you ever bind HOST=0.0.0.0 to expose this on your LAN, add
// that host here AND require a real out-of-band auth secret — the per-start cookie
// token is CSRF protection, not access control for a non-loopback bind.
app.use((req, res, next) => {
  const host = (req.headers.host || '').toLowerCase().trim();
  let bare = host;
  if (host.startsWith('[')) bare = host.slice(0, host.indexOf(']') + 1);
  else if (host.includes(':')) bare = host.slice(0, host.indexOf(':'));
  if (bare !== 'localhost' && bare !== '127.0.0.1' && bare !== '[::1]') {
    return res.status(403).json({ error: 'Forbidden: unexpected Host header (dashboard is loopback-only).' });
  }
  next();
});

// cors() passes a callback to a per-request options function and waits for it; returning
// the options instead leaves every request hanging.
app.use(cors((req, done) => done(null, {
  origin: isOwnLoopbackOrigin(req.headers.origin, req.headers.host),
  credentials: true,
})));
app.use(express.json({ limit: '12mb' })); // 12mb so the Launchpad can accept a base64 CV upload

function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}

// Hand the SPA its token cookie on any top-level HTML navigation (covers '/',
// '/index.html', and the deep-link SPA fallback), so it is present before any
// fetch the page makes.
app.use((req, res, next) => {
  if (req.method === 'GET' && (req.headers.accept || '').includes('text/html')) {
    res.setHeader('Set-Cookie', `${AUTH_COOKIE}=${AUTH_TOKEN}; Path=/; SameSite=Strict; HttpOnly`);
  }
  next();
});

// Require the token on state-changing requests (which include the agent-spawn
// and workflow routes, all POST). Reads stay open so the UI loads cleanly.
app.use((req, res, next) => {
  const needsToken = guardedRequest(req);
  if (!needsToken) return next();
  if (!isOwnLoopbackOrigin(req.headers.origin, req.headers.host)) {
    return res.status(403).json({ error: 'Forbidden: Origin must match this dashboard server.' });
  }
  const provided = readCookie(req, AUTH_COOKIE) || req.headers['x-tjk-token'];
  if (provided === AUTH_TOKEN) return next();
  res.status(403).json({
    error: 'Forbidden: missing or invalid dashboard token. Reload the dashboard in your browser, or pass the x-tjk-token header printed at server startup.',
  });
});
// POSTs that write nothing a read-side cache depends on; every page load sends the first.
const NON_DATA_POSTS = new Set(['/api/system/update-check', '/api/setup/activation/event', '/api/setup/preflight']);
app.use((req, res, next) => {
  const writes = requestWritesData(req.method, normalizeGuardPath(req.path), {
    mutatingMethods: MUTATING_METHODS,
    sideEffectGets: SIDE_EFFECT_GETS,
    nonDataPosts: NON_DATA_POSTS,
    nonDataGets: NON_DATA_GETS,
  });
  if (writes) {
    res.on('finish', bumpDataGeneration);
  }
  next();
});
// Lightweight request logger so long-running endpoints (tt-reconcile/discover,
// Claude drafts) are visible in server stdout for debugging. The console.log
// call is teed to the persistent log file by crash-capture.mjs.
app.use((req, res, next) => {
  if (req.path === '/' || /\.(css|js|jsx|woff2?|ico|png|svg)$/.test(req.path)) return next();
  countRequest();
  const t0 = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - t0;
    if (res.statusCode >= 500) countStatus5xx();
    console.log(`[${new Date().toISOString().slice(11, 19)}] ${req.method} ${req.path} → ${res.statusCode} (${ms}ms)`);
  });
  next();
});
// Use revalidation (no-cache) instead of no-store so the browser can reuse
// transpiled bundles when ETags match — UI fixes still take effect on refresh.
app.use(express.static(STATIC, {
  etag: true,
  setHeaders: (res, filepath) => {
    if (/\.(jsx|js|css|html)$/.test(filepath)) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));
app.use('/output', express.static(OUTPUT_DIR));

// ── Mount per-domain routers (same order the routes were defined in) ──────────
// Rate-limit the API surface as defense-in-depth for the exposed case (HOST=0.0.0.0).
// Mounted AFTER the static + /output handlers (so SPA bundle loads are never throttled)
// and BEFORE every router (so all API handlers and the SPA fallback are covered). The
// ceiling is far above a single user's polling; it only trips on a flood from a LAN peer
// when the server is deliberately exposed; inert in the default localhost case. Also
// satisfies CodeQL js/missing-rate-limiting across the route surface.
app.use(rateLimit({
  windowMs: 60 * 1000,     // 1 minute
  limit: 1000,             // per IP per minute (~16 req/s sustained); raise if polling ever trips it
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests — slow down and retry shortly.' },
}));

// Every correspondence read opens its own projection cache, so a GET that walks
// the contact books (follow-ups, metrics, people) rebuilt the voided-id and
// event-file lookups once per contact. One shared cache for the synchronous part
// of a read-only request makes that a single lookup. It lives only for that call,
// so nothing is served stale across requests, and writes never go through it.
app.use((req, res, next) => {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || !logWritesEnabled(DATA_DIR)) return next();
  return withLogRead(DATA_DIR, () => next());
});

app.use(applicationsRoutes);
app.use(followupsRoutes);
app.use(applyRoutes);
app.use(workflowRoutes);
app.use(agentRoutes);
app.use(discoveryRoutes);
app.use(sourcerWatchRoutes);
app.use(draftsRoutes);
app.use(referralsRoutes);
app.use(targetTalentRoutes);
app.use(ttReconcileRoutes);
app.use(linkedinSsiRoutes);
app.use(linkedinDraftsRoutes);
app.use(reportsRoutes);
app.use(insightsRoutes);
app.use(setupRoutes);
app.use(setupModulesRoutes);
app.use(eventStoreRoutes);
app.use(weeklyReviewRoutes);
app.use(eventActionsRoutes);
app.use(notesRoutes);
app.use(cadenceRoutes);
app.use(resumeCadenceRoutes);
app.use(todosRoutes);
app.use(postsRoutes);
app.use(bufferRoutes);
app.use(coachRoutes);
app.use(interviewRoutes);
app.use(googleRoutes);
app.use(reviewRoutes);
app.use(buildFloorRoutes);
app.use(systemRoutes);
app.use(sequencesRoutes);
app.use(searchRoutes);
app.use(peopleRoutes);
app.use(personMessagesRoutes);

// Public identity for the frontend's signature blocks, so no name/email/phone
// is hardcoded in the client bundle. Reads config/profile.yml via the cached
// loader. Open GET (reads stay unauthenticated like the rest of the UI data).
app.get('/api/identity', (req, res) => res.json(getIdentity()));

// Archetype names derived from profile.yml, so the client's filter dropdowns and
// chart axes match the user's actual target roles instead of hardcoded RevOps buckets.
app.get('/api/archetypes', (req, res) => res.json(getArchetypeNames()));

// Server diagnostics: uptime, memory, error counts, last crash info. Open GET
// so the dashboard can show a health indicator and surface crash history.
app.get('/api/diagnostics', (req, res) => res.json(serverStats()));

// SPA deep-link fallback. Express 5 (path-to-regexp v8) requires named
// wildcards, so the Express 4 bare '*' becomes '/*splat' (the match is unused;
// we always serve index.html).
app.get('/*splat', (req, res) => {
  res.sendFile(path.join(STATIC, 'index.html'));
});

// ── Final error handler ──────────────────────────────────────────────────────
// Any error passed to next(err) — a synchronous throw in a handler, a sendFile
// failure, a CORS rejection — lands here and returns a clean 500 instead of a
// hung request. Async-handler rejections are caught by the process net above;
// the per-route try/catch blocks turn those into 500s too. Must stay last.
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] Request error on %s %s:`, req.method, req.path, err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: err && err.message ? err.message : 'Internal server error' });
});

// Bound the in-memory job maps so a long-running server does not accumulate
// finished jobs forever (they were only ever .set, never deleted). Keep every
// running job plus the most recent N terminal (done/error) ones; Map preserves
// insertion order, so evict the oldest terminal entries first. A running job is
// never evicted, so status polling for active jobs is unaffected.
const MAX_TERMINAL_JOBS = 50;
function pruneJobMap(map) {
  const terminalIds = [];
  for (const [id, job] of map) {
    if (!job || job.status !== 'running') terminalIds.push(id);
  }
  const excess = terminalIds.length - MAX_TERMINAL_JOBS;
  for (let i = 0; i < excess; i++) map.delete(terminalIds[i]);
}
const _jobSweep = setInterval(() => {
  pruneJobMap(applyJobs);
  pruneJobMap(workflowJobs);
  pruneJobMap(agentJobs);
  pruneJobMap(updateJobs);
}, 5 * 60 * 1000);
if (_jobSweep.unref) _jobSweep.unref();

// Open the dashboard in the bundled Chromium as a clean app window, so it lands
// there no matter how the server was started (the launcher, npm start, or Claude
// Code starting it directly). Gated to the installed bundle: only fires when a
// bundled Chromium is found (via PLAYWRIGHT_BROWSERS_PATH or ../../ms-playwright).
// A normal dev checkout has neither, so `npm start` never pops a window. Disable
// with TJK_NO_OPEN=1.
const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
// The bundled Playwright Chromium ships under ../../ms-playwright; its presence
// marks the installed bundle (a dev checkout doesn't have it there).
function isInstalledBundle() {
  try { return existsSync(path.resolve(SERVER_DIR, '../../ms-playwright')); } catch { return false; }
}
function openDashboardWindow(url) {
  // Open the user's DEFAULT browser (they get tabs and their own profile), but
  // only in the installed bundle so a dev `npm start` never pops a browser.
  // Disable with TJK_NO_OPEN=1.
  if (process.env.TJK_NO_OPEN || HOST === '0.0.0.0' || HOST === '::') return;
  if (!isInstalledBundle()) return;
  try {
    // `start` (via cmd) launches whatever browser the user set as default.
    spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch { /* never let opening a browser break the server */ }
}

catchUpEventStore(DATA_DIR);
app.listen(PORT, HOST, () => {
  if (!process.env.TJK_NO_FULL_SPEED) requestFullSpeed();
  const shown = HOST === '0.0.0.0' || HOST === '::' ? `your machine on port ${PORT} (all interfaces)` : `http://localhost:${PORT}`;
  console.log(`trajecktory Dashboard → ${shown}`);
  if (HOST === '0.0.0.0' || HOST === '::') {
    console.log('  ⚠ Bound to all interfaces with no authentication — anyone on your network can reach this.');
  }
  if (process.stdout.isTTY || process.env.TJK_PRINT_TOKEN === '1') {
    process.stdout.write(`  Auth token for CLI/curl (x-tjk-token header): ${AUTH_TOKEN}\n`);
  } else {
    console.log('  Auth token hidden. Set TJK_PRINT_TOKEN=1 to show it at startup.');
  }
  openDashboardWindow(`http://localhost:${PORT}`);
  if (!process.env.TJK_NO_PREWARM) setTimeout(() => { prewarm({ port: PORT, token: AUTH_TOKEN }).catch(() => {}); }, 100);
});

