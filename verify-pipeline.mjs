#!/usr/bin/env node
/**
 * verify-pipeline.mjs — Health check for career-ops pipeline integrity
 *
 * Checks:
 * 1. All statuses are canonical (per states.yml)
 * 2. No duplicate company+role entries
 * 3. All report links point to existing files
 * 4. Scores match format X.XX/5 or N/A or DUP
 * 5. All rows have proper pipe-delimited format
 * 6. No pending TSVs in tracker-additions/ (only in merged/ or archived/)
 * 7. states.yml canonical IDs for cross-system consistency
 *
 * Run: node career-ops/verify-pipeline.mjs
 */

import { readFileSync, readdirSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parseTracker } from './lib/tracker.mjs';
import { withRetiredStates } from './lib/passed.mjs';
import { canonicalUrl, urlForRow } from './lib/identity.mjs';
import { sourceUrlOf } from './lib/pipeline.mjs';

const CAREER_OPS = dirname(fileURLToPath(import.meta.url));
// Support both layouts: data/applications.md (boilerplate) and applications.md (original)
const APPS_FILE = existsSync(join(CAREER_OPS, 'data/applications.md'))
  ? join(CAREER_OPS, 'data/applications.md')
  : join(CAREER_OPS, 'applications.md');
const ADDITIONS_DIR = join(CAREER_OPS, 'batch/tracker-additions');
const REPORTS_DIR = join(CAREER_OPS, 'reports');
const PIPELINE_FILE = join(CAREER_OPS, 'data/pipeline.md');
const STATES_FILE = existsSync(join(CAREER_OPS, 'templates/states.yml'))
  ? join(CAREER_OPS, 'templates/states.yml')
  : join(CAREER_OPS, 'states.yml');

// Ensure required directories exist (fresh setup)
mkdirSync(join(CAREER_OPS, 'data'), { recursive: true });
mkdirSync(REPORTS_DIR, { recursive: true });

// Canonical statuses + aliases come from states.yml (the source of truth),
// with a hardcoded fallback if the file is missing or unparseable.
const FALLBACK_STATUSES = [
  'evaluated', 'applied',
  'phone screen', '1st interview', '2nd interview', '3rd interview',
  'offer', 'rejected', 'discarded', 'skip', 'closed', 'not a fit', 'no response',
];
const EXTRA_ALIASES = {
  'condicional': 'evaluated', 'hold': 'evaluated', 'evaluar': 'evaluated', 'verificar': 'evaluated',
  'geo blocker': 'skip',
};

let CANONICAL_STATUSES = FALLBACK_STATUSES;
let ALIASES = { ...EXTRA_ALIASES };
try {
  const yaml = (await import('./lib/yaml.mjs')).default;
  const states = withRetiredStates(yaml.load(readFileSync(STATES_FILE, 'utf-8')).states);
  CANONICAL_STATUSES = states.map(s => s.label.toLowerCase());
  for (const s of states) {
    for (const a of s.aliases || []) ALIASES[String(a).toLowerCase()] = s.label.toLowerCase();
  }
} catch (e) {
  console.log(`⚠️  Could not load ${STATES_FILE} (${e.message}) — using built-in status list`);
}

let errors = 0;
let warnings = 0;

function error(msg) { console.log(`❌ ${msg}`); errors++; }
function warn(msg) { console.log(`⚠️  ${msg}`); warnings++; }
function ok(msg) { console.log(`✅ ${msg}`); }

// --- Read applications.md ---
if (!existsSync(APPS_FILE)) {
  console.log('\n📊 No applications.md found. This is normal for a fresh setup.');
  console.log('   The file will be created when you evaluate your first offer.\n');
  process.exit(0);
}
const content = readFileSync(APPS_FILE, 'utf-8');
const lines = content.split('\n');

const entries = parseTracker(content);

console.log(`\n📊 Checking ${entries.length} entries in applications.md\n`);

// --- Check 1: Canonical statuses ---
let badStatuses = 0;
for (const e of entries) {
  const clean = e.status.replace(/\*\*/g, '').trim().toLowerCase();
  // Strip trailing dates
  const statusOnly = clean.replace(/\s+\d{4}-\d{2}-\d{2}.*$/, '').trim();

  if (!CANONICAL_STATUSES.includes(statusOnly) && !ALIASES[statusOnly]) {
    error(`#${e.num}: Non-canonical status "${e.status}"`);
    badStatuses++;
  }

  // Check for markdown bold in status
  if (e.status.includes('**')) {
    error(`#${e.num}: Status contains markdown bold: "${e.status}"`);
    badStatuses++;
  }

  // Check for dates in status
  if (/\d{4}-\d{2}-\d{2}/.test(e.status)) {
    error(`#${e.num}: Status contains date: "${e.status}" — dates go in date column`);
    badStatuses++;
  }
}
if (badStatuses === 0) ok('All statuses are canonical');

