// A status color used as TEXT. Dark themes keep it exactly as given; light themes mix in
// black (--ink-keep in styles.css), because these shades were picked for dark backgrounds.
window.tjkInk = (color) => `color-mix(in srgb, ${color} var(--ink-keep, 100%), #000)`;

// Mock applications data — ~52 entries spanning all statuses
// Fields: id, date (ISO), company, role, archetype, score, status, salary, target, sector, size, notes
window.APPS = (() => {
  const rows = [
    [1,  "2026-04-30", "Contoso Health",    "VP, Revenue Operations",         "RevOps",        4.5, "Evaluated", 245, 240, "Healthtech",  "Mid",     "Strong PLG motion, fits comp band"],
    [2,  "2026-04-30", "Northwind",         "Director, Analytics",            "Analytics",     4.3, "Evaluated", 220, 230, "Fintech",     "Mid",     "Series C, analytics-led culture"],
    [3,  "2026-04-29", "Acme Corp",         "VP, Sales Operations",           "SalesOps",      4.4, "Evaluated", 260, 240, "Infra",       "Late",    "Hot comp, observability"],
    [4,  "2026-04-29", "Example Co",        "Director, Partner Ecosystem", "BizDev",        4.0, "Evaluated", 210, 220, "Defense",     "Mid",     "Edge compute, gov-heavy"],
    [5,  "2026-04-28", "Zorblax Widgetry", "VP, Revenue Operations",         "RevOps",        4.2, "Applied",   235, 240, "HR-Tech",     "Late",    "Recruiter reached out"],
    [6,  "2026-04-28", "Quennox Ratchet Works", "Head of Sales Operations",       "SalesOps",      4.6, "2nd Interview", 270, 250, "Fintech",     "Late",    "Round 2 with CRO Wed"],
    [7,  "2026-04-27", "Vantrix Sprocketry", "Director, RevOps",               "RevOps",        4.1, "Phone Screen", 225, 230, "Productivity","Late",    "Recruiter screen scheduled"],
    [8,  "2026-04-27", "Veltrix Gearworks", "VP, Revenue Strategy",           "Strategy",      4.3, "Applied",   245, 240, "Security",    "Late",    "Solid comp, fast growth"],
    [9,  "2026-04-26", "Norvane Systems",  "Head of GTM Analytics",          "Analytics",     4.4, "1st Interview", 240, 235, "Productivity","Mid",     "Loop on Friday"],
    [10, "2026-04-26", "Harlow Dynamics",  "Director, Channel Enablement",    "SalesDev",      3.6, "Evaluated", 195, 220, "AI Infra",    "Early",   "Early stage, scrappy"],
    [11, "2026-04-25", "Alder Logistics",  "VP, Revenue Operations",         "RevOps",        4.7, "Applied",   285, 260, "AI",          "Late",    "Dream comp"],
    [12, "2026-04-25", "Vela Analytics",   "Director, BizDev",               "BizDev",        3.8, "Evaluated", 200, 220, "AI Infra",    "Early",   "Borderline, weigh equity"],
    [13, "2026-04-24", "Helio Labs",       "Head of Revenue Operations",     "RevOps",        4.2, "Applied",   235, 235, "Fintech",     "Mid",     "Banking-for-startups"],
    [14, "2026-04-24", "Lumora Health",    "Director, Analytics",            "Analytics",     4.0, "Phone Screen", 220, 225, "DevTools",    "Mid",     "Hiring manager wants chat"],
    [15, "2026-04-23", "Fulmar Freight",   "VP, GTM Strategy",               "Strategy",      4.1, "Applied",   230, 230, "Analytics",   "Mid",     "Notebook-native"],
    [16, "2026-04-23", "Plica Networks",   "Director, RevOps",               "RevOps",        3.9, "Rejected",  210, 225, "Data",        "Mid",     "Comp gap, declined"],
    [17, "2026-04-22", "Qib Robotics",     "Head of Partner Programs",      "SalesDev",      3.5, "Discarded", 180, 220, "Data",        "Mid",     "Below band"],
    [18, "2026-04-22", "Quux Data",        "VP, Revenue",                    "Strategy",      4.5, "3rd Interview", 265, 250, "Auth",        "Mid",     "Final loop next week"],
    [19, "2026-04-21", "Solstice Cloud",   "Director, RevOps",               "RevOps",        4.3, "Applied",   240, 235, "GTM Tools",   "Early",   "Hot, very hot"],
    [20, "2026-04-21", "Zephyr Foundry",   "VP, Sales Operations",           "SalesOps",      3.7, "Evaluated", 205, 225, "GTM Tools",   "Mid",     "Mature, slowing"],
    [21, "2026-04-20", "Aster Grid",       "Director, BizDev",               "BizDev",        3.9, "Applied",   215, 225, "AI Infra",    "Mid",     "Sent referral"],
    [22, "2026-04-20", "Bellhaven Capital", "Head of GTM",                    "Strategy",      4.4, "Phone Screen", 250, 245, "AI",          "Early",   "AI agents, fast"],
    [23, "2026-04-19", "Kestrel Mutual",   "VP, Revenue Operations",         "RevOps",        4.6, "Applied",   270, 255, "AI",          "Early",   "Bret Taylor, premium"],
    [24, "2026-04-19", "Corvane Systems",  "Director, Analytics",            "Analytics",     4.2, "2nd Interview", 235, 235, "AI",          "Late",    "Onsite scheduled"],
    [25, "2026-04-18", "Brightwave Media", "Head of RevOps",                 "RevOps",        3.8, "Rejected",  210, 230, "AI",          "Mid",     "Already filled"],
    [26, "2026-04-18", "Nimbus Health",    "VP, Revenue",                    "Strategy",      4.7, "Applied",   290, 260, "Legal AI",    "Mid",     "Very strong fit"],
    [27, "2026-04-17", "Dunmore Group",    "Director, Sales Operations",     "SalesOps",      3.6, "Discarded", 200, 230, "AI",          "Late",    "Restructuring"],
    [28, "2026-04-17", "Ember Energy",     "Head of BizDev",                 "BizDev",        4.1, "Evaluated", 225, 230, "AI Audio",    "Mid",     "Sit > 7 days"],
    [29, "2026-04-16", "Foxglove Bio",     "VP, Revenue Operations",         "RevOps",        4.0, "Evaluated", 220, 230, "AI Infra",    "Mid",     "Sit > 7 days"],
    [30, "2026-04-16", "Gantry Works",     "Director, RevOps",               "RevOps",        3.4, "Discarded", 175, 220, "AI Video",   "Early",   "Too early stage"],
    [31, "2026-04-15", "Tailspin Toys",    "Head of Sales Operations",       "SalesOps",      3.9, "Applied",   215, 225, "AI Video",   "Mid",     "Creative space"],
    [32, "2026-04-15", "Woodgrove Bank",   "Director, BizDev",               "BizDev",        3.7, "SKIP",      195, 230, "AI Audio",    "Early",   "Legal overhang"],
    [33, "2026-04-14", "Fabrikam Freight", "VP, Revenue Strategy",           "Strategy",      4.5, "3rd Interview", 265, 250, "AI Search",   "Late",    "CRO loop"],
    [34, "2026-04-14", "Initech Cloud",    "Director, Analytics",            "Analytics",     3.8, "Evaluated", 205, 225, "AI Infra",    "Early",   "Borderline"],
    [35, "2026-04-13", "Umbra Logistics",  "Head of Revenue Ops",            "RevOps",        4.1, "Applied",   230, 230, "AI Infra",    "Mid",     "Energy + AI angle"],
    [36, "2026-04-13", "Hooli Labs",       "VP, Sales Operations",           "SalesOps",      3.9, "Rejected",  210, 230, "AI Infra",    "Mid",     "Pulled the role"],
    [37, "2026-04-12", "Globex Health",    "Director, BizDev",               "BizDev",        3.5, "Discarded", 185, 225, "Robotics",    "Late",    "Layoffs"],
    [38, "2026-04-12", "Soylent Systems",  "Head of Revenue",                "Strategy",      4.2, "Applied",   240, 240, "Defense",     "Mid",     "Maritime defense"],
    [39, "2026-04-11", "Stark Industrial", "VP, Revenue Operations",         "RevOps",        4.6, "Phone Screen", 280, 255, "Defense",     "Late",    "Onsite Fri"],
    [40, "2026-04-11", "Wayne Analytics",  "Director, Sales Operations",     "SalesOps",      4.0, "Applied",   220, 230, "Defense",     "Mid",     "European AI defense"],
    [41, "2026-04-10", "Pied Piper Data",  "Head of BizDev",                 "BizDev",        3.8, "Evaluated", 210, 225, "Defense",     "Mid",     "Sit > 7 days"],
    [42, "2026-04-10", "Vandelay Imports", "VP, Revenue",                    "Strategy",      3.6, "Rejected",  200, 230, "Robotics",    "Late",    "Not a fit"],
    [43, "2026-04-09", "Cinder Works",     "Director, RevOps",               "RevOps",        3.9, "Applied",   215, 225, "Healthtech",  "Mid",     "Charts + RevOps"],
    [44, "2026-04-09", "Meridian Tech",    "Head of Analytics",              "Analytics",     4.3, "1st Interview", 245, 240, "Healthtech",  "Mid",     "Clinical AI"],
    [45, "2026-04-08", "Northgate Education", "VP, Revenue Operations",         "RevOps",        4.1, "Applied",   230, 230, "Healthtech",  "Mid",     "Patient care AI"],
    [46, "2026-04-08", "Riftline Networks", "Director, BizDev",               "BizDev",        3.7, "Discarded", 195, 225, "Healthtech",  "Early",   "Too early"],
    [47, "2026-04-07", "Veridian Robotics", "Head of Sales Operations",       "SalesOps",      4.0, "Offer",     230, 230, "Identity",    "Late",    "Verbal offer"],
    [48, "2026-04-07", "Kestrel Logistics", "VP, RevOps",                     "RevOps",        4.2, "Applied",   240, 235, "Fintech",     "Mid",     "Identity fraud"],
    [49, "2026-04-06", "Lumina Health",    "Director, Analytics",            "Analytics",     3.8, "Rejected",  205, 225, "Auth",        "Mid",     "Internal hire"],
    [50, "2026-04-06", "Anvil Labs",       "VP, Revenue Operations",         "RevOps",        4.4, "Applied",   260, 250, "HR-Tech",     "Late",    "Multi-product"],
    [51, "2026-04-05", "Polaris Bio",      "Head of GTM Analytics",          "Analytics",     4.0, "Phone Screen", 225, 230, "HR-Tech",     "Late",    "Global payroll"],
    [52, "2026-04-05", "Bastion Capital",  "Director, RevOps",               "RevOps",        3.9, "Applied",   215, 225, "Fintech",     "Late",    "Recruiter pinged"],
    [53, "2026-05-12", "Contoso Capital",   "Director of Customer Support", "RevOps",        4.2, "Evaluated", 250, 240, "Fintech",     "Mid",     "Series B lender; build RevOps from scratch"],
  ];
  return rows.map(r => ({
    id: r[0], date: r[1], company: r[2], role: r[3], archetype: r[4],
    score: r[5], status: r[6], salary: r[7], target: r[8], sector: r[9],
    size: r[10], notes: r[11],
  }));
})();

