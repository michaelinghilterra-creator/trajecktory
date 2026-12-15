#!/usr/bin/env node
/**
 * promote-guide-shots.mjs: copy the captures the in-app guide uses into dashboard-web/src/guide/.
 * Run capture-guide.mjs first, look at every image, then run this and record the new blob ids in
 * docs/reviewed-binaries.tsv. Fails if a capture is missing, so a stale picture is never kept silently.
 *
 * Usage: node docs/onboarding/promote-guide-shots.mjs
 */
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SHOTS = {
  'coach': 'coach-chat',
  'drawer-footer': 'dr-footer-evaluated',
  'followups': 'net-followups',
  'followups-held': 'net-followups-held',
  'guide-map': 'shell-window-today',
  'insights': 'ins-insights-overview',
  'insights-review': 'ins-review-ran',
  'interview-live': 'int-live-window',
  'interview-prep': 'int-prep-window',
  'interview-schedule': 'int-schedule-filled',
  'models-cost': 'lp-models',
  'network-decision-makers': 'net-decision-makers',
  'network-influencers': 'net-influencers',
  'network-referrals': 'net-referrals-stage1',
  'palette': 'shell-command-palette',
  'pipeline-analytics': 'pl-analytics',
  'pipeline-board-health': 'pl-board-health',
  'pipeline-overview': 'pl-overview',
  'pipeline-roles': 'pl-roles',
  'posts': 'soc-posts',
  'report-drawer': 'dr-in-context',
  'score-explainer': 'dr-score-explainer',
  'setup-launchpad': 'lp-started',
  'social-content': 'soc-content-tracker',
  'stage-track': 'dr-stage-track',
  'today': 'today-main',
  'workflow': 'shell-workflow-default',
};

const missing = Object.values(SHOTS).filter((name) => !existsSync(resolve(here, 'captures', `${name}.png`)));
if (missing.length) {
  console.error(`Missing captures: ${missing.join(', ')}. Run capture-guide.mjs first.`);
  process.exit(1);
}
for (const [target, source] of Object.entries(SHOTS)) {
  copyFileSync(resolve(here, 'captures', `${source}.png`), resolve(here, '../../dashboard-web/src/guide', `${target}.png`));
}
console.log(`Copied ${Object.keys(SHOTS).length} guide pictures.`);
