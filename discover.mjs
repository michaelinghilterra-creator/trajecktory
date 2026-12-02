#!/usr/bin/env node
/**
 * discover.mjs — Expand zero-token scanner coverage automatically
 *
 * Three phases run each time:
 *
 *   Phase 1 (always): Read every Greenhouse/Ashby/Lever URL from pipeline.md
 *   and scan-history.tsv, register any new company slugs in portals.yml so
 *   future zero-token scans cover them automatically.
 *
 *   Phase 2 (if BRAVE_API_KEY in env): Brave Search API — proactive site:
 *   searches for new ATS job URLs; new URLs → pipeline.md, new slugs → portals.yml.
 *   Queries rotate through title-filter matrix combinations plus configured ATS
 *   searches, so successive runs cover different role and seniority slices.
 *
 *   Phase 3 (if MUSE_API_KEY in dashboard-web/.env): The Muse API — fetches
 *   Director/VP-level jobs from Business & Strategy / Data & Analytics /
 *   Sales & BD categories; new Muse job URLs → pipeline.md.
 *
 * Usage:
 *   node discover.mjs            # run all active phases
 *   node discover.mjs --dry-run  # preview without writing
 *   node discover.mjs --verbose  # show filtered/skipped detail
 */

import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs';
import yaml from './lib/yaml.mjs';
import { buildCompanyIndex, addCompanyToIndex, findKnownCompany, buildPortalsEntry, indexableCompanies, slugToName, insertPortalsEntries } from './lib/portals.mjs';
import { canonicalUrl } from './lib/identity.mjs';
import { sanitizeCell } from './lib/sanitize-cell.mjs';
import { buildTitleFilter } from './lib/scan-core.mjs';
import { localToday } from './lib/local-date.mjs';
import { fileURLToPath } from 'url';
import path from 'path';
import { loadEnvKey as loadEnvKeyFromPaths } from './lib/env-key.mjs';
import { buildPool, nextSlice } from './lib/discover-queries.mjs';
import { cursorAfterQueries, loadCursor, saveCursor } from './lib/discover-rotation.mjs';
import { checkDiscoveredJobs } from './lib/discover-liveness.mjs';
import { enforceArgs } from './lib/cli-args.mjs';
import { readHistoryRows, readHistoryUrls } from './lib/scan-history.mjs';

function isMain() {
  try { return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url); }
  catch { return false; }
}

if (isMain()) {
  const exitCode = enforceArgs(process.argv.slice(2), {
    flags: ['--dry-run', '--verbose'],
    usage: 'Usage: node discover.mjs [--dry-run] [--verbose]',
  });
  if (exitCode !== null) process.exit(exitCode);
}

const DRY_RUN   = process.argv.includes('--dry-run');
const VERBOSE   = process.argv.includes('--verbose');

const PORTALS_PATH  = 'portals.yml';
const SCRIPT_ROOT   = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR      = process.env.TJK_DATA_DIR ? path.resolve(process.env.TJK_DATA_DIR) : path.join(SCRIPT_ROOT, 'data');
const PIPELINE_PATH = path.join(DATA_DIR, 'pipeline.md');
const HISTORY_PATH  = path.join(DATA_DIR, 'scan-history.tsv');
const APPS_PATH     = path.join(DATA_DIR, 'applications.md');
const ENV_PATH      = path.join(SCRIPT_ROOT, 'dashboard-web', '.env');
const ROOT_ENV_PATH = path.join(SCRIPT_ROOT, '.env');

// Fresh install may not have data/ yet — ensure it so pipeline.md / scan-history
// writes don't ENOENT on the directory.
mkdirSync(DATA_DIR, { recursive: true });

// TEST CAP (temporary): when TJK_TEST_LIMIT is set, cap how many new jobs get
// registered, so a test run stays cheap. Inert in production (env var unset).
const TEST_LIMIT = parseInt(process.env.TJK_TEST_LIMIT, 10) || 0;

// ─── Load API keys from .env file ──────────────────────────────────

const loadEnvKey = key => loadEnvKeyFromPaths(key, [ENV_PATH, ROOT_ENV_PATH]);

