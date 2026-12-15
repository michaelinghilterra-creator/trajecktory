#!/usr/bin/env node
/**
 * audit-orphan-reports.mjs — find evaluations that exist as a report on disk but
 * have no row in the tracker.
 *
 * WHY THIS EXISTS:
 * An evaluation costs real tokens and real time, and its only durable record is
 * its tracker row. Reports went missing from the tracker two ways: a deduper
 * that clustered on a guessed role title and deleted rows, and a merge path that
 * skipped an addition, wrote no row, and then filed its TSV under merged/
 * exactly as if it had landed. Both were silent, because a tracker with a
 * missing row is still a perfectly valid tracker.
 *
 * Both causes are fixed. This exists to find what they already took, and to keep
 * catching anything new that slips through.
 *
 * IT IS READ-ONLY. It never writes, never restores, never deletes. A report with
 * no row might be a genuine loss worth reinstating, or deliberately archived
 * noise. Only the user can tell those apart, so this classifies and reports and
 * stops there. Restoring is a separate, deliberate act, described in the output.
 *
 * Usage:
 *   node audit-orphan-reports.mjs            # grouped summary + the losses
 *   node audit-orphan-reports.mjs --lost     # only the losses
 *   node audit-orphan-reports.mjs --json     # machine-readable
 *
 * Exit code: always 0. This is a report, not a gate. A genuine loss is something
 * to think about, not a reason to fail a build.
 */

import { readFileSync, readdirSync, existsSync } from 'fs';
import { join, dirname, basename, resolve } from 'path';
import { fileURLToPath } from 'url';
import { parseTrackerLine } from './lib/tracker.mjs';
import { canonicalUrl, normalizeCompany, urlFromReport, urlForRow } from './lib/identity.mjs';
import { roleSignature, sameRoleSignature } from './lib/identity.mjs';
import { parseMergeDrops } from './lib/merge-drops.mjs';

/**
 * Classify every report on disk against the tracker. Pure and read-only.
 * Exported so doctor.mjs can surface the count without spawning a process or
 * keeping a second copy of the rules.
 */
