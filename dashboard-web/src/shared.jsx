// Shared components: Sidebar, Topbar, pills, drawer, command palette, toasts
const { useState: useStateS, useEffect: useEffectS, useRef: useRefS, useMemo: useMemoS } = React;

window.tjkPressable = function tjkPressable(onPress) {
  return {
    role: 'button',
    tabIndex: 0,
    onClick: onPress,
    onKeyDown(event) {
      if (event.target !== event.currentTarget || event.target.closest('input, button, a')) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      onPress(event);
    },
  };
};

// ---------- User identity (for draft signature blocks) ----------
// Populated by app.jsx from GET /api/identity so the client bundle hardcodes no
// name / email / phone. Read lazily at click time; falls back to empty strings
// before the fetch resolves (the signature just omits whatever isn't loaded).
window.myIdentity = () => (typeof window !== 'undefined' && window.__TJK_IDENTITY) || {};
window.mySignoff = () => `Best,\n${window.myIdentity().fullName || ''}`;
window.myEmailSignature = () => {
  const m = window.myIdentity();
  const lines = ['Best,', m.fullName || ''];
  const contact = [m.phoneDisplay, m.email].filter(Boolean).join(' | ');
  const links = [m.linkedinDisplay, m.portfolioHost].filter(Boolean).join(' | ');
  if (contact) lines.push(contact);
  if (links) lines.push(links);
  return lines.join('\n');
};

// Metrics dictionary surfaces
const metricEntry = (dict, id) => Array.isArray(dict)
  ? dict.find(metric => metric.id === id)
  : dict?.[id];

window.honestRate = function honestRate(k, n, pct = n ? (k / n) * 100 : null) {
  if (pct == null) return 'not logged';
  const rounded = Math.round(pct);
  if (k > 0 && rounded === 0) return '<1%';
  if (k < n && rounded === 100) return '>99%';
  return `${rounded}%`;
};

window.placeTip = function placeTip(anchorRect, tipWidth, tipHeight) {
  if (!anchorRect) return {};
  const width = Math.min(320, window.innerWidth - 16);
  const sidebar = document.querySelector('.sidebar');
  const minimum = sidebar ? sidebar.getBoundingClientRect().right + 8 : 8;
  const maximum = window.innerWidth - width - 8;
  let left = anchorRect.left;
  if (left + width > window.innerWidth) left = anchorRect.right - width;
  left = Math.max(minimum, Math.min(left, maximum));

  const measuredHeight = tipHeight || 0;
  const below = anchorRect.bottom + 8;
  const above = anchorRect.top - measuredHeight - 8;
  const style = {
    position: 'fixed',
    width,
    maxWidth: width,
    left,
    transform: 'none',
    pointerEvents: 'none',
    zIndex: 60,
  };
  if (below + measuredHeight <= window.innerHeight - 8) return { ...style, top: below };
  if (above >= 8) return { ...style, top: above };
  return { ...style, top: 8, maxHeight: window.innerHeight - 16, overflowY: 'auto' };
};

window.useAnchoredTip = function useAnchoredTip() {
  const [open, setOpen] = React.useState(false);
  const [tipStyle, setTipStyle] = React.useState({});
  const anchorRef = React.useRef(null);
  const tipRef = React.useRef(null);

  React.useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const anchor = anchorRef.current;
      const tip = tipRef.current;
      if (!anchor || !tip) return;
      setTipStyle(window.placeTip(
        anchor.getBoundingClientRect(),
        tip.offsetWidth || 0,
        tip.offsetHeight || 0,
      ));
    };
    place();
    const frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [open]);

  React.useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const anchorProps = {
    ref: anchorRef,
    onMouseEnter: () => setOpen(true),
    onMouseLeave: () => setOpen(false),
    onFocus: () => setOpen(true),
    onBlur: () => setOpen(false),
  };
  return { open, anchorProps, tipStyle, tipRef };
};

window.FixedTip = function FixedTip({ anchor, children, className = '' }) {
  const ref = React.useRef(null);
  const [style, setStyle] = React.useState(() => window.placeTip(anchor, 0, 0));
  React.useLayoutEffect(() => {
    if (!anchor) return undefined;
    const place = () => setStyle(window.placeTip(
      anchor,
      ref.current?.offsetWidth || 0,
      ref.current?.offsetHeight || 0,
    ));
    place();
    const frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [anchor]);
  return <div ref={ref} className={`tip fixed-tip ${className}`} role="tooltip" style={style}>{children}</div>;
};

window.MetricTip = function MetricTip({ id, dict, extraRows = [], tipId, tipRef, tipStyle }) {
  const metric = metricEntry(dict, id);
  if (!metric) return null;
  const rows = [
    ['Definition', metric.definition],
    ['Formula', metric.formula],
    ['Window', metric.window],
    ['Why', metric.why],
    ['What to do', metric.do],
    ...extraRows,
  ].filter(row => row && row[1] !== null && row[1] !== undefined && row[1] !== '');
  return (
    <div ref={tipRef} className="tip metric-tip" id={tipId} role="tooltip" style={tipStyle}>
      <div className="tip-head"><b>{metric.label}</b></div>
      {rows.map(([label, value]) => (
        <div className="tip-row" key={label}><span className="l">{label}</span><span className="v">{value}</span></div>
      ))}
      {metric.benchmark && (
        <div className="tip-row"><span className="l">Benchmark</span><span className="v">{metric.benchmark.text} ({metric.benchmark.source}, {metric.benchmark.year})</span></div>
      )}
      <div className="tip-co">Definitions {metric.version || dict?.version || window.METRICS_VERSION || ''}</div>
    </div>
  );
};

let metricTipSeq = 0;
window.MetricTile = function MetricTile({ id, dict, value, sub, rate, floor, limit, available = true, insight, extraRows = [] }) {
  const metric = metricEntry(dict, id) || { label: id };
  const tipId = React.useRef(`metric-tip-${++metricTipSeq}`).current;
  const { open, anchorProps, tipStyle, tipRef } = window.useAnchoredTip();
  const effectiveFloor = floor ?? metric.floor;
  const effectiveLimit = limit ?? metric.limit;
  let shown = value;
  let rateSub = null;
  if (available === false) shown = 'not logged';
  else if (rate) {
    shown = rate.sufficient ? window.honestRate(rate.k, rate.n, rate.pct) : `${rate.k} of ${rate.n}`;
    rateSub = rate.sufficient ? `${rate.k} of ${rate.n}` : 'too few to rate';
  }
  const numeric = typeof value === 'number' ? value : null;
  const shortFloor = effectiveFloor != null && numeric != null && numeric < effectiveFloor;
  const overLimit = effectiveLimit != null && numeric != null && numeric > effectiveLimit;
  const verdict = available === false ? 'var(--text-mute)'
    : effectiveFloor != null || effectiveLimit != null
      ? shortFloor || overLimit ? 'var(--orange)' : 'var(--green)'
      : 'var(--text)';
  const rateBand = rate?.sufficient ? [`95% band`, `${Math.round(rate.lo)} to ${Math.round(rate.hi)}%`] : null;
  return (
    <div {...anchorProps} className="kpi metric-kpi" tabIndex={0} aria-describedby={tipId}>
      <span className="kpi-label">{metric.label}</span>
      <span className="kpi-value" style={{ color: verdict }}>{shown}</span>
      {(sub || rateSub) && <span className="kpi-delta">{sub || rateSub}</span>}
      {insight && <span className="kpi-insight">{insight}</span>}
      {open && <window.MetricTip id={id} dict={dict} tipId={tipId} tipRef={tipRef} tipStyle={tipStyle} extraRows={[...(rateBand ? [rateBand] : []), ...extraRows]} />}
    </div>
  );
};

// ---------- Canonical icon set ----------
// One source of truth so PI / TI / REC_I and any subtab icons stay visually
// identical. Loads via shared.js which is imported before every page file.
window.ICON = {
  // navigation / structure
  pulse:     'M22 12h-4l-3 9L9 3l-3 9H2',
  grid2:     'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  list:      'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  layers:    'M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  chart:     'M3 3v18h18M7 14l4-4 3 3 5-6',
  trend:     'M22 7l-8.5 8.5-5-5L2 17',
  // people / orgs
  users:     'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  building:  'M3 21h18M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M19 21V11a1 1 0 0 0-1-1h-3M9 7h2M9 11h2M9 15h2',
  briefcase: 'M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2',
  userPlus:  'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M20 8v6M23 11h-6',
  // actions / motion
  send:      'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  outbound:  'M12 19V5M5 12l7-7 7 7',
  inbound:   'M12 5v14M5 12l7 7 7-7',
  refresh:   'M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6M21 12a9 9 0 0 1-15 6.7L3 16',
  undo:      'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-1',
  arrowR:    'M5 12h14M13 6l6 6-6 6',
  chevR:     'M9 6l6 6-6 6',
  // utility
  search:    'M11 11m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M21 21l-4.3-4.3',
  x:         'M18 6 6 18M6 6l12 12',
  check:     'M20 6 9 17l-5-5',
  scale:     'M12 3v18M8 21h8M4 7h16M4 7l-2.5 6h5zM20 7l-2.5 6h5z',
  flag:      'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
  star:      'M12 2l3 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.9 21l1.2-6.8-5-4.9 6.9-1z',
  zap:       'M13 2 3 14h9l-1 8 10-12h-9z',
  spark:     'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8',
  clock:     'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 2',
  msg:       'M21 11.5a8.4 8.4 0 0 1-9 8.4 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-4.2A8.4 8.4 0 0 1 4 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z',
  mail:      'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 7l-10 6L2 7',
  pen:       'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  copy:      'M9 9h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2zM5 15H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1',
  ext:       'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3',
  download:  'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  filter:    'M22 3H2l8 9.5V19l4 2v-8.5z',
  sort:      'M3 6h18M6 12h12M10 18h4',
  rocket:    'M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.1 2.1 0 0 0-2.9 0zM12 15l-3-3a22 22 0 0 1 8-10c2.6 0 4 1.4 4 4a22 22 0 0 1-10 8zM9 12H4s.5-2.8 2-4 4 0 4 0M12 15v5s2.8-.5 4-2 0-4 0-4',
};

// ---------- Status Pill ----------
window.StatusPill = function StatusPill({ status, size = "md", reason }) {
  const meta = window.STATUS_META[status] || window.STATUS_META.Evaluated;
  return (
    <span className="pill mono" style={{ background: meta.bg, color: meta.color, fontSize: size === "sm" ? 10 : 11 }}>
      <span className="dot" style={{ background: meta.color }}></span>
      {status.toUpperCase()}{status === "Passed" ? ` · ${window.passedReasonLabel(reason).toUpperCase()}` : ""}
    </span>
  );
};

// ---------- Score chip with bar ----------
window.ScoreChip = function ScoreChip({ score }) {
  if (score == null) return <span className="score-chip" style={{ color: "var(--text-mute)" }}>N/A</span>;
  const c = window.scoreColor(score);
  const pct = ((score - 1) / 4) * 100;
  return (
    <span className="score-chip" style={{ color: c }}>
      <span className="bar"><i style={{ width: `${pct}%`, background: c }} /></span>
      {score.toFixed(1)}
    </span>
  );
};

// ---------- Independent draft grading ----------
window.tjkGradeDraft = async function tjkGradeDraft({ body, subject, surfaceId, gradeContext, signal }) {
  const response = await window.tjkMutate('/api/drafts/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body, subject, surfaceId, gradeContext }),
    signal,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.error) throw new Error(result.error || `Draft review failed (${response.status})`);
  return result.review || null;
};

// Draft grading is deliberately opt-in. Keep the synchronous default false so
// no draft surface can start a review before the startup setting arrives.
window.tjkDraftGrading = false;
window.tjkGetJson('/api/setup/models')
  .then(state => { window.tjkDraftGrading = state.draftGrading === true; })
  .catch(() => { window.tjkDraftGrading = false; });

// ---------- Draft review badge (0-100) ----------
window.DraftScoreBadge = function DraftScoreBadge({ review, reviewOf, pending, onRerun, onImprove, busy, improving }) {
  const [open, setOpen] = React.useState(false);
  if (!review && !pending && !onRerun && !onImprove) return null;

  const badgeColor = (s) =>
    s == null ? "#71717a" : s >= 80 ? "#22c55e" : s >= 60 ? "#eab308" : "#ef4444";
  const scorePrefix = reviewOf === 'original' ? 'was ' : '';
  const scoreProvenance = reviewOf === 'self'
    ? 'self-scored'
    : reviewOf === 'independent' || reviewOf === 'original' ? 'independent' : '';
  const scoreTitle = reviewOf === 'self'
    ? 'The model graded its own draft and tends to score about ten points high.'
    : reviewOf === 'independent' || reviewOf === 'original'
      ? 'This score comes from an independent review of the draft.'
      : 'Draft review score.';

  // The fixes lead, the score follows. Calibration measured the inline score
  // running about ten points high with only a moderate rank correlation, so it
  // earns a review cue and not a headline. The fixes quote the draft directly
  // and are actionable whatever the number says.
  const fixes = (review && review.topFixes) || [];

  return (
    <div style={{ marginTop: 6, fontSize: 12 }}>
      {fixes.length > 0 && (
        <ul style={{ margin: "0 0 6px", paddingLeft: 16, lineHeight: 1.5 }}>
          {fixes.map((fix, i) => (
            <li key={i} style={{ marginBottom: 2 }}>{fix}</li>
          ))}
        </ul>
      )}
      {review && (
        <button
          className="btn sm"
          onClick={() => setOpen(!open)}
          title={scoreTitle}
          style={{
            color: badgeColor(review.score),
            border: `1px solid ${badgeColor(review.score)}33`,
            background: `${badgeColor(review.score)}11`,
            fontWeight: 600,
            gap: 4,
            display: "inline-flex",
            alignItems: "center",
          }}
        >
          {scorePrefix}{review.score}/100{review.incomplete ? ' (partial)' : ''}
          {scoreProvenance && <span style={{ color: 'var(--text-mute)', fontSize: 10 }}>{scoreProvenance}</span>}
          <span style={{
            display: "inline-block",
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.15s",
            fontSize: 10,
          }}>&#9660;</span>
        </button>
      )}
      {pending && !review && (
        <span
          className="btn sm"
          style={{
            color: badgeColor(null),
            border: `1px solid ${badgeColor(null)}33`,
            background: `${badgeColor(null)}11`,
            fontWeight: 600,
            gap: 4,
            display: "inline-flex",
            alignItems: "center",
            cursor: "default",
          }}
        >
          grading...
        </span>
      )}
      {onImprove && (
        <button
          className="btn sm"
          onClick={onImprove}
          disabled={improving}
          style={{ marginLeft: 6, fontSize: 11 }}
        >
          {improving ? "Improving..." : "Improve this draft"}
        </button>
      )}
      {open && review && (
        // --bg-surface and --bg-card were never defined, so this fell through to
        // literal white and rendered a glaring panel in the dark theme. Use the
        // real tokens. Width is capped because a dimension list is two short
        // columns and does not need the full drawer width to be readable.
        <div style={{
          marginTop: 6,
          padding: "8px 10px",
          border: "1px solid var(--border-2)",
          borderRadius: 6,
          background: "var(--panel-2)",
          fontSize: 11.5,
          lineHeight: 1.5,
          maxWidth: 320,
        }}>
          {review.dimensions && review.dimensions.length > 0 && (
            <div style={{ marginBottom: 6 }}>
              {review.dimensions.map((dim) => (
                <div key={dim.id} style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  padding: "2px 0",
                }}>
                  <span style={{ color: "var(--text-dim)" }}>{dim.name || dim.id.replace(/_/g, " ")}</span>
                  <span style={{ fontWeight: 600, color: badgeColor(dim.score * 10) }}>{dim.score}/10</span>
                </div>
              ))}
            </div>
          )}
          {/* Fixes are rendered above the pill, not here. Repeating them inside
              the expanded panel would bury the dimension breakdown that is the
              only thing this panel adds. */}
        </div>
      )}
    </div>
  );
};

