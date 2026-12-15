#!/usr/bin/env node
/**
 * scan-core.test.mjs — unit tests for lib/scan-core.mjs, the scanner's dedup
 * and title-filter primitives. These drive whether a new posting is re-added
 * (dedup) or ever reaches evaluation (title filter), and were previously
 * module-private in scan.mjs with no direct coverage.
 *
 * Run: node tests/scan-core.test.mjs   (exit 0 = pass, 1 = fail)
 */

import { normalizeUrl, buildTitleFilter, buildLocationFilter, normalizeForMatch, scoreOffer, expandTitleMatrix, findLooseRun, matchesRankedProximity, containsWholePhrase } from '../lib/scan-core.mjs';
import { isSafeScanOfferUrl } from '../scan.mjs';

let passed = 0, failed = 0;
function check(cond, msg) {
  if (cond) { console.log(`  ✅ ${msg}`); passed++; }
  else { console.log(`  ❌ ${msg}`); failed++; }
}

console.log('scan-core.test.mjs');

check(isSafeScanOfferUrl('https://jobs.example.test/zorblax/widget-lead') === true,
  'scanner accepts a public HTTPS posting URL');
for (const url of ['ftp://jobs.example.test/zorblax', 'local:jds/zorblax.md', 'http://localhost./job', 'http://100.100.100.200/job']) {
  check(isSafeScanOfferUrl(url) === false, `scanner drops unsafe offer URL: ${url}`);
}

// ── normalizeUrl (dedup key) ──────────────────────────────────────────────────
check(normalizeUrl('https://x.com/jobs/1/application') === 'https://x.com/jobs/1',
  'strips trailing /application');
check(normalizeUrl('https://x.com/jobs/1?utm=a&src=b') === 'https://x.com/jobs/1',
  'strips query string');
check(normalizeUrl('https://x.com/jobs/1/') === 'https://x.com/jobs/1',
  'strips trailing slash');
check(normalizeUrl('https://x.com/jobs/1') === 'https://x.com/jobs/1',
  'leaves clean url unchanged');
// Query is stripped BEFORE /application, so a `/application?query` URL collapses
// to the same clean key as the bare posting (previously it kept /application and
// failed to dedupe — see lib/scan-core.mjs normalizeUrl).
check(normalizeUrl('https://x.com/jobs/1/application?utm=a') === 'https://x.com/jobs/1',
  '/application + query string both stripped (dedupes to clean url)');
check(normalizeUrl('https://x.com/jobs/1/application/?utm=a') === 'https://x.com/jobs/1',
  '/application/ + trailing slash + query all stripped');
// Lever exposes the apply variant as `.../apply` (Ashby/Greenhouse use
// `/application`). It must collapse to the same bare key, or the apply URL is
// re-added as a duplicate row. The strip is segment-anchored: a company slug
// that merely STARTS with "apply" (jobs.lever.co/applydigital/…) is NOT touched.
check(normalizeUrl('https://jobs.lever.co/acme/29bda415-3896-45d3/apply') === 'https://jobs.lever.co/acme/29bda415-3896-45d3',
  'strips trailing /apply (Lever)');
check(normalizeUrl('https://jobs.lever.co/acme/29bda415-3896-45d3/apply?utm=x') === 'https://jobs.lever.co/acme/29bda415-3896-45d3',
  '/apply + query string both stripped (dedupes to clean url)');
check(normalizeUrl('https://jobs.lever.co/applyworks/be70d3cb-2d5e-4b59') === 'https://jobs.lever.co/applyworks/be70d3cb-2d5e-4b59',
  'does NOT strip "apply" inside a company slug that merely starts with it');
check(normalizeUrl('https://apply.workable.com/northwind/j/BA4D0137BF/') === 'https://apply.workable.com/northwind/j/BA4D0137BF',
  'does NOT strip the apply.workable.com host (apply only in hostname)');

// A Greenhouse job id is a globally-unique posting identity, so any URL that
// carries one canonicalizes to a single `gh:{id}` key — collapsing the branded
// (?gh_jid=N) and raw-board (greenhouse.io/.../jobs/N) forms of ONE requisition
// that share no host or path (JD #900001/#900002 dupe, 2030-07-30). The id must
// survive tracking params and apply segments, and two different ids must NOT
// collapse (the shared-path-proxy audit, 2030-07-15).
check(normalizeUrl('https://contoso.com/company/careers/open-positions/job?gh_jid=4001001001') === 'gh:4001001001',
  'a gh_jid URL canonicalizes to its gh:{id} key');
check(normalizeUrl('https://contoso.com/company/careers/open-positions/job?gh_jid=1111') !==
      normalizeUrl('https://contoso.com/company/careers/open-positions/job?gh_jid=2222'),
  'two different gh_jid values do NOT collapse to the same dedup key');