// Interview-family rungs, in funnel order. The single place the ladder is
// defined; the rest of the UI derives STATUSES / FUNNEL_ORDER / colors from it
// so we never re-hardcode the rounds per view. Mirrors templates/states.yml.
window.INTERVIEW_STAGES = ["Phone Screen","1st Interview","2nd Interview","3rd Interview"];
window.isInterviewStage = (s) => window.INTERVIEW_STAGES.includes(s);

// Passed folds SKIP, Not a Fit, Discarded and Closed; the server sends why as passedReason (from the tag in the
// notes). oldStatus() gives the label a row would have had, for the few views that still tell the four apart
// (a closed posting is not a role you turned down). Mirrors oldLabel() in lib/passed.mjs. Other statuses pass through.
window.PASSED_OLD_LABEL = { not_a_fit: "Not a Fit", skip: "SKIP", posting_closed: "Closed", discarded: "Discarded", withdrew: "Discarded", low_score: "Discarded" };
// The reverse direction: the four old close actions all write Passed with the reason the person chose.
// window.passedReasonForAction(status) returns the reason for one of the four (Passed itself defaults to
// "discarded"), or undefined for anything else, so callers can tell a close action from an ordinary one with
// `const reason = window.passedReasonForAction(newStatus); const canonicalStatus = reason ? "Passed" : newStatus;`
// Single source for both status-change code paths (app.jsx's handleAction and Pipeline's own advance), so they
// cannot drift the way they did before this existed (one translated to Passed, the other wrote the old label).
window.PASSED_ACTIONS = { SKIP: "skip", "Not a Fit": "not_a_fit", Closed: "posting_closed", Discarded: "discarded", Passed: "discarded" };
window.passedReasonForAction = (status) => window.PASSED_ACTIONS[status];
// A status chip matches a row by its status or, for a Passed row, by the old label its reason maps to, so the
// Skip, Not a Fit, Discarded and Closed chips keep finding the same rows after a row becomes Passed.
window.statusMatches = (app, status) => !!app && (app.status === status || (app.status === "Passed" && window.oldStatus(app) === status));
window.oldStatus = (app) => (app && app.status === "Passed" ? (window.PASSED_OLD_LABEL[app.passedReason] || "Discarded") : (app && app.status));

