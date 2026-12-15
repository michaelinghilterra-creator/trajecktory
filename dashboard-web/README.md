# trajecktory dashboard (dashboard-web)

The web dashboard for the trajecktory job-search pipeline. It visualizes the
application lifecycle (evaluated → applied → responded → interview → offer),
surfaces the rich per-evaluation report data in an expandable drawer, and
provides follow-up cadence, a recruiter CRM, coaching analytics, and a
Launchpad onboarding flow.

This is the active, shipped dashboard. (An earlier Go terminal UI under
`dashboard/` was removed; this app is its replacement.)

## Run it

```bash
cd dashboard-web
npm ci
npm start        # builds the UI, then starts the server
```

Then open the URL shown in the terminal (default `http://localhost:3333`).

The per-start `x-tjk-token` value is shown only in an interactive terminal. Set
`TJK_PRINT_TOKEN=1` when a non-interactive launcher or CLI session must print it.
The token is written directly to stdout and is not copied into `logs/server.log`.

Scripts:
- `npm start` — `node build.mjs` then `node server/index.mjs`
- `npm run build` — transpile `src/*.jsx` to `src/dist/` (esbuild)
- `npm run dev` — same as start (rebuild + serve)

It binds to `127.0.0.1` only and has no password. It refuses requests from any other address,
so it cannot be used from another computer. Set `PORT` to change the port.

## Configuration

Copy `.env.example` to `.env` and fill in keys for the optional features:
- `ANTHROPIC_API_KEY` — the dashboard's draft endpoints (cover letters,
  outreach). The main `/trajecktory` pipeline runs on your Claude Code login and
  needs no key.
- `OBSIDIAN_API_KEY` / `OBSIDIAN_PORT` — optional Obsidian vault push.

State-changing requests require a per-session token: the server sets a
SameSite=Strict cookie when the dashboard HTML loads (so the browser sends it
automatically), and CLI/curl callers can pass the `x-tjk-token` header printed
at startup. The token rotates on restart, so reload the page after restarting.

## Architecture

- **`server/index.mjs`** — Express server. Reads `data/applications.md` through
  the shared canonical parser (`../lib/tracker.mjs`), enriches each row from the
  matching report header (comp, domain, legitimacy, source), and serves the API
  plus the static UI. `TJK_DATA_DIR` points it at another
  data folder.
- **`server/parser.mjs` / `server/v1-loader.mjs`** — evaluation-report parsers
  (report body and v1 JSON-frontmatter reports) used for the drawer detail view.
- **`build.mjs`** — esbuild transpiles each `src/*.jsx` file to `src/dist/`
  (per-file IIFE, `bundle:false`). React is bundled locally into `dist/`, with no CDN.
- **`src/`** — the React UI: `app.jsx` (root + view switcher), `pipeline.jsx`,
  (also holds the report drawer), `network.jsx`, `followups.jsx`, `interview.jsx`,
  `review.jsx`, `launchpad.jsx`, `guide.jsx`, shared helpers, and `styles.css`
  (design tokens live here).
- **`src/brand/`** — logo and wordmark assets.

## Data source of truth

The dashboard never owns data. It reads `data/applications.md` (the tracker),
the per-evaluation files in `reports/`, and the sidecar files
(`apply-dates.json`, `status-events.tsv`, etc.). Status changes from the UI are
written back to `applications.md`. See `../DATA_CONTRACT.md` for the full
user-layer vs system-layer contract.
