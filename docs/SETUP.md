# Setup Guide

> **Non-technical?** You don't need any of this. Download the Windows installer
> from the [releases page](https://github.com/michaelinghilterra-creator/trajecktory/releases)
> instead; it bundles everything, with an illustrated install guide PDF beside it. This guide is the from-source path for developers.

## Prerequisites

- A [Claude](https://claude.ai) subscription (a paid plan) and [Claude Code](https://claude.ai/code) installed and signed in (`claude auth login`)
- Node.js 24.21 or newer (the version CI and the bundled runtime use) for CV generation, the dashboard, and utility scripts
- Git (to clone the repo and for the in-app self-updater)

## Quick Start (5 steps)

### 1. Clone and install

```bash
git clone https://github.com/michaelinghilterra-creator/trajecktory.git
cd trajecktory
git config core.hooksPath .githooks   # enable the commit guards (recommended)
npm ci                                # root dependencies
npm --prefix dashboard-web ci         # dashboard dependencies
npx playwright install chromium       # liveness checks + portal scraping
```

### 2. Configure your profile

```bash
cp config/profile.example.yml config/profile.yml
```

Edit `config/profile.yml` with your personal details: name, email, target roles, narrative, proof points.

### 3. Add your CV

Create `cv.md` in the project root with your full CV in markdown format. This is the source of truth for all evaluations and generated CVs.

(Optional) Create `article-digest.md` with proof points from your portfolio projects/articles.

### 4. Configure portals

```bash
cp templates/portals.example.yml portals.yml
```

Edit `portals.yml`:
- Update `title_filter.matrix.functions_bare`, `functions_ranked`, and `seniority` to match your target roles
- Add companies you want to track in `tracked_companies`
- Customize `search_queries` for your preferred job boards

### 5. Start using

Open Claude Code in this directory:

```bash
claude
```

Then paste a job offer URL or description. trajecktory will automatically evaluate it, generate a report, create a tailored CV (Word docx), and track it.

## Available Commands

| Action | How |
|--------|-----|
| Evaluate an offer | Paste a URL or JD text |
| Search for offers | `/trajecktory scan` |
| Process pending URLs | `/trajecktory pipeline` |
| Generate a tailored CV (Word) | `/trajecktory docx` (PDF flow `/trajecktory pdf` is legacy) |
| Batch evaluate | `/trajecktory batch` |
| Check tracker status | `/trajecktory tracker` |
| Fill application form | `/trajecktory apply` |

## Verify Setup

```bash
node cv-sync-check.mjs      # Check configuration
node verify-pipeline.mjs     # Check pipeline integrity
```

## Run the Dashboard (Optional)

The web dashboard visualizes your pipeline, reports, follow-ups, and analytics.

```bash
npm --prefix dashboard-web start     # deps already installed in step 1; opens http://localhost:3333
```

It runs locally only (binds `127.0.0.1`). Everything, AI drafts
included, runs on your Claude Code login and needs no key. For the optional extras (an API key,
web discovery keys, Obsidian push) use Setup in the dashboard, or copy
`dashboard-web/.env.example` to `dashboard-web/.env`.
