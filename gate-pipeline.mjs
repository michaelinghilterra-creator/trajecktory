#!/usr/bin/env node
// gate-pipeline.mjs — Liveness gate that runs BEFORE batch evaluation.
//
// Reads data/pipeline.md, finds every pending "- [ ]" URL, runs the
// same Playwright liveness check used elsewhere, and rewrites the file:
//   - LIVE URLs   → stay as "- [ ]" (ready for batch)
//   - DEAD URLs   → flipped to "- [!]" with a closure note
//
// The batch flow only processes "- [ ]" items, so dead URLs are
// silently skipped — saving the LLM tokens and the user's time.
//
// Usage:
//   node gate-pipeline.mjs           # check & rewrite (default)
//   node gate-pipeline.mjs --dry-run # show what would change, no writes
//   node gate-pipeline.mjs --concurrency 5  # parallel checks (default 4)
//
// Exit code: 0 always (a low live rate is not a script error).

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { launchSandboxedChromium } from './lib/sandboxed-chromium.mjs';
import yaml from './lib/yaml.mjs';
import { classifyLiveness, parseWorkdayUrl, checkWorkdayLiveness, workdaySiteFromCareersUrl, livenessDiscardEnabled } from './liveness-core.mjs';
import { isSafeLivenessUrl } from './lib/safe-url.mjs';
import { buildDecidedIndex, findDecided, buildActiveRoleIndex, findActiveRepost, sourceUrlFromSnapshot, normalizeCompany } from './lib/identity.mjs';
import { appendGateHistory } from './lib/gate-history.mjs';
import { appendMergeDrops } from './lib/merge-drops.mjs';
import { localToday } from './lib/local-date.mjs';
import { buildFingerprintIndex, findDuplicateJd, snapshotFingerprint } from './lib/jd-fingerprint.mjs';
import { buildSimilarityIndex, similarRepostFor } from './lib/jd-similarity.mjs';
import { enforceArgs } from './lib/cli-args.mjs';

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invokedDirectly) {
  const exitCode = enforceArgs(process.argv.slice(2), {
    flags: ['--dry-run', '--suppress-only', '--allow-reeval'],
    valueFlags: ['--concurrency'],
    usage: 'Usage: node gate-pipeline.mjs [--dry-run] [--suppress-only] [--allow-reeval] [--concurrency COUNT]',
  });
  if (exitCode !== null) process.exit(exitCode);
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const PIPELINE = join(__dirname, 'data/pipeline.md');
const PORTALS = join(__dirname, 'portals.yml');
const APPS = join(__dirname, 'data/applications.md');
const MERGE_DROPS = join(__dirname, 'data/merge-drops.tsv');
const GATE_HISTORY = join(__dirname, 'data/gate-history.tsv');

const todayISO = () => localToday();

// Append repost-suppression rows to the audit log (header written once). A
// suppression the user cannot inspect is the exact failure this guard fixes, so
// every drop is recorded.
function flushDropLog(rows) {
  appendMergeDrops(MERGE_DROPS, rows);
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const suppressOnly = args.includes('--suppress-only');
// Escape hatch: a genuine repost the user wants re-scored despite an existing
// tracker row for the same posting.
const allowReeval = args.includes('--allow-reeval');
const concIdx = args.indexOf('--concurrency');
const concurrency = concIdx >= 0 ? parseInt(args[concIdx + 1], 10) || 4 : 4;

// ── Parse pipeline.md ─────────────────────────────────────────────────────────
// Fresh install (or an empty pipeline) has no file yet — exit gracefully so the
// dashboard shows "nothing to gate" instead of an ENOENT crash.
if (!existsSync(PIPELINE)) {
  console.log('No pending [ ] items in pipeline.md (file not found).');
  process.exit(0);
}
const text = readFileSync(PIPELINE, 'utf8').replace(/\r/g, '');
const lines = text.split('\n');

// Each pending line looks like:
//   - [ ] https://...                                  (bare URL)
//   - [ ] https://... | Company | Role                 (with metadata)
//   - [ ] local:jds/foo.md | Company | Role            (snapshot; URL inside the file)
//
// resolve-jds.mjs REPOINTS a row from its URL to local:jds/<file>.md so the eval
// agents can read SPA postings that a plain fetch renders blank. That rewrite made
// this gate structurally blind: the pattern accepted only http(s), so a fully
// resolved queue matched ZERO rows and the gate printed "nothing to gate" and exited
// 0. Two documented workflow steps cancelled each other out, and the one that lost
// is the step AGENTS.md calls the most important in the batch.
//
// It failed SILENTLY, reporting success, which is why it survived: a gate that finds
// nothing looks exactly like a queue with nothing wrong. Found 2026-09-22 with 107
// rows pending, every one of them resolved, and the gate reporting all clear.
//
// The URL is not lost, only moved: resolve-jds.mjs writes a "**Source URL:**" line
// into every snapshot. Recover it from there and gate that.
const PENDING_RX = /^(\s*-\s*\[ \]\s+)(https?:\/\/[^\s|]+|local:[^\s|]+)(\s.*)?$/;

const pending = [];
const unresolvable = [];
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(PENDING_RX);
  if (m) {
    // Pipeline lines carry "| Company | Role" metadata after the URL. Parse it
    // for the repost guard's company+role hint (empty when a bare URL).
    const meta = (m[3] || '').split('|').map(s => s.trim()).filter(Boolean);
    let url = m[2];
    const local = m[2].startsWith('local:') ? m[2] : null;
    if (url.startsWith('local:')) {
      const recovered = sourceUrlFromSnapshot(url, __dirname);
      if (!recovered) {
        // Fail OPEN: a snapshot with no recoverable URL stays pending and is
        // reported, never silently gated as dead. Discarding a live posting
        // costs a job; keeping a dead one costs a single evaluation.
        unresolvable.push({ idx: i, ref: url, company: meta[0] || '' });
        continue;
      }
      url = recovered;
    }
    pending.push({ idx: i, prefix: m[1], url, suffix: m[3] || '', company: meta[0] || '', role: meta[1] || '', local });
  }
}

if (unresolvable.length) {
  console.log(`\n${unresolvable.length} snapshot(s) carry no recoverable Source URL, left pending:`);
  for (const u of unresolvable.slice(0, 10)) console.log(`  ${u.ref}  ${u.company}`);
}

if (pending.length === 0) {
  console.log('No pending "- [ ]" items in pipeline.md. Nothing to gate.');
  process.exit(0);
}

// ── Already-decided check, BEFORE the browser launches ───────────────────────
// This is the deterministic choke point. Agent Scan writes into pipeline.md on
// a prose instruction, which is advisory: the same posting kept coming back
// after it had already been evaluated and decided, and each round cost a full
// Sonnet evaluation to reach a conclusion the tracker already held.
//
// Running it here, ahead of the browser launch, means a decided URL costs neither
// a page load nor a token. Ambiguous canonical URLs are never flipped (see the
// guard in lib/identity.mjs) — they fall through to the normal liveness path,
// because a wrong suppression hides a real job while a missed one only costs a
// check. --allow-reeval bypasses this for a genuine repost worth re-scoring.
let decidedCount = 0;
let repostCount = 0;
let dupJdCount = 0;
let similarCount = 0;
const dropLog = [];   // rows appended to data/merge-drops.tsv for audit
// Every disposition this run reaches — decided/repost suppressions AND (further
// below) the browser-checked live/dead/uncertain verdicts — is also mirrored
// into data/gate-history.tsv, a durable append-only log independent of
// pipeline.md. See lib/gate-history.mjs for why: pipeline.md was the ONLY place
// this information lived until 2026-08-06, and losing that file meant losing
// every liveness disposition ever computed, not just the queue itself.
const gateHistoryRows = [];
if (!allowReeval) {
  const index = buildDecidedIndex({ appsPath: APPS, rootDir: __dirname });
  const activeIndex = buildActiveRoleIndex({ appsPath: APPS, rootDir: __dirname });
  const companies = new Set(pending.filter(p => p.local && p.company).map(p => normalizeCompany(p.company)).filter(Boolean));
  const fpIndex = buildFingerprintIndex({ appsPath: APPS, rootDir: __dirname, companies });
  const simIndex = buildSimilarityIndex({ appsPath: APPS, rootDir: __dirname, companies });
  const seenInBatch = new Map();
  const stillPending = [];
  for (const p of pending) {
    const prior = findDecided(index, p.url);
    if (prior) {
      lines[p.idx] = `- [!] ${p.url}${p.suffix} — already evaluated as #${prior.num} (${prior.status})`;
      decidedCount++;
      gateHistoryRows.push({ url: p.url, company: p.company, role: p.role, result: 'decided', reason: `already evaluated as #${prior.num} (${prior.status})` });
      console.log(`  ⏭ decided   #${prior.num} (${prior.status}) — ${p.url.slice(0, 78)}`);
      continue;
    }
    // Repost guard: a NEW url for a role you are ALREADY engaged on (applied /
    // interviewing) is the same requisition resurfacing — suppress, never re-eval.
    const repost = findActiveRepost(activeIndex, p.url, { company: p.company, role: p.role });
    if (repost) {
      lines[p.idx] = `- [!] ${p.url}${p.suffix} — repost of #${repost.num} (${repost.status}); already engaged, skipped`;
      repostCount++;
      dropLog.push({ date: todayISO(), reason: 'repost', priorNum: repost.num, priorStatus: repost.status, company: p.company, role: p.role, url: p.url });
      gateHistoryRows.push({ url: p.url, company: p.company, role: p.role, result: 'repost', reason: `repost of #${repost.num} (${repost.status}); already engaged` });
      console.log(`  ⏭ repost    of #${repost.num} (${repost.status}) — ${p.company} / ${p.role}`);
      continue;
    }
    const normCompany = normalizeCompany(p.company);
    if (p.local && normCompany) {
      const fp = snapshotFingerprint(p.local, __dirname);
      if (fp) {
        const prior = findDuplicateJd(fpIndex, normCompany, fp.hash);
        if (prior) {
          lines[p.idx] = `- [!] ${p.url}${p.suffix} — duplicate JD of #${prior.num} (${prior.status}); identical text, skipped`;
          dupJdCount++;
          dropLog.push({ date: todayISO(), reason: 'duplicate-jd', priorNum: prior.num, priorStatus: prior.status, company: p.company, role: p.role, url: p.url });
          gateHistoryRows.push({ url: p.url, company: p.company, role: p.role, result: 'duplicate', reason: `duplicate JD of #${prior.num} (${prior.status}); identical text` });
          console.log(`  ⏭ duplicate  of #${prior.num} (${prior.status}) — ${p.company} / ${p.role}`);
          continue;
        }
        const key = `${normCompany}::${fp.hash}`;
        const first = seenInBatch.get(key);
        if (first) {
          lines[p.idx] = `- [!] ${p.url}${p.suffix} — duplicate JD of an earlier pending posting in this batch (${first.url})`;
          dupJdCount++;
          dropLog.push({ date: todayISO(), reason: 'duplicate-jd', priorNum: 'batch', priorStatus: 'pending', company: p.company, role: p.role, url: p.url });
          gateHistoryRows.push({ url: p.url, company: p.company, role: p.role, result: 'duplicate', reason: `duplicate JD of an earlier pending posting in this batch (${first.url})` });
          console.log(`  ⏭ duplicate  of earlier pending posting — ${p.company} / ${p.role}`);
          continue;
        }
        seenInBatch.set(key, p);
      }
    }
    if (p.local && p.company) {
      const hit = similarRepostFor(simIndex, p, __dirname);
      if (hit) {
        const pct = Math.round(hit.similarity * 100);
        lines[p.idx] = `- [!] ${p.url}${p.suffix} — similar repost of #${hit.num} (${hit.status}); JD ${pct}% alike, skipped`;
        similarCount++;
        dropLog.push({ date: todayISO(), reason: 'similar-repost', priorNum: hit.num, priorStatus: hit.status, company: p.company, role: p.role, url: p.url });
        gateHistoryRows.push({ url: p.url, company: p.company, role: p.role, result: 'duplicate', reason: `similar repost of #${hit.num} (${hit.status}); JD ${pct}% alike` });
        console.log(`  ↳ similar   to #${hit.num} (${hit.status}) — ${p.company} / ${p.role}`);
        continue;
      }
    }
    stillPending.push(p);
  }
  pending.length = 0;
  pending.push(...stillPending);

  if (repostCount) console.log(`\nReposts suppressed: ${repostCount} (already applied/interviewing — logged to data/merge-drops.tsv)`);

  if (dupJdCount) console.log(`Duplicate JDs suppressed: ${dupJdCount} (identical text; logged to data/merge-drops.tsv)`);

  if (similarCount) console.log(`Similar reposts suppressed: ${similarCount} (logged to data/merge-drops.tsv)`);

  if ((decidedCount || repostCount || dupJdCount || similarCount) && pending.length === 0) {
    if (!dryRun) { writeFileSync(PIPELINE, lines.join('\n'), 'utf8'); flushDropLog(dropLog); appendGateHistory(GATE_HISTORY, gateHistoryRows); }
    if (decidedCount) console.log(`Already evaluated: ${decidedCount} (skipped, not browser-checked)`);
    console.log('Nothing left to liveness-check.');
    process.exit(0);
  }
  if (!dryRun) flushDropLog(dropLog);
}

if (suppressOnly) {
  if (!dryRun && (decidedCount || repostCount || dupJdCount || similarCount)) {
    writeFileSync(PIPELINE, lines.join('\n'), 'utf8');
    appendGateHistory(GATE_HISTORY, gateHistoryRows);
  }
  if (decidedCount) console.log(`Already evaluated: ${decidedCount} (skipped, not browser-checked)`);
  const suppressed = decidedCount + repostCount + dupJdCount + similarCount;
  console.log(`Suppressed: ${suppressed} (${decidedCount} already evaluated, ${repostCount} active-role reposts, ${dupJdCount} duplicate JDs, ${similarCount} similar reposts; not browser-checked)`);
  console.log(`Left pending: ${pending.length}`);
  process.exit(0);
}

console.log(`Gating ${pending.length} pending URLs (concurrency ${concurrency})...`);
if (dryRun) console.log('[dry run — no writes]\n');

// ── Run Playwright liveness in parallel batches ───────────────────────────────
const browser = await launchSandboxedChromium();
const context = await browser.newContext({
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 career-ops/gate-pipeline',
});

// SPAs that ship a near-empty shell at domcontentloaded and hydrate
// the job description later. We give these extra time before reading
// the page so we don't false-positive as "insufficient content".
const SLOW_SPA_HOSTS = [
  /\.myworkdayjobs\.com$/i,    // Workday (Clio, etc.)
  /icims\.com$/i,              // iCIMS
  /\.oraclecloud\.com$/i,      // Oracle Cloud HCM
  /smartrecruiters\.com$/i,    // SmartRecruiters
  /successfactors\./i,         // SAP SuccessFactors
  /jobvite\.com$/i,            // Jobvite
];

function hydrationDelayFor(url) {
  try {
    const host = new URL(url).hostname;
    return SLOW_SPA_HOSTS.some(rx => rx.test(host)) ? 6000 : 2500;
  } catch { return 2500; }
}

// ── Workday career-site hints from portals.yml ────────────────────────────────
// Workday's CXS API needs the career-site name, which is NOT always present in a
// direct job URL (short-form URLs go straight to /job/…). portals.yml's Workday
// careers_urls carry the authoritative site, so we index tenant.shard → site(s)
// and hand them to checkWorkdayLiveness as hints. Best-effort: a missing or
// unparseable portals.yml just yields no hints (site === tenant still works on
// many tenants, and unresolved Workday URLs fall back to Playwright). Site
// extraction (incl. locale stripping) lives in liveness-core so it stays testable.
const WORKDAY_TENANT_RX = /([^./]+)\.(wd\d+)\.myworkdayjobs\.com/i;

function buildWorkdaySiteHints() {
  const map = new Map();   // "tenant.shard" (lowercase) → [site, …]
  if (!existsSync(PORTALS)) return map;
  let config;
  try {
    // js-yaml is EOL-tolerant, so CRLF portals.yml parses fine.
    config = yaml.load(readFileSync(PORTALS, 'utf8'));
  } catch { return map; }
  for (const company of config?.tracked_companies || []) {
    const careersUrl = company?.careers_url || '';
    const tenantMatch = careersUrl.match(WORKDAY_TENANT_RX);
    const site = workdaySiteFromCareersUrl(careersUrl);
    if (!tenantMatch || !site) continue;
    const [, tenant, shard] = tenantMatch;
    const key = `${tenant}.${shard}`.toLowerCase();
    const sites = map.get(key) || [];
    if (!sites.includes(site)) sites.push(site);
    map.set(key, sites);
  }
  return map;
}

const workdaySiteHints = buildWorkdaySiteHints();

function siteHintsFor(parsedWd) {
  if (!parsedWd) return [];
  return workdaySiteHints.get(`${parsedWd.tenant}.${parsedWd.shard}`.toLowerCase()) || [];
}

async function checkOne(item) {
  // SSRF guard (CWE-918): pipeline URLs are attacker-influenced (the scanner writes
  // them from board JSON, the user pastes them), and this function is about to
  // navigate to one. Refuse anything that is not a public http(s) host BEFORE any
  // fetch — loopback, private ranges, and the 169.254.169.254 metadata endpoint.
  // Marked expired with a reason so it is flipped to skipped, never probed.
  if (!isSafeLivenessUrl(item.url)) {
    return { ...item, result: 'expired', reason: 'blocked: non-public URL (SSRF guard)' };
  }
  // Workday job pages 404 / time out on a raw Playwright load even when live, so
  // resolve them via the CXS JSON API. Only a definitive verdict short-circuits;
  // an inconclusive API result (null) falls through to the Playwright path below.
  const wd = parseWorkdayUrl(item.url);
  if (wd) {
    const verdict = await checkWorkdayLiveness(item.url, { siteHints: siteHintsFor(wd) });
    if (verdict) return { ...item, ...verdict };
  }

  const page = await context.newPage();
  let blockedRequest = '';
  try {
    await page.route('**/*', async route => {
      const request = route.request();
      const requestUrl = request.url();
      if (!isSafeLivenessUrl(requestUrl) && !/^(?:data|blob|about):/i.test(requestUrl)) {
        // A blocked tracker or image says nothing about the posting; only the page itself does.
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) blockedRequest = requestUrl;
        await route.abort('blockedbyclient');
      } else {
        await route.continue();
      }
    });
    const response = await page.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    const status = response?.status() ?? 0;
    // Playwright routes each redirect hop as a separate request. Re-check the
    // response chain and final URL before page reads as a defense in depth.
    for (let request = response?.request(); request; request = request.redirectedFrom()) {
      if (!isSafeLivenessUrl(request.url())) return { ...item, result: 'expired', reason: 'blocked redirect URL (SSRF guard)' };
    }
    await page.waitForTimeout(hydrationDelayFor(item.url)); // SPA hydration window
    const finalUrl = page.url();
    if (!isSafeLivenessUrl(finalUrl)) return { ...item, result: 'expired', reason: 'blocked final URL (SSRF guard)' };
    const bodyText = await page.evaluate(() => document.body?.innerText ?? '');
    const applyControls = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('a, button, input[type="submit"], input[type="button"], [role="button"]'));
      // No aria-hidden exclusion: a sign-in modal marks the page aria-hidden.
      return els.filter(el => !el.closest('nav, header, footer'))
                .map(el => (el.innerText || el.value || '').trim())
                .filter(Boolean);
    });
    const verdict = classifyLiveness({ status, finalUrl, bodyText, applyControls });
    return { ...item, ...verdict };
  } catch (err) {
    if (blockedRequest) return { ...item, result: 'expired', reason: 'blocked request URL (SSRF guard)' };
    // Network errors / timeouts / browser-internal nav errors → treat as expired
    return { ...item, result: 'expired', reason: `nav error: ${(err.message || '').slice(0, 80)}` };
  } finally {
    await page.close();
  }
}