check(normalizeUrl('https://northwind.com/job?gh_jid=4002002002&utm_source=indeed&utm_medium=cpc') === 'gh:4002002002',
  'strips utm_* tracking params while resolving the gh id');
check(normalizeUrl('https://www.acme.com/careers?utm_source=x&gh_jid=4003003003') === 'gh:4003003003',
  'resolves gh_jid regardless of its position in the query string');
check(normalizeUrl('https://x.com/jobs/1/application?gh_jid=555') === 'gh:555',
  'apply/application segments do not affect the resolved gh id');
check(normalizeUrl('https://x.com/jobs/1/apply?gh_jid=555') === 'gh:555',
  'strips /apply segment; gh id still resolves');
// A raw greenhouse.io board bakes the id into the PATH; it resolves to the SAME
// key as the branded page, whether or not a redundant gh_jid param rides along.
check(normalizeUrl('https://boards.greenhouse.io/exampleco/jobs/5550001?gh_jid=5550001') === 'gh:5550001',
  'raw greenhouse board path resolves to the same gh:{id} key');
check(normalizeUrl('https://boards.greenhouse.io/exampleco/jobs/5550001') === 'gh:5550001',
  'raw greenhouse board path resolves even with no gh_jid param present');
// Non-identifying query strings with no gh_jid still fully strip, unaffected
// by the new allowlist logic.
check(normalizeUrl('https://x.com/jobs/1?utm_source=a&utm_medium=b') === 'https://x.com/jobs/1',
  'non-identifying query params still strip completely (no gh_jid present)');

// ── normalizeForMatch ─────────────────────────────────────────────────────────
check(normalizeForMatch('Head of Applied AI') === 'head applied ai',
  'lowercases and drops " of "');
check(normalizeForMatch('Engineer (Backend), Remote') === 'engineer backend remote',
  'strips parens and commas');
check(normalizeForMatch('Sales & Marketing') === 'sales marketing',
  'drops " & "');
check(normalizeForMatch('') === '', 'empty stays empty');
// Spelled-out "Vice President" folds to "vp" so one "VP of X" positive covers
// both forms (a past audit: a spelled-out "Vice President" posting was
// invisible to the "VP of Data & Insights" positive).
check(normalizeForMatch('Vice President, Data & Insights') === 'vp data insights',
  '"Vice President" folds to "vp"');
check(normalizeForMatch('Vice-President of Analytics') === 'vp analytics',
  'hyphenated "Vice-President" folds to "vp"');
check(normalizeForMatch('VP of Data & Insights') === 'vp data insights',
  'abbreviated VP form normalizes identically');
check(normalizeForMatch('Executive Vice President, Sales') === 'executive vp sales',
  'EVP spelled-out form folds without clobbering the prefix');

// ── buildTitleFilter (positive/negative gate) ─────────────────────────────────
const f = buildTitleFilter({ positive: ['engineer', 'developer'], negative: ['intern', 'junior'] });
check(f('Senior Software Engineer') === true, 'matches a positive keyword');
check(f('Backend Developer') === true, 'matches an alternate positive keyword');
check(f('Engineering Intern') === false, 'negative keyword excludes even with positive');
check(f('Product Manager') === false, 'no positive keyword excludes');

// Empty positive list means "match everything not negated".
const openFilter = buildTitleFilter({ positive: [], negative: ['intern'] });
check(openFilter('Anything At All') === true, 'empty positive list passes non-negated titles');
check(openFilter('Summer Intern') === false, 'empty positive list still applies negatives');

// Undefined filter config should not throw and should pass everything.
const noFilter = buildTitleFilter(undefined);
check(noFilter('Any Title') === true, 'undefined filter config passes everything');

// Negative keywords match WHOLE tokens, not fragments inside unrelated words.
// Regression: substring matching silently dropped real, relevant postings —
// "hr" hit "Anthropic"/"Threat", "java" hit "JavaScript", "engineer" hit
// "Engineering". These must now PASS, while real standalone tokens still drop.
const wb = buildTitleFilter({ positive: ['director', 'analyst'], negative: ['hr', 'java', 'engineer'] });
check(wb('Anthropic Data Analyst') === true, 'negative "hr" does not drop "Anthropic" (ant-hr-opic)');
check(wb('Threat Intelligence Analyst') === true, 'negative "hr" does not drop "Threat" (t-hr-eat)');
check(wb('Director of JavaScript Analytics') === true, 'negative "java" does not drop "JavaScript"');
check(wb('Director, Reliability Engineering') === true, 'negative "engineer" does not drop "Engineering"');
check(wb('HR Director') === false, 'negative "hr" still drops a standalone "HR" token');
check(wb('Java Director') === false, 'negative "java" still drops a standalone "Java" token');

