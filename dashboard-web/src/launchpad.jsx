// Launchpad — guided onboarding / setup module.
//
// A re-enterable wizard (and, once complete, an editable hub) that walks a new
// user from empty to ready-to-search. The dashboard NEVER calls an LLM: every
// generative step composes a prompt the user pastes into their OWN Claude Code
// (the same copy-and-poll pattern as WorkflowPanel). Deterministic scalar
// fields are saved via /api/setup/save; everything else is a handoff.
const { useState, useEffect, useCallback, useRef } = React;

// Resume rhythm (cadence) card for the Launchpad "Your resume" step. Reads
// GET /api/resume/cadence and shows a 0-100 variety score, a verdict, and coaching
// flags for the resume's experience bullets. FLAG + COACH only: it never edits the
// resume. Varying the rhythm is the user's call, which is why there is no rewrite
// button here (unlike the auto-revise on emails / LinkedIn / social).
// Plain-language (style) card for the Launchpad "Your resume" step. Reads
// GET /api/resume/style and shows a 0-100 plainness score plus flagged AI vocab,
// filler, and cliche openers. FLAG + COACH only; never edits the resume.
window.ResumeStyleCard = function ResumeStyleCard() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/resume/style', { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('unavailable'))))
      .then(d => setData(d))
      .catch(e => { if (e.name !== 'AbortError') setErr(true); });
    return () => ctrl.abort();
  }, []);
  if (err) return null;
  if (!data) return <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-mute)' }}>Checking plain language...</div>;
  const wrap = { marginTop: 10, border: '1px solid var(--border)', borderRadius: 'var(--r-card)', padding: 14, background: 'var(--bg-2)' };
  const title = <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>Plain language</div>;
  if (data.insufficient) {
    return (
      <div style={wrap}>
        {title}
        <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 6, lineHeight: 1.55 }}>Not enough resume text to judge word choice yet.</div>
      </div>
    );
  }
  const tone = data.score >= 75 ? '#3fb950' : data.score >= 50 ? '#d29922' : '#f85149';
  return (
    <div style={wrap}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        {title}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontSize: 22, fontWeight: 700, fontFamily: 'var(--mono, monospace)', color: tone }}>{data.score}</span>
          <span style={{ fontSize: 11, color: 'var(--text-mute)' }}>/100</span>
          <span className="pill" style={{ borderColor: tone, color: tone }}>{data.verdict}</span>
        </div>
      </div>
      <div style={{ height: 6, borderRadius: 4, background: 'var(--border)', marginTop: 8, overflow: 'hidden' }}>
        <div style={{ width: data.score + '%', height: '100%', background: tone }} />
      </div>
      {data.flags && data.flags.length > 0 ? (
        <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.6 }}>
          {data.flags.slice(0, 8).map((f, i) => <li key={i}>{f.message}</li>)}
        </ul>
      ) : (
        <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 10 }}>Reads plainly. Nothing flagged.</div>
      )}
      <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 10 }}>Suggestions only. It never changes your resume.</div>
    </div>
  );
};

window.ResumeCadenceCard = function ResumeCadenceCard() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/resume/cadence', { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('unavailable'))))
      .then(d => setData(d))
      .catch(e => { if (e.name !== 'AbortError') setErr(true); });
    return () => ctrl.abort();
  }, []);

  if (err) return null; // no resume yet, or unreadable: stay quiet on the onboarding step
  if (!data) return <div style={{ marginTop: 14, fontSize: 12, color: 'var(--text-mute)' }}>Checking resume rhythm...</div>;

  const wrap = { marginTop: 14, border: '1px solid var(--border)', borderRadius: 'var(--r-card)', padding: 14, background: 'var(--bg-2)' };
  const title = <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>Resume rhythm</div>;

  if (data.insufficient) {
    return (
      <div style={wrap}>
        {title}
        <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 6, lineHeight: 1.55 }}>
          Not enough experience bullets to judge the rhythm yet (found {data.bulletCount}). Add a few more and check back.
        </div>
      </div>
    );
  }

  const tone = data.score >= 70 ? '#3fb950' : data.score >= 45 ? '#d29922' : '#f85149';
  const m = data.metrics || {};
  return (
    <div style={wrap}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        {title}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontSize: 22, fontWeight: 700, fontFamily: 'var(--mono, monospace)', color: tone }}>{data.score}</span>
          <span style={{ fontSize: 11, color: 'var(--text-mute)' }}>/100</span>
          <span className="pill" style={{ borderColor: tone, color: tone }}>{data.verdict}</span>
        </div>
      </div>
      <div style={{ height: 6, borderRadius: 4, background: 'var(--border)', marginTop: 8, overflow: 'hidden' }}>
        <div style={{ width: data.score + '%', height: '100%', background: tone }} />
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 6 }}>
        {data.bulletCount} experience bullets / avg {m.meanWords} words / {Math.round((m.bandFraction || 0) * 100)}% about the same length
      </div>
      {data.flags && data.flags.length > 0 ? (
        <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.6 }}>
          {data.flags.map((f, i) => <li key={i}>{f.message}</li>)}
        </ul>
      ) : (
        <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 10 }}>Nice variety. No rhythm problems flagged.</div>
      )}
      <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 10 }}>
        This only flags the rhythm so you can vary it. It never changes your resume.
      </div>
    </div>
  );
};

// ---- section catalog -------------------------------------------------------
// kind: 'action' (run something), 'form' (scalar fields saved direct),
//       'gen' (hand off to Claude Code). req drives the readiness meter.
// ── Section copy: four fields, not one blurb ─────────────────────────────────
// Every section used to carry a single `why` string. In a first-install session a
// tester asked, out loud and unprompted, four separate questions at almost every
// step: "What does this do?", "Why do I have to do this?", "How does this help
// me?", and "So what?" The old blurbs answered at most the first, and not one of
// the eleven answered the question they asked most insistently — whether the step
// changed their score.
//
// So the shape is now structural rather than a matter of writing discipline:
//
//   does         what it does. One sentence, plain verb, no product nouns.
//   sowhat       what the user actually gets. A concrete outcome, not machinery.
//   affectsScore 'yes' | 'no' | 'filter'. Rendered as a badge, never as prose.
//   ifYouSkip    what really happens if they skip it, including "nothing".
//
// A blurb drifts back into machinery-speak one edit at a time; four labelled
// fields make an omission visible. `affectsScore` earns its place twice over: it
// answers the recurring question at a glance without reading, and it forces an
// honest answer about which steps are theatre. Three of these are 'no'.
//
// Reading level is enforced, not aspired to — see tests/onboarding-copy.test.mjs.
// Rules for edits here: second person, active voice, no jargon (no Node,
// Playwright, dependencies, geo filter, scanner exclusions, "lever on evaluation
// quality"), at most one analogy, and describe outcomes rather than internals.
const LP_SECTIONS = [
  { id: 'preflight',  kind: 'action', req: 'gate',        icon: 'preflight', label: 'Preflight check',
    title: 'Make sure the engine runs',
    does: 'Checks that the app has everything it needs to run.',
    sowhat: 'Ten seconds now, instead of finishing all of setup and then finding out something was broken the whole time.',
    affectsScore: 'no',
    ifYouSkip: 'You cannot. Everything else stays locked until this passes.' },
  { id: 'cv',         kind: 'gen', req: 'Required',        icon: 'cv', label: 'Your resume',
    title: 'Start here: your resume sets up the rest',
    does: 'Reads your resume and fills in most of the rest of this setup for you.',
    sowhat: 'This is the only step you really need. When it finishes you can start scoring real jobs today. Everything below just sharpens the results.',
    affectsScore: 'yes',
    ifYouSkip: 'You cannot. Nothing works without it.',
    extra: 'Paste your resume, share a LinkedIn URL, or upload a .docx or .pdf. A .docx also becomes the master your tailored resumes are built from.',
    handoff: 'cv' },
  { id: 'identity',   kind: 'form', req: 'Recommended',    icon: 'identity', label: 'Identity & Links',
    title: 'Who you are',
    does: 'Your name, email, phone, and profile links.',
    sowhat: 'These get printed on every resume the app makes for you. They also sit behind a copy button, so you are not hunting for your LinkedIn address while you fill out a form.',
    affectsScore: 'no',
    ifYouSkip: 'Your resumes come out with blanks where your contact details go.' },
  { id: 'roles',      kind: 'gen', req: 'Recommended',     icon: 'roles', label: 'Roles & Seniority',
    title: 'What you are targeting',
    does: 'The job titles you want, and how senior.',
    sowhat: 'This is the size of the net. A narrow net brings back a handful of very close jobs. A wide net brings back more to sort through. Most people start far too narrow and then wonder why they see almost nothing.',
    affectsScore: 'yes',
    ifYouSkip: 'The scanner does not know what to look for, and you get close to zero results.',
    handoff: 'roles' },
  { id: 'edge',       kind: 'gen', req: 'Recommended',     icon: 'edge', label: 'Your edge',
    title: 'What makes you the obvious hire',
    does: 'The two or three things that make you a stronger pick than the other people applying. Taken from your resume.',
    sowhat: 'This is the difference between a score that says you match the words in the posting, and one that says you would probably win it. It is also what your tailored resume leads with.',
    affectsScore: 'yes',
    ifYouSkip: 'Your scores get bland, and your resumes read like everyone else’s.',
    handoff: 'edge' },
  { id: 'comp',       kind: 'form', req: 'Recommended',    icon: 'comp', label: 'Compensation',
    title: 'Your numbers',
    does: 'What you want to earn, and the number you would turn down.',
    sowhat: 'Jobs that could never pay you enough get flagged before you spend an hour on the application.',
    affectsScore: 'yes',
    ifYouSkip: 'You will see roles you would never actually accept.' },
  { id: 'location',   kind: 'form', req: 'Recommended',    icon: 'location', label: 'Location & Policy',
    title: 'Where you will and will not work',
    does: 'Where you will work, and how far you will travel.',
    sowhat: 'Drops jobs you could never take. Skip it and a chunk of your results sit in cities you are not moving to.',
    affectsScore: 'filter',
    ifYouSkip: 'You sort through a lot of jobs by hand that the app could have removed for you.',
    handoff: 'location', handoffLabel: 'Geocode + build scanner geo filter' },
  { id: 'evaluation', kind: 'gen', req: 'Later',           icon: 'evaluation', label: 'Evaluation tuning',
    title: 'Priorities & deal-breakers',
    does: 'Tells the scorer what matters most to you, and what you would never accept.',
    sowhat: 'Two jobs can look the same on paper. This is what makes the one with the manager title score higher, because you said that is what you are after.',
    affectsScore: 'yes',
    ifYouSkip: 'Skip it for now, on purpose. Come back after you have seen five or ten scores. It is much easier to correct a scorer you have watched than to guess up front.',
    handoff: 'evaluation' },
  { id: 'companies',  kind: 'gen', req: 'Recommended',     icon: 'companies', label: 'Companies to track',
    title: 'Where to look',
    does: 'The list of employers the app checks for new job postings.',
    sowhat: 'Every scan walks this list. Twenty companies you do not care about is twenty wasted checks. Two hundred good ones is a real pipeline.',
    affectsScore: 'filter',
    ifYouSkip: 'The app only looks where the starter list points, which may be nowhere near your field.',
    handoff: 'companies' },
  { id: 'outputs',    kind: 'form', req: 'Optional',       icon: 'outputs', label: 'Output locations',
    title: 'Where files land',
    does: 'Picks which folders your finished resumes and interview prep get saved in.',
    sowhat: 'Put them somewhere you will actually look, like your Documents folder.',
    affectsScore: 'no',
    ifYouSkip: 'Nothing breaks. The defaults are fine.' },
  { id: 'health',     kind: 'action', req: 'verify',       icon: 'health', label: 'Health check',
    title: 'Confirm everything works',
    does: 'Runs the checks one more time now that you are set up.',
    sowhat: 'Confirms your first scan will really work, instead of failing quietly and leaving you thinking there are no jobs out there.',
    affectsScore: 'no',
    ifYouSkip: 'You find out something is wrong later, when it is harder to trace.' },
];

const LP_OPTIONAL = [
  { id: 'apikeys',   label: 'API keys',
    does: 'One place to paste any optional service keys you want to use.',
    sowhat: 'All four here are optional. Each one turns on a single extra: faster drafts, web discovery of new employers, checked contact emails, or one-click social posting. Paste only the ones you want; skipping any just means that one runs on your Claude plan or stays off.',
    affectsScore: 'no',
    ifYouSkip: 'Nothing breaks. Everything in here is a convenience, not a requirement.' },
  { id: 'models',    label: 'Models & cost',
    does: 'Picks a cheaper or a smarter AI for each part of the work.',
    sowhat: 'Scanning job boards is simple, so a cheap model is fine. Scoring a job is not, so the smarter one is worth it there. This screen is where you trade money for quality.',
    affectsScore: 'no',
    ifYouSkip: 'Sensible defaults are already set.' },
  { id: 'gmail',     label: 'Email replies',
    does: 'Watches your inbox for replies to the jobs you applied to.',
    sowhat: 'Replies get logged for you, so none slip past while you are busy. It also spots mail that bounced, which stops a dead address from looking like a firm that ignored you.',
    affectsScore: 'no',
    extra: 'This one takes about 15 minutes to set up, in your own Google account. trajecktory ships no shared mail link on purpose, so your inbox can only ever be read with your own key. It reads mail and writes drafts. It can never send.',
    ifYouSkip: 'You log replies by hand, which is what most people do at first. Nothing else changes.' },
  { id: 'obsidian',  label: 'Obsidian vault',
    does: 'Copies notes about jobs you applied to into your Obsidian vault.',
    sowhat: 'Useful only if you already keep your notes there.',
    affectsScore: 'no',
    ifYouSkip: 'Nothing at all. Skip this one unless you use Obsidian.' },
  { id: 'language',  label: 'Market / language modes',
    does: 'Turns on German, French, or Japanese job postings.',
    sowhat: 'Only turn this on if you are applying for jobs in those languages.',
    affectsScore: 'filter',
    ifYouSkip: 'You get English postings, which is what most people want.' },
  { id: 'intensity', label: 'Search intensity',
    does: 'Sets how many jobs a week you are aiming for, and how often the app looks.',
    sowhat: 'Sets the pace, so you get a steady trickle instead of a flood you end up ignoring.',
    affectsScore: 'no',
    ifYouSkip: 'The default pace is reasonable.' },
  { id: 'activation', label: 'Help improve setup',
    does: 'Keeps a note of how long each setup step takes you, on this computer.',
    sowhat: 'Setup problems are almost impossible to report, because the moments that cost you time are the ones where nothing looked wrong. This records where the time goes so it can be fixed. Off unless you turn it on, and you can read the whole file before sending it.',
    affectsScore: 'no',
    ifYouSkip: 'Nothing at all. It only helps the people who come after you.' },
  { id: 'import',    label: 'Import past applications',
    does: 'Brings jobs you already applied to into the tracker.',
    sowhat: 'Only worth doing if you have been tracking a search somewhere else and want the history in one place. A brand new search has nothing to import.',
    affectsScore: 'no',
    ifYouSkip: 'Nothing. Most people never need this.' },
];

// The four paste-a-key boosters, consolidated into the single "API keys" panel
// above. They used to each be their own row in the list; a beta note was that the
// keys were scattered and hard to find. Kept as their own list (not folded into
// LP_OPTIONAL) so each sub-section can still render its own "why" via LpWhy, while
// the sidebar shows one entry instead of four.
const LP_KEYS = [
  { id: 'apikey',    label: 'AI draft key',
    does: 'Adds an Anthropic API key.',
    sowhat: 'Most people should skip this. Resumes, cover letters, and emails already work on your Claude plan without a key. A key only makes them come back faster, and it costs money each time.',
    affectsScore: 'no',
    ifYouSkip: 'Everything still works. It is a little slower.' },
  { id: 'discovery', label: 'Web discovery keys',
    does: 'Lets the app search the open web for employers you have not heard of.',
    sowhat: 'Without it, the app only checks the companies on your list. With it, it can go and find new ones.',
    affectsScore: 'no',
    ifYouSkip: 'Scanning still works. You just have to add companies yourself.' },
  { id: 'verify',    label: 'Contact email checking',
    does: 'Finds a work email for a contact, and checks that it is real.',
    sowhat: 'A guessed email that bounces is worse than none. The note goes nowhere, and it reads to you like you were ignored. With this on, you only write to an email that has been checked.',
    affectsScore: 'no',
    ifYouSkip: 'You cannot reach those people by email, so follow-ups skip them. The rest still works, and you can still use LinkedIn.' },
  { id: 'buffer',    label: 'Social posting',
    does: 'Sends your saved posts to LinkedIn and X for you.',
    sowhat: 'You draft and line up posts here. Buffer is the tool that sends them out on a set day. So a week of posts can go out on its own, not one at a time by hand.',
    affectsScore: 'no',
    extra: 'trajecktory ships no shared posting link, so nothing ever goes out without your approval.',
    ifYouSkip: 'You still write and line up posts here. You just paste them into LinkedIn or X on your own.' },
];

// ── What is actually REQUIRED, versus what merely sharpens results ───────────
// This list used to hold eight ids and the header rendered "N/8 required". That
// was not a wording problem, it was a false claim the product made structurally:
// nothing is gated on these (see `gated`, engine-only), and the app is usable as
// soon as the CV step and its handoff finish. A beta tester read the meter the
// way it was written, worked through all eight, and lost about two hours before
// touching the product at all (report 2026-07-21).
//
// So: LP_REQUIRED is now the honest floor — what you truly cannot run without.
// Everything else is LP_REFINE, which drives its own progress bar and is framed
// as improving results rather than unlocking them.
const LP_REQUIRED = LP_SECTIONS.filter(s => s.req === 'Required').map(s => s.id);
const LP_REFINE = LP_SECTIONS.filter(s => s.req === 'Recommended' || s.req === 'Later' || s.req === 'Optional').map(s => s.id);
window.LP_REFINE = LP_REFINE;

// ---- small presentational helpers ------------------------------------------

// The score badge. Deliberately a badge and not a sentence: the question "does
// this change my score?" came up at nearly every step during a first install, and
// a badge answers it on all eighteen sections at a glance, without reading.
const LP_SCORE_BADGE = {
  yes:    { text: 'Affects your score',      fg: 'var(--accent)',    bg: 'var(--accent-bg)',        bd: 'rgba(var(--accent-rgb),0.35)' },
  filter: { text: 'Changes what you see',    fg: 'var(--yellow)',    bg: 'rgba(234,179,8,0.09)',    bd: 'rgba(234,179,8,0.3)' },
  no:     { text: 'Does not affect scoring', fg: 'var(--text-mute)', bg: 'var(--panel-2)',          bd: 'var(--border)' },
};

function LpScoreBadge({ value }) {
  const b = LP_SCORE_BADGE[value];
  if (!b) return null;
  return (
    <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 500, letterSpacing: 0.2,
      padding: '2px 8px', borderRadius: 999, color: b.fg, background: b.bg, border: `1px solid ${b.bd}` }}>
      {b.text}
    </span>
  );
}

// Renders the four-field explainer. One component for both the required sections
// and the optional boosters, so a booster can never quietly get a thinner
// explanation than a main step — which is how the API-key entry ended up reading
// like a capability unlock when it is really an optional speed-up.
function LpWhy({ item }) {
  if (!item) return null;
  return (
    <div style={{ margin: '0 0 14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <LpScoreBadge value={item.affectsScore} />
      </div>
      <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--text)', lineHeight: 1.6 }}>{item.does}</p>
      <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--text-dim)', lineHeight: 1.6 }}>{item.sowhat}</p>
      {item.extra && <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.6 }}>{item.extra}</p>}
      {item.ifYouSkip && (
        <p style={{ margin: 0, fontSize: 12, color: 'var(--text-mute)', lineHeight: 1.6 }}>
          <b style={{ color: 'var(--text-dim)', fontWeight: 500 }}>If you skip it:</b> {item.ifYouSkip}
        </p>
      )}
    </div>
  );
}

function LpDot({ status }) {
  const map = {
    complete: { ch: '✓', color: 'var(--green)' },
    empty:    { ch: '○', color: 'var(--text-mute)' },
    pending:  { ch: '⧖', color: 'var(--accent)' },
    error:    { ch: '✕', color: 'var(--red)' },
  };
  const g = map[status] || map.empty;
  return <span className="mono" style={{ color: g.color, width: 16, display: 'inline-flex', justifyContent: 'center' }}>{g.ch}</span>;
}

function LpField({ label, value, onChange, placeholder, optional, hint }) {
  // Uses the app's canonical .field + .inp styling so onboarding inputs match
  // every other form in the dashboard (mono, --bg-2, accent focus ring).
  // `hint` renders a PERSISTENT helper line below the input (unlike a
  // placeholder, it stays visible while typing — e.g. a pay-range example).
  return (
    <div className="field">
      <label>{label}{optional ? ' · optional' : ''}</label>
      <input
        className="inp" type="text" value={value || ''} placeholder={placeholder || ''}
        onChange={e => onChange(e.target.value)}
      />
      {hint && <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 3, lineHeight: 1.4 }}>{hint}</div>}
    </div>
  );
}

// Dropdown twin of LpField. Keeps an existing value that isn't in the curated
// list selectable (prepended), so prior setup (e.g. a CV-derived "United States"
// or "CST") round-trips instead of being wiped to blank.
function LpSelect({ label, value, onChange, options, optional, hint }) {
  const opts = (value && !options.includes(value)) ? [value, ...options] : options;
  return (
    <div className="field">
      <label>{label}{optional ? ' · optional' : ''}</label>
      <select className="inp" value={value || ''} onChange={e => onChange(e.target.value)}>
        <option value="">Select…</option>
        {opts.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      {hint && <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 3, lineHeight: 1.4 }}>{hint}</div>}
    </div>
  );
}

// Curated dropdown option sets for the Location section (#3). Existing custom
// values still round-trip via LpSelect's prepend.
const TZ_OPTIONS = ['Eastern (ET)', 'Central (CT)', 'Mountain (MT)', 'Pacific (PT)', 'Alaska (AKT)', 'Hawaii (HT)', 'UTC', 'London (GMT/BST)', 'Central Europe (CET)', 'India (IST)', 'Japan (JST)', 'Sydney (AET)'];
const COUNTRY_OPTIONS = ['United States', 'Canada', 'United Kingdom', 'Ireland', 'Germany', 'France', 'Netherlands', 'Spain', 'Italy', 'Switzerland', 'Austria', 'Belgium', 'Sweden', 'Denmark', 'Norway', 'Finland', 'Portugal', 'Poland', 'Australia', 'New Zealand', 'Japan', 'Singapore', 'India', 'United Arab Emirates', 'Mexico', 'Brazil'];
const VISA_OPTIONS = ['U.S. Citizen', 'U.S. Permanent Resident (Green Card)', 'Authorized to work, no sponsorship needed', 'Will need sponsorship now', 'Will need sponsorship in future (e.g., F-1/OPT)', 'H-1B', 'TN', 'EU Citizen', 'UK Right to Work'];

