// Central configuration for the dashboard server: loads dashboard-web/.env and
// exports every filesystem path the route and lib modules need. Extracted from
// index.mjs (M2-4) so the path logic lives in exactly one place.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseEnvText } from '../../lib/env-file.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from the dashboard-web directory (one level up from server/).
const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) {
  Object.assign(process.env, parseEnvText(fs.readFileSync(envPath, 'utf8')));
}

// Repo root (dashboard-web/server -> dashboard-web -> repo root).
export const ROOT_DIR = path.resolve(__dirname, '../..');

// Every user-layer data file lives under one directory, overridable with
// TJK_DATA_DIR. The override exists so tests can exercise the write paths
// (status events, apply dates, todos) against a temp dir instead of the user's
// real job search: data/ is gitignored end to end, so a test that wrote there
// would have no way back. Deliberately NOT mkdir'd — a typo in the env var
// should fail loudly on first read, not silently create a stray directory.
export const DATA_DIR = process.env.TJK_DATA_DIR
  ? path.resolve(process.env.TJK_DATA_DIR)
  : path.resolve(__dirname, '../../data');

export const APPS_MD = path.join(DATA_DIR, 'applications.md');
export const REPORTS_DIR = path.resolve(__dirname, '../../reports');
export const STATIC = path.resolve(__dirname, '../src');
export const OUTPUT_DIR = path.resolve(__dirname, '../../output');
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

export const FOLLOWUPS_MD = path.join(DATA_DIR, 'follow-ups.md');
export const SNOOZE_PATH = path.join(DATA_DIR, 'followup-snooze.json');
export const APPLY_DATES_PATH = path.join(DATA_DIR, 'apply-dates.json');
export const MUTE_PATH = path.join(DATA_DIR, 'followup-mute.json');
export const APP_NOTES_PATH = path.join(DATA_DIR, 'app-notes.json');
export const STATUS_EVENTS_PATH = path.join(DATA_DIR, 'status-events.tsv');
export const TWC_OVERRIDES_PATH = path.join(DATA_DIR, 'twc-overrides.json');
export const TWC_EVENTS_PATH = path.join(DATA_DIR, 'twc-events.json');
// Google OAuth tokens (refresh/access token, granted scopes, connected email) and
// the Gmail read-scan cursor (which message ids have already been processed, so a
// re-scan is idempotent). Both are gitignored personal data under DATA_DIR.
export const GOOGLE_TOKENS_PATH = path.join(DATA_DIR, 'google-tokens.json');
export const GOOGLE_SYNC_PATH = path.join(DATA_DIR, 'google-sync.json');
// Buffer personal API key (single-user bearer token for api.buffer.com). Same
// gitignored DATA_DIR home as the Google token; it is a secret, never committed.
export const BUFFER_TOKEN_PATH = path.join(DATA_DIR, 'buffer-token.json');
// Weekly review with teeth: the append-only review log and a manual
// LinkedIn-connects tally (connections are sent by hand, so the count is logged
// here). All gitignored personal data under DATA_DIR. The old build-lock.json
// (weekly lock) is retired; the build cap is the live rolling floor below.
export const REVIEW_LOG_PATH = path.join(DATA_DIR, 'review-log.json');
// Rolling outreach floor (v1): PTO days + monthly reset log. Gitignored user data.
export const BUILD_FLOOR_PATH = path.join(DATA_DIR, 'build-floor.json');
export const CONNECTS_PATH = path.join(DATA_DIR, 'linkedin-connects.json');
// Activation log: how long setup took and whether the first scan and first apply
// actually produced anything. Opt-in, local, and shape-only (see lib/activation.mjs).
export const ACTIVATION_PATH = path.join(DATA_DIR, 'activation-log.tsv');
export const REFERRALS_MD = path.join(DATA_DIR, 'referrals.md');
// Per-referral correspondence, only used for referrals with NO TA/recruiter twin.
// A linked referral reuses the twin's correspondence dir (see routes/referrals.mjs
// resolveReferralLink), so the same message shows on both cards — that is the whole
// point of the unified drawer.
export const REFERRAL_CORR_DIR = path.join(DATA_DIR, 'referral-correspondence');
export const TARGET_TALENT_MD = path.join(DATA_DIR, 'target-talent.md');
export const TT_CORR_DIR = path.join(DATA_DIR, 'target-talent-correspondence');
// LinkedIn connection state per TA contact, keyed by contact id. A SIDECAR (not a
// column in target-talent.md) on purpose: LinkedIn accept/pending is orthogonal to
// the outreach pipeline, and adding a markdown column to that table is the exact
// index-drift hazard documented in AGENTS.md. Same sidecar pattern as
// tt-new-state.json / linkedin-connects.json. Gitignored personal data under DATA_DIR.
export const TT_LINKEDIN_PATH = path.join(DATA_DIR, 'tt-linkedin.json');
export const LINKEDIN_SSI_DIR = path.join(DATA_DIR, 'linkedin-ssi');
export const INFLUENCERS_PATH = path.join(LINKEDIN_SSI_DIR, 'influencers.json');
export const OUTREACH_TEMPLATES_PATH = process.env.TJK_OUTREACH_TEMPLATES_PATH
  ? path.resolve(process.env.TJK_OUTREACH_TEMPLATES_PATH)
  : path.join(ROOT_DIR, 'templates', 'outreach-sequences.json');

