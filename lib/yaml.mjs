// js-yaml 5 wrapper. Keeps the v4 contract this repo was written against:
// empty or whitespace-only text loads as undefined instead of throwing.
import { load as yamlLoad, dump as yamlDump } from 'js-yaml';

export function load(text, options) {
  if (text == null) return undefined;
  if (typeof text === 'string' && text.trim() === '') return undefined;
  return yamlLoad(text, options);
}

export function dump(value, options) {
  return yamlDump(value, options);
}

export default { load, dump };
