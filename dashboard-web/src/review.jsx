// Review tab — the weekly tracking view. The three floors with teeth, the
// leading indicators, the live rolling build-cap floor, and a one-field LinkedIn-connect
// logger. Reads the same numbers weekly-review.mjs reviews (GET
// /api/metrics/weekly and /api/review/status), so the screen and the CLI can
// never disagree. A blank source shows "not logged", never a fake zero.
const { useState: useStateRv, useEffect: useEffectRv, useCallback: useCallbackRv, useRef: useRefRv } = React;

// Logging a reply against an application can change that application (a Rejected or interview-stage flip), and the
// list the Pipeline reads is held in the page. Ask the app to re-sync it now; if it cannot, the list still re-syncs
// the next time the window is focused.
const refreshApplications = () => { try { if (typeof window.tjkRefreshApps === 'function') window.tjkRefreshApps(); } catch { /* re-synced on the next focus */ } };

function floorTone(r) {
  if (!r.available) return { color: 'var(--text-mute)', label: 'not logged' };
  return r.met
    ? { color: 'var(--green)', label: 'on track' }
    : { color: 'var(--red)', label: 'below floor' };
}

function ReviewFloor({ r }) {
  const t = floorTone(r);
  return (
    <div className="kpi">
      <span className="kpi-label">{r.label}</span>
      <span className="kpi-value" style={{ color: t.color }}>{r.available ? `${r.value}${r.unit || ''}` : '-'}</span>
      <span className="dim mono" style={{ fontSize: 11 }}>
        floor {r.floor}{r.unit || ''} · <span style={{ color: t.color }}>{t.label}</span>
      </span>
    </div>
  );
}

function ReviewIndicator({ label, m }) {
  const avail = m && m.available;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 2px', borderBottom: '1px solid var(--border)' }}>
      <span style={{ fontSize: 13 }}>{label}</span>
      <span className="mono" style={{ fontSize: 13, fontWeight: 600, color: avail ? 'var(--text)' : 'var(--text-mute)' }}>
        {avail ? m.value : 'not logged'}
      </span>
    </div>
  );
}

function ReviewRate({ label, rate }) {
  const value = !rate ? 'not logged' : rate.sufficient ? `${Math.round(rate.pct)}%` : `${rate.k} of ${rate.n}`;
  const detail = rate && !rate.sufficient ? 'too few to rate' : rate ? `${rate.k} of ${rate.n}; ${Math.round(rate.lo)} to ${Math.round(rate.hi)}%` : '';
  return <div title={detail} tabIndex="0" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 2px', borderBottom: '1px solid var(--border)' }}><span style={{ fontSize: 13 }}>{label}</span><span className="mono" style={{ fontSize: 13, fontWeight: 600, color: rate ? 'var(--text)' : 'var(--text-mute)' }}>{value}</span></div>;
}

// Week-over-week trend, read from the FROZEN review log (status.history, which
// GET /api/review/status already returns). Each row is one floor across recent
// weeks; the values are the numbers AS THEY WERE at review time, so a past week
// never moves even as live data (or the cadence template) changes underneath. Δ
// is the change from the previous logged week, so the direction of travel is the
// headline. Running the review is what appends a week here.
const WOW_FLOORS = [
  { key: 'verifiedTouches',  label: 'Verified touches',  unit: '' },
  { key: 'linkedinConnects', label: 'LinkedIn touches',  unit: '' },
  { key: 'cadencePct',       label: 'Cadence',           unit: '%' },
];
const WOW_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function wowWeekLabel(week) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(week || '');
  return m ? `${WOW_MONTHS[+m[2] - 1]} ${+m[3]}` : (week || '?');
}
function wowCellColor(f) {
  if (!f || !f.available) return 'var(--text-mute)';
  return f.met ? 'var(--green)' : 'var(--red)';
}
const WOW_TH = { textAlign: 'right', padding: '6px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text-mute)', whiteSpace: 'nowrap' };
const WOW_TH_L = { ...WOW_TH, textAlign: 'left' };
const WOW_TD = { textAlign: 'right', padding: '6px 12px', whiteSpace: 'nowrap' };
const WOW_TD_L = { textAlign: 'left', padding: '6px 12px', fontSize: 13 };