// Build the "how it's configured now" read-back rows + impact note for a
// customizable section, from state.values.configured. Returns null for sections
// with nothing to surface (so the box simply doesn't render). This is what lets
// the user review what each section set up (e.g. their location rules) and decide
// what to change, instead of seeing only a green checkmark.
function lpSectionSummary(id, cfg) {
  if (!cfg) return null;
  const cap = (arr, n = 12) => arr.length > n ? `${arr.slice(0, n).join(', ')}  (+${arr.length - n} more)` : arr.join(', ');
  const row = (label, val) => (val != null && val !== '' && !(Array.isArray(val) && !val.length)) ? [label, Array.isArray(val) ? cap(val) : String(val)] : null;
  let rows = [], impact = '';
  if (id === 'roles') {
    // "Scanner searches — N titles" was the other half of the same confusion:
    // N counts generated keywords, so calling them titles invited the reader to
    // compare it against their own title list and conclude the count was wrong.
    rows = [row('Targeting', cfg.targetRoles), row('Archetypes', (cfg.archetypes || []).length ? cfg.archetypes : null), cfg.scannerTitles != null ? ['Search words', `${cfg.scannerTitles} word${cfg.scannerTitles === 1 ? '' : 's'}`] : null];
    impact = 'Your titles are expanded into the different wordings employers use, and the scanner looks for those. Add or remove titles to widen or narrow what shows up in your pipeline.';
  } else if (id === 'edge' && cfg.edge) {
    rows = [row('Headline', cfg.edge.headline), ['Superpowers', `${cfg.edge.superpowers || 0}`], ['Proof points', `${cfg.edge.proofPoints || 0}`]];
    impact = 'This is the biggest lever on evaluation quality. It is how each role is scored against your strengths. Re-run to refine after a few evaluations.';
  } else if (id === 'location' && cfg.location) {
    const l = cfg.location;
    // Place names are STORED lowercase because the scanner's location filter
    // matches case-insensitively on lowercased strings, and they were being
    // shown exactly as stored. "san jose" and "phl" in a summary read as a
    // data-entry mistake rather than as a normalised key, so they are cased for
    // DISPLAY only. Nothing here writes back: lowercase is correct on disk.
    const P = (v) => Array.isArray(v) ? v.map(lpProperPlace) : (typeof v === 'string' ? lpProperPlace(v) : v);
    rows = [row('Home', l.home ? (l.radiusMiles != null ? `${P(l.home)} (${l.radiusMiles} mi radius)` : P(l.home)) : null), row('Will work in', P(l.allow)), row('Hybrid / remote only', P(l.hybridRemoteOnly)), row('Will NOT work in', P(l.hardNo))];
    impact = 'The scanner drops postings outside these rules before you ever see them. Edit to change which locations surface (for example, remove a city you no longer want).';
  } else if (id === 'evaluation' && cfg.evaluation) {
    const ev = cfg.evaluation;
    rows = [(ev.priorities || []).length ? ['Priorities', ev.priorities.map((p, i) => `${i + 1}. ${p}`).join('   ')] : null, row('Deal-breakers', ev.dealBreakers)];
    impact = 'Priorities tune the score; deal-breakers can override a high score and feed the scanner exclusions. Re-run, or edit modes/_profile.md, anytime to change how roles are judged.';
  } else if (id === 'companies' && cfg.companies) {
    const c = cfg.companies;
    rows = [['Tracking', `${c.count} compan${c.count === 1 ? 'y' : 'ies'}`], row('Including', (c.names || []).length ? `${c.names.join(', ')}${c.count > c.names.length ? ', …' : ''}` : null)];
    impact = 'The free API Scan checks these companies’ job boards every run. Add more to widen coverage.';
  }
  rows = rows.filter(Boolean);
  return rows.length ? { rows, impact } : null;
}

function LpSummaryBox({ id, configured }) {
  const s = lpSectionSummary(id, configured);
  if (!s) return null;
  return (
    <div style={{ marginBottom: 14, padding: '10px 12px', borderRadius: 'var(--r-ctl)', background: 'rgba(34,197,94,0.07)', border: '1px solid rgba(34,197,94,0.22)', fontSize: 12, lineHeight: 1.5 }}>
      <div style={{ color: 'var(--green)', fontWeight: 600, marginBottom: 6 }}>✓ How it's configured now</div>
      {s.rows.map(([label, val], i) => (
        <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 3 }}>
          <span style={{ color: 'var(--text-mute)', minWidth: 124, flexShrink: 0 }}>{label}</span>
          <span style={{ color: 'var(--text-dim)', flex: 1 }}>{val}</span>
        </div>
      ))}
      <div style={{ marginTop: 7, color: 'var(--text-mute)', fontStyle: 'italic' }}>{s.impact}</div>
    </div>
  );
}

// ── Models & Cost booster ─────────────────────────────────────────────────────
// Per-section model picker + approximate cost, plus the Evaluate batch knobs and
// a table of real recent-run costs. Reads/writes /api/setup/models (persists TJK_*
// to .env) and /api/agent/cost-history. Self-contained: manages its own state.
const LP_TIER = { haiku: 'fast · cheapest', sonnet: 'balanced', opus: 'deepest · priciest' };
const LP_MODE_LABEL = { pipeline: 'Evaluate', deep: 'Deep eval', scan: 'Agent Scan' };
function lpUsd(n) {
  if (n == null || isNaN(n)) return '-';
  return n < 0.01 ? `$${n.toFixed(3)}` : `$${n.toFixed(2)}`;
}
// Machine time (ms) → compact human string: "42s", "3m 10s", "1h 5m".
function lpDur(ms) {
  if (ms == null || isNaN(ms) || ms <= 0) return '-';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60), rs = s % 60;
  if (m < 60) return rs ? `${m}m ${rs}s` : `${m}m`;
  const h = Math.floor(m / 60), rm = m % 60;
  return rm ? `${h}h ${rm}m` : `${h}h`;
}
// A YYYY-MM-DD bucket key formatted for display, parsed as UTC so the label
// matches the bucket (the rollup buckets by the UTC date of each run's ISO ts).
function lpDay(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return date || '-';
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
// A rollup's per-mode split as a compact "Agent Scan: 2 · Evaluate: 3" string,
// used as the Runs-cell tooltip so the scan-vs-evaluate breakdown stays readable.
function lpModeBreakdown(byMode) {
  if (!byMode) return '';
  return Object.entries(byMode).map(([m, v]) => `${LP_MODE_LABEL[m] || m}: ${v.runs}`).join(' · ');
}
function ModelsCostPanel() {
  const { useState, useEffect } = React;
  const [state, setState] = useState(null);
  const [history, setHistory] = useState([]);
  const [rollup, setRollup] = useState(null);   // { days, total } from ?groupBy=day
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    window.tjkGetJson('/api/setup/models').then(setState).catch(() => setMsg('Could not load model settings.'));
    fetch('/api/agent/cost-history').then(r => r.json()).then(d => setHistory(Array.isArray(d) ? d : [])).catch(() => {});
    fetch('/api/agent/cost-history?groupBy=day').then(r => r.json())
      .then(d => setRollup(d && Array.isArray(d.days) ? d : null)).catch(() => {});
  }, []);

  function save(section, value) {
    setBusy(true); setMsg('');
    window.tjkMutate('/api/setup/models', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ section, value }) })
      .then(r => r.json().then(body => ({ ok: r.ok, body })))
      .then(({ ok, body }) => {
        if (!ok || body.error) { setMsg(body.error || 'Save failed.'); return; }
        setState(body); setMsg('Saved. Takes effect on your next run.');
        // Nudge the workflow sidebar (shared.jsx) to re-read billing/key state now.
        try { window.dispatchEvent(new Event('trj:models-changed')); } catch {}
      })
      .catch(() => setMsg('Save failed.'))
      .finally(() => setBusy(false));
  }

  if (!state) return <div style={{ fontSize: 13, color: 'var(--text-mute)' }}>{msg || 'Loading model settings…'}</div>;

  const showCost = state.hasKey;
  return (
    <div>
      <h3 style={{ margin: '0 0 4px', fontSize: 16, color: 'var(--text)' }}>Models &amp; cost</h3>
      <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-dim)', lineHeight: 1.6 }}>
        Choose which Claude model runs each step. The billing toggle below picks one rail and the <strong>whole workflow bills it</strong>: with <strong>Claude plan</strong> selected, every step (Agent Scan, Evaluate, Insights, Drafts) runs on your subscription with no per-token charge; with <strong>API key</strong> selected, every step bills your key. Cheaper defaults are already applied; every step stays overridable.
      </p>
      <div style={{ fontSize: 12, marginBottom: 14, padding: '8px 12px', borderRadius: 'var(--r-ctl)',
        background: showCost ? 'rgba(34,197,94,0.07)' : 'var(--panel-2)', border: `1px solid ${showCost ? 'rgba(34,197,94,0.22)' : 'var(--border)'}`,
        color: 'var(--text-dim)', lineHeight: 1.5 }}>
        {showCost ? '● API-key mode. The whole workflow bills your API key — Agent Scan, Evaluate, Insights, and Drafts. Set your ceiling in your Anthropic console. '
          : state.keyPresent ? '○ Billing: Claude plan. Nothing bills your saved key; the whole workflow runs on your subscription. '
          : '○ No API key. The whole workflow runs on your Claude subscription (no per-token cost). '}
        {state.note}
      </div>

      {/* Billing toggle — route everything to the flat plan without deleting the key */}
      {state.keyPresent && (
        <div className="field" style={{ marginBottom: 14 }}>
          <label>Bill workflow &amp; drafts to</label>
          <div style={{ display: 'flex', gap: 8 }}>
            {[['key', 'API key'], ['plan', 'Claude plan']].map(([val, lbl]) => (
              <button key={val} disabled={busy} onClick={() => save('billing', val)} style={lpPillStyle(state.billingMode === val)}>{lbl}</button>
            ))}
          </div>
          {state.billingMode === 'plan' && (
            <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 5, lineHeight: 1.4 }}>
              Key stays saved. Runs use your Claude subscription (no per-token cost); flip back to API key anytime. The workflow uses the leaner plan flow while this is on.
            </div>
          )}
        </div>
      )}

      {/* Spend cap lives in the user's own Anthropic console, not in the app. */}
      {state.keyPresent && (
        <div style={{ fontSize: 11, marginBottom: 14 }}>
          <a href="https://console.anthropic.com/settings/limits" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
            Set your API-key spend limit in the Anthropic console →
          </a>
        </div>
      )}

      {/* Per-section model dropdowns */}
      {state.sections.map(s => {
        const warnMsg = s.warn && s.warn[s.current];
        return (
          <div key={s.key} className="field" style={{ marginBottom: 14 }}>
            <label>{s.label} <span style={{ color: 'var(--text-mute)', fontWeight: 400 }}>· {s.hint}</span>
              <span title={s.billsTo === 'api' ? 'Billing is set to your API key, so this step bills your key.' : 'Billing is set to your Claude plan, so this step runs on your subscription and your API key is not charged.'}
                style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 500, color: s.billsTo === 'api' ? 'var(--accent)' : 'var(--text-mute)' }}>
                {s.billsTo === 'api' ? 'API key' : 'subscription'}
              </span>
            </label>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <select className="inp" style={{ flex: '1 1 auto' }} value={s.current} disabled={busy}
                onChange={e => save(s.key, e.target.value)}>
                {s.options.map(a => (
                  <option key={a} value={a}>
                    {a}{s.billsTo === 'api' ? ` · ~${lpUsd(s.costs[a])}/run` : ` · ${LP_TIER[a]}`}
                  </option>
                ))}
              </select>
              <span className="mono" style={{ minWidth: 92, textAlign: 'right', fontSize: 12,
                color: 'var(--text-dim)' }}>
                {s.billsTo === 'api'
                  ? <>~{lpUsd(s.costs[s.current])}<span style={{ color: 'var(--text-mute)' }}> / {s.unitLabel === 'eval' ? `run of ${s.unitsPerRun}` : s.unitLabel}</span></>
                  : <span style={{ color: 'var(--text-mute)' }}>Claude plan · no API charge</span>}
              </span>
            </div>
            {warnMsg && <div style={{ fontSize: 11, color: 'var(--orange)', marginTop: 4, lineHeight: 1.4 }}>⚠ {warnMsg}</div>}
          </div>
        );
      })}

      {/* Model versions — pin a specific version per family (e.g. Opus 4.8 vs 5),
          so a bare alias does not drift to the CLI's newest release. */}
      {state.modelVersions && Object.entries(state.modelVersions).some(([, v]) => v.options.length > 1) && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ ...LP_SUB, marginBottom: 6 }}>Model versions</div>
          <div style={{ fontSize: 11, color: 'var(--text-mute)', lineHeight: 1.5, marginBottom: 8 }}>
            Pin the exact version each family uses. Without a pin a bare "opus" can resolve to the newest release; pin it here to stay on the one you prefer.
          </div>
          {Object.entries(state.modelVersions).filter(([, v]) => v.options.length > 1).map(([fam, v]) => (
            <div key={fam} className="field" style={{ marginBottom: 8 }}>
              <label style={{ textTransform: 'capitalize' }}>{fam}</label>
              <select className="inp" value={v.current} disabled={busy} onChange={e => save(`${fam}_version`, e.target.value)}>
                {v.options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}

      {/* Evaluate has TWO distinct throughput knobs that get confused — batch size
          (how many per pass) and the rolling cap (how many total per click). Label
          and explain each separately, with a worked example. */}
      <div style={{ display: 'flex', gap: 16, marginTop: 4, marginBottom: 6 }}>
        {state.batch.filter(b => b.key !== 'roll_max' && b.key !== 'reconcile_max').map(b => (
          <div key={b.key} className="field" style={{ flex: 1 }}>
            <label>{b.label}</label>
            <input className="inp" type="number" min={b.min} max={b.max} value={b.current} disabled={busy}
              onChange={e => save(b.key, e.target.value)} />
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-mute)', lineHeight: 1.5, marginBottom: 12 }}>
        <b style={{ color: 'var(--text-dim)' }}>Batch size</b> — how many roles Evaluate scores in one pass before it pauses to update the queue. Bigger clears the backlog faster but spends more before you can Stop. (The key path stays higher; it has more headroom than the plan.)
      </div>

      {/* Rolling cap — its own field so it never reads as a third "batch size". */}
      {state.batch.filter(b => b.key === 'roll_max').map(b => (
        <div key={b.key} className="field" style={{ marginBottom: 6, maxWidth: 240 }}>
          <label>{b.label}</label>
          <input className="inp" type="number" min={b.min} max={b.max} value={b.current} disabled={busy}
            onChange={e => save(b.key, e.target.value)} />
        </div>
      ))}
      <div style={{ fontSize: 11, color: 'var(--text-mute)', lineHeight: 1.5, marginBottom: 14 }}>
        <b style={{ color: 'var(--text-dim)' }}>Rolling cap</b> — the most roles ONE Evaluate click scores in total. Evaluate keeps rolling batch after batch until the queue empties or it reaches this cap, then stops — so a walk-away run can never run further than you set.
        <div style={{ marginTop: 5, paddingLeft: 10, borderLeft: '2px solid var(--border)' }}>
          <b style={{ color: 'var(--text-dim)' }}>Example</b> — batch size 5, rolling cap 20, 50 roles queued: Evaluate scores 5 at a time, rolls through 4 batches, and stops at 20. Click Evaluate again for the next 20.<br />
          If only 12 are queued, it scores all 12 and stops (the queue emptied first). The spend confirm always shows the real total before it starts.
        </div>
      </div>

      {/* Reconcile cap -- max companies per reconcile discovery run. */}
      <div style={{ ...LP_SUB, marginTop: 18 }}>Reconcile discovery</div>
      {state.batch.filter(b => b.key === 'reconcile_max').map(b => (
        <div key={b.key} className="field" style={{ marginBottom: 6, maxWidth: 240 }}>
          <label>{b.label}</label>
          <input className="inp" type="number" min={b.min} max={b.max} value={b.current} disabled={busy}
            onChange={e => save(b.key, e.target.value)} />
        </div>
      ))}
      <div style={{ fontSize: 11, color: 'var(--text-mute)', lineHeight: 1.5, marginBottom: 14 }}>
        <b style={{ color: 'var(--text-dim)' }}>Reconcile cap</b> -- the most companies ONE Reconcile click searches for contacts. The preview lists them most-recent-first, so lowering this trims from the oldest applications. Does not affect manual single-company searches.
      </div>

      {/* Per-day totals — cost + machine time rolled up by day, the numbers the
          weekly relaunch post-mortem reads without hand-parsing the run logs. */}
      <div style={{ ...LP_SUB, marginTop: 18 }}>Per-day totals (cost &amp; machine time)</div>
      {!rollup || rollup.days.length === 0 ? (
        <div style={{ fontSize: 12, color: 'var(--text-mute)' }}>No runs logged yet. Totals appear once Evaluate or Agent Scan has run.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="mono" style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ color: 'var(--text-mute)', textAlign: 'left' }}>
                <th style={{ padding: '4px 8px 4px 0', fontWeight: 500 }}>Day</th>
                <th style={{ padding: '4px 8px', fontWeight: 500 }}>Runs</th>
                <th style={{ padding: '4px 8px', fontWeight: 500, textAlign: 'right' }}>Cost</th>
                <th style={{ padding: '4px 0 4px 8px', fontWeight: 500, textAlign: 'right' }}>Machine time</th>
              </tr>
            </thead>
            <tbody>
              {rollup.days.slice().reverse().map((d) => (
                <tr key={d.date} style={{ color: 'var(--text-dim)', borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '4px 8px 4px 0' }}>{lpDay(d.date)}</td>
                  <td style={{ padding: '4px 8px' }} title={lpModeBreakdown(d.byMode)}>{d.runs}</td>
                  <td style={{ padding: '4px 8px', textAlign: 'right' }} title="Local estimate from token counts, not your API invoice.">~{lpUsd(d.cost)}</td>
                  <td style={{ padding: '4px 0 4px 8px', textAlign: 'right' }} title={`Wall clock. API portion: ${lpDur(d.machineTimeApiMs)}`}>{lpDur(d.machineTimeMs)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ color: 'var(--text)', borderTop: '2px solid var(--border)', fontWeight: 600 }}>
                <td style={{ padding: '4px 8px 4px 0' }}>Total</td>
                <td style={{ padding: '4px 8px' }} title={lpModeBreakdown(rollup.total.byMode)}>{rollup.total.runs}</td>
                <td style={{ padding: '4px 8px', textAlign: 'right' }}>~{lpUsd(rollup.total.cost)}</td>
                <td style={{ padding: '4px 0 4px 8px', textAlign: 'right' }}>{lpDur(rollup.total.machineTimeMs)}</td>
              </tr>
            </tfoot>
          </table>
          <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 6, lineHeight: 1.5 }}>
            These runs are Agent Scan and Evaluate. Machine time is wall-clock per run (hover a row for the scan/evaluate split). Cost is a local token estimate from token counts, not your Anthropic invoice.
          </div>
        </div>
      )}

      {msg && <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-mute)' }}>{msg}</div>}
    </div>
  );
}

const LP_SUB = { fontSize: 10.5, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-mute)', fontFamily: 'var(--mono)', marginBottom: 7 };

// Place names for DISPLAY. The scanner stores them lowercase because its filter
// lowercases everything before matching, so the stored form is a key, not a
// label. Showing the key made a configured policy look like sloppy data entry.
//
// Title-casing alone is not enough: it turns a metro abbreviation into "Phl",
// which is worse than leaving it alone. The acronym list is explicit rather than
// heuristic, because "is this short token an abbreviation" has no reliable rule —
// "la" is an abbreviation and "el" (El Paso) is not.
const LP_PLACE_ACRONYMS = new Set(['dfw', 'nyc', 'la', 'sf', 'dc', 'atl', 'phl', 'stl', 'okc', 'us', 'usa', 'uk', 'eu', 'uae']);
// Words that stay lowercase inside a longer name, as in "Isle of Man".
const LP_PLACE_MINOR = new Set(['of', 'the', 'and', 'upon', 'de', 'del', 'la', 'las', 'los', 'du', 'sur']);

function lpProperPlace(s) {
  if (typeof s !== 'string' || !s.trim()) return s;
  // Stray punctuation survives in real config: a live portals.yml carried an
  // entry written as " la," (leading space, trailing comma), which title-cased
  // to "La," and then rendered a doubled comma in the joined list. Strip it for
  // display. Worth knowing that such an entry is also DEAD as a filter, since
  // matching is a substring test and no posting location contains "la," — but
  // that is the user's data to fix, not something to silently rewrite here.
  const words = s.trim().replace(/[,;]+$/, '').split(/\s+/);
  return words.map((w, i) => {
    const bare = w.toLowerCase().replace(/[.,;]+$/, '');
    if (!bare) return '';
    if (LP_PLACE_ACRONYMS.has(bare)) return bare.toUpperCase();
    // A minor word keeps its case only when it is not the first word.
    if (i > 0 && LP_PLACE_MINOR.has(bare)) return bare;
    // Hyphenated names capitalise on both sides: "winston-salem".
    return bare.split('-').map(p => p ? p[0].toUpperCase() + p.slice(1) : p).join('-');
  }).join(' ');
}

// Commute in MINUTES, not miles: an hour of city traffic and an hour of highway
// are the same hour to the person driving it, and wildly different distances.
// The geocode handoff converts to a radius when it builds the scanner filter.
const LP_COMMUTE_STEPS = ['', '15 minutes', '30 minutes', '45 minutes', '1 hour', '1.5 hours', '2 hours'];

// Remote is scoped. "Anywhere" is offered but placed last and named honestly,
// because it is the rare case: most remote postings are country-restricted and
// plenty are state-restricted.
const LP_REMOTE_SCOPES = [
  '', 'Anywhere in my country', 'My state or region only', 'My country or neighbouring countries',
  'Anywhere in the world (rare, and often not actually true)',
];

// Salary steps for the compensation dropdowns. 10K increments through the first
// loop below, then 25K, which is roughly where posted bands stop being that precise. Wide enough
// to cover an early-career floor and an executive ceiling without becoming a
// scroll of 60 near-identical options.
const LP_COMP_STEPS = (() => {
  const out = [''];
  for (let v = 40; v <= 250; v += 10) out.push(`$${v}K`);
  for (let v = 275; v <= 500; v += 25) out.push(`$${v}K`);
  return out;
})();
function lpPillStyle(on) {
  return { background: on ? 'var(--accent-bg)' : 'var(--panel-2)', color: on ? 'var(--accent)' : 'var(--text-dim)',
    border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 999, padding: '4px 12px', fontSize: 12, cursor: 'pointer' };
}
function lpChipStyle() {
  return { display: 'inline-flex', alignItems: 'center', background: 'var(--accent-bg)', color: 'var(--accent)', borderRadius: 999, padding: '4px 10px', fontSize: 12 };
}
// "you pick" (accent) vs "Claude Code generates" (green) legend for split sections.
function LpLegend() {
  return (
    <div style={{ display: 'flex', gap: 16, fontSize: 11, color: 'var(--text-mute)' }}>
      <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)', marginRight: 5 }} />you pick</span>
      <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: 'var(--green)', marginRight: 5 }} />Claude Code generates</span>
    </div>
  );
}