const BRAVE_KEY = process.env.BRAVE_API_KEY || loadEnvKey('BRAVE_API_KEY');
const MUSE_KEY  = loadEnvKey('MUSE_API_KEY');
const configuredPerRun = process.env.TJK_DISCOVER_QUERIES_PER_RUN || loadEnvKey('TJK_DISCOVER_QUERIES_PER_RUN');
const DISCOVER_QUERIES_PER_RUN = parseInt(configuredPerRun, 10) > 0 ? parseInt(configuredPerRun, 10) : 12;

// ─── Brave search queries (Phase 2) ────────────────────────────────
// Queries come from the title filter matrix and the configured ATS searches.
// Non-ATS queries remain with their existing consumers because parseAtsUrl()
// cannot turn those results into usable job URLs.
// ─── Muse query config (Phase 3) ───────────────────────────────────
// Note: Muse's category filter is non-functional (always returns 0).
// Only level=Senior Level works. We scan 10 pages (200 jobs) and rely
// on client-side title filtering to find Director/VP-level matches.

const MUSE_QUERIES = [
  { level: 'Senior Level' },
];
const MUSE_MAX_PAGES = 10; // 20 results/page × 10 = 200 jobs scanned

// ─── URL parsing (ATS only) ────────────────────────────────────────

function parseAtsUrl(rawUrl) {
  let url;
  try {
    const u = new URL(rawUrl.trim());
    url = `${u.origin}${u.pathname}`.replace(/\/$/, '');
  } catch {
    return null;
  }

  let m;
  m = url.match(/(?:job-boards(?:\.eu)?|boards(?:\.eu)?)\.greenhouse\.io\/([^/?#]+)\/jobs\/(\d+)/);
  if (m) return { type: 'greenhouse', slug: m[1], jobId: m[2], url };

  m = url.match(/jobs\.ashbyhq\.com\/([^/?#]+)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  if (m) return { type: 'ashby', slug: decodeURIComponent(m[1]), jobId: m[2], url };

  m = url.match(/jobs\.lever\.co\/([^/?#]+)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  if (m) return { type: 'lever', slug: m[1], jobId: m[2], url };

  return null;
}

// slugToName now lives in lib/portals.mjs (shared with the agent-scan path).

// ─── Collect ATS URLs already in local files ────────────────────────

const ATS_URL_RE = /https?:\/\/(?:job-boards(?:\.eu)?|boards(?:\.eu)?)\.greenhouse\.io\/[^\s|)\]]+|https?:\/\/jobs\.ashbyhq\.com\/[^\s|)\]]+|https?:\/\/jobs\.lever\.co\/[^\s|)\]]+/g;

function isValidCompanyHint(s) {
  if (!s) return false;
  if (/^\d+\.?\d*\/\d+/.test(s)) return false;
  if (/^PDF/i.test(s)) return false;
  if (/^#\d+$/.test(s)) return false;
  return s.length >= 2;
}

function extractCompanyHint(line, rawUrl) {
  const parts = line.split(/\s*\|\s*/);
  const urlIdx = parts.findIndex(p => p.includes(rawUrl.slice(0, 40)));
  if (urlIdx >= 0 && urlIdx + 1 < parts.length) {
    const hint = parts[urlIdx + 1].trim();
    if (isValidCompanyHint(hint)) return hint;
  }
  return '';
}

function collectLocalUrls() {
  const found = new Map();
  for (const row of readHistoryRows(HISTORY_PATH)) {
    for (const m of [...row.url.matchAll(new RegExp(ATS_URL_RE.source, 'g'))]) {
      const raw = m[0].replace(/[|)\].,;]+$/, '');
      if (!found.has(raw)) found.set(raw, '');
    }
  }
  for (const path of [PIPELINE_PATH, APPS_PATH]) {
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      for (const m of [...line.matchAll(new RegExp(ATS_URL_RE.source, 'g'))]) {
        const raw = m[0].replace(/[|)\].,;]+$/, '');
        if (!found.has(raw)) found.set(raw, extractCompanyHint(line, raw));
      }
    }
  }
  return found;
}

// ─── Already-tracked companies ──────────────────────────────────────
// Identity matching lives in lib/portals.mjs: a company is keyed by its name
// AND every ATS slug it is known by, so an ATS migration can't disguise it as a
// new company. See that module for why slug-only matching was not enough.

