#!/usr/bin/env node
/**
 * audit-orphan-reports.test.mjs — guards the classifier that decides whether a
 * report with no tracker row is a real loss or a deliberate archive.
 *
 * Both directions matter and they fail differently. A false NEGATIVE hides a lost
 * evaluation, which is the thing the audit exists to surface. A false POSITIVE
 * reports hundreds of deliberately archived rows as losses, and a report that
 * cries wolf is one nobody reads, which hides the real losses just as
 * effectively. So every bucket is asserted, not just the lost one.
 *
 * Report ids are above the live data/jd-counter.txt ceiling on purpose: report
 * numbers are primary keys, and a fixture reusing a real one makes a test file
 * read like a record of a real evaluation.
 *
 * Run: node tests/audit-orphan-reports.test.mjs   (exit 0 = pass, 1 = fail)
 */

import { mkdirSync, writeFileSync, readdirSync, statSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { auditOrphanReports } from '../audit-orphan-reports.mjs';
import { makeRepoSandbox } from './helpers/sandbox.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');

let passed = 0, failed = 0;
function check(cond, msg) {
  if (cond) { console.log(`  ✅ ${msg}`); passed++; }
  else { console.log(`  ❌ ${msg}`); failed++; }
}

const sb = makeRepoSandbox(ROOT, "orphan-audit-test");
try {
  mkdirSync(join(sb, 'reports'), { recursive: true });
  mkdirSync(join(sb, 'data'), { recursive: true });
  mkdirSync(join(sb, 'batch/tracker-additions/merged'), { recursive: true });

  const rpt = (n, co, role, url) => writeFileSync(
    join(sb, 'reports', `${n}-${co.toLowerCase()}-2026-07-01.md`),
    `---\n{"schema":"trajecktory-report/v1","id":${n},"company":"${co}","role":"${role}","date":"2026-07-01","url":"${url}"}\n---\n\n# ${co}\n`,
  );
  const row = (n, co, role, url, date = '2026-07-01') =>
    `| ${n} | ${date} | ${co} | ${role} | 4.0/5 | Evaluated | ❌ | — | [${n}](reports/${n}-${co.toLowerCase()}-2026-07-01.md) | Note | ${url} |`;

  // 9301 — on the tracker. Not an orphan.
  rpt(9301, 'Acme', 'Director, Glassblowing Standards', 'https://jobs.example.com/acme/1');
  // 9302 — deliberately archived. Not a loss.
  rpt(9302, 'Borealis', 'Head of Herbarium Curation', 'https://jobs.example.com/borealis/2');
  // 9303 — no row, but its URL matches the live row 9301's posting: a second
  // report for the same job. Duplicated, not lost.
  rpt(9303, 'Acme', 'Director, Glassblowing Standards', 'https://jobs.example.com/acme/1');
  // 9304 — no row, not archived, distinct URL, TSV survives. A RECOVERABLE loss.
  rpt(9304, 'Cinder', 'VP Beacon Maintenance', 'https://jobs.example.com/cinder/4');
  writeFileSync(join(sb, 'batch/tracker-additions/merged/9304-cinder.tsv'),
    ['9304', '2026-07-01', 'Cinder', 'VP Beacon Maintenance', 'Evaluated', '4.0/5', '❌', 'x', 'y'].join('\t') + '\n');
  // 9305 — same, but no TSV. A loss that cannot be replayed.
  rpt(9305, 'Dunlin', 'Director, Topiary Logistics', 'https://jobs.example.com/dunlin/5');
  // 9306 — its number is shared by TWO TSVs from different companies. The one
  // that sorts first is the WRONG one, so a first-match-wins lookup fails here.
  rpt(9306, 'Eider', 'Head of Falconry Services', 'https://jobs.example.com/eider/6');
  writeFileSync(join(sb, 'batch/tracker-additions/merged/9306-albatross.tsv'),
    ['9306', '2026-07-01', 'Albatross', 'Different Job', 'Evaluated', '3.0/5', '❌', 'x', 'y'].join('\t') + '\n');
  writeFileSync(join(sb, 'batch/tracker-additions/merged/9306-eider.tsv'),
    ['9306', '2026-07-01', 'Eider', 'Head of Falconry Services', 'Evaluated', '3.5/5', '❌', 'x', 'y'].join('\t') + '\n');
  // 9307 — a TSV carries its number but belongs to someone else entirely. There
  // is no correct file to offer, so none may be offered.
  rpt(9307, 'Fulmar', 'Director, Horology Calibration', 'https://jobs.example.com/fulmar/7');
  writeFileSync(join(sb, 'batch/tracker-additions/merged/9307-grebe.tsv'),
    ['9307', '2026-07-01', 'Grebe', 'Unrelated Role', 'Evaluated', '3.0/5', '❌', 'x', 'y'].join('\t') + '\n');
  // 9308 and 9309 — a failed first attempt left 9308 with a `local:` file path
  // for a URL and no row. The retry is 9309: same company and role, real URL,
  // on the tracker. 9308 is superseded, not lost.
  rpt(9308, 'Gannet', 'Director, Quillwork Operations', 'local:Open Roles/Gannet.md');
  rpt(9309, 'Gannet', 'Director, Quillwork Operations', 'https://jobs.example.com/gannet/8');
  // 9310 and 9311 — same company and role as a live row, but BOTH carry real,
  // different URLs. Two requisitions with one title are two jobs: 9310 stays lost.
  rpt(9310, 'Heron', 'Director, Canal Dredging', 'https://jobs.example.com/heron/10');
  rpt(9311, 'Heron', 'Director, Canal Dredging', 'https://jobs.example.com/heron/11');
  // 9312 — a `local:` orphan with no live row for that company at all. Still lost.
  rpt(9312, 'Ibis', 'Director, Ferry Scheduling', 'local:Open Roles/Ibis.md');
  // 9313 and 9314 — a `local:` orphan whose only matching live row is OLDER than
  // the report, so it cannot be its retry. Still lost.
  rpt(9313, 'Jay', 'Director, Kite Safety', 'local:Open Roles/Jay.md');
  rpt(9314, 'Jay', 'Director, Kite Safety', 'https://jobs.example.com/jay/14');
  // 9315 to 9319: the merge's drop ledger, data/merge-drops.tsv.
  // 9315 — a re-eval of Acme's posting under a different URL, dropped by the
  // merge in favor of live row 9301 and logged. A decision, not a loss.
  rpt(9315, 'Acme', 'Director, Glassblowing Standards', 'https://jobs.example.com/acme/15');
  // 9316 — the ledger carries its number, but for a different company (numbers
  // were reused). The entry is someone else's, so 9316 stays lost.
  rpt(9316, 'Kestrel', 'Head of Lantern Repair', 'https://jobs.example.com/kestrel/16');
  // 9317 — logged as dropped in favor of a row that no longer exists anywhere.
  // Nothing represents the posting now, so it is lost again.
  rpt(9317, 'Lapwing', 'Director, Bell Tuning', 'https://jobs.example.com/lapwing/17');
  // 9318 — dropped in favor of 9302, which was later archived. Still a decision.
  rpt(9318, 'Borealis', 'Head of Herbarium Curation', 'https://jobs.example.com/borealis/18');
  // 9319 — appears only in a gate-pipeline row, whose column order differs
  // (date, reason, prior_num, ...). That row must not be read as a merge drop.
  rpt(9319, 'Quennox Ratchet Works', 'Director, Sundial Audits', 'https://jobs.example.com/quennox/19');
  writeFileSync(join(sb, 'data/merge-drops.tsv'), [
    'date\treason\tprior_num\tprior_status\tcompany\trole\turl\tdropped_num\tfile',
    '2030-07-01\trepost\t9319\tApplied\tQuennox Ratchet Works\tDirector, Sundial Audits\thttps://jobs.example.test/quennox/19\t\t',
    '2030-07-01\tlower score than existing (3 <= 4)\t9301\t\tAcme\tDirector, Glassblowing Standards\t\t9315\t1.tsv',
    '2026-07-01\t9316\t9301\tNotKestrel\tSome Other Role\tlower score than existing (3 <= 4)\t2.tsv',
    '2026-07-01\t9317\t9399\tLapwing\tDirector, Bell Tuning\tlower score than existing (3 <= 4)\t3.tsv',
    '2026-07-01\t9318\t9302\tBorealis\tHead of Herbarium Curation\tconsolidated (existing #9302)\t4.tsv',
    '',
  ].join('\n'));
  // A non-numbered file in reports/ must be ignored entirely, not counted.
  writeFileSync(join(sb, 'reports', 'README.md'), '# not an evaluation\n');

  writeFileSync(join(sb, 'data/applications.md'), [
    '# Applications Tracker',
    '',
    '| # | Date | Company | Role | Score | Status | PDF | Resume | Report | Notes | URL |',
    '|---|------|---------|------|-------|--------|-----|--------|--------|-------|-----|',
    row(9301, 'Acme', 'Director, Glassblowing Standards', 'https://jobs.example.com/acme/1'),
    row(9309, 'Gannet', 'Director, Quillwork Operations', 'https://jobs.example.com/gannet/8'),
    row(9311, 'Heron', 'Director, Canal Dredging', 'https://jobs.example.com/heron/11'),
    row(9314, 'Jay', 'Director, Kite Safety', 'https://jobs.example.com/jay/14', '2026-06-01'),
    '',
  ].join('\n'));

  writeFileSync(join(sb, 'data/applications-archive-2026-06-01.md'), [
    '# Applications Archive',
    '',
    row(9302, 'Borealis', 'Head of Herbarium Curation', 'https://jobs.example.com/borealis/2'),
    '',
  ].join('\n'));

  // Snapshot every file's size+mtime so the read-only claim can be ASSERTED
  // rather than asserted-by-comment. This script's whole safety story is that it
  // never writes, and a comment saying so is not a guarantee.
  const snapshot = () => {
    const out = {};
    const walk = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else { const s = statSync(p); out[p] = `${s.size}:${s.mtimeMs}`; }
      }
    };
    walk(sb);
    return JSON.stringify(out);
  };
  const before = snapshot();

  const r = auditOrphanReports(sb);
  const lostNums = r.lost.map(l => l.num).sort();

  console.log('\n1. Bucketing');
  check(r.counts.reports === 19,`only numbered reports counted, README ignored: got ${r.counts.reports}`);
  check(r.counts.onTracker === 4, `report with a live row is not an orphan: got ${r.counts.onTracker}`);
  check(r.counts.archived === 1, `deliberately archived report is not a loss: got ${r.counts.archived}`);
  check(r.counts.duplicateOfLive === 2, `second report for a live posting, and a failed first attempt, are not losses: got ${r.counts.duplicateOfLive}`);

  console.log('\n2. Real losses');
  check(r.counts.lost === 10, `exactly the distinct postings with no row: got ${r.counts.lost}`);
  check(JSON.stringify(lostNums) === JSON.stringify([9304, 9305, 9306, 9307, 9310, 9312, 9313, 9316, 9317, 9319]), `the right ones: got ${JSON.stringify(lostNums)}`);
  check(!lostNums.includes(9302), 'an archived report is NEVER reported as lost');
  check(!lostNums.includes(9303), 'a duplicate of a live posting is NEVER reported as lost');
  check(!lostNums.includes(9308), 'a failed first attempt retried under a real URL is NEVER reported as lost');
  check(lostNums.includes(9310), 'a differing real URL vetoes the company and role match');
  check(lostNums.includes(9312), 'a local: orphan with no live row for its company is still lost');
  check(lostNums.includes(9313), 'a live row older than the orphan cannot be its retry');

  console.log('\n2b. Logged merge drops');
  const droppedNums = r.droppedByMerge.map(d => d.num).sort();
  check(r.counts.droppedByMerge === 2, `logged merge drops are not losses: got ${r.counts.droppedByMerge}`);
  check(JSON.stringify(droppedNums) === JSON.stringify([9315, 9318]), `the right ones: got ${JSON.stringify(droppedNums)}`);
  check(r.droppedByMerge.find(d => d.num === 9315)?.keptNum === 9301, 'names the row the merge kept');
  check(lostNums.includes(9316), 'a ledger entry for a different company does NOT excuse a report');
  check(lostNums.includes(9317), 'a drop whose kept row is gone is lost again');
  check(lostNums.includes(9319), 'a gate-pipeline ledger row is never read as a merge drop');

  console.log('\n3. Recoverability');
  check(r.counts.recoverable === 2, `only losses with a confidently-matched TSV: got ${r.counts.recoverable}`);
  check(r.lost.find(l => l.num === 9304).tsv === '9304-cinder.tsv', 'names the TSV that can be replayed');
  check(r.lost.find(l => l.num === 9305).tsv === null, 'a loss with no TSV is marked unreplayable');

  console.log('\n4. Reused report numbers do not mis-route a restore');
  // Report numbers were computed as "max + 1" before the persistent counter, so
  // one number can belong to two different companies. Matching a working file on
  // the number alone would tell the user an evaluation is recoverable and then
  // hand them a DIFFERENT company's file to restore, corrupting the tracker with
  // a row for a job they never evaluated. Worse than reporting it unrecoverable.
  const shared = r.lost.find(l => l.num === 9306);
  check(shared && shared.tsv === '9306-eider.tsv',
    `picks the TSV whose company matches the report, not the first by name: got ${shared && shared.tsv}`);
  const foreign = r.lost.find(l => l.num === 9307);
  check(foreign && foreign.tsv === null,
    `a TSV that belongs to another company is NOT offered as the recovery source: got ${foreign && foreign.tsv}`);
  check(foreign && foreign.tsvAmbiguous === true,
    'the unmatched case is flagged for manual review rather than silently called unrecoverable');

  console.log('\n5. Metadata for adjudication');
  const c = r.lost.find(l => l.num === 9304);
  check(c.company === 'Cinder' && c.role === 'VP Beacon Maintenance',
    'company and role are surfaced so the user can decide without opening files');
  check(c.url === 'https://jobs.example.com/cinder/4', 'the posting URL is surfaced');

  console.log('\n6. Read-only');
  check(snapshot() === before, 'not one byte on disk changed');

  console.log('\n7. Degrades quietly');
  const bare = makeRepoSandbox(ROOT, "orphan-audit-empty");
  try {
    const e = auditOrphanReports(bare);
    check(e.counts.reports === 0 && e.lost.length === 0, 'no reports dir and no tracker returns empty, does not throw');
  } finally { rmSync(bare, { recursive: true, force: true }); }
} finally {
  rmSync(sb, { recursive: true, force: true });
}

console.log(`\n${failed === 0 ? '🟢' : '🔴'} audit-orphan-reports: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