// Inline SVG icon set — the dashboard's window.ICON has no brand/section icons,
// and we don't load an icon font, so the Launchpad ships its own small set.
function LpIcon({ name, size = 16, color = 'currentColor', style }) {
  const s = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style };
  switch (name) {
    case 'globe':    return <svg {...s}><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3c2.5 2.8 2.5 15.2 0 18M12 3c-2.5 2.8-2.5 15.2 0 18" /></svg>;
    case 'linkedin': return <svg {...s}><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" rx="1" /><circle cx="4" cy="4" r="2" /></svg>;
    case 'github':   return <svg {...s}><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" /></svg>;
    case 'x':        return <svg {...s}><path d="M4 4l16 16M20 4L4 20" /></svg>;
    case 'preflight':return <svg {...s}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></svg>;
    case 'cv':       return <svg {...s}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8M8 17h8" /></svg>;
    case 'identity': return <svg {...s}><path d="M19 21v-1a7 7 0 0 0-14 0v1" /><circle cx="12" cy="7" r="4" /></svg>;
    case 'roles':    return <svg {...s}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" fill={color} stroke="none" /></svg>;
    case 'edge':     return <svg {...s}><path d="M12 3l1.9 4.6L18.5 9l-4.6 1.9L12 15l-1.9-4.1L5.5 9l4.6-1.4z" /></svg>;
    case 'comp':     return <svg {...s}><path d="M12 1v22" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>;
    case 'location': return <svg {...s}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>;
    case 'evaluation': return <svg {...s}><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" /></svg>;
    case 'companies':return <svg {...s}><path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M19 21V11a1 1 0 0 0-1-1h-3" /><path d="M9 7h2M9 11h2M9 15h2" /></svg>;
    case 'outputs':  return <svg {...s}><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>;
    case 'health':   return <svg {...s}><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>;
    case 'bolt':     return <svg {...s}><path d="M13 2L3 14h9l-1 8 10-12h-9z" /></svg>;
    case 'plus':     return <svg {...s}><path d="M12 5v14M5 12h14" /></svg>;
    default:         return null;
  }
}
// Styled square checkbox to replace the mono ☑/☐ glyph in suggestion rows.
function LpCheck({ on }) {
  return (
    <span style={{ width: 18, height: 18, borderRadius: 4, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: `1.5px solid ${on ? 'var(--green)' : 'var(--border-2)'}`, background: on ? 'var(--green)' : 'transparent' }}>
      {on && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#07140c" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>}
    </span>
  );
}

// Contains a render crash to the active step instead of blanking the whole
// dashboard. A malformed staging file (e.g. an agent wrote companies.json in an
// unexpected shape) used to throw in renderCompanies and take down the entire
// app; now the user sees a friendly note and every other tab keeps working.
class LpErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.err) this.setState({ err: null }); }
  render() {
    if (this.state.err) {
      return (
        <div style={{ padding: 16, border: '1px solid var(--red)', borderRadius: 'var(--r-card)', background: 'rgba(239,68,68,0.06)' }}>
          <div style={{ fontWeight: 600, color: 'var(--red)', marginBottom: 6 }}>This step hit a display problem</div>
          <div style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.55 }}>
            The rest of the dashboard is fine. This usually means a config file came back in an unexpected shape. Switch to another step and back, or re-run this step in Claude Code.
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

window.LaunchpadTab = function LaunchpadTab({ toast, setTab }) {
  const [state, setState] = useState(null);
  const [active, setActive] = useState('preflight');
  const panelRef = useRef(null);

  // ── Scroll the panel back into view when a step is picked ───────────────────
  // The step list is a tall left rail and the panel that answers it sits at the
  // TOP of the page. Picking something from the bottom of the rail therefore
  // swapped content the user could not see, and the screen appeared to go blank:
  // "I wasn't sure what to do here. Thought the screen went blank."
  //
  // Only scrolls when the panel is actually off screen, so picking a step near
  // the top does not yank the page around for no reason.
  const selectStep = useCallback((id) => {
    setActive(id);
    if (!String(id).startsWith('opt:')) track('step_viewed', { step: id });
    // setTimeout, not requestAnimationFrame: rAF can run before React has
    // committed the new panel, so the measurement lands on the pre-update layout
    // and the scroll is skipped exactly when it is most needed.
    //
    // The scroll container is the app's own .content div, not the window, so
    // measure against THAT rather than window.innerHeight. Getting this wrong is
    // silent: the check simply never fires and the panel stays off screen.
    setTimeout(() => {
      const el = panelRef.current;
      if (!el) return;
      const scroller = el.closest('.content') || document.scrollingElement;
      if (!scroller) return;
      const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      if (top < 0 || top > scroller.clientHeight * 0.5) {
        el.scrollIntoView({ block: 'start' });
      }
    }, 0);
  }, []);
  const [preflight, setPreflight] = useState(null);     // {ok, checks}
  const [pendingGen, setPendingGen] = useState({});     // sectionId -> prompt (copied, awaiting ack)
  const pendingBaseline = useRef({});                   // sectionId -> status when the handoff started (for empty→complete auto-clear)
  const [checkMsg, setCheckMsg] = useState({});         // sectionId -> 'checking' | {ok:false, text} after a verify attempt
  const [preview, setPreview] = useState(null);         // filter preview result (see runPreview)
  const [tracked, setTracked] = useState({ list: [], loading: false, q: '', busy: null }); // merged portals.yml companies
  const [activation, setActivation] = useState(null);   // { enabled, summary } — opt-in setup timing
  const readyLogged = useRef(false);                    // ready_shown is once per session, not once per render
  const [reset, setReset] = useState({ arming: false, busy: false, backups: [], counts: null, msg: '', msgOk: false });
  const [goalEditing, setGoalEditing] = useState(false);

  // ── Activation log ──────────────────────────────────────────────────────────
  // Fire-and-forget. Instrumentation must never be able to break, slow, or block
  // the thing it is measuring, so every call is best-effort and unawaited, and a
  // failure is silent by design. The server drops the event if recording is off.
  const track = useCallback((event, payload) => {
    try {
      fetch('/api/setup/activation/event', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, ...(payload || {}) }),
      }).catch(() => {});
    } catch { /* never throws into a workflow */ }
  }, []);

  const loadActivation = useCallback(() => {
    fetch('/api/setup/activation').then(r => r.json()).then(setActivation).catch(() => {});
  }, []);
  useEffect(() => { loadActivation(); }, [loadActivation]);

  const toggleActivation = (on) => {
    window.tjkMutate('/api/setup/activation', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: on }),
    }).then(r => r.json()).then(() => {
      loadActivation();
      if (on) track('setup_opened');
      toast && toast(on ? 'Recording setup timings on this computer' : 'Stopped, and the file was deleted', 'success');
    }).catch(() => toast && toast('Could not change that setting', 'error'));
  };

  const [health, setHealth] = useState(null);           // {ok, output}
  const [apiKey, setApiKey] = useState({ has: null, input: '', saving: false, msg: '' });
  const [discKeys, setDiscKeys] = useState({ brave: null, muse: null, braveInput: '', museInput: '', saving: false, msg: '' });
  const [vfyKeys, setVfyKeys] = useState({ hunter: null, millionverifier: null, hunterInput: '', mvInput: '', saving: false, msg: '' });
  const [forms, setForms] = useState({});               // local form drafts
  const dirty = useRef(new Set());                       // "group.key" the user has actually edited

  // Merge fresh server values into the form state WITHOUT clobbering fields the
  // user is mid-edit on. Only "group.key" paths in `dirty` keep their local
  // value; everything else takes the server's value. This is what lets data the
  // user set up in Claude Desktop (name, email, location parsed from the CV)
  // appear on focus-refresh instead of needing a manual browser reload — the old
  // `{...s.values, ...f}` kept ALL stale local values once `f` was populated.
  const mergeServerValues = useCallback((f, serverValues) => {
    const sv = serverValues || {};
    const out = {};
    const groups = new Set([...Object.keys(sv), ...Object.keys(f || {})]);
    for (const g of groups) {
      const s = sv[g] || {}, l = (f && f[g]) || {};
      const merged = {};
      const keys = new Set([...Object.keys(s), ...Object.keys(l)]);
      for (const k of keys) {
        merged[k] = dirty.current.has(`${g}.${k}`)
          ? l[k]
          : (s[k] !== undefined ? s[k] : l[k]);
      }
      out[g] = merged;
    }
    return out;
  }, []);

  const refresh = useCallback(() => {
    fetch('/api/setup/state').then(r => r.json()).then(s => {
      setState(s);
      setForms(f => mergeServerValues(f, s.values));      // pull fresh values, keep my edits
    }).catch(() => {});
  }, [mergeServerValues]);

  useEffect(() => { refresh(); }, [refresh]);

  // Whether a draft API key is already saved (for the optional booster's status
  // line). Never fetches the key itself — only the boolean.
  useEffect(() => {
    fetch('/api/setup/anthropic-key').then(r => r.json())
      .then(d => setApiKey(k => ({ ...k, has: !!d.hasKey }))).catch(() => {});
  }, []);

  // Which optional web-discovery keys (Brave / Muse) are already set, for the
  // booster status lines. Booleans only — never the keys themselves.
  useEffect(() => {
    fetch('/api/setup/discovery-keys').then(r => r.json())
      .then(d => setDiscKeys(k => ({ ...k, brave: !!d.brave, muse: !!d.muse }))).catch(() => {});
  }, []);

  // Which contact-verification keys are set, for that booster's status line.
  // Booleans only, never the keys.
  useEffect(() => {
    fetch('/api/setup/verify-keys').then(r => r.json())
      .then(d => setVfyKeys(k => ({ ...k, hunter: !!d.hunter, millionverifier: !!d.millionverifier }))).catch(() => {});
  }, []);

  // Gmail connection state for its booster. Health rather than status, so the
  // three states the booster shows are the same three the Review card shows and
  // the two surfaces can never disagree about whether something is set up.
  const [gmail, setGmail] = useState(null);
  useEffect(() => {
    fetch('/api/google/health').then(r => r.json()).then(setGmail).catch(() => {});
  }, []);


  // Auto-run preflight on open so a healthy setup unlocks every section right
  // away. Without this, all sections sit disabled (showing a not-allowed
  // cursor) until the user manually runs preflight — confusing on a system
  // that's already fine. If preflight actually fails, the gate stays up.
  useEffect(() => {
    setPreflight({ running: true });
    window.tjkMutate('/api/setup/preflight', { method: 'POST' })
      .then(r => r.json())
      .then(setPreflight)
      .catch(() => setPreflight({ ok: false, error: 'request failed' }));
  }, []);

  // Staging for "split" sections: the dashboard owns the deterministic picks
  // (seniority + titles, radius + companies, manual certs) and saves them here;
  // the agent reads the same file, generates the rest, and writes suggestion
  // lists back for the UI to render.
  const [stages, setStages] = useState({ roles: {}, companies: {}, certs: {} });
  const loadStages = useCallback(() => {
    ['roles', 'companies', 'certs'].forEach(k =>
      fetch(`/api/setup/stage/${k}`).then(r => r.json())
        .then(d => setStages(s => ({ ...s, [k]: d || {} }))).catch(() => {}));
  }, []);
  useEffect(() => { loadStages(); }, [loadStages]);

  // When the user tabs back from Claude Desktop, re-read everything so changes
  // they ran there appear without a manual browser reload.
  useEffect(() => {
    const onFocus = () => { refresh(); loadStages(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh, loadStages]);

  // While a generative step is pending (the user is running its prompt in Claude
  // Code), poll setup state so the step checks itself off the instant its file
  // lands — no "did it work?" guessing and no manual refresh needed.
  useEffect(() => {
    if (!Object.keys(pendingGen).length) return;
    const t = setInterval(() => {
      fetch('/api/setup/state').then(r => r.json()).then(s => {
        setState(s);
        setPendingGen(p => {
          const next = { ...p }; let changed = false;
          for (const id of Object.keys(next)) {
            // Only auto-clear on an empty→complete transition. If the step was
            // already complete when the handoff started (e.g. re-running a step
            // on a machine that already has the file), leave the prompt up until
            // the user acks it, so it doesn't vanish on the first poll.
            if (s.sections?.[id]?.status === 'complete' && pendingBaseline.current[id] !== 'complete') {
              delete next[id]; changed = true;
            }
          }
          return changed ? next : p;
        });
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(t);
  }, [pendingGen]);
  const saveStage = (key, data) => {
    setStages(s => ({ ...s, [key]: data }));
    if (state?.demo) { toast && toast('Setup is read-only in demo mode', 'warn'); return; }
    window.tjkMutate(`/api/setup/stage/${key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).catch(() => {});
  };

  const sectionStatus = useCallback((id) => {
    if (id === 'preflight') return preflight ? ((preflight.engineOk ?? preflight.ok) ? 'complete' : 'error') : 'empty';
    if (id === 'health')    return health ? (health.ok ? 'complete' : 'error') : 'empty';
    if (pendingGen[id])     return 'pending';
    return state?.sections?.[id]?.status || 'empty';
  }, [state, preflight, health, pendingGen]);

  // Gate the steps on ENGINE readiness only (Node, deps, Playwright, folders).
  // Missing cv.md / profile.yml / portals.yml are non-blocking: they're created
  // in the steps below, so they must not lock those steps. Fall back to .ok for
  // older preflight payloads that predate engineOk.
  const preflightOk = preflight?.engineOk ?? preflight?.ok;
  const gated = (id) => id !== 'preflight' && !preflightOk;

  // canStart: the honest "you can use the product now" bar. Everything past this
  // improves results; none of it unlocks anything.
  const canStart = LP_REQUIRED.every(id => sectionStatus(id) === 'complete');

  // Anchor for the number this log exists to answer: how long someone keeps
  // working through setup AFTER the product was already usable. Logged in an
  // effect rather than in render, and guarded, so it records the moment rather
  // than every re-render that follows it.
  useEffect(() => {
    if (canStart && !readyLogged.current) { readyLogged.current = true; track('ready_shown'); }
  }, [canStart, track]);

  // ── Which step is next ──────────────────────────────────────────────────────
  // The rail shows eleven steps as a flat list with no order to them. A
  // first-time user finished the preflight check and had no idea what to do
  // next, because nothing pointed anywhere: "make going through the onboarding
  // order a little more obvious".
  //
  // Order matters more than completeness here. Preflight gates everything, then
  // the CV step is the only genuinely required one, and only after those does it
  // make sense to suggest the refinements. Evaluation tuning is deliberately last
  // even though it sits mid-rail, because it is the one step that is easier
  // after you have seen the scorer work (see its ifYouSkip copy).
  // Built from LP_SECTIONS rather than from LP_REQUIRED + LP_REFINE, because
  // those two lists deliberately exclude the gate and the verify step, and an
  // order assembled from them silently drops 'preflight' and 'health'. On a
  // fully configured install that left the health check, the only outstanding
  // step, with nothing pointing at it.
  const nextStepId = (() => {
    const rank = { preflight: 0, cv: 1, health: 9, evaluation: 8 };
    const order = [...LP_SECTIONS]
      .map((s, i) => ({ id: s.id, k: rank[s.id] != null ? rank[s.id] : 2 + i / 100 }))
      .sort((a, b) => a.k - b.k)
      .map(s => s.id);
    return order.find(id => sectionStatus(id) !== 'complete') || null;
  })();
  const readiness = (() => {
    const done = LP_REFINE.filter(id => sectionStatus(id) === 'complete').length;
    return { done, total: LP_REFINE.length, pct: Math.round(done / LP_REFINE.length * 100) };
  })();
  const allReady = canStart && readiness.done === readiness.total;

  // ---- actions -------------------------------------------------------------
  const runPreflight = () => {
    setPreflight({ running: true });
    window.tjkMutate('/api/setup/preflight', { method: 'POST' }).then(r => r.json()).then(p => {
      setPreflight(p);
      if (p.ok) toast && toast('Preflight passed', 'success');
      else toast && toast(`Preflight: ${p.failures} issue${p.failures === 1 ? '' : 's'}`, 'warn');
    }).catch(() => { setPreflight({ ok: false, error: 'request failed' }); });
  };

  const runHealth = () => {
    setHealth({ running: true });
    window.tjkMutate('/api/setup/healthcheck', { method: 'POST' }).then(r => r.json()).then(h => {
      setHealth(h);
      toast && toast(h.ok ? 'Health check passed' : 'Health check found issues', h.ok ? 'success' : 'warn');
    }).catch(() => setHealth({ ok: false, output: 'request failed' }));
  };

  const startHandoff = (sectionId, handoffKey) => {
    pendingBaseline.current[sectionId] = state?.sections?.[sectionId]?.status || 'empty';
    window.tjkMutate(`/api/setup/handoff/${handoffKey || sectionId}`, { method: 'POST' })
      .then(r => r.json())
      .then(({ prompt }) => {
        setPendingGen(p => ({ ...p, [sectionId]: prompt }));
        track('handoff_started', { step: sectionId });
        // Only claim "copied" if the clipboard write actually resolved. On http /
        // a LAN IP the clipboard API is unavailable, so the prompt (shown below in
        // the textarea) has to be copied by hand; say that instead of lying.
        const cp = navigator.clipboard?.writeText(prompt);
        if (cp) cp.then(() => toast && toast('Prompt copied. Paste into your Claude Code', 'success'))
                  .catch(() => toast && toast('Prompt ready below. Select it and copy', 'success'));
        else toast && toast('Prompt ready below. Select it and copy', 'success');
      })
      .catch(() => toast && toast('Could not load prompt', 'error'));
  };

  // ── Verify the handoff, do not take the user's word for it ──────────────────
  // This replaced an "✓ I ran it" button that cleared the pending prompt and let
  // the step read as done on the user's say-so alone. A beta tester ran the roles
  // prompt, Claude never wrote data/setup/roles.json, and they advanced anyway
  // (report 2026-07-21) — the UI manufactured confidence that carried them through
  // several later steps.
  //
  // The question "did the agent write the file" is machine-checkable, and we were
  // already polling /api/setup/state every 3s to answer it. So ask the server,
  // and when the artifact is not there, SAY SO and keep the prompt on screen.
  const ackHandoff = (sectionId) => {
    setCheckMsg(m => ({ ...m, [sectionId]: 'checking' }));
    fetch('/api/setup/state').then(r => r.json()).then(s => {
      setState(s);
      loadStages(); // pick up suggestions / detected items the agent wrote back
      const done = s.sections?.[sectionId]?.status === 'complete';
      if (done) {
        setPendingGen(p => { const n = { ...p }; delete n[sectionId]; return n; });
        delete pendingBaseline.current[sectionId];
        setCheckMsg(m => { const n = { ...m }; delete n[sectionId]; return n; });
        track('handoff_verified', { step: sectionId });
        toast && toast('Confirmed. That step is saved', 'success');
      } else {
        // The single most useful signal in the whole log: a handoff the user
        // believed they had run, that produced nothing. Invisible from outside.
        track('handoff_missing', { step: sectionId });
        setCheckMsg(m => ({ ...m, [sectionId]: {
          ok: false,
          // No "Not saved yet." lead-in here: the renderer already supplies it in
          // bold, and having it in both places printed it twice.
          text: 'Nothing has landed on disk for this step, so it is not done. If Claude Code finished and asked you a question instead, answer it and let it run to the end. If it errored, re-copy the prompt and run it again.',
        } }));
      }
    }).catch(() => setCheckMsg(m => ({ ...m, [sectionId]: { ok: false, text: 'Could not reach the dashboard server to check.' } })));
  };

  // Let the user prove the step really is finished and move on anyway. Kept
  // deliberately separate from the check above and worded as an override, so
  // "I am sure" is a conscious act rather than the default path.
  const forceAck = (sectionId) => {
    setPendingGen(p => { const n = { ...p }; delete n[sectionId]; return n; });
    delete pendingBaseline.current[sectionId];
    setCheckMsg(m => { const n = { ...m }; delete n[sectionId]; return n; });
    refresh(); loadStages();
  };

  // Load the merged company list lazily, the first time the user opens the
  // Companies step. It reads a 4000-line file, so it is not worth doing on every
  // Launchpad mount for a step most visits never open.
  const loadTracked = useCallback(() => {
    setTracked(t => (t.loading || t.list.length ? t : { ...t, loading: true }));
    fetch('/api/setup/companies').then(r => r.json())
      .then(d => setTracked(t => ({ ...t, list: Array.isArray(d.companies) ? d.companies : [], loading: false })))
      .catch(() => setTracked(t => ({ ...t, loading: false })));
  }, []);
  useEffect(() => { if (active === 'companies') loadTracked(); }, [active, loadTracked]);

  const toggleTracked = (url, enabled) => {
    setTracked(t => ({ ...t, busy: url }));
    window.tjkMutate('/api/setup/companies/toggle', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ careers_url: url, enabled }),
    }).then(r => r.json()).then(d => {
      if (d.error) { toast && toast(d.error, 'error'); setTracked(t => ({ ...t, busy: null })); return; }
      setTracked(t => ({ ...t, busy: null, list: t.list.map(c => c.careers_url === url ? { ...c, enabled, note: enabled ? null : 'turned off in the dashboard' } : c) }));
    }).catch(() => { toast && toast('Could not update that company', 'error'); setTracked(t => ({ ...t, busy: null })); });
  };

  // ── Reset / restore the scanner config ──────────────────────────────────────
  const loadBackups = useCallback(() => {
    fetch('/api/setup/portals-backups').then(r => r.json())
      .then(d => setReset(s => ({ ...s, backups: Array.isArray(d.backups) ? d.backups : [] })))
      .catch(() => {});
  }, []);

  // Arming shows the real cost first. The counts come from the file itself, not
  // from anything cached, so the number shown is the number about to be replaced.
  const armReset = () => {
    setReset(s => ({ ...s, arming: true, msg: '' }));
    fetch('/api/setup/companies').then(r => r.json()).then(d => {
      const list = Array.isArray(d.companies) ? d.companies : [];
      setReset(s => ({ ...s, counts: {
        companies: list.length,
        disabled: list.filter(c => !c.enabled).length,
        keywords: (state?.values?.configured?.scannerTitles) ?? 0,
      } }));
    }).catch(() => {});
    loadBackups();
  };

  const doReset = () => {
    setReset(s => ({ ...s, busy: true, msg: '' }));
    window.tjkMutate('/api/setup/reset-portals', { method: 'POST' })
      .then(r => r.json()).then(d => {
        if (d.error) { setReset(s => ({ ...s, busy: false, msg: d.error, msgOk: false })); return; }
        setReset(s => ({ ...s, busy: false, arming: false, counts: null, msgOk: true,
          msg: `Replaced. Your previous config was saved as ${d.backup}. You now have ${d.now.companies} companies and ${d.now.keywords} search words.` }));
        loadBackups(); loadTracked(); refresh();
      })
      .catch(() => setReset(s => ({ ...s, busy: false, msg: 'That did not work. Nothing was changed.', msgOk: false })));
  };

  const doRestore = (file) => {
    setReset(s => ({ ...s, busy: true, msg: '' }));
    window.tjkMutate('/api/setup/restore-portals', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file }),
    }).then(r => r.json()).then(d => {
      if (d.error) { setReset(s => ({ ...s, busy: false, msg: d.error, msgOk: false })); return; }
      setReset(s => ({ ...s, busy: false, msgOk: true,
        msg: `Put back. You now have ${d.now.companies} companies and ${d.now.keywords} search words.` }));
      loadBackups(); loadTracked(); refresh();
    }).catch(() => setReset(s => ({ ...s, busy: false, msg: 'That did not work. Nothing was changed.', msgOk: false })));
  };

  // ── 1.7: prove the filter works BEFORE the user invests in tuning it ────────
  const runPreview = () => {
    setPreview({ running: true });
    track('preview_run');
    window.tjkMutate('/api/setup/preview-matches', { method: 'POST' })
      .then(r => r.json())
      .then(d => setPreview(d))
      .catch(() => setPreview({ error: 'Preview failed. Is the dashboard server still running?' }));
  };

  const saveForm = (sectionId) => {
    if (state?.demo) { toast && toast('Setup is read-only in demo mode', 'warn'); return; }
    const payload = {};
    const groups = { identity: 'candidate', comp: 'compensation', location: 'location', outputs: 'outputs', goal: 'goal' };
    const g = groups[sectionId];
    Object.assign(payload, forms[g] || {});
    window.tjkMutate(`/api/setup/save/${sectionId}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(r => r.json()).then(res => {
      if (res.error) { toast && toast(res.error, 'error'); return; }
      if (res.state) { setState(res.state); }
      // Saved values now match the server, so drop their dirty marks — future
      // focus-refreshes should track the server again (e.g. if I edit them in
      // Claude Desktop later).
      for (const key of [...dirty.current]) if (key.startsWith(`${g}.`)) dirty.current.delete(key);
      toast && toast('Saved', 'success');
    }).catch(() => toast && toast('Save failed', 'error'));
  };

  const resetForm = (sectionId) => {
    window.tjkMutate(`/api/setup/reset/${sectionId}`, { method: 'POST' }).then(r => r.json()).then(res => {
      if (res.state) setState(res.state);
      const groups = { identity: 'candidate', comp: 'compensation', location: 'location', outputs: 'outputs', goal: 'goal' };
      const g = groups[sectionId];
      for (const key of [...dirty.current]) if (key.startsWith(`${g}.`)) dirty.current.delete(key);
      setForms(f => ({ ...f, [g]: (res.state?.values?.[g]) || {} }));
      toast && toast('Section reset', 'warn');
    }).catch(() => {});
  };

  const setFormVal = (group, key, val) => {
    dirty.current.add(`${group}.${key}`);                 // protect this field from focus-refresh overwrite
    setForms(f => ({ ...f, [group]: { ...(f[group] || {}), [key]: val } }));
  };


  // Save the user's Anthropic API key (drafts only). The server writes
  // dashboard-web/.env and updates the live process, so it works without a restart.
  const saveApiKey = () => {
    const key = (apiKey.input || '').trim();
    if (!key) { toast && toast('Paste your Anthropic API key first', 'warn'); return; }
    setApiKey(k => ({ ...k, saving: true, msg: '' }));
    window.tjkMutate('/api/setup/anthropic-key', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }),
    }).then(r => r.json()).then(res => {
      if (res.error) { setApiKey(k => ({ ...k, saving: false, msg: res.error })); toast && toast(res.error, 'error'); return; }
      setApiKey({ has: true, input: '', saving: false, msg: 'Saved. Drafts will use the faster API path.' });
      toast && toast('API key saved', 'success');
    }).catch(() => { setApiKey(k => ({ ...k, saving: false, msg: 'Save failed' })); toast && toast('Save failed', 'error'); });
  };

  // Save the optional web-discovery keys (Brave / Muse). Server writes them to
  // dashboard-web/.env; Expand Coverage (discover.mjs) picks them up next run.
  const saveDiscoveryKeys = () => {
    const brave = (discKeys.braveInput || '').trim();
    const muse = (discKeys.museInput || '').trim();
    if (!brave && !muse) { toast && toast('Paste a Brave or Muse key first', 'warn'); return; }
    setDiscKeys(k => ({ ...k, saving: true, msg: '' }));
    window.tjkMutate('/api/setup/discovery-keys', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(brave ? { brave } : {}), ...(muse ? { muse } : {}) }),
    }).then(r => r.json()).then(res => {
      if (res.error) { setDiscKeys(k => ({ ...k, saving: false, msg: res.error })); toast && toast(res.error, 'error'); return; }
      setDiscKeys(k => ({ ...k, brave: !!res.brave, muse: !!res.muse, braveInput: '', museInput: '', saving: false, msg: 'Saved. Expand Coverage will use it on the next run.' }));
      toast && toast('Discovery keys saved', 'success');
    }).catch(() => { setDiscKeys(k => ({ ...k, saving: false, msg: 'Save failed' })); toast && toast('Save failed', 'error'); });
  };

  // Save the contact-verification keys (Hunter / MillionVerifier). Server writes
  // them to dashboard-web/.env; contact finding and the send gate read them next run.
  const saveVerifyKeys = () => {
    const hunter = (vfyKeys.hunterInput || '').trim();
    const millionverifier = (vfyKeys.mvInput || '').trim();
    if (!hunter && !millionverifier) { toast && toast('Paste a Hunter or MillionVerifier key first', 'warn'); return; }
    setVfyKeys(k => ({ ...k, saving: true, msg: '' }));
    window.tjkMutate('/api/setup/verify-keys', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(hunter ? { hunter } : {}), ...(millionverifier ? { millionverifier } : {}) }),
    }).then(r => r.json()).then(res => {
      if (res.error) { setVfyKeys(k => ({ ...k, saving: false, msg: res.error })); toast && toast(res.error, 'error'); return; }
      setVfyKeys(k => ({ ...k, hunter: !!res.hunter, millionverifier: !!res.millionverifier, hunterInput: '', mvInput: '', saving: false, msg: 'Saved. New contacts will be checked from now on.' }));
      toast && toast('Verification keys saved', 'success');
    }).catch(() => { setVfyKeys(k => ({ ...k, saving: false, msg: 'Save failed' })); toast && toast('Save failed', 'error'); });
  };

  if (!state) {
    return <div style={{ padding: 40, color: 'var(--text-mute)', fontFamily: 'var(--mono)', fontSize: 13 }}>Loading setup…</div>;
  }

  const sec = LP_SECTIONS.find(s => s.id === active) || LP_SECTIONS[0];
  const st = sectionStatus(active);

  // ---- panel renderers -----------------------------------------------------
  function renderCv() {
    const sendFile = (file) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onerror = () => toast && toast('Could not read file', 'error');
      reader.onload = () => {
        window.tjkMutate('/api/setup/cv-upload', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, dataBase64: reader.result }),
        }).then(r => r.json()).then(res => {
          if (res.error) { toast && toast(res.error, 'error'); return; }
          pendingBaseline.current.cv = state?.sections?.cv?.status || 'empty';
          setPendingGen(p => ({ ...p, cv: res.prompt }));
          const base = res.seededMaster ? 'Uploaded. Also seeded resume master' : 'Uploaded';
          const cp = navigator.clipboard?.writeText(res.prompt);
          if (cp) cp.then(() => toast && toast(base + '. Prompt copied', 'success'))
                    .catch(() => toast && toast(base + '. Prompt ready below', 'success'));
          else toast && toast(base + '. Prompt ready below', 'success');
        }).catch(() => toast && toast('Upload failed', 'error'));
      };
      reader.readAsDataURL(file);
    };
    return (
      <div>
        <div
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); sendFile(e.dataTransfer.files && e.dataTransfer.files[0]); }}
          style={{ border: '1px dashed var(--border-2)', borderRadius: 'var(--r-card)', padding: '26px 16px', textAlign: 'center', background: 'var(--bg-2)' }}>
          <input id="lp-cv-file" type="file" accept=".docx,.pdf,.md,.txt" style={{ display: 'none' }} onChange={e => sendFile(e.target.files && e.target.files[0])} />
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" style={{ marginBottom: 8 }}>
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 9l5-5 5 5" /><path d="M12 4v12" />
          </svg>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>
            Drag a file here, or <span {...window.tjkPressable(() => document.getElementById('lp-cv-file').click())} style={{ color: 'var(--accent)', cursor: 'pointer' }}>browse your desktop</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 4 }}>.docx, .pdf, .md or .txt · a .docx also seeds your resume master</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, marginTop: 12 }}>
          <button className="btn" onClick={() => startHandoff('cv', 'cv-paste')}>Paste resume text</button>
          <button className="btn" onClick={() => startHandoff('cv', 'cv-linkedin')}>LinkedIn URL</button>
          <button className="btn" onClick={() => startHandoff('cv', 'cv-talk')}>Talk it through</button>
        </div>
        {pendingGen.cv && (
          <div style={{ marginTop: 14, border: '1px solid var(--accent)', borderRadius: 'var(--r-card)', padding: 14, background: 'var(--accent-bg)' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)', marginBottom: 6 }}>One step in Claude Code sets up your whole profile</div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 8, lineHeight: 1.55 }}>The prompt below was copied to your clipboard. Paste it into Claude Code (the same chat you used to start the dashboard) and run it. It reads your resume and drafts your identity, target roles, and your edge, so the steps below fill in for you to review, then you can go straight to the first evaluation. This checks itself off the moment it finishes; you don't have to come back here.</div>
            <textarea readOnly value={pendingGen.cv} rows={4} className="ta" style={{ width: '100%', color: 'var(--text-dim)' }} />
            {lpHandoffCheck("cv")}
          </div>
        )}
        <window.ResumeCadenceCard />
        <window.ResumeStyleCard />
      </div>
    );
  }

  function renderHandoff(section) {
    const prompt = pendingGen[section.id];
    const isDone = sectionStatus(section.id) === 'complete';
    return (
      <div>
        {isDone && !prompt && (
          <div style={{ marginBottom: 12, padding: '8px 12px', borderRadius: 'var(--r-ctl)', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.5 }}>
            <span style={{ color: 'var(--green)', fontWeight: 500 }}>✓ This is set up.</span> Claude Code saved it from your inputs, so nothing more is required here. To see exactly what it set or change it, re-run below, or ask Claude Code in chat to "show me my current {section.label.toLowerCase()}."
          </div>
        )}
        <button className="btn primary" disabled={gated(section.id)} onClick={() => startHandoff(section.id, section.handoff)}>
          {isDone ? `Re-run ${(section.handoffLabel || 'this step').toLowerCase()}` : (section.handoffLabel || 'Hand off to my Claude Code')} ⧉
        </button>
        {prompt && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 6 }}>Copied to your clipboard. Paste it into your Claude Code and let it finish. This checks itself off automatically the moment it saves.</div>
            <textarea readOnly value={prompt} rows={4}
              className="ta" style={{ width: '100%', color: 'var(--text-dim)' }} />
            {lpHandoffCheck(section.id)}
          </div>
        )}
      </div>
    );
  }

  // Shared footer for every pending handoff: a real verification button plus the
  // honest result of the last check. See ackHandoff for why this is not an ack.
  //
  // Plain function returning JSX, called as {lpHandoffCheck(id)}, matching
  // handoffBox/renderRoles above. Do NOT turn this into <LpHandoffCheck /> — a
  // component declared inside the render body gets a fresh identity on every
  // parent render, so React unmounts and remounts the subtree each time and the
  // click handlers land on detached nodes.
  function lpHandoffCheck(id) {
    const c = checkMsg[id];
    return (
      <div style={{ marginTop: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--accent)' }}>⧖ Waiting for Claude Code to finish…</span>
          <button className="btn ghost sm" disabled={c === 'checking'} onClick={() => ackHandoff(id)}>
            {c === 'checking' ? 'Checking…' : 'Check if it saved'}
          </button>
        </div>
        {c && c !== 'checking' && !c.ok && (
          <div style={{ marginTop: 8, padding: '8px 12px', borderRadius: 'var(--r-ctl)', background: 'rgba(234,179,8,0.09)', border: '1px solid rgba(234,179,8,0.3)', fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.55 }}>
            <b style={{ color: 'var(--yellow)' }}>Not saved yet.</b> {c.text}
            <div style={{ marginTop: 7 }}>
              <button className="btn ghost sm" onClick={() => forceAck(id)}>Dismiss anyway</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── The companies you are actually tracking ─────────────────────────────────
  // The panel above this only ever showed companies STAGED for the next merge,
  // so once an employer landed in portals.yml it became invisible and
  // untouchable from the dashboard. The report was blunt: users need to see ALL
  // companies and be able to X them off.
  //
  // "X off" is implemented as OFF, not gone. Disabling keeps the row as a
  // tombstone, which is what stops a dead board being rediscovered and silently
  // re-added, and it keeps any scan tuning and notes attached to it. It is also
  // undoable, which matters much more for a button than for a CLI flag.
  function lpTrackedCompanies() {
    const { list, loading, q, busy } = tracked;
    const shown = list.filter(c => !q || c.name.toLowerCase().includes(q.toLowerCase()));
    const onCount = list.filter(c => c.enabled).length;
    return (
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 4 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 3 }}>
          <div style={LP_SUB}>Companies you are tracking</div>
          {!loading && <span style={{ fontSize: 11, color: 'var(--text-mute)' }}>{onCount} on · {list.length - onCount} off · {list.length} total</span>}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-mute)', marginBottom: 9, lineHeight: 1.5 }}>
          Every scan checks the ones that are on. Turning one off stops it being scanned but keeps it on the list, so nothing re-adds it later and you can turn it back on any time.
        </div>

        {loading ? <div style={{ fontSize: 12, color: 'var(--text-mute)' }}>Loading your list…</div> : list.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--text-mute)' }}>No companies tracked yet. Add some above, then run the merge step.</div>
        ) : (
          <>
            <input id="lp-co-filter" className="inp" aria-label="Filter companies by name" placeholder="Filter by name…" value={q}
              onChange={e => setTracked(t => ({ ...t, q: e.target.value }))} style={{ width: '100%', marginBottom: 8 }} />
            <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4, paddingRight: 4 }}>
              {shown.slice(0, 400).map((co) => (
                <div key={co.careers_url} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 'var(--r-ctl)', border: '1px solid var(--border)', background: co.enabled ? 'var(--panel)' : 'var(--panel-2)', opacity: co.enabled ? 1 : 0.6 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{co.name}</span>
                    {co.note && <span style={{ display: 'block', fontSize: 10.5, color: 'var(--text-mute)' }}>{co.note}</span>}
                  </span>
                  <button className="btn ghost sm" disabled={busy === co.careers_url}
                    onClick={() => toggleTracked(co.careers_url, !co.enabled)}>
                    {busy === co.careers_url ? '…' : co.enabled ? 'Turn off' : 'Turn on'}
                  </button>
                </div>
              ))}
            </div>
            {shown.length > 400 && <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 6 }}>Showing the first 400 of {shown.length}. Use the filter to narrow it down.</div>}
          </>
        )}
      </div>
    );
  }

  // ── What all of this is for ─────────────────────────────────────────────────
  // Setup collects five sections of configuration and never asks what any of it
  // is FOR. That leaves the pieces unrelated to each other, and leaves the
  // product unable to say how the thing you are actually doing is going.
  //
  // Honest caveat for whoever reads this next: unlike everything else added
  // alongside it, this one has no direct user evidence behind it. Nobody asked
  // for it. It comes from the observation that the product had no notion of the
  // user's objective, and it is deliberately three fields and a sentence rather
  // than a feature, because an unvalidated idea should cost little to remove.
  function lpGoalBar() {
    const g = (forms.goal && Object.keys(forms.goal).length ? forms.goal : null)
      || (state?.values?.configured?.goal) || {};
    const filled = !!(g.role || g.comp || g.by);

    if (!goalEditing && !filled) {
      return (
        <div style={{ marginBottom: 12, padding: '10px 12px', borderRadius: 'var(--r-card)', background: 'var(--panel-2)', border: '1px dashed var(--border)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ flex: 1, minWidth: 220, fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.55 }}>
            What are you actually after? One line, and everything below has a point of reference.
          </span>
          <button className="btn sm" onClick={() => setGoalEditing(true)}>Set a goal</button>
        </div>
      );
    }

    if (!goalEditing) {
      return (
        <div style={{ marginBottom: 12, padding: '10px 12px', borderRadius: 'var(--r-card)', background: 'var(--accent-bg)', border: '1px solid rgba(var(--accent-rgb),0.3)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--text)', lineHeight: 1.5 }}>
            <span style={{ color: 'var(--text-mute)', fontSize: 11 }}>Going for</span><br />
            {[g.role, g.comp, g.by && `by ${g.by}`].filter(Boolean).join(' · ')}
          </span>
          <button className="btn ghost sm" onClick={() => setGoalEditing(true)}>Change</button>
        </div>
      );
    }

    return (
      <div style={{ marginBottom: 12, padding: '12px 14px', borderRadius: 'var(--r-card)', background: 'var(--panel-2)', border: '1px solid var(--border)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10 }}>
          <LpField label="The job you want" value={g.role} onChange={v => setFormVal('goal', 'role', v)} placeholder="Director of Operations" hint="Roughly is fine." />
          <LpSelect label="Pay you are aiming for" value={g.comp || ''} options={LP_COMP_STEPS} onChange={v => setFormVal('goal', 'comp', v)} optional />
          <LpField label="By when" value={g.by} onChange={v => setFormVal('goal', 'by', v)} placeholder="March 2027" optional hint="A rough month is enough." />
        </div>
        <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
          <button className="btn primary" disabled={state.demo} onClick={() => { saveForm('goal'); setGoalEditing(false); }}>Save</button>
          <button className="btn ghost sm" onClick={() => setGoalEditing(false)}>Cancel</button>
        </div>
      </div>
    );
  }

  // ── Start the scanner config over ───────────────────────────────────────────
  // The most destructive button in the product, so it is built to be undone. It
  // sits behind a disclosure rather than in the open, states the cost in real
  // numbers BEFORE it is pressed rather than after, and every backup it has ever
  // taken is listed right underneath with a restore button.
  //
  // Someone reaching for this has just discovered their setup produces nothing.
  // A confirm dialog reading "are you sure?" would be worse than useless to them:
  // they do not know what they are about to lose, which is the actual question.
  function lpResetPortals() {
    const r = reset;
    return (
      <details style={{ marginTop: 4, borderTop: '1px solid var(--border)', paddingTop: 12 }}
        onToggle={e => { if (e.target.open) loadBackups(); }}>
        <summary style={{ fontSize: 12, color: 'var(--text-mute)', cursor: 'pointer' }}>Start this config over</summary>

        <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.6 }}>
          Replaces your companies, job-title keywords and location rules with the ones a new install gets.
          Useful if setup left you with a config that finds nothing and you would rather begin again than unpick it.
          {r.counts && (
            <div style={{ marginTop: 8, padding: '8px 12px', borderRadius: 'var(--r-ctl)', background: 'rgba(234,179,8,0.09)', border: '1px solid rgba(234,179,8,0.3)', color: 'var(--text)' }}>
              You would be replacing <b>{r.counts.companies} companies</b> ({r.counts.disabled} of them switched off) and <b>{r.counts.keywords} search words</b>.
              A copy is saved first, and you can put it back from the list below.
            </div>
          )}
        </div>

        <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {!r.arming
            ? <button className="btn" onClick={armReset}>Start over…</button>
            : <>
                <button className="btn danger" disabled={r.busy} onClick={doReset}>{r.busy ? 'Replacing…' : 'Yes, replace it'}</button>
                <button className="btn ghost sm" onClick={() => setReset(s => ({ ...s, arming: false }))}>Cancel</button>
              </>}
        </div>

        {r.msg && <div style={{ marginTop: 9, fontSize: 12, color: r.msgOk ? 'var(--green)' : 'var(--red)', lineHeight: 1.55 }}>{r.msg}</div>}

        {r.backups.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <div style={LP_SUB}>Saved copies</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 180, overflowY: 'auto' }}>
              {r.backups.map(b => (
                <div key={b.file} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 'var(--r-ctl)' }}>
                  <span className="mono" style={{ flex: 1, minWidth: 0, fontSize: 10.5, color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.file}</span>
                  <button className="btn ghost sm" disabled={r.busy} onClick={() => doRestore(b.file)}>Put this back</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </details>
    );
  }

  // ── "What do I do now?" ─────────────────────────────────────────────────────
  // Finishing a step used to leave the user on a completed panel with no
  // indication that anything followed it. The specific report was about the step
  // after the preflight check: the next move was not obvious at all, and nothing
  // on screen named it. Every finished step now hands off to the next one by
  // name, so the rail's ordering is stated rather than left to be inferred.
  function lpNextStepFooter(currentId) {
    if (!nextStepId || nextStepId === currentId) return null;
    const next = LP_SECTIONS.find(s => s.id === nextStepId);
    if (!next) return null;
    const done = sectionStatus(currentId) === 'complete';
    return (
      <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>
          {done ? 'Done here. Next up:' : 'When you are finished here, go to:'}
        </span>
        <button className={done ? 'btn primary' : 'btn'} onClick={() => selectStep(next.id)}>
          {next.label} →
        </button>
      </div>
    );
  }

  // One work-mode row: a toggle, and the setting that only matters once it is on.
  function lpWorkMode(key, label, blurb, c, detail) {
    const on = !!c[key];
    return (
      <div style={{ border: `1px solid ${on ? 'var(--green)' : 'var(--border)'}`, background: on ? 'rgba(34,197,94,0.06)' : 'var(--panel)', borderRadius: 'var(--r-ctl)', padding: '10px 12px' }}>
        <button onClick={() => setFormVal('location', key, on ? '' : 'yes')}
          style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', width: '100%' }}>
          <LpCheck on={on} />
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontSize: 13, color: on ? 'var(--green)' : 'var(--text)' }}>{label}</span>
            <span style={{ display: 'block', fontSize: 11, color: 'var(--text-mute)' }}>{blurb}</span>
          </span>
        </button>
        {on && <div style={{ marginTop: 10 }}>{detail}</div>}
      </div>
    );
  }

  // ── Titles vs search keywords ───────────────────────────────────────────────
  // These are two different quantities and they used to share one label, so a
  // user who picked 8 titles saw a "23" beside them with no way to see the 23.
  // That reads as a broken counter, and a tester said so plainly: they could not
  // trust the mechanism because the numbers did not tie off.
  //
  // The reported fix was "show all 23 titles". Doing that literally would be
  // worse: the generated entries are keyword FRAGMENTS, not titles — the
  // abbreviations and variant spellings employers use for the same job — and a
  // list of fragments where someone expects job titles reads as more confusing,
  // not less. So state the RELATIONSHIP, and put the fragments one click away
  // for anyone who wants to check the arithmetic.
  function lpKeywordRow(pickedCount, keywordCount, keywords) {
    if (keywordCount == null) return null;
    const list = Array.isArray(keywords) ? keywords : [];
    const generated = pickedCount > 0 && keywordCount !== pickedCount;
    return (
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.5 }}>
            {generated
              ? <>Your <b style={{ color: 'var(--text)' }}>{pickedCount}</b> {pickedCount === 1 ? 'title' : 'titles'} became <b style={{ color: 'var(--text)' }}>{keywordCount}</b> search {keywordCount === 1 ? 'word' : 'words'}</>
              : <>Search words the scanner looks for</>}
          </span>
          <span className="mono" style={{ fontSize: 18, color: 'var(--accent)' }}>{keywordCount}</span>
        </div>
        {generated && (
          <div style={{ fontSize: 11, color: 'var(--text-mute)', marginTop: 4, lineHeight: 1.5 }}>
            One job goes by several names, so each title you picked is expanded into the wordings employers actually post. That is why this number is bigger.
          </div>
        )}
        {list.length > 0 && (
          <details style={{ marginTop: 8 }}>
            <summary style={{ fontSize: 11, color: 'var(--accent)', cursor: 'pointer' }}>See the {list.length} search {list.length === 1 ? 'word' : 'words'}</summary>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
              {list.map((k, i) => (
                <span key={i} className="mono" style={{ fontSize: 11, padding: '2px 6px', borderRadius: 999, background: 'var(--panel-2)', border: '1px solid var(--border)', color: 'var(--text-dim)' }}>{k}</span>
              ))}
            </div>
          </details>
        )}
      </div>
    );
  }

  // ── Filter preview ──────────────────────────────────────────────────────────
  // The feedback loop that setup never had. Samples live postings through the
  // user's CURRENT filter and reports what would survive it, so a filter that
  // matches nothing is discovered in seconds instead of after an hour of tuning.
  function lpPreview() {
    const p = preview;
    return (
      <div style={{ marginTop: 4, padding: '10px 12px', borderRadius: 'var(--r-card)', background: 'var(--panel-2)', border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" disabled={p?.running} onClick={runPreview}>
            {p?.running ? 'Checking live postings…' : 'Preview what this finds'}
          </button>
          <span style={{ fontSize: 11, color: 'var(--text-mute)' }}>Free. Reads a sample of real job boards, no AI involved.</span>
        </div>

        {p && !p.running && p.error && (
          <div style={{ marginTop: 9, fontSize: 12, color: 'var(--red)' }}>{p.error}</div>
        )}

        {p && !p.running && !p.error && (
          <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.6 }}>
            {p.seen === 0 ? (
              <div>
                <b style={{ color: 'var(--yellow)' }}>Could not read any postings.</b> {p.reachedCompanies === 0
                  ? 'None of the sampled job boards responded. That is usually a network issue rather than a filter problem, so try again in a moment.'
                  : 'The boards responded but had no open postings in the sample.'}
              </div>
            ) : p.matched === 0 ? (
              // Coverage-aware wording. A thin sample can show zero matches simply
              // because it happened to pick companies the user does not target, so
              // it must not hand out confident "your filter is broken" advice. Only
              // once the sample covers a meaningful share of the list does a zero
              // become a statement about the filter rather than about the sample.
              (() => {
                const thin = p.totalCompanies > 0 && (p.sampledCompanies / p.totalCompanies) < 0.25;
                return thin ? (
                  <div>
                    <b style={{ color: 'var(--text)' }}>No matches in this sample.</b> It covered {p.sampledCompanies} of your {p.totalCompanies} tracked companies, which is too few to judge your filter. If those happened to be employers you do not target, this is expected.
                    <div style={{ marginTop: 5 }}>The number worth watching: your title filter dropped <b>{p.titleBlocked} of {p.seen}</b> postings, location dropped {p.geoBlocked}. On a narrow, well-tuned filter that is normal. On a brand-new setup it usually means the titles are too specific.</div>
                  </div>
                ) : (
                  <div>
                    <b style={{ color: 'var(--yellow)' }}>Nothing matches right now.</b> Out of {p.seen} live postings sampled, your title filter dropped {p.titleBlocked} and your location rules dropped {p.geoBlocked}.
                    {p.titleBlocked > p.geoBlocked
                      ? ' Most of the loss is on titles, so widen those first: add the other names employers use for your role.'
                      : ' Most of the loss is on location, so check your commute radius and work-mode settings.'}
                  </div>
                );
              })()
            ) : (
              <div>
                <b style={{ color: 'var(--green)' }}>{p.matched} of {p.seen} sampled postings match.</b> Your title filter dropped {p.titleBlocked}, location dropped {p.geoBlocked}.
              </div>
            )}
            <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-mute)' }}>
              Sampled {p.sampledCompanies} of your {p.totalCompanies} tracked companies{p.reachedCompanies < p.sampledCompanies ? ` (${p.reachedCompanies} responded)` : ''}. A real scan covers all of them, so treat this as a direction check, not a forecast.
            </div>
            {p.examples?.length > 0 && (
              <div style={{ marginTop: 9 }}>
                <div style={{ fontSize: 11, color: 'var(--text-mute)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 5 }}>Examples that got through</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {p.examples.slice(0, 6).map((e, i) => (
                    <div key={i} style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                      <span style={{ color: 'var(--text)' }}>{e.title}</span>
                      <span style={{ color: 'var(--text-mute)' }}> · {e.company}{e.location ? ` · ${e.location}` : ''}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  function handoffBox(id) {
    if (!pendingGen[id]) return null;
    return (
      <div style={{ marginTop: 6 }}>
        <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 6 }}>Copied to your clipboard. Paste it into your Claude Code and let it finish. This checks itself off automatically the moment it saves.</div>
        <textarea readOnly value={pendingGen[id]} rows={4} className="ta" style={{ width: '100%', color: 'var(--text-dim)' }} />
        {lpHandoffCheck(id)}
      </div>
    );
  }

  function renderRoles() {
    const SENIORITY = ['Manager', 'Director', 'Senior Director', 'VP', 'Head of'];
    const r = (stages.roles && typeof stages.roles === 'object') ? stages.roles : {};
    const seniority = (Array.isArray(r.seniority) ? r.seniority : []).filter(s => typeof s === 'string');
    const titles = (Array.isArray(r.titles) ? r.titles : []).filter(t => typeof t === 'string');
    const suggestions = (Array.isArray(r.suggestions) ? r.suggestions : []).filter(s => s && typeof s === 'object' && s.title);
    const cfg = (state && state.values && state.values.configured) || {};
    const scannerTitles = cfg.scannerTitles != null ? cfg.scannerTitles : titles.length;
    const toggleSen = (s) => saveStage('roles', { ...r, seniority: seniority.includes(s) ? seniority.filter(x => x !== s) : [...seniority, s] });
    const addTitle = () => {
      const el = document.getElementById('lp-role-input'); const v = (el.value || '').trim();
      if (v && !titles.includes(v)) saveStage('roles', { ...r, titles: [...titles, v] });
      el.value = '';
    };
    const removeTitle = (t) => saveStage('roles', { ...r, titles: titles.filter(x => x !== t) });
    const toggleSug = (t) => saveStage('roles', { ...r, titles: titles.includes(t) ? titles.filter(x => x !== t) : [...titles, t] });
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <LpLegend />
        <div>
          <div style={LP_SUB}>Seniority</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SENIORITY.map(s => <button key={s} onClick={() => toggleSen(s)} style={lpPillStyle(seniority.includes(s))}>{s}</button>)}
          </div>
        </div>
        <div>
          <div style={LP_SUB}>Your titles</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input id="lp-role-input" className="inp" aria-label="Add a target role" placeholder="e.g. Director of Customer Support" style={{ flex: 1 }} onKeyDown={e => { if (e.key === 'Enter') addTitle(); }} />
            <button className="btn" onClick={addTitle}>Add title</button>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {titles.length ? titles.map(t => (
              <span key={t} style={lpChipStyle()}>{t}<button type="button" aria-label={`Remove ${t}`} onClick={() => removeTitle(t)} style={{ cursor: 'pointer', marginLeft: 6, background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit' }}>×</button></span>
            )) : <span style={{ fontSize: 12, color: 'var(--text-mute)' }}>No titles yet.</span>}
          </div>
        </div>
        <div>
          <div style={{ ...LP_SUB, color: 'var(--green)' }}>Suggested from your resume. Tap to include</div>
          {suggestions.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {suggestions.map((s, i) => {
                const on = titles.includes(s.title);
                return (
                  <button key={i} onClick={() => toggleSug(s.title)} style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', border: `1px solid ${on ? 'var(--green)' : 'var(--border)'}`, background: on ? 'rgba(34,197,94,0.10)' : 'var(--panel)', borderRadius: 'var(--r-ctl)', padding: '8px 10px', cursor: 'pointer' }}>
                    <LpCheck on={on} />
                    <span style={{ flex: 1 }}>
                      <span style={{ display: 'block', fontSize: 13, color: on ? 'var(--green)' : 'var(--text)' }}>{s.title}</span>
                      {s.why && <span style={{ display: 'block', fontSize: 11, color: 'var(--text-mute)' }}>{s.why}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : <div style={{ fontSize: 12, color: 'var(--text-mute)' }}>Run the generate step below. Claude Code will suggest adjacent roles here.</div>}
        </div>
        {lpKeywordRow(titles.length, scannerTitles, cfg.scannerKeywords)}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn primary" disabled={gated('roles')} onClick={() => startHandoff('roles', 'roles')}>Generate roles + scanner config ⧉</button>
          <span style={{ fontSize: 11, color: 'var(--text-mute)' }}>Saves your picks, then Claude Code builds the title filters, queries, and suggestions.</span>
        </div>
        {handoffBox('roles')}
        {lpPreview()}
      </div>
    );
  }

  function renderCompanies() {
    const c = (stages.companies && typeof stages.companies === 'object') ? stages.companies : {};
    const radius = (typeof c.radiusMiles === 'number' && !isNaN(c.radiusMiles)) ? c.radiusMiles : 50;
    const picks = (Array.isArray(c.picks) ? c.picks : []).filter(x => typeof x === 'string');
    const suggestions = (Array.isArray(c.suggestions) ? c.suggestions : []).filter(s => s && typeof s === 'object' && s.name);
    const addCompany = () => {
      const el = document.getElementById('lp-co-input'); const v = (el.value || '').trim();
      if (v && !picks.includes(v)) saveStage('companies', { ...c, picks: [...picks, v] });
      el.value = '';
    };
    const removePick = (n) => saveStage('companies', { ...c, picks: picks.filter(x => x !== n) });
    const toggleSug = (n) => saveStage('companies', { ...c, picks: picks.includes(n) ? picks.filter(x => x !== n) : [...picks, n] });
    const badge = (api) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap', background: api ? 'rgba(34,197,94,0.14)' : 'rgba(245,158,11,0.14)', color: api ? 'var(--green)' : 'var(--orange)' }}><LpIcon name={api ? 'bolt' : 'globe'} size={11} />{api ? 'free' : 'web'}</span>
    );
    const sugRow = (s, i) => {
      const on = picks.includes(s.name);
      return (
        <button key={i} onClick={() => toggleSug(s.name)} style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', border: `1px solid ${on ? 'var(--green)' : 'var(--border)'}`, background: on ? 'rgba(34,197,94,0.10)' : 'var(--panel)', borderRadius: 'var(--r-ctl)', padding: '8px 10px', cursor: 'pointer' }}>
          <LpCheck on={on} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 13, color: on ? 'var(--green)' : 'var(--text)' }}>{s.name}</span>
            {s.meta && <span style={{ display: 'block', fontSize: 11, color: 'var(--text-mute)' }}>{s.meta}</span>}
          </span>
          {badge(s.api)}
        </button>
      );
    };
    const local = suggestions.filter(s => s.kind === 'local');
    const industry = suggestions.filter(s => s.kind !== 'local');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <LpLegend />
        <div style={{ fontSize: 12, color: 'var(--text-mute)' }}>A broad starter set of 123 employers ships by default, spread across 15 industries. It is a starting point, not a list picked for you, so expect to replace most of it. Add your own below, or pick from Claude Code's suggestions.</div>
        <div style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.5, padding: '8px 10px', borderRadius: 'var(--r-ctl)', background: 'var(--panel-2)', border: '1px solid var(--border)' }}>💡 Tip: add a few companies you already care about <i>before</i> you run the suggestions. Claude Code uses them to tune what it recommends, so you'll get sharper local and industry matches.</div>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={LP_SUB}>Commute radius</div>
          <input type="number" min="5" max="200" step="5" className="inp" value={radius} style={{ width: 90 }} onChange={e => saveStage('companies', { ...c, radiusMiles: parseInt(e.target.value || '0', 10) })} />
          <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>miles from home (for local suggestions)</span>
        </div>
        <div>
          <div style={LP_SUB}>Add your own</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input id="lp-co-input" className="inp" aria-label="Add a company" placeholder="Company name" style={{ flex: 1 }} onKeyDown={e => { if (e.key === 'Enter') addCompany(); }} />
            <button className="btn" onClick={addCompany}>Add</button>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {picks.length ? picks.map(n => <span key={n} style={lpChipStyle()}>{n}<button type="button" aria-label={`Remove ${n}`} onClick={() => removePick(n)} style={{ cursor: 'pointer', marginLeft: 6, background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit' }}>×</button></span>)
              : <span style={{ fontSize: 12, color: 'var(--text-mute)' }}>None added yet.</span>}
          </div>
        </div>
        {(local.length > 0 || industry.length > 0) ? (
          <>
            {local.length > 0 && <div><div style={{ ...LP_SUB, color: 'var(--green)' }}>Near you</div><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{local.map(sugRow)}</div></div>}
            {industry.length > 0 && <div><div style={{ ...LP_SUB, color: 'var(--green)' }}>By industry</div><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{industry.map(sugRow)}</div></div>}
            <div style={{ fontSize: 11, color: 'var(--text-mute)' }}><span style={{ color: 'var(--green)' }}>free</span> = zero-token ATS API scan · <span style={{ color: 'var(--orange)' }}>web</span> = website search (costs tokens)</div>
          </>
        ) : <div style={{ fontSize: 12, color: 'var(--text-mute)' }}>Run the step below. Claude Code will suggest local-by-radius and by-industry companies here.</div>}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>Companies you've selected to add</span>
          <span className="mono" style={{ fontSize: 18, color: 'var(--accent)' }}>{picks.length}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn primary" disabled={gated('companies')} onClick={() => startHandoff('companies', 'companies')}>Suggest + merge companies ⧉</button>
          <span style={{ fontSize: 11, color: 'var(--text-mute)' }}>Claude Code resolves careers pages and merges picks without disturbing learned tuning.</span>
        </div>
        {handoffBox('companies')}
        {lpTrackedCompanies()}
        {lpPreview()}
        {lpResetPortals()}
      </div>
    );
  }

  function renderForm(section) {
    if (section.id === 'identity') {
      const c = forms.candidate || {};
      const cert = stages.certs || {};
      const items = cert.items || [];
      const detected = cert.detected || [];
      const hasItem = (name) => items.some(it => it.name === name);
      // Certificate number, issue date and expiry are here because application
      // forms ask for all three and there was nowhere to keep them, so they got
      // looked up by hand every time. They live in config/profile.yml, which is
      // gitignored user-layer config and never shipped.
      const addCert = () => {
        const g = (id) => (document.getElementById(id)?.value || '').trim();
        const nm = g('lp-cert-name'); if (!nm) return;
        saveStage('certs', { ...cert, items: [...items, {
          name: nm,
          org: g('lp-cert-org'),
          number: g('lp-cert-number'),
          issued: g('lp-cert-issued'),
          expires: g('lp-cert-expires'),
        }] });
        for (const id of ['lp-cert-name', 'lp-cert-org', 'lp-cert-number', 'lp-cert-issued', 'lp-cert-expires']) {
          const el = document.getElementById(id); if (el) el.value = '';
        }
      };
      const removeCert = (i) => saveStage('certs', { ...cert, items: items.filter((_, j) => j !== i) });
      const toggleDetected = (d) => hasItem(d.name)
        ? saveStage('certs', { ...cert, items: items.filter(it => it.name !== d.name) })
        : saveStage('certs', { ...cert, items: [...items, { name: d.name, org: d.issuer || '' }] });
      const linkRow = (icon, label, key, placeholder, optional) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 18, display: 'inline-flex', justifyContent: 'center', color: key === 'portfolio_url' ? 'var(--accent)' : 'var(--text-dim)' }}><LpIcon name={icon} size={16} /></span>
          <span style={{ width: 150, flexShrink: 0, fontSize: 12, color: key === 'portfolio_url' ? 'var(--accent)' : 'var(--text)' }}>{label}{optional ? <span style={{ color: 'var(--text-mute)', fontSize: 11 }}> optional</span> : null}</span>
          <input className="inp" style={{ flex: 1 }} value={c[key] || ''} aria-label={placeholder} placeholder={placeholder} onChange={e => setFormVal('candidate', key, e.target.value)} />
        </div>
      );
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 10 }}>
            <LpField label="Full name" value={c.full_name} onChange={v => setFormVal('candidate', 'full_name', v)} />
            <LpField label="Email" value={c.email} onChange={v => setFormVal('candidate', 'email', v)} />
            <LpField label="Phone" value={c.phone} onChange={v => setFormVal('candidate', 'phone', v)} optional />
            <LpField label="Home base" value={c.location} onChange={v => setFormVal('candidate', 'location', v)} placeholder="City, ST" />
          </div>
          <div>
            <div style={LP_SUB}>Links</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {linkRow('globe', 'Portfolio / website', 'portfolio_url', 'https://yourname.com')}
              {linkRow('linkedin', 'LinkedIn', 'linkedin', 'linkedin.com/in/…')}
              {linkRow('github', 'GitHub', 'github', 'github.com/…', true)}
              {linkRow('x', 'X / Twitter', 'twitter', 'x.com/…', true)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn primary" disabled={gated('identity') || state.demo} onClick={() => saveForm('identity')}>Save</button>
            <button className="btn ghost sm" onClick={() => resetForm('identity')}>Reset</button>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <LpLegend />
            <div style={LP_SUB}>Certifications &amp; coursework</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input id="lp-cert-name" className="inp" aria-label="Certification or course name" placeholder="Certification or course" style={{ flex: 2 }} />
              <input id="lp-cert-org" className="inp" aria-label="Issuer" placeholder="Issuer" style={{ flex: 1, minWidth: 0 }} />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input id="lp-cert-number" className="inp" aria-label="Certificate number" placeholder="Certificate number (optional)" style={{ flex: 2 }} />
              <input id="lp-cert-issued" className="inp" aria-label="Issued date" placeholder="Issued (MM/YYYY)" style={{ flex: 1, minWidth: 0 }} />
              <input id="lp-cert-expires" className="inp" aria-label="Expiry date" placeholder="Expires (MM/YYYY)" style={{ flex: 1, minWidth: 0 }} />
              <button className="btn" onClick={addCert}>Add</button>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-mute)' }}>
              Application forms ask for the number and dates, so keeping them here means a copy button instead of a hunt. They stay in your own config on this machine.
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {items.length ? items.map((it, i) => (
                <span key={i} style={lpChipStyle()}>
                  {it.name}{it.org ? ` · ${it.org}` : ''}
                  {it.expires ? <span style={{ color: 'var(--text-mute)' }}> · exp {it.expires}</span> : null}
                  <button type="button" aria-label="Remove" onClick={() => removeCert(i)} style={{ cursor: 'pointer', marginLeft: 6, background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit' }}>×</button>
                </span>
              )) : <span style={{ fontSize: 12, color: 'var(--text-mute)' }}>No certifications added.</span>}
            </div>
            <div style={{ ...LP_SUB, color: 'var(--green)' }}>Detected from your resume. Tap to keep</div>
            {detected.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {detected.map((d, i) => {
                  const on = hasItem(d.name);
                  return (
                    <button key={i} onClick={() => toggleDetected(d)} style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', border: `1px solid ${on ? 'var(--green)' : 'var(--border)'}`, background: on ? 'rgba(34,197,94,0.10)' : 'var(--panel)', borderRadius: 'var(--r-ctl)', padding: '8px 10px', cursor: 'pointer' }}>
                      <LpCheck on={on} />
                      <span style={{ flex: 1 }}><span style={{ display: 'block', fontSize: 13, color: on ? 'var(--green)' : 'var(--text)' }}>{d.name}</span>{d.issuer && <span style={{ display: 'block', fontSize: 11, color: 'var(--text-mute)' }}>{d.issuer}</span>}</span>
                    </button>
                  );
                })}
              </div>
            ) : <div style={{ fontSize: 12, color: 'var(--text-mute)' }}>Run detect. Claude Code will list certifications from your resume here.</div>}
            <div><button className="btn" disabled={gated('identity')} onClick={() => startHandoff('identity', 'identity-certs')}>Detect certifications from resume ⧉</button></div>
            {handoffBox('identity')}
          </div>
        </div>
      );
    }
    if (section.id === 'comp') {
      const c = forms.compensation || {};
      // "$160K-210K" -> { min:'$160K', max:'$210K' }. Tolerates an en dash, "to",
      // and a max written without its own currency mark, which is how people
      // actually type a band.
      const compBand = (() => {
        const raw = String(c.target_range || '').trim();
        if (!raw) return { min: '', max: '' };
        const parts = raw.split(/\s*(?:-|–|—|to)\s*/i).filter(Boolean);
        const norm = (s) => {
          const n = (s || '').match(/(\d+)/);
          return n ? `$${n[1]}K` : '';
        };
        return { min: norm(parts[0]), max: norm(parts[1]) };
      })();
      const setCompBand = (min, max) =>
        setFormVal('compensation', 'target_range', min && max ? `${min}-${max}` : (min || max || ''));
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Two numbers with dropdowns, not a free-text band plus a separate
              minimum. The old form asked for a range like "$160K-210K" and then
              asked for a minimum again, so the same number was typed twice in
              two different formats. The stored shape is unchanged: target_range
              is still written as one string, because modes/cheat-sheet.md and the
              setup state both read it. The min and max are parsed back out of it
              on load, so nothing downstream has to know this changed. */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10 }}>
            <LpSelect label="Target minimum" value={compBand.min} options={LP_COMP_STEPS}
              onChange={v => setCompBand(v, compBand.max)} hint="The bottom of the band you are aiming for." />
            <LpSelect label="Target maximum" value={compBand.max} options={LP_COMP_STEPS}
              onChange={v => setCompBand(compBand.min, v)} hint="The top of that band." />
            <LpSelect label="Walk-away" value={c.minimum || ''} options={LP_COMP_STEPS}
              onChange={v => setFormVal('compensation', 'minimum', v)}
              hint="Different from the target minimum: this is the number you would turn down, and it flags roles that can never pay enough." optional />
            <LpField label="Currency" value={c.currency} onChange={v => setFormVal('compensation', 'currency', v)} placeholder="USD" hint="Example: USD" />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn primary" disabled={state.demo} onClick={() => saveForm('comp')}>Save</button>
            <button className="btn ghost sm" onClick={() => resetForm('comp')}>Reset</button>
          </div>
        </div>
      );
    }
    if (section.id === 'location') {
      const c = forms.location || {};
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 10 }}>
            <LpField label="City" value={c.city} onChange={v => setFormVal('location', 'city', v)} placeholder="City, ST" />
            <LpSelect label="Country" value={c.country} onChange={v => setFormVal('location', 'country', v)} options={COUNTRY_OPTIONS} />
            <LpSelect label="Timezone" value={c.timezone} onChange={v => setFormVal('location', 'timezone', v)} options={TZ_OPTIONS} />
            <LpSelect label="Visa status" value={c.visa_status} onChange={v => setFormVal('location', 'visa_status', v)} options={VISA_OPTIONS} optional />
          </div>

          {/* ── The three ways a job can be located ───────────────────────────
              Previously the only way to say any of this was to answer the
              geocode prompt's questions in chat, every time. Captured here it
              becomes config the handoff reads.

              Three amendments to how this was reported, each deliberate:

              Hybrid gets its OWN commute number rather than inheriting the
              on-site one. Hybrid ranges from three days a week to one a month,
              so collapsing it into the on-site radius silently drops roles that
              are genuinely reachable, which is the same complaint in reverse.

              Remote is scoped, not "anywhere in the world". Most remote postings
              are country-restricted and many are state-restricted, so an
              unscoped remote surfaces roles that cannot legally be taken.

              "Never work in" stays. The radius argument only retires it for
              on-site; it is a hard exclusion that still bites on hybrid and
              regional-remote roles. */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div style={LP_SUB}>How you are willing to work</div>
            <div style={{ fontSize: 11, color: 'var(--text-mute)', marginBottom: 9, lineHeight: 1.5 }}>
              Tick everything you would accept. The scanner drops postings that match none of them.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {lpWorkMode('onsite_ok', 'In office', 'You go in every day.', c, (
                <LpSelect label="Furthest you would commute" value={c.commute_minutes || ''} options={LP_COMMUTE_STEPS}
                  onChange={v => setFormVal('location', 'commute_minutes', v)} hint="One way, door to door." />
              ))}
              {lpWorkMode('hybrid_ok', 'Hybrid', 'Some days in the office, some at home.', c, (
                <LpSelect label="Furthest you would commute" value={c.hybrid_commute_minutes || ''} options={LP_COMMUTE_STEPS}
                  onChange={v => setFormVal('location', 'hybrid_commute_minutes', v)} hint="Usually further than for a daily commute, because you do it less often." />
              ))}
              {lpWorkMode('remote_ok', 'Remote', 'You work from home.', c, (
                <LpSelect label="Where the employer can be" value={c.remote_scope || ''} options={LP_REMOTE_SCOPES}
                  onChange={v => setFormVal('location', 'remote_scope', v)} hint="Most remote jobs still require you to live in a particular country or state." />
              ))}
            </div>
            <div style={{ marginTop: 12 }}>
              <LpField label="Never work in" value={c.never_work_in} onChange={v => setFormVal('location', 'never_work_in', v)}
                placeholder="Denver, Phoenix" optional
                hint="Places you would turn down whatever the job. Applies to office and hybrid roles, and to remote roles tied to a location." />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn primary" disabled={state.demo} onClick={() => saveForm('location')}>Save</button>
            <button className="btn" onClick={() => startHandoff('location', 'location')}>Build geo filter (remote/onsite rules) ⧉</button>
            <button className="btn ghost sm" onClick={() => resetForm('location')}>Reset</button>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-mute)', lineHeight: 1.5 }}>"Build geo filter" first asks whether you want remote, hybrid, or on-site roles (and any cities you'd rule out), then sets your scanner's location rules. It won't assume your preferences.</div>
          {pendingGen.location && (
            <textarea readOnly value={pendingGen.location} rows={3}
              className="ta" style={{ width: '100%', color: 'var(--text-dim)' }} />
          )}
        </div>
      );
    }
    if (section.id === 'outputs') {
      const c = forms.outputs || {};
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ padding: '8px 12px', borderRadius: 'var(--r-ctl)', background: 'var(--panel-2)', border: '1px solid var(--border)', fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.55 }}>
            This is where trajecktory saves the files it generates for you: every <b>tailored resume</b> (when you apply to a role) lands in the resume folder, and every <b>interview-prep note</b> lands in the prep folder. Check these folders after you apply or prep for an interview, that is where your documents are. <b>You can leave these as they are;</b> they default to your Documents folder (<span className="mono">Documents\trajecktory resumes</span> and <span className="mono">Documents\trajecktory interview prep</span>) and are created automatically. Only change them if you want the files somewhere specific.
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 10 }}>
            <LpField label="Resume output folder" value={c.resume_dir} onChange={v => setFormVal('outputs', 'resume_dir', v)} placeholder="output" />
            <LpField label="Interview-prep folder" value={c.interview_prep_dir} onChange={v => setFormVal('outputs', 'interview_prep_dir', v)} placeholder="interview-prep" />
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-mute)' }}>Company reports always stay in <span className="mono">reports/</span> so the dashboard can read them.</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn primary" disabled={state.demo} onClick={() => saveForm('outputs')}>Save</button>
            <button className="btn ghost sm" onClick={() => resetForm('outputs')}>Reset</button>
          </div>
        </div>
      );
    }
    return null;
  }

  function renderAction(section) {
    if (section.id === 'preflight') {
      return (
        <div>
          <button className="btn primary" onClick={runPreflight}>{preflight?.running ? 'Checking…' : 'Run preflight check'}</button>
          {preflight && !preflight.running && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {(preflight.checks || []).map((c, i) => {
                const tone = c.pass ? 'var(--green)' : (c.blocking ? 'var(--red)' : 'var(--orange)');
                const mark = c.pass ? '✓' : (c.blocking ? '✕' : '○');
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13 }}>
                    <span className="mono" style={{ color: tone }}>{mark}</span>
                    <span style={{ flex: 1 }}>
                      <span style={{ color: 'var(--text)' }}>{c.label}</span>
                      {!c.pass && c.blocking && (c.fix || []).map((f, j) => (
                        <span key={j} style={{ display: 'block', color: 'var(--text-mute)', fontSize: 12, fontFamily: 'var(--mono)' }}>→ {f}</span>
                      ))}
                      {!c.pass && !c.blocking && (
                        <span style={{ display: 'block', color: 'var(--text-mute)', fontSize: 12 }}>You'll add this in the steps below.</span>
                      )}
                    </span>
                  </div>
                );
              })}
              {(preflight.hint || preflight.error || preflight.code != null || preflight.stderr || preflight.command) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {preflight.hint && <div style={{ color: 'var(--red)', fontSize: 13 }}>{preflight.hint}</div>}
                  {preflight.error && (
                    <div style={{ color: preflight.hint ? 'var(--text-dim)' : 'var(--red)', fontSize: preflight.hint ? 12 : 13 }}>
                      {preflight.error}
                    </div>
                  )}
                  {preflight.code != null && (
                    <div className="mono" style={{ color: 'var(--text-dim)', fontSize: 12 }}>
                      Exit code: {preflight.code}
                      {Number(preflight.code) >= 0x80000000 ? ` (0x${(Number(preflight.code) >>> 0).toString(16).toUpperCase()})` : ''}
                    </div>
                  )}
                  {preflight.stderr && preflight.stderr.trim() && (
                    <pre style={{ margin: 0, background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text-dim)', padding: 10, fontSize: 11, fontFamily: 'var(--mono)', maxHeight: 140, overflow: 'auto', whiteSpace: 'pre-wrap' }}>{preflight.stderr}</pre>
                  )}
                  {preflight.command && <div className="mono" style={{ color: 'var(--text-mute)', fontSize: 11 }}>{preflight.command}</div>}
                </div>
              )}
            </div>
          )}
          {!preflightOk
            ? <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-mute)' }}>The remaining steps unlock once the engine checks above pass.</div>
            : (preflight.checks || []).some(c => !c.pass)
              ? <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-mute)' }}>Engine ready. The amber items above are part of setup. Add them in the steps below. Nothing is locked.</div>
              : null}
        </div>
      );
    }
    if (section.id === 'health') {
      return (
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.55, marginBottom: 10 }}>
            Optional safety net. This double-checks that your saved data is formatted the way the dashboard expects. You don't need to run it to use trajecktory.
          </div>
          <button className="btn primary" disabled={gated('health')} onClick={runHealth}>{health?.running ? 'Running…' : 'Run health check'}</button>
          {health && !health.running && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 13, color: health.ok ? 'var(--green)' : 'var(--orange)', marginBottom: 6 }}>{health.ok ? '✓ Everything looks good' : 'Found a few formatting nits'}</div>
              {!health.ok && (
                <div style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.55, marginBottom: 8, padding: '8px 12px', borderRadius: 'var(--r-ctl)', background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.25)' }}>
                  These are data-formatting issues, not crashes, and they usually clear up once evaluations run through the normal flow. Safe to ignore for now, or paste <span className="mono">fix the trajecktory pipeline health issues</span> into Claude Code and it will read the details below and clean them up.
                </div>
              )}
              {health.output && <pre style={{ background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text-dim)', padding: 10, fontSize: 11, fontFamily: 'var(--mono)', maxHeight: 200, overflow: 'auto', whiteSpace: 'pre-wrap' }}>{health.output}</pre>}
            </div>
          )}
        </div>
      );
    }
    return null;
  }

  return (
    <div style={{ paddingBottom: 24 }}>
      {/* header + readiness */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="14" cy="50" r="3.2" fill="var(--text-mute)" />
          <path d="M14 50 C 27 46 41 35 50 14" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" />
          <circle cx="50" cy="14" r="7" fill="var(--accent)" />
        </svg>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: 0, fontSize: 18, color: 'var(--text)' }}>Launchpad</h2>
          <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>{allReady ? 'Setup complete. Edit any section below.' : canStart ? 'You can start using trajecktory now. The steps below sharpen your results.' : 'Get set up to search and apply. No YAML editing required.'}</div>
        </div>
        {allReady
          ? <span className="pill" style={{ background: 'var(--accent-bg)', color: 'var(--green)' }}>✓ ready</span>
          : canStart
            ? <span className="pill mono" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>{readiness.done}/{readiness.total} sharpened</span>
            : <span className="pill mono" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>start with your resume</span>}
      </div>

      {lpGoalBar()}

      {/* The activation banner. This is the single highest-value thing on the
          page: it tells the user the product is usable BEFORE they grind through
          the remaining steps. Its absence cost a beta tester ~2 hours. */}
      {canStart && !allReady && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12, padding: '10px 12px', borderRadius: 'var(--r-card)', background: 'rgba(34,197,94,0.09)', border: '1px solid rgba(34,197,94,0.3)' }}>
          <span style={{ fontSize: 15 }}>✓</span>
          <span style={{ flex: 1, minWidth: 220, fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.55 }}>
            <b style={{ color: 'var(--text)' }}>You are ready to use trajecktory.</b> Your resume is in, so you can start evaluating real jobs right now. The steps below are refinements, not requirements. Most people get more out of them after seeing a few scores, so feel free to come back later.
          </span>
          {setTab && <button className="btn primary" onClick={() => { track('started_using'); setTab('pipeline'); }}>Start using it →</button>}
        </div>
      )}

      <div style={{ height: 8, background: 'var(--panel-2)', borderRadius: 999, overflow: 'hidden', marginBottom: 6 }}>
        <div style={{ height: '100%', width: `${readiness.pct}%`, background: 'var(--accent)', borderRadius: 999, transition: 'width .25s' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-mute)', marginBottom: 12 }}>
        <span>{canStart ? 'Result quality (optional)' : 'Setup readiness'}</span>
        {state.demo ? <span style={{ color: 'var(--yellow)' }}>demo mode (read only)</span> : <span>{readiness.pct}%</span>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18, padding: '8px 12px', borderRadius: 'var(--r-ctl)', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)' }}>
        <span style={{ color: 'var(--green)' }}>🛡</span>
        <span style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.5 }}>Editing only updates your config. Your applications, reports, and scan history are never touched, and you can re-edit any section later.</span>
      </div>

      {/* rail + panel — flex-wrap so the panel drops below the rail on narrow
          widths instead of being crushed by a fixed grid column. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
        <div style={{ flex: '0 0 234px', minWidth: 200, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {LP_SECTIONS.map(s => {
            const isActive = s.id === active;
            const isGated = gated(s.id);
            const isNext = s.id === nextStepId && !isActive;
            return (
              <button key={s.id} onClick={() => selectStep(s.id)} disabled={isGated}
                style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px',
                  borderRadius: 'var(--r-ctl)', cursor: isGated ? 'not-allowed' : 'pointer', opacity: isGated ? 0.5 : 1,
                  border: `1px solid ${isActive ? 'var(--accent)' : isNext ? 'var(--green)' : 'var(--border)'}`,
                  background: isActive ? 'var(--accent-bg)' : isNext ? 'rgba(34,197,94,0.07)' : 'var(--panel)' }}>
                <span style={{ width: 26, height: 26, flexShrink: 0, borderRadius: 'var(--r-ctl)', background: isActive ? 'rgba(var(--accent-rgb),0.18)' : 'var(--panel-2)', color: isActive ? 'var(--accent)' : 'var(--text-dim)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><LpIcon name={s.icon} size={15} /></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 12, fontWeight: 500, color: isActive ? 'var(--accent)' : 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</span>
                  <span style={{ display: 'block', fontSize: 10.5, color: isNext ? 'var(--green)' : 'var(--text-mute)' }}>
                    {isNext ? 'Do this next' : s.req === 'gate' ? 'Required first' : s.req === 'payoff' ? 'The payoff' : s.req === 'verify' ? 'Verify' : s.req}
                  </span>
                </span>
                <LpDot status={sectionStatus(s.id)} />
              </button>
            );
          })}
          <div style={{ fontSize: 10.5, color: 'var(--text-mute)', textTransform: 'uppercase', letterSpacing: 0.4, margin: '10px 0 2px 4px' }}>Optional boosters</div>
          {LP_OPTIONAL.map(o => (
            <button key={o.id} onClick={() => selectStep('opt:' + o.id)} disabled={!preflightOk}
              style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
                borderRadius: 'var(--r-ctl)', cursor: 'pointer', opacity: preflightOk ? 1 : 0.5,
                border: `1px solid ${active === 'opt:' + o.id ? 'var(--accent)' : 'var(--border)'}`, background: 'var(--panel)' }}>
              <span style={{ color: 'var(--text-mute)', width: 16, display: 'inline-flex', justifyContent: 'center' }}><LpIcon name="plus" size={13} /></span>
              <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>{o.label}</span>
            </button>
          ))}
        </div>

        <div ref={panelRef} className="card padded-lg" style={{ flex: '1 1 560px', minWidth: 0, minHeight: 280, padding: '22px 26px' }}>
          <LpErrorBoundary resetKey={active}>
          {active.startsWith('opt:') ? (() => {
            const o = LP_OPTIONAL.find(x => 'opt:' + x.id === active);
            if (o.id === 'models') {
              return <ModelsCostPanel />;
            }
            if (o.id === 'activation') {
              const a = activation;
              const s = a && a.summary;
              const stat = (label, v, suffix = '') => v == null ? null : (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12, padding: '4px 0' }}>
                  <span style={{ color: 'var(--text-dim)' }}>{label}</span>
                  <span className="mono" style={{ color: 'var(--text)' }}>{v}{suffix}</span>
                </div>
              );
              return (
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: 16, color: 'var(--text)' }}>{o.label}</h3>
                  <LpWhy item={o} />

                  {/* Saying exactly what is and is not recorded is the whole
                      basis for asking. A privacy promise nobody can check is
                      worth nothing, so the export below is plain text the user
                      can read in full before sending it anywhere. */}
                  <div style={{ padding: '10px 12px', borderRadius: 'var(--r-card)', background: 'var(--panel-2)', border: '1px solid var(--border)', fontSize: 12, lineHeight: 1.6, marginBottom: 12 }}>
                    <div style={{ color: 'var(--text)', marginBottom: 5 }}>What it records</div>
                    <div style={{ color: 'var(--text-dim)' }}>Which setup step you were on, how long it took, and whether a scan or an application produced anything. Times and counts, nothing else.</div>
                    <div style={{ color: 'var(--text)', margin: '9px 0 5px' }}>What it never records</div>
                    <div style={{ color: 'var(--text-dim)' }}>No company names, job titles, pay, locations, or anything from your resume. Not "we try not to": the file can only hold numbers and a fixed list of step names, and there is a test that proves it.</div>
                    <div style={{ color: 'var(--text-mute)', marginTop: 9 }}>It stays on this computer. Nothing is sent anywhere. Turning it off deletes the file.</div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <button className={a && a.enabled ? 'btn' : 'btn primary'} onClick={() => toggleActivation(!(a && a.enabled))}>
                      {a && a.enabled ? 'Turn off and delete' : 'Turn on'}
                    </button>
                    {a && a.enabled && <a className="btn sm" href="/api/setup/activation/export">Download what it has</a>}
                    {a && a.enabled && <span style={{ fontSize: 11, color: 'var(--green)' }}>Recording</span>}
                  </div>

                  {s && (
                    <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                      <div style={LP_SUB}>So far</div>
                      {stat('Minutes until you could start using it', s.minutesToReady)}
                      {stat('Minutes spent in setup after that point', s.minutesSpentAfterReady)}
                      {stat('Setup steps finished', s.stepsCompleted)}
                      {stat('Handoffs that wrote nothing', s.handoffsMissing)}
                      {stat('Scans that came back empty', s.emptyScans)}
                      {stat('Results from your first scan', s.firstScanResults)}
                      {stat('Applications that failed', s.failedApplies)}
                    </div>
                  )}
                </div>
              );
            }
            if (o.id === 'import') {
              // Was a stub: it copied a generic prompt and did nothing, and the
              // reported reaction was that it could not be trusted enough to
              // touch. A blank sheet you fill in and hand back is a contract you
              // can see; a prompt that rewrites your tracker is not.
              const tpl = (kind, label, note) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-ctl)', background: 'var(--panel)' }}>
                  <span style={{ flex: 1, minWidth: 180 }}>
                    <span style={{ display: 'block', fontSize: 13, color: 'var(--text)' }}>{label}</span>
                    <span style={{ display: 'block', fontSize: 11, color: 'var(--text-mute)' }}>{note}</span>
                  </span>
                  <a className="btn sm" href={`/api/setup/template/${kind}`}>Download CSV</a>
                </div>
              );
              return (
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: 16, color: 'var(--text)' }}>{o.label}</h3>
                  <LpWhy item={o} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {tpl('applications', 'Applications', 'Jobs you already applied to. Columns match the tracker.')}
                    {tpl('contacts', 'Contacts', 'People you already know.')}
                  </div>
                  <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 'var(--r-ctl)', background: 'var(--panel-2)', border: '1px solid var(--border)', fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.6 }}>
                    <b style={{ color: 'var(--text)' }}>Contacts upload is on the Network tab, under TA Outreach.</b> Fill in the contacts sheet and use the bulk import there.
                    <div style={{ marginTop: 6, color: 'var(--text-mute)' }}>
                      Applications is download only for now. Bringing filled-in rows into the tracker has to go through the same merge step everything else uses, and a half-built importer that scrambles a tracker is worse than none. Fill the sheet in and it will be ready when that lands.
                    </div>
                  </div>
                </div>
              );
            }
            if (o.id === 'apikeys') {
              const km = Object.fromEntries(LP_KEYS.map(k => [k.id, k]));
              // A plain function that RETURNS JSX (not a <Component/>). Rendered as
              // a component, a new function identity each render would remount the
              // controlled inputs and drop focus between keystrokes; called as a
              // function, its elements reconcile in place and focus is preserved.
              const sec = (meta, first, body) => (
                <div style={{ marginTop: first ? 12 : 22, paddingTop: first ? 0 : 20, borderTop: first ? 'none' : '1px solid var(--border)' }}>
                  <h4 style={{ margin: '0 0 6px', fontSize: 14.5, color: 'var(--text)' }}>{meta.label}</h4>
                  <LpWhy item={meta} />
                  {body}
                </div>
              );
              return (
                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 16, color: 'var(--text)' }}>API keys</h3>
                  <p style={{ margin: '0 0 2px', fontSize: 12.5, color: 'var(--text-dim)', lineHeight: 1.6 }}>
                    Every optional key lives here. All of them are optional. Scroll through, paste the ones you want, and save each section. Each key is stored on this computer and only ever sent to the service it belongs to.
                  </p>

                  {sec(km.apikey, true, (
                    <>
                      {apiKey.has
                        ? <div style={{ fontSize: 13, color: 'var(--green)', marginBottom: 10 }}>✓ A key is saved. Drafts use the faster API path. Paste a new key to replace it.</div>
                        : <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 10 }}>○ No key set. Drafts run on your Claude plan (the same login as Evaluate and Scan); a key just makes them faster.</div>}
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input type="password" value={apiKey.input} onChange={e => setApiKey(k => ({ ...k, input: e.target.value }))}
                          placeholder="sk-ant-…" className="inp" style={{ flex: 1 }} autoComplete="off" />
                        <button className="btn primary" disabled={apiKey.saving} onClick={saveApiKey}>{apiKey.saving ? 'Saving…' : 'Save key'}</button>
                      </div>
                      {apiKey.msg && <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-mute)' }}>{apiKey.msg}</div>}
                      <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-mute)', lineHeight: 1.5 }}>
                        Get a key at console.anthropic.com → API keys. Stored locally in dashboard-web/.env; only ever sent to Anthropic.
                      </div>
                    </>
                  ))}

                  {sec(km.discovery, false, (
                    <>
                      <div style={{ fontSize: 12, color: 'var(--text)', fontWeight: 600, margin: '0 0 4px' }}>Brave Search key</div>
                      {discKeys.brave
                        ? <div style={{ fontSize: 13, color: 'var(--green)', marginBottom: 8 }}>✓ Saved. Expand Coverage web search is on.</div>
                        : <div style={{ fontSize: 13, color: 'var(--orange)', marginBottom: 8 }}>○ Not set. Expand Coverage only registers companies already in your pipeline.</div>}
                      <input type="password" value={discKeys.braveInput} onChange={e => setDiscKeys(k => ({ ...k, braveInput: e.target.value }))}
                        placeholder="Brave Search API key" className="inp" style={{ width: '100%' }} autoComplete="off" />
                      <div style={{ fontSize: 12, color: 'var(--text)', fontWeight: 600, margin: '14px 0 4px' }}>Muse key <span style={{ color: 'var(--text-mute)', fontWeight: 400 }}>(optional)</span></div>
                      {discKeys.muse
                        ? <div style={{ fontSize: 13, color: 'var(--green)', marginBottom: 8 }}>✓ Saved.</div>
                        : <div style={{ fontSize: 13, color: 'var(--text-mute)', marginBottom: 8 }}>○ Not set. Adds Director / VP roles from The Muse.</div>}
                      <input type="password" value={discKeys.museInput} onChange={e => setDiscKeys(k => ({ ...k, museInput: e.target.value }))}
                        placeholder="The Muse API key" className="inp" style={{ width: '100%' }} autoComplete="off" />
                      <div style={{ marginTop: 12 }}>
                        <button className="btn primary" disabled={discKeys.saving} onClick={saveDiscoveryKeys}>{discKeys.saving ? 'Saving…' : 'Save keys'}</button>
                      </div>
                      {discKeys.msg && <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-mute)' }}>{discKeys.msg}</div>}
                      <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-mute)', lineHeight: 1.5 }}>
                        Brave: brave.com/search/api (free tier available). Muse: themuse.com/developers/api/v2. Stored locally in dashboard-web/.env; only ever sent to those services. Neither is needed for API Scan, Agent Scan, or Evaluate.
                      </div>
                    </>
                  ))}

                  {sec(km.verify, false, (
                    <>
                      <div style={{ fontSize: 12, color: 'var(--text)', fontWeight: 600, margin: '0 0 4px' }}>Hunter key</div>
                      {vfyKeys.hunter
                        ? <div style={{ fontSize: 13, color: 'var(--green)', marginBottom: 8 }}>✓ Saved. Addresses are looked up for new contacts.</div>
                        : <div style={{ fontSize: 13, color: 'var(--orange)', marginBottom: 8 }}>○ Not set. No address is looked up, so a new contact arrives with none.</div>}
                      <input type="password" value={vfyKeys.hunterInput} onChange={e => setVfyKeys(k => ({ ...k, hunterInput: e.target.value }))}
                        placeholder="Hunter API key" className="inp" style={{ width: '100%' }} autoComplete="off" />
                      <div style={{ fontSize: 12, color: 'var(--text)', fontWeight: 600, margin: '14px 0 4px' }}>MillionVerifier key</div>
                      {vfyKeys.millionverifier
                        ? <div style={{ fontSize: 13, color: 'var(--green)', marginBottom: 8 }}>✓ Saved. Addresses are checked before anything is sent to them.</div>
                        : <div style={{ fontSize: 13, color: 'var(--orange)', marginBottom: 8 }}>○ Not set. Nothing can be checked, so contacts stay unverified and follow-ups skip them.</div>}
                      <input type="password" value={vfyKeys.mvInput} onChange={e => setVfyKeys(k => ({ ...k, mvInput: e.target.value }))}
                        placeholder="MillionVerifier API key" className="inp" style={{ width: '100%' }} autoComplete="off" />
                      <div style={{ marginTop: 12 }}>
                        <button className="btn primary" disabled={vfyKeys.saving} onClick={saveVerifyKeys}>{vfyKeys.saving ? 'Saving…' : 'Save keys'}</button>
                      </div>
                      {vfyKeys.msg && <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-mute)' }}>{vfyKeys.msg}</div>}
                      <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-mute)', lineHeight: 1.5 }}>
                        Hunter: hunter.io/api-keys (free tier covers roughly 50 lookups and 100 checks a month). MillionVerifier: app.millionverifier.com/api (a few dollars once, credits that do not expire). Stored locally in dashboard-web/.env; only ever sent to those services. Neither is needed for scanning, evaluating, or applying.
                      </div>
                    </>
                  ))}

                  {sec(km.buffer, false, (
                    <>
                      {window.BufferConnect ? <window.BufferConnect toast={toast} /> : null}
                      <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-mute)', lineHeight: 1.5 }}>
                        Get the key in Buffer &rarr; Settings &rarr; Developers &rarr; Generate API Key (long expiration; account:read, posts:read/write, insights:read). Stored locally in <span className="mono">data/buffer-token.json</span> and only ever sent to Buffer. trajecktory never posts on its own, you approve what gets scheduled.
                      </div>
                    </>
                  ))}
                </div>
              );
            }
            if (o.id === 'gmail') {
              const configured = !!(gmail && gmail.configured);
              const live = !!(gmail && gmail.connected && gmail.healthy);
              const expired = !!(gmail && gmail.connected && !gmail.healthy);
              return (
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: 16, color: 'var(--text)' }}>{o.label}</h3>
                  <LpWhy item={o} />
                  {live
                    ? <div style={{ fontSize: 13, color: 'var(--green)', marginBottom: 10 }}>✓ Connected as {gmail.connectedEmail || 'your account'}. Replies are being caught.</div>
                    : expired
                    ? <div style={{ fontSize: 13, color: 'var(--orange)', marginBottom: 10 }}>○ The connection ran out. Nothing is being caught until you connect again.</div>
                    : configured
                    ? <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 10 }}>○ Set up, but not connected yet. One click and you are done.</div>
                    : <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 10 }}>○ Not set up. The steps below are the 15 minutes; there is nothing to click until they are done.</div>}
                  {/* The button only exists once there is something to connect TO.
                      Offering it earlier is the exact thing that made this feature
                      look broken rather than unstarted. */}
                  {configured && (
                    <a className="btn primary" href="/api/google/auth-start">
                      {expired ? 'Connect again' : live ? 'Reconnect' : 'Connect Gmail'}
                    </a>
                  )}
                  <window.GmailSetupSteps />
                </div>
              );
            }
            return (
              <div>
                <h3 style={{ margin: '0 0 4px', fontSize: 16, color: 'var(--text)' }}>{o.label}</h3>
                <LpWhy item={o} />
                <button className="btn primary" onClick={() => startHandoff('opt:' + o.id, o.id)}>Set up with my Claude Code ⧉</button>
                {pendingGen['opt:' + o.id] && (
                  <div style={{ marginTop: 12 }}>
                    <textarea readOnly value={pendingGen['opt:' + o.id]} rows={3}
                      className="ta" style={{ width: '100%', color: 'var(--text-dim)' }} />
                    <div style={{ marginTop: 8 }}><button className="btn success" onClick={() => ackHandoff('opt:' + o.id)}>✓ Done. Refresh</button></div>
                  </div>
                )}
              </div>
            );
          })() : (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{ width: 30, height: 30, borderRadius: 'var(--r-ctl)', background: 'var(--accent-bg)', color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><LpIcon name={sec.icon} size={16} /></span>
                <h3 style={{ margin: 0, fontSize: 16, color: 'var(--text)' }}>{sec.title}</h3>
                {st === 'complete' && <span className="pill" style={{ background: 'var(--accent-bg)', color: 'var(--green)', marginLeft: 'auto' }}>done</span>}
              </div>
              <LpWhy item={sec} />
              <LpSummaryBox id={sec.id} configured={state.values && state.values.configured} />
              {sec.id === 'cv' && state.sections?.cv?.warning === 'no-master-docx' && (
                <div style={{ marginBottom: 12, padding: '8px 12px', borderRadius: 'var(--r-ctl)', background: 'rgba(234,179,8,0.12)', color: 'var(--yellow)', fontSize: 12, lineHeight: 1.5 }}>
                  Your <span className="mono">cv.md</span> exists, but no Word master was found. Upload a <span className="mono">.docx</span> so tailored Word resumes can be generated.
                </div>
              )}
              {sec.kind === 'action' && renderAction(sec)}
              {sec.kind === 'form' && renderForm(sec)}
              {sec.kind === 'gen' && (
                sec.id === 'cv' ? renderCv()
                  : sec.id === 'roles' ? renderRoles()
                    : sec.id === 'companies' ? renderCompanies()
                      : renderHandoff(sec)
              )}
              {lpNextStepFooter(sec.id)}
            </div>
          )}
          </LpErrorBoundary>
        </div>
      </div>
    </div>
  );
};