// Concurrency-limited parallel runner
async function runPool(items, n) {
  const out = [];
  let cursor = 0;
  const workers = Array.from({ length: n }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      const r = await checkOne(items[i]);
      out[i] = r;
      const tag = r.result === 'active' ? '✓ live    ' : r.result === 'expired' ? '✗ dead    ' : '? uncertain';
      console.log(`  ${tag} ${r.url.slice(0, 90)}${r.url.length > 90 ? '…' : ''}`);
    }
  });
  await Promise.all(workers);
  return out;
}

const results = await runPool(pending, concurrency);
await browser.close();

// ── Tally ────────────────────────────────────────────────────────────────────
const live      = results.filter(r => r.result === 'active');
const dead      = results.filter(r => r.result === 'expired');
const uncertain = results.filter(r => r.result === 'uncertain');

console.log('');
const suppressed = decidedCount + repostCount + dupJdCount + similarCount;
if (suppressed) console.log(`Suppressed: ${suppressed} (${decidedCount} already evaluated, ${repostCount} active-role reposts, ${dupJdCount} duplicate JDs, ${similarCount} similar reposts - not browser-checked)`);
console.log(`Live:      ${live.length}`);
console.log(`Dead:      ${dead.length}`);
console.log(`Uncertain: ${uncertain.length} (kept as live — manual review)`);
// One reconciling line so the numbers always add up to the pending total the
// user started with (live + dead + uncertain + suppressed), no "missing" rows.
console.log(`Total:     ${live.length + dead.length + uncertain.length + suppressed} pending  =  ${live.length} live · ${dead.length} dead · ${uncertain.length} uncertain · ${suppressed} suppressed`);
console.log('');

