#!/usr/bin/env node

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeSandbox } from './helpers/sandbox.mjs';

const sandbox = makeSandbox('data-generation-cache');
const dataDir = path.join(sandbox, 'data');
const profile = path.join(sandbox, 'profile.yml');
const templates = path.join(sandbox, 'outreach-sequences.json');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(path.join(dataDir, 'target-talent-correspondence'));
fs.mkdirSync(path.join(dataDir, 'referral-correspondence'));
fs.mkdirSync(path.join(dataDir, 'linkedin-ssi'));
fs.writeFileSync(profile, 'name: Example Personone\n');
fs.writeFileSync(templates, '{"sequences":[]}\n');
fs.writeFileSync(path.join(dataDir, 'linkedin-ssi', 'influencers.json'), '[]\n');
process.env.TJK_DATA_DIR = dataDir;
process.env.TJK_PROFILE_YML = profile;
process.env.TJK_OUTREACH_TEMPLATES_PATH = templates;

const { cacheStamp, stampIsFresh, MAX_AGE_MS } = await import('../dashboard-web/server/lib/data-generation.mjs');
const nativeNow = Date.now;
let now = new Date('2035-04-10T12:00:00.000Z').getTime();
Date.now = () => now;

let passed = 0;
const check = (name, fn) => {
  fn();
  console.log(`  ok ${name}`);
  passed++;
};

try {
  check('profile changes invalidate the fingerprint', () => {
    const stamp = cacheStamp();
    fs.appendFileSync(profile, 'email: personone@example.test\n');
    assert.equal(stampIsFresh(stamp), false);
  });

  check('template changes invalidate the fingerprint', () => {
    const stamp = cacheStamp();
    fs.appendFileSync(templates, ' ');
    assert.equal(stampIsFresh(stamp), false);
  });

  check('a cache entry remains fresh after five minutes', () => {
    const stamp = cacheStamp();
    now = stamp.at + 5 * 60 * 1000;
    assert.equal(stampIsFresh(stamp), true);
  });

  check('a cache entry expires at ten minutes', () => {
    const stamp = cacheStamp();
    now = stamp.at + 10 * 60 * 1000;
    assert.equal(MAX_AGE_MS, 10 * 60 * 1000);
    assert.equal(stampIsFresh(stamp), false);
  });
} finally {
  Date.now = nativeNow;
}

console.log(`\n${passed} passed, 0 failed`);