// ── buildTitleFilter (MATRIX path) ────────────────────────────────────────────
// The declarative function x seniority matrix replaces the ~200-line hand-listed
// positive block. functions_bare pass at any level; functions_ranked need a
// seniority word adjacent (either order, optional modifier between). Validated
// against a large corpus of scanned titles: no coverage lost, previously
// missed roles recovered. When a matrix is present the flat positive list is IGNORED.
const mf = buildTitleFilter({
  matrix: {
    seniority: ['director', 'vp', 'manager', 'head'],
    modifiers: ['global'],
    functions_bare: ['revenue operations', 'revops'],
    functions_ranked: ['analytics', 'sales enablement'],
  },
  negative: ['intern', 'engineer'],
});
check(mf('Revenue Operations') === true, 'matrix: bare function passes with no seniority word');
check(mf('Revenue Operations Manager') === true, 'matrix: bare function passes at Manager level');
check(mf('Analytics') === false, 'matrix: ranked function alone (no seniority) is rejected');
check(mf('Director of Analytics') === true, 'matrix: ranked function passes with adjacent seniority (sen-fn order)');
check(mf('Analytics Director') === true, 'matrix: ranked function passes in trailing order (fn-sen) the old list missed');
check(mf('Director, Global Sales Enablement') === true, 'matrix: optional modifier is allowed between seniority and function');
check(mf('Director of Marketing') === false, 'matrix: a seniority with an unlisted function is rejected');

// ── buildTitleFilter: "Associate Director" is director-tier, not junior ────────
// The "associate" IC-negative was vetoing real "Associate Director"
// roles (a past audit). promoteSeniorCompounds drops "associate"
// when it directly precedes a seniority word, so the compound is judged by its
// real rank; a standalone "Associate" is still blocked.
const af = buildTitleFilter({
  matrix: {
    seniority: ['director', 'vp', 'manager', 'head'],
    functions_bare: ['revenue operations', 'revops'],
    functions_ranked: ['analytics'],
  },
  negative: ['associate', 'intern'],
});
check(af('Associate Director, Revenue Operations') === true, 'matrix: "Associate Director" passes (director-tier, not the associate negative)');
check(af('Associate VP, RevOps') === true, 'matrix: "Associate VP" is promoted past the associate negative');
check(af('Associate Director of Analytics') === true, 'matrix: Associate Director + ranked function passes');
check(af('Associate') === false, 'matrix: a standalone "Associate" is still blocked');
check(af('Associate Coordinator, Revenue Operations') === false, 'matrix: "Associate" before a non-seniority word is still blocked');
check(mf('Analytics Engineer') === false, 'matrix: whole-token negative still excludes');
check(mf('Director of Analytics (Intern)') === false, 'matrix: negative wins even when seniority+function match');
// Matrix takes precedence over any flat positive list on the same config.
const mfWins = buildTitleFilter({
  matrix: { seniority: ['director'], functions_bare: ['revenue operations'], functions_ranked: [] },
  positive: ['coordinator'], negative: [],
});
check(mfWins('Marketing Coordinator') === false, 'matrix present: flat positive list is ignored (matrix wins)');

// expandTitleMatrix contract: null without a matrix, and cached by identity.
check(expandTitleMatrix(undefined) === null, 'expandTitleMatrix returns null when no matrix configured');
const sharedMatrix = { seniority: ['vp'], functions_ranked: ['analytics'] };
check(expandTitleMatrix(sharedMatrix) === expandTitleMatrix(sharedMatrix), 'expandTitleMatrix caches by matrix identity');

// scoreOffer density works off the matrix functions when a matrix is configured.
const mtf = { matrix: { seniority: ['director', 'vp'], functions_bare: ['revenue operations'], functions_ranked: ['analytics'] }, seniority_boost: ['director', 'vp'] };
check(scoreOffer({ title: 'VP of Revenue Analytics' }, mtf) > scoreOffer({ title: 'Marketing Coordinator' }, mtf),
  'matrix scoreOffer: on-target title outranks off-target');
check(scoreOffer({ title: 'Marketing Coordinator' }, mtf) === 0, 'matrix scoreOffer: no function match scores 0');

// ── scoreOffer (best-fit ranking) ─────────────────────────────────────────────
// Drives the order scan.mjs writes pipeline.md, so the dashboard's batch
// evaluation scores the best matches first. postedAt omitted = no recency term,
// keeping these assertions deterministic.
const tf = { positive: ['AI', 'Platform Engineer', 'Product Manager'], seniority_boost: ['Senior', 'Staff', 'Director'] };
check(scoreOffer({ title: 'Senior AI Platform Engineer' }, tf) > scoreOffer({ title: 'Marketing Coordinator' }, tf),
  'a strong title outranks an off-target one');
