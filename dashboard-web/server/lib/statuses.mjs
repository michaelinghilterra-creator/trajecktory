// Shared status source-of-truth for the dashboard SERVER, derived from
// templates/states.yml so the round ladder is defined in exactly one place and
// the server's status lists can never drift from the canonical states (the
// problem the pre-refactor code had: the same list hardcoded in ~8 spots).
//
// Mirrors the frontend helpers in dashboard-web/src/data.js (INTERVIEW_STAGES,
// FUNNEL_ORDER, isInterviewStage, reachedStage, appReached).
import fs from 'fs';
import path from 'path';
import yaml from '../../../lib/yaml.mjs';
import { ROOT_DIR } from '../config.mjs';
import { isPostingClosed, withRetiredStates } from '../../../lib/passed.mjs';

const STATES_FILE = path.join(ROOT_DIR, 'templates', 'states.yml');

let _states = [];
let _talentStates = [];
let _referralStates = [];
try {
  const doc = yaml.load(fs.readFileSync(STATES_FILE, 'utf8'));
  _states = withRetiredStates(Array.isArray(doc?.states) ? doc.states : []);
  _talentStates = Array.isArray(doc?.talent_states) ? doc.talent_states : [];
  _referralStates = Array.isArray(doc?.referral_states) ? doc.referral_states : [];
} catch (e) {
  console.warn('[statuses] could not load templates/states.yml:', e.message);
}

// Every canonical status label.
export const ALL_STATUSES = _states.map(s => s.label);

const _canonicalByLabel = new Map();
for (const state of _states) {
  const label = String(state?.label || '').trim();
  if (!label) continue;
  _canonicalByLabel.set(label.toLowerCase(), label);
  for (const alias of (Array.isArray(state.aliases) ? state.aliases : [])) {
    const key = String(alias || '').trim().toLowerCase();
    if (key) _canonicalByLabel.set(key, label);
  }
}

export function canonicalStatus(raw) {
  const trimmed = String(raw ?? '').trim();
  return _canonicalByLabel.get(trimmed.toLowerCase()) || trimmed;
}

// Interview-family rungs, in funnel order (group: interview in states.yml).
export const INTERVIEW_STAGES = _states
  .filter(s => s.group === 'interview')
  .sort((a, b) => (a.funnel_order ?? 0) - (b.funnel_order ?? 0))
  .map(s => s.label);

// Full left-to-right pipeline funnel (states carrying a funnel_order).
export const FUNNEL_ORDER = _states
  .filter(s => Number.isFinite(s.funnel_order))
  .sort((a, b) => a.funnel_order - b.funnel_order)
  .map(s => s.label);

// A role may be described as "applied for" only once it has reached the Applied
// rung. This deliberately excludes Evaluated and every off-ladder terminal state;
// the canonical interview stages and Offer remain included through FUNNEL_ORDER.
export const SUBMITTED_STATUSES = Object.freeze(
  FUNNEL_ORDER.slice(FUNNEL_ORDER.indexOf('Applied')),
);

export function findSubmittedApplication(applications) {
  if (!Array.isArray(applications)) return null;
  return applications.find(app => SUBMITTED_STATUSES.includes(app?.status)) || null;
}

// Active (Definitions v1 section 3) = Applied, any interview stage, or Offer. Evaluated is on the
// funnel but is not active. Closed/terminal = everything off the funnel (Rejected, Discarded, SKIP,
// Closed, Not a Fit, No Response).
export const ACTIVE_STATUSES = FUNNEL_ORDER.filter(s => s !== 'Evaluated');
export const CLOSED_STATUSES = ALL_STATUSES.filter(s => !FUNNEL_ORDER.includes(s));

// Response outcomes are centralized beside the canonical status ladder. Timing
// consumers import these sets instead of maintaining another status vocabulary.
//
// "Responded" is no longer a funnel stage. A response is DERIVED: the company
// either advanced you (reached a screen or later) or turned you down. A bare
// reply with nothing booked is not counted, so `advance` anchors on Phone Screen,
// the first real advance past Applied.
export const RESPONSE_DECISION_BUCKETS = Object.freeze({
  advance: new Set(FUNNEL_ORDER.slice(FUNNEL_ORDER.indexOf('Phone Screen'))),
  employerNo: new Set(ALL_STATUSES.filter(s => s === 'Rejected')),
  candidateSide: new Set(ALL_STATUSES.filter(s => ['Not a Fit', 'SKIP', 'Discarded', 'Passed'].includes(s))),
});

// The single derived "did the company respond?" rule, shared by every reply-rate
// consumer so the definition lives in one place. Responded = reached a screen or
// later (advance) OR the company said no (Rejected). A still-Applied row, a ghost
// (No Response), and candidate-side closes are all NOT responses.
const _respondedStatuses = new Set([
  ...RESPONSE_DECISION_BUCKETS.advance,
  ...RESPONSE_DECISION_BUCKETS.employerNo,
]);
export function hasResponded({ status, reached } = {}) {
  return _respondedStatuses.has(reached) || _respondedStatuses.has(status);
}

