import express from 'express';
import fs from 'fs';
import path from 'path';
import { exec, spawn } from 'child_process';
import { claudeCommand, claudeSignedIn, forgetAuthStatus } from '../lib/claude-auth.mjs';
import { SETUP_ROOT, SETUP_FILES, setupSetScalar, SETUP_SCALAR_FIELDS, setupComputeState, SETUP_GUARDRAIL, SETUP_CV_FULL, setupHandoffPrompt } from '../lib/setup.mjs';
import { modelsState, validateSetting } from '../lib/pricing.mjs';
import { checkWorkspaceTrust, trustWorkspace } from '../lib/workspace-trust.mjs';
import { APPLICATIONS_TEMPLATE_CSV, CONTACTS_TEMPLATE_CSV } from '../lib/csv.mjs';
import { record as recordActivation, readActivation, summarizeActivation, setActivationEnabled } from '../lib/activation.mjs';
import { localToday } from '../../../lib/local-date.mjs';

export const router = express.Router();

// Terminal colour codes are meaningful in a console, but this text is rendered
// as HTML, where a browser exposes the escape sequences as visible junk.
export function stripAnsiSgr(value) {
  return String(value == null ? '' : value).replace(/[\x1B]\[[0-9;]*[A-Za-z]/g, '');
}

// exec repeats the child's stderr after the command line in err.message. Keep
// that first line here to deduplicate the panel, since the full detail remains
// available to the client in the separate stderr field below.
export function firstLine(value) {
  return String(value == null ? '' : value).split(/\r?\n/, 1)[0];
}

// ── Launchpad / guided setup ──────────────────────────────────────────────────
// Thin, deterministic endpoints backing the visual onboarding module. The
// dashboard NEVER calls an LLM here: generative work (parse CV, draft narrative,
// suggest roles/companies, merge portals.yml) is handed to the user's OWN
// Claude Code via copy-prompt-and-poll. These routes only read config-file
// state, save structured scalar fields, and shell out to existing scripts.
//
// DATA CONTRACT: setup writes touch config only (config/profile.yml,
// modes/_profile.md, data/pipeline.md). They NEVER write applications.md,
// reports/, or scan history.
router.get('/api/setup/state', (req, res) => {
  try { res.json(setupComputeState()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

// A failed helper launch and a failed doctor check need different remedies. In
// particular, Windows returns NTSTATUS values above the ordinary process-exit
// range when the helper could not start, so telling the user to inspect their
// setup sends them in the wrong direction when restarting the dashboard is what
// clears the stale process state.
export function classifyPreflightFailure({ error, code, stderr, stdout, badJson = false } = {}) {
  if (badJson) {
    return {
      kind: 'bad-json',
      hint: 'The helper ran, but its result was not valid JSON. The install may be damaged or out of sync.',
    };
  }

  const numericCode = typeof code === 'number' ? code : Number(code);
  if (Number.isFinite(numericCode) && numericCode >= 0x80000000) {
    const status = numericCode >>> 0;
    const reason = status === 0xC0000142
      ? 'The helper process could not initialize.'
      : status === 0xC0000005
        ? 'The helper process crashed on an access violation.'
        : status === 0xC000013A
          ? 'The helper process was interrupted before it could run.'
          : `Windows stopped the helper process with status 0x${status.toString(16).toUpperCase()}.`;
    return {
      kind: 'process-did-not-start',
      // Leads with what to do, because that is what the reader needs first. The
      // reason follows, and the explanation last. Saying "restart" without
      // saying why reads as superstition, and this failure genuinely looks like
      // broken setup until you know it is not.
      hint: `Restart the dashboard, then run this check again. ${reason} Windows refused to start it, which is almost always a dashboard that has been left running too long rather than anything wrong with your setup, and a fresh server process clears it.`,
    };
  }

  if ((Number.isFinite(numericCode) && numericCode !== 0) || error || (stderr || '').trim()) {
    return {
      kind: 'doctor-failed',
      hint: 'The setup helper ran but exited with an error. Check the stderr details below for the specific cause.',
    };
  }

  if (!(stdout || '').trim()) {
    return {
      kind: 'empty-output',
      hint: 'The helper ran but printed nothing, which usually means the install is broken.',
    };
  }

  return {
    kind: 'doctor-failed',
    hint: 'The setup helper failed. Check the stderr details below for the specific cause.',
  };
}

// POST /api/setup/preflight — run doctor.mjs --json and return parsed checks.
router.post('/api/setup/preflight', (req, res) => {
  // Use the running server's own node binary (process.execPath) rather than
  // relying on `node` being resolvable on the exec shell's PATH — that mismatch
  // produced empty stdout and an opaque 500. And surface the real cause (err /
  // exit code / stderr) instead of blindly parsing empty output.
  const cmd = `"${process.execPath}" doctor.mjs --json`;
  exec(cmd, { cwd: SETUP_ROOT, maxBuffer: 2 * 1024 * 1024 }, (err, stdout, stderr) => {
    const raw = (stdout || '').trim();
    if (err || !raw) {
      const classification = classifyPreflightFailure({ error: err, code: err?.code, stderr, stdout });
      return res.status(500).json({
        ok: false,
        error: err ? `doctor failed to run: ${firstLine(stripAnsiSgr(err.message))}` : 'doctor produced no output',
        code: err && err.code != null ? err.code : null,
        stderr: stripAnsiSgr(stderr).slice(0, 500),
        raw: raw.slice(0, 500),
        ...classification,
        command: cmd,
      });
    }
    try { res.json(JSON.parse(raw)); }
    catch (e) {
      res.status(500).json({
        ok: false,
        error: 'preflight output was not valid JSON',
        parseError: e.message,
        raw: raw.slice(0, 500),
        ...classifyPreflightFailure({ badJson: true }),
        command: cmd,
      });
    }
  });
});

// POST /api/claude-login — open a visible console running the bundled `claude auth login`
// so the user signs in once (enables Evaluate / Scan, which spawn the bundled CLI).
// Only meaningful in the installed bundle, where a bundled claude.cmd sits next to
// the app (../node/claude.cmd from the project root); falls back to PATH otherwise.
// NOTE: the exact console-spawn quoting is pending a clean-VM confirmation.
router.post('/api/claude-login', (req, res) => {
  try {
    const { command, bundled } = claudeCommand(SETUP_ROOT);
    forgetAuthStatus();
    // `auth login` is the real command. A bare `claude login` opens a chat with "login" typed in.
    const child = spawn('cmd', ['/c', 'start', 'Sign in to Claude', 'cmd', '/k', bundled ? command : 'claude.cmd', 'auth', 'login'],
      { detached: true, stdio: 'ignore' });
    // Fire-and-forget console window: if it fails to launch, the async 'error'
    // event has no listener and would surface as an uncaughtException (res has
    // already been sent). Log it instead.
    child.on('error', (e) => console.error('claude-login spawn failed:', e.message));
    child.unref();
    res.json({ ok: true, bundled });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/claude-status: is the bundled CLI signed in? Signing in writes credentials under the
// user's home .claude dir, and the CLI itself says whether they still work (lib/claude-auth.mjs).
// The UI keeps a way to sign in again either way.
router.get('/api/claude-status', async (req, res) => {
  const home = process.env.USERPROFILE || process.env.HOME || '';
  const candidates = [
    path.join(home, '.claude', '.credentials.json'),
    path.join(home, '.claude', 'credentials.json'),
  ];
  const fileSaysSignedIn = candidates.some(p => { try { return fs.existsSync(p); } catch { return false; } });
  const signedIn = await claudeSignedIn({ rootDir: SETUP_ROOT, fileSaysSignedIn });
  // Being signed in is necessary but not sufficient: an untrusted workspace lets
  // the CLI start and then silently strips WebSearch/WebFetch from the agent, so
  // report it alongside sign-in and let the sidebar warn BEFORE a run is paid for.
  const trust = checkWorkspaceTrust();
  res.json({
    signedIn,
    workspaceTrusted: trust.ok,
    trustReason: trust.reason,
    trustKey: trust.trustKey,
    trustMessage: trust.message,
    trustLosing: trust.losing,
  });
});

// POST /api/setup/trust-workspace — mark this install's folder trusted so Claude
// Code stops discarding its permissions.allow list. Deliberately a user-initiated
// button and never an automatic repair: this flips a security flag, and the trust
// dialog exists precisely so a program cannot answer it for you. Backs up
// .claude.json next to itself before writing.
router.post('/api/setup/trust-workspace', (req, res) => {
  try {
    const before = checkWorkspaceTrust();
    if (before.ok) return res.json({ ok: true, alreadyTrusted: true, trustKey: before.trustKey });
    const { trustKey, backup } = trustWorkspace();
    const after = checkWorkspaceTrust();
    if (!after.ok) return res.status(500).json({ ok: false, error: 'Trust flag written but still reads untrusted.', trustKey });
    res.json({ ok: true, trustKey, backup });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ── Optional .env-backed keys (drafts + web discovery) ────────────────────────
// Shared helpers for the key endpoints below. They upsert a KEY=value line in
// dashboard-web/.env and mirror it into the live process so it takes effect with
// no restart (spawned scripts like discover.mjs re-read .env on their next run).
// Reads never return the secret, only whether it is present.
const ENV_PATH = path.join(SETUP_ROOT, 'dashboard-web', '.env');
function readEnvKey(name) {
  try {
    const text = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8') : '';
    const m = text.match(new RegExp(`^${name}=(.+)$`, 'm'));
    return m && m[1] ? m[1].trim() : '';
  } catch { return ''; }
}
// A value written here becomes a LINE in a file that config.mjs parses
// line-by-line into process.env at startup. A line break in the value therefore
// writes a SECOND key, and some keys on this file are executable: PANDOC_BIN is
// spawned directly by the apply flow, and the TJK_* keys decide which model runs
// and what it costs. So one saved "API key" containing a newline is enough to
// choose what this machine runs the next time it starts. That is the boundary
// this check defends, not tidiness.
//
// REFUSED, never trimmed. Silently dropping half of a pasted secret leaves the
// user with a key that does not work and nothing on screen explaining why.
const ENV_VALUE_MAX = 4096;
export function assertEnvValue(value) {
  const v = String(value == null ? '' : value);
  if (/[\r\n]/.test(v)) {
    throw new Error('That value contains a line break. Keys never do, so it is refused rather than trimmed. Paste just the key itself.');
  }
  if (v.length > ENV_VALUE_MAX) {
    throw new Error(`That value is longer than ${ENV_VALUE_MAX} characters, which no key is. Paste just the key itself.`);
  }
  return v;
}

function writeEnvKey(name, value) {
  const v = assertEnvValue(value);
  let text = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8') : '';
  // Escape the key name before interpolating it into the line-matcher. Every
  // caller passes an allow-listed constant name today, so this is defense-in-depth
  // (and clears the js/regex-injection scanner alert): a future caller passing a
  // dynamic name can never inject regex metacharacters into this pattern.
  const reName = String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${reName}=.*$`, 'm');
  // Function replacement, not a string one: String.replace treats $& and $` in a
  // STRING replacement as references to the match and the text before it, so a
  // value containing them would splice surrounding file content into itself. A
  // function replacement is taken literally.
  if (re.test(text)) text = text.replace(re, () => `${name}=${v}`);
  else text = text.replace(/\s*$/, '') + (text ? '\n' : '') + `${name}=${v}\n`;
  // 0600: this file holds every API key the install has. The mode argument only
  // applies when the file is CREATED, so chmod an existing one too. Best-effort,
  // because Windows ignores POSIX modes and must not fail the save.
  fs.writeFileSync(ENV_PATH, text, { encoding: 'utf8', mode: 0o600 });
  try { fs.chmodSync(ENV_PATH, 0o600); } catch { /* windows, or a filesystem without modes */ }
  process.env[name] = v;   // take effect now, no restart needed
}
const keyPresent = (name) => !!((process.env[name] || '').trim() || readEnvKey(name));

// GET /api/setup/anthropic-key — report whether a draft API key is set (never the key).
router.get('/api/setup/anthropic-key', (req, res) => {
  res.json({ hasKey: keyPresent('ANTHROPIC_API_KEY') });
});

// POST /api/setup/anthropic-key { key } — save the user's Anthropic API key to
// dashboard-web/.env AND into the live process (so it works immediately, no restart).
// Powers the AI draft features (cover letters, resume tailoring, outreach). NOT
// needed for Evaluate / Scan, which run on the Claude sign-in.
router.post('/api/setup/anthropic-key', (req, res) => {
  const key = ((req.body && req.body.key) || '').trim();
  if (!key) return res.status(400).json({ error: 'Paste your Anthropic API key (it starts with sk-ant-).' });
  if (!key.startsWith('sk-ant-')) return res.status(400).json({ error: 'That does not look like an Anthropic key. Anthropic keys start with "sk-ant-".' });
  // The prefix check is not a substitute for the value check: "sk-ant-…\nOTHER=…"
  // satisfies startsWith and still writes a second key.
  try { assertEnvValue(key); } catch (e) { return res.status(400).json({ error: e.message }); }
  try {
    writeEnvKey('ANTHROPIC_API_KEY', key);
    res.json({ ok: true, hasKey: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Per-section model selection + cost ────────────────────────────────────────
// The Models & Cost settings let the user pick which model runs each workflow
// section (Agent Scan / Evaluate / Insights / Drafts) and tune the
// Evaluate batch size, with approximate per-run costs. Selections persist as
// TJK_* keys in dashboard-web/.env via the same writeEnvKey mechanism as the API
// key (so a change takes effect on the next run with no restart). pricing.mjs is
// the single source of truth for options, defaults, validation, and estimates.

// GET /api/setup/models — current selections, allowed options, per-choice cost
// estimates, batch knobs, and a full-run total. hasKey gates whether $ figures
// apply (API-key path) or the plan path (no per-token cost) is in effect.
router.get('/api/setup/models', (req, res) => {
  try { res.json(modelsState({ keyPresent: keyPresent('ANTHROPIC_API_KEY') })); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/setup/models { section, value } — set one section's model (alias) or
// a batch knob. Validated against the pricing.mjs allow-list (security: the value
// becomes a --model argv element in agent.mjs), then written to .env + live env.
router.post('/api/setup/models', (req, res) => {
  const { section, value } = req.body || {};
  const v = validateSetting(section, value);
  if (!v.ok) return res.status(400).json({ error: v.error });
  try {
    writeEnvKey(v.envKey, v.value);
    res.json(modelsState({ keyPresent: keyPresent('ANTHROPIC_API_KEY') }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/setup/discovery-keys — which optional web-discovery keys are set (never
// the keys). Brave (and optional Muse) power Expand Coverage's web search; without
// them Expand Coverage only registers companies already in your pipeline. Neither is
// needed for API Scan, Agent Scan, or Evaluate.
router.get('/api/setup/discovery-keys', (req, res) => {
  res.json({ brave: keyPresent('BRAVE_API_KEY'), muse: keyPresent('MUSE_API_KEY') });
});

// GET /api/setup/verify-keys — which contact-verification keys are set (never the
// keys). Without them no address can be checked, so a found contact stays
// unverified and the send gate refuses to use it. That gate is correct, but its
// effect is invisible: the contact simply never appears as a reachable channel. A
// booster entry is what makes the cause visible before the user wonders where
// their follow-ups went.
router.get('/api/setup/verify-keys', (req, res) => {
  res.json({ hunter: keyPresent('HUNTER_API_KEY'), millionverifier: keyPresent('MILLIONVERIFIER_API_KEY') });
});

// POST /api/setup/verify-keys { hunter?, millionverifier? } — save either or both.
// Read by find-contacts.mjs and the TA reconcile route on their next run.
router.post('/api/setup/verify-keys', (req, res) => {
  const body = req.body || {};
  // Validate EVERY value before writing ANY of them, so a bad second key cannot
  // leave the first one half-applied.
  const pending = [];
  for (const [field, envName] of [['hunter', 'HUNTER_API_KEY'], ['millionverifier', 'MILLIONVERIFIER_API_KEY']]) {
    if (typeof body[field] === 'string' && body[field].trim()) {
      try { pending.push([field, envName, assertEnvValue(body[field].trim())]); }
      catch (e) { return res.status(400).json({ error: e.message }); }
    }
  }
  const saved = [];
  for (const [field, envName, value] of pending) { writeEnvKey(envName, value); saved.push(field); }
  if (!saved.length) return res.status(400).json({ error: 'Paste a Hunter or MillionVerifier API key first.' });
  try { res.json({ ok: true, saved, hunter: keyPresent('HUNTER_API_KEY'), millionverifier: keyPresent('MILLIONVERIFIER_API_KEY') }); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/setup/discovery-keys { brave?, muse? } — save either or both optional
// web-discovery keys to dashboard-web/.env. discover.mjs reads them on the next
// Expand Coverage run.
router.post('/api/setup/discovery-keys', (req, res) => {
  const body = req.body || {};
  // Same as verify-keys: everything is checked before anything is written.
  const pending = [];
  for (const [field, envName] of [['brave', 'BRAVE_API_KEY'], ['muse', 'MUSE_API_KEY']]) {
    if (typeof body[field] === 'string' && body[field].trim()) {
      try { pending.push([field, envName, assertEnvValue(body[field].trim())]); }
      catch (e) { return res.status(400).json({ error: e.message }); }
    }
  }
  const saved = [];
  for (const [field, envName, value] of pending) { writeEnvKey(envName, value); saved.push(field); }
  if (!saved.length) return res.status(400).json({ error: 'Paste a Brave or Muse API key first.' });
  try { res.json({ ok: true, saved, brave: keyPresent('BRAVE_API_KEY'), muse: keyPresent('MUSE_API_KEY') }); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/setup/healthcheck — run the verify scripts and report pass/fail.
router.post('/api/setup/healthcheck', (req, res) => {
  const cmd = 'node verify-pipeline.mjs && node verify-reports.mjs && node verify-actionable.mjs';
  exec(cmd, { cwd: SETUP_ROOT, maxBuffer: 5 * 1024 * 1024 }, (err, stdout, stderr) => {
    const output = (stdout || '') + (stderr ? '\n[stderr]\n' + stderr : '');
    res.json({ ok: !err, output: output.slice(-4000) });
  });
});

// POST /api/setup/handoff/:section — return the prompt to paste into Claude Code.
// ── Start the scanner config over ────────────────────────────────────────────
// A first setup can leave portals.yml matching almost nothing, and until now the
// only way back was Claude Desktop or the command line. Someone who has just
// discovered their config is wrong is exactly the person least able to hand-edit
// a 4000-line YAML file, so the escape hatch has to be in the app.
//
// Three deliberate constraints, because this is the most destructive button in
// the product:
//
//   1. A BACKUP IS MANDATORY, not an option. It is written before anything is
//      overwritten, and if the backup fails the reset does not happen.
//   2. Backups are LISTED AND RESTORABLE. A reset you cannot undo is not a
//      recovery tool, it is a second way to lose the same work.
//   3. The response says what was lost, by count. "Your config was replaced" is
//      not enough when the thing replaced held 600 companies and 70 tombstones.
function portalsBackupName() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `portals.yml.bak-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
       + `-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-reset`;
}

function portalsCounts(text) {
  const companies = (text.match(/^\s*-\s*name:/gm) || []).length;
  const disabled = (text.match(/^\s*enabled:\s*false/gm) || []).length;
  const tf = text.indexOf('title_filter:');
  let keywords = 0;
  if (tf !== -1) {
    const after = text.slice(tf + 1);
    const next = after.search(/\n[a-z_]+:/);
    keywords = ((next === -1 ? after : after.slice(0, next)).match(/^\s*-\s+/gm) || []).length;
  }
  return { companies, disabled, keywords };
}

router.get('/api/setup/portals-backups', (req, res) => {
  try {
    const files = fs.readdirSync(SETUP_ROOT)
      .filter(f => f.startsWith('portals.yml.bak-'))
      .map(f => {
        let mtime = 0, size = 0;
        try { const st = fs.statSync(path.join(SETUP_ROOT, f)); mtime = st.mtimeMs; size = st.size; } catch { /* skip */ }
        return { file: f, mtime, size };
      })
      .sort((a, b) => b.mtime - a.mtime)
      .slice(0, 20);
    res.json({ backups: files });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/api/setup/reset-portals', (req, res) => {
  try {
    const dest = portalsPath();
    const template = path.join(SETUP_ROOT, 'templates', 'portals.example.yml');
    if (!fs.existsSync(template)) return res.status(500).json({ error: 'The starter template is missing from this install.' });

    let lost = null, backup = null;
    if (fs.existsSync(dest)) {
      const current = fs.readFileSync(dest, 'utf8');
      lost = portalsCounts(current);
      backup = portalsBackupName();
      // Backup first. If this throws, nothing is overwritten.
      fs.copyFileSync(dest, path.join(SETUP_ROOT, backup));
    }
    fs.copyFileSync(template, dest);
    const fresh = portalsCounts(fs.readFileSync(dest, 'utf8'));
    res.json({ ok: true, backup, lost, now: fresh });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/api/setup/restore-portals', (req, res) => {
  try {
    const file = (req.body && req.body.file) || '';
    // Name only, from our own listing: no path separators, and it must look like
    // one of our backups. The filename is user-supplied, so it is untrusted.
    if (!/^portals\.yml\.bak-[A-Za-z0-9._-]+$/.test(file) || file.includes('/') || file.includes('\\')) {
      return res.status(400).json({ error: 'not a recognised backup name' });
    }
    const src = path.join(SETUP_ROOT, file);
    if (!path.resolve(src).startsWith(path.resolve(SETUP_ROOT) + path.sep)) {
      return res.status(400).json({ error: 'refused' });
    }
    if (!fs.existsSync(src)) return res.status(404).json({ error: 'that backup no longer exists' });

    const dest = portalsPath();
    // Restoring is itself destructive, so it takes a backup too. Otherwise
    // restoring the wrong file loses the config you were about to keep.
    let backup = null;
    if (fs.existsSync(dest)) {
      backup = portalsBackupName().replace('-reset', '-before-restore');
      fs.copyFileSync(dest, path.join(SETUP_ROOT, backup));
    }
    fs.copyFileSync(src, dest);
    res.json({ ok: true, restored: file, backup, now: portalsCounts(fs.readFileSync(dest, 'utf8')) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Activation log ───────────────────────────────────────────────────────────
// Opt-in, local, shape-only. See lib/activation.mjs for why the fields are a
// closed set rather than free text.
router.get('/api/setup/activation', (req, res) => {
  try { res.json(summarizeActivation()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/api/setup/activation', (req, res) => {
  const on = !!(req.body && req.body.enabled);
  res.json(setActivationEnabled(on));
});

router.post('/api/setup/activation/event', (req, res) => {
  const { event, step, ms, count, detail } = req.body || {};
  res.json({ recorded: recordActivation(event, { step, ms, count, detail }) });
});

// The raw rows, as a download. The point is that the user can read exactly what
// they would be sending before they send it: a log you cannot inspect is a log
// nobody should be asked to share.
router.get('/api/setup/activation/export', (req, res) => {
  const { rows } = readActivation();
  const body = 'ts\tevent\tstep\tms\tcount\tdetail\n'
    + rows.map(r => [r.ts, r.event, r.step, r.ms ?? '', r.count ?? '', r.detail].join('\t')).join('\n');
  res.setHeader('Content-Type', 'text/tab-separated-values; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="activation-log.tsv"');
  res.send(body);
});

// ── GET /api/setup/template/:kind — blank CSVs to fill in ───────────────────
// The Import step used to be a stub that copied a generic prompt, and the
// reported reaction to it was that the flow could not be trusted enough to use.
// A file you fill in and hand back is a contract you can see; a prompt that
// rewrites your tracker is not.
//
// Applications is download-only for now. Turning a filled-in sheet into tracker
// rows has to go through formatTrackerLine and merge-tracker, because a
// hand-rolled row is still a valid-looking row and the damage shows up later as
// a column holding the wrong thing. Shipping the template without the importer
// is the honest half: a half-working importer that corrupts a tracker is worse
// than none.
const SETUP_TEMPLATES = {
  applications: { file: 'applications-template.csv', body: () => APPLICATIONS_TEMPLATE_CSV },
  contacts:     { file: 'contacts-template.csv',     body: () => CONTACTS_TEMPLATE_CSV },
};

router.get('/api/setup/template/:kind', (req, res) => {
  const t = SETUP_TEMPLATES[req.params.kind];
  if (!t) return res.status(404).json({ error: 'no such template' });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${t.file}"`);
  res.send(t.body());
});

// ── POST /api/setup/preview-matches ──────────────────────────────────────────
// "Would this filter actually find me anything?" — answered in seconds, before
// the user spends an hour tuning config they cannot evaluate.
//
// A beta tester completed the entire setup and only then discovered the filter
// matched almost nothing (report 2026-07-21). Nothing in the flow gave them a
// feedback loop: they chose titles, chose companies, and got no signal until the
// first real scan. This is that loop.
//
// Zero LLM cost. It samples a handful of enabled tracked companies, pulls their
// public ATS JSON, and runs the SAME buildTitleFilter / buildLocationFilter the
// real scan uses — importing them rather than reimplementing, so the preview can
// never drift from the thing it is previewing.
//
// Deliberately a SAMPLE, not a full scan: this runs synchronously while the user
// waits, so it trades completeness for an answer in a few seconds. The response
// says how many companies it sampled so the number is never mistaken for a
// complete scan result.
// 20, not 8. The boards are fetched in parallel so the wall-clock cost is nearly
// flat, and 8 was small enough to mislead: on a mature 600-company portals.yml it
// covered ~1% and confidently reported "nothing matches" from companies the user
// never targeted. The client also scales its wording to the coverage ratio, since
// no sample size makes a 1% slice a verdict.
const PREVIEW_SAMPLE = 20;
const PREVIEW_TIMEOUT_MS = 8000;

function previewAtsEndpoint(company) {
  const url = company.careers_url || '';
  if (company.api && company.api.includes('greenhouse')) return { type: 'greenhouse', url: company.api };
  let m = url.match(/jobs\.ashbyhq\.com\/([^/?#]+)/);
  if (m) return { type: 'ashby', url: `https://api.ashbyhq.com/posting-api/job-board/${m[1]}` };
  m = url.match(/jobs\.lever\.co\/([^/?#]+)/);
  if (m) return { type: 'lever', url: `https://api.lever.co/v0/postings/${m[1]}?mode=json` };
  m = url.match(/job-boards(?:\.eu)?\.greenhouse\.io\/([^/?#]+)/);
  if (m) return { type: 'greenhouse', url: `https://boards-api.greenhouse.io/v1/boards/${m[1]}/jobs` };
  return null;
}

function previewParse(type, json) {
  if (type === 'greenhouse') return (json.jobs || []).map(j => ({ title: j.title, location: j.location?.name || '' }));
  if (type === 'lever')      return (json || []).map(j => ({ title: j.text, location: j.categories?.location || '' }));
  if (type === 'ashby')      return (json.jobs || []).map(j => ({ title: j.title, location: j.location || '' }));
  return [];
}

router.post('/api/setup/preview-matches', async (req, res) => {
  try {
    const [{ buildTitleFilter, buildLocationFilter }, yaml] = await Promise.all([
      import('../../../lib/scan-core.mjs'),
      import('../../../lib/yaml.mjs'),
    ]);
    const portalsPath = path.join(SETUP_ROOT, 'portals.yml');
    if (!fs.existsSync(portalsPath)) {
      return res.json({ error: 'No portals.yml yet. Run the preflight check first and it will be created for you.' });
    }
    const portals = yaml.default.load(fs.readFileSync(portalsPath, 'utf8')) || {};
    const titleOk = buildTitleFilter(portals.title_filter);
    const locOk = buildLocationFilter(portals.title_filter);

    const enabled = (portals.tracked_companies || []).filter(c => c.enabled !== false && c.careers_url);
    // Spread the sample across the list instead of taking the first N: the file
    // is grouped by sector, so the head of the list is one sector and would give
    // a badly skewed answer.
    const step = Math.max(1, Math.floor(enabled.length / PREVIEW_SAMPLE));
    const sample = [];
    for (let i = 0; i < enabled.length && sample.length < PREVIEW_SAMPLE; i += step) sample.push(enabled[i]);

    let seen = 0, titleBlocked = 0, geoBlocked = 0, reached = 0;
    const examples = [];
    await Promise.all(sample.map(async (company) => {
      const ep = previewAtsEndpoint(company);
      if (!ep) return;
      try {
        const r = await fetch(ep.url, { signal: AbortSignal.timeout(PREVIEW_TIMEOUT_MS) });
        if (!r.ok) return;
        const postings = previewParse(ep.type, await r.json());
        reached++;
        for (const p of postings) {
          if (!p.title) continue;
          seen++;
          if (!titleOk(p.title)) { titleBlocked++; continue; }
          if (!locOk(p.location)) { geoBlocked++; continue; }
          if (examples.length < 12) examples.push({ title: p.title, location: p.location, company: company.name });
        }
      } catch { /* one unreachable board must not fail the whole preview */ }
    }));

    const matched = seen - titleBlocked - geoBlocked;
    res.json({
      sampledCompanies: sample.length,
      reachedCompanies: reached,
      totalCompanies: enabled.length,
      seen, matched, titleBlocked, geoBlocked,
      examples,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Tracked companies: see all of them, and turn any of them off ─────────────
// The Launchpad only ever showed companies STAGED for the next merge, so once an
// employer landed in portals.yml the interface had no way to show it or touch
// it. Removing one meant Claude Desktop or the CLI. The report was blunt about
// what that costs: users need to see ALL companies and be able to X them off.
//
// Two deliberate choices:
//
// 1. MATCH ON careers_url, NOT name. A company that migrates ATS keeps its name
//    and gains a new board, so name matching can hit the wrong row (or two rows)
//    where the URL is unique. company-audit.mjs matches on name, which is a
//    known sharp edge, not a pattern to copy.
//
// 2. DISABLE, NEVER DELETE. Setting `enabled: false` is what AGENTS.md calls a
//    tombstone, and it is what stops a dead slug being rediscovered from a stale
//    pipeline URL and silently re-added. Deleting the row would lose that, and
//    lose whatever scan tuning and notes it carries. It is also reversible,
//    which matters a great deal more for a button than for a CLI flag.
//
// Edits are line-based, never a js-yaml round trip: this file is 4000+ lines of
// hand-tuned entries, comments, retest policies and tombstone notes, and
// re-serialising it would discard all of that while looking like it worked.
// split('\n') / join('\n') preserves the file's CRLF endings, because the \r
// stays attached to the end of each line and is never stripped.
function portalsPath() { return path.join(SETUP_ROOT, 'portals.yml'); }

// One backup per day, not one per click: this is a safety net, not a version
// store, and a toggle-happy afternoon should not bury the repo in files.
function backupPortalsOncePerDay() {
  const src = portalsPath();
  if (!fs.existsSync(src)) return;
  const day = localToday();
  const dest = `${src}.bak-${day}-dashboard`;
  if (!fs.existsSync(dest)) fs.copyFileSync(src, dest);
}

router.get('/api/setup/companies', (req, res) => {
  try {
    const p = portalsPath();
    if (!fs.existsSync(p)) return res.json({ companies: [] });
    const lines = fs.readFileSync(p, 'utf8').split('\n');
    const companies = [];
    let cur = null;
    for (const raw of lines) {
      const line = raw.replace(/\r$/, '');
      const nameM = line.match(/^\s*-\s*name:\s*(.+?)\s*$/);
      if (nameM) {
        if (cur) companies.push(cur);
        cur = { name: nameM[1], careers_url: null, enabled: true, note: null };
        continue;
      }
      if (!cur) continue;
      const urlM = line.match(/^\s*careers_url:\s*(\S+)/);
      if (urlM) { cur.careers_url = urlM[1]; continue; }
      const enM = line.match(/^\s*enabled:\s*(true|false)\s*(?:#\s*(.*))?$/);
      if (enM) { cur.enabled = enM[1] === 'true'; if (enM[2]) cur.note = enM[2].trim(); }
    }
    if (cur) companies.push(cur);
    // Only rows that actually name a board are addressable.
    res.json({ companies: companies.filter(c => c.careers_url) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/api/setup/companies/toggle', (req, res) => {
  try {
    const { careers_url: url, enabled } = req.body || {};
    if (!url || typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'careers_url and enabled are required' });
    }
    const p = portalsPath();
    if (!fs.existsSync(p)) return res.status(404).json({ error: 'portals.yml not found' });

    const lines = fs.readFileSync(p, 'utf8').split('\n');
    const urlIdx = lines.findIndex(l => l.replace(/\r$/, '').match(/^\s*careers_url:\s*(\S+)/)?.[1] === url);
    if (urlIdx < 0) return res.status(404).json({ error: 'company not found' });

    // Walk out from the URL line to the enabled line of the SAME entry, stopping
    // at the next "- name:" so a company with no enabled line never steals the
    // following company's.
    let target = -1;
    for (let i = urlIdx + 1; i < lines.length; i++) {
      const l = lines[i].replace(/\r$/, '');
      if (/^\s*-\s*name:/.test(l)) break;
      if (/^\s*enabled:\s*(true|false)/.test(l)) { target = i; break; }
    }
    if (target < 0) {
      for (let i = urlIdx - 1; i >= 0 && i > urlIdx - 12; i--) {
        const l = lines[i].replace(/\r$/, '');
        if (/^\s*-\s*name:/.test(l)) break;
        if (/^\s*enabled:\s*(true|false)/.test(l)) { target = i; break; }
      }
    }
    if (target < 0) return res.status(422).json({ error: 'no enabled: line found for that company' });

    backupPortalsOncePerDay();
    const cr = lines[target].endsWith('\r') ? '\r' : '';
    const indent = lines[target].match(/^\s*/)[0];
    lines[target] = enabled
      ? `${indent}enabled: true${cr}`
      : `${indent}enabled: false  # turned off in the dashboard${cr}`;
    fs.writeFileSync(p, lines.join('\n'));
    res.json({ ok: true, careers_url: url, enabled });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/api/setup/handoff/:section', (req, res) => {
  res.json({ prompt: setupHandoffPrompt(req.params.section) });
});

// POST /api/setup/save/:section — write structured scalar fields into profile.yml.
router.post('/api/setup/save/:section', (req, res) => {
  const fields = SETUP_SCALAR_FIELDS[req.params.section];
  if (!fields) return res.status(400).json({ error: `No scalar fields for section: ${req.params.section}` });
  const body = req.body || {};
  try {
    const abs = path.join(SETUP_ROOT, SETUP_FILES.profile);
    let text = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
    let changed = 0;
    for (const [section, key] of fields) {
      if (!(key in body)) continue;
      const val = body[key];
      // Skip empty values so optional fields left blank don't pollute the file
      // with empty keys. Use /api/setup/reset to explicitly clear a section.
      if (val == null || String(val).trim() === '') continue;
      text = setupSetScalar(text, section, key, val);
      changed++;
    }
    fs.writeFileSync(abs, text, 'utf8');
    res.json({ ok: true, changed, state: setupComputeState() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/setup/reset/:section — blank a section's scalar fields (config only).
router.post('/api/setup/reset/:section', (req, res) => {
  const fields = SETUP_SCALAR_FIELDS[req.params.section];
  if (!fields) return res.status(400).json({ error: `Cannot reset section: ${req.params.section}` });
  try {
    const abs = path.join(SETUP_ROOT, SETUP_FILES.profile);
    let text = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
    for (const [section, key] of fields) text = setupSetScalar(text, section, key, '');
    fs.writeFileSync(abs, text, 'utf8');
    res.json({ ok: true, state: setupComputeState() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET/POST /api/setup/stage/:key — small JSON staging files under data/setup/
// backing the "split" sections. The dashboard saves the user's deterministic
// picks here (seniority + titles, radius + chosen companies, manual certs); the
// handoff prompts tell the user's Claude Code to read the same file, do the
// generative half (suggestions, careers-url resolution, config writes), and
// write suggestion lists back for the UI to render. Config files are still only
// written by the agent — staging is scratch, never the source of truth.
const SETUP_STAGE_KEYS = new Set(['roles', 'companies', 'certs']);
router.get('/api/setup/stage/:key', (req, res) => {
  if (!SETUP_STAGE_KEYS.has(req.params.key)) return res.status(400).json({ error: 'unknown staging key' });
  const abs = path.join(SETUP_ROOT, 'data', 'setup', `${req.params.key}.json`);
  try { res.json(JSON.parse(fs.readFileSync(abs, 'utf8'))); }
  catch { res.json({}); }
});
router.post('/api/setup/stage/:key', (req, res) => {
  if (!SETUP_STAGE_KEYS.has(req.params.key)) return res.status(400).json({ error: 'unknown staging key' });
  try {
    const dir = path.join(SETUP_ROOT, 'data', 'setup');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${req.params.key}.json`), JSON.stringify(req.body || {}, null, 2));
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/setup/cv-upload — stage an uploaded CV file (base64) for the user's
// Claude Code to convert into cv.md. A .docx also seeds templates/cv-master.docx
// (the resume master) when one does not already exist. Conversion is agent work.
router.post('/api/setup/cv-upload', (req, res) => {
  const { filename, dataBase64 } = req.body || {};
  if (!filename || !dataBase64) return res.status(400).json({ error: 'filename and dataBase64 are required' });
  const safe = path.basename(String(filename));
  const ext = path.extname(safe).toLowerCase();
  if (!['.docx', '.pdf', '.md', '.txt'].includes(ext)) {
    return res.status(400).json({ error: `Unsupported file type ${ext || '(none)'}. Use .docx, .pdf, .md, or .txt` });
  }
  try {
    const stageDir = path.join(SETUP_ROOT, 'data', 'setup');
    fs.mkdirSync(stageDir, { recursive: true });
    const buf = Buffer.from(String(dataBase64).replace(/^data:[^,]*,/, ''), 'base64');
    const stagedRel = `data/setup/uploaded-cv${ext}`;
    fs.writeFileSync(path.join(SETUP_ROOT, stagedRel), buf);
    let seededMaster = false;
    if (ext === '.docx') {
      const masterAbs = path.join(SETUP_ROOT, SETUP_FILES.cvMaster);
      if (!fs.existsSync(masterAbs)) {
        fs.mkdirSync(path.dirname(masterAbs), { recursive: true });
        fs.copyFileSync(path.join(SETUP_ROOT, stagedRel), masterAbs);
        seededMaster = true;
      }
    }
    const masterNote = ext === '.docx'
      ? (seededMaster ? ' I also seeded templates/cv-master.docx from it for resume tailoring.'
                      : ' Note: templates/cv-master.docx already exists; do not overwrite it.')
      : '';
    const prompt = `I uploaded my CV to ${stagedRel}. Convert it into a clean cv.md (Summary, Experience, Projects, Education, Skills).${masterNote}${SETUP_CV_FULL} ${SETUP_GUARDRAIL}`;
    res.json({ ok: true, saved: stagedRel, seededMaster, prompt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fallback — serve index.html for any non-API route