export function auditOrphanReports(rootDir) {
  const REPORTS_DIR = join(rootDir, 'reports');
  const APPS = join(rootDir, 'data/applications.md');
  const MERGED_DIR = join(rootDir, 'batch/tracker-additions/merged');
  const empty = { counts: { reports: 0, onTracker: 0, archived: 0, duplicateOfLive: 0, droppedByMerge: 0, lost: 0, recoverable: 0 }, live: [], archived: [], duplicate: [], droppedByMerge: [], lost: [] };
  if (!existsSync(REPORTS_DIR) || !existsSync(APPS)) return empty;

  // ── What the tracker currently knows ───────────────────────────────────────
  const liveRows = [];
  for (const line of readFileSync(APPS, 'utf-8').split('\n')) {
    const row = parseTrackerLine(line);
    if (row) liveRows.push(row);
  }
  // A report counts as represented if a row points AT it (by path) or carries
  // its number. Both, because a hand-edited row can lose its link while keeping
  // its id, and either alone would report false losses.
  const claimedPaths = new Set();
  const claimedNums = new Set();
  const liveByCanonical = new Map();
  for (const row of liveRows) {
    if (row.reportPath) claimedPaths.add(basename(row.reportPath));
    claimedNums.add(row.num);
    const u = urlForRow(row, rootDir);
    if (u) {
      const key = canonicalUrl(u);
      if (key && !liveByCanonical.has(key)) liveByCanonical.set(key, row);
    }
  }

  // ── What was deliberately archived ─────────────────────────────────────────
  // archive-discarded.mjs moves rows out to data/applications-archive-*.md.
  // Those are a decision the user made, not a loss, and must not be reported as
  // one — a report that cries wolf about 300 deliberate archives gets ignored.
  const archivedNums = new Map();
  const dataDir = join(rootDir, 'data');
  if (existsSync(dataDir)) {
    for (const f of readdirSync(dataDir).filter(n => /^applications-archive.*\.md$/.test(n))) {
      for (const line of readFileSync(join(dataDir, f), 'utf-8').split('\n')) {
        const row = parseTrackerLine(line);
        if (row && !archivedNums.has(row.num)) archivedNums.set(row.num, f);
      }
    }
  }

  // ── What the merge dropped on purpose, and logged ──────────────────────────
  // merge-tracker.mjs keeps one row per posting: a re-evaluation that scores no
  // better than the row already there is dropped, its TSV goes to dropped/, and
  // the call is appended to data/merge-drops.tsv. That is a decision with a
  // trace, not a loss. Without this, every repost evaluated a second time under
  // a new URL (a LinkedIn copy of an ADP posting, say) failed the health check.
  //
  // The ledger has two writers with different column orders. gate-pipeline.mjs
  // logs pre-evaluation suppressions (date, reason, prior_num, ...), which have
  // no report of their own. merge-tracker.mjs logs
  // (date, droppedNum, keptNum, company, role, reason, file). Only rows whose
  // second and third columns are both numbers are merge drops.
  //
  // Matching on the number alone is unsafe for the same reason as the TSV
  // lookup below (numbers were reused), so the company must agree too. And the
  // kept row must still exist, live or archived: if it is gone as well, nothing
  // represents the posting and the report is a real loss again.
  const mergeDrops = new Map();
  const DROPS_LOG = join(rootDir, 'data/merge-drops.tsv');
  if (existsSync(DROPS_LOG)) {
    for (const row of parseMergeDrops(readFileSync(DROPS_LOG, 'utf-8'))) {
      if (!/^\d+$/.test(row.droppedNum) || !/^\d+$/.test(row.priorNum)) continue;
      const n = Number(row.droppedNum);
      if (!mergeDrops.has(n)) mergeDrops.set(n, []);
      mergeDrops.get(n).push({ keptNum: Number(row.priorNum), company: row.company, reason: row.reason });
    }
  }

  // ── A TSV under merged/ means the evaluation can be replayed ───────────────
  //
  // Matching on the NUMBER ALONE is not safe. Before the persistent JD counter
  // existed, report numbers were computed as "max existing + 1", which reused
  // them: on a real archive, 131 numbers are shared by two or three DIFFERENT
  // companies. Trusting the number would tell the user an evaluation is
  // recoverable and then hand them a different company's file to restore, which
  // is worse than saying it cannot be recovered at all.
  //
  // So the company has to agree too. A tolerant comparison, because the tracker
  // and the TSV can spell one employer two ways (with and without a legal
  // suffix). When nothing agrees, the answer is "cannot confirm", never a guess:
  // an unnecessary re-evaluation costs tokens, restoring the wrong company's row
  // corrupts the tracker.
  const tsvsByNum = new Map();
  if (existsSync(MERGED_DIR)) {
    for (const f of readdirSync(MERGED_DIR).filter(n => n.endsWith('.tsv'))) {
      const m = f.match(/^(\d+)-/);
      if (!m) continue;
      const n = Number(m[1]);
      if (!tsvsByNum.has(n)) tsvsByNum.set(n, []);
      tsvsByNum.get(n).push(f);
    }
  }
  const companyAgrees = (a, b) => {
    const x = normalizeCompany(a), y = normalizeCompany(b);
    if (!x || !y) return false;
    return x === y || x.startsWith(y) || y.startsWith(x);
  };
  const resolveTsv = (num, company) => {
    const cands = tsvsByNum.get(num) || [];
    if (!cands.length) return { tsv: null, tsvAmbiguous: false };
    const matching = cands.filter((f) => {
      try {
        const cols = readFileSync(join(MERGED_DIR, f), 'utf-8').split('\t');
        return companyAgrees(cols[2] || '', company || '');
      } catch { return false; }
    });
    if (matching.length === 1) return { tsv: matching[0], tsvAmbiguous: false };
    // Zero matches, or several: the caller must look rather than be told a file.
    return { tsv: null, tsvAmbiguous: true, tsvCandidates: cands };
  };

  const meta = (file) => {
    try {
      const text = readFileSync(join(REPORTS_DIR, file), 'utf-8').slice(0, 4000);
      const pick = (k) => (text.match(new RegExp(`"${k}"\\s*:\\s*"([^"]*)"`)) || [])[1] || null;
      return { company: pick('company'), role: pick('role'), date: pick('date') };
    } catch { return { company: null, role: null, date: null }; }
  };

  const live = [], archived = [], duplicate = [], droppedByMerge = [], lost = [];
  for (const file of readdirSync(REPORTS_DIR).filter(f => f.endsWith('.md')).sort()) {
    const m = file.match(/^(\d+)-/);
    if (!m) continue;                     // not a numbered evaluation report
    const num = Number(m[1]);

    if (claimedPaths.has(file) || claimedNums.has(num)) { live.push(num); continue; }
    if (archivedNums.has(num)) { archived.push({ num, file, archive: archivedNums.get(num) }); continue; }

    // The posting may still be on the tracker under a DIFFERENT report: a
    // re-eval that wrote a second report file while the row kept pointing at the
    // first. The evaluation is duplicated, not lost, so it is not a problem.
    const url = urlFromReport(`reports/${file}`, rootDir);
    const key = url ? canonicalUrl(url) : null;
    if (key && liveByCanonical.has(key)) {
      duplicate.push({ num, file, coveredBy: liveByCanonical.get(key).num });
      continue;
    }

    const m2 = meta(file);

    const drop = (mergeDrops.get(num) || []).find(d =>
      companyAgrees(d.company, m2.company || '')
      && (claimedNums.has(d.keptNum) || archivedNums.has(d.keptNum)));
    if (drop) { droppedByMerge.push({ num, file, keptNum: drop.keptNum, reason: drop.reason }); continue; }

    // A self-sourced evaluation whose batch attempt failed leaves a report whose
    // URL is a `local:` file path, so it has no web identity to match on. The
    // retry re-evaluates the same posting as a NEW report and that one lands on
    // the tracker with the real URL. Same company and role, on a live row dated
    // the same day or after, is that retry: superseded, not lost. Only a `local:`
    // URL qualifies, so two real postings with identical titles (different URLs)
    // can never hide each other.
    if (/^local:/i.test(url || '') && m2.company && m2.role) {
      const sig = roleSignature(m2.role);
      const retry = liveRows.find(r =>
        normalizeCompany(r.company) === normalizeCompany(m2.company)
        && sameRoleSignature(roleSignature(r.role), sig)
        && String(r.date || '') >= String(m2.date || ''));
      if (retry) { duplicate.push({ num, file, coveredBy: retry.num }); continue; }
    }

    lost.push({ num, file, url, ...m2, ...resolveTsv(num, m2.company) });
  }

  return {
    counts: {
      reports: live.length + archived.length + duplicate.length + droppedByMerge.length + lost.length,
      onTracker: live.length,
      archived: archived.length,
      duplicateOfLive: duplicate.length,
      droppedByMerge: droppedByMerge.length,
      lost: lost.length,
      recoverable: lost.filter(l => l.tsv).length,
    },
    live, archived, duplicate, droppedByMerge, lost,
  };
}

