// Is the bundled Claude CLI signed in? A credentials file is not enough: it stays on disk after the
// sign-in expires, and the sidebar then said "signed in" while every run failed. Ask the CLI.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CACHE_MS = 2 * 60 * 1000;
const TIMEOUT_MS = 8000;
let cached = null;   // { at, value }
let pending = null;

// The bundled CLI sits beside the app (../node/claude.cmd); a dev checkout uses the one on PATH.
// The command is always a bare name: the install folder reaches the shell through the working
// directory and PATH, never as command text, so no character in it can be read as a command.
export function claudeCommand(rootDir, env = process.env) {
  const dir = path.resolve(rootDir, '..', 'node');
  if (!fs.existsSync(path.join(dir, 'claude.cmd'))) return { command: 'claude', bundled: false, options: {} };
  const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  return {
    command: 'claude.cmd',
    bundled: true,
    options: { cwd: dir, env: { ...env, [key]: `${dir}${path.delimiter}${env[key] || ''}` } },
  };
}

// `claude auth status` prints JSON with a loggedIn flag. Returns true, false, or null when it did not say.
export function parseAuthStatus(text) {
  const match = String(text || '').match(/"loggedIn"\s*:\s*(true|false)/);
  return match ? match[1] === 'true' : null;
}

function askCli(rootDir, spawnImpl) {
  return new Promise((resolve) => {
    const { command, options } = claudeCommand(rootDir);
    const isWin = process.platform === 'win32';
    let out = '';
    let child;
    const finish = (value) => { clearTimeout(timer); resolve(value); };
    const timer = setTimeout(() => { try { child?.kill(); } catch { /* already gone */ } resolve(null); }, TIMEOUT_MS);
    timer.unref?.();
    try {
      child = isWin
        ? spawnImpl('cmd', ['/d', '/c', command, 'auth', 'status'], { ...options, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
        : spawnImpl(command, ['auth', 'status'], { ...options, stdio: ['ignore', 'pipe', 'ignore'] });
      child.stdout.on('data', (chunk) => { out += chunk; });
      child.on('error', () => finish(null));
      child.on('close', () => finish(parseAuthStatus(out)));
    } catch { finish(null); }
  });
}

export function forgetAuthStatus() { cached = null; }

export async function claudeSignedIn({ rootDir, fileSaysSignedIn, spawnImpl = spawn, now = Date.now } = {}) {
  if (!fileSaysSignedIn) return false;   // never signed in here, so there is nothing to ask about
  if (cached && now() - cached.at < CACHE_MS) return cached.value;
  if (!pending) {
    pending = askCli(rootDir, spawnImpl).then((answer) => {
      // No answer is not "signed out": keep what the file says and ask again next time.
      if (answer !== null) cached = { at: now(), value: answer };
      return answer ?? fileSaysSignedIn;
    }).finally(() => { pending = null; });
  }
  return pending;
}
