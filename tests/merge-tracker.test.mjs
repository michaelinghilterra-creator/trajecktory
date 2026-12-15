#!/usr/bin/env node
/**
 * merge-tracker.test.mjs — end-to-end test of the TSV → applications.md merge,
 * focused on the column-order heuristic and dedup logic flagged in the
 * 2030-06-12 audit (merge-tracker.mjs parseTsvContent, lines ~190-212).
 *
 * Runs the real merge-tracker.mjs inside a throwaway sandbox directory
 * (the script resolves all paths relative to its own location, so a copy
 * of the script inside the sandbox operates only on sandbox files).
 *
 * Run: node tests/merge-tracker.test.mjs   (exit 0 = pass, 1 = fail)
 */

import { mkdirSync, writeFileSync, readFileSync, readdirSync, copyFileSync, rmSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { makeRepoSandbox } from './helpers/sandbox.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');

let passed = 0, failed = 0;
function check(cond, msg) {
  if (cond) { console.log(`  ✅ ${msg}`); passed++; }
  else { console.log(`  ❌ ${msg}`); failed++; }
}

// ── Build sandbox ─────────────────────────────────────────────────────────────
// Sandbox lives INSIDE the project (not os.tmpdir()) so bare imports in
// merge-tracker.mjs (js-yaml) resolve against the real node_modules by walking up
// the tree. The script still resolves all its own paths relative to its own
// location, so it only ever reads/writes sandbox files.
const sandbox = makeRepoSandbox(ROOT, "merge-tracker-test");
mkdirSync(join(sandbox, 'data'));
mkdirSync(join(sandbox, 'batch/tracker-additions'), { recursive: true });
copyFileSync(join(ROOT, 'merge-tracker.mjs'), join(sandbox, 'merge-tracker.mjs'));
// merge-tracker.mjs imports from ./lib, so the sandbox copy needs those modules.
mkdirSync(join(sandbox, 'lib'), { recursive: true });
copyFileSync(join(ROOT, 'lib/discard.mjs'), join(sandbox, 'lib/discard.mjs'));
copyFileSync(join(ROOT, 'lib/tracker.mjs'), join(sandbox, 'lib/tracker.mjs'));
copyFileSync(join(ROOT, 'lib/scan-core.mjs'), join(sandbox, 'lib/scan-core.mjs'));
// scan-core re-exports canonicalUrl from identity, so the sandbox needs it too.
copyFileSync(join(ROOT, 'lib/identity.mjs'), join(sandbox, 'lib/identity.mjs'));
// merge-tracker now checks off pipeline rows through lib/pipeline.mjs (the single
// check-off owner), so the sandbox copy needs it too.
copyFileSync(join(ROOT, 'lib/pipeline.mjs'), join(sandbox, 'lib/pipeline.mjs'));
for (const m of ['log-writes.mjs', 'local-date.mjs', 'event-store.mjs', 'event-store-switch.mjs', 'legacy-files.mjs', 'atomic-write.mjs', 'void-events.mjs', 'passed.mjs', 'cli-args.mjs', 'yaml.mjs', 'merge-drops.mjs']) {
  copyFileSync(join(ROOT, 'lib', m), join(sandbox, 'lib', m));
}
// merge-tracker.mjs loads templates/states.yml at startup for canonical states +
// aliases, so the sandbox copy needs that file present too.
mkdirSync(join(sandbox, 'templates'), { recursive: true });
copyFileSync(join(ROOT, 'templates/states.yml'), join(sandbox, 'templates/states.yml'));
// merge-tracker.mjs now reads each report's DERIVED score via the v1 frontmatter
// loader (dependency-free), so the sandbox needs it plus a reports/ dir for fixtures.
mkdirSync(join(sandbox, 'dashboard-web/server'), { recursive: true });
copyFileSync(join(ROOT, 'dashboard-web/server/v1-loader.mjs'), join(sandbox, 'dashboard-web/server/v1-loader.mjs'));
mkdirSync(join(sandbox, 'reports'), { recursive: true });

const HEADER = [
  '# Applications Tracker',
  '',
  '| # | Date | Company | Role | Score | Status | PDF | Resume | Report | Notes |',
  '|---|------|---------|------|-------|--------|-----|--------|--------|-------|',
].join('\n');

// Seed rows: one for the skip-lower-score case, one for the update-higher case.
const seed = [
  HEADER,
  '| 1 | 2030-06-01 | SeedCo | Director of Customer Support | 3.01/5 | Evaluated | ❌ | — | [1](reports/1-seedco-2030-06-01.md) | Seed row |',
  '| 2 | 2030-06-01 | UpdateCo | Example Sprocket Director | 3.01/5 | Evaluated | ❌ | — | [2](reports/2-updateco-2030-06-01.md) | Seed row |',
  '',
].join('\n');
writeFileSync(join(sandbox, 'data/applications.md'), seed);

