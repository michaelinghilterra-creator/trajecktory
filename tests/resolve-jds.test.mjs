#!/usr/bin/env node
/**
 * resolve-jds.test.mjs — unit tests for the JD snapshot gate.
 *
 * Covers the pure logic (no network): URL → ATS descriptor parsing, HTML→text
 * decoding, portals hint extraction, pending-row tokenizing, and the pipeline
 * repoint. fetchJdText is exercised with an injected fetch stub so endpoint
 * construction and JD parsing are tested without hitting the real APIs.
 *
 * All companies/slugs below are invented (Acme/Globex/Initech/Hooli/Contoso) —
 * this is a tracked, published file, so it names no real posting.
 *
 * Run: node tests/resolve-jds.test.mjs   (exit 0 = pass, 1 = fail)
 */
import { htmlToText, parsePostingUrl, fetchJdText } from '../lib/ats-jd.mjs';
import { buildHintIndex, parsePendingRow, repointPipeline, computeGating, saveSnapshot, classifyFetchFailure } from '../resolve-jds.mjs';
import { readFileSync, rmSync } from 'fs';
import { join } from 'path';
import { makeSandbox } from './helpers/sandbox.mjs';
import { MAX_JOB_HTML_CHARS, stripHtmlTags } from '../lib/html-strip.mjs';
import { readLimitedJson } from '../lib/limited-json.mjs';