// --- Check 2: Duplicates ---
const companyRoleMap = new Map();
let dupes = 0;
for (const e of entries) {
  const key = e.company.toLowerCase().replace(/[^a-z0-9]/g, '') + '::' +
    e.role.toLowerCase().replace(/[^a-z0-9 ]/g, '');
  if (!companyRoleMap.has(key)) companyRoleMap.set(key, []);
  companyRoleMap.get(key).push(e);
}
// A shared company+role is NOT a duplicate. One employer routinely posts several
// requisitions with byte-identical titles, and they are different jobs with
// different URLs and different comp — that is the whole reason posting identity
// is the canonical URL (see the RULE in AGENTS.md). Warning on title alone made
// this check fire on ten groups that were all correct, and a check that is wrong
// ten times out of ten trains you to ignore it.
//
// So the title only selects CANDIDATES. The URL decides. Rows that each carry
// their own distinct posting URL are distinct postings and stay silent; rows
// sharing one URL, or rows whose URL cannot be resolved at all, still warn,
// because then the title really is all there is to go on.
for (const [key, group] of companyRoleMap) {
  if (group.length < 2) continue;
  const keys = group.map(e => {
    const u = urlForRow(e, CAREER_OPS);
    return u ? canonicalUrl(u) : null;
  });
  const resolved = keys.filter(Boolean);
  const allDistinct = resolved.length === group.length && new Set(resolved).size === group.length;
  if (allDistinct) continue;  // separate requisitions, correctly kept apart
  const why = resolved.length < group.length
    ? 'no resolvable URL on at least one row'
    : 'these share a posting URL';
  warn(`Possible duplicates: ${group.map(e => `#${e.num}`).join(', ')} (${group[0].company} — ${group[0].role}) — ${why}`);
  dupes++;
}
if (dupes === 0) ok('No duplicate postings found');

// --- Check 3: Report links ---
let brokenReports = 0;
for (const e of entries) {
  const match = e.report.match(/\]\(([^)]+)\)/);
  if (!match) continue;
  const reportPath = join(CAREER_OPS, match[1]);
  if (!existsSync(reportPath)) {
    error(`#${e.num}: Report not found: ${match[1]}`);
    brokenReports++;
  }
}
if (brokenReports === 0) ok('All report links valid');

// --- Check 4: Score format ---
let badScores = 0;
for (const e of entries) {
  const s = e.score.replace(/\*\*/g, '').trim();
  if (!/^\d+\.?\d*\/5$/.test(s) && s !== 'N/A' && s !== 'DUP') {
    error(`#${e.num}: Invalid score format: "${e.score}"`);
    badScores++;
  }
}
if (badScores === 0) ok('All scores valid');

// --- Check 5: Row format ---
let badRows = 0;
for (const line of lines) {
  if (!line.startsWith('|')) continue;
  // Separator ROW only. '---' can legitimately appear inside a cell now that
  // rows carry posting URLs (Workday encodes spaces as hyphens), and skipping
  // those lines meant the format check silently stopped covering them.
  if (/^\|[-\s|]+\|$/.test(line.trim()) || line.includes('Empresa')) continue;
  const parts = line.split('|');
  if (parts.length < 9) {
    error(`Row with <9 columns: ${line.substring(0, 80)}...`);
    badRows++;
  }
}
if (badRows === 0) ok('All rows properly formatted');

// --- Check 6: Pending TSVs ---
let pendingTsvs = 0;
if (existsSync(ADDITIONS_DIR)) {
  const files = readdirSync(ADDITIONS_DIR).filter(f => f.endsWith('.tsv'));
  pendingTsvs = files.length;
  if (pendingTsvs > 0) {
    warn(`${pendingTsvs} pending TSVs in tracker-additions/ (not merged)`);
  }
}
if (pendingTsvs === 0) ok('No pending TSVs');

// --- Check 7: Bold in scores ---
let boldScores = 0;
for (const e of entries) {
  if (e.score.includes('**')) {
    warn(`#${e.num}: Score has markdown bold: "${e.score}"`);
    boldScores++;
  }
}
if (boldScores === 0) ok('No bold in scores');

// A broader "does this [self-sourced] URL also appear in pipeline.md" check was
// tried here and dropped 2026-08-23: pipeline.md accumulates for the life of the
// tracker and is never pruned, so a posting the scanner snapshots months apart
// from a genuine self-sourced paste (confirmed against a real paste of a posting
// the scanner also found) is a common, expected coincidence, not a bug. Even
// restricted to local: snapshot matches it flagged the overwhelming majority of
// candidates going back to the earliest rows, which is noise no one reads, not
// signal. The real fix for the bug that motivated this (resolve-jds.mjs moving a
// scanned URL off pipeline.md onto a local: snapshot, so merge-tracker read a
// scanner-found row as self-sourced) lives at the point of decision instead:
// merge-tracker.mjs's enforceSource resolves local: rows before classifying, and
// logs every correction it makes to data/source-corrections.tsv. Check that file
// for an after-the-fact audit trail rather than re-deriving one here.

// --- Summary ---
console.log('\n' + '='.repeat(50));
console.log(`📊 Pipeline Health: ${errors} errors, ${warnings} warnings`);
if (errors === 0 && warnings === 0) {
  console.log('🟢 Pipeline is clean!');
} else if (errors === 0) {
  console.log('🟡 Pipeline OK with warnings');
} else {
  console.log('🔴 Pipeline has errors — fix before proceeding');
}

process.exit(errors > 0 ? 1 : 0);