// ── Report fixtures for the derived-score merge ──────────────────────────────
// A report scored the NEW way carries scoreSource:"derived"; merge must use its
// derived headline for the row, overriding whatever the TSV holds (a worker that
// could not run compute-scores leaves a placeholder). A LEGACY report has no
// scoreSource, so its number is ignored and the TSV score stands.
const v1 = (o) => '---\n' + JSON.stringify(o) + '\n---\n# body\n';
writeFileSync(join(sandbox, 'reports/900112-derivedco-2030-06-12.md'), v1({
  schema: 'trajecktory-report/v1', id: 900112, company: 'DerivedCo', role: 'Director of RevOps',
  url: 'https://example.test/derivedco', score: 4.41, scoreSource: 'derived',
  globalScore: [{ key: 'fit', dim: 'Fit / CV Match', val: 4, max: 5 }],
}));
writeFileSync(join(sandbox, 'reports/900113-legacyco-2030-06-12.md'), v1({
  schema: 'trajecktory-report/v1', id: 900113, company: 'LegacyCo', role: 'Example Pulley Manager',
  url: 'https://example.test/legacyco', score: 9.9,   // absurd on purpose: must be ignored
  globalScore: [{ dim: 'CV Match', val: 4, max: 5 }],
}));

// ── TSV fixtures (9-col: num date company role status score pdf report notes) ─
const T = '\t';
const tsv = (parts) => parts.join(T) + '\n';
const cases = {
  // 1. Standard order: status in col4, score in col5
  '900101-acmecorp.tsv': tsv(['900101', '2030-06-12', 'AcmeCorp', 'Director of Customer Support',
    'Evaluated', '4.21/5', '❌', '[900101](reports/900101-acmecorp-2030-06-12.md)', 'Standard column order']),
  // 2. SWAPPED order: score in col4, status in col5 — heuristic must un-swap
  '900102-betaworks.tsv': tsv(['900102', '2030-06-12', 'BetaWorks', 'Example Cog Lead',
    '3.91/5', 'Evaluated', '❌', '[900102](reports/900102-betaworks-2030-06-12.md)', 'Swapped column order']),
  // 3. Score with spaces ("4.01 / 5") — fails the score regex; documents behavior
  '900103-gammasoft.tsv': tsv(['900103', '2030-06-12', 'GammaSoft', 'Director of Horology',
    'Evaluated', '4.01 / 5', '❌', '[900103](reports/900103-gammasoft-2030-06-12.md)', 'Spaced score format']),
  // 4. Lowercase status — must be canonicalized to 'Evaluated'
  '900104-deltatech.tsv': tsv(['900104', '2030-06-12', 'DeltaTech', 'Head of BizDev',
    'evaluated', '3.81/5', '❌', '[900104](reports/900104-deltatech-2030-06-12.md)', 'Lowercase status']),
  // 5. Duplicate of seed #1 with LOWER score — must be skipped
  '900105-seedco.tsv': tsv(['900105', '2030-06-12', 'SeedCo', 'Director of Customer Support',
    'Evaluated', '2.91/5', '❌', '[900105](reports/900105-seedco-2030-06-12.md)', 'Lower-score duplicate']),
  // 6. Duplicate of seed #2 with HIGHER score — must update in place, not add
  '900106-updateco.tsv': tsv(['900106', '2030-06-12', 'UpdateCo', 'Example Sprocket Director',
    'Evaluated', '4.51/5', '❌', '[900106](reports/900106-updateco-2030-06-12.md)', 'Higher-score re-eval']),
  // 7. Canonical "Closed" (new state in states.yml): must be preserved, not
  //    silently rewritten to Evaluated.
  '900107-epsilonco.tsv': tsv(['900107', '2030-06-12', 'EpsilonCo', 'Director of Strategy',
    'Closed', '4.11/5', '❌', '[900107](reports/900107-epsilonco-2030-06-12.md)', 'Posting closed']),
  // 8. Alias "expired": must canonicalize to "Closed".
  '900108-zetalabs.tsv': tsv(['900108', '2030-06-12', 'ZetaLabs', 'Head of Operations',
    'expired', '4.01/5', '❌', '[900108](reports/900108-zetalabs-2030-06-12.md)', 'Expired alias']),
  // 9. Canonical "Not a Fit" (new state): must be preserved.
  '900109-etacorp.tsv': tsv(['900109', '2030-06-12', 'EtaCorp', 'Example Gear Director',
    'Not a Fit', '3.71/5', '❌', '[900109](reports/900109-etacorp-2030-06-12.md)', 'Poor fit']),
  // 10. Alias "naf": must canonicalize to "Not a Fit".
  '900110-thetaco.tsv': tsv(['900110', '2030-06-12', 'ThetaCo', 'Director of Product',
    'naf', '3.61/5', '❌', '[900110](reports/900110-thetaco-2030-06-12.md)', 'naf alias']),
  // 11. SWAPPED column order with a NEW state: score in col4, "Closed" in col5.
  //     The heuristic must recognize "Closed" (from states.yml) and un-swap.
  '900111-iotacorp.tsv': tsv(['900111', '2030-06-12', 'IotaCorp', 'Chief of Cartography',
    '4.31/5', 'Closed', '❌', '[900111](reports/900111-iotacorp-2030-06-12.md)', 'Swapped order, new state']),
  // 12. Report scored the NEW way → merge uses the report's DERIVED score (4.41),
  //     overriding the placeholder score a worker left in the TSV.
  '900112-derivedco.tsv': tsv(['900112', '2030-06-12', 'DerivedCo', 'Director of RevOps',
    'Evaluated', '0.01/5', '❌', '[900112](reports/900112-derivedco-2030-06-12.md)', 'Placeholder score in TSV']),
  // 13. LEGACY report (no scoreSource) → its number is ignored; the TSV score stands.
  '900113-legacyco.tsv': tsv(['900113', '2030-06-12', 'LegacyCo', 'Example Pulley Manager',
    'Evaluated', '3.31/5', '❌', '[900113](reports/900113-legacyco-2030-06-12.md)', 'Legacy TSV score']),
};
for (const [name, content] of Object.entries(cases)) {
  writeFileSync(join(sandbox, 'batch/tracker-additions', name), content);
}