// ── Outreach eligibility (the ONE rule for who is worth contacting) ────────────
// A company is worth spending a TA contact on — sourcing new contacts, keeping
// existing ones, surfacing them in the connect/email follow-up queues — only when
// you have a CURRENTLY-LIVE application there. Defined once here and imported by
// BOTH tt-reconcile-core.mjs and followups.mjs so the two
// can never drift (they used to: reconcile counted Evaluated as eligible while the
// queues gated on "ever reached Applied", so an evaluated-not-applied company
// surfaced for sourcing and an applied-then-rejected one lingered in the queues).
//
// ELIGIBLE = the live funnel MINUS Evaluated (a role you have only evaluated is
// not yet a reason to spend a contact). No Response is excluded: a stale-app
// queue was surfacing companies applied to 4+ months ago, so outreach eligibility
// was deliberately narrowed to the live funnel only, with no age-based exception.
export const OUTREACH_ELIGIBLE_STATUSES = FUNNEL_ORDER.filter(s => s !== 'Evaluated');

// DEAD = a company here is definitively closed; its TA contacts can be archived.
// This is the full closed/terminal set, including No Response. No Response remains
// its own status for reporting, but is dead for outreach because the prior rule
// filled the sourcing queue with applications that had been silent for 4+ months.
// Evaluated is not closed: it remains pre-application limbo, so reconcile leaves
// its contacts alone (never archives them just for being un-applied — you may apply next).
export const OUTREACH_DEAD_STATUSES = CLOSED_STATUSES;

// Did this row enter the funnel at all, i.e. reach the FIRST rung?
//
// Every row in applications.md was evaluated: an evaluation is what creates the
// row and its report. So the Evaluated rung is not a stage a row can fail to
// reach by having a terminal status — Discarded, SKIP and Not a Fit are all
// decisions taken AFTER an evaluation, and they belong in the first rung's count.
//
// Asking `reached >= Evaluated` instead gets this exactly backwards, because none
// of those statuses sit on FUNNEL_ORDER: every evaluated-then-declined row scored
// as never-evaluated, the first rung collapsed onto the second (both reporting the
// same count), and the chart reported a 100% evaluate-to-apply conversion while
// hiding the largest drop in the whole pipeline.
//
// `Closed` is the one exclusion, consistent with every other denominator in the
// app: the posting closed before the user could act, so counting it as a role
// they chose not to apply to blames them for someone else's timing. It is
// surfaced as its own count instead, never silently folded in.
export function enteredFunnel(app) {
  return !isPostingClosed(app);
}

// ─── Outreach ladder (target talent) ─────────────────────────────────────────
// A separate vocabulary from the application funnel, but loaded from the SAME
// file so it cannot drift the way the hardcoded arrays did. `contacted` is
// intentionally not derived from `stage`: Dormant and Bounced are entered after
// a message goes out yet sit off the ladder, so a stage comparison erases them.
export const TALENT_STATES = _talentStates;
export const TALENT_STATUS_LABELS = _talentStates.map(s => s.label);
export const TALENT_CONTACTED = new Set(_talentStates.filter(s => s.contacted).map(s => s.label));
export const TALENT_REPLIED = new Set(_talentStates.filter(s => s.replied).map(s => s.label));

// Referral ladder (people in the user's own network). `asked` marks the rungs
// where a referral ask has gone out, mirroring how `contacted` works above.
export const REFERRAL_STATES = [..._referralStates, {
  id: 'archived',
  label: 'Archived',
  color: '#9ca3af',
  asked: false,
}];
export const REFERRAL_STATUS_LABELS = REFERRAL_STATES.map(s => s.label);
export const REFERRAL_ASKED = new Set(_referralStates.filter(s => s.asked).map(s => s.label));

// A status seen in the data that no ladder knows about is a silent data-quality
// hole — it is how `Bounced` rendered as "Not Contacted" for a month. Warn on it
// the same way logStatusEvent does, rather than coercing it to a default rung.
export function warnUnknownStatus(kind, status, labels, id) {
  if (!status || labels.includes(status)) return false;
  console.warn(`[statuses] unknown ${kind} status "${status}"${id ? ` on ${id}` : ''} — not in templates/states.yml, so every ladder-based metric will skip it`);
  return true;
}

const _interviewSet = new Set(INTERVIEW_STAGES);
export function isInterviewStage(status) { return _interviewSet.has(status); }

export function funnelIndex(status) { return FUNNEL_ORDER.indexOf(status); }

// `[reached: <stage>]` notes tag parser — multi-word labels ("2nd Interview").
export function reachedStage(notes) {
  const m = (notes || '').match(/\[reached:\s*([^\]]+)\]/i);
  return m ? m[1].trim() : null;
}