let passed = 0, failed = 0;
function check(cond, msg) {
  if (cond) { console.log(`  ✅ ${msg}`); passed++; }
  else { console.log(`  ❌ ${msg}`); failed++; }
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('resolve-jds.test.mjs');

// ── parsePostingUrl: recognized single-posting URLs ──────────────────────────
check(eq(parsePostingUrl('https://job-boards.greenhouse.io/acmerobotics/jobs/5100000001'),
  { ats: 'greenhouse', board: 'acmerobotics', id: '5100000001' }), 'greenhouse direct board URL');
// EU-hosted Greenhouse boards (job-boards.eu / boards.eu) were gated "unsupported
// ATS platform"; the US API host serves them, so recognizing the host is enough.
check(eq(parsePostingUrl('https://job-boards.eu.greenhouse.io/acmerobotics/jobs/5100000001'),
  { ats: 'greenhouse', board: 'acmerobotics', id: '5100000001' }), 'greenhouse EU board host (job-boards.eu) recognized');
check(eq(parsePostingUrl('https://boards.eu.greenhouse.io/acmerobotics/jobs/5100000001'),
  { ats: 'greenhouse', board: 'acmerobotics', id: '5100000001' }), 'greenhouse EU board host (boards.eu) recognized');
check(eq(parsePostingUrl('https://www.contoso.example/careers/job?gh_jid=7100000001'),
  { ats: 'greenhouse', id: '7100000001', needsBoard: true }), 'greenhouse gh_jid on company domain → needsBoard');
check(eq(parsePostingUrl('https://jobs.ashbyhq.com/globex/0d86cc2f-1111-2222-3333-444455556666'),
  { ats: 'ashby', slug: 'globex', id: '0d86cc2f-1111-2222-3333-444455556666' }), 'ashby posting URL');
check(eq(parsePostingUrl('https://jobs.smartrecruiters.com/initech/744000100000001'),
  { ats: 'smartrecruiters', company: 'initech', id: '744000100000001' }), 'smartrecruiters posting URL');
check(parsePostingUrl('https://jobs.lever.co/umbrella/2b4c1d1e-1111-2222-3333-444455556666')?.ats === 'lever',
  'lever posting URL');
check(parsePostingUrl('https://hooli.wd5.myworkdayjobs.com/job/US-Remote/VP-RevOps_R1001')?.ats === 'workday',
  'workday /job/ URL');
check(eq(parsePostingUrl('https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?CID=zorblax&ccID=widget&JobId=900001&rb=LinkedIn'),
  { ats: 'adp', cid: 'zorblax', ccId: 'widget', id: '900001' }), 'ADP posting URL with mixed-case parameters');
check(parsePostingUrl('https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=zorblax&ccId=widget') === null,
  'ADP URL missing jobId returns null');

// ── parsePostingUrl: NOT single-posting URLs → null ──────────────────────────
check(parsePostingUrl('https://app.talentcloud.example/careers/search') === null, 'unknown SPA search page → null');
check(parsePostingUrl('https://www.contoso.example/careers/open-positions/') === null, 'listing page → null');
check(parsePostingUrl('https://careers-x.icims.com/jobs/intro') === null, 'iCIMS generic URL → null');
check(parsePostingUrl('https://job-boards.greenhouse.io/acmerobotics') === null, 'greenhouse board home (no /jobs/id) → null');
check(parsePostingUrl('not a url') === null, 'non-URL → null');

// ── htmlToText ───────────────────────────────────────────────────────────────
check(htmlToText('<p>Hello</p><p>World</p>') === 'Hello\nWorld', 'flattens <p> to newlines');
check(htmlToText('<ul><li>a</li><li>b</li></ul>') === '- a\n- b', 'lists become dashes');
check(htmlToText('R&amp;D &mdash; 5&#39;s') === "R&D — 5's", 'decodes entities');
check(htmlToText('<b>x</b>') === 'x', 'strips inline tags');
check(!htmlToText('<scr<script>ipt>x</scr</script>ipt>').includes('<script'),
  'nested/crafted tags fully stripped — no residual <script (CodeQL js/incomplete-multi-character-sanitization)');
check(htmlToText('&amp;lt;') === '&lt;',
  'no double-unescape: &amp;lt; stays literal &lt; (CodeQL js/double-escaping)');

// ── buildHintIndex from portals.yml ──────────────────────────────────────────
const PORTALS_FIXTURE = `
tracked_companies:
  - name: Acme Robotics, LLC
    careers_url: https://job-boards.greenhouse.io/acmerobotics
    api: https://boards-api.greenhouse.io/v1/boards/acmerobotics/jobs
  - name: Hooli, Inc.
    careers_url: https://hooli.wd5.myworkdayjobs.com/Hooli_External_Careers
`;
const hints = buildHintIndex(PORTALS_FIXTURE);
check(hints.get('acme robotics')?.greenhouseBoard === 'acmerobotics', 'hint: greenhouse board from portals');
check(hints.get('hooli')?.workdaySite === 'Hooli_External_Careers', 'hint: workday site from portals');

// ── parsePendingRow ──────────────────────────────────────────────────────────
const row = parsePendingRow('- [ ] https://x.com/j?gh_jid=9#a | Acme Co | Director, RevOps');
check(row.url === 'https://x.com/j?gh_jid=9#a' && row.company === 'Acme Co' && row.title === 'Director, RevOps',
  'parsePendingRow splits url/company/title');
check(parsePendingRow('- [x] done') === null, 'parsePendingRow ignores non-pending rows');

// ── repointPipeline: THE trailing-fragment guard ─────────────────────────────
// A naive substring replace of the URL leaves "#open-roles" / "&gh_jid=" glued to
// the new local: path. Tokenizing on " | " and swapping the whole first token
// prevents it. This test exists because that bug shipped once (manual pull).
const md = [
  '- [ ] https://www.contoso.example/careers?gh_jid=8100000001#open-roles | Contoso | Sales Operations Manager',
  '- [ ] https://untouched.example/x | Other | Role',
].join('\n');
const out = repointPipeline(md, new Map([
  ['https://www.contoso.example/careers?gh_jid=8100000001#open-roles', 'local:jds/contoso-som.md'],
]));
check(out.includes('- [ ] local:jds/contoso-som.md | Contoso | Sales Operations Manager'),
  'repoint replaces the whole URL token — no trailing #open-roles');
check(!/local:jds\/contoso-som\.md[#&]/.test(out), 'no fragment glued to the local path');
check(out.includes('- [ ] https://untouched.example/x | Other | Role'), 'unresolved rows are left untouched');

// Snapshot filenames carry posting identity, not just company and title.
{
  const dir = makeSandbox('resolve-jds-identity');
  try {
    const row1 = { url: 'https://jobs.ashbyhq.com/acme/req-one', company: 'Acme', title: 'Widget Keeper' };
    const row2 = { url: 'https://jobs.ashbyhq.com/acme/req-two', company: 'Acme', title: 'Widget Keeper' };
    const first = saveSnapshot({ row: row1, desc: { ats: 'ashby', id: 'req-one' }, text: 'First invented description.', rootDir: dir, pulledDate: '2030-01-01' });
    const second = saveSnapshot({ row: row2, desc: { ats: 'ashby', id: 'req-two' }, text: 'Second invented description.', rootDir: dir, pulledDate: '2030-01-01' });
    check(first.file !== second.file, 'same company and title with different posting ids produce different files');
    check(readFileSync(join(dir, first.file), 'utf8').includes('First invented description.'), 'the first posting snapshot is not overwritten');
    check(readFileSync(join(dir, second.file), 'utf8').includes('Second invented description.'), 'the second posting snapshot is stored separately');

    const again = saveSnapshot({ row: row1, desc: { ats: 'ashby', id: 'req-one' }, text: 'Replacement text must not land.', rootDir: dir, pulledDate: '2030-01-02' });
    check(again.reused && again.file === first.file, 'rerunning the same posting reuses its snapshot file');
    check(!readFileSync(join(dir, first.file), 'utf8').includes('Replacement text'), 'reusing a snapshot does not overwrite its contents');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ── fetchJdText with an injected fetch stub (no network) ─────────────────────
const stub = (payloads) => async (url) => {
  const key = Object.keys(payloads).find(k => url.includes(k));
  return { ok: !!key, status: key ? 200 : 404, json: async () => payloads[key] };
};
const gh = await fetchJdText({ ats: 'greenhouse', board: 'acmerobotics', id: '1' },
  { fetchImpl: stub({ 'boards-api.greenhouse.io/v1/boards/acmerobotics/jobs/1': { title: 'VP RevOps', content: '<p>Lead the team</p>' } }) });
check(gh.title === 'VP RevOps' && gh.text === 'Lead the team', 'fetchJdText greenhouse: right endpoint + parsed');

let threw = false;
try { await fetchJdText({ ats: 'greenhouse', id: '1', needsBoard: true }, { fetchImpl: stub({}) }); }
catch (e) { threw = e.code === 'NEEDS_BOARD'; }
check(threw, 'fetchJdText throws NEEDS_BOARD when a gh_jid has no board hint');

const ash = await fetchJdText({ ats: 'ashby', slug: 'globex', id: 'uuid-1' },
  { fetchImpl: stub({ 'posting-api/job-board/globex': { jobs: [{ id: 'uuid-1', title: 'Dir Analytics', descriptionHtml: '<p>Own data</p>' }] } }) });
check(ash.text === 'Own data', 'fetchJdText ashby: finds posting by id on the board');

const adpDescription = '<p>' + 'Build reliable widget systems with cross-functional partners. '.repeat(5) + '</p>';
let adpRequested = '';
const adp = await fetchJdText({ ats: 'adp', cid: 'zorblax cid', ccId: 'widget/center', id: '900001' }, {
  fetchImpl: async (url) => {
    adpRequested = url;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        requisitionTitle: '  Principal Widget Engineer  ',
        requisitionDescription: adpDescription,
        requisitionLocations: [
          { nameCode: { shortName: 'Moon Base' } },
          { nameCode: { shortName: 'Remote' } },
        ],
      }),
    };
  },
});
check(adp.title === 'Principal Widget Engineer' && adp.text.endsWith('Location: Moon Base, Remote'),
  'fetchJdText ADP returns trimmed title, description, and locations');
check(adpRequested.includes('/900001?cid=zorblax%20cid&ccId=widget%2Fcenter&lang=en_US&locale=en_US'),
  'fetchJdText ADP encodes identifiers in the public endpoint');

let adpShortThrew = false;
try {
  await fetchJdText({ ats: 'adp', cid: 'zorblax', ccId: 'widget', id: '900002' }, {
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ requisitionDescription: '<p>Too short</p>' }),
    }),
  });
} catch (error) {
  adpShortThrew = error.message === 'adp posting has no description (filled or private)';
}
check(adpShortThrew, 'fetchJdText ADP rejects a short description');