// ─── Setup shell — wraps Launchpad as sub-tab #1 plus added modules ──────────
const SETUP_ICONS = {
  launchpad:  'M5 3l14 9-14 9V3z',
  customize:  'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  guide:      'M2 4h7a3 3 0 0 1 3 3v13a2.5 2.5 0 0 0-2.5-2.5H2z M22 4h-7a3 3 0 0 0-3 3v13a2.5 2.5 0 0 1 2.5-2.5H22z',
  pitch:      'M21 11.5a8.38 8.38 0 0 1-9 8.5 8.38 8.38 0 0 1-4-1L3 21l1.5-5a8.38 8.38 0 0 1-1-4 8.5 8.5 0 0 1 17 0z',
  twc:        'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22z M12 6v6l4 2',
  review:     'M9 11l3 3L22 4 M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  store:      'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6 M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  changelog:  'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M9 13h6 M9 17h6',
  about:      'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22z M12 16v-4 M12 8h.01',
};
function SetupIcon({ name, size = 14 }) {
  const d = SETUP_ICONS[name];
  if (!d) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d={d} />
    </svg>
  );
}

const SETUP_SUBTABS = [
  { id: 'launchpad', label: 'Launchpad',              icon: 'launchpad' },
  { id: 'customize', label: 'Customize',              icon: 'customize' },
  { id: 'guide',     label: 'Day-to-day guide',       icon: 'guide' },
  { id: 'pitch',     label: 'Tell Me About Yourself', icon: 'pitch' },
  { id: 'twc',       label: 'Activity Tracker',       icon: 'twc' },
  { id: 'review',    label: 'Weekly review',          icon: 'review' },
  { id: 'store',     label: 'Data storage',           icon: 'store' },
  { id: 'changelog', label: 'Change Log',             icon: 'changelog' },
  { id: 'about',     label: 'About',                  icon: 'about' },
];

