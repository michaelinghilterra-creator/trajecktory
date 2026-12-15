// Root App — wires everything together
const { useState, useEffect, useMemo, useCallback, useRef } = React;

// Default tweak knobs (host can rewrite this block)
//
// COMP DEFAULTS. This file is TRACKED: it ships in the published repo AND inside the
// installer payload (build-bundle.ps1 packs the tree with `git archive`). A walk-away
// is the number a candidate holds back during a negotiation, so hardcoding a real one
// here hands it to everyone who installs the app.
//
// Real targets belong in the gitignored config/profile.yml. The values below are
// arbitrary starting points. If you change them, pick numbers that are not your own:
// this exact block once shipped a real user's floor and OTE target.
const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "#a78bfa",
  "density": "compact",
  "theme": "cyan",
  "defaultPipelineView": "table",
  "targetLow": 100,
  "targetHigh": 140,
  "walkAway": 90
}/*EDITMODE-END*/;

// Comp bands for the Pipeline's Comp Positioning card, read from the user's OWN
// numbers in config/profile.yml (surfaced by /api/setup/state) rather than from
// TWEAK_DEFAULTS above.
//
// Those defaults are placeholders, and the block's own comment says so: "Real
// targets belong in the gitignored config/profile.yml." Nothing ever read the real
// ones, so the card drew its bands from the placeholders regardless of what the
// user had configured. Every role was plotted against thresholds that were not
// theirs, and the chart looked entirely plausible while doing it.
//
// The first draft of THIS comment illustrated the bug by printing the placeholder
// thresholds beside the user's real ones, in a tracked file, and the PII gate
// stopped it — which is precisely the trap AGENTS.md documents: writing about a
// leak tempts you to quote it. Describe the shape, never the values.
//
// The mapping follows the comp model settled earlier: `minimum` is the hard floor
// you will not go under (walk-away), and `target_range` is the aspiration you can
// miss and still take the job.
function parseK(s) {
  if (typeof s === 'number') return s;
  const m = String(s || '').match(/\$?\s*([\d,.]+)\s*([KkMm])?/);
  if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  if (/[Mm]/.test(m[2] || '')) return Math.round(n * 1000);
  return n > 1000 ? Math.round(n / 1000) : Math.round(n); // accept 180000 or 180
}
function compBands(setupState, tweaks) {
  const c = setupState && setupState.values && setupState.values.compensation;
  const range = String((c && c.target_range) || '');
  const parts = range.split(/\s*[-–—to]+\s*/i).filter(Boolean);
  const low = parts.length ? parseK(parts[0]) : null;
  const high = parts.length > 1 ? parseK(parts[1]) : null;
  const floor = c ? parseK(c.minimum) : null;
  // Fall back to the placeholders only when the profile has nothing usable, and
  // require the three to be ordered: a half-filled profile must not produce a
  // chart with inverted bands.
  if (floor != null && low != null && high != null && floor <= low && low <= high) {
    return { walkAway: floor, targetLow: low, targetHigh: high, fromProfile: true };
  }
  return { walkAway: tweaks.walkAway, targetLow: tweaks.targetLow, targetHigh: tweaks.targetHigh, fromProfile: false };
}

// Theme cycle order by luminance: dark -> dim -> light -> dark. Used by the ⌘K
// command palette's quick theme toggle. The six designer palettes are not in
// this cycle; they are picked from the topbar Theme dropdown. From a designer
// theme the cycle falls back to dark (indexOf === -1 -> 0).
const THEME_ORDER = ["dark", "dim", "light"];
const nextThemeAfter = (t) => THEME_ORDER[(THEME_ORDER.indexOf(t) + 1) % THEME_ORDER.length];

// Full theme roster for the topbar Theme dropdown: base three, then the six
// drop-in designer palettes. Every value MUST have a matching [data-theme="…"]
// block in styles.css (guarded by tests/themes.test.mjs).
const THEME_OPTIONS = [
  { value: "dark",    label: "Violet Terminal" },
  { value: "dim",     label: "Dim Slate" },
  { value: "light",   label: "Daylight" },
  { value: "ochre",   label: "Ochre CRT" },
  { value: "emerald", label: "Emerald Ticker" },
  { value: "cyan",    label: "Cyan Vapor" },
  { value: "rose",    label: "Rose Noir" },
  { value: "paper",   label: "Paper Slate" },
  { value: "arctic",  label: "Arctic" },
];

// The designer palettes own their accent. For them we clear the inline
// --accent/--accent-bg override so each theme's CSS accent wins; the base three
// (dark/dim/light) keep the default accent applied inline.
const DESIGNER_THEMES = new Set(["ochre", "emerald", "cyan", "rose", "paper", "arctic"]);

// Where the user's appearance preferences persist. The pre-paint script in
// index.html reads the SAME key to set data-theme before first paint, so keep
// the string in sync (guarded by tests/themes.test.mjs).
const TWEAKS_STORAGE_KEY = 'trajecktory.tweaks';

