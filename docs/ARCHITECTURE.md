# Architecture

## System Overview

```
                    ┌─────────────────────────────────┐
                    │         AI Coding CLI Agent      │
                    │   (reads AGENTS.md + modes/*.md) │
                    └──────────┬──────────────────────┘
                               │
            ┌──────────────────┼──────────────────────┐
            │                  │                       │
     ┌──────▼──────┐   ┌──────▼──────┐   ┌───────────▼────────┐
     │ Single Eval  │   │ Portal Scan │   │   Batch Process    │
     │ (auto-pipe)  │   │  (scan.md)  │   │   (batch-runner)   │
     └──────┬──────┘   └──────┬──────┘   └───────────┬────────┘
            │                  │                       │
            │           ┌──────▼──────┐          ┌────▼─────┐
            │           │ pipeline.md │          │ N workers│
            │           │ (URL inbox) │          │ (headless)
            │           └─────────────┘          └────┬─────┘
            │                                          │
     ┌──────▼──────────────────────────────────────────▼──────┐
     │                    Output Pipeline                      │
     │  ┌──────────┐  ┌────────────┐  ┌───────────────────┐  │
     │  │ Report.md│  │  CV (docx,  │  │ Tracker TSV       │  │
     │  │ (A-G eval)│  │  default)   │  │ (merge-tracker)  │  │
     │  └──────────┘  └────────────┘  └───────────────────┘  │
     └────────────────────────────────────────────────────────┘
                               │
                    ┌──────────▼──────────┐
                    │  data/applications.md │
                    │  (canonical tracker)  │
                    └──────────────────────┘
```

## Evaluation Flow (Single Offer)

1. **Input**: User pastes JD text or URL
2. **Extract**: Playwright/WebFetch extracts JD from URL
3. **Classify**: Detect the archetype, from the list in `config/profile.yml`
4. **Evaluate**: 7 blocks (A through G) — 6 scoring blocks (A-F) plus a legitimacy gate:
   - A: Role summary
   - B: CV match (gaps + mitigation)
   - C: Level strategy
   - D: Comp research (WebSearch)
   - E: CV personalization plan
   - F: Interview prep (STAR stories)
   - G: Posting Legitimacy (`**Legitimacy:** {tier}`; enforced by verify-reports.mjs)
5. **Score**: The model rates named dimensions; `compute-scores.mjs` derives the headline from the
   weights in `config/profile.yml`, and applies any score cap. The model never writes the number.
6. **Report**: Save as `reports/{num}-{company}-{date}.md`
7. **CV**: Generate the tailored Word resume with `generate-docx-from-template.mjs` (default). The HTML-to-PDF flow (`generate-pdf.mjs`) is legacy.
8. **Track**: Write TSV to `batch/tracker-additions/`, auto-merged

## Batch Processing

The batch system processes multiple offers in parallel:

```
batch-input.tsv    →  batch-runner.sh  →  N × headless CLI workers
(id, url, source)     (orchestrator)       (self-contained prompt)
                           │
                    batch-state.tsv
                    (tracks progress)
```

Each worker is a headless AI CLI instance — the bundled `batch-runner.sh` invokes `claude -p`, but the architecture supports any CLI's headless mode (see the Headless / Batch Mode table in `AGENTS.md` for the correct command per CLI). Workers produce:
- Report .md
- Tracker TSV line

Workers run under `dashboard-web/server/eval-agent-sandbox.settings.json` by default, because a job
posting is untrusted text. `--unsafe` is the only way to turn that off.

The orchestrator manages parallelism, state, retries, and resume.

## Data Flow

```
cv.md                    →  Evaluation context
article-digest.md        →  Proof points for matching
config/profile.yml       →  Candidate identity
portals.yml              →  Scanner configuration
templates/states.yml     →  Canonical status values
templates/cv-template.html → PDF generation template
```

## File Naming Conventions

- Reports: `{###}-{company-slug}-{YYYY-MM-DD}.md` (3-digit zero-padded)
- Legacy PDFs: `cv-candidate-{company-slug}-{YYYY-MM-DD}.pdf`
- Tracker TSVs: `batch/tracker-additions/{id}.tsv`

## Pipeline Integrity

Scripts maintain data consistency:

| Script | Purpose |
|--------|---------|
| `merge-tracker.mjs` | Merges batch TSV additions into applications.md |
| `verify-pipeline.mjs` | Health check: statuses, duplicates, links |
| `dedup-tracker.mjs` | Removes duplicate entries by company+role |
| `normalize-statuses.mjs` | Maps status aliases to canonical values |
| `cv-sync-check.mjs` | Validates setup consistency |

## Dashboard (dashboard-web)

The `dashboard-web/` directory is the trajecktory web dashboard: a Node/Express
server (`server/index.mjs`) that reads the same `data/applications.md` tracker
(via `lib/tracker.mjs`) and serves a React UI transpiled by esbuild
(`build.mjs`). It is the single dashboard surface.

- Today, AI Coach, Pipeline, Network, Social, Interview, Insights and Setup tabs
- Read results are cached until the data changes (`server/lib/data-generation.mjs`)
- A Launchpad onboarding tab and a headless runner that can spawn `claude -p`
- `TJK_DATA_DIR` and `TJK_PROFILE_YML` point it at another data folder for tests and demos
- Runs locally only: binds `127.0.0.1`, and a write needs both a per-session token and the
  dashboard's own origin (see `server/index.mjs`)

Start it with `npm start` from `dashboard-web/`. (A legacy Go TUI under
`dashboard/` was removed; the web app is its correct-rendering replacement.)
