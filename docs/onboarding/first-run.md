# First run: what to expect

A one page map from installing trajecktory to your first scored job. For pictures of
every screen, use the **install guide PDF** attached to each release that carries an
installer (source: [install-guide.html](install-guide.html)). Once you are set up, the
day to day manual is inside the app, under **Setup, Day-to-day guide**.

**What you need:** a Windows PC and a paid [Claude](https://claude.com/pricing) plan (Pro or
higher). No API key, and nothing else to install by hand. For what each feature costs, see
[feature-tiers.md](feature-tiers.md).

1. **Install.** Download the newest `trajecktory-setup-` file from the
   [releases page](https://github.com/michaelinghilterra-creator/trajecktory/releases) and run it.
   It is not code-signed yet, so Windows may warn you: click **More info**, then **Run anyway**.
   It brings Node, Chromium, Claude Code and Git with it. **Restart your PC once** when it finishes.
2. **Launch.** Open trajecktory from the desktop or Start menu shortcut. The dashboard opens in your
   browser at `http://localhost:3333`.
3. **Sign in to Claude.** Click **Sign in to Claude** in the Workflow panel. This runs the bundled
   `claude auth login` on your own plan and lets Evaluate and Agent Scan run. If the panel offers
   **Trust this folder**, click that too.
4. **Work the Launchpad.** Only your resume is required. Steps that need writing give you a prompt to
   paste into the Claude app's Code tab. The rest you fill in and save. Every step says whether it
   changes your scores and what happens if you skip it.
5. **Run your first search.** **API Scan** is free and reads the job boards of the companies you track
   (Greenhouse, Ashby, Lever, Workday, SmartRecruiters, Workable and BambooHR). **Liveness Gate** flags
   closed postings and sets aside repeats. **Evaluate** reads each role against your resume and writes
   the full report.
6. **Take updates when offered.** **Update now** replaces program files only. Your resume, profile,
   tracker and reports are never touched.

## What trajecktory will not do

It never submits an application or sends a message for you, and it recommends against applying to
low scoring roles. You always make the final call.
