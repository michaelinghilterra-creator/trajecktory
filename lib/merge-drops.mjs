import { appendFileSync, existsSync, writeFileSync } from 'node:fs';

export const MERGE_DROPS_HEADER = 'date\treason\tprior_num\tprior_status\tcompany\trole\turl\tdropped_num\tfile\n';
const clean = value => String(value ?? '').replace(/[\t\r\n]+/g, ' ');

export function appendMergeDrops(path, entries) {
  if (!entries?.length) return;
  if (!existsSync(path)) writeFileSync(path, MERGE_DROPS_HEADER, 'utf8');
  const rows = entries.map(entry => [entry.date, entry.reason, entry.priorNum,
    entry.priorStatus, entry.company, entry.role, entry.url, entry.droppedNum,
    entry.file].map(clean).join('\t')).join('\n');
  appendFileSync(path, rows + '\n', 'utf8');
}

export function parseMergeDrops(text) {
  const rows = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cols = line.split('\t');
    if (cols[0] === 'date') continue;
    if (/^\d+$/.test(cols[1] || '') && /^\d+$/.test(cols[2] || '')) {
      rows.push({ date: cols[0], reason: cols[5] || '', priorNum: cols[2], priorStatus: '', company: cols[3] || '', role: cols[4] || '', url: '', droppedNum: cols[1], file: cols[6] || '' });
    } else {
      rows.push({ date: cols[0] || '', reason: cols[1] || '', priorNum: cols[2] || '', priorStatus: cols[3] || '', company: cols[4] || '', role: cols[5] || '', url: cols[6] || '', droppedNum: cols[7] || '', file: cols[8] || '' });
    }
  }
  return rows;
}