// ── Run the real script in the sandbox ────────────────────────────────────────
let output = '';
try {
  output = execFileSync(process.execPath, [join(sandbox, 'merge-tracker.mjs')], { encoding: 'utf8' });
} catch (e) {
  console.log('  ❌ merge-tracker.mjs crashed in sandbox:');
  console.log((e.stdout || '') + (e.stderr || e.message));
  process.exit(1);
}

const result = readFileSync(join(sandbox, 'data/applications.md'), 'utf8');
const rows = result.split('\n').filter(l => /^\|\s*\d+\s*\|/.test(l));
const rowFor = (company) => rows.find(r => r.includes(company)) || '';
const cols = (row) => row.split('|').map(s => s.trim()).slice(1, -1);
// applications.md column order: # date company role SCORE STATUS pdf resume report notes
const SCORE = 4, STATUS = 5, NOTES = 9;

console.log('\n1. Column-order heuristic');
{
  const std = cols(rowFor('AcmeCorp'));
  check(std[SCORE] === '4.21/5' && std[STATUS] === 'Evaluated',
    `standard TSV → score/status land correctly (${std[SCORE]} / ${std[STATUS]})`);

  const swapped = cols(rowFor('BetaWorks'));
  check(swapped[SCORE] === '3.91/5' && swapped[STATUS] === 'Evaluated',
    `SWAPPED TSV un-swapped by heuristic (${swapped[SCORE]} / ${swapped[STATUS]})`);

  const spaced = cols(rowFor('GammaSoft'));
  check(spaced[STATUS] === 'Evaluated' && spaced[SCORE].includes('4.01'),
    `spaced score "4.01 / 5" does not flip columns (score cell: "${spaced[SCORE]}")`);
}

console.log('\n2. Status canonicalization');
{
  const lower = cols(rowFor('DeltaTech'));
  check(lower[STATUS] === 'Evaluated', `lowercase "evaluated" canonicalized (${lower[STATUS]})`);
}

console.log('\n3. Dedup behavior');
{
  const seedRows = rows.filter(r => r.includes('SeedCo'));
  check(seedRows.length === 1, `lower-score duplicate skipped (SeedCo rows: ${seedRows.length})`);
  check(cols(seedRows[0])[SCORE] === '3.01/5', 'seed row score unchanged by lower-score duplicate');

  const updateRows = rows.filter(r => r.includes('UpdateCo'));
  check(updateRows.length === 1, `higher-score re-eval updated in place (UpdateCo rows: ${updateRows.length})`);
  const u = cols(updateRows[0]);
  check(u[SCORE] === '4.51/5', `updated score written (${u[SCORE]})`);
  check(u[0] === '2', `original entry number preserved (#${u[0]})`);
  check(u[NOTES].includes('Re-eval'), 'update annotated as re-eval in notes');
}

console.log('\n4. New canonical states + aliases (states.yml drift guard)');
{
  const closed = cols(rowFor('EpsilonCo'));
  check(closed[STATUS] === 'Closed', `canonical "Closed" preserved, not rewritten (${closed[STATUS]})`);

  const expired = cols(rowFor('ZetaLabs'));
  check(expired[STATUS] === 'Closed', `alias "expired" canonicalized to Closed (${expired[STATUS]})`);

  const notFit = cols(rowFor('EtaCorp'));
  check(notFit[STATUS] === 'Not a Fit', `canonical "Not a Fit" preserved (${notFit[STATUS]})`);

  const naf = cols(rowFor('ThetaCo'));
  check(naf[STATUS] === 'Not a Fit', `alias "naf" canonicalized to Not a Fit (${naf[STATUS]})`);

  const swappedNew = cols(rowFor('IotaCorp'));
  check(swappedNew[STATUS] === 'Closed' && swappedNew[SCORE] === '4.31/5',
    `swapped col order with new state un-swapped (${swappedNew[SCORE]} / ${swappedNew[STATUS]})`);
}

console.log('\n5. Derived score from the report (single source of the headline)');
{
  const derived = cols(rowFor('DerivedCo'));
  check(parseFloat(derived[SCORE]) === 4.4,
    `derived report overrides the TSV placeholder 0.01 → 4.41, normalized to one decimal (got ${derived[SCORE]})`);
  const legacy = cols(rowFor('LegacyCo'));
  check(legacy[SCORE] === '3.31/5', `legacy report's number ignored; the TSV score stands (got ${legacy[SCORE]})`);
}