// Passed is the one close status the UI lists; why a row was passed shows on its badge (passedReasonLabel).
// SKIP, Not a Fit, Discarded and Closed are no longer offered as statuses. window.STATUS_META keeps their
// colors only as a read fallback for a row from an old backup.
window.STATUSES = ["Evaluated","Applied",...window.INTERVIEW_STAGES,"Offer","Rejected","Passed","No Response"];
// Plain words for a Passed row's reason, shown beside the Passed badge. Unknown or missing reads as Discarded,
// the same default oldLabel() uses.
window.PASSED_REASON_LABEL = { not_a_fit: "not a fit", skip: "skipped", posting_closed: "posting closed", withdrew: "withdrew", low_score: "low score", discarded: "discarded", duplicate: "duplicate" };
window.passedReasonLabel = (reason) => window.PASSED_REASON_LABEL[reason] || "discarded";
// The SINGLE source of the archetype list for the browser — the Sankey, the
// Archetype list for pipeline filters, chart axes, and tracker grouping.
// Fetched from /api/archetypes (derived from the user's profile.yml) at startup.
// The fallback is a single "Unclassified" entry so the UI degrades gracefully
// before the fetch completes or if profile.yml has no archetypes defined yet.
window.ARCHETYPES = ["Unclassified"];
fetch('/api/archetypes')
  .then(r => r.ok ? r.json() : null)
  .then(names => { if (names && names.length) window.ARCHETYPES = names; })
  .catch(() => {});