// ── CLI ──────────────────────────────────────────────────────────────────────
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const ROOT = dirname(fileURLToPath(import.meta.url));
  const argv = process.argv.slice(2);

  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(`audit-orphan-reports.mjs — evaluations with no tracker row (READ-ONLY)

  node audit-orphan-reports.mjs          grouped summary + the losses
  node audit-orphan-reports.mjs --lost   only the losses
  node audit-orphan-reports.mjs --json   machine-readable`);
    process.exit(0);
  }

  const result = auditOrphanReports(ROOT);
  const { counts, lost } = result;

  if (argv.includes('--json')) {
    console.log(JSON.stringify({ ok: true, ...result, live: undefined }, null, 2));
    process.exit(0);
  }

  const say = (...a) => console.log(...a);
  if (!argv.includes('--lost')) {
    say(`\n📋 audit-orphan-reports — READ-ONLY, nothing is written\n`);
    say(`   reports on disk        : ${counts.reports}`);
    say(`   on the tracker         : ${counts.onTracker}`);
    say(`   deliberately archived  : ${counts.archived}   (a decision you made, not a loss)`);
    say(`   duplicate of a live row: ${counts.duplicateOfLive}   (same posting, second report file)`);
    say(`   dropped by merge       : ${counts.droppedByMerge}   (kept the better row, logged in data/merge-drops.tsv)`);
    say(`   NO ROW AND NOT ARCHIVED: ${counts.lost}`);
  }

  if (!lost.length) {
    say(`\n✅ Every evaluation on disk is either on the tracker or deliberately archived.`);
    process.exit(0);
  }

  say(`\n⚠️  ${lost.length} evaluation${lost.length === 1 ? '' : 's'} exist as a report with no tracker row.`);
  say(`   Each cost tokens to produce and is currently invisible to the dashboard,`);
  say(`   to scans, and to every dedup check.\n`);

  const w = (s, n) => String(s ?? '—').slice(0, n - 1).padEnd(n);
  say(`   ${w('#', 6)}${w('Company', 24)}${w('Role', 38)}${w('Date', 12)}Recoverable`);
  say(`   ${'-'.repeat(79)}`);
  for (const l of lost) {
    const replay = l.tsv ? 'yes' : (l.tsvAmbiguous ? 'CHECK BY HAND' : 'report only');
    say(`   ${w(l.num, 6)}${w(l.company, 24)}${w(l.role, 38)}${w(l.date, 12)}${replay}`);
  }

  const unsure = lost.filter(l => l.tsvAmbiguous);
  if (unsure.length) {
    say(`\n   ${unsure.length} could not be matched to a working file with confidence, because that`);
    say(`   report number is shared by more than one company (numbers were reused before`);
    say(`   the persistent counter existed). Open the candidates and pick the right one:`);
    for (const u of unsure) say(`      #${u.num} ${u.company} → ${(u.tsvCandidates || []).join('  |  ')}`);
  }

  say(`\n   ${counts.recoverable} of ${lost.length} still have their original TSV under batch/tracker-additions/merged/.`);
  say(`\n   To reinstate one, put it back THROUGH THE MERGE rather than hand-editing the`);
  say(`   tracker (a hand-rolled row is how several of these were lost to begin with):`);
  say(`\n     cp batch/tracker-additions/merged/<file>.tsv batch/tracker-additions/`);
  say(`     node merge-tracker.mjs`);
  say(`\n   Do this only on a version carrying the URL veto, or the merge drops them`);
  say(`   again for the same reason it did the first time. Check with:`);
  say(`\n     grep -q "VETOES" merge-tracker.mjs && echo "veto present"`);
  say(`\n   Reports with no TSV cannot be replayed. Reinstating one means re-evaluating`);
  say(`   the posting, if it is even still open.\n`);
}