// Only theme + density persist (the only preferences the UI changes). Everything
// else in TWEAK_DEFAULTS (comp knobs, etc.) always comes from code, so changing a
// default later is never frozen by a stale saved value. Anything invalid or from
// a retired theme is ignored, so a bad saved value can never wedge the UI.
function loadPersistedTweaks() {
  try {
    const o = JSON.parse(localStorage.getItem(TWEAKS_STORAGE_KEY) || '{}') || {};
    const out = {};
    if (THEME_OPTIONS.some(t => t.value === o.theme)) out.theme = o.theme;
    if (o.density === 'comfortable' || o.density === 'compact') out.density = o.density;
    return out;
  } catch (e) { return {}; }
}

function savePersistedTweaks(values) {
  try {
    localStorage.setItem(TWEAKS_STORAGE_KEY, JSON.stringify({ theme: values.theme, density: values.density }));
  } catch (e) { /* storage unavailable (private mode, quota); stays session-only */ }
}

// Tweak store for theme, density, and the comp knobs. Seeds from TWEAK_DEFAULTS
// overlaid with the persisted preferences, and writes theme/density back on every
// change so the choice survives a reload. setTweak accepts either
// setTweak('key', value) or setTweak({ key: value, ... }).
function useTweaks(defaults) {
  const [values, setValues] = useState(() => ({ ...defaults, ...loadPersistedTweaks() }));
  const setTweak = useCallback((keyOrEdits, val) => {
    const edits = (typeof keyOrEdits === 'object' && keyOrEdits !== null)
      ? keyOrEdits : { [keyOrEdits]: val };
    setValues((prev) => {
      const next = { ...prev, ...edits };
      savePersistedTweaks(next);
      return next;
    });
  }, []);
  return [values, setTweak];
}

// Persist the active tab + subtabs so a browser reload keeps the user where they
// were rather than dropping them back on the default (Pipeline). Only the nav
// POSITION persists — data always refetches on mount — and firstRun + the OAuth
// callback still override it afterward (both run in their own effects post-mount).
const NAV_STORAGE_KEY = 'trajecktory.nav';
const KNOWN_TABS = new Set([
  "pipeline", "focus", "coach", "analytics",
  "interview", "network", "linkedin-ssi", "launchpad",
]);
function loadNav() {
  try {
    const o = JSON.parse(localStorage.getItem(NAV_STORAGE_KEY) || '{}') || {};
    // Migrate the retired standalone Follow-Ups tab into the Contacts (network) tab's
    // Follow-ups lens, so a returning user's saved nav lands on the merged view.
    if (o.tab === 'followups') {
      return { tab: 'network', pipelineView: typeof o.pipelineView === 'string' ? o.pipelineView : null, networkSub: 'followups' };
    }
    return {
      tab: KNOWN_TABS.has(o.tab) ? o.tab : null,
      pipelineView: typeof o.pipelineView === 'string' ? o.pipelineView : null,
      networkSub: typeof o.networkSub === 'string' ? o.networkSub : null,
    };
  } catch (e) { return { tab: null, pipelineView: null, networkSub: null }; }
}