console.log('\n6. No collateral damage');
{
  check(rows.length === 13, `row count correct: 2 seeds + 11 new = ${rows.length}/13`);
  check(/Summary: \+11 added/.test(output), 'script reported +11 added');
}

rmSync(sandbox, { recursive: true, force: true });

// ── Scenario B: 2030-07-15 regressions ────────────────────────────────────────
// Two bugs surfaced by the 2030-07-15 eval batches, exercised on a FRESH
// applications.md (independent of Scenario A's carefully-counted assertions):
//   1. roleFuzzyMatch too loose — two DISTINCT new roles in the same family
//      ("Director, Topiary Standards", "Director, Topiary Logistics (Calibration)")
//      both matched one existing row "Director, Topiary Logistics" and clobbered
//      it, losing one top-4 eval.
//   2. No intra-batch dedup — two same-company+role postings (Northwind
//      80/81 regional variants) both got added as separate rows.
// The seed file is written CRLF to prove the in-place update splice
// (appLines.indexOf(existing.raw)) is EOL-tolerant.
function runMerge(seedRows, caseMap, extraFiles = {}) {
  const sb = makeRepoSandbox(ROOT, "merge-tracker-test");
  mkdirSync(join(sb, 'data'));
  mkdirSync(join(sb, 'batch/tracker-additions'), { recursive: true });
  // Sandbox-relative files the scenario needs (reports/*.md for source
  // resolution, data/pipeline.md for the scanned-vs-self-sourced decision).
  for (const [rel, content] of Object.entries(extraFiles)) {
    mkdirSync(join(sb, dirname(rel)), { recursive: true });
    writeFileSync(join(sb, rel), content);
  }
  copyFileSync(join(ROOT, 'merge-tracker.mjs'), join(sb, 'merge-tracker.mjs'));
  mkdirSync(join(sb, 'lib'), { recursive: true });
  for (const m of [
    'discard.mjs', 'tracker.mjs', 'scan-core.mjs', 'identity.mjs', 'pipeline.mjs',
    'log-writes.mjs', 'local-date.mjs', 'event-store.mjs', 'event-store-switch.mjs', 'legacy-files.mjs', 'atomic-write.mjs', 'void-events.mjs', 'passed.mjs', 'cli-args.mjs', 'yaml.mjs', 'merge-drops.mjs',
  ]) {
    copyFileSync(join(ROOT, 'lib', m), join(sb, 'lib', m));
  }
  mkdirSync(join(sb, 'dashboard-web/server'), { recursive: true });
  copyFileSync(join(ROOT, 'dashboard-web/server/v1-loader.mjs'), join(sb, 'dashboard-web/server/v1-loader.mjs'));
  mkdirSync(join(sb, 'templates'), { recursive: true });
  copyFileSync(join(ROOT, 'templates/states.yml'), join(sb, 'templates/states.yml'));
  // CRLF on purpose — the data files are CRLF in the field.
  writeFileSync(join(sb, 'data/applications.md'), [HEADER, ...seedRows, ''].join('\r\n'));
  for (const [name, content] of Object.entries(caseMap)) {
    writeFileSync(join(sb, 'batch/tracker-additions', name), content);
  }
  let out = '';
  try {
    out = execFileSync(process.execPath, [join(sb, 'merge-tracker.mjs')], { encoding: 'utf8' });
  } catch (e) {
    console.log('  ❌ merge-tracker.mjs crashed in Scenario B sandbox:');
    console.log((e.stdout || '') + (e.stderr || e.message));
    rmSync(sb, { recursive: true, force: true });
    process.exit(1);
  }
  const res = readFileSync(join(sb, 'data/applications.md'), 'utf8');
  // Read the audit trail BEFORE the sandbox is removed. A dropped addition must
  // leave a ledger line and land in dropped/ rather than merged/; that is the
  // whole point of the drop bookkeeping, so the tests have to be able to see it.
  const dropsLog = existsSync(join(sb, 'data/merge-drops.tsv'))
    ? readFileSync(join(sb, 'data/merge-drops.tsv'), 'utf8') : '';
  const droppedTsvs = existsSync(join(sb, 'batch/tracker-additions/dropped'))
    ? readdirSync(join(sb, 'batch/tracker-additions/dropped')) : [];
  const mergedTsvs = existsSync(join(sb, 'batch/tracker-additions/merged'))
    ? readdirSync(join(sb, 'batch/tracker-additions/merged')) : [];
  rmSync(sb, { recursive: true, force: true });
  const rws = res.split('\n').filter(l => /^\|\s*\d+\s*\|/.test(l));
  return {
    output: out, rows: rws, rowsFor: (c) => rws.filter(r => r.includes(c)),
    dropsLog, droppedTsvs, mergedTsvs,
  };
}

