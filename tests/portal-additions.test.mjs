#!/usr/bin/env node
/**
 * portal-additions.test.mjs — pins the single-owner writer for agent-discovered
 * companies (lib/portal-additions.mjs).
 *
 * Permanent guard for the 2026-08-10 incident: the Agent Scan could not grow
 * portals.yml (the shared eval sandbox denies writing it) and its WebSearch
 * discovery invented phantom roles. The fix moves the write to the server: the
 * agent emits a structured PORTAL_ADDITIONS block, and this module validates and
 * merges it. These tests pin the properties that make that safe — an
 * attacker-influenced entry can never become a fetched host, dead/hallucinated
 * slugs are rejected, and known companies (incl. ATS migrations) are not
 * re-added.
 *
 * Run: node tests/portal-additions.test.mjs   (exit 0 = pass, 1 = fail)
 */

import { mkdtempSync, writeFileSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import yaml from '../lib/yaml.mjs';
import { makeSandbox } from './helpers/sandbox.mjs';
import {
  outputHasPortalBlock, portalBlockSource, parsePortalAdditions, sanitizeCompanyName, verifyBoardLive, mergePortalAdditions,
  START_MARKER, END_MARKER,
} from '../lib/portal-additions.mjs';

let passed = 0, failed = 0;
function check(cond, msg) {
  if (cond) { console.log(`  ✅ ${msg}`); passed++; }
  else { console.log(`  ❌ ${msg}`); failed++; }
}

console.log('portal-additions.test.mjs');

const wrap = (arr) => `some agent prose\n${START_MARKER}\n${JSON.stringify(arr)}\n${END_MARKER}\ntrailing summary`;

check(outputHasPortalBlock(`${START_MARKER}\n[]\n${END_MARKER}`) === true,
  'detects output containing both portal markers');
check(outputHasPortalBlock(START_MARKER) === false,
  'rejects output missing the end marker');
check(outputHasPortalBlock(END_MARKER) === false,
  'rejects output missing the start marker');
check(outputHasPortalBlock(`${END_MARKER}\n${START_MARKER}`) === false,
  'rejects output whose end marker comes first');
check(outputHasPortalBlock('') === false,
  'rejects empty output');
check(outputHasPortalBlock(undefined) === false,
  'rejects undefined output');
check(outputHasPortalBlock(wrap([])) === true,
  'accepts a portal block holding an empty list');

// ── parse + validate ─────────────────────────────────────────────────────────
{
  const { companies, errors } = parsePortalAdditions(wrap([
    { name: 'Acme Corp', ats: 'greenhouse', slug: 'acme' },
    { name: 'Beta', ats: 'ashby', slug: 'beta-co' },
    { name: 'Gamma', ats: 'lever', slug: 'gamma' },
  ]));
  check(companies.length === 3 && errors.length === 0, 'parses a clean 3-company block');
  check(companies[0].ats === 'greenhouse' && companies[0].slug === 'acme', 'keeps ats + slug');
}
{
  const { companies, errors } = parsePortalAdditions('no markers here at all');
  check(companies.length === 0 && errors.length === 1, 'missing block → empty + one error, never throws');
}
{
  // Fenced JSON despite instruction not to — must still parse (defense in depth).
  const fenced = `${START_MARKER}\n\`\`\`json\n${JSON.stringify([{ name: 'X', ats: 'lever', slug: 'x' }])}\n\`\`\`\n${END_MARKER}`;
  const { companies } = parsePortalAdditions(fenced);
  check(companies.length === 1, 'strips a whole-block markdown code fence');
}
{
  // The security-critical rejections.
  const { companies, errors } = parsePortalAdditions(wrap([
    { name: 'Evil', ats: 'greenhouse', slug: 'acme/../../etc' },      // path traversal in slug
    { name: 'Evil2', ats: 'greenhouse', slug: 'acme?x=1' },           // query smuggling
    { name: 'Evil3', ats: 'workday', slug: 'acme' },                  // non-scannable ATS
    { name: 'Evil4', ats: 'greenhouse', slug: '' },                   // empty slug
    { name: 'Good', ats: 'greenhouse', slug: 'good-co' },             // the one valid entry
  ]));
  check(companies.length === 1 && companies[0].slug === 'good-co', 'rejects unsafe slugs and non-ATS platforms, keeps the valid one');
  check(errors.length === 4, 'reports one error per rejected entry (nothing dropped silently)');
}
{
  // A URL is NOT accepted as identity — only ats+slug. An agent-supplied host
  // must never survive to be fetched.
  const { companies, errors } = parsePortalAdditions(wrap([{ name: 'Sneaky', careers_url: 'https://evil.example/greenhouse' }]));
  check(companies.length === 0 && errors.length === 1, 'a raw URL entry (no ats/slug) is rejected');
}

// ── name sanitization ────────────────────────────────────────────────────────
{
  check(sanitizeCompanyName('Acme, Inc. (Z-WIDGET) & Co') === 'Acme, Inc. (Z-WIDGET) & Co', 'keeps real-company punctuation');
  check(!/[\r\n]/.test(sanitizeCompanyName('Bad\nName')), 'strips newlines');
  check(!sanitizeCompanyName('# comment start').startsWith('#'), 'strips a YAML-hostile leading #');
  check(!sanitizeCompanyName('key: value').includes(':'), 'removes colons (no accidental YAML mapping)');
}

// ── verifyBoardLive (injected fetch, no network) ─────────────────────────────
{
  const ok = await verifyBoardLive('greenhouse', 'acme', { fetchImpl: async () => ({ ok: true, json: async () => ({ jobs: [1, 2, 3] }) }) });
  check(ok.live === true && ok.jobCount === 3, 'a 200 with a job list → live, with count');
  const dead = await verifyBoardLive('ashby', 'nope', { fetchImpl: async () => ({ ok: false, json: async () => ({}) }) });
  check(dead.live === false, 'a non-200 → dead (rejected)');
  const netErr = await verifyBoardLive('lever', 'x', { fetchImpl: async () => { throw new Error('ECONNRESET'); } });
  check(netErr.live === null, 'a network error → unknown (fails open)');
}

// ── merge into portals.yml ───────────────────────────────────────────────────
const PORTALS = `# Portal Scanner Configuration
title_filter:
  positive:
    - "Revenue Operations"
tracked_companies:
  - name: Existing Co
    careers_url: https://job-boards.greenhouse.io/existingco
    api: https://boards-api.greenhouse.io/v1/boards/existingco/jobs
    enabled: true
  - name: Migrated Co
    careers_url: https://jobs.ashbyhq.com/migratedco-new
    enabled: true
`;
function tmpPortals() {
  const dir = makeSandbox("portals");
  const p = join(dir, 'portals.yml');
  writeFileSync(p, PORTALS, 'utf8');
  return p;
}
const liveFetch = async () => ({ ok: true, json: async () => ({ jobs: [1] }) });

{
  const p = tmpPortals();
  const { companies } = parsePortalAdditions(wrap([{ name: 'Fresh Co', ats: 'greenhouse', slug: 'freshco' }]));
  const r = await mergePortalAdditions(p, companies, { today: '2026-08-10', fetchImpl: liveFetch });
  const after = readFileSync(p, 'utf8');
  check(r.added === 1 && after.includes('Fresh Co'), 'adds a genuinely-new company');
  // Exact-line equality, NOT a URL `.includes()` (which trips CodeQL's
  // js/incomplete-url-substring-sanitization even in a test): asserts the api line
  // was CONSTRUCTED from the slug, byte for byte.
  const expectedApiLine = 'api: https://boards-api.greenhouse.io/v1/boards/freshco/jobs';
  check(after.split('\n').some(l => l.trim() === expectedApiLine), 'CONSTRUCTS the api URL from the slug (never a supplied host)');
  check(after.includes('Existing Co') && after.includes('Migrated Co'), 'leaves existing entries intact');
}
{
  // Already tracked by slug → skipped as duplicate, file unchanged.
  const p = tmpPortals();
  const before = readFileSync(p, 'utf8');
  const { companies } = parsePortalAdditions(wrap([{ name: 'Existing Co', ats: 'greenhouse', slug: 'existingco' }]));
  const r = await mergePortalAdditions(p, companies, { today: '2026-08-10', fetchImpl: liveFetch });
  check(r.added === 0 && r.skippedDuplicate === 1, 'a slug already tracked is skipped as duplicate');
  check(readFileSync(p, 'utf8') === before, 'no write when nothing new');
}
{
  // Same NAME, different board (ATS migration shape) → surfaced as a collision,
  // never silently added.
  const p = tmpPortals();
  const { companies } = parsePortalAdditions(wrap([{ name: 'Migrated Co', ats: 'greenhouse', slug: 'migratedco-old' }]));
  const r = await mergePortalAdditions(p, companies, { today: '2026-08-10', fetchImpl: liveFetch });
  check(r.added === 0 && r.collisions.length === 1, 'a name-match on a different board is a surfaced collision, not an add');
  check(r.collisions[0].existing === 'Migrated Co', 'the collision names the existing entry');
}
{
  // A hallucinated slug whose board 404s → rejected, not parked as a dead entry.
  const p = tmpPortals();
  const deadFetch = async () => ({ ok: false, json: async () => ({}) });
  const { companies } = parsePortalAdditions(wrap([{ name: 'Phantom Co', ats: 'greenhouse', slug: 'phantomco' }]));
  const r = await mergePortalAdditions(p, companies, { today: '2026-08-10', fetchImpl: deadFetch });
  check(r.added === 0 && r.skippedDead === 1, 'a dead/hallucinated board is rejected, not added');
  check(!readFileSync(p, 'utf8').includes('Phantom Co'), 'the phantom company never reaches portals.yml');
}
{
  // Right company, wrong ATS: the Greenhouse board 404s but the same slug is live
  // on Ashby. It is added on Ashby (api URL built for Ashby) and the move is recorded.
  const p = tmpPortals();
  const ashbyOnly = async (url) => new URL(String(url)).hostname === 'api.ashbyhq.com'
    ? { ok: true, json: async () => ({ jobs: [] }) }
    : { ok: false, json: async () => ({}) };
  const { companies } = parsePortalAdditions(wrap([{ name: 'Wrongats Co', ats: 'greenhouse', slug: 'wrongats' }]));
  const r = await mergePortalAdditions(p, companies, { today: '2026-08-10', fetchImpl: ashbyOnly });
  check(r.added === 1 && r.skippedDead === 0, 'a slug live on another ATS is re-homed, not skipped as dead');
  check(r.entries[0].ats === 'ashby' && new URL(r.entries[0].careers_url).hostname === 'jobs.ashbyhq.com', 'the re-homed entry points at the ATS that answered');
  check(r.rehomedNames.length === 1 && r.rehomedNames[0].includes('greenhouse -> ashby'), 'the move is named in rehomedNames');
  check(readFileSync(p, 'utf8').includes('careers_url: https://jobs.ashbyhq.com/wrongats'), 'portals.yml gets the Ashby careers_url, not a Greenhouse one');
}
{
  // Two new companies where one shares a slug within the same run → second is a
  // dupe against the first (intra-run dedupe).
  const p = tmpPortals();
  const { companies } = parsePortalAdditions(wrap([
    { name: 'Dup A', ats: 'lever', slug: 'dupco' },
    { name: 'Dup B', ats: 'lever', slug: 'dupco' },
  ]));
  const r = await mergePortalAdditions(p, companies, { today: '2026-08-10', fetchImpl: liveFetch });
  check(r.added === 1 && r.skippedDuplicate === 1, 'same slug twice in one run adds once, dedupes the second');
}
{
  const dir = makeSandbox('portals-owned');
  const p = join(dir, 'portals.yml');
  writeFileSync(p, `tracked_companies:
  - name: Tracked Widgets
    careers_url: https://jobs.lever.co/trackedwidgets
    enabled: true
owned_elsewhere:
  - name: Example Co
    careers_url: https://job-boards.greenhouse.io/exampleco
    owner: external
    reason: moved to another sourcing tool
    since: 2030-01-15
`, 'utf8');
  const proposed = [
    { name: 'Example Alias', ats: 'greenhouse', slug: 'exampleco' },
    { name: 'Example Co', ats: 'greenhouse', slug: 'exampleco-new' },
    { name: 'Fresh Widgets', ats: 'lever', slug: 'freshwidgets' },
  ];
  const r = await mergePortalAdditions(p, proposed, { today: '2030-01-15', verify: false });
  const written = yaml.load(readFileSync(p, 'utf8'));
  check(r.skippedOwned === 2 && r.skippedOwnedNames.length === 2,
    'owned companies matched by slug and name are counted separately');
  check(r.added === 1 && r.collisions.length === 0 && r.skippedDuplicate === 0,
    'owned companies are neither collisions nor duplicates and a new company is added');
  check(written.tracked_companies.some(c => c.name === 'Fresh Widgets')
    && !written.tracked_companies.some(c => c.name === 'Example Co')
    && written.owned_elsewhere.length === 1,
  'the writer keeps owned companies out of tracked_companies');
}

{
  const result = wrap([{ name: 'Result Widgets', ats: 'greenhouse', slug: 'result-widgets' }]);
  const earlier = wrap([{ name: 'Earlier Widgets', ats: 'lever', slug: 'earlier-widgets' }]);
  check(portalBlockSource(result, [earlier]) === result,
    'the result block wins over an earlier assistant block');
}
{
  const result = 'Scan complete. 0 new offers.';
  const middle = wrap([{ name: 'Middle Widgets', ats: 'ashby', slug: 'middle-widgets' }]);
  check(portalBlockSource(result, ['Starting discovery.', middle, 'Running scan.mjs now.']) === middle,
    'an earlier assistant block is used when the result has none');
}
{
  const first = wrap([{ name: 'First Widgets', ats: 'lever', slug: 'first-widgets' }]);
  const later = wrap([{ name: 'Later Widgets', ats: 'greenhouse', slug: 'later-widgets' }]);
  check(portalBlockSource('Scan complete.', [first, later]) === later,
    'the later of two earlier assistant blocks is used');
}
{
  const result = 'Scan complete. 0 new offers.';
  check(portalBlockSource(result, ['Starting discovery.', 'Running scan.mjs now.']) === result,
    'the unchanged result is returned when no block exists');
}
{
  const result = 'Scan complete. 0 new offers.';
  check(portalBlockSource(result, undefined) === result && portalBlockSource(result, 'not an array') === result,
    'invalid assistant text collections return the result without throwing');
}
{
  const block = `${START_MARKER}\n${JSON.stringify([
    { name: 'Fresh Widgets', ats: 'greenhouse', slug: 'fresh-widgets' },
  ])}\n${END_MARKER}`;
  const { companies, errors } = parsePortalAdditions(portalBlockSource(
    'Scan complete. 0 new offers.',
    [block, 'Running scan.mjs now.'],
  ));
  check(companies.length === 1 && errors.length === 0,
    'an earlier valid block parses end to end');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