// ── computeGating: the retry-limit boundary ───────────────────────────────────
// 2026-08-06: a handful of postings (unsupported ATS, or a confirmed 404) kept
// re-surfacing at the top of the triage queue every run, burning a full LLM round
// each time to re-discover the same dead end. This is the fix — retries are
// bounded, and an "unrecognized platform" result is never going to change on its
// own, so it does not get a retry at all.
{
  const g = computeGating({
    unrecognized: [{ url: 'https://spa.example/job/1', company: 'Spa Co', title: 'Role' }],
    failed: [],
    priorFailCounts: {},
    retryLimit: 1,
  });
  check(g.toGate.length === 1 && g.toGate[0].url === 'https://spa.example/job/1', 'unrecognized platform gates immediately (0 retries)');
  check(/unsupported ATS platform/.test(g.toGate[0].reason), 'unrecognized gate reason names the cause');
}
{
  // First-ever failure: not yet gated, count carried forward for next run.
  const g = computeGating({
    unrecognized: [],
    failed: [{ url: 'https://gh.example/job/1', company: 'Gh Co', title: 'Role', reason: 'HTTP 404' }],
    priorFailCounts: {},
    retryLimit: 1,
  });
  check(g.toGate.length === 0, 'a first-time fetch failure is not gated yet (within retry limit)');
  check(g.nextFailCounts['https://gh.example/job/1'] === 1, 'fail count incremented to 1 and carried forward');
}
{
  // Second consecutive failure (this run's failure + prior count 1 > retryLimit 1): gate.
  const g = computeGating({
    unrecognized: [],
    failed: [{ url: 'https://gh.example/job/1', company: 'Gh Co', title: 'Role', reason: 'HTTP 404' }],
    priorFailCounts: { 'https://gh.example/job/1': 1 },
    retryLimit: 1,
  });
  check(g.toGate.length === 1 && /unreadable after 2 attempts/.test(g.toGate[0].reason), 'gates once the retry limit is exceeded, reason states the attempt count');
  check(g.nextFailCounts['https://gh.example/job/1'] === undefined, 'a gated URL is not carried forward in the next fail-count file');
}
{
  // A URL that resolved successfully (or was gated) this run is simply absent from
  // `failed`/`unrecognized` — computeGating only sees the URLs handed to it, so a
  // stale counter for a since-resolved URL is the caller's job to drop (main() does
  // this by intersecting with the still-pending set), not computeGating's.
  const g = computeGating({ unrecognized: [], failed: [], priorFailCounts: { 'https://old.example/x': 3 }, retryLimit: 1 });
  check(g.toGate.length === 0 && Object.keys(g.nextFailCounts).length === 0, 'a URL with no failure this run produces no gate and no carried-forward count');
}