window.STATUS_META = {
  Evaluated:  { color: window.tjkInk('#a78bfa'), bg: "rgba(167,139,250,0.12)", icon: "◆" },
  Applied:    { color: window.tjkInk('#60a5fa'), bg: "rgba(96,165,250,0.12)",  icon: "↗" },
  // Interview ladder: amber -> deep-orange ramp (heats up toward Offer green).
  "Phone Screen":   { color: window.tjkInk('#fcd34d'), bg: "rgba(252,211,77,0.14)",  icon: "☎" },
  "1st Interview":  { color: window.tjkInk('#fbbf24'), bg: "rgba(251,191,36,0.14)",  icon: "①" },
  "2nd Interview":  { color: window.tjkInk('#f59e0b'), bg: "rgba(245,158,11,0.14)",  icon: "②" },
  "3rd Interview":  { color: window.tjkInk('#f97316'), bg: "rgba(249,115,22,0.14)",  icon: "③" },
  // Defensive fallback for any legacy "Interview" rows (colored as 1st round).
  Interview:  { color: window.tjkInk('#fbbf24'), bg: "rgba(251,191,36,0.14)",  icon: "●" },
  Offer:      { color: window.tjkInk('#22c55e'), bg: "rgba(34,197,94,0.14)",   icon: "★" },
  Rejected:   { color: window.tjkInk('#ef4444'), bg: "rgba(239,68,68,0.12)",   icon: "✕" },
  Discarded:  { color: window.tjkInk('#71717a'), bg: "rgba(113,113,122,0.14)", icon: "−" },
  SKIP:       { color: window.tjkInk('#52525b'), bg: "rgba(82,82,91,0.14)",    icon: "/" },
  Closed:     { color: window.tjkInk("#78716c"), bg: "rgba(120,113,108,0.14)", icon: "⊘" },
  "Not a Fit":{ color: window.tjkInk("#b45309"), bg: "rgba(180,83,9,0.12)",   icon: "≠" },
  Passed:     { color: window.tjkInk('#71717a'), bg: "rgba(113,113,122,0.14)", icon: "−" },
  "No Response":{ color: window.tjkInk("#6b7280"), bg: "rgba(107,114,128,0.14)", icon: "∅" },
};

