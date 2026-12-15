#!/usr/bin/env node

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { requestFullSpeed } from '../dashboard-web/server/lib/full-speed.mjs';

let passed = 0;
const check = (name, fn) => {
  fn();
  console.log(`  ok ${name}`);
  passed++;
};

check('does not spawn away from Windows', () => {
  let calls = 0;
  requestFullSpeed({ platform: 'linux', spawnImpl: () => { calls++; } });
  assert.equal(calls, 0);
});

check('rejects an invalid process id before spawning', () => {
  let calls = 0;
  const logs = [];
  requestFullSpeed({ pid: '12; Write-Output FAIL', platform: 'win32', spawnImpl: () => { calls++; }, log: line => logs.push(line) });
  assert.equal(calls, 0);
  assert.deepEqual(logs, ['Full speed: could not be set']);
});

check('survives a spawn error', () => {
  const logs = [];
  assert.doesNotThrow(() => requestFullSpeed({
    pid: 2035,
    platform: 'win32',
    spawnImpl: () => { throw new Error('invented spawn failure'); },
    log: line => logs.push(line),
  }));
  assert.deepEqual(logs, ['Full speed: could not be set']);
});

check('uses an argument array and reports success', () => {
  const stdout = new EventEmitter();
  stdout.unref = () => {};
  stdout.setEncoding = () => {};
  const child = new EventEmitter();
  child.stdout = stdout;
  child.unref = () => {};
  child.kill = () => {};
  const logs = [];
  let invocation;
  requestFullSpeed({
    pid: 2035,
    platform: 'win32',
    spawnImpl: (command, args, options) => { invocation = { command, args, options }; return child; },
    log: line => logs.push(line),
  });
  assert.equal(invocation.command, 'powershell.exe');
  assert.equal(Array.isArray(invocation.args), true);
  assert.deepEqual(invocation.args.slice(0, 3), ['-NoProfile', '-NonInteractive', '-Command']);
  assert.equal(invocation.options.shell, false);
  assert.equal(invocation.args[3].includes('2035'), true);
  stdout.emit('data', 'OK\n');
  assert.deepEqual(logs, ['Full speed: on']);
});

console.log(`\n${passed} passed, 0 failed`);