check(scoreOffer({ title: 'Staff AI Engineer' }, tf) > scoreOffer({ title: 'AI Engineer' }, tf),
  'seniority boost lifts an otherwise-equal title');
check(scoreOffer({ title: 'Marketing Coordinator' }, tf) === 0,
  'no positive-keyword match scores 0');
check(scoreOffer({ title: '' }, tf) === 0 && scoreOffer({}, tf) === 0,
  'empty / missing title scores 0 (no throw)');
// Recency adds on top of the same title (fresh > old), proving the date term applies.
check(scoreOffer({ title: 'AI Product Manager', postedAt: new Date().toISOString() }, tf) >
      scoreOffer({ title: 'AI Product Manager', postedAt: '2000-01-01T00:00:00Z' }, tf),
  'a fresh posting outranks an identical stale one');

// ── buildLocationFilter (geo gate) ─────────────────────────────────────────────
// Mirrors the shape of portals.yml's title_filter.location_policy, trimmed to
// the entries these tests exercise.
const locPolicy = {
  location_policy: {
    home: { lat: 32.7767, lon: -96.7970, commute_radius_miles: 50 },
    hard_no: ['new york', 'san francisco', 'chicago'],
    dfw_core: ['dallas', 'fort worth', 'dfw'],
    metro_allow: ['plano', 'frisco'],
    hybrid_remote_only: ['austin'],
    tx_city_coords: [
      { name: 'waco', lat: 31.5493, lon: -97.1467 },      // ~87mi, outside radius
      { name: 'denton', lat: 33.2148, lon: -97.1331 },    // ~36mi, inside radius
    ],
  },
};
const lf = buildLocationFilter(locPolicy);

check(lf('') === true, 'empty location passes (unknown)');
check(lf(undefined) === true, 'undefined location passes (unknown)');

// Regression (audit 2026-07-15): a bare arrangement word, a country-only
// string, or a Workday "N Locations" placeholder names no city at all, so it
// must be treated as UNKNOWN and passed through to eval — not blocked.
check(lf('Hybrid') === true, 'bare "Hybrid" with no city passes as unknown');
check(lf('Remote') === true, 'bare "Remote" with no city passes as unknown');
check(lf('Onsite') === true, 'bare "Onsite" with no city passes as unknown');
check(lf('United States') === true, 'country-only "United States" passes as unknown');
check(lf('Canada/US') === true, '"Canada/US" combo passes as unknown');
check(lf('US') === true, 'bare "US" abbreviation passes as unknown');
check(lf('2 Locations') === true, 'Workday "2 Locations" placeholder passes as unknown');
check(lf('3 Locations') === true, 'Workday "3 Locations" placeholder passes as unknown');
check(lf('Multiple Locations') === true, 'Workday "Multiple Locations" placeholder passes as unknown');
check(lf('Various Locations') === true, '"Various Locations" placeholder passes as unknown');
check(lf('Several Locations') === true, '"Several Locations" placeholder passes as unknown');
check(lf('Multiple Cities') === true, '"Multiple Cities" placeholder passes as unknown');
check(lf('Various') === true, 'bare "Various" placeholder passes as unknown');
// The placeholder strip only fires on a qualifier token, so a real city that
// merely contains "city"/"cities" is NOT stripped and still blocks (non-TX).
check(lf('Kansas City, MO') === false, '"Kansas City" is not a placeholder — real non-TX city still blocks');
check(lf('Twin Cities, MN') === false, '"Twin Cities" is not a placeholder — real non-TX metro still blocks');

// A hard-no city named ALONGSIDE noise must still block — the fix only widens
// city-LESS strings, it never weakens a named-city block. Cover BOTH strip
// families: the arrangement-word strip AND the country strip (the country
// regexes are the new code, and a hard-no city + "United States" is the most
// realistic ATS string that must stay blocked — a greedier country regex that
// swallowed the city would silently re-open the bug in reverse).
check(lf('Hybrid - Chicago, IL') === false, 'hybrid role naming a hard-no city still blocks');
check(lf('San Francisco, CA') === false, 'onsite hard-no city still blocks');
check(lf('New York, United States') === false, 'hard-no city + country string still blocks (country-strip path)');
check(lf('San Francisco, United States') === false, 'hard-no city + country string still blocks (country-strip path)');
check(lf('San Francisco, CA; Remote') === true, 'hard-no city WITH a remote signal still passes (unchanged)');
// A NAMED non-TX city + arrangement word must still block: only a case that (a)
// runs the strip and (b) names a city that must survive can catch the strip
// eating a real city token. Hybrid does not rescue a non-TX city under rule 11.
check(lf('Denver, CO (Hybrid)') === false, 'named non-TX city + hybrid still blocks (over-strip guard)');

