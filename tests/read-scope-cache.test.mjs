#!/usr/bin/env node

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { makeSandbox } from './helpers/sandbox.mjs';

const sandbox = makeSandbox('read-scope-cache');
const outputDir = path.join(sandbox, 'fixture-output');
fs.mkdirSync(outputDir);
fs.mkdirSync(path.join(sandbox, 'target-talent-correspondence'));
fs.mkdirSync(path.join(sandbox, 'referral-correspondence'));
fs.writeFileSync(path.join(sandbox, 'event-store.json'), '{"writes":"on"}\n');
fs.writeFileSync(path.join(sandbox, 'target-talent.md'), [
  '# Target Talent',
  '',
  '| # | Company | Last | First | Salute | Title | City | State | Zip | Phone | Email | LinkedIn | Status | Last Touch | Notes | Website |',
  '|---|---------|------|-------|--------|-------|------|-------|-----|-------|-------|----------|--------|------------|-------|---------|',
  '| 900001 | Zorblax Widgetry | Personone | Example |  | Talent Acquisition Lead |  |  |  |  | personone@example.test [v:valid:invented:2035-04-01:90] | https://www.linkedin.com/in/example-personone | Not Contacted | 2035-04-01 | [src:invented:2035-04-01] | example.test |',
  '',
].join('\n'));
fs.writeFileSync(path.join(sandbox, 'referrals.md'), [
  '# Referral tracker',
  '',
  '| # | Name | How you know them | Where they are now | Target company/role | Status | Last Touch | Notes | LinkedIn | Email |',
  '|---|------|-------------------|--------------------|---------------------|--------|------------|-------|----------|-------|',
  '| 900001 | Example Personone | Invented colleague | Quennox Ratchet Works | Widget Lead | Not Asked | 2035-04-01 | Invented note | https://www.linkedin.com/in/example-personone | personone@example.test [v:valid:invented:2035-04-01:90] |',
  '',
].join('\n'));
fs.writeFileSync(path.join(sandbox, 'tt-linkedin.json'), JSON.stringify({
  900001: { state: 'Invite Pending', updated: '2035-04-01' },
}, null, 2));
fs.writeFileSync(path.join(sandbox, 'target-talent-correspondence', '900001.md'), [
  '## 2035-04-01 09:00 | Sent | Invented hello',
  '',
  'Invented first message.',
  '',
].join('\n'));
process.env.TJK_DATA_DIR = sandbox;

const NativeDate = Date;
globalThis.Date = class extends NativeDate {
  constructor(...args) { super(...(args.length ? args : ['2035-04-10T12:00:00.000Z'])); }
  static now() { return new NativeDate('2035-04-10T12:00:00.000Z').getTime(); }
};

const { openEventStore, readEvents } = await import('../lib/event-store.mjs');
const { importDataFolder } = await import('../lib/import/import-data-folder.mjs');
const store = openEventStore(path.join(sandbox, 'trajecktory.db'));
importDataFolder(store, {
  dataDir: sandbox,
  outputDir,
  ownerName: 'Example Personone',
  definitionsVersion: 'v1',
  importedOn: '2035-04-01',
});
const correspondenceFile = 'target-talent-correspondence/900001.md';
const correspondenceSha = createHash('sha256')
  .update(fs.readFileSync(path.join(sandbox, correspondenceFile)))
  .digest('hex');
store.db.prepare(`
  INSERT INTO legacy_render_state (file, dirty, sha256)
  VALUES (?, 0, ?)
`).run(correspondenceFile, correspondenceSha);
store.close();

const { parseTargetTalentMd, readTTCorrespondence, writeTTCorrespondence, updateTTLine } = await import('../dashboard-web/server/lib/target-talent.mjs');
const { parseReferralsMd } = await import('../dashboard-web/server/lib/referrals.mjs');
const { readLinkedInMap } = await import('../dashboard-web/server/lib/tt-linkedin.mjs');
const { appendEventsWithEffects } = await import('../lib/legacy-files.mjs');
const { openDataStore, resetLogWritesCache, withLogRead, withLogWrite } = await import('../lib/log-writes.mjs');
const { buildVoidEvent } = await import('../lib/void-events.mjs');

let passed = 0;
const check = (name, fn) => {
  fn();
  console.log(`  ok ${name}`);
  passed++;
};

try {
  check('memoized readers return equal but independent values', () => {
    withLogRead(sandbox, () => {
      const first = parseTargetTalentMd();
      const second = parseTargetTalentMd();
      assert.deepEqual(first, second);
      assert.notStrictEqual(first, second);
      assert.notStrictEqual(first[0], second[0]);
      assert.notStrictEqual(first[0].verified, second[0].verified);
      assert.notStrictEqual(first[0].provenance, second[0].provenance);
      first[0].verified.state = 'invented mutation';
      first[0].provenance.source = 'invented mutation';
      assert.notEqual(second[0].verified.state, 'invented mutation');
      assert.notEqual(second[0].provenance.source, 'invented mutation');

      const referralsA = parseReferralsMd();
      const referralsB = parseReferralsMd();
      assert.notStrictEqual(referralsA[0], referralsB[0]);
      assert.notStrictEqual(referralsA[0].verified, referralsB[0].verified);

      const mapA = readLinkedInMap();
      const mapB = readLinkedInMap();
      assert.notStrictEqual(mapA['900001'], mapB['900001']);
      mapA['900001'].state = 'invented mutation';
      assert.equal(mapB['900001'].state, 'Invite Pending');

      const messagesA = readTTCorrespondence(900001);
      const messagesB = readTTCorrespondence(900001);
      assert.deepEqual(messagesA, messagesB);
      assert.notStrictEqual(messagesA, messagesB);
      assert.notStrictEqual(messagesA[0], messagesB[0]);
      messagesA[0].body = 'invented mutation';
      assert.equal(messagesB[0].body, 'Invented first message.');
    });
  });

  check('a table write between read scopes is visible', () => {
    const before = withLogRead(sandbox, () => parseTargetTalentMd()[0].notes);
    assert.equal(before, '[src:invented:2035-04-01]');
    updateTTLine(900001, { notes: 'Invented updated note' });
    const after = withLogRead(sandbox, () => parseTargetTalentMd()[0].notes);
    assert.equal(after, 'Invented updated note');
  });

  check('a correspondence write and its undo are visible across read scopes', () => {
    const original = withLogRead(sandbox, () => readTTCorrespondence(900001));
    const changed = [...original, {
      timestamp: '2035-04-02 10:00',
      direction: 'Received',
      subject: 'Invented reply',
      body: 'Invented second message.',
    }];
    writeTTCorrespondence(900001, changed);
    assert.equal(withLogRead(sandbox, () => readTTCorrespondence(900001)).length, 2);

    const written = readEvents(openDataStore(sandbox)).filter(event =>
      event.payload?.reason === 'correspondence_written').at(-1);
    assert.ok(written);
    withLogWrite(sandbox, active => appendEventsWithEffects(active, [buildVoidEvent({
      target_event_id: written.id,
      reason_code: 'erroneous_entry',
      evidence_ref: 'owner',
      actor: 'owner',
      occurred_on: '2035-04-03',
      definitions_version: 'v1',
    })]));
    const restored = withLogRead(sandbox, () => readTTCorrespondence(900001));
    assert.deepEqual(restored, original);
  });
} finally {
  resetLogWritesCache();
  globalThis.Date = NativeDate;
}

console.log(`\n${passed} passed, 0 failed`);