check(classifyFetchFailure(new Error('HTTP 404 from example.test')).kind === 'gone',
  'HTTP 404 is classified as gone');
check(classifyFetchFailure(new Error('HTTP 410 from example.test')).kind === 'gone',
  'HTTP 410 is classified as gone');
check(classifyFetchFailure(new Error('request timed out')).kind === 'transient',
  'a timeout is classified as transient');
check(classifyFetchFailure(new Error('HTTP 429 from example.test')).kind === 'transient',
  'HTTP 429 is classified as transient');
{
  const url = 'https://jobs.example.test/zorblax/timeout-role';
  const first = computeGating({
    unrecognized: [], gone: [],
    transient: [{ url, company: 'Zorblax Systems', title: 'Widget Lead', reason: 'request timed out' }],
    priorFailCounts: {}, retryLimit: 1,
  });
  const second = computeGating({
    unrecognized: [], gone: [],
    transient: [{ url, company: 'Zorblax Systems', title: 'Widget Lead', reason: 'request timed out' }],
    priorFailCounts: first.nextFailCounts, retryLimit: 1,
  });
  check(first.toGate.length === 0 && second.toGate.length === 0,
    'two timeouts never gate a posting');
  check(Object.keys(second.nextFailCounts).length === 0,
    'timeouts do not create a gone-failure counter');
}

// ── done ─────────────────────────────────────────────────────────────────────
for (const bad of [
  'https://jobs.ashbyhq.com/%2e%2e/0d86cc2f-1111-2222-3333-444455556666',
  'https://jobs.lever.co/../2b4c1d1e-1111-2222-3333-444455556666',
  'https://apply.workable.com/zorblax%2fadmin/j/WIDGET-1',
  'https://apply.workable.com/zorblax%5cadmin/j/WIDGET-1',
]) check(parsePostingUrl(bad) === null, `unsafe ATS path segment is refused: ${bad}`);
check(parsePostingUrl('https://jobs.ashbyhq.com/Zorblax%20Widgetry/0d86cc2f-1111-2222-3333-444455556666')?.slug === 'Zorblax%20Widgetry',
  'a board name with an encoded space still works');
check(parsePostingUrl('https://zorblax.wd5.myworkdayjobs.com/en-US/Careers/job/Remote/Director%2C-Widgets_R-900001')?.ats === 'workday',
  'a Workday title with an encoded comma still works');
for (const slow of ['<li'.repeat(100000), `<${' '.repeat(290000)}`, '<'.repeat(300000)]) {
  const started = performance.now();
  htmlToText(slow);
  check(performance.now() - started < 1500, `crafted job text is flattened quickly (${slow.slice(0, 4).trim()})`);
}

check(stripHtmlTags('<scr<script>ipt>Zorblax</scr</script>ipt>') === 'ipt>Zorblaxipt>',
  'the shared linear stripper preserves the established nested-tag output');
check(stripHtmlTags('<'.repeat(MAX_JOB_HTML_CHARS + 500)).length === MAX_JOB_HTML_CHARS,
  'the shared stripper caps adversarial HTML input');

{
  const encoder = new TextEncoder();
  const chunks = [encoder.encode('{"widget":"'), encoder.encode('ratchet"}')];
  const response = { headers: new Headers(), body: new ReadableStream({
    pull(controller) { chunks.length ? controller.enqueue(chunks.shift()) : controller.close(); },
  }) };
  let limited = false;
  try { await readLimitedJson(response, 8); } catch (error) { limited = /exceeds 8 bytes/.test(error.message); }
  check(limited, 'JSON body limit is enforced while streamed chunks are read');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