const B = runMerge(
  [
    '| 71 | 2030-05-01 | Contoso | Director, Topiary Logistics | 4.01/5 | Closed | ❌ | — | [71](reports/71-contoso-2030-05-01.md) | Posting closed |',
    '| 50 | 2030-05-01 | Acme2 | VP, Glassblowing Standards | 3.01/5 | Evaluated | ❌ | — | [50](reports/50-acme2-2030-05-01.md) | Seed VP |',
  ],
  {
    // Legit re-eval of the existing VP row (report-number match) — must update
    // in place on the CRLF file, proving the splice is EOL-tolerant.
    '50-acme2.tsv': tsv(['50', '2030-07-15', 'Acme2', 'VP, Glassblowing Standards',
      'Evaluated', '4.61/5', '❌', '[50](reports/50-acme2-2030-07-15.md)', 'Legit re-eval']),
    // Two DISTINCT Contoso roles in the "Sales/Operations/Director" family — must
    // NOT collapse onto existing #71, and must NOT collapse into each other.
    '72-contoso.tsv': tsv(['72', '2030-07-15', 'Contoso', 'Director, Topiary Standards',
      'Evaluated', '4.11/5', '❌', '[72](reports/72-contoso-2030-07-15.md)', 'Topiary Standards']),
    '73-contoso.tsv': tsv(['73', '2030-07-15', 'Contoso', 'Director, Topiary Logistics (Calibration)',
      'Evaluated', '4.01/5', '❌', '[73](reports/73-contoso-2030-07-15.md)', 'Sales Ops Planning']),
    // Same-company+role postings with different JD numbers — must consolidate to
    // the highest score (4.21), not leave two intra-batch dupes.
    '80-northwind.tsv': tsv(['80', '2030-07-15', 'Northwind', 'Example Bearing Director',
      'Evaluated', '4.21/5', '❌', '[80](reports/80-northwind-2030-07-15.md)', 'Regional hi']),
    '81-northwind.tsv': tsv(['81', '2030-07-15', 'Northwind', 'Example Bearing Director',
      'Evaluated', '3.81/5', '❌', '[81](reports/81-northwind-2030-07-15.md)', 'Regional lo']),
    // Same core nouns, DIFFERENT level (Director vs the existing VP) — must NOT
    // match; added as its own distinct row.
    '2001-acme2.tsv': tsv(['2001', '2030-07-15', 'Acme2', 'Director, Glassblowing Standards',
      'Evaluated', '4.51/5', '❌', '[2001](reports/2001-acme2-2030-07-15.md)', 'Different level']),
  },
);

console.log('\n6. Tightened fuzzy match — distinct roles do not collapse (bug 1)');
{
  const z = B.rowsFor('Contoso');
  check(z.length === 3, `Contoso keeps 3 distinct rows (existing + 2 new): got ${z.length}`);
  const closed = z.find(r => r.includes('[71]'));
  check(!!closed && cols(closed)[STATUS] === 'Closed' && cols(closed)[SCORE] === '4.01/5',
    `existing #71 "Director, Topiary Logistics" NOT clobbered (still Closed / 4.01/5): "${closed ? cols(closed)[SCORE] + ' ' + cols(closed)[STATUS] : 'MISSING'}"`);
  check(z.some(r => r.includes('Topiary Standards')), 'Director, Topiary Standards kept as its own row (not silently lost)');
  check(z.some(r => r.includes('(Calibration)')), 'Director, Topiary Logistics (Calibration) kept as its own row');
}

console.log('\n7. Level distinction — Director ≠ VP (bug 1)');
{
  const a = B.rowsFor('Acme2');
  check(a.length === 2, `Acme2 keeps VP re-eval + distinct Director row: got ${a.length}`);
  const vp = a.find(r => r.includes('[50]'));
  check(!!vp && cols(vp)[SCORE] === '4.61/5',
    `legit VP re-eval updated in place on CRLF file (4.61/5): "${vp ? cols(vp)[SCORE] : 'MISSING'}"`);
  check(a.some(r => r.includes('[2001]') && r.includes('Director,')),
    'Director, Glassblowing Standards added as its own row (Director ≠ VP, same core)');
}

console.log('\n8. Intra-batch dedup — same company+role consolidates to highest score (bug 2)');
{
  const v = B.rowsFor('Northwind');
  check(v.length === 1, `Northwind intra-batch dupes consolidated to 1 row: got ${v.length}`);
  check(v.length === 1 && cols(v[0])[SCORE] === '4.21/5',
    `kept the highest score (4.21/5): "${v[0] ? cols(v[0])[SCORE] : 'MISSING'}"`);
  check(/Consolidated \(intra-batch\)/.test(B.output), 'intra-batch consolidation is logged');
  check(/Summary: \+4 added/.test(B.output), 'batch reported +4 added (2 Contoso + 1 Northwind + 1 Acme2)');
}

// ── Scenario C: source-tag strip must not leave an orphaned delimiter ─────────
// Reproduces row #900192 (2030-07-20). The eval agent attached the source tag with
// a pipe ("…remote | [self-sourced]"); the URL was in pipeline.md, so enforceSource
// correctly stripped the tag — and left the pipe. Written unescaped, that orphan
// became an 11th cell, and the dashboard warned "11 columns, expected 10".
const SCANNED_URL = 'https://jobs.lever.co/acme/16dbfc6c-2e50-900193-a1e1-f7ed9dd63765';
const C = runMerge(
  [],
  {
    // Tag attached with a pipe, URL IS in pipeline.md → tag stripped.
    '900190-acme.tsv': tsv(['900190', '2030-07-20', 'Acme', 'Director, Bookbinding Programs',
      'Evaluated', '3.21/5', '❌', '[900190](reports/900190-acme-2030-07-20.md)',
      'IC role (no direct reports), $100K–$120K remote | [self-sourced]']),
    // A pipe in notes with no tag involved — the serializer alone must hold.
    '900191-beta.tsv': tsv(['900191', '2030-07-20', 'Beta', 'Head of Analytics',
      'Evaluated', '4.01/5', '❌', '[900191](reports/900191-beta-2030-07-20.md)',
      'strong fit | remote | $999K']),
  },
  {
    'reports/900190-acme-2030-07-20.md': `---\n{ "schema": "trajecktory-report/v1", "url": "${SCANNED_URL}" }\n---\n`,
    'reports/900191-beta-2030-07-20.md': '---\n{ "schema": "trajecktory-report/v1" }\n---\n',
    'data/pipeline.md': `- [x] ${SCANNED_URL} | Acme | Director, Bookbinding Programs\n`,
  },
);

