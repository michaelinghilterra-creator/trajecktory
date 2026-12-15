// Starts the real server, because a guard can pass every unit test and still hang or refuse the
// whole app once it is wired into the middleware chain.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeSandbox } from './helpers/sandbox.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0, failed = 0;
const check = (ok, message) => { if (ok) passed++; else { failed++; console.error(`FAIL ${message}`); } };

const port = await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.on('error', reject);
  probe.listen(0, '127.0.0.1', () => { const free = probe.address().port; probe.close(() => resolve(free)); });
});

function request(method, target, headers = {}) {
  return new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: target, timeout: 5000, headers: { Host: `localhost:${port}`, ...headers } }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('timeout', () => { req.destroy(); resolve({ status: 'timeout', headers: {}, body: '' }); });
    req.on('error', () => resolve({ status: 'error', headers: {}, body: '' }));
    req.end(method === 'POST' ? '{}' : undefined);
  });
}

const child = spawn(process.execPath, ['server/index.mjs'], {
  cwd: path.join(root, 'dashboard-web'),
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', TJK_NO_OPEN: '1', TJK_NO_PREWARM: '1', TJK_NO_FULL_SPEED: '1', TJK_DATA_DIR: makeSandbox('request-guard') },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
child.stdout.on('data', (chunk) => { output += chunk; });
child.stderr.on('data', (chunk) => { output += chunk; });

try {
  for (let i = 0; i < 100 && !output.includes(`http://localhost:${port}`); i++) await new Promise(r => setTimeout(r, 100));

  const page = await request('GET', '/', { Accept: 'text/html' });
  check(page.status === 200, `the page loads (got ${page.status})`);
  const cookie = String(page.headers['set-cookie'] || '').split(';')[0];
  const token = cookie.split('=')[1] || '';
  check(token.length > 20, 'the page hands over its cookie');
  check(token.length > 20 && !output.includes(token), 'the access token is not in the saved output');

  // An unknown /api path is enough: a refused request is 403, an allowed one gets past the guards.
  const write = '/api/no-such-route';
  const json = { 'Content-Type': 'application/json' };
  const own = `http://localhost:${port}`;
  const allowed = (r) => typeof r.status === 'number' && r.status !== 403;
  check(allowed(await request('POST', write, { ...json, Cookie: cookie, Origin: own })), 'a write from the dashboard is allowed');
  check(allowed(await request('POST', write, { ...json, Cookie: cookie, Host: `127.0.0.1:${port}`, Origin: `http://127.0.0.1:${port}` })), 'the numeric address works too');
  check(allowed(await request('POST', write, { ...json, 'x-tjk-token': token })), 'a command line caller with the token is allowed');
  check((await request('POST', write, json)).status === 403, 'a write with no token is refused');
  check((await request('POST', write, { ...json, Cookie: cookie, Origin: 'http://localhost:9' })).status === 403, 'another port is refused even with the cookie');
  check((await request('POST', write, { ...json, Cookie: cookie, Origin: 'https://example.test' })).status === 403, 'another site is refused even with the cookie');

  const preflight = await request('OPTIONS', write, { Origin: 'http://localhost:9', 'Access-Control-Request-Method': 'POST' });
  check(preflight.status !== 'timeout' && !preflight.headers['access-control-allow-origin'], 'another port gets no cross-origin permission');

  for (const target of ['/api/google/health', '/api/google/health/', '/API/google/health', '/api/setup/changelog', '/api/google/calendar/today/']) {
    check((await request('GET', target)).status === 403, `${target} needs the token`);
  }
  check((await request('GET', '/api/google/health', { Cookie: cookie })).status === 200, 'the dashboard itself can still ask');
  check((await request('GET', '/api/system/version')).status === 200, 'plain reads stay open');
} finally {
  child.kill();
}
console.log(`server-request-guard: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
