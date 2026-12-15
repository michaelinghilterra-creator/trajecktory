// One path segment taken from a job link, safe to place in an API path. Encoded characters are
// normal in real board names and Workday titles ("Acme%20Co"), so they are allowed; what is
// refused is anything that decodes to a path step or a separator ("%2e%2e", "%2f").
export const ATS_SEGMENT_PATTERN = /^[A-Za-z0-9._~%!$&'()*+,;=-]+$/;

export function isSafeAtsSegment(value) {
  if (typeof value !== 'string' || !ATS_SEGMENT_PATTERN.test(value)) return false;
  let decoded;
  try { decoded = decodeURIComponent(value); } catch { return false; }
  return decoded !== '.' && decoded !== '..' && !/[/\\\u0000-\u001f]/.test(decoded);
}

export function areSafeAtsSegments(values) {
  return values.every(isSafeAtsSegment);
}