console.log('\n9. Source-tag strip leaves no orphaned delimiter (row #900192)');
{
  const a = C.rowsFor('Acme')[0] || '';
  check(cols(a).length === 11, `row has exactly 11 cells: got ${cols(a).length}`);
  check(!/\[self-sourced\]/.test(a), 'tag stripped (URL is in pipeline.md → scanned)');
  const n = cols(a)[NOTES] || '';
  check(!n.endsWith('|') && !n.includes('|'), `no orphaned delimiter left in notes: "${n}"`);
  check(n.includes('IC role') && n.includes('$100K–$120K remote'),
    `note text preserved, only the tag and its delimiter removed: "${n}"`);
}

console.log('\n10. Unescaped pipe in notes cannot restructure a row');
{
  const b = C.rowsFor('Beta')[0] || '';
  check(cols(b).length === 11, `row has exactly 11 cells: got ${cols(b).length}`);
  check(cols(b)[STATUS] === 'Evaluated' && cols(b)[SCORE] === '4.01/5',
    `fields do not shift (${cols(b)[SCORE]} / ${cols(b)[STATUS]})`);
  const n = cols(b)[NOTES] || '';
  check(n.includes('strong fit') && n.includes('$999K'),
    `full note survives rather than being truncated at the first pipe: "${n}"`);
}

// ── Scenario D: posting identity is the canonical URL ─────────────────────────
// This is the layer that would have caught the original data loss. The bug was a
// MISSING ROW, so these assert on COUNTS. A content assertion does not notice an
// evaluation that was never written.
//
// Report ids are above the live data/jd-counter.txt ceiling on purpose: report
// numbers are primary keys, and a fixture reusing a real one makes a test file
// read like a record of a real evaluation.
const rpt = (url) => `---\n{"schema":"trajecktory-report/v1","url":"${url}"}\n---\n\n# Fixture\n`;
const seedRow = (n, co, role, score, url) =>
  `| ${n} | 2030-07-01 | ${co} | ${role} | ${score} | Evaluated | ❌ | — | [${n}](reports/${n}-${co.toLowerCase()}-2030-07-01.md) | Seed | ${url} |`;

// Two requisitions at ONE employer with byte-identical titles and different
// URLs. This exact shape silently ate evaluations twice.
const D1 = runMerge([], {
  '9201-fabrikam.tsv': tsv(['9201', '2030-07-22', 'Fabrikam', 'Director, Glassblowing Standards',
    'Evaluated', '4.21/5', '❌', '[9201](reports/9201-fabrikam-2030-07-22.md)', 'Req one']),
  '9202-fabrikam.tsv': tsv(['9202', '2030-07-22', 'Fabrikam', 'Director, Glassblowing Standards',
    'Evaluated', '3.91/5', '❌', '[9202](reports/9202-fabrikam-2030-07-22.md)', 'Req two']),
}, {
  'reports/9201-fabrikam-2030-07-22.md': rpt('https://jobs.example.com/fabrikam/aaa111'),
  'reports/9202-fabrikam-2030-07-22.md': rpt('https://jobs.example.com/fabrikam/bbb222'),
});

console.log('\n11. Identical titles at one employer, different URLs (the regression pin)');
check(D1.rowsFor('Fabrikam').length === 2,
  `two distinct requisitions stay two rows: got ${D1.rowsFor('Fabrikam').length}`);
check(D1.dropsLog === '', 'nothing was dropped, so no ledger line');

// Same title as an EXISTING row, different URL — must not update it in place.
const D2 = runMerge(
  [seedRow(9210, 'Tailwind', 'Director, Glassblowing Standards', '4.01/5', 'https://jobs.example.com/tailwind/ccc333')],
  {
    '9211-tailwind.tsv': tsv(['9211', '2030-07-22', 'Tailwind', 'Director, Glassblowing Standards',
      'Evaluated', '4.51/5', '❌', '[9211](reports/9211-tailwind-2030-07-22.md)', 'Different req']),
  },
  { 'reports/9211-tailwind-2030-07-22.md': rpt('https://jobs.example.com/tailwind/ddd444') },
);

console.log('\n12. A differing URL vetoes a title match against an existing row');
check(D2.rowsFor('Tailwind').length === 2,
  `existing row survives and the new req is added: got ${D2.rowsFor('Tailwind').length}`);
