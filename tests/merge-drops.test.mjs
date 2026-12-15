// data/merge-drops.tsv once had two writers with different column orders. Old rows are never
// rewritten, so the reader must keep understanding both of them beside the current layout.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MERGE_DROPS_HEADER, appendMergeDrops, parseMergeDrops } from '../lib/merge-drops.mjs';

let passed = 0, failed = 0;
const check = (ok, message) => { if (ok) passed++; else { failed++; console.error(`FAIL ${message}`); } };

const dir = mkdtempSync(join(tmpdir(), 'tjk-drops-'));
try {
  const file = join(dir, 'merge-drops.tsv');
  writeFileSync(file, [
    'date\treason\tprior_num\tprior_status\tcompany\trole\turl',
    '2030-07-01\trepost\t900319\tApplied\tQuennox Ratchet Works\tDirector, Sundial Audits\thttps://jobs.example.test/19',
    '2030-07-02\t900315\t900301\tZorblax Widgetry\tDirector, Glassblowing\tlower score than existing (3 <= 4)\t1.tsv',
    '',
  ].join('\n'));
  appendMergeDrops(file, [{ date: '2030-07-03', reason: 'lower\tscore\nhere', priorNum: 900302, company: 'Zorblax Widgetry', role: 'Director', droppedNum: 900316, file: '2.tsv' }]);

  const rows = parseMergeDrops(readFileSync(file, 'utf8'));
  check(rows.length === 3, `three rows and no header (got ${rows.length})`);
  const [gate, oldMerge, current] = rows;
  check(gate.reason === 'repost' && gate.priorNum === '900319' && gate.droppedNum === '' && gate.company === 'Quennox Ratchet Works', 'an old gate row keeps its meaning');
  check(oldMerge.droppedNum === '900315' && oldMerge.priorNum === '900301' && oldMerge.company === 'Zorblax Widgetry'
    && oldMerge.reason.startsWith('lower score') && oldMerge.file === '1.tsv', 'an old merge row keeps its meaning');
  check(current.droppedNum === '900316' && current.priorNum === '900302' && current.file === '2.tsv', 'a current row round trips');
  check(current.reason === 'lower score here', 'tabs and line breaks in a cell cannot add a column or a row');

  const fresh = join(dir, 'fresh.tsv');
  appendMergeDrops(fresh, []);
  appendMergeDrops(fresh, [{ date: '2030-07-04', reason: 'repost', priorNum: 'batch' }]);
  check(readFileSync(fresh, 'utf8').startsWith(MERGE_DROPS_HEADER), 'a new file starts with the header');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`merge-drops: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