// Pre-existing DFW/metro/Austin/TX-radius/non-TX behavior must survive the change.
check(lf('Dallas, TX') === true, 'DFW core passes onsite');
check(lf('Plano, TX') === true, 'DFW metro suburb passes onsite');
check(lf('Austin, TX') === false, 'Austin onsite still blocks');
check(lf('Austin, TX (Hybrid)') === true, 'Austin hybrid still passes');
check(lf('Denton, TX') === true, 'TX city within commute radius passes onsite');
check(lf('Waco, TX') === false, 'TX city outside commute radius blocks onsite');
check(lf('Waco, TX (Remote)') === true, 'TX city outside commute radius passes remote');
check(lf('Denver, CO') === false, 'named non-TX city with no remote signal still blocks');
check(lf('Denver, CO (Remote)') === true, 'named non-TX city with remote signal still passes');

// Structured ATS metadata and role-level body assertions close three remote
// leaks: boilerplate body mentions, hybrid/onsite arrangements presented as
// remote, and remote roles scoped to a foreign country or title region.
const remoteLf = buildLocationFilter({
  location_policy: {
    ...locPolicy.location_policy,
    hard_no: [],
  },
});

check(remoteLf(
  'Springfield, Illinois, United States',
  '<p>Zorblax Widgetry builds widgets in Springfield, IL. Certain roles &mdash; for instance field installers or other remote positions &mdash; may follow their own schedule.</p>',
  { title: 'Zorblax Widgetry Revenue Systems Lead' },
) === false, 'body boilerplate about certain remote roles does not rescue an onsite role');
check(remoteLf(
  'Mountain View, CA, USA',
  'Quennox Ratchet Works pay bands vary by city; if the role can be performed remote, ask about the band for yours.',
  { title: 'Quennox Ratchet Works Insights Program Lead' },
) === false, 'conditional body language does not assert that this role is remote');
check(remoteLf('New York City', 'remote Hybrid ...', {
  workplace: 'hybrid', countries: ['united states'], title: 'Zorblax Widgetry Alliances Director',
}) === false, 'structured hybrid outside the home region blocks even when body text says remote');
check(remoteLf('London, UK', '', {
  workplace: 'hybrid', countries: ['united kingdom'], title: 'Quennox Ratchet Works Partner Lead, Southern Europe',
}) === false, 'foreign structured country blocks a hybrid role');
check(remoteLf('Singapore, remote', '', {
  workplace: 'remote', countries: ['singapore', 'australia'], title: 'Zorblax Widgetry Launch Lead, APAC',
}) === false, 'foreign-only structured countries block a remote role');
check(remoteLf('Remote', '', { title: 'Zorblax Widgetry Planning Director EMEA' }) === false,
  'foreign title region blocks a nominally remote role');
check(remoteLf('Berlin, Germany (Remote)', '') === false,
  'foreign marker in an unstructured location blocks a nominally remote role');

check(remoteLf('Remote, USA', '') === true, 'explicit remote USA location passes');
check(remoteLf('Chicago, IL', 'Zorblax Widgetry staff are 100% remote. Hybrid desks exist at the Springfield workshop.') === true,
  'role-level 100% remote body assertion passes despite a later hybrid option');
check(remoteLf('San Francisco, CA', 'Quennox Ratchet Works is remote-first. Unless otherwise specified, each job can be performed remotely within the US.') === true,
  'remote-first company policy and unless-otherwise exception pass');
check(remoteLf('San Francisco, CA', 'This role is fully remote within the United States.') === true,
  'explicit this-role remote assertion passes');
check(remoteLf('San Francisco, CA; Remote', '') === true, 'short location remote signal still passes');
check(remoteLf('Canada/US', '') === true, 'Canada/US remains a cityless pass');
check(remoteLf('London or Remote US', '') === true, 'foreign marker with an explicit US token passes');
check(remoteLf('Remote', '', {
  workplace: 'remote', countries: ['united states', 'united kingdom'],
}) === true, 'one allowed structured country is enough to pass');
check(remoteLf('Remote', '', { title: 'Quennox Ratchet Works Planning VP, North America and EMEA' }) === true,
  'US title scope overrides a foreign title-region term');
check(remoteLf('Indianapolis, Indiana (Remote)', '') === true,
  'whole-word foreign matching does not mistake Indiana for India');
check(remoteLf('Remote', '', { title: 'Zorblax Widgetry Planning Director, Duke Street Office' }) === true,
  'whole-word title matching does not mistake Duke for UK');