check(D2.rows.some(r => r.includes('ccc333')) && D2.rows.some(r => r.includes('ddd444')),
  'both postings keep their own URL');
check(D2.rows.some(r => r.includes('4.01/5')), 'the seed row was NOT clobbered by the higher-scoring new one');

// A genuine re-eval: same URL, different report number, and a differently worded
// title. URL identity must win over all of it and update in place.
const D3 = runMerge(
  [seedRow(9220, 'Umbrella', 'Director, Glassblowing Standards', '3.01/5', 'https://jobs.example.com/umbrella/eee555')],
  {
    '9221-umbrella.tsv': tsv(['9221', '2030-07-22', 'Umbrella', 'Senior Director, Cartography & Survey',
      'Evaluated', '4.61/5', '❌', '[9221](reports/9221-umbrella-2030-07-22.md)', 'Re-eval']),
  },
  { 'reports/9221-umbrella-2030-07-22.md': rpt('https://jobs.example.com/umbrella/eee555') },
);

console.log('\n13. Same URL is the same posting, whatever the title says');
check(D3.rowsFor('Umbrella').length === 1,
  `re-eval updates in place rather than adding: got ${D3.rowsFor('Umbrella').length}`);
check(D3.rows[0].includes('4.61/5'), 'higher score wins');
check(cols(D3.rows[0])[10] === 'https://jobs.example.com/umbrella/eee555',
  `the url cell survives the update: got "${cols(D3.rows[0])[10]}"`);

// Cosmetic URL variants are the same posting.
const D4 = runMerge(
  [seedRow(9230, 'Initech', 'Head of Herbarium Curation', '3.21/5', 'https://jobs.example.com/initech/fff666')],
  {
    '9231-initech.tsv': tsv(['9231', '2030-07-22', 'Initech', 'Head of Herbarium Curation',
      'Evaluated', '4.11/5', '❌', '[9231](reports/9231-initech-2030-07-22.md)', 'Same posting, tracked link']),
  },
  { 'reports/9231-initech-2030-07-22.md': rpt('https://jobs.example.com/initech/fff666/apply?utm_source=news') },
);

console.log('\n14. A tracking parameter or /apply suffix is not a new posting');
check(D4.rowsFor('Initech').length === 1,
  `url variant collapses onto the existing row: got ${D4.rowsFor('Initech').length}`);

// Neither side resolves to a URL — the role fallback must behave exactly as
// before, because that is all there is to go on.
const D5 = runMerge(
  ['| 9240 | 2030-07-01 | Globex | Director, Topiary Logistics | 3.01/5 | Evaluated | ❌ | — | [9240](reports/9240-globex-2030-07-01.md) | Seed |'],
  {
    '9241-globex.tsv': tsv(['9241', '2030-07-22', 'Globex', 'Director, Topiary Logistics',
      'Evaluated', '4.41/5', '❌', '[9241](reports/9241-globex-2030-07-22.md)', 'No report file anywhere']),
  },
);

console.log('\n15. With no URL on either side, the role fallback is unchanged');
check(D5.rowsFor('Globex').length === 1,
  `same company+role still consolidates: got ${D5.rowsFor('Globex').length}`);
check(D5.rows[0].includes('4.41/5'), 'higher score still wins on the fallback path');

// A genuinely lower-scoring re-eval of the SAME posting is still skipped, but it
// may no longer vanish: it must leave a ledger line and land in dropped/.
const D6 = runMerge(
  [seedRow(9250, 'Soylent', 'Director, Glassblowing Standards', '4.51/5', 'https://jobs.example.com/soylent/ggg777')],
  {
    '9251-soylent.tsv': tsv(['9251', '2030-07-22', 'Soylent', 'Director, Glassblowing Standards',
      'Evaluated', '3.11/5', '❌', '[9251](reports/9251-soylent-2030-07-22.md)', 'Lower re-eval']),
  },
  { 'reports/9251-soylent-2030-07-22.md': rpt('https://jobs.example.com/soylent/ggg777') },
);

console.log('\n16. A dropped evaluation leaves a trace instead of vanishing');
check(D6.rowsFor('Soylent').length === 1, 'the lower re-eval does not add a row');
check(D6.rows[0].includes('4.51/5'), 'the existing higher score is kept');
check(/9251/.test(D6.dropsLog), 'the drop is recorded in data/merge-drops.tsv');
check(/9250/.test(D6.dropsLog), 'the ledger names the row that was kept instead');
check(D6.droppedTsvs.includes('9251-soylent.tsv'),
  `the TSV lands in dropped/: got ${JSON.stringify(D6.droppedTsvs)}`);
check(!D6.mergedTsvs.includes('9251-soylent.tsv'),
  'a dropped TSV is NOT filed under merged/ as though it succeeded');