// `[inbound]` notes tag: the recruiter reached out BEFORE any application, so
// this row's "response" was never a response to something the user sent. Kept in
// every count for now, but surfaced so the mix is visible — an inbound-heavy
// period makes the application response rate look better than it is.
//
// The signature is an invite dated at or before the application. Left untagged,
// those rows read as unusually fast outbound replies and drag the average
// days-to-response down.
export function isInbound(notes) {
  return /\[inbound\]/i.test(notes || '');
}

// The user reached a PERSON before or alongside the application, rather than
// posting into a portal and waiting. The mirror of isInbound: same warm channel,
// opposite direction.
//
// This distinction is the most load-bearing one in the tracker, because the two
// halves of "warm" have completely different strategic value. Inbound cannot be
// manufactured: you cannot make people find you on demand. Outbound can be run to
// a weekly floor, which is exactly what the 40-touch test measures. The relaunch
// plan rests the scalable half of its case on a single outbound data point, so
// pooling it with inbound would erase the only evidence the test is designed to
// grow. A cold portal application is NOT outbound in this sense and stays
// untagged: the tag marks contact with a person, not who initiated the paperwork.
export function isOutbound(notes) {
  return /\[outbound\]/i.test(notes || '');
}

// Furthest funnel rung an app EVER reached: the max of its live status, any
// dated status-event, and the [reached:] notes tag. Terminal rows (Rejected /
// No Response) imply they at least Applied. Credits history rather than only
// the live status, which otherwise drops anyone who replied and was later
// rejected out of the numerator while keeping them in the denominator.
//
// Events are passed in rather than read here so this module stays I/O-free.
// parseApplicationsMd stamps the result onto each row as `reached`, which is
// what the browser reads (it has no access to the event log).
export function makeFurthestIdx(events) {
  const eventsByApp = new Map();
  for (const e of events) {
    if (!eventsByApp.has(e.app)) eventsByApp.set(e.app, []);
    eventsByApp.get(e.app).push(e);
  }
  const idxOf = s => FUNNEL_ORDER.indexOf(s);
  const APPLIED_IDX = idxOf('Applied');
  const furthestIdx = (a) => {
    const liveStatus = canonicalStatus(a.status);
    let idx = idxOf(liveStatus);
    if (liveStatus === 'Rejected' || liveStatus === 'No Response') idx = Math.max(idx, APPLIED_IDX);
    for (const e of (eventsByApp.get(String(a.id)) || [])) idx = Math.max(idx, idxOf(canonicalStatus(e.status)));
    const r = reachedStage(a.notes);
    if (r) idx = Math.max(idx, idxOf(canonicalStatus(r)));
    return idx;
  };
  return { furthestIdx, idxOf, eventsByApp };
}

const validYmd = (value) => {
  const ymd = typeof value === 'string' ? value : value?.date;
  if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const parsed = new Date(`${ymd}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === ymd ? ymd : null;
};

// Resolve when an application was sent without trusting the tracker Date unless
// both application sidecars are absent. The two sidecars record the same fact,
// so disagreement resolves to the earliest date rather than source priority.
export function makeApplyAnchor({ applyDates = {}, events = [] } = {}) {
  const earliestApplied = new Map();
  const { furthestIdx } = makeFurthestIdx(events);
  const appliedIdx = FUNNEL_ORDER.indexOf('Applied');
  for (const event of events) {
    if (event.status !== 'Applied') continue;
    const date = validYmd(event.date);
    if (!date) continue;
    const key = String(event.app);
    const previous = earliestApplied.get(key);
    if (!previous || date < previous) earliestApplied.set(key, date);
  }

  return (app) => {
    const key = String(app?.id ?? '');
    const eventDate = earliestApplied.get(key) || null;
    const applyDate = validYmd(applyDates[key]);
    if (eventDate && applyDate) {
      return { date: eventDate < applyDate ? eventDate : applyDate, source: 'both' };
    }
    if (eventDate) return { date: eventDate, source: 'event' };
    if (applyDate) return { date: applyDate, source: 'apply-date' };
    const stampedIdx = FUNNEL_ORDER.indexOf(app?.reached);
    if (Math.max(furthestIdx(app || {}), stampedIdx) < appliedIdx) {
      return { date: null, source: null };
    }
    const rowDate = validYmd(app?.date);
    return rowDate ? { date: rowDate, source: 'row-date' } : { date: null, source: null };
  };
}

// Did this app reach `stage`? Prefers the server-stamped `reached` rung; falls
// back to the tag-only rule for rows parsed without it.
export function appReached(app, stage) {
  const idx = FUNNEL_ORDER.indexOf(stage);
  if (idx < 0) return false;
  if (app.reached != null) return FUNNEL_ORDER.indexOf(app.reached) >= idx;
  if (FUNNEL_ORDER.indexOf(app.status) >= idx) return true;
  const r = reachedStage(app.notes);
  if (!r) return false;
  return FUNNEL_ORDER.indexOf(r) >= idx;
}
