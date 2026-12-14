import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const source = readFileSync(join(process.cwd(), 'dashboard-web', 'src', 'connect.jsx'), 'utf8');
let failed = 0;

function check(condition, message) {
  if (condition) console.log(`ok  ${message}`);
  else {
    console.error(`not ok  ${message}`);
    failed += 1;
  }
}

function functionSource(name) {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`${name} was not found`);
  const brace = source.indexOf('{', start);
  let depth = 0;
  for (let i = brace; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`${name} was not complete`);
}

const context = {};
vm.createContext(context);
vm.runInContext(`${functionSource('queueRowKey')}\n${functionSource('contactedToday')}\n${functionSource('splitQueueRows')}\nthis.result = { queueRowKey, contactedToday, splitQueueRows };`, context);
const { queueRowKey, contactedToday, splitQueueRows } = context.result;
const isHiddenRow = row => !!row.blocked;

check(queueRowKey({ source: 'ta', id: 7 }) === 'ta:7', 'queue row keys combine source and id');
check(contactedToday({ companyOutreach: { selfSentToday: { channel: 'LinkedIn' } } }), 'a person messaged today is detected');
check(!contactedToday({}), 'a row without company outreach was not messaged today');
check(!contactedToday({ companyOutreach: {} }), 'company outreach without a sent message is not contacted today');

const basic = [
  { source: 'ta', id: 1, blocked: false },
  { source: 'ta', id: 2, blocked: true },
];
const basicSplit = splitQueueRows(basic, new Set(), isHiddenRow);
check(basicSplit.shown.length === 1 && basicSplit.shown[0].id === 1, 'unblocked rows go to shown');
check(basicSplit.held.length === 1 && basicSplit.held[0].id === 2, 'blocked rows go to held');

const pinnedBlocked = splitQueueRows(basic, new Set(['ta:2']), isHiddenRow);
check(pinnedBlocked.shown.some(row => row.id === 2) && !pinnedBlocked.held.some(row => row.id === 2), 'a pinned blocked row stays in shown');

const contactedAndPinnedRow = {
  source: 'referral',
  id: 900001,
  blocked: true,
  companyOutreach: { selfSentToday: { channel: 'LinkedIn' } },
};
const contactedAndPinned = splitQueueRows([contactedAndPinnedRow], new Set(['referral:900001']), isHiddenRow);
check(contactedAndPinned.held[0] === contactedAndPinnedRow && contactedAndPinned.shown.length === 0, 'a pinned row messaged today goes to held');

const pinnedUnblocked = splitQueueRows(basic, new Set(['ta:1']), isHiddenRow);
check(pinnedUnblocked.shown.filter(row => row.id === 1).length === 1 && !pinnedUnblocked.held.some(row => row.id === 1), 'a pinned unblocked row appears once in shown');

const ordered = [
  { source: 'ta', id: 3, blocked: true },
  { source: 'ta', id: 4, blocked: false },
  { source: 'ta', id: 5, blocked: true },
  { source: 'ta', id: 6, blocked: false },
];
const orderedSplit = splitQueueRows(ordered, new Set(), isHiddenRow);
check(orderedSplit.shown.map(row => row.id).join(',') === '4,6', 'shown preserves input order');
check(orderedSplit.held.map(row => row.id).join(',') === '3,5', 'held preserves input order');
check(orderedSplit.shown.length + orderedSplit.held.length === ordered.length, 'the split contains every input row exactly once');

const noPins = splitQueueRows(basic, undefined, isHiddenRow);
check(noPins.shown.length === 1 && noPins.held.length === 1, 'undefined pinned keys work like an empty set');

check(/function FollowupCard\s*\(\{[^}]*\bonDraftState\b/.test(source), 'FollowupCard destructures onDraftState');
check(source.includes('onDraftState={setRowDraft}'), 'FollowupQueueTab passes its draft state callback');
check(source.includes('Held for now ('), 'the held list toggle is present');
check(!source.includes('Show anyway'), 'the stale Show anyway phrase is absent');
check(source.includes('const hasDraft = !!((note && !linkedinDone) || (draft && !emDone));'), 'draft pinning counts only open channels');
// Main and held cards must be siblings in one array: separate .map() calls would
// remount a held card that gains a draft, losing the draft.
check(source.includes('...(rows.length === 0') && source.includes('...(showHeld ? heldRows.map(renderCard) : [])'), 'main and held cards share one keyed array');
check(!/heldRows\.map\(\s*c\s*=>/.test(source), 'held cards are not rendered in a separate array');

process.exit(failed > 0 ? 1 : 0)
