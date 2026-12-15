#!/usr/bin/env node
/**
 * compute-scores.mjs — the deterministic step that turns an evaluation's
 * per-dimension ratings into the headline score.
 *
 * This is the "code computes the headline" half of the scoring redesign. The eval
 * model rates each dimension 0-5 with evidence (the keyed globalScore array); this
 * script derives the headline via lib/score.mjs and stamps it into the report as
 * `score` + `scoreSource: "derived"` + `scoreBasis` (the audit trail). The model
 * never authors the number, so it can never disagree with its own breakdown.
 *
 * A report with no KEYED dimensions (every historical report, which used unkeyed
 * labels) is left completely untouched and read as legacy: we never silently
 * recompute a number that was authored under the old rubric.
 *
 * Usage:
 *   node compute-scores.mjs reports/123-foo-2026-07-23.md            # dry run (default)
 *   node compute-scores.mjs reports/123-foo-2026-07-23.md --apply    # write the fields
 *   node compute-scores.mjs --all [--apply]                          # every derivable report
 *   node compute-scores.mjs reports/123-foo.md --print-score         # print only the number
 *
 * Dry run is the default (prints what would change, writes nothing), matching the
 * data-safety discipline in this repo. The report body below the frontmatter is
 * preserved exactly; only the JSON frontmatter is rewritten.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { hasV1Frontmatter, parseV1 } from './dashboard-web/server/v1-loader.mjs';
import { deriveScore, loadScoringWeights, SCORE_DIMENSIONS, applyLevelFloor, leadTitle, DEFAULT_MINIMUM_LEVEL, compCeiling, buildDepthCeiling, locationCeiling, levelCeiling, northStarRating, SCORER_VERSION } from './lib/score.mjs';
import { CEILING_BASIS_REQUIRED_SINCE } from './verify-ceiling-basis.mjs';

const round1 = (n) => Math.round(n * 10) / 10;

// Returns a copy of the frontmatter with scorerVersion set right after `score`. It goes early, not at the end, so it
// sits inside the 48,000 bytes the dashboard reads of a report header, and the position is the same on every run, so
// re-deriving a stamped report rewrites nothing.
export function withScorerVersion(data, version = SCORER_VERSION) {
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === 'scorerVersion') continue;
    out[key] = value;
    if (key === 'score') out.scorerVersion = version;
  }
  if (!('scorerVersion' in out)) out.scorerVersion = version;
  return out;
}

// Pure core: given a report's markdown, return the derivation outcome and (when
// derivable) the rewritten markdown. No file I/O, so it is unit-tested directly.
//   reason: 'not-v1' | 'no-keyed-dims' | 'not-derivable' | 'ok'
export function deriveReportScore(md, { weights, redFlagPenalty, minimumLevel, compMinimum, compFloorCeiling, northStarTiers, northStarRatings, subManagerCeiling, nonManagementTitles, buildDepthCeilings, locationCeilings } = {}) {
  if (!hasV1Frontmatter(md)) return { ok: false, reason: 'not-v1' };
  let parsed;
  try { parsed = parseV1(md); } catch { return { ok: false, reason: 'not-v1' }; }
  const { data, body } = parsed;
  const gs = Array.isArray(data.globalScore) ? data.globalScore : [];
  const keyed = new Set(SCORE_DIMENSIONS.map(s => s.key));
  // Only NEW-style reports carry keyed positive dimensions. Legacy labels have no
  // key, so this leaves every historical report untouched (implicit legacy).
  const hasKeyed = gs.some(d => d && typeof d.key === 'string' && keyed.has(d.key));
  if (!hasKeyed) return { ok: false, reason: 'no-keyed-dims', score: data.score ?? null };

  // Level-match policy: a Manager-or-above JD title is a FULL level match, never a
  // downlevel (scope is open from Manager up). Floor the level dimension BEFORE
  // deriving so no model rating can drag the headline for an in-scope title. The
  // candidate's own title comes from levelMatch/summary; leadTitle() inside
  // applyLevelFloor strips "(reports to Director…)"-style context so a role that
  // merely reports to a Director is not misread as one.
  const detectedLevel = (data.levelMatch && data.levelMatch.jdLevel) || (data.summary && data.summary.seniority) || null;
  const floor = applyLevelFloor(gs, detectedLevel, minimumLevel, nonManagementTitles);
  const nsr = northStarRating(data.northStarArchetype, data.northStarMatch, { tiers: northStarTiers, ratings: northStarRatings });
  const northStarDim = floor.dims.find((d) => d && d.key === 'northStar');
  const northStarApplied = nsr.rating !== null && Boolean(northStarDim);
  const priorNorthStarBasis = data.scoreBasis?.northStar;
  const northStarFrom = priorNorthStarBasis
    && priorNorthStarBasis.archetype === data.northStarArchetype
    && priorNorthStarBasis.match === data.northStarMatch
    && priorNorthStarBasis.to === nsr.rating
    ? priorNorthStarBasis.from
    : (typeof northStarDim?.val === 'number' ? northStarDim.val : null);
  const dimsForScore = northStarApplied
    ? floor.dims.map((d) => d && d.key === 'northStar' ? { ...d, val: nsr.rating, max: 5 } : d)
    : floor.dims;

  // A hard ceiling (a location you will not work, visa you cannot get) caps the
  // headline no matter how well the rest scores. The eval sets it; the code enforces it.
  //
  // EXCEPT for comp. "Is this band below the floor" is arithmetic, and models get
  // the direction wrong (see tests/comp-ceiling.test.mjs). When a report says its
  // cap is a COMP cap, the authored number is discarded and recomputed from
  // compensation.minimum.
  //
  // WHICH cap it is must be declared, never inferred from prose. This first
  // matched /\b(comp|pay|salary|base|band|floor|OTE)\b/ against ceilingReason,
  // which is wrong in both directions: a LOCATION cap whose reason mentions "base
  // pay" would be silently replaced by a comp computation, and an evaluator can
  // steer around the pattern by choosing different words. One did exactly that and
  // said so, which is how this was found. Attribution by substring over free text
  // is the same defect as levelRank matching "Manager" inside "Product Manager".
  //
  // ceilingBasis is the declaration: "comp" | "location" | "level" | "buildDepth"
  // | "requirement" | "other". "comp" and "buildDepth" trigger recomputation,
  // because both are arithmetic over something already in the report: a stated
  // band against the configured floor, and a 0-5 rating against the configured
  // tiers. The rest are judgment and keep the authored number.
  //
  // A current report with a ceiling but no ceilingBasis may be labelled only
  // when exactly one deterministic rating rule reproduces the authored ceiling.
  // Historical reports and ambiguous matches remain untouched.
  let ceiling = typeof data.scoreCeiling === 'number' && Number.isFinite(data.scoreCeiling) ? data.scoreCeiling : null;
  let ceilingSource = ceiling === null ? null : 'authored';
  let basis = typeof data.ceilingBasis === 'string' ? data.ceilingBasis.trim().toLowerCase() : '';
  let inferredBasis = null;
  if (ceiling !== null && !basis && typeof data.date === 'string' && data.date >= CEILING_BASIS_REQUIRED_SINCE) {
    const bd = gs.find((d) => d && d.key === 'buildDepth');
    const loc = dimsForScore.find((d) => d && d.key === 'location');
    const matches = [
      ['builddepth', buildDepthCeiling(bd && (bd.val ?? bd.score), { ceilings: buildDepthCeilings }).ceiling],
      ['location', locationCeiling(loc && (loc.val ?? loc.score), { ceilings: locationCeilings }).ceiling],
      ['level', levelCeiling(detectedLevel, { minimumLevel, nonManagement: nonManagementTitles, ceiling: subManagerCeiling }).ceiling],
    ].filter(([, candidate]) => candidate === ceiling);
    if (matches.length === 1) {
      basis = matches[0][0];
      inferredBasis = basis === 'builddepth' ? 'buildDepth' : basis;
    }
  }
  if (basis === 'comp') {
    // undefined keeps the shipped 2.0 default; null (scoring.comp_floor_ceiling) switches the cap off.
    const cc = compCeiling(data.summary && data.summary.compStated, {
      minimum: compMinimum, ...(compFloorCeiling !== undefined ? { ceiling: compFloorCeiling } : {}),
    });
    ceiling = cc.ceiling;
    ceilingSource = `comp:${cc.reason}`;
  } else if (basis === 'builddepth') {
    const bd = gs.find((d) => d && d.key === 'buildDepth');
    const bc = buildDepthCeiling(bd && (bd.val ?? bd.score), { ceilings: buildDepthCeilings });
    ceiling = bc.ceiling;
    ceilingSource = `buildDepth:${bc.reason}`;
  }
  const loc = dimsForScore.find((d) => d && d.key === 'location');
  const lc = locationCeiling(loc && (loc.val ?? loc.score), { ceilings: locationCeilings });
  if (lc.ceiling !== null && (ceiling === null || lc.ceiling < ceiling)) {
    ceiling = lc.ceiling;
    ceilingSource = `location:${lc.reason}`;
  }
  const lvc = levelCeiling(detectedLevel, { minimumLevel, nonManagement: nonManagementTitles, ceiling: subManagerCeiling });
  if (lvc.ceiling !== null && (ceiling === null || lvc.ceiling < ceiling)) {
    ceiling = lvc.ceiling;
    ceilingSource = `level:${lvc.reason}`;
  }
  const res = deriveScore(dimsForScore, { weights, redFlagPenalty, ceiling });
  if (!res.derivable) return { ok: false, reason: 'not-derivable', score: data.score ?? null };

  const weightedAverage = round1(res.contributions.reduce((a, c) => a + c.points, 0));
  const scoreBasis = {
    weights: res.weightsUsed,          // renormalized weights actually applied
    contributions: res.contributions,  // { key, val, weight, points } — points reconstruct the average
    penalty: res.penalty,
    weightedAverage,
    // Record the level floor when it fired, so the score change is auditable and the
    // drawer can explain why a Manager+ title scores a full 5 on level.
    ...(floor.floored ? { levelFloor: { applied: true, detectedLevel, from: floor.from, to: 5, minimumLevel: minimumLevel || DEFAULT_MINIMUM_LEVEL } } : {}),
    ...(northStarApplied ? { northStar: { archetype: data.northStarArchetype, tier: nsr.tier, match: data.northStarMatch, from: northStarFrom, to: nsr.rating, reason: nsr.reason } } : {}),
    // `uncapped` rides along only when a ceiling exists, because that is the only
    // time it differs from the headline. Without it the drawer prints a formula
    // summing to one number under a headline showing another.
    ...(res.ceiling !== null ? { ceiling: res.ceiling, ceilingApplied: res.ceilingApplied, uncapped: res.uncapped } : {}),
  };
  // When the floor fired, persist the raised level dimension so the report's own
  // breakdown matches the headline (the drawer reads globalScore) and annotate the
  // evidence so the change is self-explaining. Otherwise globalScore is untouched.
  let globalScore = data.globalScore;
  if (floor.floored || northStarApplied) {
    const label = leadTitle(detectedLevel) || String(detectedLevel);
    globalScore = dimsForScore.map((d) => {
      if (d && d.key === 'level') {
        if (!floor.floored) return d;
        const base = typeof d.evidence === 'string' && d.evidence ? d.evidence.trimEnd() + ' ' : '';
        return { ...d, evidence: `${base}[Level floored to 5: "${label}" is at or above the ${minimumLevel || DEFAULT_MINIMUM_LEVEL} minimum — an in-scope title is a full level match, not a downlevel (policy 2026-08-17).]` };
      }
      if (d && d.key === 'northStar' && northStarApplied) {
        const note = `[North star set from the archetype classification: ${data.northStarArchetype} / ${data.northStarMatch}.]`;
        const evidence = typeof d.evidence === 'string' ? d.evidence : '';
        return evidence.includes(note) ? d : { ...d, evidence: `${evidence ? evidence.trimEnd() + ' ' : ''}${note}` };
      }
      return d;
    });
  }
  // Preserve key order: keep score in place, append the new keys. The body is
  // re-emitted byte-for-byte; only the frontmatter JSON is rewritten.
  const newData = withScorerVersion({
    ...data,
    ...(inferredBasis ? { ceilingBasis: inferredBasis, ceilingBasisSource: 'inferred' } : {}),
    globalScore, score: res.score, scoreSource: 'derived', scoreBasis,
  });
  const newMd = `---\n${JSON.stringify(newData, null, 2)}\n---\n${body}`;
  return {
    ok: true, reason: 'ok', score: res.score, prevScore: data.score ?? null,
    changed: newMd !== md, newMd, scoreBasis,
  };
}

// Stamp-only: add scorerVersion to a derived report WITHOUT touching anything else. Safe only when a full re-derive
// under the current scorer would produce exactly the same file plus that one key, so the stamp never moves a score,
// a basis or a rating. Anything else is refused with a reason and left byte-for-byte alone.
//   reason: 'not-v1' | 'no-keyed-dims' | 'not-derivable' | 'not-derived' | 'format-differs' | 'differs'
export function stampScorerVersion(md, opts = {}) {
  const r = deriveReportScore(md, opts);
  if (!r.ok) return { ok: false, reason: r.reason };
  let parsed;
  try { parsed = parseV1(md); } catch { return { ok: false, reason: 'not-v1' }; }
  const { data, body } = parsed;
  if (data.scoreSource !== 'derived') return { ok: false, reason: 'not-derived' };
  if (data.scorerVersion === SCORER_VERSION && r.newMd === md) return { ok: true, stamped: false, newMd: md, score: data.score };
  const render = (d) => `---\n${JSON.stringify(d, null, 2)}\n---\n${body}`;
  // The file must already be in the form this script writes, or a rewrite could change more than the key.
  if (render(withScorerVersion(data, data.scorerVersion || SCORER_VERSION)) !== md && render(data) !== md) return { ok: false, reason: 'format-differs' };
  const stampedMd = render(withScorerVersion(data));
  if (r.newMd !== stampedMd) return { ok: false, reason: 'differs' };
  return { ok: true, stamped: stampedMd !== md, newMd: stampedMd, score: data.score };
}

// ── CLI ──────────────────────────────────────────────────────────────────────
export function writeReportIfChanged(file, originalMd, result, writer = fs.writeFileSync) {
  if (result.newMd === originalMd) return false;
  writer(file, result.newMd);
  return true;
}

function isMain() {
  try { return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; }
}

function listAllReports() {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'reports');
  try { return fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => path.join(dir, f)); }
  catch { return []; }
}

// --stamp-version: add scorerVersion to derived reports whose score already reproduces under the current scorer.
// Prints counts only unless --verbose (a report file name carries a company name).
function runStamp({ targets, apply, verbose, weights }) {
  const counts = { stamped: 0, already: 0, notDerived: 0, refused: 0, unreadable: 0, written: 0 };
  const refusedReasons = {};
  for (const file of targets) {
    let md;
    try { md = fs.readFileSync(file, 'utf8'); } catch { counts.unreadable++; continue; }
    const r = stampScorerVersion(md, weights);
    if (!r.ok) {
      if (['not-v1', 'no-keyed-dims', 'not-derived'].includes(r.reason)) { counts.notDerived++; continue; }
      counts.refused++;
      refusedReasons[r.reason] = (refusedReasons[r.reason] || 0) + 1;
      if (verbose) console.log(`  ✗ ${path.basename(file)}: refused (${r.reason})`);
      continue;
    }
    if (!r.stamped) { counts.already++; continue; }
    counts.stamped++;
    if (verbose) console.log(`  ${apply ? '✓' : '·'} ${path.basename(file)}: ${apply ? 'stamped' : 'would stamp'} ${SCORER_VERSION}`);
    if (apply) {
      try { if (writeReportIfChanged(file, md, r)) counts.written++; }
      catch (e) { console.error(`    ✗ write failed: ${e.message}`); }
    }
  }
  const mode = apply ? 'applied' : 'dry run';
  console.log(`scorerVersion ${SCORER_VERSION}: ${counts.stamped} to stamp, ${counts.already} already stamped, ${counts.notDerived} not derived (left as-is), ${counts.refused} refused, ${counts.unreadable} unreadable, ${counts.written} written (${mode}).`);
  if (counts.refused) console.log(`Refused by reason: ${JSON.stringify(refusedReasons)}. A refused report is never rewritten; re-derive it first.`);
  if (!apply && counts.stamped > 0) console.log('Re-run with --apply to write.');
}

function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const all = args.includes('--all');
  const printScore = args.includes('--print-score');
  const files = args.filter(a => !a.startsWith('--'));

  const weights = loadScoringWeights();
  const targets = all ? listAllReports() : files;
  if (!targets.length) {
    console.error('Usage: node compute-scores.mjs <report.md> [--apply] | --all [--apply] | <report.md> --print-score');
    process.exit(2);
  }

  if (args.includes('--stamp-version')) { runStamp({ targets, apply, verbose: args.includes('--verbose'), weights }); return; }

  let derived = 0, skipped = 0, wrote = 0, unchanged = 0;
  for (const file of targets) {
    let md;
    try { md = fs.readFileSync(file, 'utf8'); }
    catch { console.error(`  ✗ cannot read ${file}`); skipped++; continue; }
    const r = deriveReportScore(md, weights);
    if (!r.ok) {
      // Silent for the common legacy case under --all; explicit for a single file.
      if (!all) console.log(`  – ${path.basename(file)}: left as-is (${r.reason}${r.score != null ? `, score ${r.score}` : ''})`);
      skipped++;
      continue;
    }
    if (printScore) { console.log(r.score); continue; }
    derived++;
    const verb = apply ? 'set' : 'would set';
    console.log(`  ${apply ? '✓' : '·'} ${path.basename(file)}: ${verb} score ${r.score} (was ${r.prevScore ?? 'unset'}) [derived]`);
    if (apply && r.changed) {
      try { if (writeReportIfChanged(file, md, r)) wrote++; else unchanged++; }
      catch (e) { console.error(`    ✗ write failed: ${e.message}`); }
    } else if (apply) {
      unchanged++;
    }
  }

  if (!printScore) {
    const mode = apply ? 'applied' : 'dry run';
    console.log(`\n${derived} derivable, ${skipped} left as-is, ${wrote} written, ${unchanged} unchanged (${mode}).`);
    if (!apply && derived > 0) console.log('Re-run with --apply to write.');
  }
}

if (isMain()) main();