// "Interview" tab: the per-company prep folders (and their .run.md board
// sidecars). NOT a fixed path — the Launchpad writes outputs.interview_prep_dir
// into config/profile.yml, so a user who redirected their prep folder (commonly
// to Documents\trajecktory interview prep) would otherwise get an empty tab
// while their files sit somewhere else. Resolution mirrors resolveDir() in
// organize-interview-prep.mjs exactly: same regex, same first-match-wins scan,
// same relative-to-repo-root join, same interview-prep/ fallback. Read with a
// line regex rather than a YAML parse so a profile that is mid-edit (and not
// valid YAML) still boots the server on the default.
function resolveInterviewPrepDir() {
  // TJK_INTERVIEW_PREP_DIR mirrors TJK_DATA_DIR and exists for the same reason:
  // interview-prep/ is gitignored user data, so a test that wrote there would
  // corrupt real interview notes with no way back. Checked before profile.yml so
  // a test can redirect regardless of what the user has configured.
  const override = process.env.TJK_INTERVIEW_PREP_DIR;
  if (override) return path.isAbsolute(override) ? override : path.join(ROOT_DIR, override);
  try {
    const profile = path.join(ROOT_DIR, 'config', 'profile.yml');
    if (fs.existsSync(profile)) {
      for (const line of fs.readFileSync(profile, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^\s*interview_prep_dir:\s*["']?([^"'#]+?)["']?\s*(?:#.*)?$/);
        if (m) {
          const v = m[1].trim();
          if (v) return path.isAbsolute(v) ? v : path.join(ROOT_DIR, v);
        }
      }
    }
  } catch { /* unreadable or half-written profile — fall through to the default */ }
  return path.join(ROOT_DIR, 'interview-prep');
}
// Never mkdir'd: this is a read-only surface, and "the folder does not exist
// yet" is a legitimate empty state, not something to paper over on boot.
export const INTERVIEW_PREP_DIR = resolveInterviewPrepDir();

// "Today" tab: weekly cadence template, its per-day completion log, and the to-do list.
export const CADENCE_PATH = path.join(DATA_DIR, 'cadence.json');
export const CADENCE_LOG_PATH = path.join(DATA_DIR, 'cadence-log.json');
export const TODOS_PATH = path.join(DATA_DIR, 'todos.json');
// Social posts composer: drafts, queue, and an activity log. One JSON sidecar,
// same pattern as todos.json. Gitignored personal data under DATA_DIR.
export const POSTS_PATH = path.join(DATA_DIR, 'posts.json');
// AI Coach: the rolling chat transcript + the cached daily brief. One JSON sidecar,
// same pattern as posts.json. Gitignored personal data under DATA_DIR.
export const COACH_PATH = path.join(DATA_DIR, 'coach-conversations.json');
// TWC work-search report: cached employer directory, keyed by normalized company
// name → { hqAddress, phone, website, source, fetchedAt }. Filled by web search
// on demand (the TWC tab's "look up employer" action) so a report never re-searches
// a company it already resolved. One JSON sidecar, same pattern as coach/posts.
// Gitignored personal data under DATA_DIR (covered by data/* in .gitignore).
export const EMPLOYER_CACHE_PATH = path.join(DATA_DIR, 'employer-directory.json');

export const PORT = process.env.PORT || 3333;
// Bind to loopback by default so the dashboard (no auth, can spawn agents and
// read/write files) is not reachable from the local network. Set HOST=0.0.0.0
// to expose it on the LAN.
export const HOST = process.env.HOST || '127.0.0.1';
