// Pipeline Module — Console redesign with sub-tabs.
// Overview (default) · Roles · Discovery · Analytics.
// The application drawer is PipelineDrawer, defined in this file.
//
// NOTE: wrapped in an IIFE so locals don't collide with other modules
// (target-talent.jsx declares ContactsView/AnalyticsView etc; the IIFE
// keeps our 'Analytics', 'PipelineTable' etc. private).

(function () {
const { useState: useStateP, useMemo: useMemoP, useEffect: useEffectP, useRef: useRefP, useCallback: useCallbackP } = React;

const fetchPipelinePeople = (company) => fetch(`/api/people/by-company/${encodeURIComponent(company)}`)
  .then(r => r.ok ? r.json() : { people: [] })
  .then(d => Array.isArray(d.people) ? d.people : []);

// A render error in one drawer tab (a report field in a shape the tab does not expect) must not
// unmount the whole dashboard. Show it in place, and reset when the role or the tab changes.
class DrawerTabBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  componentDidCatch(error) { console.error('[drawer] tab render failed:', error); }
  render() {
    if (this.state.error) return <div className="rp-callout"><div className="rp-callout-label">This section could not be displayed</div><div className="rp-callout-body">{String(this.state.error.message || this.state.error)}</div></div>;
    return this.props.children;
  }
}

// ─── Status / Source / Engine metadata ─────────────────────────────────────
const STATUS = [
  { id: 'Evaluated',     short: 'Eval',    color: 'var(--accent)', hex: '#a78bfa', rgb: '167,139,250', stage: 0, icon: '◆' },
  { id: 'Applied',       short: 'Applied', color: 'var(--blue)',   hex: '#60a5fa', rgb: '96,165,250',  stage: 1, icon: '↗' },
  { id: 'Phone Screen',  short: 'Screen',  color: window.tjkInk('#fcd34d'),       hex: '#fcd34d', rgb: '252,211,77',  stage: 2, icon: '☎' },
  { id: '1st Interview', short: '1st',     color: window.tjkInk('#fbbf24'),       hex: '#fbbf24', rgb: '251,191,36',  stage: 3, icon: '①' },
  { id: '2nd Interview', short: '2nd',     color: 'var(--orange)', hex: '#f59e0b', rgb: '245,158,11',  stage: 4, icon: '②' },
  { id: '3rd Interview', short: '3rd',     color: window.tjkInk('#f97316'),       hex: '#f97316', rgb: '249,115,22',  stage: 5, icon: '③' },
  { id: 'Offer',         short: 'Offer',   color: 'var(--green)',  hex: '#22c55e', rgb: '34,197,94',   stage: 6, icon: '★' },
];
const STATUS_MAP = Object.fromEntries(STATUS.map(s => [s.id, s]));
const ACTIVE_STATUSES = STATUS.filter(s => s.id !== 'Evaluated').map(s => s.id);
const EVALUATED_AWAITING = 'Evaluated';
const LAST_STAGE = STATUS.length - 1; // Offer

const SOURCE = {
  'Self-sourced': { short: 'Self',   color: 'var(--accent)', hex: '#a78bfa', rgb: '167,139,250' },
  'Auto-sourced': { short: 'Auto',   color: 'var(--cyan)',   hex: '#22d3ee', rgb: '34,211,238' },
  'Referral':     { short: 'Ref',    color: 'var(--green)',  hex: '#22c55e', rgb: '34,197,94' },
  'CoWork':       { short: 'CoWork', color: 'var(--pink)',   hex: '#ec4899', rgb: '236,72,153' },
  'API Scan':     { short: 'API',    color: 'var(--blue)',   hex: '#60a5fa', rgb: '96,165,250' },
  'Agent Scan':   { short: 'Agent',  color: 'var(--orange)', hex: '#f59e0b', rgb: '245,158,11' },
};

const ENGINE_META = {
  'CareerOps':   { color: 'var(--accent)', hex: '#a78bfa', rgb: '167,139,250' },
  'Claude':      { color: 'var(--orange)', hex: '#f59e0b', rgb: '245,158,11' },
  'Cowork':      { color: 'var(--cyan)',   hex: '#22d3ee', rgb: '34,211,238' },
  'CoWork':      { color: 'var(--green)',  hex: '#22c55e', rgb: '34,197,94' },
  'CoWorkv32':   { color: 'var(--blue)',   hex: '#60a5fa', rgb: '96,165,250' },
  'trajecktory': { color: 'var(--accent)', hex: '#a78bfa', rgb: '167,139,250' },
};

const STALE_DAYS = 14;

// ─── Helpers ───────────────────────────────────────────────────────────────
const daysAgo = (iso) => {
  if (!iso) return 0;
  const [year, month, day] = String(iso).slice(0, 10).split('-').map(Number);
  const then = new Date(year, (month || 1) - 1, day || 1);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today - then) / 86400000);
};
const fmtScore = (s) => s == null ? 'N/A' : s.toFixed(1);
const scoreBucket = (s) => s == null ? 'na' : s >= 4.0 ? 'strong' : s >= 3.0 ? 'border' : 'weak';
const scoreColor = (s) => s == null ? 'var(--text-mute)' : s >= 4.0 ? 'var(--green)' : s >= 3.0 ? 'var(--yellow)' : 'var(--red)';

function shortenComp(raw) {
  if (!raw) return '-';
  const nums = (raw.match(/\$[\d,]+/g) || []).map(s => parseInt(s.replace(/[^\d]/g, ''), 10));
  if (nums.length === 0) return raw.length > 22 ? raw.slice(0, 21) + '…' : raw;
  const k = (n) => (n >= 1000 ? '$' + Math.round(n / 1000) + 'K' : '$' + n);
  if (nums.length === 1) return k(nums[0]);
  return `${k(nums[0])}-${k(nums[1])}`;
}

// Compact comp display for tables: a single midpoint dollar amount when comp
// is disclosed, "Not Stated" when it isn't. Reads the parsed `salary` field
// (midpoint in $K) populated at app load time by window.parseComp.
function formatCompMidpoint(a) {
  if (a.salary == null || a.salary <= 0) return 'Not Stated';
  return '$' + (a.salary * 1000).toLocaleString('en-US');
}

// When a related posting was recorded: " on Sep 2, 2026 (6w ago)". Empty when the row has no usable date, so a
// missing date never prints "Invalid Date". Age uses relAge, the same scale as the table's Date column.
function relatedWhen(rel) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(rel?.date || ''));
  if (!m) return '';
  const when = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(when.getTime())) return '';
  const days = Math.max(0, Math.round((Date.now() - when.getTime()) / 86400000));
  const age = relAge(days);
  return ` on ${when.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} (${age === 'today' ? age : age + ' ago'})`;
}

// One line describing a related (repeat) posting, shared by the table tooltip
// and the drawer banner: "Seen before: #900001 Evaluated, 3.2 to 4.1 (+0.9)".
// The identical posting recorded twice reads "Same posting" in either direction.
function relatedLabel(app, rel) {
  const scoreText = (n) => Number.isFinite(Number(n)) ? Number(n).toFixed(1) : null;
  const label = rel.kind === 'same-posting' ? 'Same posting' : rel.direction === 'earlier' ? 'Seen before' : 'Seen again';
  const text = `${label}: #${rel.num} ${rel.status || ''}${relatedWhen(rel)}`.trim();
  if (rel.scoreDelta == null) return text;
  const first = rel.direction === 'earlier' ? scoreText(rel.score) : scoreText(app.score);
  const second = rel.direction === 'earlier' ? scoreText(app.score) : scoreText(rel.score);
  const delta = Number(rel.scoreDelta);
  const signed = `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}`;
  return first && second ? `${text}, ${first} to ${second} (${signed})` : text;
}

// Repeat marker for table rows. Sits beside the company name because the role
// cell truncates; the tooltip carries the full detail.
function RepeatMark({ app }) {
  const rel = Array.isArray(app.relatedRoles) ? app.relatedRoles : [];
  if (rel.length === 0) return null;
  const near = [...rel].sort((a, b) => Math.abs(a.num - app.id) - Math.abs(b.num - app.id));
  const tip = near.slice(0, 5).map(r => relatedLabel(app, r)).join('\n') + (near.length > 5 ? `\n+${near.length - 5} more` : '');
  return <span className="repeat-mark" title={tip} aria-label={tip}>↻{rel.length > 1 ? <sup>{rel.length}</sup> : null}</span>;
}

function relAge(days) {
  if (days <= 0) return 'today';
  if (days === 1) return '1d';
  if (days < 14) return days + 'd';
  if (days < 60) return Math.round(days / 7) + 'w';
  return Math.round(days / 30) + 'mo';
}

function monogram(name) {
  const clean = (name || '').replace(/[^A-Za-z0-9 ]/g, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (!parts.length) return '-';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

// Live `resume` field can be: a known engine name ("CareerOps", "trajecktory"),
// a filename ("Jane_Doe_Resume_Acme_06-07-2026.docx"), or empty.
// Returns whatever identifier is most useful for display. Falls back to the
// raw string for unrecognized values (so new engines populate without code
// changes); only `null` for truly missing data.
function engineOf(resume) {
  if (!resume) return null;
  const cleaned = String(resume).trim();
  if (!cleaned || cleaned === '-' || cleaned === '-') return null;
  if (ENGINE_META[cleaned]) return cleaned; // known engine
  // Filenames map to the default generator
  if (/\.docx$/i.test(cleaned)) return 'CareerOps';
  // Unknown but non-empty: render the raw value (EnginePill grey-falls-back)
  return cleaned;
}

// ─── Icons ─────────────────────────────────────────────────────────────────
// Canonical icon paths live in shared.jsx (window.ICON). Local PI alias kept
// for the existing call sites that read PI.foo.
const PI = window.ICON;

function PIcon({ d, size = 16, stroke = 1.6, style, fill = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24"
      fill={fill ? 'currentColor' : 'none'}
      stroke={fill ? 'none' : 'currentColor'}
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <path d={d} />
    </svg>
  );
}

// ─── Primitives ────────────────────────────────────────────────────────────
function ScoreChip({ score }) {
  const b = scoreBucket(score);
  if (b === 'na') return <span className="score-chip na">N/A</span>;
  const c = scoreColor(score);
  const rgb = b === 'strong' ? '34,197,94' : b === 'border' ? '234,179,8' : '239,68,68';
  return (
    <span className="score-chip"
      style={{
        color: c, borderColor: `rgba(${rgb},0.42)`, background: `rgba(${rgb},0.12)`,
      }}>{score.toFixed(1)}</span>
  );
}

function StatusBadge({ status, size = 'md', reason }) {
  const m = STATUS_MAP[status] || { hex: '#5d5d66', rgb: '93,93,102', id: status, color: 'var(--text-mute)' };
  const sm = size === 'sm';
  return (
    <span className="status-badge" style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontFamily: 'var(--mono)', fontWeight: 500, letterSpacing: '0.03em',
      border: '1px solid', borderRadius: 4, whiteSpace: 'nowrap',
      color: m.color, borderColor: `rgba(${m.rgb},0.42)`, background: `rgba(${m.rgb},0.12)`,
      fontSize: sm ? 9.5 : 10.5, padding: sm ? '2px 8px' : '3px 9px',
    }}>
      <span className="sb-dot" style={{
        width: 6, height: 6, borderRadius: 999, background: m.color,
        boxShadow: `0 0 6px ${m.color}`,
      }} />
      {status}
      {status === 'Passed' && <span className="sb-reason" style={{ opacity: 0.72, fontWeight: 400 }}>· {window.passedReasonLabel(reason)}</span>}
    </span>
  );
}

function SourcePill({ source }) {
  const s = SOURCE[source] || { short: source || '-', color: 'var(--text-dim)', rgb: '139,139,148' };
  return (
    <span className="src-pill" style={{ color: s.color, borderColor: `rgba(${s.rgb},0.38)`, background: `rgba(${s.rgb},0.1)` }}>
      <span className="sp-dot" style={{ background: s.color }} />
      {s.short}
    </span>
  );
}

function EnginePill({ engine }) {
  if (!engine) return <span style={{ color: 'var(--text-mute)', fontFamily: 'var(--mono)', fontSize: 11 }}>—</span>;
  const e = ENGINE_META[engine] || { color: 'var(--text-dim)', rgb: '139,139,148' };
  return (
    <span className="src-pill" style={{ color: e.color, borderColor: `rgba(${e.rgb},0.38)`, background: `rgba(${e.rgb},0.1)` }}>
      <span className="sp-dot" style={{ background: e.color }} />
      {engine}
    </span>
  );
}

function SitBadge({ days, stale }) {
  const cls = stale ? 'danger' : days > 7 ? 'warn' : '';
  return <span className={'sit-badge ' + cls}>{days}d</span>;
}

let pipelineTipSeq = 0;
function Kpi({ k, v, sub, icon, color, definition, why, todo, insight, extraRows = [] }) {
  const tipId = React.useRef(`pipeline-tip-${++pipelineTipSeq}`).current;
  const { open, anchorProps, tipStyle, tipRef } = window.useAnchoredTip();
  return (
    <div {...anchorProps} className="kpi metric-kpi" tabIndex={0} aria-describedby={tipId}>
      {icon && <span className="ico"><PIcon d={icon} size={15} /></span>}
      <span className="kpi-label">{k}</span>
      <span className="kpi-value" style={color ? { color } : null}>{v}</span>
      {sub && <span className="kpi-delta">{sub}</span>}
      {insight && <span className="kpi-insight">{insight}</span>}
      {open && <div ref={tipRef} className="tip metric-tip" id={tipId} role="tooltip" style={tipStyle}>
        <div className="tip-head"><b>{k}</b></div>
        <div className="tip-row"><span className="l">Definition</span><span className="v">{definition}</span></div>
        {why && <div className="tip-row"><span className="l">Why</span><span className="v">{why}</span></div>}
        {todo && <div className="tip-row"><span className="l">What to do</span><span className="v">{todo}</span></div>}
        {extraRows.map(([label, value]) => <div className="tip-row" key={label}><span className="l">{label}</span><span className="v">{value}</span></div>)}
      </div>}
    </div>
  );
}

// ─── Overview sub-tab ──────────────────────────────────────────────────────
function OverviewKpis({ apps, allApps = apps, isStale = () => false }) {
  const inFlight = apps.filter(a => a.status === 'Offer' || window.isInterviewStage(a.status)).length;
  const interviews = apps.filter(a => window.isInterviewStage(a.status)).length;
  const evaluated = allApps.filter(a => a.status === EVALUATED_AWAITING).length;
  const stale = apps.filter(a => window.isInterviewStage(a.status) && isStale(a)).length;
  return <div className="grid cols-4" style={{ marginBottom: 16 }}>
    <Kpi k="Active" v={apps.length} sub={`${inFlight} in flight`} icon={PI.layers} definition="Applications at Applied, an interview stage, or Offer." why="Live applications are where the next result comes from." todo="Keep each one followed up; the Overview's Unserviced tile shows which are not." insight="Evaluated rows are awaiting your decision, not active." />
    <Kpi k="Interviewing" v={interviews} sub="active interview stages" icon={PI.briefcase} definition="Active applications currently in a phone screen or interview stage." why="An interview is the closest step to an offer." todo="Prepare the next round from the Interview tab." insight={interviews ? 'Prepare the next live round.' : 'No active interview loops.'} />
    <Kpi k="Evaluated, awaiting decision" v={evaluated} sub="not active" icon={PI.star} definition="Evaluated roles where you have not yet decided whether to apply." why="An evaluated role nobody decides on goes stale while the posting ages." todo="Apply or pass on each one within a few days." insight={evaluated ? 'Decide on the strongest fits first.' : 'No decisions waiting.'} />
    <Kpi k="Stale interview follow ups" v={stale} sub="interview stage only" icon={PI.clock} definition="Interview-stage applications flagged stale by the Follow-Ups engine." why="A quiet interview thread cools fast." todo="Follow up today from Network, Follow-ups." insight={stale ? 'Follow up on live interview threads.' : 'Interview follow ups are current.'} />
  </div>;
}

