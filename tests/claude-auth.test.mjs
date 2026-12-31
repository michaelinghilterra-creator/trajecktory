// The sidebar once said "signed in" for as long as a credentials file existed, so an expired
// sign-in hid the only button that could fix it.
import { EventEmitter } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { claudeCommand, claudeSignedIn, forgetAuthStatus, parseAuthStatus } from '../dashboard-web/server/lib/claude-auth.mjs';
import { makeSandbox } from './helpers/sandbox.mjs';

let passed = 0, failed = 0;
const check = (ok, message) => { if (ok) passed++; else { failed++; console.error(`FAIL ${message}`); } };

check(parseAuthStatus('{\n  "loggedIn": true,\n  "email": "a@example.test"\n}') === true, 'a signed in status is read');
check(parseAuthStatus('{ "loggedIn": false }') === false, 'a signed out status is read');
check(parseAuthStatus('unknown command') === null, 'an older CLI with no status is unknown, not signed out');

let calls = 0;
const fake = (text) => () => {
  calls++;
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.kill = () => {};
  setImmediate(() => { child.stdout.emit('data', text); child.emit('close', 0); });
  return child;
};
const rootDir = makeSandbox('claude-auth');
const ask = (text, more = {}) => claudeSignedIn({ rootDir, fileSaysSignedIn: true, spawnImpl: fake(text), ...more });

check(await ask('x', { fileSaysSignedIn: false }) === false && calls === 0, 'with no credentials the CLI is not started');
check(await ask('{"loggedIn": false}') === false, 'an expired sign-in reads as signed out even though the file exists');
check(await ask('{"loggedIn": true}') === false && calls === 1, 'the answer is kept for a short while');
forgetAuthStatus();
check(await ask('{"loggedIn": true}') === true, 'signing in again asks afresh');
forgetAuthStatus();
check(await ask('nonsense') === true, 'no clear answer keeps what the file says');
check(await ask('{"loggedIn": false}') === false, 'an unclear answer is not kept');

if (process.platform === 'win32') {
  // A Windows user name with a space or an ampersand puts it in the bundled path.
  const home = join(rootDir, 'First & Last');
  mkdirSync(join(home, 'node'), { recursive: true });
  mkdirSync(join(home, 'trajecktory'), { recursive: true });
  writeFileSync(join(home, 'node', 'claude.cmd'), '@echo {"loggedIn": false, "args": "%1 %2"}\r\n');
  forgetAuthStatus();
  const app = join(home, 'trajecktory');
  check(claudeCommand(app).bundled, 'the bundled CLI is found beside the app');
  check(claudeCommand(app).command === 'claude.cmd', 'the install path is never part of the command text');
  check(await claudeSignedIn({ rootDir: app, fileSaysSignedIn: true, spawnImpl: spawn }) === false, 'a path with a space and an ampersand still runs');
}

const setup = readFileSync(new URL('../dashboard-web/server/routes/setup.mjs', import.meta.url), 'utf8');
check(/'auth', 'login'\]/.test(setup), 'the sign-in button runs the real sign-in command');
const shared = readFileSync(new URL('../dashboard-web/src/shared.jsx', import.meta.url), 'utf8');
check(/Signed in to Claude[\s\S]{0,400}Sign in again/.test(shared), 'there is always a way to sign in again');

console.log(`claude-auth: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