// Decide whether a discovery candidate should become a new portals.yml entry.
// Returns the matching entry when it should not. `skipped` accumulates the
// name-only collisions for the end-of-run report — those are the judgement
// calls (migration vs. two real companies sharing a name), so they are never
// dropped silently.
function claimCompany(index, parsed, companyHint, skipped) {
  const hit = findKnownCompany(index, { slug: parsed.slug, name: companyHint });
  if (!hit) return null;
  if (hit.entry.ownedElsewhere || hit.matchedOn === 'name') {
    skipped.push({
      slug: parsed.slug,
      type: parsed.type,
      hint: companyHint,
      existing: hit.entry,
      ownedElsewhere: Boolean(hit.entry.ownedElsewhere),
    });
  }
  return hit;
}

// ─── Seen URLs (dedup for all phases) ──────────────────────────────

// Keys are canonicalized through lib/identity.mjs. This used to store raw
// strings, so the same posting arriving with a ?utm_source, a trailing /apply,
// or a different tracking param read as brand new — a different answer than
// scan.mjs gave for the identical URL.
function loadSeenUrls() {
  const seen = readHistoryUrls(HISTORY_PATH, { normalize: canonicalUrl });
  for (const [path, re] of [
    [PIPELINE_PATH, /(https?:\/\/[^\s|]+)/],
    [APPS_PATH,     /(https?:\/\/[^\s|)\]]+)/],
  ]) {
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      const m = line.match(re);
      if (m && m[1] !== 'url') seen.add(canonicalUrl(m[1].trim()));
    }
  }
  return seen;
}

// ─── portals.yml entry builder ──────────────────────────────────────
// buildPortalsEntry + insertPortalsEntries now live in lib/portals.mjs so the
// dashboard agent-scan path writes entries through the same one implementation.
// This local wrapper preserves discover.mjs's provenance note verbatim.

function discoverEntry(parsed, today, companyHint) {
  return buildPortalsEntry(parsed, { today, companyHint, note: `Discovered ${today} from pipeline/history.` });
}

// ─── Write helpers ──────────────────────────────────────────────────

function writePortals(portalsRaw, newEntries) {
  writeFileSync(PORTALS_PATH, insertPortalsEntries(portalsRaw, newEntries.map(e => e.yaml)), 'utf8');
}

function writePipeline(newJobs, today) {
  // Fresh install has no pipeline.md yet — start empty and let the section be
  // created below. data/ is ensured at startup so the writeFileSync succeeds.
  let text = existsSync(PIPELINE_PATH) ? readFileSync(PIPELINE_PATH, 'utf8') : '';
  const sectionTitle = `## Discovered — ${today}`;
  const jobBlock = newJobs.map(j => `- [ ] ${sanitizeCell(j.url)} | ${sanitizeCell(j.company)} | ${sanitizeCell(j.title)}`).join('\n');

  if (text.includes(sectionTitle)) {
    const secStart = text.indexOf(sectionTitle);
    const nextSec  = text.indexOf('\n## ', secStart + sectionTitle.length);
    const cutAt    = nextSec === -1 ? text.length : nextSec;
    text = text.slice(0, cutAt).trimEnd() + '\n' + jobBlock + '\n' + text.slice(cutAt);
  } else {
    const firstSec = text.indexOf('\n## ');
    const section  = `\n${sectionTitle}\n\n${jobBlock}\n`;
    text = firstSec === -1
      ? text.trimEnd() + '\n' + section
      : text.slice(0, firstSec) + section + text.slice(firstSec);
  }
  writeFileSync(PIPELINE_PATH, text, 'utf8');
}

function appendHistory(jobs, today, source, status = 'added') {
  const needsHeader = !existsSync(HISTORY_PATH);
  const lines = jobs.map(j0 => {
    const j = { ...j0, url: sanitizeCell(j0.url), title: sanitizeCell(j0.title), company: sanitizeCell(j0.company) };
    const p = parseAtsUrl(j.url);
    const portalTag = p ? `${source}_${p.type}` : source;
    return `${j.url}\t${today}\t${portalTag}\t${j.title || 'unknown'}\t${j.company}\t${status}`;
  });
  if (needsHeader) writeFileSync(HISTORY_PATH, 'url\tfirst_seen\tportal\ttitle\tcompany\tstatus\n', 'utf8');
  appendFileSync(HISTORY_PATH, lines.join('\n') + '\n', 'utf8');
}

