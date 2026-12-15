#!/usr/bin/env node

/**
 * test-all.mjs — Comprehensive test suite for career-ops
 *
 * Run before merging any PR or pushing changes.
 * Tests: syntax, scripts, dashboard, data contract, personal data, paths.
 *
 * Usage:
 *   node test-all.mjs           # Run all tests
 *
 * There is deliberately no --quick flag. One was declared in the initial commit
 * to "skip dashboard build", but this suite has never built the dashboard: that
 * runs in CI as its own step (.github/workflows/test.yml), which is a required
 * check on main. The constant was never referenced, so the flag silently did
 * nothing while the usage line promised a faster run. If a genuinely expensive
 * optional step is added here later, gate it behind a flag that is actually
 * read.
 */

import { execSync, execFileSync } from 'child_process';
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join, dirname, relative } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;

let passed = 0;
let failed = 0;
let warnings = 0;

function pass(msg) { console.log(`  ✅ ${msg}`); passed++; }
function fail(msg) { console.log(`  ❌ ${msg}`); failed++; }
function warn(msg) { console.log(`  ⚠️  ${msg}`); warnings++; }

function run(cmd, args = [], opts = {}) {
  try {
    if (Array.isArray(args) && args.length > 0) {
      return execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf-8', timeout: 30000, ...opts }).trim();
    }
    return execSync(cmd, { cwd: ROOT, encoding: 'utf-8', timeout: 30000, ...opts }).trim();
  } catch (e) {
    return null;
  }
}

function fileExists(path) { return existsSync(join(ROOT, path)); }
function readFile(path) { return readFileSync(join(ROOT, path), 'utf-8'); }

console.log('\n🧪 career-ops test suite\n');

// ── 1. SYNTAX CHECKS ────────────────────────────────────────────

console.log('1. Syntax checks');

const mjsFiles = readdirSync(ROOT).filter(f => f.endsWith('.mjs'));
for (const f of mjsFiles) {
  const result = run('node', ['--check', f]);
  if (result !== null) {
    pass(`${f} syntax OK`);
  } else {
    fail(`${f} has syntax errors`);
  }
}

// ── 2. SCRIPT EXECUTION ─────────────────────────────────────────

console.log('\n2. Script execution (graceful on empty data)');

const scripts = [
  { name: 'cv-sync-check.mjs', expectExit: 1, allowFail: true }, // fails without cv.md (normal in repo)
  { name: 'verify-pipeline.mjs', expectExit: 0 },
  // Validates templates/runsheet-example.run.md (tracked) plus any user boards under
  // interview-prep/ (gitignored). In CI only the example exists, which is the point:
  // this line used to pass vacuously because the walk covered the user layer ONLY,
  // so a broken shipped example was green.
  { name: 'verify-runsheets.mjs', expectExit: 0 },
  { name: 'normalize-statuses.mjs', expectExit: 0 },
  { name: 'dedup-tracker.mjs', expectExit: 0 },
  { name: 'merge-tracker.mjs', expectExit: 0 },
  { name: 'audit-discards.mjs', expectExit: 0 },
  { name: 'update-system.mjs check', expectExit: 0 },
];

for (const { name, allowFail } of scripts) {
  const result = run('node', name.split(' '), { stdio: ['pipe', 'pipe', 'pipe'] });
  if (result !== null) {
    pass(`${name} runs OK`);
  } else if (allowFail) {
    warn(`${name} exited with error (expected without user data)`);
  } else {
    fail(`${name} crashed`);
  }
}

// ── 3. LIVENESS CLASSIFICATION ──────────────────────────────────

console.log('\n3. Liveness classification');

try {
  const { classifyLiveness } = await import(pathToFileURL(join(ROOT, 'liveness-core.mjs')).href);

  const expiredChromeApply = classifyLiveness({
    finalUrl: 'https://example.com/jobs/closed-role',
    bodyText: 'Company Careers\nApply\nThe job you are looking for is no longer open.',
    applyControls: [],
  });
  if (expiredChromeApply.result === 'expired') {
    pass('Expired pages are not revived by nav/footer "Apply" text');
  } else {
    fail(`Expired page misclassified as ${expiredChromeApply.result}`);
  }

  const activeWorkdayPage = classifyLiveness({
    finalUrl: 'https://example.workday.com/job/123',
    bodyText: [
      '663 JOBS FOUND',
      'Senior AI Engineer',
      'Join our applied AI team to ship production systems, partner with customers, and own delivery across evaluation, deployment, and reliability.',
    ].join('\n'),
    applyControls: ['Apply for this Job'],
  });
  if (activeWorkdayPage.result === 'active') {
    pass('Visible apply controls still keep real job pages active');
  } else {
    fail(`Active job page misclassified as ${activeWorkdayPage.result}`);
  }

  const botWall = classifyLiveness({
    status: 403,
    finalUrl: 'https://jobs.example.test/job-detail/?gh_jid=1',
    bodyText: 'Access Denied\nYou don\'t have permission to access this page on this server.',
    applyControls: [],
  });
  if (botWall.result === 'uncertain') {
    pass('A bot-protection block page is uncertain, never expired');
  } else {
    fail(`Bot-protection block page misclassified as ${botWall.result}`);
  }
} catch (e) {
  fail(`Liveness classification tests crashed: ${e.message}`);
}

