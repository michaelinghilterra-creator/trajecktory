import yaml, { load, dump } from '../lib/yaml.mjs';

let passed = 0;
let failed = 0;
function check(condition, message) {
  if (condition) { console.log(`  PASS ${message}`); passed++; }
  else { console.log(`  FAIL ${message}`); failed++; }
}

check(load('') === undefined, 'empty text loads as undefined');
check(load('   \n\t\n') === undefined, 'whitespace-only text loads as undefined');
check(load(undefined) === undefined && load(null) === undefined, 'undefined and null load as undefined');
check(JSON.stringify(load('a: 1\nb: [x, y]\n')) === JSON.stringify({ a: 1, b: ['x', 'y'] }), 'valid YAML loads as an object');
check(load('since: 2030-01-15\n').since === '2030-01-15', 'dates remain strings');
const value = { k: 'v', n: [1, 2] };
check(JSON.stringify(load(dump(value))) === JSON.stringify(value), 'dumped values round-trip');
check(yaml.load === load && yaml.dump === dump, 'default export uses named functions');
let invalidThrows = false;
try {
  load('a: [1, 2');
} catch {
  invalidThrows = true;
}
check(invalidThrows, 'invalid YAML throws');

console.log(`yaml-wrapper: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
