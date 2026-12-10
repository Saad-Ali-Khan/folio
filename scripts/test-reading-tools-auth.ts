import assert from 'node:assert/strict';
import { issueSession, ADMIN_COOKIE } from '../lib/admin-auth';
import { serveReadingTools } from '../lib/reading-tools';

async function main() {
  process.env.ADMIN_PIN = 'internal-tests-only-admin-code';
  process.env.ADMIN_SESSION_SECRET = 'internal-tests-only-session-secret-'.repeat(2);
  process.env.READING_TOOLS_TOKEN = 'internal-tests-only-reading-token-'.repeat(2);
  let calls = 0;
  const fake = (async (url, options) => {
    calls++;
    assert.equal(url, 'https://folio-reading-tools.saadalik11.workers.dev/reading-tools/goodreads');
    const headers = new Headers(options?.headers);
    assert.equal(headers.get('authorization'), 'Bearer ' + process.env.READING_TOOLS_TOKEN);
    assert.equal(headers.get('cookie'), null); assert.equal(options?.redirect, 'manual'); assert.equal(options?.cache, 'no-store');
    return new Response('<html>private dataset</html>', { headers: { 'Content-Type': 'text/html' } });
  }) as typeof fetch;
  for (const cookie of ['', `${ADMIN_COOKIE}=forged`, `${ADMIN_COOKIE}=${issueSession(Date.now() - 9 * 3600000)}`]) {
    const response = await serveReadingTools(new Request('https://folio.example/reading-tools/goodreads', { headers: { cookie } }), ['goodreads'], fake);
    assert.equal(response.status, 401); assert.equal(response.headers.get('cache-control'), 'private, no-store');
  }
  assert.equal(calls, 0);
  const request = new Request('https://folio.example/reading-tools/goodreads?url=https://untrusted.example', { headers: { cookie: `${ADMIN_COOKIE}=${issueSession()}` } });
  const good = await serveReadingTools(request, ['goodreads'], fake);
  assert.equal(good.status, 200); assert.equal(await good.text(), '<html>private dataset</html>');
  assert.equal(good.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  assert.equal((await serveReadingTools(request, ['goodreads', 'extra'], fake)).status, 404);
  delete process.env.READING_TOOLS_TOKEN;
  assert.equal((await serveReadingTools(request, ['goodreads'], fake)).status, 503);
  assert.equal(calls, 1);
  process.env.READING_TOOLS_TOKEN = 'internal-tests-only-reading-token-'.repeat(2);
  for (const response of [new Response(null, { status: 302, headers: { location: 'https://untrusted.example' } }), new Response('unauthorized', { status: 401 }), new Response('x'.repeat(1024 * 1024 + 1), { headers: { 'Content-Type': 'text/html' } })]) {
    const result = await serveReadingTools(request, ['goodreads'], (async () => response) as typeof fetch);
    assert.equal(result.status, 503); assert(!(await result.text()).includes('internal-tests-only-reading-token'));
  }
  console.log('PASS admin-only gateway: valid/forged/expired sessions, no upstream access before auth, fixed destination, private responses and fail-closed errors.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