window.scoreColor = (s) => window.tjkInk(s == null ? "#71717a" : s >= 4.0 ? "#22c55e" : s >= 3.0 ? "#eab308" : "#ef4444");
window.scoreBucket = (s) => s == null ? "n/a" : s >= 4.0 ? "strong" : s >= 3.0 ? "borderline" : "weak";
window.fmtScore = (s) => s != null ? s.toFixed(1) : "N/A";

// Funnel order — left to right. Derived from the interview ladder so the rungs
// live in exactly one place.
window.FUNNEL_ORDER = ["Evaluated","Applied",...window.INTERVIEW_STAGES,"Offer"];

// Parse a JD-stated comp string into a clean display + midpoint $K number.
// Handles ranges ("$141,000 – $158,000 USD/year" → mid 149.5), single numbers
// ("$163,500" → 163.5), shorthand ("$137K" → 137), and noise suffixes (USD,
// USD/year, /yr, annually). Currency is assumed USD for an American user.
window.parseComp = function parseComp(s) {
  if (!s || typeof s !== 'string') return { display: '-', salary: null };
  // Strip currency suffix noise. Replace USD-* tokens with a single space so
  // adjacent words don't run together ("USD base" → " base"), then collapse
  // multiple spaces.
  let clean = s
    .replace(/\bUSD\s*\/?\s*(year|yr|annually|annual)?\b/gi, ' ')
    .replace(/\s+\/\s*(year|yr|annually|annual)\b/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  // Extract dollar amounts. Supports "$141,000", "$137K", "137k".
  // A shorthand range where only the UPPER bound carries K applies the K to both
  // bounds: "$120-160K" means 120K-160K, not $120 (which the sanity filter drops,
  // leaving only 160 -> a wrong top-of-range salary instead of the 140 midpoint).
  // Done on a number-extraction copy only, so the displayed string is untouched.
  const numSrc = clean.replace(
    /(\$?\s*[\d,]+(?:\.\d+)?)\s*(?:[-–—]|to)\s*(\$?\s*[\d,]+(?:\.\d+)?)\s*[kK]\b/g,
    (_, a, b) => {
      const av = Math.round(parseFloat(String(a).replace(/[^\d.]/g, '')) * 1000);
      const bv = Math.round(parseFloat(String(b).replace(/[^\d.]/g, '')) * 1000);
      return `$${av} - $${bv}`;
    });
  // Then normalize any remaining standalone K/k shorthand to long form.
  const norm = numSrc.replace(/\$?([\d,]+(?:\.\d+)?)\s*[kK]\b/g, (_, n) => '$' + Math.round(parseFloat(n.replace(/,/g, '')) * 1000));
  const nums = (norm.match(/\$[\d,]+/g) || [])
    .map(n => parseInt(n.replace(/[^\d]/g, ''), 10))
    .filter(n => n >= 30000 && n <= 2_000_000); // sanity filter — drop equity grants, signing bonuses, etc.
  if (!nums.length) return { display: clean, salary: null };
  if (nums.length === 1) return { display: clean, salary: Math.round(nums[0] / 1000) };
  // Two figures = a stated range -> midpoint.
  if (nums.length === 2) return { display: clean, salary: Math.round((nums[0] + nums[1]) / 2000) };
  // Three or more (e.g. "$110K base + $30K bonus, $140K OTE") -> the highest is
  // the headline total (OTE), not the average of base + bonus.
  return { display: clean, salary: Math.round(Math.max(...nums) / 1000) };
};

// `[reached: <stage>]` convention: when a role closes after we advance past
// Applied (Rejected / No Response after a screen or interview round), we prefix
// notes with the furthest stage reached, e.g. `[reached: 2nd Interview]`.
// This preserves the furthest-stage signal for analytics. The label can contain
// spaces ("2nd Interview"), so the capture runs to the closing bracket. Returns
// the reached stage string or null. For live funnel statuses appReached uses the
// status's own funnel position; the tag only matters for closed/terminal rows.
window.reachedStage = (app) => {
  const m = ((app && app.notes) || "").match(/\[reached:\s*([^\]]+)\]/i);
  return m ? m[1].trim() : null;
};