// ── 5. DATA CONTRACT ────────────────────────────────────────────

console.log('\n5. Data contract validation');

// Check system files exist
const systemFiles = [
  'CLAUDE.md', 'VERSION', 'DATA_CONTRACT.md',
  'modes/_shared.md', 'modes/_profile.template.md',
  'modes/oferta.md', 'modes/pdf.md', 'modes/scan.md',
  'templates/states.yml', 'templates/cv-template.html',
  '.claude/skills/trajecktory/SKILL.md',
];

for (const f of systemFiles) {
  if (fileExists(f)) {
    pass(`System file exists: ${f}`);
  } else {
    fail(`Missing system file: ${f}`);
  }
}

// Check user files are NOT tracked (gitignored)
const userFiles = [
  'config/profile.yml', 'modes/_profile.md', 'portals.yml',
];
for (const f of userFiles) {
  const tracked = run('git', ['ls-files', f]);
  if (tracked === '') {
    pass(`User file gitignored: ${f}`);
  } else if (tracked === null) {
    pass(`User file gitignored: ${f}`);
  } else {
    fail(`User file IS tracked (should be gitignored): ${f}`);
  }
}

// ── 6. PERSONAL DATA LEAK CHECK ─────────────────────────────────

console.log('\n6. Personal data leak check');

// Upstream-author patterns stay hardcoded (original OSS author; verifies the
// santifer→owner migration stayed scrubbed). The CURRENT owner's patterns are
// derived from config/profile.yml at runtime, NOT hardcoded, so this file ships
// with no owner name/email/phone literal and the check works for any deployment.
// profile.yml is gitignored (present locally, never shipped); on a fresh clone
// it is absent and only the upstream patterns apply.
//
// Only patterns that are safe to PUBLISH belong here: this file is tracked, so
// every literal below ships to end users. The upstream author's name and site
// are required MIT attribution and are already public. His personal phone and
// personal email address are NOT, so they are deliberately absent — a
// leak-checker must not be the leak. Coverage is unchanged: the 'santifer.io'
// domain pattern still substring-matches any address at that domain.
const leakPatterns = [
  'Santiago', 'santifer.io', 'Santifer iRepair', 'Zinkee', 'ALMAS',
  '/Users/santifer/',
];
try {
  const prof = readFileSync(join(ROOT, 'config', 'profile.yml'), 'utf8');
  for (const key of ['full_name', 'email', 'phone']) {
    const m = prof.match(new RegExp(`^\\s*${key}:\\s*["']?([^"'\\n#]+)`, 'm'));
    if (!m || !m[1].trim()) continue;
    const val = m[1].trim();
    leakPatterns.push(val);
    if (key === 'full_name') { const s = val.split(/\s+/).pop(); if (s && s.length > 2) leakPatterns.push(s); }
    if (key === 'email') leakPatterns.push(val.split('@')[0]);
  }
} catch { /* no config/profile.yml on a fresh clone — upstream patterns only */ }

const scanExtensions = ['md', 'yml', 'html', 'mjs', 'js', 'jsx', 'sh', 'json'];
const allowedFiles = [
  // English README (legitimately credits the upstream author, santifer)
  'README.md',
  // Standard project files
  'LICENSE', 'CITATION.cff', 'CONTRIBUTING.md',
  'package.json', '.github/FUNDING.yml', 'CLAUDE.md', 'test-all.mjs',
  // Community + attribution files that legitimately reference the maintainer's
  // contact email or the upstream author (santifer) for credit.
  'CODE_OF_CONDUCT.md', 'SECURITY.md', 'SUPPORT.md', '.github/SECURITY.md',
  'NOTICE.md', 'AGENTS.md',
];

// Build pathspec for git grep — only scan tracked files matching these
// extensions. This is what `grep -rn` was trying to do, but git-aware:
// untracked files (debate artifacts, AI tool scratch, local plans/) and
// gitignored files can't trigger false positives because they were never
// going to reach a commit anyway.
const grepPathspec = scanExtensions.map(e => `'*.${e}'`).join(' ');

let leakFound = false;
for (const pattern of leakPatterns) {
  // No `2>/dev/null` here. This suite runs on Windows, where cmd has no /dev/null:
  // the redirect made every invocation fail with "The system cannot find the path
  // specified", run() swallowed the error, result came back empty, and the loop
  // reported a green "no leaks" having never actually grepped. run() already
  // try/catches, and git grep exits 1 on no-match, which is the same empty result.
  const result = run(`git grep -n "${pattern}" -- ${grepPathspec}`);
  if (result) {
    for (const line of result.split('\n')) {
      const file = line.split(':')[0];
      if (allowedFiles.some(a => file.includes(a))) continue;
      warn(`Possible upstream-author residue in ${file}: "${pattern}"`);
      leakFound = true;
    }
  }
}
if (!leakFound) {
  pass('No upstream-author residue outside allowed files');
}