// ─── Brave Search API (Phase 2) ────────────────────────────────────

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function braveSearch(query) {
  const resp = await fetch(
    `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=20`,
    {
      headers: { 'Accept': 'application/json', 'Accept-Encoding': 'gzip', 'X-Subscription-Token': BRAVE_KEY },
      signal: AbortSignal.timeout(10_000),
    }
  );
  if (!resp.ok) throw new Error(`Brave API HTTP ${resp.status}`);
  const data = await resp.json();
  return (data.web?.results || []).map(r => ({ url: r.url, title: r.title || '' }));
}

// ─── Muse API (Phase 3) ─────────────────────────────────────────────

async function fetchMusePage(level, page) {
  const params = new URLSearchParams({
    api_key: MUSE_KEY,
    level,
    page: String(page),
    descending: 'true',
  });
  const resp = await fetch(`https://www.themuse.com/api/public/jobs?${params}`, {
    headers: { 'Accept': 'application/json' },
    signal: AbortSignal.timeout(12_000),
  });
  if (!resp.ok) throw new Error(`Muse API HTTP ${resp.status}`);
  return await resp.json();
}

async function searchMuse(level, titleOk, seenUrls) {
  const results = [];
  let page = 0;

  while (page < MUSE_MAX_PAGES) {
    let data;
    try {
      data = await fetchMusePage(level, page);
    } catch (err) {
      if (VERBOSE) console.log(`\n    [Muse error p${page}: ${err.message}]`);
      break;
    }

    const jobs = data.results || [];
    if (jobs.length === 0) break;

    for (const job of jobs) {
      const title   = job.name || '';
      const company = job.company?.name || '';
      const url     = job.refs?.landing_page || '';

      if (!url || !title) continue;
      if (!titleOk(title)) {
        if (VERBOSE) console.log(`\n    SKIP (filter): "${title}"`);
        continue;
      }
      if (seenUrls.has(canonicalUrl(url))) continue;

      seenUrls.add(canonicalUrl(url));
      results.push({ url, title, company });
    }

    page++;
    if (page < MUSE_MAX_PAGES && jobs.length > 0) await sleep(300);
  }

  return results;
}

// ─── Main ───────────────────────────────────────────────────────────