// ── Rewrite pipeline.md ──────────────────────────────────────────────────────
// Dead URLs get flipped to "- [!]" with a note. Uncertain URLs stay pending
// (the batch agent can read the JD even if the page lacks an apply button —
// it's the dead/expired ones we want to keep out of LLM scope).
const newLines = [...lines];
// Discarding is OFF unless TJK_LIVENESS_DISCARD=1: dead verdicts stay pending
// and are only logged to gate-history.tsv below, so they can be measured.
const discardOn = livenessDiscardEnabled();
if (!discardOn && dead.length) {
  console.log(`Liveness discard is OFF: ${dead.length} "dead" URLs kept pending (verdicts logged only).`);
}
for (const r of discardOn ? dead : []) {
  const reasonShort = (r.reason || 'closed').replace(/[\r\n]+/g, ' ').slice(0, 60);
  newLines[r.idx] = `- [!] ${r.url}${r.suffix} — gated: ${reasonShort}`;
}

// Log EVERY browser-checked verdict, not just the dead ones that mutate
// pipeline.md — a "live" or "uncertain" result is just as much a disposition
// worth having a durable record of.
for (const r of results) {
  gateHistoryRows.push({ url: r.url, company: r.company, role: r.role, result: r.result, reason: r.reason || '' });
}

if (dryRun) {
  console.log('Would rewrite pipeline.md with the above changes. No file written.');
  process.exit(0);
}

writeFileSync(PIPELINE, newLines.join('\n'));
appendGateHistory(GATE_HISTORY, gateHistoryRows);
const flipped = discardOn ? dead.length : 0;
console.log(`Rewrote ${PIPELINE} — ${flipped} entries flipped to "- [!]" (gated).`);
console.log(`Batch will now process only ${live.length + uncertain.length + (dead.length - flipped)} URLs.`);
console.log(`Logged ${gateHistoryRows.length} verdicts to data/gate-history.tsv (audit trail, survives a pipeline.md loss).`);