check(remoteLf('San Francisco, CA', 'This role is fully remote within the US.', {
  workplace: 'onsite', countries: ['united states'],
}) === false, 'structured onsite never gains a remote signal from the body');

// Several ATS feeds use "distributed" / "home based" as
// short-location synonyms for remote. They must also collapse in the city-less
// residual so a bare arrangement label never looks like an out-of-region city.
check(remoteLf('Distributed', '') === true, 'bare Distributed location passes as remote and city-less');
check(remoteLf('Distributed; Hybrid', '') === true, 'Distributed plus Hybrid location passes as remote and city-less');
check(remoteLf('Home Based: Americas or EMEA', '') === true,
  'Home Based location passes when Americas and EMEA scopes are both listed');
check(remoteLf('Home-based - North America', '') === true,
  'hyphenated Home-based location passes as a remote signal');

// Full state names and the common US-region labels must override an otherwise
// foreign-looking token before normal geo policy resumes.
const fullStateNames = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado',
  'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho',
  'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine',
  'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi',
  'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
  'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
  'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia',
  'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
];
for (const state of fullStateNames) {
  check(remoteLf(`Remote - ${state}; EMEA`, '') === true,
    `full US state name ${state} overrides a foreign location marker`);
}
check(remoteLf('Remote - District of Columbia; EMEA', '') === true,
  'District of Columbia is recognized as a US location token');
check(remoteLf('Albuquerque, New Mexico (Remote)', '') === true,
  'New Mexico is not mistaken for the foreign Mexico marker');
check(remoteLf.explain('Dublin, California', '').rule === 'out_of_region_block',
  'Dublin, California reaches normal US geo policy instead of a foreign-location block');
check(remoteLf('Paris, Texas', '') === true,
  'Paris, Texas reaches the configured Texas policy without a state abbreviation');
check(remoteLf('Remote - North America; EMEA', '') === true,
  'North America overrides a foreign location marker');
check(remoteLf('Remote - AMER; EMEA', '') === true,
  'AMER overrides a foreign location marker');
check(remoteLf('Mexico City, Mexico', '') === false,
  'Mexico City, Mexico remains blocked as a foreign location');

// Explicit role-level body assertions found in the audit. Keep these grounded
// in an out-of-region location so each pass depends on the body assertion.
for (const body of [
  'Zorblax Widgetry hubs in Springfield and Riverside, OR Remote US',
  'Zorblax Widgetry hubs in Springfield and Riverside, OR Remote (US)',
  'Zorblax Widgetry hubs in Springfield and Riverside, OR Remote within the US',
]) {
  check(remoteLf('New York, NY', body) === true, `office list remote alternative passes: ${body}`);
}
for (const body of [
  'Quennox Ratchet Works contract, remote, US or Canada',
  'Quennox Ratchet Works contract, remote, United States or Canada',
  'Quennox Ratchet Works contract, remote US or Canada',
]) {
  check(remoteLf('New York, NY', body) === true, `explicit remote US scope passes: ${body}`);
}
check(remoteLf('New York, NY', 'Zorblax Widgetry hubs plus select remote seats') === true,
  'Select Remote body assertion passes');
for (const body of [
  'Work from our office, or remotely',
  'This position can be performed in office or remotely',
  'Choose to work on-site or remotely',
]) {
  check(remoteLf('New York, NY', body) === true, `office-or-remote body assertion passes: ${body}`);
}
check(remoteLf('New York, NY', 'Remote is an option') === true,
  'Remote is an option body assertion passes');
check(remoteLf('New York, NY', 'Prefer the workshop? If not, remote is always an option at Zorblax Widgetry') === true,
  'comma-delimited fallback keeps remote is always an option affirmative');

// Nearby remote vocabulary must not become a role-level assertion.
for (const body of [
  'Quennox Ratchet Works will not consider remote applicants',
  'Zorblax Widgetry does not offer remote-only jobs',
  'Quennox staff are in the workshop most days, with some remote flexibility',
  'Zorblax Widgetry runs a hybrid model mixing remote work and workshop days',
  'Quennox Ratchet Works has a remote friendly culture',
  'scammers may pose as Zorblax Widgetry recruiters over remote chat',
]) {
  check(remoteLf('New York, NY', body) === false, `non-assertive remote body remains blocked: ${body}`);
}

