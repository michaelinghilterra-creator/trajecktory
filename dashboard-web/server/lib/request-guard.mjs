export function normalizeGuardPath(value) {
  let normalized = String(value || '/').toLowerCase();
  while (normalized.length > 1 && normalized.endsWith('/')) normalized = normalized.slice(0, -1);
  return normalized;
}

export function isOwnLoopbackOrigin(origin, host) {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname.toLowerCase())
      && parsed.host.toLowerCase() === String(host || '').toLowerCase();
  } catch { return false; }
}