// Did this row enter the funnel at all? Browser mirror of enteredFunnel() in
// server/lib/statuses.mjs — keep the two identical. Every tracked row was
// evaluated, so the first rung counts membership, not progression; `Closed` is
// excluded because the posting closed before the user could act, matching every
// other denominator in the app. Asking appReached(a, "Evaluated") instead scored
// every evaluated-then-declined row as never-evaluated and printed a 100%
// evaluate-to-apply conversion.
window.enteredFunnel = (app) => app && window.oldStatus(app) !== "Closed";

// Did this app reach `stage` (either currently at it, advanced past it,
// or got tagged `[reached: <stage-or-later>]` after closure)?
//
// Prefers `app.reached`, the furthest rung the server computed from the live
// status, the dated status-event log, and the [reached:] tag. The browser never
// sees the event log, so the fallback below can only credit the live status and
// the tag: a row that replied and was later rejected reads as "Rejected" and
// looks like it never replied. Keep the fallback for app objects built without
// a server round-trip.
window.appReached = (app, stage) => {
  const order = window.FUNNEL_ORDER;
  const idx = order.indexOf(stage);
  if (idx < 0) return false;
  if (app.reached != null) return order.indexOf(app.reached) >= idx;
  const currentIdx = order.indexOf(app.status);
  // Currently at this stage or later (only for canonical funnel stages)
  if (currentIdx >= idx) return true;
  // For Rejected / Discarded, check the [reached: X] tag
  const reached = window.reachedStage(app);
  if (!reached) return false;
  const reachedIdx = order.indexOf(reached);
  return reachedIdx >= idx;
};

// Did the company respond? The single derived reply-rate rule, mirror of
// hasResponded() in server/lib/statuses.mjs. "Responded" is no longer a stage:
// a response = the app reached a screen or later (any interview rung or Offer),
// OR the company said no (Rejected). A still-Applied row, a ghost (No Response),
// and candidate-side closes do NOT count. A rejection after a screen already
// counts via appReached; this also credits an Applied -> Rejected form letter.
window.appResponded = (app) => window.appReached(app, "Phone Screen") || app.status === "Rejected";

window.TODAY = new Date();
// The user's own calendar date. Never toISOString().slice(0, 10): that is the UTC date, tomorrow in the US evening.
window.localToday = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
window.daysAgo = (iso) => Math.floor((window.TODAY - new Date(iso)) / 86400000);

// Keyboard-activate helper for elements that act as buttons but cannot BE a
// <button> without breaking layout/semantics (a clickable table row, a sortable
// <th>, a fake-checkbox div). Returns an onKeyDown handler that fires `fn` on
// Enter or Space, matching native button behavior. Pair with tabIndex={0} plus a
// role/aria-sort/aria-checked so screen readers and keyboards can operate it.
window.kbdActivate = (fn) => (e) => {
  if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
    e.preventDefault();
    fn(e);
  }
};

// ── Self-healing mutating fetch ──────────────────────────────────────────────
// The dashboard issues a per-start auth token as a cookie when the HTML loads,
// and requires it on every state-changing request (POST/PUT/PATCH/DELETE). That
// token rotates each time the server restarts (relaunch, update, dev restart),
// so a tab left open across a restart still holds the old token: reads keep
// working but writes 403 — the "I hit Save but it didn't stick" bug. Routing all
// writes through window.tjkMutate fixes it: on a 403 we re-GET the HTML root
// (which re-issues the Set-Cookie with the current token) and retry once, so the
// save lands without a manual reload and without losing the in-progress edit. A
// 403 is rejected by the auth middleware before any handler runs, so the retry
// never double-writes. Non-403 responses pass straight through unchanged.
const tjkInFlightGets = new Map();
// Settings reads that only a tjkMutate write can change stay shared for a moment after they land, so the
// startup check and the first component read make one request. Other reads are shared only while in flight.
const TJK_SHORT_LIVED_GETS = new Set(['/api/setup/models']);
const TJK_SHORT_LIVED_MS = 2500;
// POSTs the server already treats as not changing data (NON_DATA_POSTS in server/index.mjs). The page fires
// update-check on every load, and clearing the shared reads for it would undo the sharing.
const TJK_NON_DATA_POSTS = new Set(['/api/system/update-check', '/api/setup/activation/event', '/api/setup/preflight']);

