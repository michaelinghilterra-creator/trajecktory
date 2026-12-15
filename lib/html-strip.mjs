export const MAX_JOB_HTML_CHARS = 300_000;

export function capJobHtml(value) {
  return String(value ?? '').slice(0, MAX_JOB_HTML_CHARS);
}

// Linear tag removal. indexOf advances past each delimiter once, so a long run
// of '<' characters cannot cause the backtracking cost of /<[^>]*>/.
export function stripHtmlTags(value, replacement = '') {
  const input = capJobHtml(value);
  let output = '';
  let cursor = 0;
  while (cursor < input.length) {
    const open = input.indexOf('<', cursor);
    if (open === -1) {
      output += input.slice(cursor);
      break;
    }
    output += input.slice(cursor, open);
    const close = input.indexOf('>', open + 1);
    if (close === -1) {
      output += input.slice(open);
      break;
    }
    output += replacement;
    cursor = close + 1;
  }
  return output;
}