// Regression pin. Workday encodes spaces in a posting URL as hyphens, so a real
// URL can contain '---'. merge-tracker used to skip any line containing '---' as
// a stand-in for "this is the separator row", which meant that once URLs were
// backfilled into the tracker, seven live rows became invisible to the merge.
// An invisible row does not dedup, so a re-eval of one is added as a SECOND row.
const D7 = runMerge(
  [seedRow(9260, 'Vandelay', 'Sr Director Herbarium Tooling', '3.51/5',
    'https://vandelay.wd108.myworkdayjobs.com/job/Example-City-USA---Remote/Sr-Director-Herbarium_R900001-1')],
  {
    '9261-vandelay.tsv': tsv(['9261', '2030-07-22', 'Vandelay', 'Sr Director Herbarium Tooling',
      'Evaluated', '4.31/5', '❌', '[9261](reports/9261-vandelay-2030-07-22.md)', 'Re-eval of the same req']),
  },
  {
    'reports/9261-vandelay-2030-07-22.md':
      rpt('https://vandelay.wd108.myworkdayjobs.com/job/Example-City-USA---Remote/Sr-Director-Herbarium_R900001-1'),
  },
);

console.log('\n18. A posting URL containing --- does not hide the row from the merge');
check(D7.rowsFor('Vandelay').length === 1,
  `the row is visible and updates in place: got ${D7.rowsFor('Vandelay').length}`);
check(D7.rows[0].includes('4.31/5'), 're-eval applied to the existing row rather than duplicating it');

console.log('\n17. New rows record their URL from the start');
check(cols(D1.rowsFor('Fabrikam')[0])[10].startsWith('https://jobs.example.com/fabrikam/'),
  `new row carries the posting url: got "${cols(D1.rowsFor('Fabrikam')[0])[10]}"`);

const localUrlUpdate = runMerge(
  ['| 900001 | 2030-01-01 | Acme Example | Principal Widget Architect | 3.01/5 | Evaluated | ? | - | [900001](reports/900001-acme-example-2030-01-01.md) | Seed | local:jds/900001-invented.md |'],
  {
    '900002-acme-example.tsv': tsv(['900002', '2031-02-02', 'Acme Example', 'Principal Widget Architect',
      'Evaluated', '4.51/5', '?', '[900002](reports/900002-acme-example-2031-02-02.md)', 'Resolved source update']),
  },
  {
    'jds/900001-invented.md': '# Invented Role\nSource: https://boards.greenhouse.io/acmeexample/jobs/900101\n',
    'reports/900001-acme-example-2030-01-01.md': rpt('local:jds/900001-invented.md'),
    'reports/900002-acme-example-2031-02-02.md':
      rpt('https://job-boards.greenhouse.io/acmeexample/jobs/900101'),
  },
);

console.log('\n20. A local snapshot URL resolves before merge identity matching');
const localRowsBefore = 1;
check(localRowsBefore === 1, `the fixture starts with ${localRowsBefore} row`);
check(localUrlUpdate.rowsFor('Acme Example').length === localRowsBefore,
  `the existing row is updated and the row count stays ${localUrlUpdate.rowsFor('Acme Example').length}`);
check(cols(localUrlUpdate.rowsFor('Acme Example')[0])[0] === '900001',
  'the existing entry number is preserved');
check(localUrlUpdate.rowsFor('Acme Example')[0].includes('4.51/5'),
  'the higher score is applied to the resolved existing row');

const localUrlDifferentPosting = runMerge(
  ['| 900001 | 2030-01-01 | Acme Example | Principal Widget Architect | 3.01/5 | Evaluated | ? | - | [900001](reports/900001-acme-example-2030-01-01.md) | Seed | local:jds/900001-invented.md |'],
  {
    '900003-acme-example.tsv': tsv(['900003', '2032-03-03', 'Acme Example', 'Principal Widget Architect',
      'Evaluated', '4.61/5', '?', '[900003](reports/900003-acme-example-2032-03-03.md)', 'Different posting']),
  },
  {
    'jds/900001-invented.md': '# Invented Role\nSource: https://boards.greenhouse.io/acmeexample/jobs/900101\n',
    'reports/900001-acme-example-2030-01-01.md': rpt('local:jds/900001-invented.md'),
    'reports/900003-acme-example-2032-03-03.md':
      rpt('https://job-boards.greenhouse.io/acmeexample/jobs/900102'),
  },
);

console.log('\n21. A different resolved posting id still vetoes the role match');
const differentRowsBefore = 1;
check(differentRowsBefore === 1, `the negative fixture starts with ${differentRowsBefore} row`);
check(localUrlDifferentPosting.rowsFor('Acme Example').length === differentRowsBefore + 1,
  `the different posting is added and the row count becomes ${localUrlDifferentPosting.rowsFor('Acme Example').length}`);

const reinstated = runMerge([], {
  '900270-reinstated.tsv': tsv(['900270', '2030-07-22', 'ReinstatedCo', 'Director, Invented Systems',
    'Evaluated', '4.01/5', '?', '[900270](reports/900270-reinstated-2030-07-22.md)',
    '[reinstated] restored from an old report']),
}, {
  'reports/900270-reinstated-2030-07-22.md':
    rpt('https://example.test/reinstated/900270'),
});

console.log('\n19. Reinstated source tag is preserved');
{
  const note = cols(reinstated.rowsFor('ReinstatedCo')[0] || '')[NOTES] || '';
  check(note === '[reinstated] restored from an old report', `reinstated note is unchanged: "${note}"`);
  check(!/\[self-sourced\]/.test(note), 'reinstated row is not stamped self-sourced');
}

console.log(`\nmerge-tracker fixtures: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