// A policy with no home block must NOT fall back to some hardcoded town: there
// is no origin to measure from, so the radius math is skipped and TX cities
// pass through to eval (rule 7's unknown-city path). Guards against a default
// coordinate pair creeping back in and silently measuring every commute from
// the wrong place. Non-TX behavior is unaffected (rules 10-11 need no origin).
const noHome = buildLocationFilter({
  location_policy: {
    hard_no: ['new york'],
    dfw_core: ['dallas'],
    tx_city_coords: [{ name: 'waco', lat: 31.5493, lon: -97.1467 }],
  },
});
check(noHome('Waco, TX') === true, 'no home configured: TX city passes through to eval, not judged by a default origin');
check(noHome('Dallas, TX') === true, 'no home configured: dfw_core list still passes (no coords needed)');
check(noHome('New York, NY') === false, 'no home configured: hard_no still blocks (no coords needed)');
check(noHome('Denver, CO') === false, 'no home configured: non-TX with no remote signal still blocks');

// ── Region is configurable, not hardcoded to Texas (fix 2026-07-21) ───────────
// Rules 7-11 used to test a literal 'texas'/' tx' token, so a user anywhere else
// got no radius math and a rule-11 block on everything not spelled out by name —
// including their own home city. Silent near-zero scans, no error, no counter.
const ohio = buildLocationFilter({
  location_policy: {
    home: { lat: 39.9612, lon: -82.9988, commute_radius_miles: 50 },  // Columbus
    home_region: ['ohio', ' oh', ', oh'],
    hard_no: ['new york'],
    home_core: ['columbus'],
    metro_allow: ['dublin', 'westerville'],
    flexible_only: ['cleveland'],
    region_city_coords: [
      { name: 'springfield', lat: 39.9242, lon: -83.8088 },  // ~44mi, inside
      { name: 'toledo',      lat: 41.6528, lon: -83.5379 },  // ~120mi, outside
    ],
  },
});
check(ohio('Columbus, OH') === true,           'generic region: home core passes onsite');
check(ohio('Dublin, OH') === true,             'generic region: metro suburb passes onsite');
check(ohio('Springfield, OH') === true,        'generic region: in-region city within radius passes onsite');
check(ohio('Toledo, OH') === false,            'generic region: in-region city outside radius blocks onsite');
check(ohio('Toledo, OH (Remote)') === true,    'generic region: in-region city outside radius passes remote');
check(ohio('Cleveland, OH') === false,         'generic region: flexible_only city blocks onsite');
check(ohio('Cleveland, OH (Hybrid)') === true, 'generic region: flexible_only city passes hybrid');
check(ohio('Denver, CO') === false,            'generic region: out-of-region blocks with no remote signal');
check(ohio('Denver, CO (Remote)') === true,    'generic region: out-of-region passes remote');
check(ohio('New York, NY') === false,          'generic region: hard_no still blocks');
// The bug in one line: under the old hardcoded test this was FALSE, because an
// Ohio address is not Texas and rule 11 blocked it.
check(ohio('Dallas, TX') === false,            'generic region: Texas is out-of-region for an Ohio user');

// Legacy Texas key names keep working untouched, so an existing portals.yml does
// not need to be rewritten and a filter the user already tuned is not silently
// widened underneath them.
const legacy = buildLocationFilter({
  location_policy: {
    home: { lat: 32.7767, lon: -96.7970, commute_radius_miles: 50 },
    dfw_core: ['dallas'],
    hybrid_remote_only: ['austin'],
    tx_city_coords: [{ name: 'denton', lat: 33.2148, lon: -97.1331 }],
  },
});
check(legacy('Dallas, TX') === true,        'legacy keys: dfw_core still passes');
check(legacy('Denton, TX') === true,        'legacy keys: tx_city_coords radius math still runs');
check(legacy('Austin, TX') === false,       'legacy keys: hybrid_remote_only still blocks onsite');
check(legacy('Denver, CO') === false,       'legacy keys: implied TX region still blocks out-of-region onsite');

// A region-less policy must NOT block the world. This is the fail-open case:
// with no home_region and no legacy TX keys there is no origin, so rule 11 stands
// down and eval makes the call. Blocking here would reject the user's own city.
const noRegion = buildLocationFilter({
  location_policy: {
    hard_no: ['new york'],
    metro_allow: ['plano'],
  },
});
check(noRegion('Denver, CO') === true,      'no region configured: out-of-region onsite passes to eval, not blocked');
check(noRegion('Columbus, OH') === true,    'no region configured: any real city passes to eval');
check(noRegion('Plano, TX') === true,       'no region configured: metro_allow still passes');
check(noRegion('New York, NY') === false,   'no region configured: hard_no still blocks (needs no origin)');