// Pipeline → Overview is the dashboard home: it reuses the self-contained
// window.OverviewTab (greeting, quote, KPIs, charts, Pending Roles) but wires it
// to the Pipeline drawer (onOpen) and the app-level status handler (onAction).
// `apps` is the FULL tracker array — OverviewTab's funnel/score/activity span
// every entry, not just active ones.
function OverviewView({ apps, onOpen, onAction, search }) {
  return (
    <div className="fade-up">
      <window.OverviewTab apps={apps} onOpen={onOpen} onAction={onAction} search={search} />
    </div>
  );
}

// ─── Filter toolbar (shared by Board + Table) ──────────────────────────────
// Single source is window.ARCHETYPES (data.js, loaded before this bundle). Do NOT
// re-list the labels here — a second copy is exactly what drifted and left the new
// buckets off the Sankey while the pipeline filter showed them.
// Read at render time (not module scope) so the async /api/archetypes fetch has
// resolved before any component touches the list.
const ALL_ENTRIES_STATUSES = window.STATUSES;

function applyFilters(apps, filters, search) {
  return apps.filter(a => {
    if (filters.statuses.length && !filters.statuses.some(s => window.statusMatches(a, s))) return false;
    if (filters.archetype && a.archetype !== filters.archetype) return false;
    if (filters.scoreMin && (a.score == null || a.score < filters.scoreMin)) return false;
    if (filters.dateFrom && (!a.date || a.date < filters.dateFrom)) return false;
    if (filters.dateTo && (!a.date || a.date > filters.dateTo)) return false;
    const isRepeat = Array.isArray(a.relatedRoles) && a.relatedRoles.length > 0;
    if (filters.repeat === 'only' && !isRepeat) return false;
    if (filters.repeat === 'none' && isRepeat) return false;
    if (search && search.trim()) {
      const q = search.toLowerCase();
      const hay = `${a.company} ${a.role} ${a.status} ${a.archetype} ${a.sector || ''} ${a.source || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function FilterBar({ apps, filtered, filters, setFilters, search, setSearch, right }) {
  const toggleStatus = (s) => setFilters(f => ({ ...f, statuses: f.statuses.includes(s) ? f.statuses.filter(x => x !== s) : [...f.statuses, s] }));
  const active = filters.statuses.length || filters.archetype || filters.scoreMin || filters.dateFrom || filters.dateTo || filters.repeat || (search && search.trim());
  const scoreSteps = [0, 3.0, 3.5, 4.0, 4.5];
  // One pass over apps instead of one filter per status on every render/keystroke.
  const statusCounts = useMemoP(() => {
    const m = {};
    for (const a of apps) {
      m[a.status] = (m[a.status] || 0) + 1;
    }
    return m;
  }, [apps]);
  const repeatCount = useMemoP(() => apps.reduce((n, a) => n + (Array.isArray(a.relatedRoles) && a.relatedRoles.length > 0 ? 1 : 0), 0), [apps]);
  const repeatsOn = filters.repeat === 'only';
  return (
    <div className="pl-toolbar">
      <div className="tb-row">
        <div className="statline">
          {ALL_ENTRIES_STATUSES.map(status => {
            const meta = window.STATUS_META[status];
            if (!meta) return null;
            const n = statusCounts[status] || 0;
            const on = filters.statuses.includes(status);
            return (
              <button key={status} className={'stat-chip' + (on ? ' on' : '') + (n === 0 ? ' zero' : '')} onClick={() => toggleStatus(status)}>
                <span className="sc-dot" style={{ background: meta.color, boxShadow: n ? `0 0 6px ${meta.color}` : 'none' }} />
                {status}<span className="sc-n">{n}</span>
              </button>
            );
          })}
          <button className={'stat-chip' + (repeatsOn ? ' on' : '') + (repeatCount === 0 ? ' zero' : '')} aria-pressed={repeatsOn}
            title="Show only repeat postings: the same job seen again, including the identical posting recorded twice"
            onClick={() => setFilters(f => ({ ...f, repeat: f.repeat === 'only' ? '' : 'only' }))}>
            <span className="repeat-mark" aria-hidden="true">↻</span>
            Repeats<span className="sc-n">{repeatCount}</span>
          </button>
        </div>
      </div>
      <div className="tb-row">
        <select className="sel" value={filters.archetype} onChange={(e) => setFilters(f => ({ ...f, archetype: e.target.value }))}>
          <option value="">All archetypes</option>
          {window.ARCHETYPES.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        <select className="sel" value={filters.repeat || ''} title="Repeat postings: the same job seen again, including the identical posting recorded twice" onChange={(e) => setFilters(f => ({ ...f, repeat: e.target.value }))}>
          <option value="">↻ Repeats: any</option>
          <option value="only">↻ Repeats only</option>
          <option value="none">↻ Hide repeats</option>
        </select>
        <div className="score-seg" title="Minimum score">
          {scoreSteps.map(s => (
            <button key={s} className={filters.scoreMin === s ? 'on' : ''} onClick={() => setFilters(f => ({ ...f, scoreMin: s }))}>
              {s === 0 ? 'any' : '≥' + s.toFixed(1)}
            </button>
          ))}
        </div>
        <label className="mono dim" style={{ fontSize: 10.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          From
          <input className="sel" type="date" value={filters.dateFrom || ''} onChange={(e) => setFilters(f => ({ ...f, dateFrom: e.target.value }))} />
        </label>
        <label className="mono dim" style={{ fontSize: 10.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          To
          <input className="sel" type="date" value={filters.dateTo || ''} onChange={(e) => setFilters(f => ({ ...f, dateTo: e.target.value }))} />
        </label>
        {active ? (
          <button className="btn ghost sm" onClick={() => setFilters({ statuses: [], archetype: '', archetypes: [], scoreMin: 0, dateFrom: '', dateTo: '', repeat: '' })}>
            <PIcon d={PI.x} size={12} /> Clear
          </button>
        ) : null}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="pl-count">{filtered.length} of {apps.length}</span>
          {right}
        </div>
      </div>
    </div>
  );
}

// ─── Table view ────────────────────────────────────────────────────────────
function TableView({ apps, filtered, filters, setFilters, search, setSearch, onOpen, selId, onExport, isStale = () => false, staleDays = () => null }) {
  const [sortKey, setSortKey] = useStateP('date');
  const [sortDir, setSortDir] = useStateP('desc');
  const setSort = (k) => {
    if (sortKey === k) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(k); setSortDir(k === 'score' || k === 'date' || k === 'repeat' ? 'desc' : 'asc'); }
  };
  const sorted = useMemoP(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      let av = a[sortKey], bv = b[sortKey];
      if (sortKey === 'score') { av = av == null ? -1 : av; bv = bv == null ? -1 : bv; }
      if (sortKey === 'status') { av = STATUS_MAP[a.status]?.stage ?? 99; bv = STATUS_MAP[b.status]?.stage ?? 99; }
      if (sortKey === 'salary')  { av = a.salary || 0; bv = b.salary || 0; }
      if (sortKey === 'repeat')  { av = a.relatedRoles ? a.relatedRoles.length : 0; bv = b.relatedRoles ? b.relatedRoles.length : 0; }
      if (typeof av === 'string' && typeof bv === 'string') {
        // Plain < compares code points, so every capital sorts before every lowercase
        // letter. Compare case-insensitively so "zorblax" files between "Zephyrix" and "Zorbulon".
        const c = av.localeCompare(bv, undefined, { sensitivity: 'base' });
        if (c) return sortDir === 'asc' ? c : -c;
      } else {
        if (av < bv) return sortDir === 'asc' ? -1 : 1;
        if (av > bv) return sortDir === 'asc' ? 1 : -1;
      }
      return (b.score || 0) - (a.score || 0);
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const cols = [
    { k: 'id',        label: '#',         w: 42,  cls: 'id' },
    { k: 'date',      label: 'Date',      w: 90,  cls: 't-date' },
    { k: 'company',   label: 'Company',   w: 190 },
    { k: 'repeat',    label: '↻',         w: 56,  cls: 't-repeat' },
    { k: 'role',      label: 'Role',      w: 146, cls: 't-role' },
    { k: 'salary',    label: 'Comp',      w: 112, cls: 't-comp' },
    { k: 'status',    label: 'Status',    w: 180 },
    { k: 'score',     label: 'Score',     w: 80 },
    { k: 'source',    label: 'Source',    w: 92 },
  ];

  return (
    <div className="fade-up card padded-lg">
      <div className="card-head">
        <span className="card-title">Roles</span>
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          <span className="card-meta mono">{sorted.length} of {apps.length} item{sorted.length === 1 ? '' : 's'}</span>
          {onExport && <button className="btn sm" onClick={onExport}><PIcon d={PI.download} size={13} /> Export CSV</button>}
        </div>
      </div>
      <FilterBar apps={apps} filtered={filtered} filters={filters} setFilters={setFilters} search={search} setSearch={setSearch} />
      <div className="tbl-wrap"
        style={{ maxHeight: 'calc(100vh - 360px)', border: 'none', borderRadius: 0, background: 'transparent', marginTop: 8 }}>
        <table className="tbl pl-tbl">
          <thead>
            <tr>
              {cols.map(c => (
                <th key={c.k} style={{ width: c.w }} className={sortKey === c.k ? 'sorted' : ''} role="button" tabIndex={0} aria-sort={sortKey === c.k ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} onClick={() => setSort(c.k)} onKeyDown={window.kbdActivate(() => setSort(c.k))}>
                  {c.label}<span className="sort-ind">{sortKey === c.k ? (sortDir === 'asc' ? '↑' : '↓') : '·'}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr><td colSpan={cols.length}><div className="no-data" style={{ padding: 40, textAlign: 'center' }}>No matches. Try clearing filters.</div></td></tr>
            )}
            {sorted.map(a => {
              const sit = daysAgo(a.date);
              const stale = isStale(a);
              const gap = (a.salary || 0) - (a.target || 0);
              return (
                <tr key={a.id} className={(selId === a.id ? 'selected ' : '') + (stale ? 'stale' : '')}
                  onClick={() => onOpen(a)} tabIndex={0} onKeyDown={window.kbdActivate(() => onOpen(a))}>
                  <td className="id">{String(a.id).padStart(3, '0')}</td>
                  <td className="t-date">{a.date?.slice(5)}<span className="age">{relAge(sit)}</span></td>
                  <td className="t-co-cell">
                    <div className="co-cell">
                      <span className="co-name">{a.company}</span>
                      {/* overdue pill removed: pipeline staleness is manually pruned */}
                    </div>
                  </td>
                  <td className="t-repeat"><RepeatMark app={a} /></td>
                  <td className="t-role">{a.role}</td>
                  <td className="t-comp" title={a.compStated || 'Not Stated'}>
                    {formatCompMidpoint(a)}
                  </td>
                  <td><StatusBadge status={a.status} reason={a.passedReason} /></td>
                  <td><ScoreChip score={a.score} /></td>
                  <td><SourcePill source={a.source} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Analytics view ────────────────────────────────────────────────────────
function Insight({ children, kind }) {
  const ic = kind === 'warn' ? PI.flag : kind === 'good' ? PI.star : PI.zap;
  return (
    <>
      <div className="divider" />
      <div className={'insight' + (kind === 'warn' ? ' warn' : '')}>
        <span className="ic"><PIcon d={ic} size={15} /></span>
        <span className="tx">{children}</span>
      </div>
    </>
  );
}

// Comp Positioning visual — four-band stacked bar driven by user's
// walk-away / target-floor / target-ceiling thresholds (from Tweaks).
function CompPositioningCard(props) {
  const { apps, withComp, belowWalk, stretch, inTarget, aboveTgt, avgComp, inOrAbovePct, walkAway, targetLow, targetHigh } = props;
  const bands = [
    { n: belowWalk.length, color: 'var(--red)',    label: 'walk-away' },
    { n: stretch.length,   color: 'var(--yellow)', label: 'stretch' },
    { n: inTarget.length,  color: 'var(--green)',  label: 'on target' },
    { n: aboveTgt.length,  color: 'var(--accent)', label: 'above target' },
  ];
  const dollar = (n) => '$' + n + 'K';
  return (
    <div className="card padded-lg">
      <div className="card-head">
        <span className="card-title"><span className="dot" />Comp Positioning</span>
        <span className="card-meta mono">{withComp.length} of {apps.length} active have stated comp</span>
      </div>
      {withComp.length === 0 ? (
        <div className="empty" style={{ padding: '16px 4px', color: 'var(--text-mute)', fontSize: 12 }}>
          No active roles have JD-stated comp yet. Roles without disclosed salary aren't plotted.
        </div>
      ) : (
        <div>
          <div style={{ display: 'flex', height: 24, borderRadius: 6, overflow: 'hidden', background: 'var(--panel-2)', border: '1px solid var(--border)' }}>
            {bands.filter(b => b.n > 0).map((b, i) => (
              <div key={i} title={b.label + ': ' + b.n}
                   style={{ flex: b.n, background: b.color, opacity: 0.85, display: 'grid', placeItems: 'center',
                            color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 700 }}>
                {b.n}
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginTop: 8, fontFamily: 'var(--mono)', fontSize: 10.5, letterSpacing: '.04em' }}>
            <div style={{ color: 'var(--red)' }}>
              {'< ' + dollar(walkAway)}
              <div style={{ color: 'var(--text-mute)', fontSize: 10.5, marginTop: 2 }}>walk-away</div>
            </div>
            <div style={{ color: 'var(--yellow)' }}>
              {dollar(walkAway) + '-' + dollar(targetLow)}
              <div style={{ color: 'var(--text-mute)', fontSize: 10.5, marginTop: 2 }}>stretch</div>
            </div>
            <div style={{ color: 'var(--green)' }}>
              {dollar(targetLow) + '-' + dollar(targetHigh)}
              <div style={{ color: 'var(--text-mute)', fontSize: 10.5, marginTop: 2 }}>target band</div>
            </div>
            <div style={{ color: 'var(--accent)' }}>
              {'> ' + dollar(targetHigh)}
              <div style={{ color: 'var(--text-mute)', fontSize: 10.5, marginTop: 2 }}>above target</div>
            </div>
          </div>
          <Insight kind={inOrAbovePct < 40 ? 'warn' : null}>
            <b>{inOrAbovePct + '%'}</b>{' of active roles sit in or above your target band (' + dollar(targetLow) + '-' + dollar(targetHigh) + '). Avg posted comp '}<b>{dollar(avgComp)}</b>{'.' + (belowWalk.length > 0 ? ' ' + belowWalk.length + ' role' + (belowWalk.length === 1 ? '' : 's') + ' below your walk-away.' : '')}
          </Insight>
        </div>
      )}
    </div>
  );
}

function ResponseProgressCard({ progress, rejTiming }) {
  const windows = [14, 30];
  const composition = progress?.fastDecision?.composition || {};
  const cohorts = progress?.cohorts || [];
  const rateText = (value) => value == null ? 'Not enough data' : Math.round(value) + '%';
  const barColor = (value) => value == null ? 'var(--border)' : 'var(--accent)';
  const compositionTotal = Object.values(composition).reduce((sum, value) => sum + value, 0);
  const undated = Math.max(
    progress?.silence?.['14']?.undated || 0,
    progress?.silence?.['30']?.undated || 0,
    progress?.fastDecision?.undated || 0,
  );
  const estimatedAnchors = progress?.anchorSources?.rowDate || 0;

  return (
    <div className="card padded-lg">
      <div className="card-head">
        <span className="card-title"><span className="dot" />Response Progress</span>
        <span className="card-meta mono">measured from the application date</span>
      </div>
      {!progress ? (
        <div className="empty" style={{ padding: '16px 4px', color: 'var(--text-mute)', fontSize: 12 }}>
          Loading response cohorts.
        </div>
      ) : (
        <div>
          <div className="grid cols-2" style={{ gap: 12, marginBottom: 16 }}>
            {windows.map(days => {
              const metric = progress.silence?.[String(days)];
              const value = metric?.pct;
              return (
                <div key={days} style={{ padding: 12, background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                    <span style={{ fontSize: 12, color: 'var(--text-mute)' }}>Silent after {days} days</span>
                    <span className="mono" style={{ color: value == null ? 'var(--text-mute)' : barColor(value), fontWeight: 700 }}>
                      {rateText(value)}
                    </span>
                  </div>
                  <div style={{ height: 8, borderRadius: 8, overflow: 'hidden', background: 'var(--panel)', border: '1px solid var(--border)' }}>
                     <div style={{ width: value == null ? 0 : Math.round(value) + '%', height: '100%', background: barColor(value) }} />
                  </div>
                  <div className="mono" style={{ marginTop: 7, color: 'var(--text-mute)', fontSize: 10.5 }}>
                    {metric?.eligible || 0} mature applications{metric?.undated ? `, ${metric.undated} undated` : ''}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(220px, 1fr)', gap: 16 }}>
            <div>
              <div className="card-meta mono" style={{ marginBottom: 7 }}>decision within {progress.fastDays} days by apply week</div>
              <table className="atbl">
                <thead><tr><th>Week of</th><th>Sent</th><th>Fast decision</th><th>Undated</th></tr></thead>
                <tbody>
                  {cohorts.length === 0 && (
                    <tr><td colSpan="4" className="mut">No dated application cohorts yet.</td></tr>
                  )}
                  {cohorts.slice(-8).reverse().map(cohort => (
                    <tr key={cohort.week}>
                      <td className="mono">{cohort.week}</td>
                      <td>{cohort.sent}</td>
                      <td>{rateText(cohort.decidedFastPct)}</td>
                      <td className="mut">{cohort.undated || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <div className="card-meta mono" style={{ marginBottom: 7 }}>fast decision composition</div>
              {[
                ['Employer no', composition.employerNo || 0],
                ['Advanced', composition.advance || 0],
                ['You withdrew', composition.candidateSide || 0],
              ].map(([label, count]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 12 }}>
                  <span style={{ color: 'var(--text-mute)' }}>{label}</span>
                   <b className="mono" style={{ color: 'var(--text)' }}>{compositionTotal ? `${Math.round(count / compositionTotal * 100)}%` : '0%'}</b>
                </div>
              ))}
            </div>
          </div>

          <Insight kind={undated ? 'warn' : null}>
            Undated means the tracker shows a decision but no dated decision event exists. Those rows are shown here and excluded from rates so older history does not look like silence.
          </Insight>
          {/* A quarter of these rows predate both apply-date sidecars, so their
              anchor is the EVALUATION date, which on self-sourced rows routinely
              runs a few days early. That makes them look older than they are and
              nudges the silence rate up. Say so: an estimate presented as a
              measurement is the failure this whole card replaced. */}
          {estimatedAnchors > 0 && (
            <Insight>
              {estimatedAnchors} of {progress.population?.n || 0} have no recorded apply date, so they are dated from their evaluation instead. That runs early on self-sourced rows, which makes them look slightly older and nudges the silence rate up.
            </Insight>
          )}
          <div className="mono" style={{ marginTop: 10, color: 'var(--text-mute)', fontSize: 10.5 }}>
            {rejTiming && rejTiming.n > 0
              ? `Median ${rejTiming.medianDays} days from applying to a rejection (${rejTiming.n} ${rejTiming.n === 1 ? 'rejection' : 'rejections'})`
              : 'fills as dated rejections are recorded'}.
          </div>
        </div>
      )}
    </div>
  );
}

function SegmentRate({ rate }) {
  if (!rate) return <span className="dim">not logged</span>;
  const value = rate.sufficient ? window.honestRate(rate.k, rate.n, rate.pct) : `${rate.k} of ${rate.n}`;
  const title = rate.sufficient ? `${rate.k} of ${rate.n}; 95% band ${Math.round(rate.lo)} to ${Math.round(rate.hi)}%` : 'too few to rate';
  return <span tabIndex="0" title={title}>{value}</span>;
}

function SegmentsCard({ core }) {
  const dict = core?.dictionary || [], segments = core?.segments;
  const entry = dict.find(metric => metric.id === 'segments');
  const tipId = 'pipeline-segments-tip';
  const { open, anchorProps, tipStyle, tipRef } = window.useAnchoredTip();
  const groups = [
    ['Role type', segments?.archetype],
    ['Source', segments?.source],
  ];
  const smallGroups = groups.reduce((sum, [, segment]) => sum + (segment?.small?.groups || 0), 0);
  const smallN = groups.reduce((sum, [, segment]) => sum + (segment?.small?.n || 0), 0);
  const qualified = groups.some(([, segment]) => segment?.rows?.length);
  return <div className="card padded-lg" style={{ marginBottom: 14 }}>
    <div className="card-head"><span className="card-title">What converts</span><button {...anchorProps} type="button" className="info-dot" aria-label="About What converts" aria-describedby={tipId}>i</button></div>
    {!qualified ? <div className="no-data">No group has 10 applications yet; rates would be noise.</div> : <div className="grid cols-2">
      {groups.map(([label, segment]) => <div key={label}><div className="mono dim" style={{ fontSize: 10.5, marginBottom: 6 }}>{label}</div><table className="atbl"><thead><tr><th>{label}</th><th>n</th><th>Response rate</th><th>Interview rate</th></tr></thead><tbody>{(segment?.rows || []).map(row => <tr key={row.key}><td>{row.key}</td><td>{row.n}</td><td><SegmentRate rate={row.response} /></td><td><SegmentRate rate={row.interview} /></td></tr>)}</tbody></table></div>)}
    </div>}
    {smallGroups > 0 && <div className="mono dim" style={{ fontSize: 10.5, marginTop: 10 }}>{smallGroups} more {smallGroups === 1 ? 'group' : 'groups'} with fewer than 10 applications ({smallN} {smallN === 1 ? 'application' : 'applications'}) are not rated</div>}
    <div className="kpi-insight" style={{ marginTop: 8 }}>{entry?.why}</div>
    {open && <window.MetricTip id="segments" dict={dict} tipId={tipId} tipRef={tipRef} tipStyle={tipStyle} />}
  </div>;
}

function AnalyticsView({ apps, allApps, compTweaks, onOpen, isStale = () => false }) {
  // Neutral placeholder fallbacks — real comp targets come from compTweaks
  // (Tweaks panel) and the gitignored config/profile.yml. Never hardcode a
  // real walk-away or target band here; this file ships to every user.
  const walkAway = compTweaks?.walkAway ?? 90;
  const targetLow = compTweaks?.targetLow ?? 100;
  const targetHigh = compTweaks?.targetHigh ?? 140;
  // Furthest rung ever reached, not the live status. STATUS_MAP has no key for
  // Rejected, so the old local rule returned -1 for every closed row: the "Adv"
  // column and the archetype bars counted only the rows still live on the
  // funnel, silently dropping every closed row that had already advanced.
  // window.appReached reads the server-stamped `reached` field.

  // The full tracker. Every historical measure on this view (rates, source
  // effectiveness, archetype conversion) runs over this rather than the active
  // subset the snapshot tiles use. `apps` is activeApps; `allApps` is everything.
  const ratePool = allApps || apps;
  const [core, setCore] = useStateP(null);
  useEffectP(() => {
    let alive = true;
    window.tjkGetJson('/api/metrics/core').then(d => { if (alive && !d.error) { window.METRICS_VERSION = d.version; setCore(d); } }).catch(() => {});
    return () => { alive = false; };
  }, [ratePool]);

  // Time-to-rejection: days from application to the date a row was marked
  // Rejected, served from the status-event sidecar (fills in over time).
  const [rejTiming, setRejTiming] = useStateP(null);
  useEffectP(() => {
    let alive = true;
    fetch('/api/insights/rejection-timing')
      .then(r => r.json())
      .then(d => { if (alive) setRejTiming(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const [responseProgress, setResponseProgress] = useStateP(null);
  useEffectP(() => {
    let alive = true;
    fetch('/api/insights/response-progress')
      .then(r => r.json())
      .then(d => { if (alive && !d.error) setResponseProgress(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // Comp positioning: bucket each role's midpoint salary into four bands.
  // walkAway / targetLow / targetHigh come from the Tweaks panel.
  const withComp = apps.filter(a => a.salary != null && a.salary > 0);
  const belowWalk = withComp.filter(a => a.salary < walkAway);
  const stretch  = withComp.filter(a => a.salary >= walkAway && a.salary < targetLow);
  const inTarget = withComp.filter(a => a.salary >= targetLow && a.salary <= targetHigh);
  const aboveTgt = withComp.filter(a => a.salary > targetHigh);
  const avgComp  = withComp.length ? Math.round(withComp.reduce((s, a) => s + a.salary, 0) / withComp.length) : 0;
  const inOrAbovePct = withComp.length ? Math.round(((inTarget.length + aboveTgt.length) / withComp.length) * 100) : 0;

  // Rates are ALL-TIME over the full tracker, not the active subset the rest of
  // this view uses. Scoping them to active roles deleted every reply that later
  // became a rejection — which is the outcome the metric most wants to count —
  // so the number decayed toward zero as the pipeline aged regardless of how
  // well things were going, reading a fraction of the true rate.
  // window.appReached reads the server-stamped `reached` rung (live status maxed
  // with the event log and the [reached:] tag), the same engine the Overview uses.

  return (
    <div className="fade-up">
      <div className="pl-head">
        <div>
          <h1>Pipeline Analytics</h1>
          <div className="sub"><span className="refresh-dot" /><span>what's working & where to focus across <b>{apps.length}</b> active roles</span></div>
        </div>
      </div>

      <OverviewKpis apps={apps} allApps={ratePool} isStale={isStale} />

      <div className="grid cols-2" style={{ marginBottom: 14 }}>
        {/* Labelled "all time" because every other tile on this view is scoped to
            the active roles named in the heading above. */}
        <Kpi
          k="Silence Rate (14d)"
          v={responseProgress?.silence?.['14']?.pct == null ? 'not logged' : Math.round(responseProgress.silence['14'].pct) + '%'}
          sub={responseProgress
            ? `${responseProgress.silence?.['30']?.pct == null ? '30d not mature' : `30d ${Math.round(responseProgress.silence['30'].pct)}%`} · n=${responseProgress.silence?.['14']?.eligible || 0}${responseProgress.silence?.['14']?.undated ? ` · ${responseProgress.silence['14'].undated} undated` : ''}`
            : 'loading response cohorts'}
          icon={PI.clock}
          color="var(--accent)"
          definition="Applied rows old enough to judge that still have no employer response."
          why="Silence points at targeting or the resume, not at interviews."
          todo="If it climbs, look at the roles and resume behind the silent weeks."
          insight="Silence points to targeting or resume problems."
          extraRows={[["You decided first", responseProgress ? responseProgress.candidateDecided : 'not logged']]}
        />
        <Kpi k="On / Above Target" v={compTweaks?.fromProfile ? inOrAbovePct + '%' : 'profile incomplete'} sub={compTweaks?.fromProfile ? `avg posted comp $${avgComp}K` : 'set compensation in Launchpad'} icon={PI.trend} definition="Share of active roles whose posted midpoint meets or exceeds your saved target floor." why="Shows whether you are applying at the pay you want." todo="Check the roles below your walk-away before applying to them." insight={compTweaks?.fromProfile ? 'Compare posted compensation with your target.' : 'Complete your compensation profile before rating roles.'} />
      </div>

      <div style={{ marginBottom: 14 }}>
        <ResponseProgressCard progress={responseProgress} rejTiming={rejTiming} />
      </div>

      <div style={{ marginBottom: 14 }}>
        <CompPositioningCard
          apps={apps}
          withComp={withComp}
          belowWalk={belowWalk}
          stretch={stretch}
          inTarget={inTarget}
          aboveTgt={aboveTgt}
          avgComp={avgComp}
          inOrAbovePct={inOrAbovePct}
          walkAway={walkAway}
          targetLow={targetLow}
          targetHigh={targetHigh}
        />
      </div>

      <SegmentsCard core={core} />

    </div>
  );
}

// ─── CSV export ────────────────────────────────────────────────────────────
function exportCSV(rows) {
  const cols = ['id', 'date', 'company', 'role', 'archetype', 'score', 'status', 'compStated', 'salary', 'target', 'sector', 'source', 'resume'];
  const esc = (v) => {
    let s = v == null ? '' : String(v);
    // CSV formula-injection guard: neutralize a leading = + - @ TAB CR so a cell
    // like "=HYPERLINK(...)" opens as text in Excel/Sheets, not as a formula.
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(',')];
  rows.forEach(a => lines.push(cols.map(c => esc(a[c])).join(',')));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = `pipeline_${window.localToday()}.csv`;
  document.body.appendChild(link); link.click(); document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ─── Sub-tabs ──────────────────────────────────────────────────────────────
const PL_SUBTABS = [
  { id: 'overview',  label: 'Overview',  icon: PI.pulse },
  { id: 'table',     label: 'Roles',     icon: PI.list },
  { id: 'discovery', label: 'Discovery', icon: PI.pulse },
  { id: 'analytics', label: 'Analytics', icon: PI.chart },
];

// ─── Pipeline Drawer (760px) — inline evaluation report ──────────────────
const DRAWER_TABS = [
  { id: 'overview',  label: 'Overview',   icon: PI.pulse },
  { id: 'cv',        label: 'Resume Match',   icon: PI.briefcase },
  { id: 'comp',      label: 'Comp',       icon: PI.trend },
  { id: 'interview', label: 'Interview',  icon: PI.msg },
  { id: 'customize', label: 'Customize',  icon: PI.flag },
  { id: 'legit',     label: 'Legitimacy', icon: PI.check },
  { id: 'posting',   label: 'Posting',    icon: PI.briefcase },
  { id: 'notes',     label: 'Notes',      icon: PI.pen },
  { id: 'contacts',  label: 'Contacts',   icon: PI.users },
  { id: 'followup',  label: 'Follow-up',  icon: PI.send },
];
// The Follow-up tab only makes sense once an application is out the door.
const FOLLOWUP_TAB_STATUSES = ['Applied', ...window.INTERVIEW_STAGES];

// Today in the user's LOCAL timezone. Deliberately not toISOString().slice(0,10),
// which is UTC and rolls over around 5-7pm US time — pre-filling a status change
// with tomorrow's date is exactly the silent wrongness this field exists to fix.
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function PipelineDrawer({ app, onClose, onAction, onStatusChange, isStale = () => false, onFollowupChange = () => {} }) {
  const [tab, setTab] = useStateP('overview');
  const [explainScore, setExplainScore] = useStateP(false);
  // Structured cheat-sheet object from /api/cheatsheets/:id — exactly the
  // shape Claude Design's prototype consumed (PIPE_CHEATS).
  const [cs, setCs] = useStateP(null);
  const [loading, setLoading] = useStateP(false);
  const [starOpen, setStarOpen] = useStateP(0);
  const [customWhich, setCustomWhich] = useStateP('cv');
  const [applyJob, setApplyJob] = useStateP(null);     // { mode, status: 'running'|'error', error? }
  const [applyResult, setApplyResult] = useStateP(null); // completed job data
  const [elapsed, setElapsed] = useStateP(0);
  // Interview/meeting notes — append-only timestamped log from /api/notes/:id
  const [notes, setNotes] = useStateP([]);
  const [noteDraft, setNoteDraft] = useStateP('');
  const [savingNote, setSavingNote] = useStateP(false);
  const [noteIsMessage, setNoteIsMessage] = useStateP(false);
  const [messagePeople, setMessagePeople] = useStateP([]);
  const [messagePersonRef, setMessagePersonRef] = useStateP('');
  const [messageDirection, setMessageDirection] = useStateP('Sent');
  const [messageChannel, setMessageChannel] = useStateP('Email');
  const [messageSubject, setMessageSubject] = useStateP('');
  const [messageConfirmation, setMessageConfirmation] = useStateP('');
  const messagePeopleGenerationRef = useRefP(0);
  // Quick "add a to-do for this application" — posts to the Today tab's to-do
  // list with source:'app' so it links back to this company.
  const [todoDraft, setTodoDraft] = useStateP('');
  const [todoDue, setTodoDue] = useStateP('');
  const [todoAdded, setTodoAdded] = useStateP(false);
  // This company's TA contacts (from /api/target-talent/by-company/:company),
  // managed inline via the shared window.ContactPanel.
  const [contacts, setContacts] = useStateP([]);
  const [selContact, setSelContact] = useStateP(null);  // contact id open in the inline panel
  const [findOpen, setFindOpen] = useStateP(false);     // per-company finder open
  // When a status change actually happened — specifically when it was booked or
  // notified, not when it was conducted, and not when it was typed in. Every
  // status event before this field existed recorded the day of the click, so the
  // timing analytics measured data entry rather than the job search.
  const [eventDate, setEventDate] = useStateP(localToday);

  useEffectP(() => {
    setTab('overview'); setStarOpen(0); setCustomWhich('cv');
    setApplyJob(null); setApplyResult(null); setElapsed(0);
    setNotes([]); setNoteDraft(''); setNoteIsMessage(false); setMessagePeople([]);
    setMessagePersonRef(''); setMessageDirection('Sent'); setMessageChannel('Email');
    setMessageSubject(''); setMessageConfirmation('');
    setTodoDraft(''); setTodoDue(''); setTodoAdded(false);
    setContacts([]); setSelContact(null); setFindOpen(false);
    setEventDate(localToday());
  }, [app && app.id]);

  // Load this company's TA contacts when the drawer opens / switches roles.
  const loadContacts = () => {
    if (!app || !app.company) return;
    fetch(`/api/target-talent/by-company/${encodeURIComponent(app.company)}`)
      .then(r => r.ok ? r.json() : [])
      .then(d => setContacts(Array.isArray(d) ? d : []))
      .catch(() => setContacts([]));
  };
  useEffectP(() => { loadContacts(); }, [app && app.id]);

  useEffectP(() => {
    const generation = ++messagePeopleGenerationRef.current;
    if (!app || !app.company) { setMessagePeople([]); return; }
    fetchPipelinePeople(app.company)
      .then(people => {
        if (messagePeopleGenerationRef.current === generation) setMessagePeople(people);
      })
      .catch(() => {
        if (messagePeopleGenerationRef.current === generation) setMessagePeople([]);
      });
    return () => { messagePeopleGenerationRef.current++; };
  }, [app && app.id]);

  useEffectP(() => {
    if (!applyJob || applyJob.status !== 'running') { setElapsed(0); return; }
    setElapsed(0);
    const t = setInterval(() => setElapsed(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [applyJob && applyJob.status]);

  function startApply(mode) {
    // window.open must fire synchronously inside the click gesture or browsers
    // block it as a popup. Skip for BYO — user has already applied elsewhere.
    if (app && app.url && mode !== 'byo' && mode !== 'cover') window.open(app.url, '_blank');
    setApplyJob({ mode, status: 'running' });
    setApplyResult(null);
    window.tjkMutate(`/api/apply/${app.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, company: app.company }),
    })
      .then(r => r.json())
      .then(({ jobId, error }) => {
        if (!jobId) { setApplyJob({ mode, status: 'error', error: error || 'Failed to start' }); return; }
        const poll = setInterval(() => {
          fetch(`/api/apply/status/${jobId}`)
            .then(r => r.json())
            .then(job => {
              if (job.status === 'done') {
                clearInterval(poll);
                setApplyJob(null);
                setApplyResult({ ...job, mode });
                // Advance status to Applied (parent handles tracker + drawerApp update).
                // Cover-letter runs are not an apply action — leave status untouched.
                if (mode !== 'cover' && onAction) onAction(app, 'already_applied', eventDate);
              } else if (job.status === 'error') {
                clearInterval(poll);
                setApplyJob({ mode, status: 'error', error: job.error || 'Generation failed' });
              }
            })
            .catch(() => { clearInterval(poll); setApplyJob({ mode, status: 'error', error: 'Poll failed' }); });
        }, 2000);
      })
      .catch(err => setApplyJob({ mode, status: 'error', error: err.message }));
  }

  const APPLY_MODES = { apply_manual: 'manual', apply_claude: 'claude', already_applied: 'byo', apply_cover: 'cover' };
  const handleFooterClick = (b) => {
    const mode = APPLY_MODES[b.id];
    if (mode) { startApply(mode); return; }
    if (onAction) onAction(app, b.id, eventDate);
  };

  useEffectP(() => {
    if (!app) return;
    setLoading(true);
    fetch(`/api/cheatsheets/${app.id}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { setCs(d); setLoading(false); })
      .catch(() => { setCs(null); setLoading(false); });
  }, [app && app.id]);

  // Load this role's note history when the drawer opens / switches roles.
  useEffectP(() => {
    if (!app) return;
    fetch(`/api/notes/${app.id}`)
      .then(r => r.ok ? r.json() : [])
      .then(d => setNotes(Array.isArray(d) ? d : []))
      .catch(() => setNotes([]));
  }, [app && app.id]);

  const saveNote = () => {
    const text = noteDraft.trim();
    if (!text || savingNote) return;
    if (noteIsMessage && (!messagePersonRef || !messageSubject.trim())) return;
    setSavingNote(true);
    const url = noteIsMessage ? `/api/applications/${app.id}/messages` : `/api/notes/${app.id}`;
    const requestBody = noteIsMessage ? {
      personRef: messagePersonRef,
      direction: messageDirection,
      channel: messageChannel,
      subject: messageSubject.trim(),
      body: text,
    } : { text };
    window.tjkMutate(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => {
        if (noteIsMessage) {
          const person = messagePeople.find(p => p.ref === messagePersonRef);
          setMessageConfirmation(`Logged on ${person?.name || 'contact'}'s card`);
          setNoteDraft(''); setMessagePersonRef(''); setMessageSubject('');
          setMessageDirection('Sent'); setMessageChannel('Email'); setNoteIsMessage(false);
        } else {
          setNotes(Array.isArray(d) ? d : []); setNoteDraft('');
        }
      })
      .catch(() => { /* keep draft so nothing is lost */ })
      .finally(() => setSavingNote(false));
  };

  const saveTodo = () => {
    const text = todoDraft.trim();
    if (!text) return;
    window.tjkMutate('/api/todos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, dueDate: todoDue || null, appId: app.id, company: app.company }),
    })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(() => { setTodoDraft(''); setTodoDue(''); setTodoAdded(true); setTimeout(() => setTodoAdded(false), 2600); })
      .catch(() => { /* keep draft so nothing is lost */ });
  };

  const deleteNote = (timestamp) => {
    window.tjkMutate(`/api/notes/${app.id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timestamp }),
    })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => setNotes(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  useEffectP(() => {
    if (!app) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [app, onClose]);

  if (!app) {
    return (
      <div className="pl-drawer-overlay">
        <div className="drawer-backdrop" onClick={onClose}></div>
        <div className="pl-drawer"></div>
      </div>
    );
  }

  const m = STATUS_MAP[app.status] || { color: 'var(--text-mute)', rgb: '93,93,102', stage: 0 };
  const sit = daysAgo(app.date);
  const stale = isStale(app);
  const engine = engineOf(app.resume);
  const engMeta = engine ? ENGINE_META[engine] : { hex: '#8b8b94', rgb: '139,139,148' };

  // status-aware footer. The primary CTA advances one rung along the funnel
  // (Applied → Phone Screen → 1st → 2nd → 3rd → Offer); the
  // button id IS the next canonical status, dispatched via onAction's MAP.
  const st = app.status;
  const stIdx = window.FUNNEL_ORDER.indexOf(st);
  let primary = [];
  if (st === 'Evaluated') {
    primary = [
      { id: 'apply_manual', label: 'Tailor resume', cls: 'primary' },
      { id: 'apply_claude', label: 'Claude Apply', cls: 'claude', spark: true },
      { id: 'already_applied', label: 'Already Applied', check: true },
    ];
  } else if (st === 'Offer') {
    primary = [{ id: 'accept', label: 'Accept Offer', cls: 'success', check: true }];
  } else if (stIdx >= 1 && stIdx < window.FUNNEL_ORDER.length - 1) {
    const next = window.FUNNEL_ORDER[stIdx + 1];
    primary = [{ id: next, label: `Move to ${next}`, cls: 'primary', check: true }];
  } else if (['SKIP', 'Rejected', 'Closed', 'Discarded', 'Passed', 'Not a Fit', 'No Response'].includes(st)) {
    primary = [{ id: 'reopen', label: 'Reopen → Evaluated', cls: 'primary', check: true }];
    // Re-queue a near-threshold auto-discard in the 3.0 to 3.5 band.
    // for a fresh evaluation instead of hardening it as a permanent reject (7.5).
    // Reopen just flips the status; Re-evaluate puts it back in the eval queue.
    if (window.oldStatus(app) === 'Discarded' && typeof app.score === 'number' && app.score >= 3.0 && app.score < 3.5) {
      primary.push({ id: 'requeue', label: 'Re-evaluate', cls: 'ghost' });
    }
  }
  // Cover letter is an on-demand, decoupled action available while deciding
  // (Evaluated) and right after applying (Applied). It never changes status.
  if (st === 'Evaluated' || st === 'Applied') {
    primary.push({ id: 'apply_cover', label: 'Cover Letter', cls: 'ghost' });
  }
  const closers = st === 'Evaluated'
    ? [{ id: 'SKIP', label: 'Skip' }, { id: 'Not a Fit', label: 'Not a Fit' }, { id: 'Closed', label: 'Closed' }]
    : [{ id: 'Rejected', label: 'Rejected', danger: true }, { id: 'No Response', label: 'No Response' }, { id: 'Not a Fit', label: 'Not a Fit' }, { id: 'Closed', label: 'Closed' }];

  // Posted midpoint against the profile target band (app.jsx compBands). Null when either side is unknown.
  const bands = window.tjkCompBands;
  const compPosition = app.salary == null ? { text: 'No salary posted' }
    : !bands || !bands.fromProfile ? { text: 'No target set' }
    : app.salary < bands.walkAway ? { text: `${bands.walkAway - app.salary}k below walk-away`, color: 'var(--red)' }
    : app.salary < bands.targetLow ? { text: `${bands.targetLow - app.salary}k below target`, color: 'var(--orange)' }
    : app.salary > bands.targetHigh ? { text: `${app.salary - bands.targetHigh}k above target`, color: 'var(--green)' }
    : { text: 'Within target', color: 'var(--green)' };
  const remoteChip = (cs && cs.remote) || (app.size ? `${app.size}-stage` : null);
  // Real structured fields from /api/cheatsheets/:id when present
  const tldr = cs && cs.tldr;
  const recommendation = cs && cs.recommendation;
  const companyBrief = cs && cs.companyBrief;
  const keywords = (cs && cs.keywords) || [];
  const globalScore = (cs && Array.isArray(cs.globalScore)) ? cs.globalScore : [];
  const cvMatch = (cs && Array.isArray(cs.cvMatch)) ? cs.cvMatch : [];
  const gaps = (cs && Array.isArray(cs.gaps)) ? cs.gaps : [];
  const levelMatch = (cs && cs.levelMatch) || null;
  const sellSenior = (cs && Array.isArray(cs.sellSenior)) ? cs.sellSenior : [];
  const downlevelPlan = cs && cs.downlevelPlan;
  const comp = (cs && cs.comp) || null;
  const customizationCV = (cs && Array.isArray(cs.customizationCV)) ? cs.customizationCV : [];
  const customizationLI = (cs && Array.isArray(cs.customizationLI)) ? cs.customizationLI : [];
  const starStories = (cs && Array.isArray(cs.starStories)) ? cs.starStories : [];
  const leadStory = cs && cs.leadStory;
  const redFlagQs = (cs && Array.isArray(cs.redFlagQs)) ? cs.redFlagQs : [];
  const legitSignals = (cs && Array.isArray(cs.legitimacySignals)) ? cs.legitimacySignals : [];
  const legitConclusion = cs && cs.legitimacyConclusion;
  const sectorRaw = (cs && cs.domain) || app.sectorRaw;
  const relatedRoles = Array.isArray(app.relatedRoles) ? app.relatedRoles : [];
  // Nearest ids first, capped: an employer that posts many identical titles would otherwise fill the header.
  const shownRelated = [...relatedRoles].sort((a, b) => Math.abs(a.num - app.id) - Math.abs(b.num - app.id)).slice(0, 3);

  return (
    <div className="pl-drawer-overlay">
      <div className={'drawer-backdrop' + (app ? ' open' : '')} onClick={onClose}></div>
      <div className={'pl-drawer' + (app ? ' open' : '')} role="dialog" aria-modal="true"
        aria-label={app ? `${app.company} — ${app.role || 'role'} details` : 'Application details'}>
        <div className="drawer-head">
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="row" style={{ gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
              <span className="mono dim" style={{ fontSize: 11 }}>#{String(app.id).padStart(3, '0')}</span>
              <window.StatusPill status={app.status} reason={app.passedReason} />
              {app.legitimacy && <span className="legit-pill mono">✓ {app.legitimacy}</span>}
              {stale && <span className="legit-pill mono" style={{ color: 'var(--red)', borderColor: 'rgba(239,68,68,0.25)', background: 'rgba(239,68,68,0.12)' }}>stale · {sit}d</span>}
            </div>
            <h3>{app.company}</h3>
            <div className="dim" style={{ fontSize: 13, marginTop: 2 }}>{app.role}</div>
            {relatedRoles.length > 0 && (
              <div className="repeat-banner" role="note">
                <span className="repeat-banner-icon" aria-hidden="true">↻</span>
                <div>
                  {shownRelated.map(rel => <div key={`${rel.num}:${rel.direction}`}>{relatedLabel(app, rel)}</div>)}
                  {relatedRoles.length > shownRelated.length && (
                    <div className="dim" title={relatedRoles.map(rel => `#${rel.num} ${rel.status || ''}${relatedWhen(rel)}`.trim()).join('\n')}>+{relatedRoles.length - shownRelated.length} more</div>
                  )}
                </div>
              </div>
            )}
            <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              {(cs && cs.remote) && <span className="meta-chip">{cs.remote}</span>}
              {sectorRaw && <span className="meta-chip">{sectorRaw}</span>}
              {(cs && cs.seniority) && <span className="meta-chip">{cs.seniority.split('(')[0].trim()}</span>}
              {window.jdHref(app) && <a className="meta-chip link" href={window.jdHref(app)} target="_blank" rel="noreferrer">JD ↗</a>}
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} title="Close (Esc)">
            <PIcon d={PI.x} size={15} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Stage track. The 4th-round rung stays hidden until something reaches
              it (variable loop length) — Advance still reveals it when needed. */}
          {(() => {
            // For a CLOSED row (Rejected / No Response / Discarded / etc.) the live
            // status isn't on the funnel, so reflect the FURTHEST stage reached
            // instead of defaulting to Eval: read the [reached: <round>] tag, else
            // Rejected / No Response imply at least Applied. The drop-off rung is
            // marked red so a glance reads "got to here, then lost", not "Evaluated".
            const isClosed = window.FUNNEL_ORDER.indexOf(app.status) < 0;
            const reachedLabel = app.reached != null ? app.reached : window.reachedStage(app);
            let dropStage = -1;
            if (isClosed) {
              if (reachedLabel && STATUS_MAP[reachedLabel]) dropStage = STATUS_MAP[reachedLabel].stage;
              else if (app.status === 'Rejected' || app.status === 'No Response') dropStage = STATUS_MAP['Applied'].stage;
            }
            const fillStage = isClosed ? dropStage : m.stage;
            const dropLabel = (dropStage >= 0 && STATUS[dropStage]) ? STATUS[dropStage].id : null;
            const statusColor = window.STATUS_META[app.status]?.color || m.color;
            const track = STATUS;
            return (
          <div className="ds-section">
            <div className="ds-label"><PIcon d={PI.trend} size={12} /> Pipeline stage <span className="r">{isClosed ? (dropLabel ? `lost at ${dropLabel}` : app.status.toLowerCase()) : `stage ${m.stage + 1}/${STATUS.length}`}</span></div>
            <div className="pipe-track">
              {track.map(s => {
                let cls = '';
                if (s.stage < fillStage) cls = 'done';
                else if (s.stage === fillStage) cls = isClosed ? 'lost' : 'cur';
                return (
                  <button key={s.id} className={'pipe-step ' + cls} style={isClosed ? { cursor: 'default', pointerEvents: 'none' } : null} onClick={() => { if (!isClosed && onStatusChange) onStatusChange(app, s.id, eventDate); }}>
                    <span className="pipe-bar" />
                    <span className="pipe-lbl">{s.short}</span>
                  </button>
                );
              })}
            </div>
            <div className="pipe-foot">
              <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                {isClosed
                  ? <>{dropLabel ? <>Reached {dropLabel} · stage {dropStage + 1} of {STATUS.length} · </> : null}<span style={{ color: statusColor }}>{app.status}</span></>
                  : <>Stage {m.stage + 1} of {STATUS.length} · <span style={{ color: m.color }}>{app.status}</span></>}
              </span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {/* Governs every status change made from this drawer: the stage
                    track above and the action buttons in the footer. Quiet and
                    pre-filled, because same-day is the common case. */}
                <label className="mono" style={{ fontSize: 10.5, color: 'var(--text-mute)', letterSpacing: '.06em', textTransform: 'uppercase' }}>Booked</label>
                <input
                  type="date"
                  className="dr-todo-due"
                  value={eventDate}
                  max={localToday()}
                  onChange={e => setEventDate(e.target.value)}
                  title="When this was booked or notified, not when it was conducted, and not when you're typing it in. Defaults to today."
                />
                {!isClosed && m.stage > 0 && <button className="btn ghost sm" onClick={() => onStatusChange && onStatusChange(app, STATUS[m.stage - 1].id, eventDate)}>← Back</button>}
                {!isClosed && m.stage < LAST_STAGE && <button className="btn ghost sm" style={{ color: 'var(--accent-2)' }} onClick={() => onStatusChange && onStatusChange(app, STATUS[m.stage + 1].id, eventDate)}>Advance →</button>}
              </div>
            </div>
          </div>
            );
          })()}

          {/* Engine attribution banner */}
          <div className="rp-engine">
            <span className="ico" style={{ background: `rgba(${engMeta.rgb},0.14)`, color: window.tjkInk(engMeta.hex) }}>
              <PIcon d={PI.zap} size={15} />
            </span>
            <span className="tx">
              {engine
                ? <>Résumé &amp; report generated by the <b>{engine}</b> engine · sourced via {app.source || 'unknown'}</>
                : <>Sourced via <b>{app.source || 'unknown'}</b> · no résumé generated yet</>}
            </span>
            {app.resume && app.resume !== engine && (
              <span className="mono" style={{ fontSize: 10.5, color: 'var(--text-mute)' }}>{app.resume}</span>
            )}
          </div>

          {/* Report tab strip */}
          <div className="dr-tabs">
            {DRAWER_TABS.filter(t => t.id !== 'followup' || FOLLOWUP_TAB_STATUSES.includes(app.status)).map(t => (
              <button key={t.id} className={'dr-tab' + (tab === t.id ? ' on' : '')} onClick={() => setTab(t.id)}>
                <PIcon d={t.icon} size={13} />{t.label}
              </button>
            ))}
          </div>

          {/* Durable links to whatever this application produced. Deliberately
              ABOVE the tab content so it shows on every tab: the pre-existing
              "Source Links" block sits under Legitimacy, which is not a place
              anyone looks for their own tailored resume. Renders nothing when
              there is nothing to link. */}
          {window.ApplyArtifacts && (
            <div style={{ margin: '10px 0 2px' }}>
              <window.ApplyArtifacts app={app} />
            </div>
          )}

          <DrawerTabBoundary resetKey={`${app.id}:${tab}`}>
          {/* Tab content — all sourced from structured cheat-sheet (cs) */}
          {tab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {tldr && (
                <div className="rp-callout accent">
                  <div className="rp-callout-label">TL;DR</div>
                  <div className="rp-callout-body">{tldr}</div>
                </div>
              )}

              <div className="rp-snap-grid">
                <div className="rp-snap">
                  <div className="rp-snap-label">Score</div>
                  <div className="rp-snap-value" style={{ color: scoreColor(app.score) }}>
                    {fmtScore(app.score)}<span style={{ color: 'var(--text-mute)', fontSize: 11, marginLeft: 3 }}>{app.score != null ? '/5' : ''}</span>
                  </div>
                  <div className="rp-snap-sub">
                    {scoreBucket(app.score) === 'na' ? 'unscored' : scoreBucket(app.score) + ' match'}
                    {cs && (cs.scoreSource === 'derived'
                      ? <span title="Computed from the dimensions below times your saved weights, minus the red-flag penalty." style={{ marginLeft: 6, padding: '0 4px', borderRadius: 4, background: 'var(--accent-bg)', color: 'var(--accent)', fontSize: 10.5, fontWeight: 600 }}>derived</span>
                      : <span title="Authored under the older rubric. Kept as-is and not recomputed, so it is not directly comparable to a derived score." style={{ marginLeft: 6, padding: '0 4px', borderRadius: 4, background: 'var(--panel)', color: 'var(--text-mute)', fontSize: 10.5, fontWeight: 600, border: '1px solid var(--border)' }}>legacy</span>)}
                  </div>
                </div>
                <div className="rp-snap">
                  <div className="rp-snap-label">Comp</div>
                  <div className="rp-snap-value mono" style={{ fontSize: 16 }}>
                    {comp && comp.stated ? (comp.stated.length > 16 ? comp.stated.slice(0, 15) + '…' : comp.stated) : (app.salary != null ? `$${app.salary}k` : '-')}
                  </div>
                  <div className="rp-snap-sub" style={compPosition.color ? { color: compPosition.color } : undefined}>{compPosition.text}</div>
                </div>
                <div className="rp-snap">
                  <div className="rp-snap-label">Domain</div>
                  <div className="rp-snap-value sm">{app.sector || '-'}</div>
                  <div className="rp-snap-sub">{(cs && cs.archetypeDetected) || app.archetype || ''}</div>
                </div>
                <div className="rp-snap">
                  <div className="rp-snap-label">Setup</div>
                  <div className="rp-snap-value sm">{(cs && cs.remote) || app.status}</div>
                  <div className="rp-snap-sub">{app.size ? `${app.size}-stage` : relAge(sit) + ' ago'}</div>
                </div>
              </div>

              {globalScore.length > 0 && (
                <div className="rp-section">
                  {/* For a DERIVED report the headline is the weighted sum of these
                      dimensions minus the red-flag penalty, so the formula is shown.
                      For a LEGACY report the headline was authored separately, so the
                      bars are the reasoning, not the maths. */}
                  <div className="rp-section-head">
                    <span>Score Breakdown</span>
                    <button className="btn ghost sm" onClick={() => setExplainScore(v => !v)}>How is this scored?</button>
                  </div>
                  <div className="rp-bars">
                    {globalScore.map((d, i) => {
                      const neg = d.val < 0;
                      const pct = neg ? 18 : (d.val / d.max) * 100;
                      const col = neg ? 'var(--red)' : pct >= 80 ? 'var(--green)' : pct >= 60 ? 'var(--yellow)' : 'var(--orange)';
                      return (
                        <div key={d.key || d.dim || i} className="rp-bar-row">
                          <span className="rp-bar-label" title={d.evidence || undefined} style={d.evidence ? { cursor: 'help' } : undefined}>{d.dim}{d.note && <span style={{ color: 'var(--text-mute)', fontSize: 10.5 }}> · {d.note}</span>}</span>
                          <div className="rp-bar-track"><div className="rp-bar-fill" style={{ width: `${pct}%`, background: col }} /></div>
                          <span className="rp-bar-val" style={{ color: neg ? 'var(--red)' : 'var(--text)' }}>{neg ? d.val : `${d.val}/${d.max}`}</span>
                        </div>
                      );
                    })}
                  </div>
                  {cs && cs.scoreSource === 'derived' && cs.scoreBasis ? (() => {
                    const b = cs.scoreBasis;
                    // When a hard blocker caps the headline, the arithmetic below does
                    // NOT add up to it, and printing the capped number on the left of an
                    // equals sign is simply false. Show what the dimensions came to, then
                    // show the cap as the separate step it is. `uncapped` is written by
                    // compute-scores; older reports predate it, so fall back to the
                    // subtraction (rounded intermediates, hence only a fallback).
                    const capped = !!b.ceilingApplied;
                    const before = b.uncapped != null ? b.uncapped
                      : Math.round(((b.weightedAverage || 0) - (b.penalty || 0)) * 10) / 10;
                    return (
                      <div style={{ marginTop: 8 }}>
                        <div className="mono" style={{ fontSize: 11, lineHeight: 1.7, color: 'var(--text-dim)' }}>
                          {fmtScore(capped ? before : app.score)} = {(b.contributions || []).map(c => {
                            const label = (globalScore.find(d => d.key === c.key) || {}).dim || c.key;
                            return `${label} ${c.val}×${c.weight}`;
                          }).join(' + ')}{b.penalty ? ` − ${b.penalty} red flags` : ''}
                        </div>
                        {capped && (
                          <div style={{ fontSize: 11, lineHeight: 1.7, marginTop: 4, color: 'var(--orange)' }}>
                            <span className="mono">Capped at {fmtScore(b.ceiling)}</span>
                            {' '}by a hard blocker, so the headline is {fmtScore(app.score)} rather than {fmtScore(before)}. A ceiling is applied when something disqualifying has to keep the score low however well the rest fits, and a strong fit must not be able to outvote it.
                          </div>
                        )}
                      </div>
                    );
                  })() : (
                    <div className="dim" style={{ fontSize: 11, marginTop: 8, lineHeight: 1.6 }}>
                      Legacy score, authored under the older rubric. The bars are the reasoning, not the maths, so they will not add up to it.
                    </div>
                  )}
                  {window.ScoreExplainer && <window.ScoreExplainer open={explainScore} onClose={() => setExplainScore(false)} scoreSource={cs && cs.scoreSource} />}
                </div>
              )}

              {recommendation && (
                <div className="rp-callout accent">
                  <div className="rp-callout-label">Recommendation</div>
                  <div className="rp-callout-body">{recommendation}</div>
                </div>
              )}

              {companyBrief && (
                <div className="rp-section">
                  <div className="rp-section-head"><span>Company Brief</span></div>
                  <p className="rp-prose">{companyBrief}</p>
                </div>
              )}

              {keywords.length > 0 && (
                <div className="rp-section">
                  <div className="rp-section-head"><span>Extracted Keywords</span><span className="meta">{keywords.length}</span></div>
                  <div className="rp-kw">
                    {keywords.map(k => <span key={k} className="rp-kw-tag">{k}</span>)}
                  </div>
                </div>
              )}

              {loading && <div className="no-data" style={{ padding: 14 }}>Loading report…</div>}
              {!loading && !cs && <div className="no-data" style={{ padding: 14 }}>No report attached.</div>}
            </div>
          )}

          {tab === 'cv' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {cvMatch.length > 0 && (
                <div className="rp-section">
                  <div className="rp-section-head">
                    <span>JD Requirements → Resume Evidence</span>
                    <span className="meta">
                      <span style={{ color: 'var(--green)' }}>● {cvMatch.filter(m => m.strength === 'strong').length}</span>
                      {' · '}<span style={{ color: 'var(--yellow)' }}>{cvMatch.filter(m => m.strength === 'moderate').length}</span>
                      {' · '}<span style={{ color: 'var(--red)' }}>{cvMatch.filter(m => m.strength === 'weak').length}</span>
                    </span>
                  </div>
                  <div className="rp-match">
                    {cvMatch.map((mr, i) => (
                      <div key={i} className="rp-match-row">
                        <span className={'rp-strength ' + mr.strength}>{mr.strength === 'strong' ? '✓' : mr.strength === 'moderate' ? '~' : '!'}</span>
                        <div>
                          <div className="rp-match-req">{mr.req}</div>
                          <div className="rp-match-ev">{mr.evidence || mr.match}</div>
                          {mr.note && <div className="rp-match-note">{mr.note}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {gaps.length > 0 && (
                <div className="rp-section">
                  <div className="rp-section-head"><span>Gaps &amp; Mitigation</span><span className="meta">{gaps.length} flagged</span></div>
                  <table className="rp-table">
                    <thead><tr><th>Gap</th><th>Blocker?</th><th>Mitigation</th></tr></thead>
                    <tbody>
                      {gaps.map((g, i) => (
                        <tr key={i}><td><b>{g.gap}</b></td><td><span className="blk">{typeof g.blocker === 'boolean' ? (g.blocker ? 'yes' : 'no') : g.blocker}</span></td><td className="dim">{g.mitigation}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {levelMatch && (
                <div className="rp-section">
                  <div className="rp-section-head"><span>Level Match</span></div>
                  <div className="info-card">
                    <div className="info-row" style={{ gridTemplateColumns: '116px 1fr' }}><span className="ik">JD level</span><span className="iv">{levelMatch.jdLevel}</span></div>
                    <div className="info-row" style={{ gridTemplateColumns: '116px 1fr' }}><span className="ik">Natural level</span><span className="iv">{levelMatch.naturalLevel}</span></div>
                    <div className="info-row" style={{ gridTemplateColumns: '116px 1fr' }}><span className="ik">Read</span><span className="iv">{levelMatch.verdict}</span></div>
                  </div>
                </div>
              )}

              {sellSenior.length > 0 && (
                <div className="rp-section">
                  <div className="rp-section-head"><span>Sell senior without lying</span></div>
                  <div>
                    {sellSenior.map((s, i) => (
                      <div key={i} className="rp-sell">
                        <div className="rp-sell-claim"><span className="n">{String(i + 1).padStart(2, '0')}</span>{s.claim}</div>
                        <div className="rp-sell-proof"><span className="l">proof</span>{s.proof}</div>
                        <blockquote className="rp-sell-phrase">"{s.phrase}"</blockquote>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {downlevelPlan && (
                <div className="rp-callout warn">
                  <div className="rp-callout-label">If they downlevel</div>
                  <div className="rp-callout-body">{downlevelPlan}</div>
                </div>
              )}

              {!cvMatch.length && !gaps.length && !levelMatch && !sellSenior.length && (
                <div className="rp-callout">
                  <div className="rp-callout-label">No structured resume match data</div>
                  <div className="rp-callout-body">This report doesn't expose resume match dimensions. A detailed breakdown requires structured report data.</div>
                </div>
              )}
            </div>
          )}

          {tab === 'comp' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {comp ? (
                <>
                  <div className="rp-snap-grid three">
                    <div className="rp-snap"><div className="rp-snap-label">Stated OTE</div><div className="rp-snap-value sm">{comp.stated || '-'}</div>{comp.score && <div className="rp-snap-sub">{comp.score}/5 comp score</div>}</div>
                    <div className="rp-snap"><div className="rp-snap-label">Posted vs target</div><div className="rp-snap-value sm" style={compPosition.color ? { color: compPosition.color } : undefined}>{compPosition.text}</div>{app.salary != null && <div className="rp-snap-sub">${app.salary}k posted</div>}</div>
                    {comp.walkaway && <div className="rp-snap"><div className="rp-snap-label">Walk-away</div><div className="rp-snap-value mono" style={{ fontSize: 18 }}>${comp.walkaway}k</div><div className="rp-snap-sub" style={{ color: app.salary >= comp.walkaway ? 'var(--green)' : 'var(--red)' }}>{app.salary >= comp.walkaway ? 'cleared' : 'below'}</div></div>}
                  </div>
                  {Array.isArray(comp.sources) && comp.sources.length > 0 && (
                    <div className="rp-section">
                      <div className="rp-section-head"><span>Sources &amp; Benchmarks</span></div>
                      <table className="rp-table">
                        <thead><tr><th>Source</th><th>Data</th><th>Notes</th></tr></thead>
                        <tbody>
                          {comp.sources.map((s, i) => (
                            <tr key={i}><td><b>{s.src}</b></td><td className="dim">{s.data}</td><td className="dim">{s.note}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {comp.verdict && (
                    <div className="rp-callout"><div className="rp-callout-label">Verdict</div><div className="rp-callout-body">{comp.verdict}</div></div>
                  )}
                  {comp.market && (
                    <div className="rp-callout accent"><div className="rp-callout-label">Market Context</div><div className="rp-callout-body">{comp.market}</div></div>
                  )}
                </>
              ) : (
                <div className="rp-callout">
                  <div className="rp-callout-label">No structured comp data</div>
                  <div className="rp-callout-body">This report doesn't include a comp breakdown. {app.compStated && <>JD-stated: <b>{app.compStated}</b></>}</div>
                </div>
              )}
            </div>
          )}

          {tab === 'interview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {leadStory && (
                <div className="rp-callout accent">
                  <div className="rp-callout-label">▶ Lead with: {leadStory.title}</div>
                  <div className="rp-callout-body" style={{ marginBottom: 8 }}>{leadStory.reason}</div>
                  {leadStory.script && <blockquote className="rp-sell-phrase" style={{ borderLeftColor: 'rgba(var(--accent-rgb),0.6)' }}>"{leadStory.script}"</blockquote>}
                </div>
              )}
              {starStories.length > 0 && (
                <div className="rp-section">
                  <div className="rp-section-head"><span>STAR Stories</span><span className="meta">{starStories.length} mapped</span></div>
                  <div>
                    {starStories.map((s, i) => (
                      <div key={i} className="rp-star">
                        <button className="rp-star-head" onClick={() => setStarOpen(starOpen === i ? -1 : i)}>
                          <span className="n">{String(i + 1).padStart(2, '0')}</span>
                          <span className="rp-star-title">{s.title}</span>
                          <span className="rp-star-req">{s.req}</span>
                          <span className="rp-star-tog">{starOpen === i ? '−' : '+'}</span>
                        </button>
                        {starOpen === i && (
                          <div className="rp-star-body">
                            {[['S', s.S], ['T', s.T], ['A', s.A]].map(([k, v]) => v ? <div key={k} className="rp-star-row"><span className="rp-star-tag">{k}</span><span>{v}</span></div> : null)}
                            {s.R && <div className="rp-star-row"><span className="rp-star-tag result">R</span><span>{s.R}</span></div>}
                            {s.Reflection && <div className="rp-star-row"><span className="rp-star-tag">▸</span><span style={{ fontStyle: 'italic', color: 'var(--text-mute)' }}>{s.Reflection}</span></div>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {redFlagQs.length > 0 && (
                <div className="rp-section">
                  <div className="rp-section-head"><span>Red-Flag Questions</span><span className="meta">{redFlagQs.length} prepped</span></div>
                  <div>
                    {redFlagQs.map((q, i) => (
                      <details key={i} className="rp-rf">
                        <summary><span className="q">?</span><span>{q.q}</span></summary>
                        <div className="rp-rf-body">
                          {q.behind && <div className="rp-rf-behind"><span className="l">behind: </span>{q.behind}</div>}
                          <div className="rp-rf-answer">{q.a}</div>
                        </div>
                      </details>
                    ))}
                  </div>
                </div>
              )}
              {!leadStory && !starStories.length && !redFlagQs.length && (
                <div className="rp-callout">
                  <div className="rp-callout-label">No structured interview prep</div>
                  <div className="rp-callout-body">This report doesn't include STAR stories or red-flag question prep.</div>
                </div>
              )}
            </div>
          )}

          {tab === 'customize' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {(customizationCV.length > 0 || customizationLI.length > 0) ? (
                <>
                  <div className="rp-seg">
                    <button className={customWhich === 'cv' ? 'on' : ''} onClick={() => setCustomWhich('cv')}>CV Changes ({customizationCV.length})</button>
                    <button className={customWhich === 'li' ? 'on' : ''} onClick={() => setCustomWhich('li')}>LinkedIn ({customizationLI.length})</button>
                  </div>
                  <div>
                    {(customWhich === 'cv' ? customizationCV : customizationLI).map((c, i) => (
                      <div key={i} className="rp-custom">
                        <div className="rp-custom-head"><span className="n">{String(i + 1).padStart(2, '0')}</span><span className="sec">{c.section}</span></div>
                        {c.current && <div className="rp-custom-row"><span className="rp-ctag current">current</span><span style={{ color: 'var(--text-dim)' }}>{c.current}</span></div>}
                        <div className="rp-custom-row"><span className="rp-ctag change">change</span><span>{c.change}</span></div>
                        <div className="rp-custom-row"><span className="rp-ctag why">why</span><span style={{ color: 'var(--text-dim)' }}>{c.why}</span></div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rp-callout">
                  <div className="rp-callout-label">No personalization plan</div>
                  <div className="rp-callout-body">This report doesn't include resume or LinkedIn tailoring steps.</div>
                </div>
              )}
            </div>
          )}

          {tab === 'legit' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {(app.legitimacy || legitConclusion) && (
                <div className="rp-callout accent">
                  <div className="rp-callout-label">✓ {app.legitimacy || 'Assessment'}</div>
                  {legitConclusion && <div className="rp-callout-body">{legitConclusion}</div>}
                </div>
              )}
              {legitSignals.length > 0 && (
                <div className="rp-section">
                  <div className="rp-section-head"><span>Signal Analysis</span></div>
                  <div>
                    {legitSignals.map((s, i) => (
                      <div key={i} className="rp-signal">
                        <span className={'rp-signal-dot ' + (s.good ? 'good' : 'bad')}>{s.good ? '✓' : '✕'}</span>
                        <div>
                          <div className="rp-signal-label">{s.signal}</div>
                          {s.finding && <div className="rp-signal-finding">{s.finding}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="rp-section">
                <div className="rp-section-head"><span>Source Links</span></div>
                <div className="info-card">
                  {app.url && (
                    <div className="info-row" style={{ gridTemplateColumns: '116px 1fr' }}>
                      <span className="ik">JD URL</span>
                      {window.jdHref(app)
                        ? <a className="iv link" href={window.jdHref(app)} target="_blank" rel="noreferrer" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app.url}</a>
                        : <span className="iv" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: 0.7 }}>{app.url}</span>}
                    </div>
                  )}
                  {app.resume && (
                    <div className="info-row" style={{ gridTemplateColumns: '116px 1fr' }}>
                      <span className="ik">Resume engine</span>
                      <span className="iv mono" style={{ fontSize: 11, color: 'var(--text-dim)' }}>{app.resume}</span>
                    </div>
                  )}
                  {app.source && (
                    <div className="info-row" style={{ gridTemplateColumns: '116px 1fr' }}>
                      <span className="ik">Source</span>
                      <span><SourcePill source={app.source} /></span>
                    </div>
                  )}
                  <div className="info-row" style={{ gridTemplateColumns: '116px 1fr' }}>
                    <span className="ik">Résumé engine</span>
                    <span>{engine ? <EnginePill engine={engine} /> : <span style={{ color: 'var(--text-mute)', fontFamily: 'var(--mono)', fontSize: 11 }}>not generated</span>}</span>
                  </div>
                </div>
              </div>
              {!legitSignals.length && !legitConclusion && !app.legitimacy && (
                <div className="rp-callout">
                  <div className="rp-callout-label">No legitimacy assessment</div>
                  <div className="rp-callout-body">This report doesn't include a legitimacy signal breakdown.</div>
                </div>
              )}
            </div>
          )}

          {tab === 'posting' && window.PostingPanel && <window.PostingPanel app={app} />}
          </DrawerTabBoundary>

          {tab === 'notes' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="rp-section">
                <div className="rp-section-head">
                  <span>Add a to-do</span>
                  {todoAdded ? <span className="mono" style={{ fontSize: 10.5, color: 'var(--green)' }}>added to Today ✓</span> : null}
                </div>
                <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                  <input
                    className="dr-note-input"
                    style={{ minHeight: 0, height: 34, resize: 'none', flex: 1 }}
                    placeholder={`e.g. Prep for ${app.company} screen`}
                    value={todoDraft}
                    onChange={(e) => setTodoDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveTodo(); } }}
                  />
                  <input type="date" className="dr-todo-due" value={todoDue} onChange={(e) => setTodoDue(e.target.value)} title="Due date (optional)" />
                  <button className="btn accent sm" disabled={!todoDraft.trim()} onClick={saveTodo}>Add</button>
                </div>
                <div className="mono dim" style={{ fontSize: 10.5, marginTop: 6 }}>Shows up on the <strong>Today</strong> tab, linked to {app.company}.</div>
              </div>

              <div className="rp-section">
                <div className="rp-section-head"><span>Add a note</span></div>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, fontSize: 12 }}>
                  <input type="checkbox" checked={noteIsMessage} onChange={(e) => { setNoteIsMessage(e.target.checked); setMessageConfirmation(''); }} />
                  This is a message I sent or received
                </label>
                {noteIsMessage && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 8 }}>
                    {messagePeople.length === 0 ? (
                      <div className="mono dim" style={{ fontSize: 10.5 }}>No contacts at {app.company} yet. Add one on the Network tab first.</div>
                    ) : (
                      <select value={messagePersonRef} onChange={(e) => setMessagePersonRef(e.target.value)}
                        style={{ padding: 7, background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 5, color: 'var(--text)' }}>
                        <option value="">Select a person</option>
                        {messagePeople.map(person => <option key={person.ref} value={person.ref}>{person.name}{person.title ? ` · ${person.title}` : ''}</option>)}
                      </select>
                    )}
                    <div className="row" style={{ gap: 6 }}>
                      {['Sent', 'Received'].map(direction => <button key={direction} type="button" className={`btn sm ${messageDirection === direction ? 'accent' : 'ghost'}`} onClick={() => setMessageDirection(direction)}>{direction}</button>)}
                      {['Email', 'LinkedIn'].map(channel => <button key={channel} type="button" className={`btn sm ${messageChannel === channel ? 'accent' : 'ghost'}`} onClick={() => setMessageChannel(channel)}>{channel}</button>)}
                    </div>
                    <input className="dr-note-input" style={{ minHeight: 0, height: 34, resize: 'none' }} placeholder="Subject" value={messageSubject} onChange={(e) => setMessageSubject(e.target.value)} />
                  </div>
                )}
                <textarea
                  className="dr-note-input"
                  placeholder="Paste or type interview notes, a recruiter-call recap, next steps…"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') saveNote(); }}
                />
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <span className="mono dim" style={{ fontSize: 10.5 }}>⌘/Ctrl + Enter to save</span>
                  <button className="btn primary sm" disabled={!noteDraft.trim() || savingNote || (noteIsMessage && (!messagePersonRef || !messageSubject.trim() || messagePeople.length === 0))} onClick={saveNote}>
                    {savingNote ? 'Saving…' : 'Save note'}
                  </button>
                </div>
                {messageConfirmation && <div className="mono" style={{ marginTop: 6, fontSize: 10.5, color: 'var(--green)' }}>{messageConfirmation}</div>}
              </div>

              <div className="rp-section">
                <div className="rp-section-head">
                  <span>History</span>
                  <span className="card-meta mono">{notes.length} entr{notes.length === 1 ? 'y' : 'ies'}</span>
                </div>
                {notes.length === 0 ? (
                  <div className="rp-callout">
                    <div className="rp-callout-body">No notes yet. Save one above to start tracking this conversation.</div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {[...notes].reverse().map((n) => (
                      <div key={n.timestamp} className="dr-note">
                        <div className="dr-note-head">
                          <span className="dr-note-ts">{new Date(n.timestamp).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                          <button className="dr-note-del" title="Delete this note" onClick={() => deleteNote(n.timestamp)}>
                            <PIcon d={PI.x} size={12} />
                          </button>
                        </div>
                        <div className="dr-note-body">{n.text}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'contacts' && (() => {
            const ContactPanel = window.ContactPanel;
            const FindContactsPanel = window.FindContactsPanel;
            if (selContact != null && ContactPanel) {
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <ContactPanel id={selContact} embedded onClose={() => setSelContact(null)} onUpdate={loadContacts} />
                </div>
              );
            }
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="rp-section">
                  <div className="rp-section-head">
                    <span>TA contacts at {app.company}</span>
                    <span className="card-meta mono">{contacts.length}</span>
                  </div>
                  {contacts.length === 0 ? (
                    <div className="rp-callout">
                      <div className="rp-callout-body">No TA contacts yet for {app.company}. Find a few below to start outreach.</div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {contacts.map(c => (
                        <button key={c.id} onClick={() => setSelContact(c.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', cursor: 'pointer', color: 'inherit' }}>
                          <span className="mono-av sm" style={{ borderRadius: 7 }}>{((c.first || '')[0] || '') + ((c.last || '')[0] || '')}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.first} {c.last}</div>
                            <div className="dim" style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</div>
                          </div>
                          <span className="dim mono" style={{ fontSize: 10.5 }}>{c.status || 'New'}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rp-section">
                  {findOpen && FindContactsPanel ? (
                    <FindContactsPanel company={app.company} exampleRole={app.role}
                      onAdded={loadContacts} onCancel={() => setFindOpen(false)} />
                  ) : (
                    <button className="btn sm" onClick={() => setFindOpen(true)}>
                      <PIcon d={PI.users} size={13} /> Find contacts at {app.company}
                    </button>
                  )}
                </div>

                {!ContactPanel && (
                  <div className="rp-callout">
                    <div className="rp-callout-body">Contact panel failed to load. Reload the page and try again.</div>
                  </div>
                )}
              </div>
            );
          })()}

          {tab === 'followup' && window.FollowupPanel && (
            <window.FollowupPanel app={app} onUpdate={onFollowupChange} />
          )}
        </div>

        {/* Apply-job banner (running / error / result) */}
        {applyJob && applyJob.status === 'running' && (
          <div className="dr-foot" style={{ borderTop: '1px solid var(--border)' }}>
            <span className="mono dim" style={{ fontSize: 11 }}>
              ⟳ {applyJob.mode === 'claude' ? 'Generating resume + form responses…'
                : applyJob.mode === 'byo'    ? 'Logging application…'
                : applyJob.mode === 'cover'  ? 'Drafting cover letter…'
                :                              'Generating tailored CV…'} {elapsed > 0 && `(${elapsed}s)`}
            </span>
          </div>
        )}
        {applyJob && applyJob.status === 'error' && (
          <div className="dr-foot" style={{ borderTop: '1px solid var(--border)' }}>
            <span className="mono" style={{ fontSize: 11, color: 'var(--red)' }}>✕ {applyJob.error}</span>
            <button className="btn sm ghost" onClick={() => setApplyJob(null)}>Dismiss</button>
          </div>
        )}
        {applyResult && (() => {
          const r = applyResult.result || {};
          const fileName = p => p ? p.replace(/\\/g, '/').split('/').pop() : null;
          const hrefFor = p => {
            if (!p) return null;
            const f = fileName(p);
            return f.endsWith('.md') ? `/output-preview/${f}` : `/output/${f}`;
          };
          const isByo = r.byo === true;
          const isCover = r.coverOnly === true;
          return (
            <div className="dr-foot" style={{ borderTop: '1px solid var(--border)', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ color: 'var(--green)', fontSize: 12, fontFamily: 'var(--mono)' }}>
                {isCover ? `✓ Cover letter ready for ${app.company}`
                  : isByo ? `✓ Logged as applied to ${app.company} (no assets generated)`
                  : `✓ Applied to ${app.company}`}
              </span>
              {(r.docx || r.pdf) && <a className="btn sm" href={hrefFor(r.docx || r.pdf)} target="_blank" rel="noreferrer">{r.docx ? 'Resume DOCX ↗' : 'Resume PDF ↗'}</a>}
              {r.cover && <a className="btn sm" href={hrefFor(r.cover)} target="_blank" rel="noreferrer">Cover Letter ↗</a>}
              {r.apply && <a className="btn sm accent" href={hrefFor(r.apply)} target="_blank" rel="noreferrer">Form Responses ↗</a>}
              {window.jdHref(app) && <a className="btn sm" href={window.jdHref(app)} target="_blank" rel="noreferrer">JD ↗</a>}
              <button className="btn sm ghost" onClick={() => setApplyResult(null)}>✕</button>
            </div>
          );
        })()}

        {/* Quick-copy contact bar — same shared component the Overview drawer uses */}
        <window.QuickCopyBar />

        {/* Sticky action footer */}
        <div className="dr-foot">
          {primary.map(b => (
            <button key={b.id} className={'btn ' + (b.cls || '')} disabled={applyJob && applyJob.status === 'running'} onClick={() => handleFooterClick(b)}>
              {b.spark && <PIcon d={PI.zap} size={12} />}{b.label}{b.check && <PIcon d={PI.check} size={12} style={{ marginLeft: 4 }} />}
            </button>
          ))}
          {primary.length > 0 && closers.length > 0 && <span className="dr-foot-div" />}
          {closers.map(b => (
            <button key={b.id} className={'btn ghost' + (b.danger ? ' danger' : '')} onClick={() => onAction && onAction(app, b.id, eventDate)}>
              {b.label}
            </button>
          ))}
          {window.jdHref(app) && <a className="btn ghost jd" href={window.jdHref(app)} target="_blank" rel="noreferrer">Open JD <PIcon d={PI.arrowR} size={12} /></a>}
        </div>
      </div>
    </div>
  );
}
// Shared so the Follow-Ups section can open the full Pipeline drawer instead of
// its own thinner one.
window.PipelineDrawer = PipelineDrawer;

// ─── Root: PipelineTab (replaces the existing) ─────────────────────────────
// ─── Discovery Inbox sub-tab ───────────────────────────────────────────────
// The raw discovery queue from data/pipeline.md (GET /api/pipeline/inbox): what
// a scan FOUND but has not evaluated yet (pending), what was gated dead/unreadable
// and why (gated), and a done count. Exists because every other Pipeline view
// reads only evaluated rows, so a found-but-pending or gated role appeared
// nowhere and looked "lost" — the #1 driver of the "we keep losing JDs" report.
// A small outlined badge with a glowing dot, matching StatusBadge/.status-badge
// used across the app. Discovery states are not pipeline statuses, so this takes
// an explicit color rather than going through STATUS_MAP.
function DiscoBadge({ label, color, title }) {
  return (
    <span className="status-badge" title={title} style={{ color, borderColor: color, fontSize: 9.5, padding: '2px 8px', whiteSpace: 'nowrap', flex: 'none' }}>
      <span className="sb-dot" style={{ background: color }} />{label}
    </span>
  );
}

function PendingDiscovery({ inbox, onReload }) {
  const [sortKey, setSortKey] = useStateP('company');
  const [sortDir, setSortDir] = useStateP('asc');
  const setSort = (key) => {
    if (sortKey === key) setSortDir(dir => dir === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };
  const counts = inbox?.counts || { pending: 0, gated: 0, done: 0 };
  const rows = useMemoP(() => {
    const combined = [
      ...(inbox?.pending || []).map(row => ({ ...row, discoveryStatus: 'Pending' })),
      ...(inbox?.gated || []).map(row => ({ ...row, discoveryStatus: 'Gated' })),
    ];
    return combined.sort((a, b) => {
      const av = String(a[sortKey] || '').toLocaleLowerCase();
      const bv = String(b[sortKey] || '').toLocaleLowerCase();
      const primary = av.localeCompare(bv);
      if (primary) return sortDir === 'asc' ? primary : -primary;
      return String(a.title || '').localeCompare(String(b.title || ''));
    });
  }, [inbox, sortKey, sortDir]);
  if (!inbox) return <div className="card padded-lg dim" style={{ fontSize: 12 }}>Loading discovery queue…</div>;
  const cols = [
    { k: 'dateAdded', label: 'Added', w: 100 },
    { k: 'company', label: 'Company', w: '15%' },
    { k: 'title', label: 'Title', w: '27%' },
    { k: 'url', label: 'URL', w: 100 },
    { k: 'discoveryStatus', label: 'Status' },
  ];
  const oneLine = { fontSize: 10.5, marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="card padded-lg col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="stat-chip" tabIndex="0" title="Scanned roles waiting for a readable snapshot and evaluation."><b>{counts.pending}</b> pending eval</span>
          <span className="stat-chip" tabIndex="0" title="Roles stopped because the posting was dead, unavailable, or unreadable."><b>{counts.gated}</b> gated</span>
          <span className="stat-chip dim" tabIndex="0" title="Roles already resolved out of the discovery queue.">{counts.done} done</span>
          <button type="button" className="btn sm" style={{ marginLeft: 'auto' }} onClick={onReload}>↻ Refresh</button>
        </div>
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.5 }}>
          A scanned role lands as <b>pending</b>, gets a JD snapshot, then is evaluated into your pipeline. <b>Gated</b> rows were dead or unreadable (reason shown). Nothing is lost — pending roles just aren't evaluated yet.
        </div>
      </div>

      <div className="card padded-lg">
        <div className="tbl-wrap" style={{ border: 'none', borderRadius: 0, background: 'transparent' }}>
          <table className="tbl pl-tbl">
            <thead><tr>{cols.map(col => (
              <th key={col.k} style={{ width: col.w, textAlign: 'left' }} className={sortKey === col.k ? 'sorted' : ''} role="button" tabIndex={0}
                aria-sort={sortKey === col.k ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                onClick={() => setSort(col.k)} onKeyDown={window.kbdActivate(() => setSort(col.k))}>
                {col.label}<span className="sort-ind">{sortKey === col.k ? (sortDir === 'asc' ? '↑' : '↓') : '·'}</span>
              </th>
            ))}</tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={cols.length}><div className="no-data" style={{ padding: 30, textAlign: 'center' }}>Nothing waiting. Run a scan to find new roles.</div></td></tr>}
              {rows.map((row, index) => (
                <tr key={`${row.discoveryStatus}:${row.url || index}`}>
                  <td className="t-date">{row.dateAdded}</td>
                  <td className="t-co-cell"><span className="co-name">{row.company || 'Unknown'}</span></td>
                  <td className="t-role" title={row.title || undefined}>{row.title || 'Untitled role'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{row.url && <a className="link" href={window.safeHref(row.url)} target="_blank" rel="noreferrer">Open JD ↗</a>}</td>
                  <td>
                    <DiscoBadge label={row.discoveryStatus} color={row.discoveryStatus === 'Gated' ? 'var(--red)' : 'var(--accent)'} title={row.reason || row.discoveryStatus} />
                    {row.discoveryStatus === 'Gated' && <div className="dim" style={oneLine} title={row.reason || undefined}>{row.reason || 'gated'}</div>}
                    {row.discoveryStatus === 'Pending' && row.readable && <div className="dim" style={oneLine}>readable</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function CyberWatch() {
  const [configState, setConfigState] = useStateP(null);
  const [dates, setDates] = useStateP([]);
  const [selectedDate, setSelectedDate] = useStateP('');
  const [night, setNight] = useStateP(null);

  useEffectP(() => {
    let cancelled = false;
    window.tjkGetJson('/api/sourcer-watch/dates')
      .then(data => {
        if (cancelled) return;
        setConfigState(data.configured === false ? false : true);
        const available = data.dates || [];
        setDates(available);
        setSelectedDate(available[0] || '');
      })
      .catch(() => { if (!cancelled) setConfigState(false); });
    return () => { cancelled = true; };
  }, []);

  useEffectP(() => {
    if (configState !== true) return;
    let cancelled = false;
    const query = selectedDate ? `?date=${encodeURIComponent(selectedDate)}` : '';
    window.tjkGetJson(`/api/sourcer-watch${query}`)
      .then(data => { if (!cancelled) setNight(data); })
      .catch(() => { if (!cancelled) setNight(null); });
    return () => { cancelled = true; };
  }, [configState, selectedDate]);

  if (configState == null) return <div className="card padded-lg dim" style={{ fontSize: 12 }}>Loading cyber watch...</div>;
  if (configState === false) {
    return <div className="card padded-lg dim" style={{ fontSize: 12 }}>Cyber watch is not set up. Set TJK_SOURCER_STATE_DIR to enable it.</div>;
  }

  const totals = night?.totals || { found: 0, evaluated: 0, strong: 0, dropped: 0 };
  const roles = night?.roles || [];
  const outcomes = Object.entries(night?.byOutcome || {});
  const health = Object.entries(night?.health || {});
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="card padded-lg col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <label htmlFor="cyber-watch-date" className="dim" style={{ fontSize: 12 }}>Night</label>
          <select id="cyber-watch-date" className="select" value={selectedDate} disabled={!dates.length} onChange={event => setSelectedDate(event.target.value)}>
            {!dates.length && <option value="">No dates available</option>}
            {dates.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div style={{ fontSize: 12 }}>
          Found {totals.found}, evaluated {totals.evaluated}, {totals.strong} at 3.5 or higher, dropped {totals.dropped}
        </div>
        {outcomes.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {outcomes.map(([label, count]) => <span key={label} className="stat-chip"><b>{count}</b> {label}</span>)}
        </div>}
        {health.length > 0 && <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.5 }}>
          Health: {health.map(([site, counters]) => `${site}: ${Object.entries(counters).map(([key, value]) => `${key} ${value}`).join(', ')}`).join('; ')}
        </div>}
      </div>

      <div className="card padded-lg">
        <div className="tbl-wrap" style={{ border: 'none', borderRadius: 0, background: 'transparent' }}>
          <table className="tbl pl-tbl">
            <thead><tr>
              <th style={{ textAlign: 'left' }}>Company</th>
              <th style={{ textAlign: 'left' }}>Role</th>
              <th style={{ textAlign: 'left' }}>Location</th>
              <th style={{ textAlign: 'left' }}>Outcome</th>
              <th style={{ textAlign: 'left' }}>Report number</th>
            </tr></thead>
            <tbody>
              {roles.length === 0 && <tr><td colSpan={5}><div className="no-data" style={{ padding: 30, textAlign: 'center' }}>Nothing found by the watch on this date.</div></td></tr>}
              {roles.map((role, index) => (
                <tr key={`${role.site}:${role.url || index}`}>
                  <td className="t-co-cell"><span className="co-name">{role.company || 'Unknown'}</span></td>
                  <td className="t-role">
                    {role.url ? <a className="link" href={window.safeHref(role.url)} target="_blank" rel="noopener noreferrer">{role.title || 'Untitled role'}</a> : (role.title || 'Untitled role')}
                  </td>
                  <td>{role.location || ''}</td>
                  <td>
                    <DiscoBadge label={role.outcome} color={role.outcome === 'evaluated' ? 'var(--green)' : role.outcome === 'dropped' ? 'var(--red)' : 'var(--accent)'} title={role.reason || role.outcome} />
                    <div className="dim" style={{ fontSize: 10.5, marginTop: 3 }}>{role.outcome === 'evaluated' ? (role.score == null ? 'Score unavailable' : `${role.score.toFixed(1)}/5`) : role.reason}</div>
                  </td>
                  <td>{role.outcome === 'evaluated' && role.reportNum != null ? role.reportNum : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function BoardHealth({ summary }) {
  if (!summary) return <div className="card padded-lg dim" style={{ fontSize: 12 }}>Loading board health...</div>;
  if (summary.available === false) return <div className="card padded-lg dim" style={{ fontSize: 12 }}>Board health is not available until a scan records coverage.</div>;

  const counts = summary.counts || {};
  const problems = summary.problems || [];
  const problemLabel = {
    not_found: 'Not found, the board may have moved',
    error: 'Error on last scan',
    paused: 'Paused after a rate block',
    quiet: 'No jobs for a long time',
    no_feed: 'No readable feed',
  };
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="card padded-lg" style={{ fontSize: 12, lineHeight: 1.5 }}>
        {summary.healthy} of {summary.total} tracked boards read fine. {counts.not_found || 0} not found, {counts.error || 0} erroring, {counts.paused || 0} paused, {counts.quiet || 0} quiet, {counts.no_feed || 0} with no readable feed.
      </div>
      <div className="card padded-lg">
        <div className="tbl-wrap" style={{ border: 'none', borderRadius: 0, background: 'transparent' }}>
          <table className="tbl pl-tbl">
            <thead><tr>
              <th style={{ textAlign: 'left' }}>Company</th>
              <th style={{ textAlign: 'left' }}>System</th>
              <th style={{ textAlign: 'left' }}>Problem</th>
              <th style={{ textAlign: 'left' }}>Last jobs seen</th>
            </tr></thead>
            <tbody>
              {problems.length === 0 && <tr><td colSpan={4}><div className="no-data" style={{ padding: 30, textAlign: 'center' }}>Every tracked board read fine on the last scan.</div></td></tr>}
              {problems.map(problem => (
                <tr key={problem.key}>
                  <td className="t-co-cell"><span className="co-name">{problem.name}</span></td>
                  <td>{problem.ats || ''}</td>
                  <td>{problemLabel[problem.problem] || problem.detail}</td>
                  <td className="t-date">{problem.lastFound || 'Never'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function DiscoveryInbox({ inbox, onReload }) {
  const [discoveryView, setDiscoveryView] = useStateP('pending');
  const [boardHealth, setBoardHealth] = useStateP(null);
  useEffectP(() => {
    let cancelled = false;
    window.tjkGetJson('/api/scan-coverage/summary')
      .then(data => { if (!cancelled) setBoardHealth(data); })
      .catch(() => { if (!cancelled) setBoardHealth({ available: false }); });
    return () => { cancelled = true; };
  }, [inbox]);
  const problemCount = boardHealth?.problems?.length || 0;
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="subtabs">
        <button type="button" className={'subtab' + (discoveryView === 'pending' ? ' active' : '')} onClick={() => setDiscoveryView('pending')}>Pending live</button>
        <button type="button" className={'subtab' + (discoveryView === 'cyber' ? ' active' : '')} onClick={() => setDiscoveryView('cyber')}>Cyber watch</button>
        <button type="button" className={'subtab' + (discoveryView === 'boards' ? ' active' : '')} onClick={() => setDiscoveryView('boards')}>
          Board health{problemCount > 0 && <span className="pill" style={{ marginLeft: 6, padding: '1px 5px', fontSize: 9 }}>{problemCount}</span>}
        </button>
      </div>
      {discoveryView === 'pending' ? <PendingDiscovery inbox={inbox} onReload={onReload} />
        : discoveryView === 'cyber' ? <CyberWatch />
          : <BoardHealth summary={boardHealth} />}
    </div>
  );
}

window.PipelineTab = function PipelineTab({ apps, view, setView, filters, setFilters, onOpen, onQuickAction, onDataChanged, search, compTweaks }) {
  // Use the external view prop when it matches a known subtab, otherwise default to 'overview'.
  const VALID_SUBVIEWS = ['overview', 'table', 'discovery', 'analytics'];
  const initialSub = VALID_SUBVIEWS.includes(view) ? view : 'overview';
  const [subView, setSubViewRaw] = useStateP(initialSub);
  const setSubView = (s) => { setSubViewRaw(s); if (setView) setView(s); };
  useEffectP(() => { if (VALID_SUBVIEWS.includes(view) && view !== subView) setSubViewRaw(view); }, [view]);
  const [drawerApp, setDrawerApp] = useStateP(null);

  const activeApps = useMemoP(() => apps.filter(a => ACTIVE_STATUSES.includes(a.status)), [apps]);
  const filtered = useMemoP(() => applyFilters(apps, filters, search), [apps, filters, search]);

  // Discovery Inbox: the raw pipeline.md queue (pending / gated / done), so a
  // found-but-unevaluated or gated role is never invisible. Refresh on mount,
  // focus, and after any scan/evaluation that changes `apps`.
  const [inbox, setInbox] = useStateP(null);
  const loadInbox = useCallbackP(() => {
    window.tjkGetJson('/api/pipeline/inbox').then(setInbox).catch(() => {});
  }, []);
  useEffectP(() => { loadInbox(); }, [apps, loadInbox]);
  useEffectP(() => {
    let last = 0;
    const onFocus = () => { const now = Date.now(); if (now - last < 5000) return; last = now; loadInbox(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadInbox]);
  // Canonical "stale by the Follow-Ups engine" data — shared across every
  // sub-view (Table / Board / Pipeline Overview / Drawer / Analytics) so they
  // all agree. Replaces the naive `daysAgo(applyDate) > 14` check that was
  // flagging rows the user had already cross-logged TA touches against.
  const [staleSet, setStaleSet] = useStateP(new Set());
  const [staleMeta, setStaleMeta] = useStateP(new Map());
  useEffectP(() => {
    let cancelled = false;
    window.tjkGetJson('/api/followups/stale')
      .then(d => {
        if (cancelled) return;
        const ids = new Set();
        const meta = new Map();
        for (const it of (d.items || [])) {
          if (it.source !== 'app') continue;
          ids.add(it.id);
          meta.set(it.id, { days: it.daysSinceLastTouch, verdict: it.coachVerdict });
        }
        setStaleSet(ids);
        setStaleMeta(meta);
      })
      .catch(() => { if (!cancelled) { setStaleSet(new Set()); setStaleMeta(new Map()); } });
    return () => { cancelled = true; };
  }, [apps.length]);
  const isStale = (a) => staleSet.has(a.id);
  const staleDays = (a) => staleMeta.get(a.id)?.days ?? null;

  const selId = drawerApp && drawerApp.id;
  // Pipeline rows open PipelineDrawer (this file), not a shared drawer.
  const handleOpen = (a) => setDrawerApp(a);

  const onExport = () => {
    exportCSV(filtered);
  };

  // Drawer action handlers — primary actions advance status via API PATCH
  const advance = async (a, newStatus, eventDate) => {
    try {
      // The four old close actions all store Passed, with the reason the person chose (Passed Status
      // Migration Plan). window.passedReasonForAction is shared with app.jsx's handleAction, so the two
      // status-change paths cannot drift the way they did before this existed.
      const passedReason = window.passedReasonForAction(newStatus);
      const canonicalStatus = passedReason ? 'Passed' : newStatus;
      const body = { status: canonicalStatus };
      if (passedReason) body.passedReason = passedReason;
      if (eventDate) body.eventDate = eventDate;
      // E-1: moving into an interview stage asks for the schedule first. Backing out of the prompt cancels
      // the whole change, same as declining the Rejected/No Response guard below.
      if (window.isInterviewStage(newStatus) && a.status !== newStatus && window.tjkScheduleInterview) {
        const schedule = await window.tjkScheduleInterview(a, newStatus);
        if (!schedule) return;
        body.schedule = schedule;
      }
      // E-5: Rejected and No Response are checked first and may ask the person a question.
      if ((newStatus === 'Rejected' || newStatus === 'No Response') && a.status !== newStatus) {
        const g = await window.tjkGuardStatus(a, newStatus);
        if (!g.ok) return;
        body.guard = g.guard;
      }
      // Auto-attribute the exit stage: closing from an interview round (or
      // Phone Screen/Offer) stamps [reached: <stage>] so the funnel + rejections-
      // by-stage analytics credit the right rung. Mirrors app.jsx handleAction.
      if (newStatus === 'Rejected' || newStatus === 'No Response') {
        const fi = window.FUNNEL_ORDER.indexOf(a.status);
        if (fi >= window.FUNNEL_ORDER.indexOf('Phone Screen')) {
          const tag = `[reached: ${a.status}]`;
          const stripped = (a.notes || '').trim().replace(/^\[reached:\s*[^\]]+\]\s*/i, '').trim();
          body.notes = stripped ? `${tag} ${stripped}` : tag;
          a.notes = body.notes;
        }
      }
      const res = await window.tjkMutate(`/api/applications/${a.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      // The server now 400s an invalid eventDate. Without this check a rejected
      // date would fail silently while the UI showed the new status anyway.
      if (res && !res.ok) {
        const msg = await res.json().then(j => j.error).catch(() => `HTTP ${res.status}`);
        if (window.tjkToast) window.tjkToast(`Save failed for ${a.company}: ${msg}`, 'error');
        return;
      }
      // Update local app object for instant visual feedback
      a.status = canonicalStatus;
      a.passedReason = passedReason || null;
      setDrawerApp({ ...a });
      // Lift the change to the parent so every list view (All / Table / Overview)
      // re-reads the server, not just the drawer. Without this the in-place
      // mutation gets stranded the moment refreshApps() (e.g. on window focus)
      // swaps in fresh app objects, leaving the list showing a stale status
      // (e.g. a Rejected row still rendering as Evaluated after a multi-step move).
      if (onDataChanged) onDataChanged();
    } catch (err) { /* swallow — toast comes from parent */ }
  };

  const onAction = (a, actionId, eventDate) => {
    // Re-queue is not a status change (it deletes the row and re-queues the URL),
    // so it takes its own path rather than the status MAP below.
    if (actionId === 'requeue') {
      window.tjkMutate(`/api/applications/${a.id}/requeue`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company: a.company }),
      }).then(async res => {
        if (res && !res.ok) {
          const msg = await res.json().then(j => j.error).catch(() => `HTTP ${res.status}`);
          if (window.tjkToast) window.tjkToast(`Re-queue failed for ${a.company}: ${msg}`, 'error');
          return;
        }
        if (window.tjkToast) window.tjkToast(`${a.company} re-queued. Run Evaluate to re-score it.`, 'success');
        setDrawerApp(null);
        if (onDataChanged) onDataChanged();
      }).catch(() => { if (window.tjkToast) window.tjkToast('Re-queue failed.', 'error'); });
      return;
    }
    const MAP = {
      apply_manual: 'Applied', apply_claude: 'Applied', already_applied: 'Applied',
      offer: 'Offer', accept: 'Offer',
      reopen: 'Evaluated',
      // funnel statuses (the advance CTA sets id = next canonical status) + closers map to themselves
      Applied: 'Applied', Offer: 'Offer',
      'Phone Screen': 'Phone Screen', '1st Interview': '1st Interview', '2nd Interview': '2nd Interview', '3rd Interview': '3rd Interview',
      SKIP: 'SKIP', 'Not a Fit': 'Not a Fit', Closed: 'Closed', Rejected: 'Rejected', Discarded: 'Discarded', Passed: 'Passed', 'No Response': 'No Response',
    };
    const next = MAP[actionId];
    if (!next) return;
    advance(a, next, eventDate).then(() => {
      // Closed states leave the pipeline
      if (!ACTIVE_STATUSES.includes(next)) setDrawerApp(null);
    });
  };

  const onStatusChange = (a, newStatus, eventDate) => advance(a, newStatus, eventDate);

  return (
    <div className="col" style={{ gap: 0 }}>
      <div className="subtabs">
        {PL_SUBTABS.map(s => (
          <button type="button" key={s.id} className={'subtab' + (subView === s.id ? ' active' : '')} onClick={() => setSubView(s.id)}>
            <span className="ico" style={{ display: 'inline-flex', marginRight: 6, verticalAlign: 'middle' }}>
              <PIcon d={s.icon} size={14} />
            </span>
            {s.label}
          </button>
        ))}
      </div>

      {subView === 'overview' && (
        <OverviewView apps={apps} onOpen={handleOpen} onAction={onQuickAction} search={search} />
      )}
      {subView === 'table' && (
        <TableView apps={apps} filtered={filtered} filters={filters} setFilters={setFilters} search={search} setSearch={() => {}} onOpen={handleOpen} selId={selId} onExport={onExport} isStale={isStale} staleDays={staleDays} />
      )}
      {subView === 'discovery' && (
        <DiscoveryInbox inbox={inbox} onReload={loadInbox} />
      )}
      {subView === 'analytics' && (
        <AnalyticsView apps={activeApps} allApps={apps} compTweaks={compTweaks} onOpen={handleOpen} isStale={isStale} />
      )}

      {drawerApp && (
        <PipelineDrawer
          app={drawerApp}
          onClose={() => setDrawerApp(null)}
          onAction={onAction}
          onStatusChange={onStatusChange}
          isStale={isStale}
        />
      )}
    </div>
  );
};

// Backwards-compat: expose the new TableView under the legacy
// window.PipelineTable name with the old call signature
// ({ rows, sortKey, sortDir, setSort, onOpen }) so tracker.jsx (which
// renders the full All-Entries view including closed statuses) keeps
// working without modification. The legacy signature is sort-controlled
// by the parent; our internal TableView is filter/sort-controlled by
// itself, so we render a parallel minimal table here matching the old
// columns + behavior.
window.PipelineTable = function PipelineTableCompat({ rows, sortKey, sortDir, setSort, onOpen, isStale = () => false, staleDays = () => null, flat = false }) {
  const cols = [
    { k: 'id',         label: '#',         w: 50 },
    { k: 'date',       label: 'Date',      w: 80 },
    { k: 'company',    label: 'Company',   w: 210 },
    { k: 'role',       label: 'Role',      w: 186 },
    { k: 'archetype',  label: 'Archetype', w: 90 },
    { k: 'compStated', label: 'Comp',      w: 110 },
    { k: 'sector',     label: 'Sector',    w: 110 },
    { k: 'status',     label: 'Status',    w: 180 },
    { k: 'score',      label: 'Score',     w: 80 },
    { k: 'source',     label: 'Source',    w: 92 },
  ];
  // Windowing: render only the first `limit` rows and grow as the user scrolls.
  // The full tracker (~600+ rows incl. closed) otherwise mounts ~12k DOM nodes,
  // and every sort/filter reconciled all of them. Reset the window on a sort or
  // row-count change (robust to `rows` array-reference churn from any caller).
  const STEP = 150;
  const [limit, setLimit] = useStateP(STEP);
  useEffectP(() => { setLimit(STEP); }, [sortKey, sortDir, rows.length]);
  const shown = rows.length > limit ? rows.slice(0, limit) : rows;
  const sentinelRef = useRefP(null);
  useEffectP(() => {
    if (rows.length <= limit) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => { if (entries.some(e => e.isIntersecting)) setLimit(l => l + STEP); },
      { root: el.closest('.tbl-wrap'), rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [rows.length, limit]);
  return (
    <div className="tbl-wrap" style={{
      maxHeight: 'calc(100vh - ' + (flat ? '360px' : '280px') + ')',
      ...(flat ? { border: 'none', borderRadius: 0, background: 'transparent', marginTop: 8 } : {}),
    }}>
      <table className="tbl">
        <thead>
          <tr>
            {cols.map(c => (
              <th key={c.k} style={{ width: c.w }} className={sortKey === c.k ? 'sorted' : ''} role="button" tabIndex={0} aria-sort={sortKey === c.k ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} onClick={() => setSort(c.k)} onKeyDown={window.kbdActivate(() => setSort(c.k))}>
                {c.label}
                <span className="sort-ind">{sortKey === c.k ? (sortDir === 'asc' ? '↑' : '↓') : '·'}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr><td colSpan={cols.length}><div className="no-data">No matches. Try clearing filters.</div></td></tr>
          )}
          {shown.map(a => {
            const stale = isStale(a);
            return (
            <tr key={a.id} className={stale ? 'stale' : ''}
              onClick={() => onOpen(a)} tabIndex={0} onKeyDown={window.kbdActivate(() => onOpen(a))}>
              <td className="id">{String(a.id).padStart(3, '0')}</td>
              <td className="date">{a.date?.slice(5)}</td>
              <td className="company t-co-cell">
                <div className="co-cell">
                  <span className="co-name">{a.company}</span>
                  <RepeatMark app={a} />
                  {/* overdue pill removed: pipeline staleness is manually pruned */}
                </div>
              </td>
              <td className="role" title={a.role}
                style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 250 }}>
                {a.role}
              </td>
              <td className="mono dim" style={{ fontSize: 11 }} title={a.compStated || 'Not Stated'}>
                {formatCompMidpoint(a)}
              </td>
              <td className="dim" style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 0 }}
                title={a.sectorRaw || a.sector || ''}>
                {a.sector || '-'}
              </td>
              <td><StatusBadge status={a.status} reason={a.passedReason} /></td>
              <td><ScoreChip score={a.score} /></td>
              <td><SourcePill source={a.source} /></td>
            </tr>
            );
          })}
          {rows.length > limit && (
            <tr ref={sentinelRef} className="tbl-more">
              <td colSpan={cols.length} style={{ textAlign: 'center', padding: '10px 0' }}>
                <button type="button" className="btn ghost sm" onClick={() => setLimit(l => l + STEP)}>
                  Show more — {rows.length - limit} of {rows.length} hidden
                </button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

})(); // end pipeline IIFE
