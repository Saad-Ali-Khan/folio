import assert from 'node:assert/strict';
import { issueSession, ADMIN_COOKIE } from '../lib/admin-auth';
import { serveReadingTools } from '../lib/reading-tools';
import { readFileSync } from 'node:fs';
import { GET as analyticsRoute } from '../app/api/admin/reading-tools/[[...path]]/route';
import { GET as legacyRoute } from '../app/reading-tools/[[...path]]/route';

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
    return new Response('<html>private dataset<a href="/reading-tools">Hub</a></html>', { headers: { 'Content-Type': 'text/html' } });
  }) as typeof fetch;
  for (const cookie of ['', `${ADMIN_COOKIE}=forged`, `${ADMIN_COOKIE}=${issueSession(Date.now() - 9 * 3600000)}`]) {
    const response = await serveReadingTools(new Request('https://folio.example/reading-tools/goodreads', { headers: { cookie } }), ['goodreads'], fake);
    assert.equal(response.status, 401); assert.equal(response.headers.get('cache-control'), 'private, no-store');
  }
  assert.equal(calls, 0);
  const request = new Request('https://folio.example/api/admin/reading-tools/goodreads?url=https://untrusted.example', { headers: { cookie: `${ADMIN_COOKIE}=${issueSession()}` } });
  const good = await serveReadingTools(request, ['goodreads'], fake);
  assert.equal(good.status, 200); assert.equal(await good.text(), '<html>private dataset<a href="/api/admin/reading-tools">Hub</a></html>');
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
  // Exercise the real route using the existing login cookie's configured browser path.
  const sessionSource = readFileSync(new URL('../app/api/admin/session/route.ts', import.meta.url), 'utf8');
  const cookiePath = sessionSource.match(/maxAge:SESSION_SECONDS,path:'([^']+)'/)?.[1];
  assert.equal(cookiePath, '/api/admin', 'Keep the existing narrow cookie scope');
  const hub = readFileSync(new URL('../deploy/reading-tools/index.html', import.meta.url), 'utf8');
  const result = await serveReadingTools(new Request('https://oldbookshop.pk/api/admin/reading-tools', { headers: { cookie: ADMIN_COOKIE+'='+issueSession() } }), [], async () => new Response(hub, { headers: {'Content-Type':'text/html'} }));
  const page = await result.text();
  assert.equal(result.status,200);
  assert(page.includes('href="/">OldBookShop</a>'));
  assert(page.includes('href="/api/admin/reading-tools/goodreads"'));
  assert.equal(page.match(/noopener noreferrer/g)?.length,16);
  assert(page.includes('shop-comparisons'));
  const savedFetch = globalThis.fetch;
  globalThis.fetch = fake;
  try {
    const target = '/api/admin/reading-tools/goodreads';
    assert(target.startsWith(cookiePath + '/'));
    const response = await analyticsRoute(new Request('https://folio.example' + target, { headers: { cookie: `${ADMIN_COOKIE}=${issueSession()}` } }), { params: Promise.resolve({ path: ['goodreads'] }) });
    assert.equal(response.status, 200);
    assert((await response.text()).includes('href="/api/admin/reading-tools"'));
    const alias = await legacyRoute(new Request('https://folio.example/reading-tools/goodreads'), { params: Promise.resolve({ path: ['goodreads'] }) });
    assert.equal(alias.status, 307); assert.equal(alias.headers.get('location'), target);
    const denied = await analyticsRoute(new Request('https://folio.example' + target), { params: Promise.resolve({ path: ['goodreads'] }) });
    assert.equal(denied.status, 401);
  } finally { globalThis.fetch = savedFetch; }
  console.log('PASS admin-only gateway: valid/forged/expired sessions, no upstream access before auth, fixed destination, private responses and fail-closed errors.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
