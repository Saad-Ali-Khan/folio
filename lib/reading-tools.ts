import { requestIsAdmin } from './admin-auth';

const upstream = 'https://folio-reading-tools.saadalik11.workers.dev';
export const readingToolsHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

export async function serveReadingTools(request: Request, paths: string[] = [], fetcher: typeof fetch = fetch) {
  if (!requestIsAdmin(request)) return new Response('Unlock inventory at /admin to view internal analytics.', { status: 401, headers: readingToolsHeaders });
  if (paths.length > 1 || (paths.length === 1 && !['goodreads', 'instagram'].includes(paths[0]))) {
    return new Response('Not found', { status: 404, headers: readingToolsHeaders });
  }
  const token = process.env.READING_TOOLS_TOKEN;
  if (!token || token.length < 32) return new Response('Internal analytics unavailable.', { status: 503, headers: readingToolsHeaders });
  try {
    const response = await fetcher(upstream + '/reading-tools' + (paths.length ? '/' + paths[0] : ''), {
      method: request.method === 'HEAD' ? 'HEAD' : 'GET',
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(15000),
    });
    if (response.status !== 200 || !response.headers.get('content-type')?.includes('text/html')) throw Error('Unexpected response');
    let body: Uint8Array | null = null;
    if (request.method !== 'HEAD') {
      const reader = response.body?.getReader();
      if (!reader) throw Error('Missing body');
      const chunks: Uint8Array[] = []; let bytes = 0;
      try {
        while (true) { const { done, value } = await reader.read(); if (done) break; bytes += value.byteLength; if (bytes > 1024 * 1024) throw Error('Response too large'); chunks.push(value); }
      } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
      body = new Uint8Array(bytes); let offset = 0; for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    }
    // Keep all tool navigation within the existing /api/admin session-cookie scope.
    const html = body ? new TextDecoder().decode(body).replaceAll('href="/reading-tools', 'href="/api/admin/reading-tools') : null;
    return new Response(html, { headers: { ...readingToolsHeaders, 'Content-Type': 'text/html; charset=utf-8' } });
  } catch {
    return new Response('Internal analytics unavailable. Try again later.', { status: 503, headers: readingToolsHeaders });
  }
}