// ---------- Where a generated file lives ----------
// The tailored resume's path was rendered as plain text in the persistent report
// panel, so the one durable place it appeared was the one place you could not
// click it. A working link existed only in the toast shown straight after an
// apply, and dismissing that toast lost it for good — which is exactly backwards,
// since the file matters most weeks later, not in the ten seconds after it is
// written.
//
// One implementation, shared, because this is the third helper these two report
// panels both need and the previous two drifted when each grew its own copy.
// Allow only http/https/mailto in data-derived hrefs; collapse anything else
// (javascript:, data:, vbscript:, ...) to '#'. React does not block javascript:
// URLs, so an unsanitized href built from imported/agent-written data is a
// stored-XSS sink (security: CWE-79). Wrap every data-derived href in this.
window.safeHref = function safeHref(u) {
  const s = String(u == null ? '' : u).trim();
  const lc = s.toLowerCase();
  return (lc.startsWith('http://') || lc.startsWith('https://') || lc.startsWith('mailto:')) ? s : '#';
};

// Where "Open JD" should point for an application row. A real web posting opens
// live; a self-sourced role whose url is a local: path (or the $file garbage a
// broken batch wrote) has no live URL, so we fall back to its in-repo JD snapshot
// rendered at /jd-preview/. Returns null when neither exists — callers MUST hide
// the button then, because the old code fed the local: url through safeHref, got
// '#', and a target="_blank" anchor on '#' opened a whole new dashboard tab.
window.jdHref = function jdHref(app) {
  if (!app) return null;
  const web = window.safeHref(app.url);
  if (web !== '#') return web;
  if (app.jdSnapshot) {
    const f = String(app.jdSnapshot).split(/[\\/]/).pop();
    if (f && f.endsWith('.md')) return `/jd-preview/${encodeURIComponent(f)}`;
  }
  return null;
};

window.outputHref = function outputHref(p) {
  if (!p) return null;
  const f = String(p).split(/[\\/]/).pop();
  // .md is rendered rather than downloaded; everything else is served as-is.
  return f.endsWith('.md') ? `/output-preview/${f}` : `/output/${f}`;
};

// ---------- Files this application produced ----------
// Reads /api/artifacts/:id, which FINDS the generated files rather than trusting
// a recorded path. The report's `docx` field is never written by the apply flow —
// zero of 439 real reports carry it — so anything keyed on it renders for nobody.
// Renders nothing at all when there is nothing to show, since an empty "Files"
// block on a role you have not applied to is just noise.
window.ApplyArtifacts = function ApplyArtifacts({ app }) {
  const [a, setA] = React.useState(null);
  React.useEffect(() => {
    if (!app) return;
    const ctrl = new AbortController();
    fetch(`/api/artifacts/${app.id}`, { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : null))
      .then(d => setA(d))
      .catch(err => { if (err.name !== 'AbortError') setA(null); });
    return () => ctrl.abort();
  }, [app?.id]);

  if (!a || (!a.resume && !a.cover)) return null;
  const link = (file, label) => file ? (
    <a className="btn sm" href={window.outputHref(file)} target="_blank" rel="noreferrer" title={file}>{label} ↗</a>
  ) : null;
  return (
    <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <span style={{ fontSize: 11, color: 'var(--text-mute)' }}>Files for this application:</span>
      {link(a.resume, 'Tailored resume')}
      {link(a.cover, 'Cover letter')}
    </div>
  );
};

// ---------- How the score works ----------
// "If I don't understand how we arrived at a score, how can I trust the score?"
// was the sharpest question in a first-install session, and nothing in the app
// answered it. The score drives every apply-or-skip decision, so a number the
// user cannot interrogate is a number they are right to distrust.
//
// The honest explanation matters more than a tidy one. This is NOT arithmetic:
// the model reads the posting against the CV and the saved priorities and forms
// a judgment, then reports the five dimensions as its reasoning. Nothing
// recomputes the headline from the bars. Both report panels used to print a
// "total" above those bars anyway, and because they summed differently one
// showed 14/20 while the other showed 14/25 for the same report whose headline
// was 3.0/5. Three numbers, no two agreeing, on the one figure the product asks
// to be trusted. Those totals are gone; this panel replaces them by saying what
// the bars actually are.
window.ScoreExplainer = function ScoreExplainer({ open, onClose, scoreSource }) {
  if (!open) return null;
  const derived = scoreSource === 'derived';
  const Dim = ({ name, children }) => (
    <div style={{ marginBottom: 7 }}>
      <b style={{ color: 'var(--text)', fontWeight: 500 }}>{name}</b>
      <span style={{ color: 'var(--text-dim)' }}> {children}</span>
    </div>
  );
  const Band = ({ range, meaning }) => (
    <div style={{ display: 'flex', gap: 10, marginBottom: 3 }}>
      <span className="mono" style={{ minWidth: 74, color: 'var(--text)' }}>{range}</span>
      <span style={{ color: 'var(--text-dim)' }}>{meaning}</span>
    </div>
  );
  return (
    <div style={{ marginTop: 10, padding: '12px 14px', borderRadius: 'var(--r-card)', background: 'var(--panel-2)', border: '1px solid var(--border)', fontSize: 12, lineHeight: 1.6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9 }}>
        <b style={{ color: 'var(--text)' }}>How this score works</b>
        <button className="btn ghost sm" onClick={onClose}>Close</button>
      </div>

      {derived ? (
        <p style={{ margin: '0 0 10px', color: 'var(--text-dim)' }}>
          The number is computed, not guessed. trajecktory rates the role out of 5 on each dimension below, with the evidence for each rating, then takes the weighted average and subtracts for red flags. You own the weights in your profile, so the score reflects <i>your</i> priorities. It weighs:
        </p>
      ) : (
        <p style={{ margin: '0 0 10px', color: 'var(--text-dim)' }}>
          This is a <b style={{ color: 'var(--text)', fontWeight: 500 }}>legacy score</b>, rated by judgment under an older rubric before scores were computed. It is kept as it was, not recomputed. Newer roles are scored by the weighted method below. It weighs:
        </p>
      )}

      <Dim name="Resume match.">How closely your real experience lines up with what they are asking for.</Dim>
      <Dim name="Target fit.">Whether this is the kind of role you said you want.</Dim>
      <Dim name="Level.">Whether the seniority matches: title versus real scope.</Dim>
      {/* Pay is listed here because it IS rated and shown, but the old wording said
          it was compared to the market and implied it counted. Neither is true: it is
          rated against the band the user set, and it carries no weight. Leaving that
          uncorrected means the bar shows a 5 while adding nothing, with the explainer
          insisting it was weighed. */}
      <Dim name="Pay.">Rated against the band you set, not the market. Shown but not counted: missing a target you could still live with should not lower a number that decides whether you apply. Pay below your hard floor caps the score instead.</Dim>
      <Dim name="Location.">Whether the location, remote policy, and logistics work for you.</Dim>
      <Dim name="Build depth.">How much hands-on building the role demands against what your resume can credibly support. Shown but not counted: a builder mismatch caps the score instead.</Dim>
      <Dim name="Red flags.">Anything that counts against the role. This is the only one that subtracts.</Dim>

      <p style={{ margin: '10px 0 6px', color: 'var(--text)' }}>What the number means</p>
      <Band range="4.5 and up" meaning="Strong match. Apply now." />
      <Band range="4.0 to 4.4" meaning="Good match. Worth applying." />
      <Band range="3.5 to 3.9" meaning="Decent but not ideal. Apply if you have a specific reason." />
      <Band range="Below 3.5" meaning="Recommend against applying." />

      <p style={{ margin: '10px 0 0', color: 'var(--text-dim)' }}>
        Some things cap the score no matter how good the rest looks. A role that needs deeper hands-on building than your resume supports, needs you on site somewhere you said you will not work, or needs visa sponsorship you cannot get, stays low even when everything else fits.
      </p>
      <p style={{ margin: '8px 0 0', color: 'var(--text-dim)' }}>
        Most jobs are not a 4. Roughly one in five is. If everything scored well the score would not be telling you anything.
      </p>
      <p style={{ margin: '8px 0 0', color: 'var(--text-mute)' }}>
        {derived
          ? 'The bars above are those dimensions. With your weights they add up to the number, minus the red-flag penalty. Pay is shown but not counted, and a cap overrides the total when one applies.'
          : 'The bars above are the reasoning behind the number, not the maths that produced it, so they will not add up to it.'}
      </p>
    </div>
  );
};

