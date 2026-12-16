import assert from 'node:assert/strict';
const origin = 'https://folio.saadalik11.workers.dev';
async function page(path) {
  const response = await fetch(origin + path, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, path);
  const html = await response.text();
  assert(!/data-dgst=|The shelf is taking a moment|Application error/.test(html), 'Rendered page error: ' + path);
  return html;
}
const home = await page('/');
for (const text of ['Buy and sell original books, old and new.', 'Curated lists', 'instagram.com/oldbookshop.pk/', 'wa.me/923255539117']) assert(home.includes(text), text);
for (const removed of ['Your next good obsession.', 'Good books. Full stop.', 'storefront-announcement', 'PreviewTheme', 'Vendor development preview']) assert(!home.includes(removed), 'Unwanted content: ' + removed);
const sheets = [...home.matchAll(/href="([^" ]+\.css(?:\?[^" ]*)?)"/g)].map(match => match[1]);
let css = '';
for (const href of sheets) {
  const url = new URL(href, origin); assert.equal(url.origin, origin);
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) }); assert.equal(response.status, 200);
  css += await response.text();
}
assert(css.toLowerCase().includes('#d6b940'), 'Approved gold palette missing');
assert(css.includes('shop-whatsapp-float'), 'Floating WhatsApp button style missing');
const curated = await page('/?shelf=curated');
for (const name of ['Modern classics', 'A short escape', 'Into the dark']) assert(curated.includes(name));
const collection = await page('/?shelf=curated&collection=modern-classics');
assert(collection.includes('All curated lists'));
for (const path of ['/api/admin/books', '/api/admin/reading-tools/goodreads', '/api/admin/analytics']) {
  const response = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 401, 'Private endpoint: ' + path);
}
for (const path of ['/vendor', '/theme-comparison', '/api/vendor/session']) {
  const response = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 404, 'Preview-only route unexpectedly deployed: ' + path);
}
console.log('PASS approved black-and-gold storefront, uncluttered layout, social links, curated lists, private analytics and excluded preview routes. Read-only checks; no order, message or stock write.');

const policies = await page('/policies');
for(const id of ['delivery','returns','privacy','terms']){
 assert(home.includes('/policies#'+id));
 assert(policies.includes('id="'+id+'"'));
}
assert(policies.includes('5 business days') && policies.includes('3–7 business days'));
console.log('PASS published policies and footer links');

const publicSite='https://oldbookshop.pk';
const sitemap=await page('/sitemap.xml');
assert(sitemap.includes('<urlset')&&sitemap.includes(publicSite+'/policies'));
assert(!/\/(cart|admin|api|reading-tools)\b/.test(sitemap));
assert((await page('/robots.txt')).includes(publicSite+'/sitemap.xml'));
const bookMatch=sitemap.match(/<loc>https:\/\/oldbookshop\.pk(\/books\/[^<]+)<\/loc>/);
assert(bookMatch,'No published book in sitemap');
const listing=await page(bookMatch[1]);
assert(listing.includes('rel="canonical"') && listing.includes('application/ld+json') && listing.includes('"priceCurrency":"PKR"'));
console.log('PASS public sitemap, robots, canonical and book markup');