// The real gate. The loop above is a migration-hygiene check over an extension
// allowlist, and it calls warn(), which does not affect the exit code — so it
// could never block anything. v1.14.0 shipped a real CV, a real recruiter's work
// email, a real walk-away figure, and real evaluation reports past a green run of
// this file. The .zip was not merely unflagged, it was unreadable: no extension in
// scanExtensions covers an archive, and its contents are compressed anyway.
//
// verify-no-pii.mjs is the enforcing check. It reads every tracked file regardless
// of extension, derives its terms at runtime from the gitignored sources, and
// exits nonzero on a hit. Same engine the installer runs against the built payload
// (build-bundle.ps1 §7), because `git archive HEAD` makes tracked == shipped.
try {
  execFileSync(process.execPath, ['verify-no-pii.mjs'], { cwd: ROOT, encoding: 'utf-8', stdio: 'pipe' });
  pass('No personal data in tracked files (verify-no-pii.mjs)');
} catch (e) {
  const out = `${e.stdout || ''}${e.stderr || ''}`.trim();
  fail('Personal data in tracked files — these ship to every user:');
  for (const line of out.split('\n').filter(l => /^\s+\[/.test(l) || /^\s{6}/.test(l))) {
    console.log(`      ${line.trim()}`);
  }
}

// The check above reads FILES. A commit message is published just as surely and is
// not a file, so none of it applies. That gap is not theoretical: while this very
// gate was being written, three commit messages here named the interview
// counterparties and one spelled out a real compensation band and walk-away in prose.
// Every one passed a green run of this suite.
//
// Scope is the unpushed commits, the only window where a message can still be
// amended. A fresh clone has nothing unpushed, so this is a silent no-op there.
try {
  execFileSync(process.execPath, ['verify-no-pii.mjs', '--messages'], { cwd: ROOT, encoding: 'utf-8', stdio: 'pipe' });
  pass('No personal data in unpushed commit messages');
} catch (e) {
  const out = `${e.stdout || ''}${e.stderr || ''}`.trim();
  fail('Personal data in a commit message — amend before pushing:');
  for (const line of out.split('\n').filter(l => /^\s+\[/.test(l) || /^\s{6}/.test(l))) {
    console.log(`      ${line.trim()}`);
  }
}

// ── 7. ABSOLUTE PATH CHECK ──────────────────────────────────────

console.log('\n7. Absolute path check');

// Same git grep approach: only scans tracked files. Untracked AI tool
// outputs, local debate artifacts, etc. can't false-positive here.
//
// This check was silently DEAD on Windows, which is where the code is written.
// Two independent reasons, either of which alone was enough:
//
//   1. MSYS path conversion. Git Bash rewrites an argument that looks like a
//      Unix path, so the pattern reaching git grep was not "/Users/" but
//      "C:/Program Files/Git/Users/", which matches nothing. Ever.
//   2. The shell pipeline. `run()` shells out through cmd.exe, where `grep`
//      does not exist, so the whole command errored, returned null, and an
//      empty result reads as "no absolute paths found".
//
// Both failure modes are invisible: the check printed a green tick on every
// local run for as long as it has existed, and only CI ever enforced it. It was
// caught when a CI run failed on a file that a local run had just passed.
//
// Fixed by doing the work in Node instead of in a shell: no pattern to mangle,
// no pipeline to break, and identical behaviour on every platform.
const ABS_PATH_EXEMPT = /^(README\.md|LICENSE|CLAUDE\.md|test-all\.mjs)$/;
const absPathFiles = (run('git ls-files') || '')
  .split('\n')
  .map(f => f.trim())
  .filter(f => /\.(mjs|sh|md|go|yml)$/.test(f) && !ABS_PATH_EXEMPT.test(f.split('/').pop()));

const absPathHits = [];
for (const f of absPathFiles) {
  let text;
  try { text = readFileSync(join(ROOT, f), 'utf-8'); } catch { continue; }
  text.split('\n').forEach((line, i) => {
    if (line.includes('/Users/')) absPathHits.push(`${f}:${i + 1}: ${line.trim()}`);
  });
}

if (absPathHits.length === 0) {
  pass('No absolute paths in code files');
} else {
  for (const line of absPathHits) {
    fail(`Absolute path: ${line.slice(0, 100)}`);
  }
}

// ── 7b. DASHBOARD ESCAPE-HATCH IMPORTS ──────────────────────────
//
// dashboard-web/server/index.mjs statically imports its routers, so a missing
// module is fatal at RESOLUTION time: the whole dashboard dies, not just one tab.
// SYSTEM_PATHS ships 'dashboard-web/' as a directory but enumerates root-level
// .mjs files INDIVIDUALLY, so any server file importing '../../../foo.mjs' will
// be delivered WITHOUT its target unless foo.mjs is listed. A local test can never
// catch this (the file exists in a dev checkout), so assert the manifest instead.

console.log('\n7b. Dashboard imports that escape dashboard-web/ are shipped');

const sysPathsSrc = readFileSync(join(ROOT, 'update-system.mjs'), 'utf8');
const sysPathsBlock = sysPathsSrc.match(/SYSTEM_PATHS\s*=\s*\[([\s\S]*?)\n\]/);
// Strip // comments BEFORE extracting the quoted entries. The entries are matched
// pairwise on ', so a lone apostrophe anywhere in a comment ("isn't", "doesn't")
// shifts every subsequent quote onto the wrong partner and silently drops real
// entries from the parse — which then fails this check against paths that ARE
// shipped. The manifest is the code; comments are not part of it.
const shipped = sysPathsBlock
  ? [...sysPathsBlock[1].replace(/\/\/[^\n]*/g, '').matchAll(/'([^']+)'/g)].map((m) => m[1])
  : [];
if (!shipped.length) fail('Could not parse SYSTEM_PATHS from update-system.mjs — this check is inert until fixed');

const escapes = [];
const scanImports = (dir) => {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) { scanImports(full); continue; }
    if (!e.name.endsWith('.mjs')) continue;
    const src = readFileSync(full, 'utf-8');
    for (const m of src.matchAll(/^\s*import\s[^'"]*from\s+['"](\.\.[^'"]+)['"]/gm)) {
      // join() normalises the '..' segments for us
      const rel = relative(ROOT, join(dir, m[1])).replace(/\\/g, '/');
      if (rel.startsWith('dashboard-web/')) continue; // stays inside the shipped dir
      escapes.push({ from: relative(ROOT, full).replace(/\\/g, '/'), target: rel });
    }
  }
};
scanImports(join(ROOT, 'dashboard-web', 'server'));

if (!escapes.length) {
  pass('No dashboard server imports escape dashboard-web/');
} else {
  for (const { from, target } of escapes) {
    const covered = shipped.some((p) => p === target || (p.endsWith('/') && target.startsWith(p)));
    if (covered) pass(`${from} -> ${target} (in SYSTEM_PATHS)`);
    else fail(`${from} imports ${target}, which is NOT in SYSTEM_PATHS. An update would ship the importer without the target and kill the entire dashboard at module-resolution time.`);
  }
}

// ── 8. MODE FILE INTEGRITY ──────────────────────────────────────

console.log('\n8. Mode file integrity');

const expectedModes = [
  '_shared.md', '_profile.template.md', 'oferta.md', 'pdf.md', 'scan.md',
  'batch.md', 'apply.md', 'auto-pipeline.md', 'contacto.md', 'deep.md',
  'ofertas.md', 'pipeline.md', 'project.md', 'tracker.md', 'training.md',
];

for (const mode of expectedModes) {
  if (fileExists(`modes/${mode}`)) {
    pass(`Mode exists: ${mode}`);
  } else {
    fail(`Missing mode: ${mode}`);
  }
}

// Check _shared.md references _profile.md
const shared = readFile('modes/_shared.md');
if (shared.includes('_profile.md')) {
  pass('_shared.md references _profile.md');
} else {
  fail('_shared.md does NOT reference _profile.md');
}

// ── 9. CLAUDE.md INTEGRITY ──────────────────────────────────────

console.log('\n9. CLAUDE.md integrity');

const claude = readFile('CLAUDE.md');
const requiredSections = [
  'Data Contract', 'Update Check', 'Ethical Use',
  'Offer Verification', 'Canonical States', 'TSV Format',
  'First Run', 'Onboarding',
];

for (const section of requiredSections) {
  if (claude.includes(section)) {
    pass(`CLAUDE.md has section: ${section}`);
  } else {
    fail(`CLAUDE.md missing section: ${section}`);
  }
}

// ── 10. VERSION FILE ─────────────────────────────────────────────

console.log('\n10. Version file');

if (fileExists('VERSION')) {
  const version = readFile('VERSION').trim();
  if (/^\d+\.\d+\.\d+$/.test(version)) {
    pass(`VERSION is valid semver: ${version}`);
  } else {
    fail(`VERSION is not valid semver: "${version}"`);
  }
} else {
  fail('VERSION file missing');
}

// ── 11. FIXTURE SUITES (tests/) ─────────────────────────────────

console.log('\n11. Fixture suites');

for (const suite of [
  'tests/parser-fixtures.test.mjs',
  'tests/merge-tracker.test.mjs',
  'tests/workflow-post-eval.test.mjs',
  'tests/rebuild-tracker-tsv.test.mjs',
  'tests/probe-board-migrations.test.mjs',
  'tests/agent-summary.test.mjs',
  'tests/discover-env.test.mjs',
  'tests/discover-queries.test.mjs',
  'tests/discover-liveness.test.mjs',
  'tests/health-check.test.mjs',
  'tests/verify-reports-comp.test.mjs',
  'tests/verify-actionable.test.mjs',
  'tests/liveness-truth.test.mjs',
  'tests/no-live-dir-writes.test.mjs',
  'tests/discard.test.mjs',
  'tests/scan-core.test.mjs',
  'tests/sourcer-watch.test.mjs',
  'tests/title-filter-consumers.test.mjs',
  'tests/scan-parsers.test.mjs',
  'tests/scan-coverage.test.mjs',
  'tests/workday-pacer.test.mjs',
  'tests/host-pacer.test.mjs',
  'tests/scanner-family-pacer.test.mjs',
  'tests/coverage-cleanup-report.test.mjs',
  'tests/resolve-jds.test.mjs',
  'tests/gate-history.test.mjs',
  'tests/ats-gone.test.mjs',
  'tests/needs-manual.test.mjs',
  'tests/spark-prefilter.test.mjs',
  'tests/spark-readout.test.mjs',
  'tests/event-store.test.mjs',
  'tests/event-store-perf.test.mjs',
  'tests/legacy-files.test.mjs',
  'tests/legacy-files-nested-append.test.mjs',
  'tests/legacy-files-nested-set.test.mjs',
  'tests/reply-state.test.mjs',
  'tests/reply-state-routes.test.mjs',
  'tests/reply-state-cutover.test.mjs',
  'tests/cutover-reply-state-script.test.mjs',
  'tests/reply-state-before-cutover.test.mjs',
  'tests/notes-event-store.test.mjs',
  'tests/log-writes.test.mjs',
  'tests/hand-edit-guard.test.mjs',
  'tests/log-writes-contacts.test.mjs',
  'tests/log-writes-touches.test.mjs',
  'tests/log-writes-scripts.test.mjs',
  'tests/log-writes-maintenance.test.mjs',
  'tests/agent-edit.test.mjs',
  'tests/atomic-write.test.mjs',
  'tests/cli-args.test.mjs',
  'tests/process-scan-candidates.test.mjs',
  'tests/event-store-switch.test.mjs',
  'tests/event-store-flip.test.mjs',
  'tests/identity-store.test.mjs',
  'tests/tracker-import.test.mjs',
  'tests/apply-import.test.mjs',
  'tests/status-import.test.mjs',
  'tests/people-import.test.mjs',
  'tests/followups-import.test.mjs',
  'tests/correspondence-import.test.mjs',
  'tests/linkedin-import.test.mjs',
  'tests/twc-import.test.mjs',
  'tests/reconcile-triage.test.mjs',
  'tests/identity.test.mjs',
  'tests/identity-single-source.test.mjs',
  'tests/score.test.mjs',
  'tests/compute-scores.test.mjs',
  'tests/build-depth.test.mjs',
  'tests/verify-score-drift.test.mjs',
  'tests/verify-scorer-version.test.mjs',
  'tests/verify-ceiling-basis.test.mjs',
  'tests/prompt-ceiling-basis.test.mjs',
  'tests/score-golden.test.mjs',
  'tests/compute-scores-stamp.test.mjs',
  'tests/scorer-version-read.test.mjs',
  'tests/metrics-scorer-version.test.mjs',
  'tests/resync-tracker-scores.test.mjs',
  'tests/verify-report-numbering.test.mjs',
  'tests/update-signing.test.mjs',
  'tests/update-commit-identity.test.mjs',
  'tests/funnel-entry.test.mjs',
  'tests/activity.test.mjs',
  'tests/response-progress.test.mjs',
  'tests/no-real-postings.test.mjs',
  'tests/reviewed-binaries.test.mjs',
  'tests/outcome.test.mjs',
  'tests/tracker.test.mjs',
  'tests/tracker-writers.test.mjs',
  'tests/pipeline.test.mjs',
  'tests/pipeline-firstseen.test.mjs',
  'tests/scan-coverage-summary.test.mjs',
  'tests/scan-history.test.mjs',
  'tests/prune-history.test.mjs',
  'tests/discovery-history-cache.test.mjs',
  'tests/workflow-persistence.test.mjs',
  'tests/triage-results.test.mjs',
  'tests/portal-additions.test.mjs',
  'tests/agent-scan-queries.test.mjs',
  'tests/backfill-tracker-urls.test.mjs',
  'tests/audit-orphan-reports.test.mjs',
  'tests/agent-prompts.test.mjs',
  'tests/eval-retry.test.mjs',
  'tests/agent-admission.test.mjs',
  'tests/stop-kill.test.mjs',
  'tests/scan-stall.test.mjs',
  'tests/agent-cost-rollup.test.mjs',
  'tests/agent-run-diagnosis.test.mjs',
  'tests/agent-stream-facts.test.mjs',
  'tests/portals.test.mjs',
  'tests/liveness-workday.test.mjs',
  'tests/sidecars.test.mjs',
  'tests/metrics.test.mjs',
  'tests/rate-confidence.test.mjs',
  'tests/themes.test.mjs',
  'tests/release-notes.test.mjs',
  'tests/workspace-trust.test.mjs',
  'tests/onboarding-copy.test.mjs',
  'tests/preflight-failure.test.mjs',
  'tests/verify-no-pii.test.mjs',
  'tests/verify-no-pii-boundary.test.mjs',
  'tests/verify-no-pii-comp.test.mjs',
  'tests/pii-blindspots.test.mjs',
  'tests/interview-sessions.test.mjs',
  'tests/activation.test.mjs',
  'tests/email-verify.test.mjs',
  'tests/bounce-parse.test.mjs',
  'tests/bounce-cursor.test.mjs',
  'tests/verify-contacts.test.mjs',
  'tests/hunter-budget.test.mjs',
  'tests/hunter-domain.test.mjs',
  'tests/hunter-discovery-route.test.mjs',
  'tests/contact-discovery.test.mjs',
  'tests/discover-job.test.mjs',
  'tests/stakeholder-additions.test.mjs',
  'tests/bulk-add-gate.test.mjs',
  'tests/scan-summary.test.mjs',
  'tests/tt-reconcile.test.mjs',
  'tests/contact-search-attempts.test.mjs',
  'tests/discover-attempts.test.mjs',
  'tests/people-search.test.mjs',
  'tests/people-search-rate-limit.test.mjs',
  'tests/email-lookup-rate-limit.test.mjs',
  'tests/brave-rate-limit.test.mjs',
  'tests/people-label.test.mjs',
  'tests/contact-discovery-search.test.mjs',
  'tests/reset-contact-search-attempts.test.mjs',
  'tests/discover-error-copy.test.mjs',
  'tests/tt-linkedin.test.mjs',
  'tests/connect-queue.test.mjs',
  'tests/followup-queue.test.mjs',
  'tests/influence-tier.test.mjs',
  'tests/connect-note-shape.test.mjs',
  'tests/tier-derivation.test.mjs',
  'tests/provenance-stale.test.mjs',
  'tests/title-to-tier.test.mjs',
  'tests/stakeholder-sequences.test.mjs',
  'tests/sequences.test.mjs',
  'tests/cadence-start.test.mjs',
  'tests/cadence-offsets.test.mjs',
  'tests/sequences-advance-route.test.mjs',
  'tests/local-dates.test.mjs',
  'tests/no-utc-today.test.mjs',
  'tests/sequence-panel-refresh.test.mjs',
  'tests/influence-predicate.test.mjs',
  'tests/unthreaded-apps.test.mjs',
  'tests/contact-revive.test.mjs',
  'tests/revive-archived-contacts.test.mjs',
  'tests/influence-ranking.test.mjs',
  'tests/stakeholder-gap.test.mjs',
  'tests/influence-ui-copy.test.mjs',
  'tests/decision-maker-view.test.mjs',
  'tests/reconcile-discovery-sources.test.mjs',
  'tests/followup-queue-books.test.mjs',
  'tests/followups-cap.test.mjs',
  'tests/inbound-classify.test.mjs',
  'tests/auto-reply-caps.test.mjs',
  'tests/followups-snooze.test.mjs',
  'tests/followups-stale-mute.test.mjs',
  'tests/followup-card.test.mjs',
  'tests/followup-queue-held.test.mjs',
  'tests/outreach-policy.test.mjs',
  'tests/check-outreach.test.mjs',
  'tests/sent-invites-reconcile.test.mjs',
  'tests/invite-status-reconcile.test.mjs',
  'tests/email-queue.test.mjs',
  'tests/both-queue.test.mjs',
  'tests/ta-crosslog.test.mjs',
  'tests/person-picker-ui.test.mjs',
  'tests/contact-channel-bucket.test.mjs',
  'tests/due-sequence-contacts.test.mjs',
  'tests/stale-ta.test.mjs',
  'tests/linkedin-acceptance.test.mjs',
  'tests/target-talent-sequence-advance.test.mjs',
  'tests/draft-endpoints.test.mjs',
  'tests/draft-improve.test.mjs',
  'tests/draft-guardrail.test.mjs',
  'tests/draft-recipient.test.mjs',
  'tests/api-key-error.test.mjs',
  'tests/model-versions.test.mjs',
  'tests/claude-cli-args.test.mjs',
  'tests/correspondence-context.test.mjs',
  'tests/correspondence-format.test.mjs',
  'tests/debrief.test.mjs',
  'tests/google.test.mjs',
  'tests/gmail-rate-limit.test.mjs',
  'tests/audit-unlogged-mail.test.mjs',
  'tests/reply-save-route.test.mjs',
  'tests/reply-automated-choice.test.mjs',
  'tests/gmail-history.test.mjs',
  'tests/gmail-url-safety.test.mjs',
  'tests/reply-draft.test.mjs',
  'tests/google-connect.test.mjs',
  'tests/google-sync.test.mjs',
  'tests/reply-body.test.mjs',
  'tests/google-draft.test.mjs',
  'tests/gating.test.mjs',
  'tests/board-theme.test.mjs',
  'tests/interview-rules-panel.test.mjs',
  'tests/security.test.mjs',
  'tests/security-review.test.mjs',
  'tests/sandboxed-chromium.test.mjs',
  'tests/v1-loader.test.mjs',
  'tests/report-research.test.mjs',
  'tests/report-write-gate.test.mjs',
  'tests/weekly-review.test.mjs',
  'tests/source-mix.test.mjs',
  'tests/influencer-floor.test.mjs',
  'tests/engagement-log.test.mjs',
  'tests/weekly-run.test.mjs',
  'tests/docx-bullets.test.mjs',
  'tests/posts-composer.test.mjs',
  'tests/x-channel-standdown.test.mjs',
  'tests/referrals.test.mjs',
  'tests/data-generation-writes.test.mjs',
  'tests/data-generation-cache.test.mjs',
  'tests/read-scope-cache.test.mjs',
  'tests/full-speed.test.mjs',
  'tests/merge-drops.test.mjs',
  'tests/server-request-guard.test.mjs',
  'tests/claude-auth.test.mjs',
  'tests/referral-link-index.test.mjs',
  'tests/referral-conversion.test.mjs',
  'tests/contacts-characterization.test.mjs',
  'tests/contact-identity.test.mjs',
  'tests/contact-resolution.test.mjs',
  'tests/one-bucket.test.mjs',
  'tests/contact-merge-suggest.test.mjs',
  'tests/people-routes.test.mjs',
  'tests/contact-timeline.test.mjs',
  'tests/person-app-messages.test.mjs',
  'tests/person-messages.test.mjs',
  'tests/touch-history-consistency.test.mjs',
  'tests/person-context.test.mjs',
  'tests/data-dir-sandbox.test.mjs',
  'tests/linkedin-referrals.test.mjs',
  'tests/linkedin-company-aliases.test.mjs',
  'tests/rolling-floor.test.mjs',
  'tests/twc-events.test.mjs',
  'tests/twc.test.mjs',
  'tests/repair-twc-data.test.mjs',
  'tests/connects.test.mjs',
  'tests/text-hygiene.test.mjs',
  'tests/cadence.test.mjs',
  'tests/outreach-rubric.test.mjs',
  'tests/draft-contract.test.mjs',
  'tests/cover-letter-rubric.test.mjs',
  'tests/draft-grader.test.mjs',
  'tests/draft-badge-wiring.test.mjs',
  'tests/get-coalesce.test.mjs',
  'tests/prewarm.test.mjs',
  'tests/clean-name-linear.test.mjs',
  'tests/draft-grading-flag.test.mjs',
  'tests/project-file-sentinel.test.mjs',
  'tests/finish-draft.test.mjs',
  'tests/profile-narrative.test.mjs',
  'tests/obsidian-prep.test.mjs',
  'tests/obsidian-prep-similarity.test.mjs',
  'tests/auto-sourced-prep.test.mjs',
  'tests/auto-sourced-merge.test.mjs',
  'tests/auto-sourced-retag.test.mjs',
  'tests/batch-runner-sandbox.test.mjs',
  'tests/batch-runner-min-score.test.mjs',
  'tests/obsidian-nightly.test.mjs',
  'tests/env-file.test.mjs',
  'tests/obsidian-postfix.test.mjs',
  'tests/prune-gated.test.mjs',
  'tests/inbound-classify-gaps.test.mjs',
  'tests/inbound-reclassify-build.test.mjs',
  'tests/inbound-reclassify.test.mjs',
  'tests/inbound-receipt-sender.test.mjs',
  'tests/generate-prep-docx.test.mjs',
  'tests/system-paths.test.mjs',
  'tests/metrics-core.test.mjs',
  'tests/metrics-reconcile.test.mjs',
  'tests/metrics-collect.test.mjs',
  'tests/spark-prefilter-holdback.test.mjs',
  'tests/spark-compare.test.mjs',
  'tests/followups-auto-refresh.test.mjs',
  'tests/sequence-tone-wiring.test.mjs',
  'tests/sequence-tone-route.test.mjs',
  'tests/sequence-tone.test.mjs',
  'tests/local-dates-decisions.test.mjs',
  'tests/interview-stage.test.mjs',
  'tests/export-gate.test.mjs',
  'tests/employer-status.test.mjs',
  'tests/bulk-ledger.test.mjs',
  'tests/interview-records.test.mjs',
  'tests/interview-dates.test.mjs',
  'tests/void-events.test.mjs',
  'tests/override-evidence.test.mjs',
  'tests/held-evidence.test.mjs',
  'tests/provenance.test.mjs',
  'tests/reply-match.test.mjs',
  'tests/event-store-utf8.test.mjs',
  'tests/event-store-lock.test.mjs',
  'tests/event-store-late-write.test.mjs',
  'tests/event-store-writers.test.mjs',
  'tests/event-store-preview.test.mjs',
  'tests/bulk-no-response-guard.test.mjs',
  'tests/definitions.test.mjs',
  'tests/passed-alias.test.mjs',
  'tests/retired-labels.test.mjs',
  'tests/yaml-wrapper.test.mjs',
  'tests/passed.test.mjs',
  'tests/passed-writers.test.mjs',
  'tests/passed-reason-shared.test.mjs',
  'tests/passed-ui-lists.test.mjs',
  'tests/coach-outcome-passed.test.mjs',
  'tests/refresh-apps-after-reply.test.mjs',
  'tests/review-resolutions.test.mjs',
  'tests/weekly-review-exclude-route.test.mjs',
  'tests/passed-merge.test.mjs',
  'tests/reply-guards.test.mjs',
  'tests/reply-guard-held-action.test.mjs',
  'tests/reply-prompts-route.test.mjs',
  'tests/event-undo.test.mjs',
  'tests/inbound-events.test.mjs',
  'tests/metrics-collect-inbound.test.mjs',
  'tests/email-received-route.test.mjs',
  'tests/undo-route.test.mjs',
  'tests/backfill-email-received-script.test.mjs',
  'tests/reclassify-email-received-script.test.mjs',
  'tests/interview-schedule.test.mjs',
  'tests/interview-schedule-route.test.mjs',
  'tests/interview-outcome-route.test.mjs',
  'tests/debrief-marks-held.test.mjs',
  'tests/weekly-review-builders.test.mjs',
  'tests/weekly-review-route.test.mjs',
  'tests/status-guards.test.mjs',
  'tests/status-check-route.test.mjs',
  'tests/status-guard-patch.test.mjs',
  'tests/interview-store.test.mjs',
  'tests/twc-interview-evidence.test.mjs',
  'tests/twc-exclude-interview.test.mjs',
  'tests/event-actions-route.test.mjs',
  'tests/void-projection.test.mjs',
  'tests/status-guard-dialog.test.mjs',
  'tests/ghosted-removed.test.mjs',
  'tests/data-review.test.mjs',
  'tests/report-data-review.test.mjs',
  'tests/event-store-route.test.mjs',
  // Scoring guards added 2026-09-21/22. This list is explicit, NOT auto-discovered:
  // a suite that is not named here never runs, and its absence looks exactly like
  // a passing run. All four below sat unregistered until that was noticed.
  'tests/comp-ceiling.test.mjs',
  'tests/level-nonmanagement.test.mjs',
  'tests/gate-local-snapshot.test.mjs',
  'tests/ceiling-basis.test.mjs',
  'tests/location-ceiling.test.mjs',
  'tests/level-ceiling.test.mjs',
  'tests/north-star.test.mjs',
  'tests/buffer-sync-status.test.mjs',
  // Registered 2026-10-09 after the guard below found them missing: a suite not named
  // here never runs, and its absence looks exactly like a passing run.
  'tests/contact-twin.test.mjs',
  'tests/resync-scope.test.mjs',
  'tests/prior-roles.test.mjs',
  'tests/jd-fingerprint.test.mjs',
  'tests/jd-similarity.test.mjs',
  'tests/dedup-local-snapshot.test.mjs',
  'tests/tag-duplicate-reposts.test.mjs',
  'tests/self-dup-check.test.mjs',
  'tests/gate-similar-repost.test.mjs',
  'tests/workday-url.test.mjs',
  'tests/workday-repair.test.mjs',
  'tests/test-registration.test.mjs',
]) {
  if (!fileExists(suite)) {
    warn(`${suite} missing — skipped`);
    continue;
  }
  try {
    execFileSync(process.execPath, [join(ROOT, suite)], { cwd: ROOT, encoding: 'utf-8', timeout: 60000 });
    pass(`${suite} passed`);
  } catch (e) {
    fail(`${suite} FAILED — run "node ${suite}" for details`);
    const out = `${e.stdout || ''}${e.stderr || ''}`.trim();
    if (out) console.log(out.split('\n').map(line => `    ${line}`).join('\n'));
  }
}

// ── SUMMARY ─────────────────────────────────────────────────────

console.log('\n' + '='.repeat(50));
console.log(`📊 Results: ${passed} passed, ${failed} failed, ${warnings} warnings`);

if (failed > 0) {
  console.log('🔴 TESTS FAILED — do NOT push/merge until fixed\n');
  process.exit(1);
} else if (warnings > 0) {
  console.log('🟡 Tests passed with warnings — review before pushing\n');
  process.exit(0);
} else {
  console.log('🟢 All tests passed — safe to push/merge\n');
  process.exit(0);
}