// ── proximity matching (added later) ────────────────────────────────────
// Strict literal adjacency required the seniority word to touch the function
// phrase, so real 3.3+ roles were dropped whenever a qualifier sat between them.
// An audit found many strong self-sourced roles rejected by the filter.
const prox = buildTitleFilter({
  matrix: {
    seniority: ['manager', 'sr manager', 'director', 'sr director', 'senior director', 'vp'],
    modifiers: ['global'],
    functions_bare: ['revenue operations'],
    functions_ranked: ['analytics', 'revenue strategy', 'sales strategy', 'strategy operations', 'pipeline strategy'],
  },
  negative: ['Representative', 'Intern'],
});
// Fixture titles are invented. A real posting title is traceable back to an
// employer, and this file is tracked in a public repo.
check(prox('Revenue Strategy & Forecasting, Sr. Manager') === true,
  'proximity: seniority separated from the function by one word still matches');
check(prox('Senior Director, Sales Platform Strategy & Modernization') === true,
  'proximity: a qualifier inside the function phrase ("Sales Platform Strategy") still matches');
check(prox('Sr. Director, Enablement, Strategy & Channel Operations') === true,
  'proximity: interleaved function words ("Strategy & Channel Operations") still match');
check(prox('Sr. Director, Pipeline Strategy & Field Analytics') === true,
  'proximity: a two-function title the scanner silently dropped now matches');
check(prox('Director of Analytics') === true,
  'proximity: plain adjacent titles keep matching (no regression)');
check(prox('Analytics Director') === true,
  'proximity: trailing-seniority order keeps matching');
check(prox('Analytics Representative') === false,
  'proximity: negatives still win over a proximity match');
check(prox('Director of Engineering, Infrastructure') === false,
  'proximity: no ranked function present means no match');

// The window is bounded: a seniority word and a function at opposite ends of a
// long unrelated title must NOT pair up.
check(prox('Director of Facilities, Janitorial Services and Grounds Analytics') === false,
  'proximity: far-apart seniority and function do not pair (window is bounded)');

// findLooseRun / matchesRankedProximity are exported for direct coverage.
check(JSON.stringify(findLooseRun(['a', 'b', 'c'], ['a', 'c'], 1)) === '[0,2]',
  'findLooseRun: spans one filler token');
check(findLooseRun(['a', 'b', 'c', 'd'], ['a', 'd'], 1) === null,
  'findLooseRun: refuses a gap larger than maxGap');
check(findLooseRun(['a', 'b'], ['a', 'b'], 0)[1] === 1,
  'findLooseRun: exact adjacency with maxGap 0');
check(findLooseRun(['x'], [], 1) === null, 'findLooseRun: empty phrase returns null');
const proxMatrix = expandTitleMatrix({ seniority: ['director'], functions_ranked: ['analytics'] });
check(matchesRankedProximity(['director', 'of', 'analytics'], proxMatrix) === true,
  'matchesRankedProximity: matches across a filler token');
check(matchesRankedProximity(['analytics'], proxMatrix) === false,
  'matchesRankedProximity: a ranked function alone never matches');
check(matchesRankedProximity(['director'], proxMatrix) === false,
  'matchesRankedProximity: a seniority word alone never matches');

// ── buildTitleFilter: seniority + function forms match WHOLE words ────────────
// A plain substring let a short ranked function ("zx") match the start of an
// unrelated word, so unrelated roles reached evaluation.
const ww = buildTitleFilter({
  matrix: {
    seniority: ['director', 'manager', 'lead'],
    functions_bare: ['sprocket operations'],
    functions_ranked: ['zx', 'widget intelligence', 'ratchetry'],
  },
  negative: ['intern'],
});
check(ww('Manager, Zxylophone Tuning') === false, 'whole words: "manager zx" does not match a word that starts with zx');
check(ww('Lead Zxenologist') === false, 'whole words: "lead zx" does not match a word that starts with zx');
check(ww('Director, Widget Intelligence') === true, 'whole words: a multi-word ranked function still passes');
check(ww('Director, ZX') === true, 'whole words: the short form still passes as a whole word');
check(ww('Director, Ratchetry.') === true, 'whole words: trailing punctuation does not block a match');
check(containsWholePhrase('manager zx', 'manager zx') === true, 'containsWholePhrase: exact text matches');
check(containsWholePhrase('senior manager zx team', 'manager zx') === true, 'containsWholePhrase: bounded by spaces matches');
check(containsWholePhrase('manager zxylophone', 'manager zx') === false, 'containsWholePhrase: a letter after the phrase rejects');
check(containsWholePhrase('xmanager zx', 'manager zx') === false, 'containsWholePhrase: a letter before the phrase rejects');
check(containsWholePhrase('manager zx.', 'manager zx') === true, 'containsWholePhrase: punctuation after the phrase matches');
check(containsWholePhrase('manager zxylophone manager zx', 'manager zx') === true, 'containsWholePhrase: a later bounded hit is found');
check(containsWholePhrase('anything', '') === false, 'containsWholePhrase: an empty phrase never matches');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