window.SetupTab = function SetupTab({ toast, setTab }) {
  const [view, setView] = useState('launchpad');
  return (
    <div className="col" style={{ gap: 0 }}>
      <div className="subtabs">
        {SETUP_SUBTABS.map(s => (
          <button type="button" key={s.id} className={'subtab' + (view === s.id ? ' active' : '')} onClick={() => setView(s.id)}>
            <span className="ico" style={{ display: 'inline-flex', marginRight: 6, verticalAlign: 'middle' }}>
              <SetupIcon name={s.icon} size={14} />
            </span>
            {s.label}
          </button>
        ))}
      </div>

      {view === 'launchpad' && window.LaunchpadTab && <window.LaunchpadTab toast={toast} setTab={setTab} />}
      {view === 'customize' && window.CustomizePanel && <window.CustomizePanel />}
      {view === 'guide'     && window.DayToDayGuidePanel && <window.DayToDayGuidePanel />}
      {view === 'pitch'     && <TellMeAboutYouPanel />}
      {view === 'twc'       && <TwcPanel toast={toast} />}
      {view === 'review'    && <WeeklyReviewPanel />}
      {view === 'store'     && <DataStoragePanel />}
      {view === 'changelog' && <ChangelogPanel />}
      {view === 'about'     && <AboutPanel />}
    </div>
  );
};