// Debriefs due: interview rounds on file whose current status is an interview
// stage with no debrief note yet (GET /api/interview/debriefs/pending). This is
// the ONLY way to capture a debrief for a round that already happened; the
// on-transition prompt only fires going forward. Clicking a row opens the same
// window.DebriefModal used elsewhere, so past rounds are captured through one path.
function DebriefsDue({ pending, onOpen }) {
  if (pending == null) return null; // still loading — stay quiet, no flicker
  const n = pending.length;
  return (
    <>
      <h3 style={{ margin: '0 0 4px' }}>Debriefs due{n ? ` (${n})` : ''}</h3>
      <p className="dim" style={{ fontSize: 12, marginTop: 0, marginBottom: 8 }}>
        Interview rounds on file with no debrief captured. The objection is the whole point, and it fades fast.
      </p>
      {n === 0 ? (
        <div className="card dim" style={{ marginBottom: 24 }}>No debriefs due. Every interview round on file has one.</div>
      ) : (
        <div className="card" style={{ padding: '4px 16px', marginBottom: 24, borderLeft: '3px solid var(--accent)' }}>
          {pending.map(p => (
            <div key={`${p.id}:${p.stage}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '8px 2px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ minWidth: 0 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{p.company}</span>{' '}
                <span className="dim" style={{ fontSize: 12 }}>· {p.role || 'role n/a'} · {p.stage}</span>
              </div>
              <button className="btn accent sm" style={{ flexShrink: 0 }}
                onClick={() => onOpen({ appId: p.id, company: p.company, role: p.role, stage: p.stage })}>
                Add debrief
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// Gmail sync panel: reconnect + the read-only sweep that catches missed
// communications. Reconnect (window.location → /api/google/auth-start) is the
// anchor: the June token died and only re-consent mints a new one. "Check email"
// runs a READ-ONLY preview (bounce dry-run + replies) so missed bounces and
// replies are seen before anything is written; only a hard bounce flip is
// applied here (unambiguous, and it corrects the reply-rate denominator).
// Logging a reply against a specific application comes next (needs app selection).
const GMAIL_SINCE = '2026-06-01';

function replyCompany(reply) {
  return reply.contact ? reply.contact.company : (reply.companyGuess ? reply.companyGuess.company : '');
}

const fetchReviewPeople = (company) => fetch(`/api/people/by-company/${encodeURIComponent(company)}`)
  .then(r => r.ok ? r.json() : { people: [] })
  .then(d => Array.isArray(d.people) ? d.people : []);

function reviewContact(person) {
  if (!person) return null;
  const [source, id] = person.ref.split(':');
  return { source, id, company: person.company, name: person.name };
}

function logEarlierEmails({ personRef, appId, msgIds, name, toast }) {
  if (!msgIds.length) return Promise.resolve(false);
  return fetch('/api/google/history/backfill', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ personRef, appId, msgIds }),
  }).then(async response => ({ ok: response.ok, data: await response.json() }))
    .then(({ ok, data }) => {
      if (!ok || data.error) throw new Error(data.error || 'Earlier emails could not be logged.');
      const duplicates = data.duplicates || 0;
      const failed = Array.isArray(data.failed) ? data.failed : [];
      toast && toast(`Logged ${data.logged || 0} earlier email(s) on ${name}${duplicates > 0 ? `, ${duplicates} were already there` : ''}.`, 'success');
      if (failed.length > 0) toast && toast(`${failed.length} earlier email(s) could not be logged.`, 'error');
      return true;
    })
    .catch(error => {
      toast && toast(error.message || 'Earlier emails could not be logged.', 'error');
      return false;
    });
}

function NewPersonCard({ sender, company, role, busy, error, searchHistory, onCreate, onCancel }) {
  const [name, setName] = useStateRv(sender.name || '');
  const [title, setTitle] = useStateRv('');
  const [email, setEmail] = useStateRv(sender.isRelay ? '' : (sender.address || ''));
  const [history, setHistory] = useStateRv({ state: 'loading', count: 0, skipped: 0, truncated: false, items: [] });
  const [includeHistory, setIncludeHistory] = useStateRv(true);
  const historyGenerationRef = useRefRv(0);
  const runHistorySearch = fields => {
    const generation = ++historyGenerationRef.current;
    setIncludeHistory(true);
    setHistory({ state: 'loading', count: 0, skipped: 0, truncated: false, items: [] });
    Promise.resolve(searchHistory(fields))
      .then(data => {
        if (historyGenerationRef.current !== generation) return;
        setHistory({
          state: 'ready',
          count: data.count || 0,
          skipped: data.skipped || 0,
          truncated: !!data.truncated,
          items: Array.isArray(data.items) ? data.items : [],
        });
      })
      .catch(() => {
        if (historyGenerationRef.current !== generation) return;
        setHistory({ state: 'error', count: 0, skipped: 0, truncated: false, items: [] });
      });
  };
  useEffectRv(() => {
    runHistorySearch({ name: sender.name || '', email: sender.isRelay ? '' : (sender.address || '') });
    return () => { historyGenerationRef.current++; };
  }, []);
  const eligibleHistory = history.items.filter(item => item.skip === null);
  const historyTarget = name.trim() || email.trim() || sender.address;
  const historyMsgIds = history.state === 'ready' && includeHistory && history.count > 0
    ? eligibleHistory.map(item => item.msgId)
    : [];
  const fieldStyle = {
    fontSize: 12, padding: '5px 7px', background: 'var(--panel-2)', border: '1px solid var(--border)',
    borderRadius: 5, color: 'var(--text)', minWidth: 0, flex: '1 1 150px',
  };
  return (
    <div aria-label={`Create contact${role ? ` for ${role}` : ''}`}
      style={{ marginTop: 7, padding: 10, border: '1px solid var(--yellow, #f59e0b)', borderRadius: 6, background: 'var(--panel-2)' }}>
      <div style={{ fontWeight: 600 }}>No contact for {sender.name || sender.address} at {company}.</div>
      <div className="dim" style={{ marginTop: 3 }}>
        Creating one adds them to your referral list as Responded and logs this reply on their card.
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 7, flexWrap: 'wrap' }}>
        <input value={name} onChange={event => setName(event.target.value)} placeholder="Name" required style={fieldStyle} />
        <input value={title} onChange={event => setTitle(event.target.value)} placeholder="Senior Recruiter" style={fieldStyle} />
        <input value={email} onChange={event => setEmail(event.target.value)}
          placeholder={sender.isRelay ? 'Jobvite relay, no direct address' : 'Email'} style={fieldStyle} />
      </div>
      <div className="dim" style={{ marginTop: 6, fontSize: 11.5 }}>
        {history.state === 'loading' ? `Looking for earlier emails with ${historyTarget}...` : null}
        {history.state === 'error' ? 'Could not check Gmail for earlier emails. You can still create the contact.' : null}
        {history.state === 'ready' && history.count === 0
          ? `No earlier emails found.${history.skipped > 0 ? ` ${history.skipped} automated messages left out.` : ''}`
          : null}
        {history.state === 'ready' && history.count > 0 ? (
          <>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', color: 'var(--text)' }}>
              <input type="checkbox" checked={includeHistory} onChange={event => setIncludeHistory(event.target.checked)} />
              <span>Log the {history.count} earlier email(s) with {name.trim() || email.trim() || sender.address} on this card too</span>
            </label>
            <div style={{ marginTop: 4 }}>
              {eligibleHistory.slice(0, 6).map(item => (
                <div key={item.msgId}>{String(item.date || '').slice(0, 10)} · {item.direction === 'Sent' ? 'Sent' : 'Received'} · {item.subject || '(no subject)'}</div>
              ))}
              {eligibleHistory.length > 6 ? <div>and {eligibleHistory.length - 6} more</div> : null}
              {history.skipped > 0 ? <div>{history.skipped} automated messages left out</div> : null}
              {history.truncated ? <div>Showing the most recent matches only</div> : null}
            </div>
          </>
        ) : null}
      </div>
      {error ? <div style={{ color: 'var(--red)', marginTop: 6 }}>{error}</div> : null}
      <div style={{ display: 'flex', gap: 6, marginTop: 7 }}>
        <button className="btn sm" onClick={() => onCreate({ name: name.trim(), title: title.trim(), email: email.trim(), historyMsgIds })}
          disabled={busy || !name.trim()}>Create and log</button>
        <button className="btn ghost sm" onClick={() => runHistorySearch({ name: name.trim(), email: email.trim() })}
          disabled={busy}>Search again</button>
        <button className="btn ghost sm" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </div>
  );
}

function AppSearch({ onPick }) {
  const [open, setOpen] = useStateRv(false);
  const [query, setQuery] = useStateRv('');
  const [applications, setApplications] = useStateRv(null);
  const [loading, setLoading] = useStateRv(false);
  const [error, setError] = useStateRv(false);
  useEffectRv(() => {
    if (!open || applications !== null || loading || error) return;
    setLoading(true);
    setError(false);
    fetch('/api/applications')
      .then(response => {
        if (!response.ok) throw new Error('applications request failed');
        return response.json();
      })
      .then(data => setApplications(Array.isArray(data) ? data : []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [open, applications, loading, error]);
  const needle = query.trim().toLowerCase();
  const matches = needle && applications
    ? applications.filter(app => `#${app.id} ${app.company || ''} ${app.role || ''}`.toLowerCase().includes(needle)).slice(0, 8)
    : [];
  return (
    <div style={{ position: 'relative' }}>
      <button className="btn ghost sm" onClick={() => setOpen(current => !current)}>Other application...</button>
      {open ? (
        <div style={{ marginTop: 5, padding: 6, border: '1px solid var(--border)', borderRadius: 5, background: 'var(--panel-2)', minWidth: 260 }}>
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search company, role or #"
            style={{ width: '100%', boxSizing: 'border-box', fontSize: 12, padding: '4px 6px', background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 4, color: 'var(--text)' }} />
          {loading ? <div className="dim" style={{ marginTop: 4 }}>Loading applications...</div> : null}
          {error ? <div style={{ marginTop: 4, color: 'var(--red)' }}>Could not load applications.</div> : null}
          {matches.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
              {matches.map(app => (
                <button key={app.id} className="btn ghost sm" style={{ textAlign: 'left' }} onClick={() => {
                  onPick({ id: app.id, role: app.role, status: app.status, applyDate: null, company: app.company, collapsedIds: [] });
                  setOpen(false);
                  setQuery('');
                }}>#{app.id} {app.company} · {app.role} · {app.status}</button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function applicationOptionText(app, company) {
  const employer = app.company && app.company !== company ? `${app.company} · ` : '';
  const duplicates = Array.isArray(app.collapsedIds) && app.collapsedIds.length ? ` · +${app.collapsedIds.length} duplicate` : '';
  return `${employer}${app.role} · ${app.status} · ${app.applyDate ? `applied ${app.applyDate}` : 'no apply date'}${duplicates}`;
}

function applicationOptionTitle(app) {
  return Array.isArray(app.collapsedIds) && app.collapsedIds.length
    ? `Also tracked as ${app.collapsedIds.map(id => `#${id}`).join(', ')}`
    : undefined;
}

// One reply row, made actionable. The reply resolves to one or more candidate
// applications (server-attached by company); the user picks when there is more
// than one, then Log (note only) or Rejected. Each POSTs to the
// existing /replies/:msgId/:action, which logs a note and (for the status ones)
// flips the application status. Once acted, the row shows a confirmation.
function ReplyRow({ reply, toast }) {
  const baseCands = reply.candidateApps || [];
  const [extraCands, setExtraCands] = useStateRv([]);
  const cands = [...baseCands, ...extraCands.filter(extra => !baseCands.some(candidate => candidate.id === extra.id))];
  const preferredInitial = reply.preselectAppId ?? (cands.length === 1 ? cands[0].id : null);
  const initial = cands.some(candidate => candidate.id === preferredInitial) ? preferredInitial : null;
  const [appId, setAppId] = useStateRv(initial);
  const [done, setDone] = useStateRv(null);
  const [busy, setBusy] = useStateRv(false);
  // E-3: set when the server holds the message for an acknowledgement (older than the application, or automated).
  const [guard, setGuard] = useStateRv(null);
  // The auto-detected sentiment is a coarse keyword guess ("next steps" reads
  // positive even on a bland info email), so it is an editable override, not a
  // verdict. Whatever it is set to is what gets written into the logged note.
  const [sentiment, setSentiment] = useStateRv(reply.sentiment || 'neutral');
  const peopleGenerationRef = useRefRv(0);
  const [people, setPeople] = useStateRv([]);
  const [personRef, setPersonRef] = useStateRv('');
  const [newPerson, setNewPerson] = useStateRv(null);
  const [createError, setCreateError] = useStateRv('');
  const company = replyCompany(reply);
  const picked = cands.find(a => a.id === appId);
  const pickedCompany = picked?.company || company;
  const pickedPerson = people.find(person => person.ref === personRef);
  const contact = reply.contact || reviewContact(pickedPerson);
  const tag = reply.companyGuess ? `≈ ${reply.companyGuess.company}` : (reply.contact ? reply.contact.company : '');

  useEffectRv(() => {
    const generation = ++peopleGenerationRef.current;
    setPersonRef('');
    setPeople([]);
    // An ATS relay sender opens on the automated choice; the person can change it.
    if (reply.fromIsRelay && !reply.contact) setPersonRef('__automated__');
    if (reply.contact || !appId || !pickedCompany) return;
    fetchReviewPeople(pickedCompany)
      .then(nextPeople => {
        if (peopleGenerationRef.current === generation) setPeople(nextPeople);
      })
      .catch(() => {
        if (peopleGenerationRef.current === generation) setPeople([]);
      });
    return () => { peopleGenerationRef.current++; };
  }, [appId, pickedCompany, reply.contact, reply.fromIsRelay]);

  const act = (action, extra = {}) => {
    const noApp = action === 'dismiss' || action === 'not-related' || action === 'unmatched';
    const actionContact = extra.contact || contact;
    const automated = !noApp && !actionContact && personRef === '__automated__';
    if (!noApp && !appId) { toast && toast('Pick which application this reply belongs to.', 'error'); return; }
    if (!noApp && !actionContact && !automated) {
      if (action === 'log' || action === 'rejected') {
        setCreateError('');
        setNewPerson({ action });
      } else {
        toast && toast('Pick who this reply was from.', 'error');
      }
      return;
    }
    setBusy(true);
    setGuard(null);
    const body = action === 'dismiss' ? {}
      : action === 'not-related' ? { from: reply.from }   // sender, so future emails from them are suppressed too
      // E-4: park it on the unmatched list with its evidence; nothing is attached.
      : action === 'unmatched' ? { from: reply.from, fromName: reply.fromName || '', subject: reply.subject, snippet: reply.snippet || reply.bodyPreview, date: reply.date, threadId: reply.threadId, company }
      // Sentiment is the user's override. The identifying fields are fallbacks if
      // the server cannot re-fetch the full message from Gmail by its message id.
      : { appId, company: pickedCompany, contact: actionContact, ...(automated ? { automated: true } : {}), sentiment: extra.sentiment || sentiment, pickConfirmed: true, ...(extra.acknowledged ? { acknowledged: true } : {}), from: reply.from, subject: reply.subject, snippet: reply.snippet, bodyPreview: reply.bodyPreview, date: reply.date, threadId: reply.threadId };
    return fetch(`/api/google/replies/${encodeURIComponent(reply.msgId)}/${action}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(r => r.json())
      .then(res => {
        // E-3: an old or automated message is held until the person confirms, logs it as neutral, or dismisses it.
        // Remember the action that was held, so "anyway" repeats it (a held Rejected must still flip the status).
        if (res.guard && res.guard.reason === 'needs_acknowledgement') { setGuard({ ...res.guard, heldAction: action }); return; }
        if (res.needsContact) {
          setCreateError('');
          setNewPerson({ action, suggestedName: res.suggestedName || '', suggestedEmail: res.suggestedEmail || '' });
          return;
        }
        if (res.error) { toast && toast(res.error, 'error'); return; }
        if (!noApp) refreshApplications(); // an attach can flip the application's status
        setNewPerson(null);
        setDone(action === 'unmatched' ? 'unmatched' : action === 'dismiss' ? 'dismissed' : action === 'not-related' ? 'not-related' : (res.statusFlip || 'logged'));
        const toastText = action === 'unmatched' ? 'Parked on the unmatched list' : action === 'dismiss' ? 'Dismissed' : action === 'not-related' ? 'Marked not job-related' : (res.statusFlip ? `Marked ${res.statusFlip}` : 'Reply logged');
        toast && toast(`${toastText}${automated ? ' (automated, no person)' : ''}`, 'success');
        return true;
      })
      .catch(e => { toast && toast(e.message, 'error'); return false; }).finally(() => setBusy(false));
  };

  const createAndAct = ({ name, title, email, historyMsgIds }) => {
    setBusy(true);
    setCreateError('');
    const target = `${pickedCompany} - ${picked ? picked.role : ''}`.replace(/\s+-\s*$/, '').trim();
    return fetch('/api/people/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, company: pickedCompany, email, title, target }),
    }).then(async response => ({ ok: response.ok, data: await response.json() }))
      .then(({ ok, data }) => {
        if (!ok || data.error) {
          setCreateError(data.error || 'Could not create this contact.');
          setBusy(false);
          return;
        }
        const [source, id] = String(data.ref || '').split(':');
        const createdContact = { source, id, company: data.company, name: data.name };
        const nextAction = newPerson.action;
        setNewPerson(null);
        setCreateError('');
        setBusy(false);
        if (data.existed) toast && toast(`Already on file as ${data.name}. Logged on them.`, 'success');
        return Promise.resolve(act(nextAction, { contact: createdContact })).then(logged => {
          if (!logged || !historyMsgIds.length) return logged;
          return logEarlierEmails({ personRef: data.ref, appId, msgIds: historyMsgIds, name: data.name, toast });
        });
      })
      .catch(error => { setCreateError(error.message); setBusy(false); });
  };

  return (
    <div style={{ padding: '6px 2px', borderBottom: '1px solid var(--border)', fontSize: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{reply.from} · {reply.subject || '(no subject)'}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <select value={sentiment} onChange={e => setSentiment(e.target.value)}
            title="Auto-detected sentiment is a rough keyword guess. Override it if wrong; the value you set is recorded with the logged note."
            className="mono"
            style={{ fontSize: 12, padding: '2px 4px', background: 'transparent', border: '1px solid var(--border)', borderRadius: 4, cursor: 'pointer',
              color: sentiment === 'negative' ? 'var(--red)' : sentiment === 'positive' ? 'var(--green)' : 'var(--text-mute)' }}>
            <option value="negative">negative</option>
            <option value="positive">positive</option>
            <option value="neutral">neutral</option>
          </select>
          {tag ? <span className="dim mono">· {tag}</span> : null}
        </div>
      </div>
      {reply.contact ? <div className="dim" style={{ marginTop: 3 }}>From {reply.contact.name}</div> : null}
      {guard && !done ? (
        <div style={{ marginTop: 5, padding: '6px 8px', border: '1px solid var(--yellow, #f59e0b)', borderRadius: 5 }}>
          <div>{guard.warnings.map(w => w.type === 'older_than_application'
            ? `This message is dated ${w.message_on}, before you applied (${w.apply_date}).`
            : `This looks automated (${String(w.kind).replace(/_/g, ' ')}).`).join(' ')}</div>
          <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
            <button className="btn ghost sm" onClick={() => act(guard.heldAction || 'log', { acknowledged: true })} disabled={busy}>{!guard.heldAction || guard.heldAction === 'log' ? 'Log anyway' : guard.heldAction === 'rejected' ? 'Mark Rejected anyway' : `Mark ${guard.heldAction} anyway`}</button>
            <button className="btn ghost sm" onClick={() => act('log', { acknowledged: true, sentiment: 'neutral' })} disabled={busy}>Log as neutral</button>
            <button className="btn ghost sm" onClick={() => act('dismiss')} disabled={busy}>Dismiss</button>
          </div>
        </div>
      ) : null}
      {done ? (
        <div style={{ marginTop: 4, color: 'var(--green)' }}>✓ {done === 'logged' ? 'Logged' : done === 'unmatched' ? 'Parked as unmatched' : done === 'dismissed' ? 'Dismissed' : done === 'not-related' ? 'Not job-related' : `Marked ${done}`}{picked && done !== 'not-related' ? ` · ${picked.role}` : ''}</div>
      ) : cands.length === 0 ? (
        <div style={{ display: 'flex', gap: 8, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="dim">No matching application on file{company ? ` for ${company}` : ''}.</span>
          <AppSearch onPick={app => {
            setExtraCands(current => current.some(candidate => candidate.id === app.id) ? current : [...current, app]);
            setAppId(app.id);
          }} />
          <button className="btn ghost sm" onClick={() => act('unmatched')} disabled={busy} title="Keep this on the unmatched list with its evidence, to attach later.">Unmatched</button>
          <button className="btn ghost sm" onClick={() => act('dismiss')} disabled={busy} title="Hide just this email.">Dismiss</button>
          <button className="btn ghost sm" onClick={() => act('not-related')} disabled={busy} title="Not about your job search. Hide it and stop surfacing future emails from this sender.">Not job-related</button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 6, marginTop: 5, alignItems: 'center', flexWrap: 'wrap' }}>
          {!initial ? <span className="dim">{cands.length > 1 ? `${cands.length} applications at this employer. Pick the one this is about.` : 'Pick one.'}</span> : null}
          <select value={appId || ''} onChange={e => setAppId(parseInt(e.target.value, 10))}
            style={{ fontSize: 12, padding: '2px 6px', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 5, color: 'var(--text)' }}>
            {!appId ? <option value="" disabled>Select an application</option> : null}
            {cands.map(a => <option key={a.id} value={a.id} title={applicationOptionTitle(a)}>{applicationOptionText(a, company)}</option>)}
          </select>
          <AppSearch onPick={app => {
            setExtraCands(current => current.some(candidate => candidate.id === app.id) ? current : [...current, app]);
            setAppId(app.id);
          }} />
          {!reply.contact && appId ? (
            <select value={personRef} onChange={e => {
              if (e.target.value === '__new__') {
                setPersonRef('');
                setCreateError('');
                setNewPerson({ action: 'log' });
              } else {
                setPersonRef(e.target.value);
                setNewPerson(null);
              }
            }}
              style={{ fontSize: 12, padding: '2px 6px', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 5, color: 'var(--text)' }}>
              <option value="">Select a person</option>
              {people.map(person => <option key={person.ref} value={person.ref}>{person.name}{person.title ? ` · ${person.title}` : ''}</option>)}
              <option value="__automated__">Automated sender (no person)</option>
              <option value="__new__">+ New person</option>
            </select>
          ) : null}
          {!reply.contact && appId && people.length === 0 && personRef !== '__automated__' ? (
            <button className="btn ghost sm" onClick={() => { setCreateError(''); setNewPerson({ action: 'log' }); }}>Add as new contact</button>
          ) : null}
          {sentiment === 'negative' ? (
            <>
              <button className="btn sm" onClick={() => act('rejected')} disabled={busy || !appId}>Mark rejected</button>
              <button className="btn ghost sm" onClick={() => act('log')} disabled={busy || !appId}>Log</button>
            </>
          ) : (
            <>
              <button className="btn sm" onClick={() => act('log')} disabled={busy || !appId}>Log</button>
              <button className="btn ghost sm" onClick={() => act('rejected')} disabled={busy || !appId}>Rejected</button>
            </>
          )}
          <button className="btn ghost sm" onClick={() => act('unmatched')} disabled={busy} title="None of these fit. Keep it on the unmatched list with its evidence.">Unmatched</button>
          <button className="btn ghost sm" onClick={() => act('dismiss')} disabled={busy} title="Hide just this email.">Dismiss</button>
          <button className="btn ghost sm" onClick={() => act('not-related')} disabled={busy} title="This email isn't about your job search. Hide it and stop surfacing future emails from this sender.">Not job-related</button>
        </div>
      )}
      {newPerson ? <NewPersonCard
        sender={{
          address: reply.from || newPerson.suggestedEmail || '',
          name: reply.fromName || newPerson.suggestedName || '',
          isRelay: !!reply.fromIsRelay,
        }}
        company={pickedCompany} role={picked?.role || ''} busy={busy} error={createError}
        searchHistory={fields => fetch('/api/google/history/preview', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ msgId: reply.msgId, name: fields.name, email: fields.email, appId }),
        }).then(response => response.json().then(data => {
          if (!response.ok || data.error) throw new Error(data.error || 'history search failed');
          return data;
        }))}
        onCreate={createAndAct}
        onCancel={() => { setNewPerson(null); setCreateError(''); }}
      /> : null}
    </div>
  );
}

// E-4: messages the person parked because no application fit, or because they could not tell which. Each shows its
// evidence (sender, subject, date, snippet) and the applications that could fit now; attaching needs an explicit pick.
function UnmatchedList({ toast, refreshKey }) {
  const [items, setItems] = useStateRv([]);
  const [picks, setPicks] = useStateRv({});
  const [peopleByMessage, setPeopleByMessage] = useStateRv({});
  const [personPicks, setPersonPicks] = useStateRv({});
  const [newPeople, setNewPeople] = useStateRv({});
  const [createErrors, setCreateErrors] = useStateRv({});
  const [extraCandidatesByMessage, setExtraCandidatesByMessage] = useStateRv({});
  const [busy, setBusy] = useStateRv(null);
  const [tick, setTick] = useStateRv(0);
  const peopleGenerationsRef = useRefRv({});
  const preselectedRef = useRefRv({});
  const candidatesFor = useCallbackRv(item => {
    const suggestions = item.suggestions || [];
    const extras = extraCandidatesByMessage[item.msgId] || [];
    return [...suggestions, ...extras.filter(extra => !suggestions.some(candidate => candidate.id === extra.id))];
  }, [extraCandidatesByMessage]);
  const pickApplication = useCallbackRv((item, appId, appOverride = null) => {
    const app = appOverride || candidatesFor(item).find(candidate => candidate.id === appId);
    const company = app?.company || item.company;
    const generation = (peopleGenerationsRef.current[item.msgId] || 0) + 1;
    peopleGenerationsRef.current[item.msgId] = generation;
    setPicks(current => ({ ...current, [item.msgId]: appId }));
    setPersonPicks(current => ({ ...current, [item.msgId]: item.fromIsRelay ? '__automated__' : '' }));
    setPeopleByMessage(current => ({ ...current, [item.msgId]: [] }));
    if (!company) return;
    fetchReviewPeople(company)
      .then(people => {
        if (peopleGenerationsRef.current[item.msgId] === generation) {
          setPeopleByMessage(current => ({ ...current, [item.msgId]: people }));
        }
      })
      .catch(() => {
        if (peopleGenerationsRef.current[item.msgId] === generation) {
          setPeopleByMessage(current => ({ ...current, [item.msgId]: [] }));
        }
      });
  }, [candidatesFor]);
  useEffectRv(() => {
    fetch('/api/google/replies/unmatched').then(r => r.json()).then(d => setItems(d.items || [])).catch(() => {});
  }, [refreshKey, tick]);
  useEffectRv(() => {
    items.forEach(item => {
      if (!item.preselectAppId || Object.prototype.hasOwnProperty.call(picks, item.msgId) || preselectedRef.current[item.msgId]) return;
      preselectedRef.current[item.msgId] = true;
      pickApplication(item, item.preselectAppId);
    });
  }, [items, picks, pickApplication]);
  if (!items.length) return null;
  const openNewPerson = (item, action = 'log') => {
    setCreateErrors(current => ({ ...current, [item.msgId]: '' }));
    setNewPeople(current => ({ ...current, [item.msgId]: { action } }));
  };
  const act = (item, action, extra = {}) => {
    const appId = picks[item.msgId];
    const attaches = action === 'log' || action === 'rejected';
    if (attaches && !appId) { toast && toast('Pick which application this belongs to.', 'error'); return Promise.resolve(false); }
    const people = peopleByMessage[item.msgId] || [];
    const person = people.find(candidate => candidate.ref === personPicks[item.msgId]);
    const selected = { contact: reviewContact(person) };
    const contact = extra.contact || selected.contact;
    const automated = attaches && !contact && personPicks[item.msgId] === '__automated__';
    if (attaches && !contact && !automated) { openNewPerson(item, action); return Promise.resolve(false); }
    setBusy(item.msgId);
    const body = attaches
      ? { appId, company: (candidatesFor(item).find(candidate => candidate.id === appId) || {}).company || item.company, contact, ...(automated ? { automated: true } : {}), pickConfirmed: true, from: item.from, subject: item.subject, snippet: item.snippet, bodyPreview: item.snippet, date: item.date, threadId: item.threadId }
      : {};
    return fetch(`/api/google/replies/${encodeURIComponent(item.msgId)}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(r => r.json())
      .then(res => {
        if (res.error) { toast && toast(res.error, 'error'); return false; }
        const toastText = action === 'log' ? 'Attached' : action === 'rejected' ? 'Marked rejected' : 'Dismissed';
        toast && toast(`${toastText}${automated ? ' (automated, no person)' : ''}`, 'success');
        if (action === 'log') refreshApplications();
        if (action === 'rejected') refreshApplications();
        setTick(t => t + 1);
        return attaches;
      })
      .catch(e => { toast && toast(e.message, 'error'); return false; }).finally(() => setBusy(null));
  };
  const createAndAttach = (item, { name, title, email, historyMsgIds }) => {
    const appId = picks[item.msgId];
    const app = candidatesFor(item).find(candidate => candidate.id === appId);
    const company = app?.company || item.company;
    const target = `${company} - ${app ? app.role : ''}`.replace(/\s+-\s*$/, '').trim();
    setBusy(item.msgId);
    setCreateErrors(current => ({ ...current, [item.msgId]: '' }));
    return fetch('/api/people/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, company, email, title, target }),
    }).then(async response => ({ ok: response.ok, data: await response.json() }))
      .then(({ ok, data }) => {
        if (!ok || data.error) {
          setCreateErrors(current => ({ ...current, [item.msgId]: data.error || 'Could not create this contact.' }));
          setBusy(null);
          return;
        }
        const [source, id] = String(data.ref || '').split(':');
        const contact = { source, id, company: data.company, name: data.name };
        const nextAction = (newPeople[item.msgId] || {}).action || 'log';
        setNewPeople(current => { const next = { ...current }; delete next[item.msgId]; return next; });
        setCreateErrors(current => { const next = { ...current }; delete next[item.msgId]; return next; });
        setBusy(null);
        if (data.existed) toast && toast(`Already on file as ${data.name}. Logged on them.`, 'success');
        return Promise.resolve(act(item, nextAction, { contact })).then(attached => {
          if (!attached || !historyMsgIds.length) return attached;
          return logEarlierEmails({ personRef: data.ref, appId, msgIds: historyMsgIds, name: data.name, toast });
        });
      })
      .catch(error => {
        setCreateErrors(current => ({ ...current, [item.msgId]: error.message }));
        setBusy(null);
      });
  };
  return (
    <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
      <div style={{ fontWeight: 600, fontSize: 13 }}>Unmatched ({items.length})</div>
      <div className="dim" style={{ fontSize: 11.5, marginBottom: 4 }}>Nothing here is attached until you pick an application.</div>
      {items.map(it => {
        const candidates = candidatesFor(it);
        const selectedApp = candidates.find(candidate => candidate.id === picks[it.msgId]);
        return (
        <div key={it.msgId} style={{ padding: '6px 2px', borderBottom: '1px solid var(--border)', fontSize: 12 }}>
          <div>{it.from} · {it.subject || '(no subject)'} <span className="dim mono">· {String(it.date || '').slice(0, 10)}</span></div>
          {it.snippet ? <div className="dim" style={{ marginTop: 2 }}>{it.snippet}</div> : null}
          <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' }}>
            {candidates.length ? (
              <select value={picks[it.msgId] || ''} onChange={e => pickApplication(it, parseInt(e.target.value, 10))}
                style={{ fontSize: 12, padding: '2px 6px', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 5, color: 'var(--text)' }}>
                <option value="" disabled>Select an application</option>
                {candidates.map(a => <option key={a.id} value={a.id} title={applicationOptionTitle(a)}>{applicationOptionText(a, it.company)}</option>)}
              </select>
            ) : <span className="dim">No application on file{it.company ? ` for ${it.company}` : ''}.</span>}
            <AppSearch onPick={app => {
              setExtraCandidatesByMessage(current => {
                const extras = current[it.msgId] || [];
                return extras.some(candidate => candidate.id === app.id) ? current : { ...current, [it.msgId]: [...extras, app] };
              });
              pickApplication(it, app.id, app);
            }} />
            {picks[it.msgId] ? (
              <select value={personPicks[it.msgId] || ''} onChange={e => {
                if (e.target.value === '__new__') {
                  setPersonPicks(current => ({ ...current, [it.msgId]: '' }));
                  openNewPerson(it, 'log');
                } else setPersonPicks(current => ({ ...current, [it.msgId]: e.target.value }));
              }}
                style={{ fontSize: 12, padding: '2px 6px', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: 5, color: 'var(--text)' }}>
                <option value="">Select a person</option>
                {(peopleByMessage[it.msgId] || []).map(person => <option key={person.ref} value={person.ref}>{person.name}{person.title ? ` · ${person.title}` : ''}</option>)}
                <option value="__automated__">Automated sender (no person)</option>
                <option value="__new__">+ New person</option>
              </select>
            ) : null}
            {picks[it.msgId] && (peopleByMessage[it.msgId] || []).length === 0 && personPicks[it.msgId] !== '__automated__' ? (
              <button className="btn ghost sm" onClick={() => openNewPerson(it, 'log')}>Add as new contact</button>
            ) : null}
            <button className="btn sm" onClick={() => act(it, 'log')} disabled={busy === it.msgId || !picks[it.msgId]}>Attach</button>
            <button className="btn ghost sm" onClick={() => act(it, 'rejected')} disabled={busy === it.msgId || !picks[it.msgId]}>Rejected</button>
            <button className="btn ghost sm" onClick={() => act(it, 'dismiss')} disabled={busy === it.msgId}>Dismiss</button>
          </div>
          {newPeople[it.msgId] ? <NewPersonCard
            sender={{ address: it.from, name: it.fromName || '', isRelay: !!it.fromIsRelay }}
            company={selectedApp?.company || it.company}
            role={selectedApp?.role || ''}
            busy={busy === it.msgId} error={createErrors[it.msgId] || ''}
            searchHistory={fields => fetch('/api/google/history/preview', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ msgId: it.msgId, name: fields.name, email: fields.email, appId: picks[it.msgId] }),
            }).then(response => response.json().then(data => {
              if (!response.ok || data.error) throw new Error(data.error || 'history search failed');
              return data;
            }))}
            onCreate={fields => createAndAttach(it, fields)}
            onCancel={() => {
              setNewPeople(current => { const next = { ...current }; delete next[it.msgId]; return next; });
              setCreateErrors(current => { const next = { ...current }; delete next[it.msgId]; return next; });
            }}
          /> : null}
        </div>
        );
      })}
    </div>
  );
}

const SWEEP_SENTIMENT_ORDER = { negative: 0, positive: 1, neutral: 2 };
const SWEEP_ROW_LIMIT = 100;

function GmailSweep({ sweep, onApplyBounces, busy, toast }) {
  const b = sweep.bounces || {}, r = sweep.replies || {};
  const replies = r.replies || [], byCompany = r.byCompany || [], unknown = r.unknown || [];
  // Hide replies already logged in a prior sweep (server marks them handled by
  // message id), so the list shrinks as you work the backlog instead of resurfacing
  // done ones. Then sentiment-first (rejections and advances above neutral auto-mail),
  // capped so a large backlog stays responsive.
  const matched = [...replies, ...byCompany];
  const handledCount = matched.filter(x => x.handled).length;
  const all = matched.filter(x => !x.handled).sort((x, y) => (SWEEP_SENTIMENT_ORDER[x.sentiment] ?? 3) - (SWEEP_SENTIMENT_ORDER[y.sentiment] ?? 3));
  const rows = all.slice(0, SWEEP_ROW_LIMIT);
  return (
    <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span className="dim mono" style={{ fontSize: 12 }}>
          Bounces: {b.hardBounces || 0} hard, {b.softBounces || 0} soft · {(b.proposed || []).length} would flip a contact to bounced
        </span>
      </div>
      {(b.proposed || []).length > 0 && (
        <div style={{ marginTop: 6, marginBottom: 4, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div className="dim" style={{ fontSize: 11 }}>
            Confirm each one. A bounce is read from the email itself, which can be spoofed, so check the address before marking a contact dead.
          </div>
          {(b.proposed || []).map(p => (
            <div key={p.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
              <span>
                <b>{p.name || p.address}</b>{p.company ? <span className="dim"> · {p.company}</span> : null}{' '}
                <span className="mono dim">{p.address}</span>
                {!p.sentHistory ? <span className="mono" style={{ color: 'var(--red)', marginLeft: 6 }}>⚠ no record you emailed this</span> : null}
              </span>
              <button className="btn sm" onClick={() => onApplyBounces([p.key])} disabled={busy}>Mark bounced</button>
            </div>
          ))}
        </div>
      )}
      <div className="dim" style={{ fontSize: 12, marginTop: 8, marginBottom: 4 }}>
        Replies since June: {all.length} to handle{handledCount ? `, ${handledCount} already handled` : ''} · {unknown.length} unknown. Log records it on the application; Rejected also sets status.
        {all.length > SWEEP_ROW_LIMIT ? ` Showing the first ${SWEEP_ROW_LIMIT} (rejections first).` : ''}
      </div>
      {rows.length === 0
        ? <div className="dim" style={{ fontSize: 12 }}>{handledCount ? 'All matched replies handled. Nothing left in range.' : 'No contact- or company-matched replies in range.'}</div>
        : rows.map((x, i) => <ReplyRow key={x.msgId || i} reply={x} toast={toast} />)}
      <UnmatchedList toast={toast} refreshKey={all.length + handledCount} />
      <p className="dim" style={{ fontSize: 11, marginTop: 8, marginBottom: 0 }}>
        Nothing is sent. Bounce flips write the contact's verify tag and status; logging a reply writes a note on the chosen application.
      </p>
    </div>
  );
}

// How long to wait before auto-running the sweep again on Review open, and how
// often to re-poll while Review stays open. The user wanted Gmail checked on a
// regular ~5-minute cadence rather than only on demand, so both are 5 min: a
// fresh open re-checks if it has been that long, and an open panel re-polls at
// that interval. (Polling runs while the dashboard's Review tab is open; a check
// that runs when the app is closed would be a server-side timer.) Tracked in
// localStorage so the open-throttle survives re-mounts within a session.
const GMAIL_AUTOSCAN_KEY = 'tjk_gmail_autoscan_at';
const GMAIL_AUTOSCAN_THROTTLE_MS = 5 * 60 * 1000; // 5 min
const GMAIL_POLL_MS = 5 * 60 * 1000;              // 5 min recurring poll while open

function lastCheckedLabel(days) {
  if (days == null) return null;
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

function GmailPanel({ toast }) {
  const [st, setSt] = useStateRv(undefined);   // undefined = loading; null = error; object = health
  const [sweep, setSweep] = useStateRv(null);
  const sweepRef = useRefRv(null); sweepRef.current = sweep;
  const [busy, setBusy] = useStateRv(false);
  const busyRef = useRefRv(false); busyRef.current = busy;
  const [howTo, setHowTo] = useStateRv(false);

  // Health, not status: /status.expired reflects the ≈1h access token (stale most
  // of the time, refreshes silently), so it cannot tell "reconnect me" apart from
  // "normal". /health probes the weekly refresh token, so the reconnect prompt only
  // shows when a reconnect is actually needed.
  useEffectRv(() => {
    fetch('/api/google/health').then(r => r.json()).then(setSt).catch(() => setSt(null));
  }, []);

  const connect = () => { window.location.href = '/api/google/auth-start'; };

  const checkEmail = () => {
    const prev = sweepRef.current;
    // Keep the current sweep on screen while re-checking, so an automatic poll never
    // wipes bounces the user is partway through confirming.
    setBusy(true);
    Promise.all([
      fetch('/api/google/scan-bounces', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dryRun: true, since: GMAIL_SINCE }) }).then(r => r.json()),
      fetch(`/api/google/replies?since=${GMAIL_SINCE}`).then(r => r.json()),
    ]).then(([bounces, replies]) => {
      if (bounces.error || replies.error) { toast && toast(bounces.error || replies.error, 'error'); setSweep(prev); return; }
      setSweep({ bounces, replies });
    }).catch(e => { toast && toast(e.message, 'error'); setSweep(prev); }).finally(() => setBusy(false));
  };

  const applyBounces = (confirm = []) => {
    if (!Array.isArray(confirm) || confirm.length === 0) return;
    setBusy(true);
    // Direct per-contact flip: avoids re-querying Gmail (which rate-limits after
    // the dry-run sweep that surfaced these proposals). Each key is "source:id".
    Promise.all(confirm.map(key => {
      const sep = key.indexOf(':');
      const source = key.slice(0, sep), id = key.slice(sep + 1);
      return fetch('/api/google/apply-bounce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source, id }) })
        .then(r => r.json());
    }))
      .then(results => {
        const errs = results.filter(r => r.error);
        const flipped = results.reduce((n, r) => n + (r.flipped || 0), 0);
        // Drop only the proposals that were written (a flip, or already bounced) and
        // keep the rest of the sweep on screen. Clearing the whole sweep here hid
        // every other pending bounce and forced a Gmail re-check, which Google
        // rate-limits right after the sweep that found them.
        const done = new Set(confirm.filter((_, i) => !results[i].error));
        setSweep(s => (s && s.bounces)
          ? { ...s, bounces: { ...s.bounces, proposed: (s.bounces.proposed || []).filter(p => !done.has(p.key)) } }
          : s);
        if (errs.length) { toast && toast(errs[0].error, 'error'); return; }
        toast && toast(`Marked ${flipped} bounced.`, 'success');
      })
      .catch(e => toast && toast(e.message, 'error')).finally(() => setBusy(false));
  };

  // Auto-scan on open: when the connection is healthy, run the read-only sweep
  // automatically the first time Review opens (throttled), so missed replies and
  // bounces surface without a click. Gated on health so it never fires against a
  // dead token; the manual "Check email" button still forces a fresh sweep anytime.
  useEffectRv(() => {
    if (!st || !st.connected || !st.healthy) return;
    let lastAuto = 0;
    try { lastAuto = parseInt(localStorage.getItem(GMAIL_AUTOSCAN_KEY) || '0', 10) || 0; } catch { /* private mode */ }
    if (Date.now() - lastAuto < GMAIL_AUTOSCAN_THROTTLE_MS) return;
    // Stamp before firing so a strict-mode double-invoke or a fast re-mount cannot
    // launch the sweep twice.
    try { localStorage.setItem(GMAIL_AUTOSCAN_KEY, String(Date.now())); } catch { /* private mode */ }
    checkEmail();
  }, [st && st.healthy]);

  // Recurring poll: while the connection is healthy and this panel is open, re-run
  // the read-only sweep every ~5 minutes so new replies and bounces surface without
  // a manual click. Cleared on unmount (leaving Review) so it never runs detached.
  // Stamp the throttle key on each poll so re-opening Review right after doesn't
  // immediately double-sweep. Skipped while the browser tab is backgrounded.
  useEffectRv(() => {
    if (!st || !st.connected || !st.healthy) return undefined;
    const iv = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (busyRef.current) return;
      try { localStorage.setItem(GMAIL_AUTOSCAN_KEY, String(Date.now())); } catch { /* private mode */ }
      checkEmail();
    }, GMAIL_POLL_MS);
    return () => clearInterval(iv);
  }, [st && st.healthy]);

  if (st === undefined) return null; // loading — stay quiet, no flash
  // THREE states, not two. "No Google client on this install" and "client exists,
  // not connected yet" both used to render as "not connected" with a Connect
  // button, so the first kind of user clicked it and got an error page naming an
  // env var. That reads as a broken feature when it is an unstarted one. Anything
  // older or unreachable (st === null, or a server that predates `configured`)
  // falls through to the connect state, which is the previous behaviour.
  const needsSetup = !!(st && st.configured === false);
  const connected = !!(st && st.connected && st.healthy);
  const needsReconnect = !!(st && st.connected && !st.healthy);
  const lastChecked = connected ? lastCheckedLabel(st.daysSinceCheck) : null;

  return (
    <div className="card" style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <strong>Gmail sync</strong>{' '}
          {connected ? <span className="dim" style={{ fontSize: 12 }}>connected as {st.connectedEmail || 'your account'} · read-only{lastChecked ? ` · checked ${lastChecked}` : ''}</span>
            : needsReconnect ? <span style={{ color: 'var(--red)', fontSize: 12 }}>connection expired, reconnect to resume</span>
            : needsSetup ? <span className="dim" style={{ fontSize: 12 }}>not set up · optional</span>
            : <span className="dim" style={{ fontSize: 12 }}>not connected</span>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          {connected ? (
            <>
              <button className="btn accent sm" onClick={checkEmail} disabled={busy}>{busy ? 'Checking…' : 'Check email'}</button>
              <button className="btn ghost sm" onClick={connect} disabled={busy}>Reconnect</button>
            </>
          ) : needsSetup ? (
            // No Connect button here on purpose: there is nothing to connect to yet,
            // and offering one is what made this look broken.
            <button className="btn ghost sm" onClick={() => setHowTo(v => !v)} aria-expanded={howTo}>
              {howTo ? 'Hide the steps' : 'How to set this up'}
            </button>
          ) : (
            <button className="btn primary sm" onClick={connect}>{needsReconnect ? 'Reconnect Gmail' : 'Connect Gmail'}</button>
          )}
        </div>
      </div>
      {needsReconnect ? (
        <p style={{ fontSize: 12, marginTop: 8, marginBottom: 0, color: 'var(--red)' }}>
          Your Gmail connection expired, so replies and bounces are not being caught right now. Reconnect to resume. If your Google app is still in Testing, Google expires the connection about weekly and this is normal; setting the app to In production stops it. Read-only, and nothing is ever sent.
        </p>
      ) : needsSetup ? (
        <p className="dim" style={{ fontSize: 12, marginTop: 8, marginBottom: 0, lineHeight: 1.6 }}>
          Nothing is wrong here. This one needs about 15 minutes of one-time setup in your own Google account before it can be connected, because trajecktory deliberately does not ship a shared mail connection: your mailbox stays reachable only by your own key.
          {' '}<b style={{ fontWeight: 500, color: 'var(--text-dim)' }}>What you would get:</b> replies to your applications and bounced outreach get caught automatically, so nothing slips past and the reply rate stops counting a dead address as a company ignoring you.
          {' '}<b style={{ fontWeight: 500, color: 'var(--text-dim)' }}>If you skip it:</b> everything else works the same and you log replies by hand on this tab.
        </p>
      ) : !connected ? (
        <p className="dim" style={{ fontSize: 12, marginTop: 8, marginBottom: 0 }}>
          Read-only. Scans your inbox for bounces and replies, so missed communications are caught and the reply-rate math is honest. It never sends.
        </p>
      ) : (
        <p className="dim" style={{ fontSize: 12, marginTop: 8, marginBottom: 0 }}>
          Read-only, checked automatically when you open this tab. It never sends.
        </p>
      )}
      {needsSetup && howTo ? <window.GmailSetupSteps /> : null}
      {sweep ? <GmailSweep sweep={sweep} onApplyBounces={applyBounces} busy={busy} toast={toast} /> : null}
    </div>
  );
}

function WeekOverWeek({ history }) {
  const weeks = (history || []).slice(-6);
  return (
    <>
      <h3 style={{ margin: '0 0 4px' }}>Week over week</h3>
      {weeks.length === 0 ? (
        <div className="card dim" style={{ marginBottom: 24 }}>
          No weeks logged yet. Run the review to freeze this week and start the trend.
        </div>
      ) : (
        <>
          <p className="dim" style={{ fontSize: 12, marginTop: 0, marginBottom: 8 }}>
            Frozen at review time, so past weeks never move. Δ is the change from the previous logged week.
          </p>
          <div className="card" style={{ padding: 0, marginBottom: 24, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={WOW_TH_L}>Floor</th>
                  {weeks.map(w => <th key={w.week} style={WOW_TH}>{wowWeekLabel(w.week)}</th>)}
                  <th style={WOW_TH}>Δ wk</th>
                </tr>
              </thead>
              <tbody>
                {WOW_FLOORS.map(fl => {
                  const cells = weeks.map(w => (w.floors || []).find(f => f.key === fl.key));
                  const avail = cells.filter(c => c && c.available).map(c => Number(c.value));
                  const delta = avail.length >= 2 ? avail[avail.length - 1] - avail[avail.length - 2] : null;
                  const deltaColor = delta == null ? 'var(--text-mute)' : delta > 0 ? 'var(--green)' : delta < 0 ? 'var(--red)' : 'var(--text-mute)';
                  return (
                    <tr key={fl.key} style={{ borderTop: '1px solid var(--border)' }}>
                      <td style={WOW_TD_L}>{fl.label}</td>
                      {cells.map((c, i) => (
                        <td key={i} className="mono" style={{ ...WOW_TD, color: wowCellColor(c) }}>
                          {c && c.available ? `${c.value}${fl.unit}` : '-'}
                        </td>
                      ))}
                      <td className="mono" style={{ ...WOW_TD, color: deltaColor, fontWeight: 600 }}>
                        {delta == null ? '-' : `${delta > 0 ? '+' : ''}${delta}${fl.unit}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

// The rolling outreach floor — the live build-cap gate (replaces the old weekly
// lock banner). Reads GET /api/build-floor. Shows the trailing count vs floor, the
// working-day window, a mark-day-off control, and the once-a-month reset.
const ROLL_STATE = {
  met:       { color: 'var(--green)',     label: 'On pace',            gate: 'Building unlocked.' },
  grace:     { color: 'var(--blue)',      label: 'Reset grace period', gate: 'Building unlocked while you get back on track.' },
  behind:    { color: 'var(--red)',       label: 'Behind pace',        gate: 'Building locked.' },
  'ramp-in': { color: 'var(--text-mute)', label: 'Getting started',    gate: 'Floor not enforced yet.' },
  'no-data': { color: 'var(--text-mute)', label: 'No touches yet',     gate: 'Floor not enforced yet.' },
};

// "On pace" undersells someone running well above the floor: at several times
// the floor the card was still flatly saying "On pace". When the floor is met,
// reflect the actual multiple so heavy overperformance reads as recognition
// instead of "you cleared the minimum". Only the met state gets this; behind /
// grace / ramp-in keep their own wording.
function paceLabel(st, fallback) {
  if (st.state !== 'met' || !st.floor) return fallback;
  const r = st.trailingCount / st.floor;
  const mult = r >= 10 ? `${Math.round(r)}x` : `${r.toFixed(1)}x`;
  if (r >= 3)   return `Crushing it · ${mult} floor`;
  if (r >= 2)   return `Well ahead · ${mult} floor`;
  if (r >= 1.3) return `Ahead of pace · ${mult} floor`;
  return fallback; // right at the floor: plain "On pace" is honest
}

function RollingFloor({ toast }) {
  const [st, setSt] = useStateRv(null);
  const [ptoDate, setPtoDate] = useStateRv('');
  const load = useCallbackRv(() => { fetch('/api/build-floor').then(r => r.json()).then(setSt).catch(() => {}); }, []);
  useEffectRv(() => { load(); }, [load]);
  if (!st) return null;
  const s = ROLL_STATE[st.state] || ROLL_STATE.behind;

  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const markPto = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ptoDate)) { toast && toast('Pick a date first', 'warn'); return; }
    post('/api/build-floor/pto', { date: ptoDate, on: true }).then(r => r.json())
      .then(x => { setSt(x); setPtoDate(''); toast && toast(`Marked ${ptoDate} as a day off`, 'success'); }).catch(() => {});
  };
  const clearPto = (d) => post('/api/build-floor/pto', { date: d, on: false }).then(r => r.json()).then(setSt).catch(() => {});
  const doReset = () => {
    if (!window.confirm(`Use your monthly reset?\n\nThis starts a ${st.graceDays}-working-day grace period where the floor is paused so you can get back on track. It does not lower the floor, and you get one per month.`)) return;
    post('/api/build-floor/reset').then(async r => {
      const x = await r.json();
      if (!r.ok) { toast && toast(x.error || 'Reset unavailable', 'warn'); if (x.status) setSt(x.status); return; }
      setSt(x); toast && toast(`Reset used. Floor paused through ${x.graceUntil}.`, 'success');
    }).catch(() => {});
  };
  const mmdd = (d) => (d ? d.slice(5) : '');

  return (
    <div className="card" style={{ borderLeft: `3px solid ${s.color}`, marginBottom: 18, padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Build cap · rolling outreach floor</div>
          <div className="dim mono" style={{ fontSize: 11, marginTop: 2 }}>
            Verified touches over your trailing {st.windowDays} days.
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700, color: s.color }}>
            {st.trailingCount} <span className="dim" style={{ fontSize: 14 }}>/ {st.floor}</span>
          </div>
          <div className="mono" style={{ fontSize: 11, color: s.color }}>{paceLabel(st, s.label)}</div>
        </div>
      </div>

      <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>
        <span style={{ color: s.color, fontWeight: 600 }}>{s.gate}</span>{' '}
        {st.state === 'behind' && `${st.gap} more ${st.gap === 1 ? 'touch' : 'touches'} in your trailing week unlocks it.`}
        {st.state === 'grace' && `Grace period active through ${st.graceUntil}.`}
      </div>

      <div style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
        {st.window.map(day => (
          <div key={day} title={day} style={{ textAlign: 'center', minWidth: 42, padding: '4px 6px', borderRadius: 6, background: 'var(--panel-2)', border: '1px solid var(--border)' }}>
            <div className="mono" style={{ fontSize: 14, fontWeight: 700 }}>{(st.perDay.find(p => p.day === day) || {}).count || 0}</div>
            <div className="dim mono" style={{ fontSize: 10 }}>{mmdd(day)}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <input type="date" value={ptoDate} onChange={e => setPtoDate(e.target.value)}
          style={{ padding: '6px 8px', background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text)', fontSize: 12 }} />
        <button className="btn ghost sm" onClick={markPto}>Mark day off</button>
        <div style={{ flex: 1 }} />
        <button className="btn ghost sm" onClick={doReset} disabled={!st.reset.availableThisMonth}
          title={st.reset.availableThisMonth ? 'Starts a grace period so you can get back on track. Once a month.' : 'Already used this month.'}>
          {st.reset.availableThisMonth ? 'Use monthly reset' : 'Reset used this month'}
        </button>
      </div>

      {st.pto && st.pto.length ? (
        <div className="dim mono" style={{ fontSize: 11, marginTop: 10 }}>
          Days off:{' '}
          {st.pto.map(d => (
            <span key={d} style={{ marginRight: 8 }}>
              {d} <button type="button" aria-label={`Remove day off ${d}`} onClick={() => clearPto(d)} style={{ cursor: 'pointer', color: 'var(--accent)', background: 'none', border: 0, padding: 0, font: 'inherit' }}>✕</button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

window.ReviewTab = function ReviewTab({ toast }) {
  const [data, setData] = useStateRv(null);
  const [core, setCore] = useStateRv(null);
  const [status, setStatus] = useStateRv(null);
  const [err, setErr] = useStateRv(null);
  const [name, setName] = useStateRv('');
  const [running, setRunning] = useStateRv(false);
  const [pending, setPending] = useStateRv(null); // debriefs due (null = loading)
  const [debrief, setDebrief] = useStateRv(null);  // open debrief modal, or null

  const load = useCallbackRv(() => {
    fetch('/api/metrics/weekly').then(r => r.json())
      .then(d => { if (d && d.error) setErr(d.error); else setData(d); })
      .catch(e => setErr(e.message));
    window.tjkGetJson('/api/metrics/core').then(d => { if (d && !d.error) setCore(d); }).catch(() => {});
    fetch('/api/review/status').then(r => r.json()).then(setStatus).catch(() => {});
  }, []);
  const loadPending = useCallbackRv(() => {
    fetch('/api/interview/debriefs/pending').then(r => r.json())
      .then(d => setPending((d && d.pending) || [])).catch(() => setPending([]));
  }, []);
  useEffectRv(() => { load(); loadPending(); }, [load, loadPending]);

  // Freeze this week into the log and (re)compute the build lock. This is the
  // deliberate snapshot: after it runs, the week is fixed in the history and the
  // week-over-week table below stops moving for it. Same engine the CLI runs.
  const runReview = () => {
    setRunning(true);
    fetch('/api/review/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(r => r.json())
      .then(res => {
        if (res.error) { toast && toast(res.error, 'error'); return; }
        setStatus({ lastReview: res.lastReview, history: res.history });
        load();
        toast && toast(`Weekly review logged (${res.weekStart}).`, 'success');
      })
      .catch(e => toast && toast(e.message, 'error'))
      .finally(() => setRunning(false));
  };

  const logConnect = () => {
    fetch('/api/linkedin/connects', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, source: 'manual' }),
    }).then(r => r.json())
      .then(res => { setName(''); toast && toast(`Connect logged (${res.total} this campaign)`, 'success'); load(); })
      .catch(e => toast && toast(e.message, 'error'));
  };

  if (err) return <div className="dim" style={{ padding: 28 }}>Could not load the weekly review: {err}</div>;
  if (!data) return <div className="dim" style={{ padding: 28 }}>Loading weekly review…</div>;

  const m = data.metrics || {};
  const floors = ((data.floors && data.floors.results) || []).map(row => ({
    ...row,
    floor: data.floorValues?.[row.key] ?? row.floor,
  }));
  const history = (status && status.history) || [];

  return (
    <div style={{ padding: 24, maxWidth: "none", marginLeft: 0, marginRight: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2, gap: 12 }}>
        <h2 style={{ margin: 0 }}>Weekly review</h2>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
          <span className="dim mono" style={{ fontSize: 12 }}>{data.weekStart} → {data.weekEnd}</span>
          <button className="btn sm" onClick={runReview} disabled={running}
            title="Freeze this week's numbers into the log and recompute the build lock. Same review the CLI runs.">
            {running ? 'Running…' : 'Run weekly review'}
          </button>
        </div>
      </div>
      <p className="dim" style={{ fontSize: 13, marginTop: 4, marginBottom: 18 }}>
        Leading indicators, not applications. A blank source reads "not logged", never zero.
      </p>

      <GmailPanel toast={toast} />

      <RollingFloor toast={toast} />
      <p className="dim mono" style={{ fontSize: 11, marginTop: -8, marginBottom: 18 }}>
        When behind, improvement work is locked. Break-fix, data integrity, live-process work, and sub-30-minute unblocks stay allowed.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 24 }}>
        {floors.map(r => <ReviewFloor key={r.key} r={r} />)}
      </div>

      {/* Week-over-week takes ~65%, Leading indicators fill the space to its
          right. Both wrap to full width on a narrow viewport. */}
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 62%', minWidth: 340 }}>
          <WeekOverWeek history={history} />
        </div>
        <div style={{ flex: '1 1 32%', minWidth: 260 }}>
          <h3 style={{ margin: '0 0 4px' }}>Leading indicators</h3>
          <div className="card" style={{ padding: '4px 16px', marginBottom: 24 }}>
            <ReviewIndicator label="Replies on delivered mail" m={m.replies} />
            <ReviewRate label="Outreach reply rate (email)" rate={core?.results?.outreach?.email} />
            <ReviewRate label="Outreach reply rate (LinkedIn)" rate={core?.results?.outreach?.linkedin} />
            <ReviewIndicator label="Screens held" m={core ? { available: true, value: core.thisWeek?.screensHeld ?? 0 } : null} />
            <ReviewIndicator label="Screen objections logged" m={m.objectionsLogged} />
            <ReviewIndicator label="Unserviced applications (WIP)" m={m.unservicedApplications} />
          </div>
        </div>
      </div>

      <DebriefsDue pending={pending} onOpen={setDebrief} />

      <h3 style={{ margin: '0 0 4px' }}>Log a LinkedIn connect</h3>
      <p className="dim" style={{ fontSize: 12, marginTop: 0, marginBottom: 8 }}>
        Connections are sent by hand. Log each one so the weekly floor is real, not a guess.
      </p>
      <div style={{ display: 'flex', gap: 8, maxWidth: 480 }}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Name or note (optional)"
          onKeyDown={e => { if (e.key === 'Enter') logConnect(); }}
          style={{ flex: 1, padding: '6px 10px', background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text)', fontSize: 13 }} />
        <button className="btn primary" onClick={logConnect}>+ Log connect</button>
      </div>

      {debrief && window.DebriefModal && (
        <window.DebriefModal prompt={debrief} toast={toast}
          onClose={(saved) => { setDebrief(null); if (saved) { loadPending(); load(); } }} />
      )}
    </div>
  );
};