async function main() {
  const today = localToday();
  const activePhases = ['Phase 1 (pipeline registration)', BRAVE_KEY && 'Phase 2 (Brave Search)', MUSE_KEY && 'Phase 3 (Muse API)'].filter(Boolean);
  console.log(`\n🔍 discover.mjs${DRY_RUN ? ' [dry-run]' : ''} — ${today}`);
  console.log(`   Active: ${activePhases.join(', ')}\n`);

  if (!existsSync(PORTALS_PATH)) {
    console.log('portals.yml not found — finish setup first, then run Expand Coverage.');
    process.exit(0);
  }
  const portalsRaw    = readFileSync(PORTALS_PATH, 'utf8');
  const portals       = yaml.load(portalsRaw);
  const titleOk       = buildTitleFilter(portals.title_filter);
  const bravePool     = buildPool(portals);
  const braveRotation = nextSlice(bravePool, loadCursor(DATA_DIR), DISCOVER_QUERIES_PER_RUN);
  const braveQueries  = braveRotation.queries;
  const trackedCos    = indexableCompanies(portals);
  const companyIndex  = buildCompanyIndex(trackedCos);
  const seenUrls      = loadSeenUrls();
  const skipped       = [];

  console.log(`Known: ${trackedCos.length} companies, ${seenUrls.size} seen URLs`);

  // ── Phase 1: Register companies from existing pipeline/history ──────

  console.log('\n📋 Phase 1: Registering companies from pipeline + history...');
  const localUrls = collectLocalUrls();
  console.log(`   Found ${localUrls.size} ATS URLs in local files`);

  const phase1Entries = [];
  for (const [rawUrl, companyHint] of localUrls) {
    const parsed = parseAtsUrl(rawUrl);
    if (!parsed) continue;
    if (claimCompany(companyIndex, parsed, companyHint, skipped)) continue;
    const entry = discoverEntry(parsed, today, companyHint);
    addCompanyToIndex(companyIndex, entry.company);
    phase1Entries.push(entry);
    if (VERBOSE) console.log(`   + ${entry.name} (${parsed.type})`);
  }
  console.log(`   → ${phase1Entries.length} new companies to register`);

  // ── Phase 2: Brave Search (optional) ───────────────────────────────

  const phase2Jobs    = [];
  const phase2Closed  = [];
  const phase2Entries = [];

  if (BRAVE_KEY && braveQueries.length) {
    console.log(`Brave rotation: queries ${braveRotation.from}-${braveRotation.to} of ${braveRotation.total}`);
    console.log(`\n🌐 Phase 2: Brave Search (${braveQueries.length} rotated ATS queries)...`);
    let braveQueriesRun = 0;
    let braveRateLimited = false;
    for (let i = 0; i < braveQueries.length; i++) {
      process.stdout.write(`   [${i + 1}/${braveQueries.length}] `);
      let results;
      try {
        results = await braveSearch(braveQueries[i]);
        braveQueriesRun += 1;
      } catch (err) {
        braveQueriesRun += 1;
        console.log(`error: ${err.message}`);
        if (/Brave API HTTP 429/.test(err.message)) {
          braveRateLimited = true;
          console.log(`   Brave asked us to slow down; ${braveQueries.length - i - 1} queries left for the next run.`);
          break;
        }
        continue;
      }

      let added = 0;
      for (const { url, title } of results) {
        const parsed = parseAtsUrl(url);
        if (!parsed) continue;
        if (title && !titleOk(title)) continue;
        if (seenUrls.has(canonicalUrl(parsed.url))) continue;
        seenUrls.add(canonicalUrl(parsed.url));
        // Brave results carry no company hint, so only the slug is available to
        // match on here. A known company still contributes its job URL below.
        if (!claimCompany(companyIndex, parsed, '', skipped)) {
          const entry = discoverEntry(parsed, today, '');
          addCompanyToIndex(companyIndex, entry.company);
          phase2Entries.push(entry);
        }
        phase2Jobs.push({ url: parsed.url, company: slugToName(parsed.slug), title });
        added++;
      }
      console.log(`${results.length} results, ${added} new`);
      if (i < braveQueries.length - 1) await sleep(1200);
    }
    if (phase2Jobs.length > 0 && process.env.TJK_DISCOVER_SKIP_LIVENESS !== '1') {
      const originalPhase2Jobs = new Set(phase2Jobs);
      const checked = await checkDiscoveredJobs(phase2Jobs);
      const surviving = [];
      for (const job of checked.keep) {
        if (!originalPhase2Jobs.has(job)) {
          const normalizedUrl = canonicalUrl(job.url);
          if (seenUrls.has(normalizedUrl)) continue;
          seenUrls.add(normalizedUrl);
        }
        surviving.push(job);
      }
      phase2Jobs.length = 0;
      phase2Jobs.push(...surviving);
      phase2Closed.push(...checked.closed);
      console.log(`   Liveness: ${phase2Jobs.length} open, ${phase2Closed.length} closed (skipped), ${checked.replaced.length} swapped for the current posting`);
    }
    if (!DRY_RUN) saveCursor(DATA_DIR, braveRateLimited
      ? cursorAfterQueries(braveRotation, braveQueriesRun)
      : braveRotation.nextCursor);
  }

  // ── Phase 3: Muse API ───────────────────────────────────────────────

  const phase3Jobs = [];

  if (MUSE_KEY) {
    console.log(`\n🎭 Phase 3: Muse API (${MUSE_QUERIES.length} queries × up to ${MUSE_MAX_PAGES} pages)...`);
    for (let i = 0; i < MUSE_QUERIES.length; i++) {
      const { level } = MUSE_QUERIES[i];
      process.stdout.write(`   [${i + 1}/${MUSE_QUERIES.length}] level=${level} (${MUSE_MAX_PAGES} pages) ... `);
      const results = await searchMuse(level, titleOk, seenUrls);
      phase3Jobs.push(...results);
      console.log(`${results.length} new`);
      if (i < MUSE_QUERIES.length - 1) await sleep(500);
    }
  }

  // ── Summary ─────────────────────────────────────────────────────────

  const totalNewCompanies = phase1Entries.length + phase2Entries.length;
  const totalNewJobs      = phase2Jobs.length + phase3Jobs.length;
  console.log(`\n📊 Results:`);
  console.log(`   New companies (portals.yml): ${totalNewCompanies}`);
  console.log(`   New job URLs (pipeline.md): ${totalNewJobs}${phase3Jobs.length ? ` (${phase3Jobs.length} from Muse)` : ''}`);

  // Never skip a company silently. A name match with a different slug is either
  // an ATS migration (correctly skipped — the old board is dead) or two real
  // companies sharing a name (Zorblax pet insurance vs. Zorblax Package), which
  // only a human can tell apart. Print both so the call is visible.
  const ownedSkips = skipped.filter(s => s.ownedElsewhere);
  const collisionSkips = skipped.filter(s => !s.ownedElsewhere);
  if (ownedSkips.length) {
    console.log(`\n${ownedSkips.length} candidate${ownedSkips.length === 1 ? '' : 's'} owned elsewhere, not registered:`);
    for (const s of ownedSkips) {
      console.log(`   ${s.type}/${s.slug}${s.hint ? ` ("${s.hint}")` : ''} owned elsewhere as "${s.existing.name}"`);
    }
  }
  if (collisionSkips.length) {
    console.log(`\n⚠️  ${collisionSkips.length} candidate${collisionSkips.length === 1 ? '' : 's'} matched a tracked company by name but with a different board — not registered:`);
    for (const s of collisionSkips) {
      console.log(`   • ${s.type}/${s.slug}${s.hint ? ` ("${s.hint}")` : ''} → already tracked as "${s.existing.name}" ${s.existing.careers_url || ''}`);
    }
    console.log(`   If any of these is genuinely a different company, add it to portals.yml by hand`);
    console.log(`   and give the two entries distinguishable names.`);
  }

  if (DRY_RUN) {
    if (phase2Closed.length)  { console.log('\nPhase 2 closed (not added):'); phase2Closed.forEach(j => console.log(`  x ${j.url} | ${j.title} | ${j.reason}`)); }
    console.log('\n[dry-run — no files written]');
    if (phase1Entries.length) { console.log('\nPhase 1 — portals.yml additions:'); phase1Entries.forEach(e => console.log(`  + ${e.name}`)); }
    if (phase2Entries.length) { console.log('\nPhase 2 — portals.yml additions:'); phase2Entries.forEach(e => console.log(`  + ${e.name}`)); }
    if (phase2Jobs.length)    { console.log('\nPhase 2 — pipeline.md additions:'); phase2Jobs.forEach(j => console.log(`  - [ ] ${j.url} | ${j.company} | ${j.title}`)); }
    if (phase3Jobs.length)    { console.log('\nPhase 3 — pipeline.md additions (Muse):'); phase3Jobs.forEach(j => console.log(`  - [ ] ${j.url} | ${j.company} | ${j.title}`)); }
    return;
  }

  if (totalNewCompanies === 0 && totalNewJobs === 0 && phase2Closed.length === 0) {
    console.log('\n✅ Nothing new — done.\n');
    return;
  }

  if (totalNewCompanies > 0) {
    writePortals(portalsRaw, [...phase1Entries, ...phase2Entries]);
    console.log(`\n✅ portals.yml — ${totalNewCompanies} companies added`);
  }

  if (phase2Jobs.length === 0 && phase3Jobs.length === 0 && phase2Closed.length > 0) {
    appendHistory(phase2Closed, today, 'discovery_brave', 'skipped_closed');
  }

  let allNewJobs = [...phase2Jobs, ...phase3Jobs];
  if (TEST_LIMIT > 0 && allNewJobs.length > TEST_LIMIT) {
    console.log(`[TEST] TJK_TEST_LIMIT=${TEST_LIMIT}: capping ${allNewJobs.length} discovered jobs to ${TEST_LIMIT}`);
    allNewJobs = allNewJobs.slice(0, TEST_LIMIT);
  }
  if (allNewJobs.length > 0) {
    writePipeline(allNewJobs, today);
    appendHistory(phase2Jobs, today, 'discovery_brave');
    appendHistory(phase3Jobs, today, 'discovery_muse');
    if (phase2Closed.length > 0) appendHistory(phase2Closed, today, 'discovery_brave', 'skipped_closed');
    console.log(`✅ pipeline.md + scan-history.tsv — ${allNewJobs.length} job URLs added`);
  }

  console.log('\n✨ Discovery complete.\n');
}

if (isMain()) main().catch(err => {
  console.error('\n❌ discover.mjs error:', err.message);
  process.exit(1);
});