// ─── Tell Me About Yourself — AI elevator-pitch builder ──────────────────────
const PITCH_SENIORITY = ['IC', 'Manager', 'Director', 'VP'];
const PITCH_STAGES    = ['Recruiter screen', 'Hiring manager', 'Final loop'];
const PITCH_LENGTHS   = ['60s', '90s', '120s'];

function SetupSegmented({ label, options, value, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <span className="mono dim" style={{ fontSize: 11, minWidth: 100 }}>{label}</span>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {options.map(o => (
          <button key={o} className={'btn sm' + (value === o ? ' primary' : '')} onClick={() => onChange(o)} style={{ fontSize: 12 }}>{o}</button>
        ))}
      </div>
    </div>
  );
}

function TellMeAboutYouPanel() {
  const [seniority, setSeniority] = useState('Director');
  const [stage, setStage] = useState('Recruiter screen');
  const [length, setLength] = useState('90s');
  const [industry, setIndustry] = useState('');
  const [pitch, setPitch] = useState('');
  const [genAt, setGenAt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch('/api/setup/pitch').then(r => r.json()).then(d => {
      if (!d) return;
      if (d.pitch) setPitch(d.pitch);
      if (d.generated_at) setGenAt(d.generated_at);
      if (d.tweaks) {
        setSeniority(d.tweaks.seniority || 'Director');
        setStage(d.tweaks.interviewStage || 'Recruiter screen');
        setLength(d.tweaks.length || '90s');
        setIndustry(d.tweaks.industry || '');
      }
    }).catch(() => {});
  }, []);

  const generate = () => {
    setLoading(true); setError(null); setSaved(false);
    window.tjkMutate('/api/setup/pitch/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seniority, industry, interviewStage: stage, length }) })
      .then(r => r.json().then(b => ({ ok: r.ok, b })))
      .then(({ ok, b }) => {
        setLoading(false);
        if (!ok || b.error) { setError(b.error || 'Generation failed.'); return; }
        setPitch(b.pitch); setGenAt(b.generated_at); setDirty(false);
      })
      .catch(e => { setLoading(false); setError(e.message); });
  };
  const save = () => {
    window.tjkMutate('/api/setup/pitch/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pitch, tweaks: { seniority, industry, interviewStage: stage, length } }) })
      .then(() => { setSaved(true); setDirty(false); })
      .catch(() => {});
  };
  const wordCount = pitch.trim() ? pitch.trim().split(/\s+/).length : 0;

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="ta-head">
        <div>
          <h1>Tell me about yourself</h1>
          <div className="sub">A spoken answer to the most common interview opener, built from your Launchpad profile. Tweak the framing, then make it yours.</div>
        </div>
      </div>

      <div className="card padded-lg col" style={{ gap: 12 }}>
        <SetupSegmented label="Seniority" options={PITCH_SENIORITY} value={seniority} onChange={setSeniority} />
        <SetupSegmented label="Interview stage" options={PITCH_STAGES} value={stage} onChange={setStage} />
        <SetupSegmented label="Length" options={PITCH_LENGTHS} value={length} onChange={setLength} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="mono dim" style={{ fontSize: 11, minWidth: 100 }}>Industry</span>
          <input value={industry} onChange={e => setIndustry(e.target.value)} placeholder="blank = from your profile"
            style={{ flex: 1, minWidth: 160, background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 4, padding: '4px 8px', color: 'var(--text)', fontSize: 12 }} />
        </div>
        <div className="row" style={{ gap: 10 }}>
          <button className="btn primary" onClick={generate} disabled={loading}>{loading ? 'Writing…' : (pitch ? '↻ Regenerate' : 'Generate pitch')}</button>
          {genAt && <span className="mono dim" style={{ fontSize: 11 }}>Last generated {new Date(genAt).toLocaleString()}</span>}
        </div>
      </div>

      {error && (
        <div className="card padded-lg" style={{ borderColor: 'rgba(239,68,68,0.4)' }}>
          <div className="mono" style={{ color: 'var(--red)', fontSize: 12 }}>{error}</div>
        </div>
      )}

      <div className="card padded-lg col" style={{ gap: 10 }}>
        <div className="card-head">
          <span className="card-title"><span className="dot" style={{ background: 'var(--accent)' }} />Your pitch</span>
          <span className="card-meta mono">{wordCount ? wordCount + ' words' : ''}</span>
        </div>
        <textarea className="notes-ta" value={pitch} onChange={e => { setPitch(e.target.value); setDirty(true); setSaved(false); }}
          placeholder="Click Generate pitch to draft from your profile, then edit freely…"
          style={{ minHeight: 200, lineHeight: 1.6, fontSize: 13 }} />
        <div className="row" style={{ gap: 10 }}>
          <button className="btn primary sm" onClick={save} disabled={!pitch.trim()}>Save</button>
          {saved && !dirty && <span className="mono" style={{ fontSize: 11, color: 'var(--green)' }}>Saved</span>}
          {dirty && <span className="mono dim" style={{ fontSize: 11 }}>Unsaved edits</span>}
        </div>
      </div>
    </div>
  );
}

