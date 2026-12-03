#!/usr/bin/env node

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import yaml from '../lib/yaml.mjs';
import {
  AGENT_SCAN_CURSOR_FILE,
  agentScanQueryInstruction,
  pickAgentScanQueries,
} from '../lib/agent-scan-queries.mjs';
import { buildPool } from '../lib/discover-queries.mjs';
import { loadCursor, saveCursor } from '../lib/discover-rotation.mjs';
import { makeSandbox } from './helpers/sandbox.mjs';

let passed = 0;
let failed = 0;

function check(cond, label) {
  if (cond) {
    console.log(`  ok ${label}`);
    passed++;
  } else {
    console.log(`  fail ${label}`);
    failed++;
  }
}

console.log('agent-scan-queries.test.mjs');

const portals = {
  title_filter: {
    matrix: {
      seniority: ['director'],
      functions_bare: ['widget operations'],
      functions_ranked: [],
    },
  },
  search_queries: [
    { query: 'site:jobs.ashbyhq.com "Widget Operations"', enabled: true },
    { query: 'site:jobs.lever.co "Disabled Widget Operations"', enabled: false },
  ],
};

function setup() {
  const dir = makeSandbox('agent-scan-queries');
  const dataDir = path.join(dir, 'data');
  const portalsPath = path.join(dir, 'portals.yml');
  writeFileSync(portalsPath, yaml.dump(portals), 'utf8');
  return { dir, dataDir, portalsPath };
}

{
  const { dataDir, portalsPath } = setup();
  const pool = buildPool(portals);
  const first = pickAgentScanQueries({ portalsPath, dataDir });
  const cursorPath = path.join(dataDir, AGENT_SCAN_CURSOR_FILE);
  check(first.queries.length <= 8, 'the first pick returns at most eight queries');
  check(first.total === pool.length, 'the first pick reports the full pool size');
  check(existsSync(cursorPath), 'the first pick writes the Agent Scan cursor file');

  const savedCursor = JSON.parse(readFileSync(cursorPath, 'utf8')).cursor;
  const second = pickAgentScanQueries({ portalsPath, dataDir });
  check(second.queries[0] === pool[savedCursor], 'the second pick starts at the saved cursor');
}

{
  const { dataDir, portalsPath } = setup();
  const pool = buildPool(portals);
  const picked = [];
  for (let offset = 0; offset < pool.length; offset += 2) {
    picked.push(...pickAgentScanQueries({ portalsPath, dataDir, perRun: 2 }).queries);
  }
  check(!picked.some(query => query.includes('Disabled Widget Operations')),
    'disabled search queries never appear across a full rotation');
}

{
  const dir = makeSandbox('agent-scan-missing');
  const dataDir = path.join(dir, 'data');
  const missing = pickAgentScanQueries({
    portalsPath: path.join(dir, 'missing-portals.yml'),
    dataDir,
  });
  check(missing.queries.length === 0 && typeof missing.error === 'string',
    'a missing portals file returns an empty result with an error');
  check(!existsSync(path.join(dataDir, AGENT_SCAN_CURSOR_FILE)),
    'a missing portals file does not write a cursor');
}

check(agentScanQueryInstruction([]) === '' && agentScanQueryInstruction(undefined) === '',
  'empty and invalid query inputs return an empty instruction');

{
  const instruction = agentScanQueryInstruction(['q one', 'q two']);
  check(instruction.startsWith(' '), 'a populated instruction starts with one space');
  check(instruction.includes('1. q one 2. q two'), 'a populated instruction numbers queries inline');
}

{
  const dir = makeSandbox('discover-cursor');
  saveCursor(dir, 5);
  check(loadCursor(dir) === 5, 'two argument cursor helpers preserve the saved value');
  check(existsSync(path.join(dir, 'discover-rotation.json')),
    'two argument cursor helpers keep the original cursor filename');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