window.tjkMutate = async function tjkMutate(url, options) {
  if (!TJK_NON_DATA_POSTS.has(String(url))) tjkInFlightGets.clear();
  let res = await fetch(url, options);
  if (res && res.status === 403) {
    try { await fetch('/', { headers: { Accept: 'text/html' }, cache: 'no-store' }); } catch (e) { /* ignore */ }
    res = await fetch(url, options);
  }
  if (res && res.status === 409) {
    res.clone().json().then(body => {
      if (body?.error === 'hand_edited' && Array.isArray(body.files)) {
        window.dispatchEvent(new CustomEvent('tjk:hand-edited', { detail: { files: body.files } }));
      }
    }).catch(() => {});
  }
  return res;
};

window.tjkGetJson = function tjkGetJson(url, options) {
  if (options?.method && String(options.method).toUpperCase() !== 'GET') {
    return fetch(url, options).then(response => response.json());
  }
  const key = String(url);
  let request = tjkInFlightGets.get(key);
  if (!request) {
    request = fetch(url, options).then(response => response.json());
    tjkInFlightGets.set(key, request);
    const clear = () => {
      if (tjkInFlightGets.get(key) === request) tjkInFlightGets.delete(key);
    };
    request.then(
      () => { if (TJK_SHORT_LIVED_GETS.has(key)) setTimeout(clear, TJK_SHORT_LIVED_MS); else clear(); },
      clear,
    );
  }
  return request.then(data => typeof structuredClone === 'function'
    ? structuredClone(data)
    : JSON.parse(JSON.stringify(data)));
};

// E-5: Rejected and No Response need evidence or the person's confirmation. Before saving one, ask the
// read only check route what the server will accept. When more is needed the person is asked in plain
// words (a dated phone rejection, or to read the employer's message first). Returns { ok, guard, reason };
// `guard` goes into the save so the server sees the person's answers. Choosing the status in the screen is
// the person's own act, so byHand is always true here. Silent callers are never asked: they get ok false.
window.tjkGuardStatus = async function tjkGuardStatus(app, to, { interactive = true } = {}) {
  let guard = { byHand: true };
  for (let attempt = 0; attempt < 3; attempt++) {
    const phone = guard.phoneRejectionOn ? '&phoneOn=' + encodeURIComponent(guard.phoneRejectionOn) : '';
    let verdict;
    try {
      const res = await fetch('/api/applications/' + app.id + '/status-check?to=' + encodeURIComponent(to) + '&byHand=1' + phone);
      if (!res.ok) return { ok: true, guard };
      verdict = await res.json();
    } catch (e) { return { ok: true, guard }; } // the server still enforces the same rules on save
    if (verdict.allowed) return { ok: true, guard };
    const dialog = verdict.dialog || { kind: 'blocked', text: 'This change is not allowed.' };
    if (!interactive) return { ok: false, guard, reason: dialog.text };
    if (dialog.kind === 'ask_phone_date') {
      const answer = window.prompt(dialog.text, '');
      if (answer === null) return { ok: false, guard, reason: '' };
      guard = { ...guard, phoneRejectionOn: answer.trim() };
      continue;
    }
    // A native alert opens at the top of the window, away from the row being edited, and the person has to
    // go up there to dismiss it. A toast shows the same words in the app and clears itself.
    if (window.tjkToast) window.tjkToast(dialog.text, 'error', 9000);
    else window.alert(dialog.text);
    return { ok: false, guard, reason: dialog.text };
  }
  return { ok: false, guard, reason: '' };
};