// ─── TWC — unemployment work-search activity log ─────────────────────────────
// Assembles the job-search log a TWC claimant must produce on request, straight
// from the user's own applications / interviews / follow-ups. Pick a date range,
// eyeball the activities, download a CSV whose columns mirror the TWC Work Search
// Log. Employer HQ address + phone are filled by on-demand web search (cached).
const twcYmd = (d) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const twcShiftDays = (d, days) => {
  const shifted = new Date(d);
  shifted.setDate(shifted.getDate() + days);
  return shifted;
};
const TWC_RESTART_GUIDANCE = 'The Activity Tracker endpoints are not loaded on the running dashboard yet. Fully restart the dashboard (stop the server and start it again, not just reload the page), then Generate again.';
function twcWeekLabel(wk) {
  const d = new Date(wk + 'T00:00:00Z');
  return isNaN(d.getTime()) ? wk : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
const TWC_KIND_LABEL = { application: 'Application', interview: 'Interview', followup: 'Follow-up', outreach: 'Networking', event: 'Event' };
const TWC_EVENT_TYPES = [
  'Networking event or job club',
  'Job fair',
  'Employment workshop',
  'WorkInTexas.com activity',
  'Résumé posted to a job board',
  'Workforce Solutions reemployment services',
  'Other work search activity',
];
const TWC_EVENT_METHODS = ['In person', 'Online', 'Phone', 'Email'];
// Ordered short labels for the per-week activity-type breakdown. 'outreach' is
// the LinkedIn connection-request channel, shown as "LinkedIn" here so the split
// reads Applications / LinkedIn / Follow-ups / Interviews.
const TWC_BREAKDOWN = [
  ['application', 'applications'],
  ['outreach',   'LinkedIn'],
  ['followup',   'follow-ups'],
  ['interview',  'interviews'],
  ['event',      'events'],
];

function TwcPanel({ toast }) {
  const today = new Date();
  const [from, setFrom] = useState(twcYmd(twcShiftDays(today, -13)));
  const [to, setTo] = useState(twcYmd(today));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [enriching, setEnriching] = useState(false);
  const [progress, setProgress] = useState(null);
  const [loggedEvents, setLoggedEvents] = useState([]);
  const [gate, setGate] = useState(null);
  const [eventSaving, setEventSaving] = useState(false);
  const [eventForm, setEventForm] = useState({
    date: twcYmd(today), type: TWC_EVENT_TYPES[0], organizer: '', contact: '',
    method: TWC_EVENT_METHODS[0], notes: '',
  });

  function generate() {
    setLoading(true); setError(null);
    return Promise.all([
      fetch(`/api/setup/twc?from=${from}&to=${to}`).then(async r => {
        // A dashboard that booted before this tab shipped has no /api/setup/twc,
        // so Express serves the SPA index.html and r.json() would throw a cryptic
        // "Unexpected token '<'". Detect that and say the real fix in plain words.
        if (!(r.headers.get('content-type') || '').includes('application/json')) {
          throw new Error(TWC_RESTART_GUIDANCE);
        }
        const d = await r.json();
        if (d.error) throw new Error(d.error);
        return d;
      }),
      fetch('/api/setup/twc/events').then(async r => {
        if (!(r.headers.get('content-type') || '').includes('application/json')) {
          throw new Error(TWC_RESTART_GUIDANCE);
        }
        const d = await r.json();
        if (!r.ok || d.error) throw new Error(d.error || 'Could not load logged activities.');
        return Array.isArray(d.events) ? d.events : [];
      }),
      // D-11: what to look at before this range is sent. A warning only; a failure here never hides the log.
      fetch(`/api/setup/twc/gate?from=${from}&to=${to}`).then(r => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([report, events, gateReport]) => { setData(report); setLoggedEvents(events); setGate(gateReport); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }
  useEffect(() => { generate(); }, []); // initial load on the default fortnight

  // D-1: the person says an interview was held. Saved as an owner confirmation, then the log is rebuilt.
  async function confirmHeld(warning) {
    try {
      const r = await window.tjkMutate('/api/interviews/confirm', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: warning.id, stage: warning.stage, heldOn: warning.date }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || 'Could not save that.');
      toast && toast('Saved: ' + warning.company + ', ' + warning.stage + ' held on ' + warning.date, 'success');
      generate();
    } catch (e) { toast && toast(e.message, 'error'); }
  }
  const gateNotes = {
    unconfirmed_interview: 'Interview with no evidence that it was held. It counts once you confirm it.',
    scheduled_in_range: 'Interview scheduled, not held yet. It counts once it has happened.',
    status_mismatch: 'Marked No Response, but the employer wrote back. Read the reply and fix the status.',
  };

  const employers = data?.employers || [];
  const uncached = employers.filter(e => !e.cached);
  const activities = data?.activities || [];
  const hasApprox = activities.some(a => a.dateApprox);
  const selectedEvents = loggedEvents.filter(event => event.date && (!from || event.date >= from) && (!to || event.date <= to));

  function updateEvent(field, value) {
    setEventForm(current => ({ ...current, [field]: value }));
  }

  async function logEvent(e) {
    e.preventDefault();
    setEventSaving(true); setError(null);
    try {
      const r = await window.tjkMutate('/api/setup/twc/events', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(eventForm),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok || body.error) throw new Error(body.error || 'Could not add the activity.');
      setEventForm(current => ({ ...current, organizer: '', contact: '', notes: '' }));
      await generate();
      toast && toast('Activity added.');
    } catch (err) { setError(err.message); }
    finally { setEventSaving(false); }
  }

  async function removeEvent(event) {
    if (!window.confirm(`Delete the ${event.type || 'logged activity'} on ${event.date}?`)) return;
    setError(null);
    try {
      const r = await window.tjkMutate(`/api/setup/twc/events/${encodeURIComponent(event.id)}`, { method: 'DELETE' });
      const body = await r.json().catch(() => ({}));
      if (!r.ok || body.error) throw new Error(body.error || 'Could not delete the activity.');
      await generate();
      toast && toast('Activity deleted.');
    } catch (err) { setError(err.message); }
  }

  async function lookupEmployers() {
    const targets = uncached.map(e => e.company);
    if (!targets.length) { toast && toast('Every employer in this range is already looked up.'); return; }
    setEnriching(true); setError(null); setProgress({ done: 0, total: targets.length });
    try {
      for (let i = 0; i < targets.length; i += 15) {
        const batch = targets.slice(i, i + 15);
        const r = await window.tjkMutate('/api/setup/twc/enrich', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ companies: batch }),
        });
        const body = await r.json().catch(() => ({}));
        if (!r.ok || body.error) throw new Error(body.error || 'Employer look-up failed.');
        setProgress({ done: Math.min(i + batch.length, targets.length), total: targets.length });
      }
      generate(); // refresh so address/phone show
      toast && toast('Employer look-up done.');
    } catch (e) { setError(e.message); }
    finally { setEnriching(false); }
  }

  const dateInput = (val, set) => (
    <input type="date" className="inp" value={val} onChange={e => set(e.target.value)}
      style={{ background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 4, padding: '4px 8px', color: 'var(--text)', fontSize: 12 }} />
  );
  const cell = { padding: '6px 8px', verticalAlign: 'top' };
  const blocked = !!(gate && gate.blocking && gate.count > 0);

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="ta-head"><div><h1>Activity Tracker</h1><div className="sub">Your unemployment work-search activity log, built from trajecktory.</div></div></div>

      <div className="card padded-lg col" style={{ gap: 12 }}>
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.55 }}>
          Pick the weeks your unemployment office asked about (benefit weeks run Sunday to Saturday). This pulls every
          application, interview, and follow-up you logged in that window. Download it as a CSV. Most unemployment offices
          accept this CSV format, so you do not have to retype anything onto their paper form.
        </div>
        <div className="row" style={{ gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="mono dim" style={{ fontSize: 11 }}>From</span>{dateInput(from, setFrom)}
          <span className="mono dim" style={{ fontSize: 11 }}>To</span>{dateInput(to, setTo)}
          <button className="btn primary sm" onClick={generate} disabled={loading}>{loading ? 'Loading…' : 'Generate'}</button>
          {blocked
            ? <>
              <button type="button" className="btn sm" disabled title="Look at the items below first">Download CSV</button>
              <button type="button" className="dim" onClick={() => document.getElementById('activity-held-items')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                style={{ border: 0, background: 'none', padding: 0, fontSize: 11.5, cursor: 'pointer', textDecoration: 'underline' }}>
                Held: {gate.count} {gate.count === 1 ? 'item' : 'items'} below need a look first.
              </button>
            </>
            : <a className="btn sm" href={`/api/setup/twc/export?from=${from}&to=${to}`} download>Download CSV</a>}
        </div>
      </div>

      {gate && gate.count > 0 && (
        <div id="activity-held-items" className="card padded-lg col" style={{ gap: 8, borderLeft: '3px solid var(--orange, #f59e0b)' }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{gate.count} thing{gate.count === 1 ? '' : 's'} to look at before you send this</div>
          <div className="dim" style={{ fontSize: 12, lineHeight: 1.5 }}>{blocked ? 'The download is held until these are dealt with, so the log says only what you can back up.' : 'The download still works. These are warnings so the log says only what you can back up.'}</div>
          {gate.warnings.map((w, i) => (
            <div key={i} className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 12 }}>
              <span className="mono" style={{ minWidth: 220 }}>{[w.company, w.stage].filter(Boolean).join(' | ') || ('#' + w.id)}{w.date ? ' ' + w.date : ''}</span>
              <span className="dim" style={{ flex: 1, minWidth: 220 }}>{gateNotes[w.type] || w.type}</span>
              {w.type === 'unconfirmed_interview' && w.date && <button type="button" className="btn sm" onClick={() => confirmHeld(w)}>It was held</button>}
            </div>
          ))}
          {blocked && (
            <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <a className="btn sm" href={`/api/setup/twc/export?from=${from}&to=${to}&acknowledged=1`} download
                onClick={e => { if (!window.confirm('Send this log with the items above still unresolved?')) e.preventDefault(); }}>Download anyway</a>
              <span className="dim" style={{ fontSize: 11.5 }}>Only if you have checked each one and the log is right as it stands.</span>
            </div>
          )}
          {gate.other_replies_in_range > 0 && (
            <div className="dim" style={{ fontSize: 11.5 }}>{gate.other_replies_in_range} more application{gate.other_replies_in_range === 1 ? ' is' : 's are'} marked No Response with a reply on record in this range. Most are receipts, so they are not listed here.</div>
          )}
        </div>
      )}

      <div className="card padded-lg col" style={{ gap: 10 }}>
        <div className="card-head">
          <span className="card-title"><span className="dot" />Log an activity</span>
          <span className="card-meta mono">Events, workshops, job clubs, and services</span>
        </div>
        <form className="col" style={{ gap: 8 }} onSubmit={logEvent}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {dateInput(eventForm.date, value => updateEvent('date', value))}
            <select className="inp" value={eventForm.type} onChange={e => updateEvent('type', e.target.value)} style={{ minWidth: 240 }}>
              {TWC_EVENT_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
            <input className="inp" value={eventForm.organizer} onChange={e => updateEvent('organizer', e.target.value)}
              placeholder="Organizer" maxLength={120} required style={{ minWidth: 180, flex: 1 }} />
            <input className="inp" value={eventForm.contact} onChange={e => updateEvent('contact', e.target.value)}
              placeholder="Contact (optional)" maxLength={120} style={{ minWidth: 170, flex: 1 }} />
            <select className="inp" value={eventForm.method} onChange={e => updateEvent('method', e.target.value)}>
              {TWC_EVENT_METHODS.map(method => <option key={method} value={method}>{method}</option>)}
            </select>
          </div>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <input className="inp" value={eventForm.notes} onChange={e => updateEvent('notes', e.target.value)}
              placeholder="Notes (optional)" maxLength={500} style={{ flex: 1 }} />
            <button className="btn primary sm" type="submit" disabled={eventSaving}>{eventSaving ? 'Adding…' : 'Add'}</button>
          </div>
        </form>
        {selectedEvents.length > 0 && (
          <div className="col" style={{ gap: 6, borderTop: '1px solid rgba(128,128,128,0.2)', paddingTop: 8 }}>
            {selectedEvents.map(event => (
              <div key={event.id} className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="mono" style={{ fontSize: 11 }}>{event.date}</span>
                <span style={{ fontSize: 12, fontWeight: 600 }}>{event.type}</span>
                <span className="dim" style={{ fontSize: 11 }}>{event.organizer}{event.contact ? `, ${event.contact}` : ''} · {event.method}</span>
                {event.notes && <span className="dim" style={{ fontSize: 11 }}>{event.notes}</span>}
                <button className="btn ghost sm" type="button" onClick={() => removeEvent(event)} style={{ marginLeft: 'auto', color: window.tjkInk('#ef4444') }}>Delete</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="card padded-lg" style={{ borderColor: 'rgba(239,68,68,0.4)' }}>
          <div className="mono" style={{ color: 'var(--red)', fontSize: 12 }}>{error}</div>
        </div>
      )}

      {/* Empty result is a loud, standalone card — an earlier tiny dim line read
          as "nothing happened" when a range had no activity or From was after To. */}
      {data && data.count === 0 && (
        <div className="card padded-lg col" style={{ gap: 6, borderColor: 'rgba(234,179,8,0.5)' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: window.tjkInk('#eab308') }}>No activities in this range</div>
          <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
            {from && to && from > to
              ? <>Your <strong>From</strong> date ({from}) is after your <strong>To</strong> date ({to}). Swap them so the earlier date is on the left, then Generate again.</>
              : <>Nothing is logged between <strong>{from || 'the start'}</strong> and <strong>{to || 'today'}</strong>. Widen the dates, or log your applies on the Pipeline tab so they count here.</>}
          </div>
        </div>
      )}

      {data && data.count > 0 && (
        <div className="card padded-lg col" style={{ gap: 10 }}>
          <div className="card-head">
            <span className="card-title"><span className="dot" style={{ background: 'var(--accent)' }} />Activities per week</span>
            <span className="card-meta mono">{data.count} total</span>
          </div>
          {/* Totals by activity type across the whole range, so the mix is visible at a glance. */}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {TWC_BREAKDOWN.map(([kind, label]) => {
              const n = data.weeks.reduce((s, w) => s + ((w.byKind && w.byKind[kind]) || 0), 0);
              return n > 0 ? (
                <span key={kind} className="tag" style={{ fontSize: 11 }}>
                  {label}: <strong style={{ marginLeft: 4 }}>{n}</strong>
                </span>
              ) : null;
            })}
          </div>
          {/* One row per week: the week total, then the per-type breakdown (non-zero types only). */}
          <div className="col" style={{ gap: 6 }}>
            {data.weeks.map(w => (
              <div key={w.week} className="row" style={{ gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span className="tag" style={{ fontSize: 11 }}>
                  Week of {twcWeekLabel(w.week)}: <strong style={{ marginLeft: 4 }}>{w.count}</strong>
                </span>
                <span className="mono dim" style={{ fontSize: 10.5 }}>
                  {TWC_BREAKDOWN
                    .filter(([kind]) => w.byKind && w.byKind[kind] > 0)
                    .map(([kind, label]) => `${w.byKind[kind]} ${label}`)
                    .join(' · ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {data && employers.length > 0 && (
        <div className="card padded-lg col" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Employer HQ + phone</span>
            <span className="mono dim" style={{ fontSize: 11 }}>{employers.length - uncached.length}/{employers.length} looked up</span>
            <button className="btn primary sm" onClick={lookupEmployers} disabled={enriching || uncached.length === 0}
              style={{ marginLeft: 'auto' }}>
              {enriching
                ? (progress ? `Looking up ${progress.done}/${progress.total}…` : 'Looking up…')
                : (uncached.length ? `🔍 Fill HQ + phone (${uncached.length})` : '✓ All looked up')}
            </button>
          </div>
          <div className="dim" style={{ fontSize: 11, lineHeight: 1.5 }}>
            The address and phone columns come from a web search (billed to your Claude plan, a few seconds per company,
            cached so a re-run does not search again). Web results can be stale or wrong, so give them a glance before you send the log in.
            Blank address/phone is fine on the form.
          </div>
        </div>
      )}

      {data && activities.length > 0 && (
        <div className="card padded-lg col" style={{ gap: 8 }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead><tr style={{ textAlign: 'left', color: 'var(--text-mute)' }}>
                {['Date', 'Activity', 'Company', 'Type of job', 'HQ address', 'Phone', 'Contact', 'Method', 'Result', 'Note'].map(h => (
                  <th key={h} style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {activities.map((a, i) => (
                  <tr key={i} style={{ borderTop: '1px solid var(--border-2)' }}>
                    <td style={{ ...cell, whiteSpace: 'nowrap' }} className="mono">{a.date}{a.dateApprox ? ' *' : ''}</td>
                    <td style={cell}>{a.activity}<span className="dim" style={{ marginLeft: 6, fontSize: 10.5 }}>{TWC_KIND_LABEL[a.kind] || ''}</span></td>
                    <td style={cell}>{a.company}</td>
                    <td style={cell}>{a.role}</td>
                    <td style={cell}>{a.employerAddress || <span className="dim">—</span>}</td>
                    <td style={{ ...cell, whiteSpace: 'nowrap' }} className="mono">{a.employerPhone || <span className="dim">—</span>}</td>
                    <td style={cell}>{a.contact || <span className="dim">—</span>}</td>
                    <td style={cell}>{a.method || <span className="dim">—</span>}</td>
                    <td style={cell}>{a.result}</td>
                    <td style={cell}>{a.note || <span className="dim">{'\u2014'}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasApprox && (
            <div className="dim" style={{ fontSize: 11 }}>
              * This date is the day the role was logged, not a confirmed apply date (no apply date was recorded for it).
              Fix it by re-logging the apply on the Pipeline tab.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Change Log — Release-Please CHANGELOG.md, skimmable ─────────────────────
function ChangelogPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    fetch('/api/setup/changelog').then(r => r.json()).then(setData).catch(e => setError(e.message));
  }, []);
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="ta-head">
        <div>
          <h1>Change log</h1>
          <div className="sub">{data?.version ? `You're on v${data.version}. What's changed, newest first.` : "What's changed, newest first."}</div>
        </div>
      </div>
      {error && <div className="card padded-lg"><div className="mono" style={{ color: 'var(--red)', fontSize: 12 }}>{error}</div></div>}
      {!data && !error && <div className="card padded-lg dim" style={{ fontSize: 12 }}>Loading…</div>}
      {/* Say when these are commit subjects rather than notes written for a reader,
          instead of letting the raw fallback pass as the real thing. */}
      {data && data.source === 'changelog-md' && (data.entries || []).length > 0 && (
        <div className="card" style={{ padding: '8px 12px' }}>
          <div className="mono dim" style={{ fontSize: 11 }}>
            Showing the local changelog. Release notes could not be reached, so these are commit summaries rather than the written notes.
          </div>
        </div>
      )}
      {data && (data.entries || []).length === 0 && <div className="card padded-lg dim" style={{ fontSize: 12 }}>No changelog yet.</div>}
      {data && (data.entries || []).map((e, i) => (
        <div key={i} className="card padded-lg col" style={{ gap: 10 }}>
          <div className="row" style={{ gap: 10, alignItems: 'baseline' }}>
            <span style={{ fontSize: 15, fontWeight: 700 }}>v{e.version}</span>
            {data.version === e.version && <span className="tag accent" style={{ fontSize: 10.5 }}>current</span>}
            <span className="mono dim" style={{ fontSize: 11, marginLeft: 'auto' }}>{e.date}</span>
          </div>
          {e.sections.map((sec, j) => (
            <div key={j} className="col" style={{ gap: 4 }}>
              {sec.heading && <div className="mono" style={{ fontSize: 10.5, letterSpacing: '0.08em', color: 'var(--text-dim)' }}>{sec.heading.toUpperCase()}</div>}
              {/* A paragraph renders as a paragraph. Bulleting written prose turned
                  every sentence into a list item, which is exactly the look the
                  hand-written notes exist to replace. */}
              {sec.items.map((it, k) => it.type === 'bullet' ? (
                <div key={k} className="row" style={{ gap: 8, alignItems: 'flex-start', fontSize: 12, lineHeight: 1.5 }}>
                  <span style={{ color: 'var(--accent)', flexShrink: 0 }}>•</span>
                  <span>{it.text}</span>
                </div>
              ) : (
                <div key={k} style={{ fontSize: 12, lineHeight: 1.55 }}>{it.text}</div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── About trajecktory ───────────────────────────────────────────────────────
// ─── Weekly review: what to look at before a Work Search report is made ────────────────
// Read only. Lists, week by week (Sunday to Saturday), the items that need a person's eye. It changes nothing.
const REVIEW_GROUPS = [
  { key: 'unconfirmed_interviews', title: 'Interviews with no evidence', note: 'The line cites no evidence that resolves. It should not count until it does.' },
  { key: 'scheduled', title: 'Scheduled, not held', note: 'Arranged but dated after today. Nothing counts until it is held.' },
  { key: 'newer_messages', title: 'Employer message newer than the status', note: 'The newest employer message came after the last status change. Read it and decide.' },
  { key: 'unmatched_replies', title: 'Replies that cannot be placed', note: 'Reply matching cannot place these on the application they sit on.' },
];

function WeeklyReviewPanel() {
  const [weeks, setWeeks] = useState(4);
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setReview(null); setError('');
    fetch('/api/setup/weekly-review?weeks=' + weeks)
      .then(async r => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || 'The review could not be built.');
        setReview(body);
      })
      .catch(e => setError(e.message));
  }, [weeks, reload]);

  // D-1: the person says the interview was held. Saved as an owner confirmation, then the review is rebuilt.
  const confirmHeld = async (item) => {
    try {
      const r = await window.tjkMutate('/api/interviews/confirm', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: item.application_id, stage: item.stage, heldOn: item.date }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || 'Could not save that.');
      if (window.tjkToast) window.tjkToast('Saved: ' + (item.company || '#' + item.application_id) + ', ' + item.stage + ' held on ' + item.date, 'success');
      setReload(n => n + 1);
    } catch (e) { if (window.tjkToast) window.tjkToast(e.message, 'error'); }
  };

  const describe = (item) => {
    const who = [item.company, item.role].filter(Boolean).join(' | ');
    const what = item.stage || item.kind || item.problem || '';
    return (who || ('#' + item.application_id)) + (what ? ' - ' + String(what).replace(/_/g, ' ') : '');
  };

  // E-7: looked at, deliberately left as is for now. The item stays on the list, but reads as excluded with the
  // reason until the underlying thing is resolved or the exclusion is undone (Setup > Data storage > Recent changes).
  const [excludeOpen, setExcludeOpen] = useState(null); // item_key of the row whose reason box is open
  const [excludeReason, setExcludeReason] = useState('');
  const exclude = async (kind, item) => {
    try {
      const r = await window.tjkMutate('/api/setup/weekly-review/exclude', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemKind: kind, applicationId: item.application_id, stage: item.stage, messageId: item.message_id, reason: excludeReason }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || 'Could not save that.');
      setExcludeOpen(null); setExcludeReason('');
      if (window.tjkToast) window.tjkToast('Excluded, with the reason on record.', 'success');
      setReload(n => n + 1);
    } catch (e) { if (window.tjkToast) window.tjkToast(e.message, 'error'); }
  };
  const undoExclude = async (eventId) => {
    try {
      const r = await window.tjkMutate('/api/events/' + eventId + '/undo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || 'Could not undo that.');
      if (window.tjkToast) window.tjkToast('Exclusion undone.', 'success');
      setReload(n => n + 1);
    } catch (e) { if (window.tjkToast) window.tjkToast(e.message, 'error'); }
  };

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="ta-head">
        <div>
          <h1>Weekly review</h1>
          <div className="sub">What to look at before you make a Work Search report. Nothing here changes your records.</div>
        </div>
        <label className="row" style={{ gap: 8, alignItems: 'center', fontSize: 12 }}>
          Weeks shown
          <select value={weeks} onChange={e => setWeeks(Number(e.target.value))}>
            {[2, 4, 8, 12].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      {error && <div className="card padded-lg" style={{ fontSize: 13, color: 'var(--red, #ef4444)' }}>{error}</div>}
      {!review && !error && <div className="card padded-lg" style={{ fontSize: 13 }}>Loading...</div>}

      {review && (
        <div style={{ padding: '10px 12px', borderRadius: 8, fontSize: 13, background: review.open === 0 ? 'rgba(34,197,94,0.12)' : 'rgba(245,158,11,0.14)' }}>
          {review.needs_review === 0
            ? <><b>Nothing to review</b> in these weeks.</>
            : review.open === 0
              ? <><b>{review.excluded}</b> item{review.excluded === 1 ? '' : 's'} excluded, with a reason on record. Nothing left open.</>
              : <><b>{review.open}</b> open, <b>{review.excluded}</b> excluded (of {review.needs_review} flagged), across these weeks. Newest week first.</>}
        </div>
      )}

      {review && [...review.weeks].reverse().map(week => (
        <div key={week.from} className="card padded-lg col" style={{ gap: 10 }}>
          <div className="card-head">
            <span className="card-title"><span className="dot" style={{ background: week.needs_review ? 'var(--orange, #f59e0b)' : 'var(--green, #22c55e)' }} />{week.from} to {week.to}</span>
            <span className="mono dim" style={{ fontSize: 11 }}>{week.needs_review} to review</span>
          </div>
          {week.needs_review === 0 && <div className="dim" style={{ fontSize: 12 }}>Nothing to review this week.</div>}
          {REVIEW_GROUPS.filter(g => week[g.key].length > 0).map(g => (
            <div key={g.key}>
              <div style={{ fontSize: 12, fontWeight: 600 }}>{g.title} ({week[g.key].length})</div>
              <div className="dim" style={{ fontSize: 11.5, marginBottom: 4 }}>{g.note}</div>
              {week[g.key].map((item, i) => {
                const kind = { unconfirmed_interviews: 'unconfirmed_interview', scheduled: 'scheduled', newer_messages: 'newer_message', unmatched_replies: 'unmatched_reply' }[g.key];
                const open = excludeOpen === (item.item_key + '|' + i);
                return (
                  <div key={i} style={{ opacity: item.excluded ? 0.6 : 1 }}>
                    <div className="mono" style={{ fontSize: 11, lineHeight: 1.6 }}>
                      {item.date || item.dated_on || ''} {describe(item)}
                      {g.key === 'unconfirmed_interviews' && item.date && !item.excluded && <button type="button" className="btn sm" style={{ marginLeft: 8 }} onClick={() => confirmHeld(item)}>It was held</button>}
                      {!item.excluded && !open && <button type="button" className="btn ghost sm" style={{ marginLeft: 8 }} onClick={() => { setExcludeOpen(item.item_key + '|' + i); setExcludeReason(''); }}>Exclude</button>}
                    </div>
                    {item.excluded && (
                      <div className="dim" style={{ fontSize: 10.5, marginLeft: 2 }}>
                        Excluded {item.excluded.on}: {item.excluded.reason}
                        {item.excluded.event_id && <button type="button" className="btn ghost sm" style={{ marginLeft: 6 }} onClick={() => undoExclude(item.excluded.event_id)}>Undo</button>}
                      </div>
                    )}
                    {open && (
                      <div className="row" style={{ gap: 6, marginTop: 3, marginBottom: 4 }}>
                        <input value={excludeReason} onChange={e => setExcludeReason(e.target.value)} placeholder="Why leave this as is?"
                          style={{ fontSize: 11, padding: '3px 6px', flex: 1, background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 5, color: 'var(--text)' }} />
                        <button type="button" className="btn sm" disabled={!excludeReason.trim()} onClick={() => exclude(kind, item)}>Save</button>
                        <button type="button" className="btn ghost sm" onClick={() => setExcludeOpen(null)}>Cancel</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── Recent changes (E-6): undo what you changed through the dashboard ────────────────────
// Lists the newest changes with what each did. Only the newest change on an application can be undone, so the files go
// back exactly as they were; an undo is recorded as a void, and the original stays in the history.
function RecentChanges() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const load = () => fetch('/api/events/recent?limit=15').then(r => r.json()).then(setData).catch(() => {});
  useEffect(() => { load(); }, []);
  const undo = (a) => {
    if (!window.confirm(`Undo: ${a.summary}${a.company ? ` (${a.company})` : ''}?`)) return;
    setBusy(a.event_id); setError('');
    window.tjkMutate(`/api/events/${a.event_id}/undo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) })
      .then(async r => { const body = await r.json().catch(() => ({})); if (!r.ok || body.error) throw new Error(body.error || 'Could not undo that.'); if (window.tjkRefreshApps) window.tjkRefreshApps(); return load(); })
      .catch(e => setError(e.message))
      .finally(() => setBusy(null));
  };
  if (!data || !data.enabled) return null;
  return (
    <div className="card padded-lg col" style={{ gap: 8 }}>
      <div className="card-head"><span className="card-title"><span className="dot" style={{ background: 'var(--accent)' }} />Recent changes</span></div>
      <div className="dim" style={{ fontSize: 12, lineHeight: 1.55 }}>Changes you made through the dashboard. Undo puts the files back exactly as they were; the change stays in the history. Only the newest change on a role can be undone.</div>
      {error && <div style={{ fontSize: 12, color: 'var(--red, #ef4444)' }}>{error}</div>}
      {data.actions.length === 0 && <div className="dim" style={{ fontSize: 12 }}>Nothing to undo.</div>}
      {data.actions.map(a => (
        <div key={a.event_id} className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 12 }}>
          <span className="mono dim" style={{ minWidth: 84 }}>{a.occurred_on}</span>
          <span style={{ flex: 1, minWidth: 220 }}>{a.summary}{a.company ? <span className="dim"> · {a.company}{a.role ? ` · ${a.role}` : ''}</span> : null}</span>
          <button type="button" className="btn sm" disabled={!a.undoable || busy === a.event_id} title={a.undoable ? '' : 'A newer change on this role has to be undone first.'} onClick={() => undo(a)}>Undo</button>
        </div>
      ))}
    </div>
  );
}

// ─── Data storage: what the event store would change, before anyone turns it on ────────
// Read-only. The button runs the dry run; nothing is written. Turning the store on is a command
// line step done with the person present, so this screen never offers to do it.
function DataStoragePanel() {
  const [status, setStatus] = useState(null);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showBytes, setShowBytes] = useState(false);

  useEffect(() => {
    fetch('/api/setup/event-store/status').then(r => r.json()).then(setStatus).catch(() => {});
  }, []);

  const runCheck = () => {
    setBusy(true); setError(''); setReport(null);
    fetch('/api/setup/event-store/preview', { method: 'POST' })
      .then(async r => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || 'The check could not run.');
        setReport(body);
      })
      .catch(e => setError(e.message))
      .finally(() => setBusy(false));
  };

  const on = status && status.switch === 'on';
  // An older database is stale while the switch is off, so turning it on again re-imports from the files.
  const needsReimport = status && !on && status.database_present;
  const badBytes = report ? (report.byte_checks || []).filter(c => !c.match) : [];
  const checks = report ? (report.checks || []) : [];
  const ready = report && report.ok;

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="ta-head">
        <div>
          <h1>Data storage</h1>
          <div className="sub">How trajecktory keeps your records, and what would change if you switched to the event store.</div>
        </div>
      </div>

      <div className="card padded-lg col" style={{ gap: 10 }}>
        <div className="card-head"><span className="card-title"><span className="dot" style={{ background: 'var(--accent)' }} />Right now</span></div>
        <div style={{ fontSize: 13, lineHeight: 1.6 }}>
          {!status && 'Loading...'}
          {status && !on && <>Your records are kept in plain files on this computer, and every save writes those files directly. The event store is <b>off</b>.</>}
          {status && on && <>The event store is <b>on</b>{status.flipped_at ? ` (since ${String(status.flipped_at).slice(0, 10)})` : ''}. Saves go through a change log, and your files are rebuilt from it.</>}
        </div>
      </div>

      {on && <RecentChanges />}

      <div className="card padded-lg col" style={{ gap: 12 }}>
        <div className="card-head"><span className="card-title"><span className="dot" style={{ background: 'var(--accent)' }} />What would change</span></div>
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.55 }}>
          This runs a practice import against a temporary copy. It reads every file, checks that each one can be rebuilt exactly as it is,
          and changes nothing. It takes about ten seconds.
        </div>
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <button type="button" className="btn primary" onClick={runCheck} disabled={busy}>{busy ? 'Checking every file...' : 'Check what would change'}</button>
          {error && <span style={{ fontSize: 12, color: 'var(--red, #ef4444)' }}>{error}</span>}
        </div>

        {report && (
          <div className="col" style={{ gap: 12 }}>
            <div style={{ padding: '10px 12px', borderRadius: 8, fontSize: 13, lineHeight: 1.5, background: ready ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)' }}>
              {ready
                ? <><b>Ready.</b> Every check passes. {report.events != null ? `${report.events.toLocaleString()} events would be imported.` : ''}</>
                : <><b>Not ready.</b> Nothing was changed. The reasons are below.</>}
            </div>
            {(report.errors || []).length > 0 && (
              <div className="col" style={{ gap: 4 }}>
                {report.errors.map((line, i) => <div key={i} style={{ fontSize: 12, lineHeight: 1.5 }}>{line}</div>)}
              </div>
            )}
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>What stays the same</div>
              {(report.will_not_change || []).map((line, i) => <div key={i} className="dim" style={{ fontSize: 12, lineHeight: 1.55 }}>{line}</div>)}
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>What would be added</div>
              {(report.will_add || []).map((line, i) => <div key={i} className="dim" style={{ fontSize: 12, lineHeight: 1.55 }}>{line}</div>)}
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Checks</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {checks.map((c, i) => (
                  <span key={i} className="mono" style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, background: c.match ? 'rgba(34,197,94,0.14)' : 'rgba(239,68,68,0.14)' }}>
                    {c.match ? '✓' : '✗'} {c.name}
                  </span>
                ))}
              </div>
              <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>
                {(report.byte_checks || []).length - badBytes.length} of {(report.byte_checks || []).length} files can be rebuilt byte for byte.
                {badBytes.length > 0 && (
                  <> <button type="button" className="btn sm" onClick={() => setShowBytes(v => !v)}>{showBytes ? 'Hide' : 'Show'} the {badBytes.length} that cannot</button></>
                )}
              </div>
              {showBytes && badBytes.map((c, i) => <div key={i} className="mono dim" style={{ fontSize: 11 }}>{c.file}</div>)}
            </div>
          </div>
        )}
      </div>

      <div className="card padded-lg col" style={{ gap: 8 }}>
        <div className="card-head"><span className="card-title"><span className="dot" style={{ background: 'var(--accent)' }} />Turning it on or off</span></div>
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.6 }}>
          This screen only checks. Switching is done from a terminal, with trajecktory and every script stopped, so nothing can write while it happens.
          It backs up your data folder first, imports, verifies again, and only then turns the store on.
        </div>
        <div className="mono" style={{ fontSize: 11, lineHeight: 1.7 }}>
          node scripts/event-store.mjs flip --apply{needsReimport ? ' --reimport' : ''} --no-other-writers<br />
          node scripts/event-store.mjs rollback --apply --no-other-writers
        </div>
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.6 }}>
          The second command turns it back off. It touches nothing else, because your files are correct either way.
        </div>
      </div>
    </div>
  );
}

function AboutPanel() {
  const [version, setVersion] = useState('');
  useEffect(() => {
    fetch('/api/system/version').then(r => r.json()).then(d => setVersion(d.version || '')).catch(() => {});
  }, []);
  const GH = 'https://github.com/michaelinghilterra-creator/trajecktory';
  const faqs = [
    { q: 'What is trajecktory?', a: 'An AI-assisted job-search command center: it tracks your pipeline, scores roles against your profile, drafts tailored resumes and outreach, and surfaces what to do next.' },
    { q: 'Does it apply to jobs for me?', a: 'No. It prepares everything (evaluation, resume, cover letter, form answers) but always stops before submit. You make the final call on every application.' },
    { q: 'Where does the AI run?', a: 'On your Claude plan by default (no API key needed) for writing features and Insights. An Anthropic API key is an optional faster path.' },
    { q: 'Where is my data?', a: 'Local. Your applications, reports, and contacts live in plain markdown files on your machine. Nothing is uploaded to a trajecktory server.' },
    { q: 'How do updates work?', a: 'A banner appears when a new version is available; one click updates and restarts. The Change Log tab shows what shipped.' },
    { q: 'Where did trajecktory come from?', a: 'trajecktory is built on career-ops by Santiago Fernández de Valderrama (santifer), an open-source, CLI-first job-search system released under the MIT License. trajecktory reshapes that foundation into a dashboard-driven product. Original project: github.com/santifer/career-ops.' },
  ];
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="ta-head">
        <div>
          <h1>About trajecktory</h1>
          <div className="sub">{version ? `v${version} · ` : ''}AI-assisted job search, on your terms.</div>
        </div>
      </div>
      <div className="card padded-lg col" style={{ gap: 12 }}>
        <div style={{ fontSize: 13, lineHeight: 1.6 }}>
          <b>trajecktory</b> turns a messy job hunt into a tracked, scored, AI-assisted pipeline. It reads your resume
          and goals once, then helps you evaluate roles, tailor materials, time your follow-ups, and see what's
          actually working, without ever sending anything on your behalf.
        </div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <a className="btn" href={GH} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>GitHub ↗</a>
        </div>
      </div>
      <div className="card padded-lg col" style={{ gap: 12 }}>
        <div className="card-head"><span className="card-title"><span className="dot" style={{ background: 'var(--accent)' }} />FAQ</span></div>
        {faqs.map((f, i) => (
          <div key={i} style={{ paddingBottom: 10, borderBottom: i < faqs.length - 1 ? '1px solid var(--border)' : 'none' }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 3 }}>{f.q}</div>
            <div className="dim" style={{ fontSize: 12, lineHeight: 1.55 }}>{f.a}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
