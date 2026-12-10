import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import implementation from '../deploy/reading-tools/worker.mjs';

const testToken = 'internal-test-only-token-'.repeat(3);
const worker = { fetch(request, env) {
  const headers = new Headers(request.headers); headers.set('authorization', 'Bearer ' + testToken);
  return implementation.fetch(new Request(request, { headers }), { ...env, READING_TOOLS_TOKEN: testToken });
} };

test('anonymous and forged requests fail before accessing private data; missing configuration fails closed', async () => {
  let reads = 0;
  const bucket = { get: async () => { reads++; throw Error('Must not read'); }, head: async () => { reads++; throw Error('Must not read'); } };
  for (const method of ['GET', 'HEAD']) for (const path of ['', '/reading-tools', '/reading-tools/goodreads', '/reading-tools/instagram']) {
    for (const authorization of ['', 'Bearer wrong', testToken]) {
      const response = await implementation.fetch(new Request('https://tools.example' + path, { method, headers: { authorization } }), { READING_TOOLS: bucket, READING_TOOLS_TOKEN: testToken });
      assert.equal(response.status, 401); assert.equal(response.headers.get('cache-control'), 'private, no-store');
    }
    assert.equal((await implementation.fetch(new Request('https://tools.example' + path, { method }), { READING_TOOLS: bucket })).status, 503);
  }
  assert.equal(reads, 0);
});

const root = new URL('../deploy/reading-tools/', import.meta.url);
const html = name => readFileSync(new URL(name, root), 'utf8');

test('only the three public snapshots can be read; unsupported writes and paths never touch R2', async () => {
  const calls = [];
  const env = { READING_TOOLS: {
    get: async key => { calls.push(['get', key]); return { body: html(key), httpEtag: '"test"' }; },
    head: async key => { calls.push(['head', key]); return { httpEtag: '"test"' }; },
  } };
  for (const [path, key] of [['', 'index.html'], ['/instagram', 'instagram.html'], ['/goodreads', 'goodreads.html']]) {
    const url = 'https://tools.example/reading-tools' + path;
    const response = await worker.fetch(new Request(url), env);
    assert.equal(response.status, 200); assert.equal(await response.text(), html(key));
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert(response.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
    const head = await worker.fetch(new Request(url, { method: 'HEAD' }), env);
    assert.equal(head.status, 200); assert.equal(await head.text(), '');
  }
  assert.equal(calls.length, 6);
  for (const path of ['/reading-tools/.env', '/reading-tools/goodreads/extra', '/admin', '/api/books']) {
    assert.equal((await worker.fetch(new Request('https://tools.example' + path), env)).status, 404);
  }
  for (const method of ['POST', 'PUT', 'DELETE']) {
    const response = await worker.fetch(new Request('https://tools.example/reading-tools', { method }), env);
    assert.equal(response.status, 405); assert.equal(response.headers.get('allow'), 'GET, HEAD');
  }
  assert.equal(calls.length, 6);
  const missing = await worker.fetch(new Request('https://tools.example/reading-tools'), { READING_TOOLS: { get: async () => null } });
  assert.equal(missing.status, 503);
});

test('Goodreads categories have 100 unique existing books ranked by historical rating count', () => {
  const page = html('goodreads.html');
  const match = page.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/);
  assert(match); const { books, categories } = JSON.parse(match[1]);
  assert(Object.keys(categories).length > 1);
  for (const [name, ids] of Object.entries(categories)) {
    assert.equal(ids.length, 100, name); assert.equal(new Set(ids).size, 100, name);
    let previous = Infinity;
    for (const id of ids) {
      assert(/^\d+$/.test(id)); const [title, author, votes, rating] = books[id];
      assert(title && author && Number.isSafeInteger(votes) && votes >= 0);
      assert(rating >= 0 && rating <= 5); assert(votes <= previous, name); previous = votes;
    }
  }
  assert(page.includes('creativecommons.org/licenses/by-sa/4.0/'));
  assert(page.includes('github.com/zygmuntz/goodbooks-10k'));
});

test('snapshot navigation stays connected to Folio and preserves external seller links', () => {
  assert(html('index.html').includes('https://folio.saadalik11.workers.dev/'));
  for (const name of ['instagram.html', 'goodreads.html']) assert(html(name).includes('href="/reading-tools"'));
  const instagram = html('instagram.html');
  const rows = [...instagram.matchAll(/<tr role="row" data-title=/g)];
  assert.equal(rows.length, 372);
  assert(instagram.includes('rel="noopener noreferrer"'));
});
