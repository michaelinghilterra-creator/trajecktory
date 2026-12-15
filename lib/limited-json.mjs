export const JSON_FETCH_TIMEOUT_MS = 15_000;
export const JSON_BODY_LIMIT_BYTES = 10 * 1024 * 1024;

export async function readLimitedJson(response, maxBytes = JSON_BODY_LIMIT_BYTES) {
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error(`response body exceeds ${maxBytes} bytes`);
  if (response.body?.getReader) {
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      total += chunk.length;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error(`response body exceeds ${maxBytes} bytes`);
      }
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks, total).toString('utf8'));
  }
  // Injected test doubles may not expose a stream. Real Node fetch responses do.
  if (typeof response.text === 'function') {
    const text = await response.text();
    if (Buffer.byteLength(text) > maxBytes) throw new Error(`response body exceeds ${maxBytes} bytes`);
    return JSON.parse(text);
  }
  return response.json();
}

export async function getLimitedJson(url, fetchImpl = globalThis.fetch, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), JSON_FETCH_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      ...options,
      headers: { accept: 'application/json', ...(options.headers || {}) },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await readLimitedJson(response);
  } finally {
    clearTimeout(timeout);
  }
}