function App() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastSync, setLastSync] = useState(null);   // ms timestamp of the last apps refetch
  const [tab, setTab] = useState(() => loadNav().tab || "pipeline");
  const [debriefPrompt, setDebriefPrompt] = useState(null);
  const [schedulePrompt, setSchedulePrompt] = useState(null);
  const [search, setSearch] = useState("");
  // Universal-search dropdown results (people + companies) for the top bar.
  const [searchResults, setSearchResults] = useState({ people: [], companies: [] });
  // A universal-search jump can ask the destination tab to pre-filter to a term.
  // The cluster-clear effect below wipes `search` on tab change, so stash the term
  // here and apply it AFTER that runs (see the effect further down). Mirrors the
  // pendingTaOpen hand-off.
  const [pendingSearch, setPendingSearch] = useState(null);
  const [drawerApp, setDrawerApp] = useState(null);
  // Transient: a Follow-Ups click on a TA row pushes the contact id here and
  // switches to Network → TA Outreach; TargetTalentTab consumes it once and
  // opens its own drawer.
  const [pendingTaOpen, setPendingTaOpen] = useState(null);
  // Contacts parent-tab subtab (all | referrals | ta), lifted here so
  // the command palette and the Follow-Ups→TA jump can target a specific subtab,
  // mirroring pipelineView. Defaults to the unified "All contacts" table.
  const [networkSub, setNetworkSub] = useState(() => loadNav().networkSub || "followups");
  const openTaContact = (id) => { setPendingTaOpen(id); setNetworkSub("ta"); setTab("network"); };
  // Referrals has no per-id drawer, so a referral jump lands on Network → Referrals
  // and pre-filters the list to the person's name (via pendingSearch).
  const openReferral = (name) => { setPendingSearch(name || ""); setNetworkSub("referrals"); setTab("network"); };
  const [pipelineView, setPipelineView] = useState(() => loadNav().pipelineView || "overview");

  // Reset Pipeline's subtab whenever the user navigates away. Otherwise
  // pipelineView persists at app level and re-mounting PipelineTab keeps
  // showing the last subview (e.g. Board) — out of sync with every other
  // tab, which resets to Overview on re-entry. Command-palette jumps that
  // set pipelineView in the same tick still win (state updates batch).
  useEffect(() => {
    if (tab !== "pipeline" && pipelineView !== "overview") {
      setPipelineView("overview");
    }
    // Same for Contacts: re-entry defaults back to the act-first Follow-ups lens. A
    // command-palette / TA / referral jump that sets networkSub in the same tick as
    // tab still wins (state updates batch, and tab === "network" skips this reset).
    if (tab !== "network" && networkSub !== "followups") {
      setNetworkSub("followups");
    }
  }, [tab]);

  // Persist nav position (tab + subtabs) on every change so a browser reload
  // restores where the user was instead of resetting to Pipeline.
  useEffect(() => {
    try { localStorage.setItem(NAV_STORAGE_KEY, JSON.stringify({ tab, pipelineView, networkSub })); }
    catch (e) { /* storage unavailable (private mode, quota); stays session-only */ }
  }, [tab, pipelineView, networkSub]);
  const [filters, setFilters] = useState({ statuses: [], archetypes: [], scoreMin: 0, dateFrom: '', dateTo: '' });
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [followupCount, setFollowupCount] = useState(0);
  const [focusBadge, setFocusBadge] = useState(0);
  // Gmail connection attention for the Review nav item: 'reconnect' (the weekly
  // token died — replies are silently going uncaught), 'stale' (connected but no
  // email check in a while), or null. Driven by /api/google/health, which probes
  // the refresh token rather than trusting the ≈1h access-token expiry.
  const [reviewAttention, setReviewAttention] = useState(null);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [updateHidden, setUpdateHidden] = useState(false);
  const [handEditedFiles, setHandEditedFiles] = useState([]);
  const [version, setVersion] = useState(null);
  // Short git SHA of the running checkout (dev only; null in an installed bundle).
  // A trailing "*" marks a dirty working tree. Shown next to the version so an
  // unreleased/hand-edited checkout is visibly distinct from a shipped release.
  const [sha, setSha] = useState(null);
  const applicationsEtag = useRef(null);

  // Enrich each app with parsed comp: cleaned display string + midpoint $K salary
  // derived from compStated. Existing callers reading `a.salary` get a real number
  // instead of null; reads of `a.compStated` get the USD/year-stripped form.
  const enrichApps = (data) => (Array.isArray(data) ? data : []).map(a => {
    if (!window.parseComp) return a;
    const { display, salary } = window.parseComp(a.compStated);
    return {
      ...a,
      compStated: display,
      salary: a.salary != null ? a.salary : salary,
    };
  });

  // Load real data from API. Extracted into refreshApps so a window-focus return
  // (after editing config/CV in Claude Code) and a finished Workflow step
  // (Evaluate, Merge) can re-sync the applications without a manual browser reload.
  const refreshApps = useCallback(() => {
    return fetch('/api/applications')
      .then(async r => {
        const etag = r.headers.get('etag');
        if (etag && etag === applicationsEtag.current) {
          setLoading(false);
          setLastSync(Date.now());
          return;
        }
        const data = await r.json();
        applicationsEtag.current = etag;
        setApps(enrichApps(data));
        setLoading(false);
        setLastSync(Date.now());
      })
      .catch(() => {
        // Fallback to mock data if API unreachable
        applicationsEtag.current = null;
        setApps(enrichApps(window.APPS ? window.APPS.map(a => ({ ...a })) : []));
        setLoading(false);
      });
  }, []);
  useEffect(() => { refreshApps(); }, [refreshApps]);
  // Re-sync when the user tabs back to the dashboard. Throttled: a full tracker
  // re-parse + enrichApps on every focus event hammered the API on rapid
  // alt-tabbing. 15s keeps the sync-on-return behavior without the churn.
  useEffect(() => {
    let last = 0;
    const onFocus = () => { const now = Date.now(); if (now - last < 15000) return; last = now; refreshApps(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshApps]);
  // Lets other tabs re-sync the applications on the spot: the Review tab after a reply is logged, and undo. Without
  // it a status they changed (a reply logged as Rejected) stays invisible on the Pipeline tab until the window is
  // refocused or the page reloaded.
  useEffect(() => { window.tjkRefreshApps = refreshApps; }, [refreshApps]);
  // If a row-detail drawer is open when apps re-syncs (e.g. Merge wrote new
  // rows), swap in the fresh row so the panel isn't a stale snapshot.
  useEffect(() => {
    if (!drawerApp) return;
    const fresh = apps.find(a => a.id === drawerApp.id);
    if (fresh && fresh !== drawerApp) setDrawerApp(fresh);
  }, [apps]);

  // Load the follow-up alert count. It counts contacts you can act on RIGHT NOW
  // (the queue's actionable subset), not the whole backlog: same-day holds and,
  // when you are out of InMail credits, InMail-blocked contacts are excluded, so
  // the badge matches the queue. Refetched on every tab change so it stops going
  // stale after you act. Falls back to the raw list only on an old payload.
  useEffect(() => {
    window.tjkGetJson('/api/followups/stale')
      .then(data => setFollowupCount(data.actionableCount ?? (data.contactFollowups ?? data.warm ?? data.items)?.length ?? 0))
      .catch(() => {}); // non-critical — badge just stays at 0
  }, [tab]);

  // Today-tab badge = cadence blocks still to do today + overdue to-dos. Keeps
  // the day's plan visible from every screen (the whole point of the Today tab).
  // Refetched on mount and whenever the user tabs back, so it stays honest.
  const refreshFocusBadge = useCallback(() => {
    const ymd = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
    Promise.all([
      fetch('/api/cadence/today').then(r => r.json()).catch(() => []),
      fetch('/api/todos').then(r => r.json()).catch(() => ({ todos: [] })),
    ]).then(([today, todoResp]) => {
      const blocksLeft = (Array.isArray(today) ? today : []).filter(t => !t.done).length;
      const overdue = ((todoResp && todoResp.todos) || []).filter(t => !t.done && t.dueDate && t.dueDate < ymd).length;
      setFocusBadge(blocksLeft + overdue);
    }).catch(() => {});
  }, []);
  useEffect(() => { refreshFocusBadge(); }, [refreshFocusBadge]);
  useEffect(() => {
    const onFocus = () => refreshFocusBadge();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshFocusBadge]);

  // Gmail health for the Review nav nudge. Polled on mount and on window refocus,
  // but throttled: /api/google/health may trigger a token refresh, so probe at most
  // once every few minutes rather than on every focus event.
  const gmailProbeAt = useRef(0);
  const refreshGmailAttention = useCallback((force) => {
    if (!force && Date.now() - gmailProbeAt.current < 5 * 60 * 1000) return;
    gmailProbeAt.current = Date.now();
    fetch('/api/google/health')
      .then(r => r.json())
      .then(h => {
        if (!h || !h.connected) { setReviewAttention(null); return; }       // not connected: nothing to nudge
        if (!h.healthy) { setReviewAttention('reconnect'); return; }        // dead refresh token: the real nudge
        setReviewAttention(h.daysSinceCheck != null && h.daysSinceCheck >= 7 ? 'stale' : null);
      })
      .catch(() => {}); // non-critical — the nudge just stays off
  }, []);
  useEffect(() => { refreshGmailAttention(true); }, [refreshGmailAttention]);
  useEffect(() => {
    const onFocus = () => refreshGmailAttention(false);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshGmailAttention]);

  // First-run detection: if core config files are missing, open Launchpad so a
  // brand-new user lands on guided setup instead of an empty dashboard. Also
  // expose the per-section state to the Sidebar (for the incomplete badge).
  const [setupState, setSetupState] = useState(null);
  useEffect(() => {
    fetch('/api/setup/state')
      .then(r => r.json())
      .then(s => { setSetupState(s); if (s.firstRun) setTab("launchpad"); })
      .catch(() => {}); // non-critical — setup tab still reachable from the nav
  }, []);

  // Load the user's identity once so draft signature blocks (TA /
  // follow-up) render the real name + contact without hardcoding it in the
  // client bundle. Stashed on window for the shared signature helpers.
  useEffect(() => {
    fetch('/api/identity')
      .then(r => r.json())
      .then(d => { window.__TJK_IDENTITY = d; })
      .catch(() => {}); // non-critical — signature helpers fall back to empty
  }, []);

  // Check for a newer trajecktory version on load. POST because the check shells
  // out to the updater (a shallow git fetch against the repo). Only an
  // installed bundle (with a git remote + token) returns 'update-available'; a
  // dev checkout that's current returns 'up-to-date' and shows no banner.
  useEffect(() => {
    window.tjkMutate('/api/system/update-check', { method: 'POST' })
      .then(r => r.json())
      .then(d => { if (d && d.status === 'update-available') setUpdateInfo(d); })
      .catch(() => {}); // non-critical — no banner if the check can't run
  }, []);

  useEffect(() => {
    const onHandEdited = event => {
      const files = Array.isArray(event.detail?.files) ? event.detail.files : [];
      setHandEditedFiles(current => [...new Set([...current, ...files])]);
    };
    window.addEventListener('tjk:hand-edited', onHandEdited);
    return () => window.removeEventListener('tjk:hand-edited', onHandEdited);
  }, []);

  // Current installed version, shown in the sidebar brand.
  useEffect(() => {
    fetch('/api/system/version')
      .then(r => r.json())
      .then(d => { if (d && d.version) setVersion(d.version); if (d && d.sha) setSha(d.dirty ? `${d.sha}*` : d.sha); })
      .catch(() => {});
  }, []);

  // Strip styling when copying from .ai-out so Gmail (and other rich-text
  // targets) don't paste with a dark background highlight. We replace the
  // clipboard payload with plain text only — preserves line breaks, drops CSS.
  useEffect(() => {
    const onCopy = (e) => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;
      const anchor = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
      if (!anchor || !anchor.closest('.ai-out')) return;
      const text = sel.toString();
      if (!text) return;
      e.clipboardData.setData('text/plain', text);
      e.clipboardData.setData('text/html', text.replace(/\n/g, '<br>'));
      e.preventDefault();
    };
    document.addEventListener('copy', onCopy);
    return () => document.removeEventListener('copy', onCopy);
  }, []);

  // Apply theme + density + accent
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", tweaks.theme);
    if (DESIGNER_THEMES.has(tweaks.theme) || tweaks.theme === "light") {
      // Daylight needs its own darker accent: the default violet is made for dark
      // backgrounds and is hard to read on white. A designer palette also supplies its own. Clear any inline override
      // (left over from a base theme) so the theme's CSS --accent wins.
      root.style.removeProperty("--accent");
      root.style.removeProperty("--accent-bg");
    } else {
      root.style.setProperty("--accent", tweaks.accent);
      root.style.setProperty("--accent-bg", hexToRgba(tweaks.accent, 0.12));
    }
    root.style.setProperty("--sidebar-w", "232px");
  }, [tweaks.theme, tweaks.accent]);

  function hexToRgba(hex, a) {
    const h = hex.replace("#", "");
    const r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
    return `rgba(${r},${g},${b},${a})`;
  }

  // Toast helper
  const toast = useCallback((msg, kind, ms = 2800) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), ms);
  }, []);
  // Exposed globally because PipelineDrawer is rendered from three different
  // parents and receives no toast prop, so its own saves had no way to report a
  // failure and simply swallowed them. Modules communicate via window.* here
  // (build.mjs runs esbuild with bundle:false), so this matches the house style.
  useEffect(() => { window.tjkToast = toast; }, [toast]);
  // The drawer compares a posted salary with the profile's target band; same cross-file bridge as tjkToast.
  window.tjkCompBands = compBands(setupState, tweaks);
  // E-1: any caller (this file's handleAction, or Pipeline's own advance) can ask for a schedule and await the
  // person's answer, the same cross-file bridge tjkToast uses. Resolves null if the person backs out.
  useEffect(() => {
    window.tjkScheduleInterview = (app, stage) => new Promise(resolve => setSchedulePrompt({ app, stage, resolve }));
  }, []);
  // E-2: lets the outcome card open the SAME debrief modal every other Held path uses, without needing a prop
  // into the Today tab.
  useEffect(() => { window.tjkOpenDebrief = (prompt) => setDebriefPrompt(prompt); }, []);

  // Gmail reconnect lands back here at /?google=connected|error|setup (the OAuth
  // callback cannot know which tab was open). Surface the result once, open Insights
  // (whose default subtab is Review, where the Gmail panel lives), and strip the
  // query so a refresh does not re-toast. `setup` is not a failure: it means no
  // OAuth client exists on this install yet, so it gets its own wording and sends
  // the user to the card that explains what to do rather than reporting an error.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const g = params.get("google");
    if (!g) return;
    if (g === "connected") { toast("Gmail connected.", "success"); setTab("analytics"); }
    // No kind: this is neutral information, not a success and not a failure. The
    // stack's default styling is exactly that.
    else if (g === "setup") { toast("Gmail needs a one-time setup before it can connect. See the Gmail sync card."); setTab("analytics"); }
    else if (g === "error") { toast(`Gmail connect failed: ${params.get("reason") || "unknown"}`, "error"); setTab("analytics"); }
    params.delete("google"); params.delete("reason");
    const qs = params.toString();
    window.history.replaceState({}, "", window.location.pathname + (qs ? `?${qs}` : ""));
  }, [toast]);

  // Action handler — updates local state + persists to applications.md via API.
  // `reachedStage` (optional): when closing a role that advanced past Applied,
  //   pass the furthest stage reached (e.g. "2nd Interview"). We prefix the notes
  //   with `[reached: <stage>]` so analytics keep crediting this entry to that
  //   stage in the funnel. See window.appReached in data.js.
  // `eventDate` (optional): when the change actually happened (booked/notified).
  //   Omitted, the server dates the event today, which is what it always did.
  const handleAction = useCallback((app, newStatus, silent, reachedStage, eventDate) => {
    // The four old close actions all store Passed, with the reason the person chose (Passed Status Migration
    // Plan). window.passedReasonForAction is shared with Pipeline's own advance() in pipeline.jsx.
    const passedReason = window.passedReasonForAction(newStatus);
    const canonicalStatus = passedReason ? "Passed" : newStatus;

    // Auto-attribute the exit stage: when a row goes Rejected / No Response from an
    // interview round (or Offer), stamp the furthest stage reached so the funnel +
    // rejections-by-stage analytics credit the right rung even though the live
    // status is now terminal. Anchored at Phone Screen (the first real advance),
    // so an Applied -> Rejected loss stays a pre-interview loss with no tag. An
    // explicit reachedStage (the drawer's "Mark as Lost") still wins.
    if (!reachedStage && (canonicalStatus === "Rejected" || canonicalStatus === "No Response")) {
      const fi = window.FUNNEL_ORDER.indexOf(app.status);
      if (fi >= window.FUNNEL_ORDER.indexOf("Phone Screen")) reachedStage = app.status;
    }

    // E-5 and E-1: a Rejected/No Response change or a move into an interview stage is checked first, so
    // nothing is shown as saved that the server would refuse. The rest of the handler runs once the person
    // has answered any question.
    const proceed = (guard, schedule) => {
    // Build notes update (prefix-tag) only if reachedStage was set
    let nextNotes;
    if (reachedStage) {
      const tag = `[reached: ${reachedStage}]`;
      const existing = (app.notes || "").trim();
      // Strip any prior [reached: X] tag (label may contain spaces), then prepend.
      const stripped = existing.replace(/^\[reached:\s*[^\]]+\]\s*/i, "").trim();
      nextNotes = stripped ? `${tag} ${stripped}` : tag;
    }

    const passedFields = { passedReason: canonicalStatus === "Passed" ? passedReason : null };
    // The screen now differs from the server, so the next refresh must apply in full (a failed save has to revert).
    applicationsEtag.current = null;
    setApps(prev => prev.map(a => a.id === app.id ? { ...a, status: canonicalStatus, ...passedFields, ...(nextNotes !== undefined && { notes: nextNotes }) } : a));
    setDrawerApp(d => d && d.id === app.id ? { ...d, status: canonicalStatus, ...passedFields, ...(nextNotes !== undefined && { notes: nextNotes }) } : d);
    // Persist to applications.md
    const body = { status: canonicalStatus, company: app.company };
    if (guard) body.guard = guard;
    if (schedule) body.schedule = schedule;
    if (passedReason) body.passedReason = passedReason;
    if (nextNotes !== undefined) body.notes = nextNotes;
    if (eventDate) body.eventDate = eventDate;
    window.tjkMutate(`/api/applications/${app.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(r => {
      if (!r.ok) toast(`Save failed for ${app.company} (${r.status})`, 'error');
    }).catch(() => toast(`Save failed for ${app.company}`, 'error'));
    // A round just concluded (we transitioned OUT of an interview stage): prompt
    // for its debrief so the objection is captured now, not reconstructed later.
    // Gated on !silent so bulk/programmatic changes never pop the modal.
    if (!silent && window.isInterviewStage(app.status) && canonicalStatus !== app.status) {
      setDebriefPrompt({ appId: app.id, company: app.company, role: app.role, stage: app.status });
    }
    if (!silent) {
      const verb = { Applied: "Applied to", Passed: "Passed on:", SKIP: "Skipped", Discarded: "Discarded", Closed: "Marked closed:", "Not a Fit": "Not a fit:", Rejected: "Marked rejected:", Offer: "Marked offer:" }[newStatus] || (window.isInterviewStage(newStatus) ? `Moved to ${newStatus}:` : "Updated");
      const suffix = reachedStage ? ` (reached ${reachedStage})` : "";
      toast(`${verb} ${app.company}${suffix}`, newStatus === "Applied" || newStatus === "Offer" ? "success" : newStatus === "SKIP" || newStatus === "Discarded" || newStatus === "Closed" || newStatus === "Not a Fit" || newStatus === "Rejected" ? "warn" : null);
    }
    };
    // E-1: moving into an interview stage asks for the schedule first (silent/bulk callers skip the modal,
    // same gate the debrief prompt uses, and proceed with no schedule).
    if (!silent && window.isInterviewStage(canonicalStatus) && app.status !== canonicalStatus && window.tjkScheduleInterview) {
      window.tjkScheduleInterview(app, canonicalStatus).then(schedule => {
        if (!schedule) return; // backed out of the prompt; nothing changes
        proceed(undefined, schedule);
      });
      return;
    }
    if ((canonicalStatus === "Rejected" || canonicalStatus === "No Response") && app.status !== canonicalStatus) {
      window.tjkGuardStatus(app, canonicalStatus, { interactive: !silent }).then(g => {
        if (g.ok) proceed(g.guard);
        else if (g.reason) toast(g.reason, "error");
      });
      return;
    }
    proceed();
  }, [toast]);

  // The app-level drawer now renders PipelineDrawer (same as Pipeline/Follow-Ups),
  // used by Insights citations and the command-palette deep dive. PipelineDrawer
  // fires onAction(app, actionId) with a button/action id — not a canonical status
  // — so map it the same way Pipeline does (pipeline.jsx MAP) before persisting via
  // handleAction. onStatusChange already passes a canonical status straight through.
  const handleDrawerAction = (app, actionId, eventDate) => {
    const MAP = {
      apply_manual: 'Applied', apply_claude: 'Applied', already_applied: 'Applied',
      offer: 'Offer', accept: 'Offer', reopen: 'Evaluated',
      Applied: 'Applied', Offer: 'Offer',
      'Phone Screen': 'Phone Screen', '1st Interview': '1st Interview', '2nd Interview': '2nd Interview', '3rd Interview': '3rd Interview',
      SKIP: 'SKIP', 'Not a Fit': 'Not a Fit', Closed: 'Closed', Rejected: 'Rejected', Discarded: 'Discarded', Passed: 'Passed', 'No Response': 'No Response',
    };
    const next = MAP[actionId];
    if (!next) return;
    handleAction(app, next, undefined, undefined, eventDate);
    // Leaving the active pipeline closes the drawer (parity with Pipeline).
    const TERMINAL = ['SKIP', 'Not a Fit', 'Closed', 'Rejected', 'Discarded', 'Passed', 'No Response'];
    if (TERMINAL.includes(next)) setDrawerApp(null);
  };

  // Stats for sidebar nav badges (Pipeline pending-decisions + Follow-Ups count)
  const stats = useMemo(() => {
    const pending = apps.filter(a => a.status === "Evaluated").length;
    return { pending, followups: followupCount, today: focusBadge, reviewAttention };
  }, [apps, followupCount, focusBadge, reviewAttention]);

  // Commands for palette
  const commands = useMemo(() => {
    const navCmds = [
      { section: "Navigate", icon: "▥", label: "Go to Pipeline",     run: () => setTab("pipeline") },
      { section: "Navigate", icon: "↻", label: "Go to Follow-Ups",   run: () => { setNetworkSub("followups"); setTab("network"); } },
      { section: "Navigate", icon: "◈", label: "Go to Interview",    run: () => setTab("interview") },
      { section: "Navigate", icon: "≡", label: "Go to Roles",        run: () => { setTab("pipeline"); setPipelineView("table"); } },
      { section: "Navigate", icon: "◍", label: "Go to LinkedIn",     run: () => setTab("linkedin-ssi") },
      { section: "Navigate", icon: "⇄", label: "Go to Referrals",    run: () => { setNetworkSub("referrals"); setTab("network"); } },
      { section: "Navigate", icon: "◎", label: "Go to TA Outreach",  run: () => { setNetworkSub("ta"); setTab("network"); } },
      { section: "Navigate", icon: "✦", label: "Go to Insights",     run: () => setTab("analytics") },
      { section: "Navigate", icon: "◇", label: "Go to Launchpad (setup)", run: () => setTab("launchpad") },
    ];
    const viewCmds = [
      { section: "View", icon: "◐", label: `Theme: ${tweaks.theme} → ${nextThemeAfter(tweaks.theme)}`, run: () => setTweak("theme", nextThemeAfter(tweaks.theme)) },
      { section: "View", icon: "≡", label: `Density: ${tweaks.density === "compact" ? "comfortable" : "compact"}`, run: () => setTweak("density", tweaks.density === "compact" ? "comfortable" : "compact") },
      { section: "View", icon: "▦", label: "Pipeline as Table",  run: () => { setTab("pipeline"); setPipelineView("table"); } },
    ];
    const actionCmds = [
      { section: "Actions", icon: "↗", label: "Filter Pipeline: Interviews only", run: () => { setTab("pipeline"); setFilters(f => ({ ...f, statuses: [...window.INTERVIEW_STAGES] })); } },
    ];
    const jumpCmds = apps.slice(0, 30).map(a => ({
      section: "Jump to role",
      icon: "›",
      label: `${a.company}: ${a.role}`,
      hint: a.status,
      run: () => { setDrawerApp(a); },
    }));
    return [...navCmds, ...viewCmds, ...actionCmds, ...jumpCmds];
  }, [apps, tweaks.theme, tweaks.density, setTweak, toast]);

  // Header-search persistence model: the input lives in <Topbar> and owns the
  // single `search` state. Some tabs share a namespace (company names — pipeline
  // / follow-ups / TA outreach / overview), so the search term carries across
  // those tabs. Other tabs are different namespaces (linkedin-ssi: influencer
  // names; dictionary: jargon) and start fresh when
  // entered. Clearing on entry OR exit of cluster A keeps the term scoped to
  // the user's intent.
  const SEARCH_CLUSTER_A = useMemo(() => new Set(["pipeline", "followups", "network"]), []);
  const prevTabRef = useRef(tab);
  useEffect(() => {
    const wasInA = SEARCH_CLUSTER_A.has(prevTabRef.current);
    const nowInA = SEARCH_CLUSTER_A.has(tab);
    if (!nowInA || !wasInA) setSearch("");
    prevTabRef.current = tab;
  }, [tab, SEARCH_CLUSTER_A]);

  // Universal search: debounce the top-bar term and fetch cross-entity matches
  // (people + companies) for the dropdown. Cleared under 2 chars.
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) { setSearchResults({ people: [], companies: [] }); return; }
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`)
        .then(r => (r.ok ? r.json() : { people: [], companies: [] }))
        .then(d => { if (!cancelled) setSearchResults({ people: d.people || [], companies: d.companies || [] }); })
        .catch(() => { if (!cancelled) setSearchResults({ people: [], companies: [] }); });
    }, 150);
    return () => { cancelled = true; clearTimeout(t); };
  }, [search]);

  // Apply a pending universal-search filter to the destination tab. Defined AFTER
  // the cluster-clear effect above so it wins the same-tick tab switch; also fires
  // when only pendingSearch changes (a jump while already on the destination tab).
  useEffect(() => {
    if (pendingSearch != null) { setSearch(pendingSearch); setPendingSearch(null); }
  }, [tab, pendingSearch]);

  // Route a universal-search pick to the right destination, reusing the existing
  // deep-link hand-offs. Contacts open their drawer; a company row opens the
  // pipeline drawer for that exact posting (falling back to filtered Roles
  // when the row is not in memory); a referral lands on Referrals filtered by name.
  const pickResult = (item) => {
    if (!item) return;
    switch (item.type) {
      case "ta":        openTaContact(item.id); setSearch(""); break;
      case "referral":  openReferral(item.name); break;
      case "company": {
        const app = apps.find(a => String(a.id) === String(item.id));
        if (app) { setDrawerApp(app); setSearch(""); }
        else { setPendingSearch(item.company || item.name); setPipelineView("table"); setTab("pipeline"); }
        break;
      }
      default: break;
    }
  };

  const searchPlaceholder = useMemo(() => {
    switch (tab) {
      case "pipeline":       return "Search company, role, source…";
      case "followups":      return "Search company, role…";
      case "network":        return "Search contacts: name, company, firm…";
      case "linkedin-ssi":   return "Search influencer name…";
      default:               return "Search by company, role, status…";
    }
  }, [tab]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || "").toLowerCase();
      const inField = tag === "input" || tag === "textarea";
      // ⌘K / Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault(); setCmdOpen(true); return;
      }
      if (inField) return;
      if (e.key === "/") { e.preventDefault(); document.querySelector(".search input")?.focus(); return; }
      // Numeric tab-switch hotkeys (1-9) removed per user request — use sidebar clicks instead.
      if (e.key === "?") setCmdOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', color:'var(--text-mute)', fontFamily:'var(--mono)', fontSize:13 }}>
      Loading trajecktory data…
    </div>
  );

  return (
    <div className="app" data-density={tweaks.density}>
      <window.Sidebar tab={tab} setTab={setTab} stats={stats} setupState={setupState} onDataChanged={refreshApps} version={version} sha={sha} />

      <div className="main">
        <window.Topbar
          search={search} setSearch={setSearch}
          searchPlaceholder={searchPlaceholder}
          searchResults={searchResults}
          onPickResult={pickResult}
          lastSync={lastSync}
          theme={tweaks.theme} setTheme={(t) => setTweak("theme", t)}
          themeOptions={THEME_OPTIONS}
          openCmd={() => setCmdOpen(true)}
        />

        <div className="content" data-screen-label={`trajecktory · ${tab}`} data-tab={tab}>
          {!updateHidden && window.UpdateBanner ? <window.UpdateBanner info={updateInfo} toast={toast} onDismiss={() => setUpdateHidden(true)} /> : null}
          {handEditedFiles.length ? (
            <div role="alert" style={{ margin:'0 0 14px', padding:'10px 14px', borderRadius:8, border:'1px solid var(--danger, #ef4444)', background:'rgba(239, 68, 68, 0.12)', fontSize:13 }}>
              <strong>Saving paused.</strong> These files were edited outside the app: {handEditedFiles.join(', ')}. Nothing was saved. Saving to these files remains paused.
            </div>
          ) : null}
          {tab === "focus"     && <window.FocusTab toast={toast} onFocusDataChanged={refreshFocusBadge} />}
          {tab === "coach"     && window.CoachTab && <window.CoachTab toast={toast} />}
          {tab === "pipeline"  && <window.PipelineTab  apps={apps} view={pipelineView} setView={setPipelineView} filters={filters} setFilters={setFilters} onOpen={setDrawerApp} onQuickAction={handleAction} onDataChanged={refreshApps} search={search} compTweaks={compBands(setupState, tweaks)} />}
          {tab === "analytics" && <window.AnalyticsTab apps={apps} onOpen={setDrawerApp} setTab={setTab} toast={toast} />}
          {tab === "interview" && <window.InterviewTab apps={apps} toast={toast} />}
          {tab === "network" && <window.NetworkTab view={networkSub} setView={setNetworkSub} search={search} pendingTaOpen={pendingTaOpen} onTaOpenConsumed={() => setPendingTaOpen(null)} openTaContact={openTaContact} apps={apps} onAction={handleAction} toast={toast} />}
          {tab === "linkedin-ssi" && <window.LinkedInSSITab toast={toast} />}
          {tab === "launchpad" && <window.SetupTab toast={toast} setTab={setTab} />}
        </div>
      </div>

      {drawerApp && window.PipelineDrawer && (
        <window.PipelineDrawer
          app={drawerApp}
          onClose={() => setDrawerApp(null)}
          onAction={handleDrawerAction}
          onStatusChange={(a, s, eventDate) => handleAction(a, s, undefined, undefined, eventDate)}
          isStale={() => false}
          onFollowupChange={refreshApps}
        />
      )}
      {debriefPrompt && window.DebriefModal && (
        <window.DebriefModal prompt={debriefPrompt} toast={toast}
          onClose={(saved) => { setDebriefPrompt(null); if (saved) refreshApps(); }} />
      )}
      {schedulePrompt && window.ScheduleModal && (
        <window.ScheduleModal prompt={schedulePrompt}
          onClose={(result) => { const p = schedulePrompt; setSchedulePrompt(null); p && p.resolve(result); }} />
      )}
      <window.CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} commands={commands} />
      {window.CoachFloating && <window.CoachFloating toast={toast} />}
      <window.ToastStack toasts={toasts} />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
