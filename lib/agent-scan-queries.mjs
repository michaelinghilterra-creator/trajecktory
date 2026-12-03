import { readFileSync } from 'node:fs';
import yaml from './yaml.mjs';
import { buildPool, nextSlice } from './discover-queries.mjs';
import { loadCursor, saveCursor } from './discover-rotation.mjs';

export const AGENT_SCAN_CURSOR_FILE = 'agent-scan-rotation.json';
export const AGENT_SCAN_QUERIES_PER_RUN = 8;

export function pickAgentScanQueries({
  portalsPath,
  dataDir,
  perRun = AGENT_SCAN_QUERIES_PER_RUN,
}) {
  try {
    const portals = yaml.load(readFileSync(portalsPath, 'utf8'));
    const pool = buildPool(portals);
    const slice = nextSlice(
      pool,
      loadCursor(dataDir, AGENT_SCAN_CURSOR_FILE),
      perRun,
    );
    if (slice.queries.length > 0) {
      saveCursor(dataDir, slice.nextCursor, AGENT_SCAN_CURSOR_FILE);
    }
    return {
      queries: slice.queries,
      from: slice.from,
      to: slice.to,
      total: slice.total,
    };
  } catch (e) {
    return { queries: [], from: 0, to: 0, total: 0, error: e.message };
  }
}

export function agentScanQueryInstruction(queries) {
  if (!Array.isArray(queries) || queries.length === 0) return '';
  const numbered = queries.map((query, index) => `${index + 1}. ${query}`).join(' ');
  return ' Run these discovery WebSearch queries, exactly as written, one per WebSearch call: '
    + numbered
    + ' They are built from the roles this user targets. You may run up to 6 further WebSearch calls only to confirm the board slug of a company those results surfaced. Propose a company only when a search result showed it has an open role of the kind these queries look for on its Greenhouse, Ashby or Lever board; a company that is merely hiring for other roles is not a match.';
}