// ---------- POSTING ----------
// The job posting text, kept after the posting itself is gone. A posting comes
// down the day it is filled, and the report only ever stored the URL, so by the
// time a later interview round arrives the link is usually dead. A tester
// reached a fifth round 45 days after the posting had vanished and only had
// something to prepare from because they had personally copied it elsewhere.
//
// When there is no snapshot the tab says so plainly rather than showing an empty
// panel: older evaluations predate this, and a blank tab reads like a bug.
window.PostingPanel = function PostingPanel({ app }) {
  const [state, setState] = React.useState({ loading: true });

  React.useEffect(() => {
    if (!app) return;
    setState({ loading: true });
    const ctrl = new AbortController();
    fetch(`/api/jd/${app.id}`, { signal: ctrl.signal })
      .then(async r => (r.ok ? { ok: true, ...(await r.json()) } : { ok: false }))
      .then(d => setState({ loading: false, ...d }))
      .catch(err => { if (err.name !== 'AbortError') setState({ loading: false, ok: false }); });
    return () => ctrl.abort();
  }, [app?.id]);

  if (state.loading) return <div style={{ color: 'var(--text-mute)', fontFamily: 'var(--mono)', fontSize: 12 }}>Loading posting…</div>;

  if (!state.ok) {
    return (
      <div className="cs-callout">
        <div className="cs-callout-label">No saved copy of this posting</div>
        <div className="cs-callout-body" style={{ lineHeight: 1.6 }}>
          This role was evaluated before trajecktory started keeping the posting text, so only the link survives.
          {window.jdHref(app) ? <> The original is <a href={window.jdHref(app)} target="_blank" rel="noreferrer">still worth a try</a>, though postings usually come down once they are filled.</> : null}
          <div style={{ marginTop: 8, color: 'var(--text-mute)' }}>Evaluations from now on save the text automatically, so it is here when you prepare for a later round.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="col" style={{ gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>
          Saved when this role was evaluated, so it survives the posting being taken down.
        </span>
        {window.jdHref(app) && <a className="btn sm" href={window.jdHref(app)} target="_blank" rel="noreferrer">Original ↗</a>}
      </div>
      <div className="mono dim" style={{ fontSize: 10.5 }}>{state.path}</div>
      <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 12, lineHeight: 1.6, color: 'var(--text)', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 'var(--r-card)', padding: 12, margin: 0, maxHeight: '60vh', overflowY: 'auto' }}>{state.text}</pre>
    </div>
  );
}

// ---------- Sidebar ----------
window.Sidebar = function Sidebar({ tab, setTab, stats, setupState, onDataChanged, version, sha }) {
  // Numeric (1-9) keyboard hotkeys for tab switching removed per user request.
  // The `hint` field is gone too. Pipeline carries the pending-decisions badge
  // now that the standalone Overview tab is folded into Pipeline → Overview.
  const items = [
    { key: "focus",         label: "Today",              icon: "◔", badge: stats.today || null },
    { key: "coach",         label: "AI Coach",           icon: "◉" },
    { key: "pipeline",      label: "Pipeline",           icon: "▥", badge: stats.pending },
    { key: "network",       label: "Network",            icon: "◎", badge: stats.followups || null },
    { key: "linkedin-ssi",  label: "Social",             icon: "◍" },
    { key: "interview",     label: "Interview",          icon: "◈" },
    // Review moved under Insights (first subtab); its Gmail-health nudge rides
    // the Insights item now. Connect moved under Follow-Ups.
    { key: "analytics",     label: "Insights",           icon: "✦", attention: stats.reviewAttention || null },
  ];

  // Launchpad: front-and-centre with an incomplete-count badge while setup is
  // unfinished; demoted to a quiet "Setup" hub entry once everything is ready.
  if (setupState) {
    const refine = window.LP_REFINE || [];
    const incomplete = refine.filter(id => (setupState.sections?.[id]?.status || "empty") !== "complete").length;
    if (setupState.firstRun || incomplete > 0) {
      items.unshift({ key: "launchpad", label: "Launchpad", icon: "◇", badge: incomplete || null });
    } else {
      items.push({ key: "launchpad", label: "Setup", icon: "◇" });
    }
  }
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark trajecktory">
          <svg width="22" height="22" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <circle cx="14" cy="50" r="3.2" fill="#5D5D66"/>
            <path d="M14 50 C 27 46 41 35 50 14" stroke="#C4B5FD" strokeWidth="5" strokeLinecap="round"/>
            <circle cx="50" cy="14" r="7" fill="#C4B5FD"/>
          </svg>
        </div>
        <div className="brand-text">
          <strong className="mono">traje<span style={{ color: "var(--accent)" }}>ck</span>tory</strong>
          <span>
            {version ? `v${version}` : "Career Pipeline"}
            {sha ? <span className="mono" style={{ opacity: 0.6 }} title="running checkout (dev); * = uncommitted changes">{` · ${sha}`}</span> : null}
          </span>
        </div>
      </div>

      <div className="sidebar-scroll">
      <div className="nav-group">
        <div className="nav-label">Navigate</div>
        {items.map(it => (
          <div key={it.key} className={`nav-item ${tab === it.key ? "active" : ""}`} {...window.tjkPressable(() => setTab(it.key))} aria-current={tab === it.key ? 'page' : undefined}>
            <span className="mono" style={{ width: 14, textAlign: "center", color: tab === it.key ? "var(--accent)" : "inherit" }}>{it.icon}</span>
            <span>{it.label}</span>
            {it.badge ? (
              <span className="kbd" style={{ background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)", fontWeight: 700 }}>{it.badge}</span>
            ) : it.attention === "reconnect" ? (
              <span className="kbd" title="Gmail connection expired. Reconnect to resume catching replies and bounces"
                style={{ background: "var(--red)", color: "#fff", borderColor: "var(--red)", fontWeight: 700 }}>!</span>
            ) : it.attention === "stale" ? (
              <span title="No email check in over a week. Open Insights, then Review, to sync"
                style={{ marginLeft: "auto", width: 7, height: 7, borderRadius: "50%", background: "var(--accent)", flexShrink: 0 }} />
            ) : null}
          </div>
        ))}
      </div>

      <window.WorkflowPanel onDataChanged={onDataChanged} />
      </div>
    </aside>
  );
};

// ── WorkflowPanel ─────────────────────────────────────────────────────────────
// Click-driven morning workflow. Each button shells out to a node script
// via the /api/workflow endpoint. Two of the steps (Agent Scan, Evaluate
// Pipeline) need a Claude Code session, so they show a copy-to-clipboard
// command instead of running directly.
window.WorkflowPanel = function WorkflowPanel({ onDataChanged }) {
  const { useState, useRef, useEffect } = React;
  const [jobs, setJobs] = useState({});            // { stepId: { status, summary, error, output } }
  const [claudeSignedIn, setClaudeSignedIn] = useState(false);
  const [claudeLoginMsg, setClaudeLoginMsg] = useState('');
  const [trust, setTrust] = useState({ ok: true, message: '', losing: [] });
  const [trustBusy, setTrustBusy] = useState(false);
  const [pasteVal, setPasteVal] = useState('');
  const [pasteForceVal, setPasteForceVal] = useState('');
  const [pasteBusy, setPasteBusy] = useState(false);
  const [pasteMsg, setPasteMsg] = useState('');
  const [hasKey, setHasKey] = useState(false);       // API key present AND billed to it (effective)
  const [pendingCount, setPendingCount] = useState(null);   // URLs waiting to evaluate
  const [needsManual, setNeedsManual] = useState([]);       // URLs the eval couldn't read → paste
  const [evalSummary, setEvalSummary] = useState('');       // plain "what the last batch did" line
  // Pre-eval spend gate (Slice 7.3). Holds { step, n, cost, hasKey, batch, pending }
  // while the confirm is open; null when closed. The one paid, walk-away step
  // (batch Evaluate) gets an "evaluate N for ~$X" confirm before it spends.
  const [spendGate, setSpendGate] = useState(null);
  // Manual housekeeping steps collapse under an Advanced disclosure (Slice 7.5).
  // The default flow remains Scan, Liveness Gate, then Evaluate.
  const [showAdvanced, setShowAdvanced] = useState(false);
  const pollersRef = useRef({});

  // Agent Scan and Evaluate Pipeline spawn the bundled Claude CLI, which needs a
  // one-time sign-in (`claude auth login`). The sign-in control lives here, next to the steps
  // that use it (it used to be buried in the Setup First-Evaluation step).
  useEffect(() => {
    const check = () => fetch('/api/claude-status').then(r => r.json())
      .then(d => {
        setClaudeSignedIn(!!d.signedIn);
        // Signed in is not the same as able to work: an untrusted workspace makes
        // Claude Code drop this project's permissions.allow list, and the agent
        // loses WebFetch/WebSearch — the only way it can read a posting. Surface
        // it here so the user sees it before paying for a run that cannot score.
        setTrust({ ok: d.workspaceTrusted !== false, message: d.trustMessage || '', losing: d.trustLosing || [] });
      }).catch(() => {});
    check();
    // After the user signs in via the popped console and tabs back, re-check so
    // the button flips to "✓ Signed in to Claude" without a manual reload.
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, []);

  // The EFFECTIVE key state (a key is saved AND billing is set to key) decides which
  // workflow shows: plan-mode / keyless users get the lean plan-only steps; key users
  // get the promoted "power" pipeline whose evals bill the key (off the plan quota).
  // /api/setup/models returns the effective hasKey (it accounts for the Models & Cost
  // billing toggle). Re-check on focus and on 'trj:models-changed' so saving a key or
  // flipping billing flips this without a reload.
  useEffect(() => {
    const check = () => window.tjkGetJson('/api/setup/models')
      .then(d => setHasKey(!!d.hasKey)).catch(() => {});
    check();
    window.addEventListener('focus', check);
    window.addEventListener('trj:models-changed', check);
    return () => { window.removeEventListener('focus', check); window.removeEventListener('trj:models-changed', check); };
  }, []);

  // One-click repair for the trust warning above. Never fires on its own.
  function fixWorkspaceTrust() {
    setTrustBusy(true);
    window.tjkMutate('/api/setup/trust-workspace', { method: 'POST' }).then(r => r.json()).then(res => {
      if (res.ok) setTrust({ ok: true, message: '', losing: [] });
      else setTrust(t => ({ ...t, fixMsg: res.error || 'Could not update the Claude Code config. Fix it by hand and reload.' }));
    }).catch(() => setTrust(t => ({ ...t, fixMsg: 'Could not reach the server.' })))
      .finally(() => setTrustBusy(false));
  }

  function signInClaude() {
    setClaudeLoginMsg('Opening a sign-in window…');
    window.tjkMutate('/api/claude-login', { method: 'POST' }).then(r => r.json()).then(res => {
      if (res.error) { setClaudeLoginMsg(res.error); return; }
      setClaudeLoginMsg(res.bundled
        ? 'A console window opened. Follow its prompts to sign in, then run Agent Scan or Evaluate Pipeline.'
        : 'Tried to open a sign-in console. If nothing appeared, open a terminal and run "claude auth login" once.');
    }).catch(() => setClaudeLoginMsg('Could not open the sign-in window.'));
  }

  // How many URLs are waiting to be evaluated (unchecked "- [ ]" in pipeline.md).
  // Shown on the Evaluate step so the user sees the queue depth without me telling them.
  const loadPending = () => fetch('/api/pipeline/pending').then(r => r.json()).then(d => setPendingCount(d.pending)).catch(() => {});
  // Postings the eval couldn't read (Workday/Ashby SPAs). It logs them instead of
  // stitching a JD from search results; the user confirms live + pastes the JD.
  const loadNeedsManual = () => fetch('/api/pipeline/needs-manual').then(r => r.json()).then(d => setNeedsManual(d.items || [])).catch(() => {});
  const resolveNeedsManual = (url) => window.tjkMutate('/api/pipeline/needs-manual/resolve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) }).then(() => loadNeedsManual()).catch(() => {});
  useEffect(() => { loadPending(); loadNeedsManual(); }, []);
  // Clear any in-flight pollers (agent steps, deep dives, paste) on unmount.
  useEffect(() => () => { Object.values(pollersRef.current).forEach(clearInterval); }, []);

  // Paste a JD (URL or full text) for a self-sourced deep evaluation.
  function submitPaste() {
    const v = pasteVal.trim();
    if (!v) return;
    setPasteBusy(true); setPasteMsg('');
    const body = /^https?:\/\//i.test(v) ? { url: v } : { jd: v };
    if (v === pasteForceVal) body.force = true;
    if (hasKey) body.power = true;
    window.tjkMutate('/api/agent/deep', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(r => r.json().then(b => ({ ok: r.ok, b })))
      .then(({ ok, b }) => {
        if (!ok || b.error || !b.jobId) {
          setPasteBusy(false);
          setPasteMsg(b.error || 'Could not start the evaluation.');
          if (!ok && b.duplicate) setPasteForceVal(v);
          return;
        }
        setPasteVal(''); setPasteMsg('Evaluating…');
        const poll = setInterval(() => {
          fetch(`/api/agent/status/${b.jobId}`).then(r => r.status === 404 ? { status: 'interrupted' } : r.json()).then(job => {
            if (job.status === 'done' || job.status === 'error' || job.status === 'interrupted') {
              clearInterval(poll); delete pollersRef.current['paste']; setPasteBusy(false);
              setPasteMsg(job.status === 'done' ? 'Done. See the Pipeline tab.'
                : job.status === 'interrupted' ? 'Interrupted. The dashboard restarted. Try again.'
                : (job.error || 'Evaluation failed.'));
              if (job.status === 'done') onDataChanged && onDataChanged();
            }
          }).catch(() => { clearInterval(poll); delete pollersRef.current['paste']; setPasteBusy(false); setPasteMsg('Interrupted. The dashboard restarted. Try again.'); });
        }, 2000);
        pollersRef.current['paste'] = poll;
      })
      .catch(e => { setPasteBusy(false); setPasteMsg(e.message); });
  }

  // Default flow (Slice 7.5): the three daily scans (Expand Coverage → API Scan →
  // Agent Scan) → Liveness Gate → Evaluate, identical on both rails (only who-pays
  // differs). Evaluate rolls through the queue in batches and owns scoring. The
  // `section` field is metadata only; DEFAULT_ORDER /
  // ADVANCED_ORDER below decide what shows where.
  const STEPS = [
    { id: 'discover',  label: 'Expand Coverage',     hint: 'Register new companies',    type: 'auto'   },
    { id: 'api-scan',  label: 'API Scan',            hint: 'Reads job boards, free',    type: 'auto'   },
    { id: 'cli-scan',  label: 'Agent Scan',          hint: 'Widen via Claude search',   type: 'agent', mode: 'scan',
      command: '/trajecktory scan' },
    { id: 'gate',      label: 'Liveness Gate',       hint: 'Flags closed jobs',      type: 'auto'   },
    { id: 'cli-eval',  label: 'Evaluate',            hint: 'Full reports, rolling',      type: 'agent', mode: 'pipeline',
      command: '/trajecktory pipeline' },
    { id: 'derive',    label: 'Derive Scores',       hint: 'Compute report scores',       type: 'auto'   },
    // ── Advanced (collapsed by default) ─────────────────────────────────────────
    { id: 'merge',     label: 'Merge Tracker',       hint: 'TSVs → applications.md',     type: 'auto',  section: 'advanced' },
    { id: 'verify',    label: 'Verify Actionable',   hint: 'Re-checks links, logs only',      type: 'auto',  section: 'advanced' },
    { id: 'health',    label: 'Health Check',        hint: 'Checks your tracker and reports for problems', type: 'auto', section: 'advanced' },
  ];

  // Poll an agent job to completion, resilient to the server vanishing mid-run.
  // A 404 (job gone with no snapshot), a server-marked 'interrupted' status, or
  // two consecutive fetch failures all settle the job as 'interrupted' — so the
  // UI shows "run interrupted, retry" instead of spinning forever at its last
  // count. onUpdate fires each live tick; onSettled gets the terminal job.
  function pollAgentJob(jobId, key, { onUpdate, onSettled }) {
    let fails = 0;
    const stop = (job) => { clearInterval(poll); delete pollersRef.current[key]; onSettled && onSettled(job); };
    const poll = setInterval(() => {
      fetch(`/api/agent/status/${jobId}`)
        .then(r => (r.status === 404 ? { status: 'interrupted' } : r.json()))
        .then(job => {
          if (job && job.status === 'interrupted') return stop({ status: 'interrupted' });
          fails = 0;
          onUpdate && onUpdate(job);
          if (job && (job.status === 'done' || job.status === 'error')) stop(job);
        })
        .catch(() => { fails += 1; if (fails >= 2) stop({ status: 'interrupted' }); });
    }, 2000);
    pollersRef.current[key] = poll;
  }

  // Wire an Evaluate or Scan step's poller into the jobs state. Also used to
  // re-attach to a run still in flight after a page reload (see the mount effect).
  function attachAgentPoll(step, jobId) {
    pollAgentJob(jobId, step.id, {
      onUpdate: (job) => setJobs(j => ({ ...j, [step.id]: job })),
      onSettled: (job) => {
        if (job.status === 'interrupted') {
          setJobs(j => ({ ...j, [step.id]: { ...(j[step.id] || {}), status: 'interrupted' } }));
        } else {
          setJobs(j => ({ ...j, [step.id]: job }));
          if (job.status === 'done') {
            onDataChanged && onDataChanged();
            // A finished Evaluate batch auto-runs its housekeeping (Derive, Merge, Health;
            // Verify is intentionally excluded — see runPostEvalChain), then shows a
            // plain one-line summary so the count never moves without a visible reason.
            if (step.id === 'cli-eval') {
              runPostEvalChain(jobId);
              Promise.all([
                fetch('/api/pipeline/pending').then(r => r.json()).catch(() => ({})),
                fetch('/api/pipeline/needs-manual').then(r => r.json()).catch(() => ({})),
              ]).then(([p, nm]) => {
                const scored = job.evaluationsDone || 0;
                const pend = p.pending || 0;
                const cr = (nm.items || []).length;
                const msg = `Batch: ${scored} scored · ${pend} still queued` + (cr ? ` · ${cr} need your paste (couldn't read)` : '');
                setEvalSummary(msg);
                toast && toast(msg, scored ? 'success' : (cr ? 'warn' : 'info'));
              });
            }
          }
          if (step.id === 'cli-eval') { loadPending(); loadNeedsManual(); }
        }
      },
    });
  }

  // Run a deterministic /api/workflow step to completion; resolves with its
  // terminal status. Used to chain post-Evaluate housekeeping sequentially.
  function runAutoStepAsync(id) {
    return new Promise((resolve) => {
      setJobs(j => ({ ...j, [id]: { status: 'running', summary: 'Starting…' } }));
      window.tjkMutate(`/api/workflow/${id}`, { method: 'POST' })
        .then(r => r.json())
        .then(({ jobId, error }) => {
          if (error || !jobId) { setJobs(j => ({ ...j, [id]: { status: 'error', error: error || 'failed to start' } })); return resolve('error'); }
          const poll = setInterval(() => {
            fetch(`/api/workflow/status/${jobId}`).then(r => r.json()).then(job => {
              if (job.status === 'done' || job.status === 'error' || job.status === 'interrupted') {
                clearInterval(poll); delete pollersRef.current[id];
                setJobs(j => ({ ...j, [id]: job }));
                if (job.status === 'done') onDataChanged && onDataChanged();
                resolve(job.status);
              }
            }).catch(() => { clearInterval(poll); resolve('error'); });
          }, 2000);
          pollersRef.current[id] = poll;
        })
        .catch(err => { setJobs(j => ({ ...j, [id]: { status: 'error', error: err.message } })); resolve('error'); });
    });
  }

  // Post-Evaluate housekeeping chain: derive scores, merge tracker, health. Verify Actionable is
  // deliberately NOT auto-run: it cannot detect closures on Workday/Ashby SPAs (its
  // liveness check returns inconclusive and keeps the row), so it silently culled
  // some live rows while missing dead ones, and the count drops it caused read as a
  // bug. Run it by hand from the sidebar if you want a dead-link sweep.
  async function runPostEvalChain(evaluateJobId) {
    const claim = await window.tjkMutate('/api/workflow/post-eval', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ evaluateJobId }),
    }).then(r => r.json()).catch(() => ({ error: 'claim-failed' }));
    if (claim.skipped === 'already-ran' || claim.error) return;
    if (await runAutoStepAsync('derive') === 'error') return;
    if (await runAutoStepAsync('merge') === 'error') return;
    await runAutoStepAsync('health');
  }

  // Open the pre-eval spend gate for the batch Evaluate step. Evaluate rolls
  // through the queue in batches (7.1), so N is the queue capped by the rolling
  // session cap (TJK_EVAL_ROLL_MAX) — the real walk-away amount, which is exactly
  // what the guardrail should price. Per-eval cost comes from /api/setup/models
  // (batch cost ÷ batch size); the queue depth and cap from /api/pipeline/pending
  // and /api/agent/roll-config. If a fetch fails we still open the gate (cost
  // unknown) rather than spending silently — no paid run starts without a look.
  function openSpendGate(step) {
    Promise.all([
      window.tjkGetJson('/api/setup/models'),
      fetch('/api/agent/roll-config').then(r => r.json()).catch(() => ({})),
      // Fetch the queue depth FRESH here rather than trust the pendingCount state,
      // which can lag a scan/reconcile and would make the gate say "nothing queued"
      // when there is real work. Falls back to the state if the fetch fails.
      fetch('/api/pipeline/pending').then(r => r.json()).then(d => d.pending).catch(() => null),
    ])
      .then(([m, roll, freshPending]) => {
        const evalS = (m.sections || []).find(s => s.key === 'eval') || {};
        // Cost math divides the batch estimate by the batch it was priced at
        // (models units); the copy shows the real runtime batch (roll.batch,
        // which honors the test cap). They match in normal operation.
        const modelUnits = evalS.unitsPerRun || roll.batch || 5;
        const displayBatch = roll.batch || evalS.unitsPerRun || 5;
        const cap = roll.rollMax || displayBatch;
        const pend = freshPending != null ? freshPending : (pendingCount != null ? pendingCount : cap);
        const n = Math.max(0, Math.min(pend, cap));
        const perEval = (evalS.costs && evalS.current && modelUnits) ? (evalS.costs[evalS.current] / modelUnits) : null;
        const cost = perEval != null ? perEval * n : null;
        setSpendGate({ step, n, cost, hasKey: !!m.hasKey, batch: displayBatch, cap, pending: pend });
      })
      .catch(() => {
        const pend = pendingCount != null ? pendingCount : null;
        setSpendGate({ step, n: pend, cost: null, hasKey, batch: null, cap: null, pending: pend });
      });
  }

  // Stop the rolling Evaluate chain (7.1). Clears the server's rolling flag so no
  // further batch starts; the batch in flight finishes on its own. Optimistically
  // flag the job so the button flips to "Stopping…" without waiting for a poll.
  function stopRolling() {
    setJobs(j => ({ ...j, ['cli-eval']: { ...(j['cli-eval'] || {}), rollStopping: true } }));
    window.tjkMutate('/api/agent/roll/stop', { method: 'POST' }).catch(() => {});
  }

  function runStep(step, opts = {}) {
    if (step.type === 'agent') {
      // Pre-eval spend gate (7.3): the batch Evaluate step is the one paid,
      // walk-away action, so confirm "N for ~$X" before it spends — unless the
      // user opted out for this session. Deep Dive / paste carry their own single
      // cost and are gated elsewhere; Agent Scan is free.
      if (step.mode === 'pipeline' && !opts.bypassGate && sessionStorage.getItem('trj.skipSpendGate') !== '1') {
        openSpendGate(step);
        return;
      }
      // Drives the user's local Claude Code in the background via /api/agent.
      setJobs(j => ({ ...j, [step.id]: { status: 'running', activity: 'Starting agent…' } }));
      // The batch Evaluate step routes through the API key (power) when one is set,
      // with the Opus deep-mode override. Other agent steps post no body.
      const agentBody = step.mode === 'pipeline' ? { power: hasKey } : null;
      window.tjkMutate(`/api/agent/${step.mode}`, agentBody
        ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(agentBody) }
        : { method: 'POST' })
        .then(r => r.json().then(body => ({ ok: r.ok, body })))
        .then(({ ok, body }) => {
          if (!ok || body.error || !body.jobId) {
            setJobs(j => ({ ...j, [step.id]: { status: 'error', error: body.error || 'failed to start' } }));
            return;
          }
          attachAgentPoll(step, body.jobId);
        })
        .catch(err => setJobs(j => ({ ...j, [step.id]: { status: 'error', error: err.message } })));
      return;
    }
    if (step.type === 'cli') {
      // Copy command to clipboard, mark as "queued" so user knows what to do
      navigator.clipboard?.writeText(step.command).catch(() => {});
      setJobs(j => ({ ...j, [step.id]: { status: 'cli-pending', summary: `Copied "${step.command}". Paste into Claude CLI, then click ✓ when done` } }));
      return;
    }
    setJobs(j => ({ ...j, [step.id]: { status: 'running', summary: 'Starting…' } }));
    window.tjkMutate(`/api/workflow/${step.id}`, { method: 'POST' })
      .then(r => r.json())
      .then(({ jobId, error }) => {
        if (error || !jobId) {
          setJobs(j => ({ ...j, [step.id]: { status: 'error', error: error || 'failed to start' } }));
          return;
        }
        const poll = setInterval(() => {
          fetch(`/api/workflow/status/${jobId}`)
            .then(r => r.json())
            .then(job => {
              if (job.status === 'done' || job.status === 'error' || job.status === 'interrupted') {
                clearInterval(poll);
                delete pollersRef.current[step.id];
                setJobs(j => ({ ...j, [step.id]: job }));
                // Merge Tracker / Verify wrote to applications.md — re-sync.
                if (job.status === 'done') { onDataChanged && onDataChanged(); loadPending(); }
              }
            })
            .catch(() => { clearInterval(poll); });
        }, 2000);
        pollersRef.current[step.id] = poll;
      })
      .catch(err => setJobs(j => ({ ...j, [step.id]: { status: 'error', error: err.message } })));
  }

  function markCliDone(stepId) {
    setJobs(j => ({ ...j, [stepId]: { status: 'done', summary: 'Marked complete' } }));
  }

  function statusGlyph(s) {
    if (!s)                  return { ch: '○', color: 'var(--text-mute)' };
    if (s === 'running')     return { ch: '◐', color: 'var(--yellow)' };
    if (s === 'cli-pending') return { ch: '⧖', color: 'var(--accent)' };
    if (s === 'done')        return { ch: '✓', color: 'var(--green)' };
    if (s === 'warn')        return { ch: '⚠', color: 'var(--yellow)' };
    if (s === 'interrupted') return { ch: '↻', color: 'var(--orange)' };
    if (s === 'error')       return { ch: '✕', color: 'var(--red)' };
    return { ch: '○', color: 'var(--text-mute)' };
  }

  // The step buttons stay single-flight per the (conservative) UI: while any agent
  // step runs, the other step buttons are disabled.
  const anyAgentRunning = STEPS.some(s => s.type === 'agent' && jobs[s.id]?.status === 'running');
  // Slice 7.4: a pasted-JD deep-dive may run alongside a rolling Evaluate. The
  // server only makes `scan` exclusive and allows one deep at a
  // time. So the paste box is gated on a running scan or another in-flight deep,
  // NOT on the pipeline chain that used to lock everything out.
  const scanRunning = jobs['cli-scan']?.status === 'running';
  const deepBusy = scanRunning || pasteBusy;
  // Derive/Merge/Verify/Health consume Evaluate Pipeline's output. Keep them disabled
  // while Evaluate is still running so clicking ahead doesn't show "0 to review".
  const evalRunning = jobs['cli-eval']?.status === 'running';
  const POST_EVAL = ['derive', 'merge', 'verify', 'health'];
  // ONE flow, both rails (Slice 7.5): the three daily scans in the order they are
  // run — Expand Coverage (register new companies) → API Scan (free ATS sweep) →
  // Agent Scan (widen via Claude search) — then Liveness Gate → Evaluate. The
  // three scans complement each other and run every session, so all three are
  // front-and-centre; only who-pays/batch-size differ by rail (handled server-
  // side). A finished Evaluate auto-runs Derive, Merge, Health (runPostEvalChain), so
  // those stay out of the default list.
  const DEFAULT_ORDER  = ['discover', 'api-scan', 'cli-scan', 'gate', 'cli-eval'];
  // Merge, Verify, and Health are manual housekeeping steps behind Advanced.
  const ADVANCED_ORDER = ['merge', 'verify', 'health'];
  const stepById = Object.fromEntries(STEPS.map(s => [s.id, s]));
  const defaultSteps  = DEFAULT_ORDER.map(id => stepById[id]).filter(Boolean);
  const advancedSteps = ADVANCED_ORDER.map(id => stepById[id]).filter(Boolean);
  // Auto-reveal Advanced if one of its steps has a job (running/just-finished), so
  // a housekeeping run is never hidden behind a collapsed section.
  const advancedOpen = showAdvanced || advancedSteps.some(s => jobs[s.id]);

  // Re-attach on mount: after a reload (or a server restart) the sidebar starts
  // blank, so ask the server for any running/interrupted agent job and either
  // resume its poller (still live) or surface it as interrupted (needs a retry),
  // instead of silently forgetting a run that was in flight.
  useEffect(() => {
    fetch('/api/agent/active').then(r => r.json()).then(list => {
      if (!Array.isArray(list)) return;
      const MODE_STEP = { pipeline: 'cli-eval', scan: 'cli-scan' };
      const seen = new Set();
      for (const job of list) {                 // list is newest-first
        const stepId = MODE_STEP[job.mode];
        if (!stepId || seen.has(stepId)) continue;
        seen.add(stepId);
        setJobs(j => ({ ...j, [stepId]: job }));
        if (job.status === 'running' && stepById[stepId]) attachAgentPoll(stepById[stepId], job.jobId);
      }
    }).catch(() => {});
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="workflow-panel">
      <div className="workflow-head">
        <span>Workflow</span>
        <button
          className="workflow-reset"
          title="Reset all steps"
          onClick={() => { setJobs({}); Object.values(pollersRef.current).forEach(clearInterval); pollersRef.current = {}; }}
        >↺</button>
      </div>

      {/* Sign in to Claude — Agent Scan + Evaluate Pipeline run on the bundled
          CLI's login, so the control lives here next to the steps that use it. */}
      <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', fontSize: 11 }}>
        {claudeSignedIn ? (
          <span style={{ color: 'var(--green)' }}>✓ Signed in to Claude{' '}
            <button onClick={signInClaude} title="Use this if a run says the sign-in expired"
              style={{ background: 'none', border: 'none', padding: 0, marginLeft: 4, color: 'var(--text-mute)', textDecoration: 'underline', fontSize: 11, cursor: 'pointer' }}>Sign in again</button>
          </span>
        ) : (
          <button onClick={signInClaude}
            title="One-time sign-in so Agent Scan and Evaluate Pipeline can run"
            style={{ background: 'none', border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: 6, padding: '2px 8px', fontSize: 11, cursor: 'pointer', width: '100%' }}>
            Sign in to Claude ⧉
          </button>
        )}
        {claudeLoginMsg && <div style={{ marginTop: 6, color: 'var(--text-mute)', lineHeight: 1.4 }}>{claudeLoginMsg}</div>}
      </div>

      {/* Workspace trust — Claude Code silently ignores this project's
          permissions.allow list until the folder is trusted, which costs the
          agent WebFetch and WebSearch and makes Scan burn money reading
          nothing. Agent runs are blocked while this shows, so it is a hard stop
          rather than advice. The fix flips a security flag, so it stays behind an
          explicit click. */}
      {!trust.ok && (
        <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', fontSize: 11, background: 'var(--warn-bg, rgba(255,176,32,0.08))' }}>
          <div style={{ color: 'var(--warn, #ffb020)', fontWeight: 600 }}>⚠ Folder not trusted by Claude Code</div>
          <div style={{ marginTop: 4, color: 'var(--text-mute)', lineHeight: 1.45 }}>
            {trust.losing?.length
              ? `The agent cannot use ${trust.losing.join(' or ')}, so Scan cannot read job postings. Runs are blocked until this is fixed.`
              : 'This project’s permission settings are being ignored. Runs are blocked until this is fixed.'}
          </div>
          <button onClick={fixWorkspaceTrust} disabled={trustBusy}
            title="Marks this folder as trusted in your Claude Code config (a backup is saved first)"
            style={{ marginTop: 6, background: 'none', border: '1px solid var(--warn, #ffb020)', color: 'var(--warn, #ffb020)', borderRadius: 6, padding: '2px 8px', fontSize: 11, cursor: trustBusy ? 'default' : 'pointer', width: '100%', opacity: trustBusy ? 0.6 : 1 }}>
            {trustBusy ? 'Trusting…' : 'Trust this folder'}
          </button>
          {trust.fixMsg && <div style={{ marginTop: 6, color: 'var(--text-mute)', lineHeight: 1.4 }}>{trust.fixMsg}</div>}
        </div>
      )}

      {/* Which engine the workflow runs on. The evaluate model (incl. Opus deep
          mode) and billing are configured in Setup → Models & cost. */}
      <div style={{ padding: '6px 10px', borderBottom: '1px solid var(--border)', fontSize: 10.5, color: 'var(--text-mute)', lineHeight: 1.4 }}>
        {hasKey ? (
          <div style={{ color: 'var(--text-mute)' }}>API key active: the whole workflow bills your API key, and Evaluate uses a bigger, faster batch. Switch billing to your Claude plan in Setup → Models &amp; cost to run on your subscription instead.</div>
        ) : (
          <span>Runs on your Claude plan. Set models &amp; billing in Setup → Models &amp; cost.</span>
        )}
      </div>

      {(() => {
        // One card renderer for both the default and Advanced lists (Slice 7.5).
        // stepLabel is passed in — default steps are numbered by position, Advanced
        // steps render bare — so the card body itself stays layout-agnostic.
        const renderStep = (step, stepLabel) => {
          const job = jobs[step.id];
          const g = statusGlyph(job?.status);
          const isRunning = job?.status === 'running';
          const isDone    = job?.status === 'done';
          const isAgent   = step.type === 'agent';
          const isCli     = step.type === 'cli';
          const isCliP    = job?.status === 'cli-pending';
          const agentBusy = isAgent && anyAgentRunning;
          const blockedByEval = evalRunning && POST_EVAL.includes(step.id);
          const card = (
            <div key={step.id} className={`workflow-step ${isDone ? 'done' : ''} ${isRunning ? 'running' : ''}`}>
              <button
                className="workflow-btn"
                disabled={isRunning || agentBusy || blockedByEval}
                onClick={() => runStep(step)}
                title={blockedByEval ? 'Waiting for Evaluate Pipeline to finish' : isAgent ? `Runs "${step.command}" in Claude Code (background)` : isCli ? `Copies "${step.command}" to clipboard` : `Runs: ${step.label}`}
              >
                <span className="workflow-status-glyph" style={{ color: g.color }}>{g.ch}</span>
                <span className="workflow-label">
                  <span className="workflow-name">{stepLabel}</span>
                  <span className="workflow-hint">
                    {step.id === 'cli-eval' && pendingCount != null
                      ? `${step.hint} · ${pendingCount} waiting`
                      : step.hint}
                  </span>
                </span>
              </button>
              {blockedByEval && (
                <div className="workflow-summary" style={{ color: 'var(--text-mute)' }}>waiting on Evaluate Pipeline…</div>
              )}
              {isCliP && (
                <button className="workflow-ack" title="Mark CLI step complete" onClick={() => markCliDone(step.id)}>✓</button>
              )}
              {isAgent && Array.isArray(job?.subSteps) && (
                <div className="workflow-substeps">
                  {job.subSteps.map(ss => {
                    const sg = statusGlyph(ss.status);
                    return (
                      <span key={ss.key} className="workflow-substep" title={ss.summary || ss.label}>
                        <span style={{ color: sg.color }}>{sg.ch}</span> {ss.label}
                      </span>
                    );
                  })}
                </div>
              )}
              {isAgent && isRunning && (() => {
                const elapsedMs = job.startedAt ? Date.now() - job.startedAt : 0;
                const fmt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`; };
                // ── Batch-aware Evaluate meter (7.2) ──
                // The Evaluate step rolls through the queue in batches, so a
                // per-batch "0 of 1" that resets each batch is confusing (it read
                // as "1 total" when the queue held more). Show the WHOLE chain:
                // evaluated-so-far across every batch, how many are still queued,
                // batch number, running cost, and elapsed. The bar tracks progress
                // through the known work (done / (done + queued)); if a scan adds
                // roles mid-run the queue honestly grows rather than a bar lying.
                if (step.id === 'cli-eval') {
                  // rollTotal counts completed batches; add the current batch's
                  // live count while running. (On the first batch rollTotal is
                  // unset, so this is just the current count.)
                  const chainDone = (job.rollTotal || 0) + (job.evaluationsDone || 0);
                  // Remaining: the server's post-reconcile pending when present,
                  // else the loaded count minus what the live batch has done.
                  const remaining = (typeof job.rollPending === 'number')
                    ? job.rollPending
                    : (pendingCount != null ? Math.max(0, pendingCount - (job.evaluationsDone || 0)) : null);
                  const known = remaining != null ? chainDone + remaining : null;
                  const pct = (known && known > 0) ? Math.min(100, Math.round((chainDone / known) * 100)) : null;
                  const costStr = (job.billedTo === 'api' && job.rollCost > 0)
                    ? ` · ~$${job.rollCost < 0.01 ? '0.01' : job.rollCost.toFixed(2)}` : '';
                  const stopping = job.rollStopping || job.rollStopped;
                  return (
                    <div className="workflow-summary" title={job.output || ''}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: 1 }}>
                          {chainDone} evaluated{remaining != null ? ` · ${remaining} queued` : ''} · batch {job.rollBatches || 1} · {fmt(elapsedMs)}{costStr}
                        </span>
                        <button disabled={stopping} onClick={stopRolling}
                          title="Stop after the current batch finishes"
                          style={{ background: 'none', border: '1px solid var(--orange, #ff8c42)', color: 'var(--orange, #ff8c42)', borderRadius: 4, padding: '1px 8px', fontSize: 10.5, cursor: stopping ? 'default' : 'pointer', opacity: stopping ? 0.6 : 1, flexShrink: 0 }}>
                          {stopping ? 'Stopping…' : 'Stop'}
                        </button>
                      </div>
                      {pct != null && (
                        <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, marginTop: 4, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: 'var(--accent)', transition: 'width .3s' }} />
                        </div>
                      )}
                      <div style={{ marginTop: 3, color: 'var(--text-mute)', fontSize: 10.5 }}>
                        {(job.activity || 'Working…')}{job.rollCap ? ` · cap ${job.rollCap}` : ''}
                      </div>
                    </div>
                  );
                }
                // Deep eval: a single posting → fraction + bar + rough ETA.
                const total = job.progressTotal;
                const rawDone = job.evaluationsDone || 0;
                const done = total > 0 ? Math.min(rawDone, total) : rawDone;
                if (total > 0) {
                  const eta = (done > 0 && done < total) ? ` · ~${fmt((elapsedMs / done) * (total - done))} left` : '';
                  return (
                    <div className="workflow-summary" title={job.output || ''}>
                      <div>Evaluated {done} of {total} · {fmt(elapsedMs)}{eta}</div>
                      <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, marginTop: 4, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${Math.round((done / total) * 100)}%`, background: 'var(--accent)', transition: 'width .3s' }} />
                      </div>
                    </div>
                  );
                }
                // Scan is open-ended discovery → elapsed + activity, no fake ETA.
                return (
                  <div className="workflow-summary" title={job.output || ''}>
                    {(job.activity || 'Working…')}{job.toolCount ? ` · ${job.toolCount} steps` : ''} · {fmt(elapsedMs)}
                  </div>
                );
              })()}
              {/* Terminal chain summary (7.2): once the chain ends, name why it
                  stopped so a finished run is legible instead of a frozen bar. */}
              {!isRunning && step.id === 'cli-eval' && job?.rollEndReason && typeof job.rollTotal === 'number' && (
                <div className="workflow-summary" style={{ color: 'var(--text-mute)' }}>
                  {job.rollTotal} evaluated across {job.rollBatches || 1} batch{(job.rollBatches || 1) === 1 ? '' : 'es'}
                  {(job.billedTo === 'api' && job.rollCost > 0) ? ` · ~$${job.rollCost.toFixed(2)}` : ''}
                  {' · '}
                  {job.rollEndReason === 'drained' ? 'queue cleared'
                    : job.rollEndReason === 'capped' ? `hit the session cap (${job.rollCap})`
                    : job.rollEndReason === 'stopped' ? 'stopped by you'
                    : job.rollEndReason === 'stall' ? 'stopped early — a batch evaluated nothing new'
                    : job.rollEndReason === 'error' ? 'stopped on an error'
                    : job.rollEndReason}
                  {typeof job.rollPending === 'number' && job.rollPending > 0 ? ` · ${job.rollPending} still queued` : ''}
                </div>
              )}
              {job?.summary && !(isAgent && isRunning) && (
                <div className="workflow-summary" title={job.output || ''}>{job.summary}</div>
              )}
              {job?.warning && (
                <div className="workflow-summary" style={{ color: 'var(--yellow)' }}>{job.warning}</div>
              )}
              {(job?.warnings || []).map((warning, index) => (
                <div key={`warning-${index}`} className="workflow-summary" style={{ color: 'var(--yellow)' }}>{warning}</div>
              ))}
              {job?.status === 'interrupted' && (
                <div className="workflow-summary" style={{ color: 'var(--orange)' }}>
                  {job.error || `Run interrupted${typeof job.progressTotal === 'number' && job.progressTotal > 0 && (job.evaluationsDone || 0) > 0 ? ` at ${Math.min(job.evaluationsDone, job.progressTotal)} of ${job.progressTotal}` : ''}. Click Run to retry.`}
                </div>
              )}
              {job?.error && job.status !== 'interrupted' && (
                <div className="workflow-summary" style={{ color: 'var(--red)' }}>{job.error}</div>
              )}
            </div>
          );
          return card;
        };
        return (
          <>
            <div className="workflow-steps">
              {defaultSteps.map((step, idx) => renderStep(step, `${idx + 1}. ${step.label.replace(/^\d+\.\s*/, '')}`))}
            </div>
            <button type="button" onClick={() => setShowAdvanced(v => !v)}
              title="Optional manual housekeeping steps"
              style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', borderTop: '1px solid var(--border)', color: 'var(--text-mute)', fontSize: 11, padding: '7px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 9 }}>{advancedOpen ? '▾' : '▸'}</span> Advanced
            </button>
            {advancedOpen && (
              <div className="workflow-steps">
                {advancedSteps.map(step => renderStep(step, step.label.replace(/^\d+\.\s*/, '')))}
              </div>
            )}
          </>
        );
      })()}

      {evalSummary && (
        <div style={{ borderTop: '1px solid var(--border)', padding: '8px 10px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', flex: 1, lineHeight: 1.4 }}>
            <span style={{ color: 'var(--text-mute)', fontWeight: 600 }}>LAST BATCH · </span>{evalSummary}
          </div>
          <button onClick={() => setEvalSummary('')} title="Dismiss"
            style={{ background: 'none', border: 'none', color: 'var(--text-mute)', cursor: 'pointer', fontSize: 12, flexShrink: 0 }}>×</button>
        </div>
      )}

      {needsManual.length > 0 && (
        <div style={{ borderTop: '1px solid var(--border)', padding: '8px 10px' }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--yellow)', marginBottom: 4 }}>
            ⚠ COULDN'T READ ({needsManual.length})
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-mute)', marginBottom: 6, lineHeight: 1.4 }}>
            These didn't load and aren't confirmed closed (usually Workday or other script-only sites). Open each, confirm it's live, paste its JD below, then clear it. No score was invented for these.
          </div>
          {needsManual.map(it => (
            <div key={it.url} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, fontSize: 10.5 }}>
              <a href={window.safeHref(it.url)} target="_blank" rel="noreferrer" title={it.url}
                style={{ color: 'var(--accent)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {(it.company || it.url) + (it.role ? ` · ${it.role}` : '')} ↗
              </a>
              <button onClick={() => resolveNeedsManual(it.url)} title="Clear once you've pasted the JD"
                style={{ background: 'none', border: '1px solid var(--border)', color: 'var(--text-mute)', borderRadius: 4, padding: '2px 6px', fontSize: 10, cursor: 'pointer', flexShrink: 0 }}>clear</button>
            </div>
          ))}
        </div>
      )}

      <div style={{ borderTop: '1px solid var(--border)', padding: '8px 10px' }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-mute)', marginBottom: 6 }}>PASTE A JD</div>
        <textarea value={pasteVal} onChange={e => { setPasteVal(e.target.value); setPasteForceVal(''); }} aria-label="Paste a job URL or JD text" placeholder="Paste a job URL or the full JD text…"
          style={{ width: '100%', height: 52, fontSize: 11, color: 'var(--text-dim)', border: '1px solid var(--border)', borderRadius: 6, padding: 6, background: 'var(--panel-2)', fontFamily: 'var(--mono)', resize: 'vertical', boxSizing: 'border-box' }} />
        <button onClick={submitPaste} disabled={deepBusy || !pasteVal.trim()}
          style={{ width: '100%', marginTop: 6, background: 'none', border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: 6, padding: '4px 8px', fontSize: 11, cursor: (deepBusy || !pasteVal.trim()) ? 'not-allowed' : 'pointer', opacity: (deepBusy || !pasteVal.trim()) ? 0.5 : 1 }}>
          {pasteBusy ? 'Evaluating…' : 'Evaluate (Sonnet) ⧉'}
        </button>
        <div style={{ fontSize: 10.5, color: 'var(--text-mute)', marginTop: 4, lineHeight: 1.4 }}>{pasteMsg || 'Self-sourced full evaluation.'}</div>
      </div>

      {/* Pre-eval spend gate (7.3). The one paid, walk-away step confirms before it
          spends. Cost is shown only on the API-key rail (real per-token charge); on
          the plan rail it says plainly there is no charge. "Don't ask again" sets a
          sessionStorage flag so a heavy day isn't nagged every batch. */}
      {spendGate && (
        <div role="dialog" aria-modal="true" aria-label="Confirm evaluation spend"
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}
          onClick={() => setSpendGate(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 'var(--r-card)', padding: 18, width: 340, maxWidth: '90vw', fontSize: 13, lineHeight: 1.5 }}>
            <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: 10 }}>Evaluate now?</div>
            {spendGate.n === 0 ? (
              <div style={{ color: 'var(--text-dim)' }}>Nothing is queued to evaluate right now. Scan or paste a JD first.</div>
            ) : spendGate.hasKey ? (
              <div style={{ color: 'var(--text-dim)' }}>
                Up to <b style={{ color: 'var(--text)' }}>{spendGate.n}</b> role{spendGate.n === 1 ? '' : 's'} will be evaluated
                {spendGate.cost != null ? <>, about <b style={{ color: 'var(--text)' }}>${spendGate.cost < 0.01 ? '0.01' : spendGate.cost.toFixed(2)}</b></> : null} on your API key.
                <div style={{ marginTop: 8, fontSize: 11.5, color: 'var(--text-mute)' }}>
                  {spendGate.batch ? <>Runs in batches of {spendGate.batch}, rolling through the queue until it drains or you press Stop. </> : null}
                  This is a local estimate from token counts, not your invoice. Set your real ceiling in your Anthropic console.
                </div>
              </div>
            ) : (
              <div style={{ color: 'var(--text-dim)' }}>
                Up to <b style={{ color: 'var(--text)' }}>{spendGate.n}</b> role{spendGate.n === 1 ? '' : 's'} will be evaluated on your Claude plan.
                <div style={{ marginTop: 8, fontSize: 11.5, color: 'var(--text-mute)' }}>
                  {spendGate.batch ? <>Runs in batches of {spendGate.batch}, rolling through the queue until it drains or you press Stop. </> : null}
                  No API charge — this runs on your subscription.
                </div>
              </div>
            )}
            {spendGate.n !== 0 && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 12, fontSize: 11.5, color: 'var(--text-mute)', cursor: 'pointer' }}>
                <input type="checkbox" checked={!!spendGate.dontAsk}
                  onChange={e => setSpendGate(s => ({ ...s, dontAsk: e.target.checked }))} />
                Don't ask again this session
              </label>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button className="btn ghost sm" onClick={() => setSpendGate(null)}>Cancel</button>
              {spendGate.n !== 0 && (
                <button className="btn sm" style={{ background: 'var(--accent)', color: 'var(--on-accent)', border: '1px solid var(--accent)' }}
                  onClick={() => {
                    if (spendGate.dontAsk) { try { sessionStorage.setItem('trj.skipSpendGate', '1'); } catch {} }
                    const step = spendGate.step;
                    setSpendGate(null);
                    runStep(step, { bypassGate: true });
                  }}>Evaluate</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Live "synced N ago" indicator. Driven by lastSync (set whenever the app
// refetches applications) plus a 1s tick, so it stays honest instead of the old
// hardcoded "synced 2s ago". Isolated in its own component so only this text
// re-renders each second, not the whole Topbar (and its search input).
window.SyncIndicator = function SyncIndicator({ lastSync }) {
  const [, setTick] = useStateS(0);
  useEffectS(() => {
    const t = setInterval(() => setTick(x => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  if (!lastSync) return null;
  const secs = Math.max(0, Math.round((Date.now() - lastSync) / 1000));
  const label = secs < 5 ? 'just now'
    : secs < 60 ? `${secs}s ago`
    : secs < 3600 ? `${Math.round(secs / 60)}m ago`
    : `${Math.round(secs / 3600)}h ago`;
  return <span className="muted" style={{ fontSize: 10.5 }}>· synced {label}</span>;
};

// ---------- Universal search dropdown ----------
// Results panel under the top search bar: people (TA / referrals) and
// companies (pipeline roles), each clickable to jump straight there. Positioned
// `fixed` off the search box's measured rect because `.topbar` has overflow:hidden
// and would clip an absolutely-positioned child. Reuses the cmdk-item/section
// styles the command palette already ships.
const USEARCH_ICON = { ta: '◎', referral: '⇄', company: '▥' };
window.UniversalSearchDropdown = function UniversalSearchDropdown({ anchorRef, results, active, onHover, onPick }) {
  const [rect, setRect] = React.useState(null);
  React.useLayoutEffect(() => {
    const measure = () => { const el = anchorRef && anchorRef.current; if (el) setRect(el.getBoundingClientRect()); };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [anchorRef]);
  const people = results.people || [];
  const companies = results.companies || [];
  const pos = rect
    ? { position: 'fixed', top: rect.bottom + 6, left: rect.left, width: rect.width }
    : { position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 6 };
  const row = (item, idx) => (
    <div
      key={item.type + '-' + item.id + '-' + idx}
      className={`cmdk-item ${idx === active ? 'active' : ''}`}
      onMouseEnter={() => onHover(idx)}
      onMouseDown={e => e.preventDefault()}  /* keep input focus so onClick registers */
      onClick={() => onPick(item)}
    >
      <span className="mono dim" style={{ fontSize: 11, width: 16 }}>{USEARCH_ICON[item.type] || '›'}</span>
      <span className="label">{item.name}{item.company ? <span className="dim" style={{ marginLeft: 6 }}>· {item.company}</span> : null}</span>
      {item.subtitle && <span className="hint">{item.subtitle}</span>}
    </div>
  );
  return (
    <div
      className="cmdk-list"
      style={{ ...pos, zIndex: 200, maxHeight: 380, background: 'var(--panel)', border: '1px solid var(--border-2)', borderRadius: 10, boxShadow: '0 20px 60px -20px rgba(0,0,0,0.7)' }}
      onMouseDown={e => e.preventDefault()}
    >
      {people.length > 0 && <div className="cmdk-section">People</div>}
      {people.map((it, i) => row(it, i))}
      {companies.length > 0 && <div className="cmdk-section">Companies</div>}
      {companies.map((it, i) => row(it, people.length + i))}
    </div>
  );
};

// ---------- Topbar ----------
window.Topbar = function Topbar({ search, setSearch, searchPlaceholder, theme, setTheme, themeOptions, openCmd, lastSync, searchResults, onPickResult }) {
  const opts = themeOptions && themeOptions.length ? themeOptions : [{ value: theme, label: theme }];
  const searchRef = React.useRef(null);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const results = searchResults || { people: [], companies: [] };
  const flat = [...(results.people || []), ...(results.companies || [])];
  const showDrop = open && search.trim().length >= 2 && flat.length > 0;

  React.useEffect(() => { setActive(0); }, [search]);

  const pick = (item) => { if (onPickResult) onPickResult(item); setOpen(false); };
  const onSearchKey = (e) => {
    if (!showDrop) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, flat.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); const it = flat[active]; if (it) pick(it); }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
  };

  return (
    <div className="topbar">
      <div className="search" ref={searchRef}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
        <input
          type="text"
          aria-label={searchPlaceholder || "Search"}
          placeholder={searchPlaceholder || "Search by company, role, status…"}
          value={search}
          onChange={e => { setSearch(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onSearchKey}
        />
        <span className="kbd-hint kbd">/</span>
        {showDrop && (
          <window.UniversalSearchDropdown
            anchorRef={searchRef}
            results={results}
            active={active}
            onHover={setActive}
            onPick={pick}
          />
        )}
      </div>

      <div className="row" style={{ marginLeft: "auto", gap: 10 }}>
        <button className="btn ghost sm" onClick={openCmd} title="Command palette (⌘K)">
          <span style={{ opacity: 0.7 }}>⌘</span>K
          <span className="cmdk-note" style={{ marginLeft: 6, opacity: 0.8 }}>commands</span>
        </button>

        <div className="conn">
          <span className="conn-dot"></span>
          <span>data/applications.md</span>
          <window.SyncIndicator lastSync={lastSync} />
        </div>

        <select
          className="theme-select"
          value={theme}
          onChange={e => setTheme(e.target.value)}
          title="Color theme"
          aria-label="Color theme"
        >
          {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
    </div>
  );
};

// ---------- Quick Copy Bar (relocated from the removed dead window.Drawer) ----------
// One-tap copy strip for what an external application form asks for (email, phone,
// links, certifications), sourced from window.myIdentity() so nothing personal is
// hardcoded. Global so the Pipeline drawer (pipeline.jsx, a separate IIFE) reuses it.
function QuickCopyBar() {
  const m = (window.myIdentity && window.myIdentity()) || {};
  const [copied, setCopied] = React.useState(null);
  const trunc = (s, n = 22) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const items = [
    ['Email', m.email], ['Phone', m.phone], ['LinkedIn', m.linkedin],
    ['Portfolio', m.portfolioUrl], ['GitHub', m.github],
    // Certifications contribute the name plus whatever an application form is
    // actually going to ask for. Before this the bar knew only the name, so the
    // number and dates were looked up by hand on every form.
    ...(Array.isArray(m.certificationEntries) && m.certificationEntries.length
      ? m.certificationEntries.flatMap(c => [
          [trunc(c.name), c.name],
          c.number  ? [`${trunc(c.name, 14)} no.`, c.number]  : null,
          c.expires ? [`${trunc(c.name, 14)} exp`, c.expires] : null,
        ].filter(Boolean))
      : (Array.isArray(m.certifications) ? m.certifications.filter(Boolean).map(c => [trunc(c), c]) : [])),
  ].filter(([, v]) => v);
  if (!items.length) return null;
  const copy = (label, val) => {
    try { navigator.clipboard.writeText(val); } catch { /* clipboard blocked */ }
    setCopied(label);
    setTimeout(() => setCopied(c => (c === label ? null : c)), 1200);
  };
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', padding: '8px 14px', borderTop: '1px solid var(--border)', background: 'var(--panel-2)' }}>
      <span style={{ fontSize: 11, color: 'var(--text-mute)', fontFamily: 'var(--mono)', marginRight: 2 }}>Quick copy:</span>
      {items.map(([label, val]) => (
        <button key={label} className="btn sm" style={{ fontSize: 11 }} title={`Copy: ${val}`} onClick={() => copy(label, val)}>
          {copied === label ? '✓ copied' : label}
        </button>
      ))}
    </div>
  );
}
// Exposed globally so the Pipeline drawer (pipeline.jsx, separate IIFE) can reuse it.
window.QuickCopyBar = QuickCopyBar;

// The condensed Gmail setup walkthrough, rendered in place rather than behind a
// link, because a user who is stuck will not go and find one. Lives here, not in
// review.jsx, because two surfaces show it: the Gmail card on Review, and the
// Launchpad booster where a new user meets the feature in the first place. The
// full version, with the troubleshooting table, is docs/gmail-setup.md.
//
// Only the steps that are easy to get wrong AND annoying to undo carry a warning.
window.GmailSetupSteps = function GmailSetupSteps() {
  const steps = [
    ['Create a project', 'At console.cloud.google.com. Any name. It is just a container.'],
    ['Enable the Gmail API', 'APIs & Services, Library, search Gmail API, Enable. Skip this and everything below still looks like it worked, then every mail check fails.'],
    ['Fill in the consent screen', 'User type External, your own address for the contact fields, and add your own address under Test users. Miss the test user and you get "access blocked" at the last step, with no explanation.'],
    ['Add the permissions', 'gmail.readonly finds replies and bounces. gmail.compose lets the Draft buttons work. Add both or you will be back here. For the Today calendar card, also enable the Google Calendar API and add calendar.readonly.'],
    ['Create the credentials', 'OAuth client ID, and set Application type to Desktop app. Not Web application: a desktop client works on any local port, so nothing has to be pre-registered and it keeps working when the port changes.'],
    ['Paste the two values', 'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET into dashboard-web/.env, then restart the dashboard. It reads that file once at startup, so an edit made while it is running does nothing.'],
  ];
  return (
    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
      <ol style={{ margin: 0, paddingLeft: 20, fontSize: 12, lineHeight: 1.7, color: 'var(--text-dim)' }}>
        {steps.map(([head, body]) => (
          <li key={head} style={{ marginBottom: 6 }}>
            <b style={{ color: 'var(--text)', fontWeight: 500 }}>{head}.</b> {body}
          </li>
        ))}
      </ol>
      <p style={{ fontSize: 11.5, color: 'var(--text-mute)', margin: '10px 0 0', lineHeight: 1.6 }}>
        Google will warn you that the app is unverified. That is expected: it is your app, in your project, used by you. Click Advanced, then continue. Full walkthrough including what to do when something goes wrong: docs/gmail-setup.md in your trajecktory folder.
      </p>
    </div>
  );
};

// Gmail connection state, fetched ONCE per page load and shared by every draft
// button. There can be dozens on screen (one per contact), so each fetching for
// itself would hammer an endpoint that may refresh a token. A single in-flight
// promise is reused, and subscribers are notified when it lands.
let _gmailState = null;          // null = not fetched; object = the health payload
let _gmailPending = null;        // the in-flight fetch, shared
const _gmailSubs = new Set();
function useGmailState() {
  const [s, setS] = useStateS(_gmailState);
  useEffectS(() => {
    if (_gmailState) return;
    _gmailSubs.add(setS);
    if (!_gmailPending) {
      _gmailPending = fetch('/api/google/health').then(r => r.json())
        // A failure must not disable the button: unknown is treated as available,
        // so the worst case is the old behaviour (click, get told what is wrong)
        // rather than a control the user cannot press for no visible reason.
        .catch(() => ({ configured: true, connected: true, healthy: true, reason: 'unknown' }))
        .then(j => { _gmailState = j; _gmailSubs.forEach(fn => fn(j)); _gmailSubs.clear(); return j; });
    }
    return () => _gmailSubs.delete(setS);
  }, []);
  return s;
}

// Create-a-Gmail-draft button. POSTs the composed email to /api/google/draft,
// which creates a DRAFT and never sends (the server has no send path). If the
// connected token predates the compose scope the route returns needsReconnect and
// we nudge a reconnect. Shared by the TA and follow-up composers.
// Renders nothing without a recipient address (a draft needs a "to").
//
// When Gmail is not usable the button is DISABLED, never hidden. Hiding it means a
// user never learns the capability exists; disabling it with the reason on hover
// makes the feature discoverable at the exact place they would have used it, which
// is the only place the explanation is worth anything.
window.GmailDraftBtn = function GmailDraftBtn({ to, subject, body, size = "sm" }) {
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const gmail = useGmailState();
  React.useEffect(() => { setDone(false); }, [to, subject, body]);
  if (!to) return null;
  // Undefined state (still loading) counts as usable: the button is enabled for a
  // moment before the answer arrives, which is better than flickering disabled.
  const blocked = gmail && gmail.configured === false ? 'setup'
    : gmail && !gmail.connected ? 'connect'
    : gmail && !gmail.healthy ? 'reconnect'
    : null;
  const blockedWhy = blocked === 'setup'
    ? 'Gmail drafts need a one-time Gmail setup first. Insights, then Review, then "How to set this up".'
    : blocked === 'connect'
    ? 'Connect Gmail to draft from here. Insights, then Review.'
    : blocked === 'reconnect'
    ? 'Your Gmail connection expired. Reconnect on Insights, then Review.'
    : null;
  const create = async () => {
    if (busy || done) return;
    setBusy(true);
    try {
      const res = await window.tjkMutate('/api/google/draft', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, subject: subject || '', body: body || '' }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) {
        // The check stays until the message changes. It used to clear after four
        // seconds, which is about when the user is over in Gmail and cannot see it.
        setDone(true);
        window.tjkToast?.('Draft created in Gmail. Review and send it there.', 'success');
      } else if (res.status === 403 && d.needsReconnect) {
        window.tjkToast?.('Reconnect Gmail to enable drafts (Review tab, then Connect).', 'error');
      } else {
        window.tjkToast?.(d.error || 'Could not create the Gmail draft.', 'error');
      }
    } catch {
      window.tjkToast?.('Could not reach Gmail.', 'error');
    } finally { setBusy(false); }
  };
  return (
    <button className={"btn " + size} onClick={create} disabled={busy || !body || !!blocked}
      title={blockedWhy || "Create a draft in your Gmail Drafts folder (never sends)"}>
      {busy ? "Drafting…" : done ? "In Gmail Drafts ✓" : "Gmail draft"}
    </button>
  );
};

// ---------- Command Palette ----------
window.CommandPalette = function CommandPalette({ open, onClose, commands }) {
  const [q, setQ] = useStateS("");
  const [idx, setIdx] = useStateS(0);
  const inputRef = useRefS();

  useEffectS(() => {
    if (open) { setQ(""); setIdx(0); setTimeout(() => inputRef.current?.focus(), 50); }
  }, [open]);

  const filtered = useMemoS(() => {
    if (!q) return commands;
    const ql = q.toLowerCase();
    return commands.filter(c => c.label.toLowerCase().includes(ql) || (c.section || "").toLowerCase().includes(ql));
  }, [q, commands]);

  useEffectS(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      if (e.key === "ArrowDown") { e.preventDefault(); setIdx(i => Math.min(i + 1, filtered.length - 1)); }
      if (e.key === "ArrowUp")   { e.preventDefault(); setIdx(i => Math.max(i - 1, 0)); }
      if (e.key === "Enter") {
        e.preventDefault();
        const cmd = filtered[idx];
        if (cmd) { cmd.run(); onClose(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, idx, filtered, onClose]);

  if (!open) return null;

  // group by section
  const bySection = {};
  filtered.forEach((c, i) => {
    const s = c.section || "Actions";
    (bySection[s] ||= []).push({ ...c, _i: i });
  });

  return (
    <div className="cmdk-back" onClick={onClose}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Command palette" onClick={e => e.stopPropagation()}>
        <input ref={inputRef} className="cmdk-input" aria-label="Command palette search" placeholder="Type a command or search…" value={q} onChange={e => { setQ(e.target.value); setIdx(0); }} />
        <div className="cmdk-list">
          {filtered.length === 0 && <div className="no-data">No matches</div>}
          {Object.entries(bySection).map(([sec, items]) => (
            <div key={sec}>
              <div className="cmdk-section">{sec}</div>
              {items.map(c => (
                <div
                  key={c.label + c._i}
                  className={`cmdk-item ${c._i === idx ? "active" : ""}`}
                  onMouseEnter={() => setIdx(c._i)}
                  onClick={() => { c.run(); onClose(); }}
                >
                  <span className="mono dim" style={{ fontSize: 11, width: 16 }}>{c.icon || "›"}</span>
                  <span className="label">{c.label}</span>
                  {c.hint && <span className="hint">{c.hint}</span>}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---------- Toasts ----------
window.ToastStack = function ToastStack({ toasts }) {
  return (
    // aria-live so a screen reader announces each toast (action succeeded/failed)
    // instead of the status change passing silently.
    <div className="toast-stack" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.kind || ""}`}>
          <span className="mono" style={{ color: t.kind === "success" ? "var(--green)" : t.kind === "warn" ? "var(--orange)" : "var(--accent)" }}>{t.kind === "success" ? "✓" : t.kind === "warn" ? "!" : "›"}</span>
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
};

// ---------- Update banner ----------
// Shows when the on-mount /api/system/update-check reports a newer version.
// One click applies the update (SYSTEM files only — CV/profile/tracker/reports
// are never touched) via update-system.mjs, polling the job and toasting
// progress. "Later" hides it for this session (returns on next launch).
window.UpdateBanner = function UpdateBanner({ info, toast, onDismiss }) {
  const [busy, setBusy] = useStateS(false);
  const [stage, setStage] = useStateS(''); // '' | 'restarting' | 'manual'
  const [showNotes, setShowNotes] = useStateS(false);
  if (!info || info.status !== 'update-available') return null;

  const wrap = {
    margin: '0 0 14px', padding: '10px 14px', borderRadius: 8,
    border: '1px solid var(--accent)', background: 'var(--accent-bg)',
    fontSize: 13, color: 'var(--text, inherit)',
  };
  const row = { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' };
  const btn = {
    fontFamily: 'var(--mono)', fontSize: 12, padding: '4px 12px',
    borderRadius: 6, border: '1px solid var(--border, rgba(127,127,127,0.3))',
    cursor: 'pointer', background: 'transparent', color: 'inherit',
  };
  const primary = { ...btn, background: 'var(--accent)', color: 'var(--on-accent)', borderColor: 'var(--accent)', fontWeight: 700 };

  function applyUpdate() {
    if (info.requiresReinstall) {
      toast('This update needs a fresh installer. Download the latest trajecktory setup.', 'warn');
      return;
    }
    setBusy(true);
    toast(`Updating to v${info.remote}…`, null);
    window.tjkMutate('/api/system/update-apply', { method: 'POST' })
      .then(r => r.json())
      .then(({ jobId, error }) => {
        if (error || !jobId) { setBusy(false); toast('Update failed to start', 'error'); return; }
        const poll = setInterval(() => {
          fetch(`/api/system/update-apply/${jobId}`)
            .then(r => r.json())
            .then(job => {
              if (!job || job.status === 'running') return;
              clearInterval(poll);
              if (job.status === 'done') { restartNow(); }       // auto-restart to finish (one click total)
              else {
                setBusy(false);
                toast(job.status === 'reinstall-required'
                  ? 'This update needs a fresh installer. Download the latest setup.'
                  : 'Update failed. Your install is unchanged.', 'warn');
              }
            })
            .catch(() => { clearInterval(poll); setBusy(false); toast('Update failed', 'error'); });
        }, 1500);
      })
      .catch(() => { setBusy(false); toast('Update failed to start', 'error'); });
  }

  function restartNow() {
    setStage('restarting');
    // Capture this (old) server's bootId, fire the restart, then poll until a
    // DIFFERENT bootId answers — that's the new process on the same port, so we
    // never reload into the still-running old server. Falls back to a
    // down-then-up check if the bootId couldn't be read.
    fetch('/api/system/version', { cache: 'no-store' })
      .then(r => r.ok ? r.json() : {}).catch(() => ({}))
      .then(d => {
        const oldBoot = (d && d.bootId) || null;
        window.tjkMutate('/api/system/restart', { method: 'POST' })
          .then(r => r.json().then(b => ({ ok: r.ok, b })))
          .then(({ ok }) => {
            if (!ok) { setStage('manual'); return; }   // dev / no launcher → user reloads
            let tries = 0, sawDown = false;
            const poll = setInterval(() => {
              tries++;
              fetch('/api/system/version', { cache: 'no-store' })
                .then(r => r.ok ? r.json() : null)
                .then(v => {
                  if (!v) return;
                  const isNew = oldBoot ? (v.bootId && v.bootId !== oldBoot) : sawDown;
                  if (isNew) { clearInterval(poll); window.location.reload(); }
                })
                .catch(() => { sawDown = true; });   // server down mid-restart — keep polling
              if (tries > 40) { clearInterval(poll); setStage('manual'); }   // ~60s
            }, 1500);
          })
          .catch(() => setStage('manual'));
      });
  }

  if (stage === 'restarting') {
    return (
      <div style={{ ...wrap, borderColor: 'var(--green)' }}>
        <div style={row}>
          <span className="mono" style={{ color: 'var(--green)' }}>↻</span>
          <span>Updating to <strong>v{info.remote}</strong> and restarting trajecktory…</span>
        </div>
        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-mute)' }}>This page reloads automatically when it is ready. If nothing happens after a minute or so, reopen trajecktory from the Start Menu.</div>
      </div>
    );
  }

  if (stage === 'manual') {
    return (
      <div style={{ ...wrap, borderColor: 'var(--green)' }}>
        <div style={row}>
          <span className="mono" style={{ color: 'var(--green)' }}>✓</span>
          <span>Update to <strong>v{info.remote}</strong> downloaded. Reopen trajecktory to finish (or reload this page).</span>
          <span style={{ flex: 1 }} />
          <button style={primary} onClick={() => window.location.reload()}>Reload</button>
        </div>
      </div>
    );
  }

  return (
    <div style={wrap}>
      <div style={row}>
        <span className="mono" aria-hidden="true" style={{ color: 'var(--accent)' }}>⬆</span>
        <span>
          Update available: <strong>v{info.local} → v{info.remote}</strong>
          {info.requiresReinstall ? <span style={{ color: 'var(--orange)' }}> (needs a fresh installer)</span> : null}
        </span>
        {(info.releaseNotes || info.changelog) ? (
          <button style={{ ...btn, border: 'none', padding: '2px 6px', color: 'var(--accent)' }} onClick={() => setShowNotes(s => !s)}>
            {showNotes ? 'Hide notes' : "What's new"}
          </button>
        ) : null}
        <span style={{ flex: 1 }} />
        <button style={primary} disabled={busy} onClick={applyUpdate}>{busy ? 'Updating…' : 'Update now'}</button>
        <button style={btn} disabled={busy} onClick={onDismiss}>Later</button>
      </div>
      {/* Written release notes when we could reach them, else the raw CHANGELOG
          text update-system.mjs already returned. The prose gets prose styling;
          the fallback keeps the mono block, since commit subjects read as code
          and dressing them up would only disguise what they are. */}
      {showNotes && info.releaseNotes ? (
        <div style={{ marginTop: 10, maxHeight: 220, overflow: 'auto', fontSize: 12, lineHeight: 1.55, color: 'var(--text-dim)' }}>
          {info.releaseNotes.sections.map((sec, i) => (
            <div key={i} style={{ marginBottom: 8 }}>
              {sec.heading ? (
                <div className="mono" style={{ fontSize: 10.5, letterSpacing: '0.08em', color: 'var(--text-mute)', marginBottom: 3 }}>
                  {sec.heading.toUpperCase()}
                </div>
              ) : null}
              {sec.items.map((it, j) => it.type === 'bullet' ? (
                <div key={j} style={{ display: 'flex', gap: 6, alignItems: 'flex-start', marginBottom: 2 }}>
                  <span style={{ color: 'var(--accent)', flexShrink: 0 }}>•</span><span>{it.text}</span>
                </div>
              ) : (
                <div key={j} style={{ marginBottom: 5 }}>{it.text}</div>
              ))}
            </div>
          ))}
        </div>
      ) : showNotes && info.changelog ? (
        <pre style={{ marginTop: 10, marginBottom: 0, maxHeight: 200, overflow: 'auto', whiteSpace: 'pre-wrap', fontSize: 12, color: 'var(--text-mute)', fontFamily: 'var(--mono)' }}>{info.changelog}</pre>
      ) : null}
    </div>
  );
};

// ---------- Tab strip ----------
window.TabStrip = function TabStrip({ tab, setTab, counts }) {
  const tabs = [
    { key: "overview",  label: "Overview",    num: counts.pending },
    { key: "pipeline",  label: "Pipeline",    num: counts.active },
    { key: "followups", label: "Follow-Ups" },
    { key: "network",   label: "Network" },
    { key: "linkedin-ssi", label: "LinkedIn" },
    { key: "analytics", label: "Analytics" },
  ];
  return (
    <div className="tabs">
      {tabs.map(t => (
        <button key={t.key} className={tab === t.key ? "active" : ""} onClick={() => setTab(t.key)}>
          {t.label}
          {t.num != null && <span className="num">{t.num}</span>}
        </button>
      ))}
    </div>
  );
};
