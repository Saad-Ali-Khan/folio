import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bookUrl,describe,imageFor,product,safeJson} from '../lib/shop-seo';
import robots from '../app/robots';

const book={id:7,slug:'east-of-eden',isbn:'9780140186390',title:'East of Eden',author:'John Steinbeck',priceCents:120055,stock:1,coverUrl:'https://covers.openlibrary.org/b/id/1-L.jpg',description:'A family story.'};
const listing=product(book,true);
assert.equal(listing.offers.price,'1200.55');assert.equal(listing.offers.priceCurrency,'PKR');
assert.equal(listing.offers.availability,'https://schema.org/InStock');
assert.equal(product({...book,stock:0},false).offers.availability,'https://schema.org/OutOfStock');
assert.equal(listing.gtin13,book.isbn);assert(!('gtin13' in product({...book,isbn:'manual-7'},false)));
assert.equal(bookUrl('title /?'),'https://oldbookshop.pk/books/title%20%2F%3F');
assert.equal(imageFor({...book,coverUrl:'javascript:alert(1)'},false),undefined);
assert.equal(imageFor({...book,coverUrl:'https://private:password@example.com/image.jpg'},false),undefined);
const malicious={...book,title:'</script><script>alert(1)</script>'};
const json=safeJson(product(malicious,false));assert(!json.includes('<'));assert.equal(JSON.parse(json).name,malicious.title);
assert(describe({...book,description:'x'.repeat(500)}).length<=160);
assert.equal(robots().sitemap,'https://oldbookshop.pk/sitemap.xml');
const sitemap=readFileSync('app/sitemap.ts','utf8');assert(sitemap.includes("eq(books.status,'published')"));assert(sitemap.includes('gt(books.priceCents,0)'));
const policies=readFileSync('app/policies/page.tsx','utf8');
for(const term of ['3–7 business days','7 calendar days','5 business days','Your legal rights','/policies']){
 if(term==='Your legal rights')assert(policies.includes('rights under applicable law'));else assert(policies.includes(term));
}
console.log('PASS public book SEO: canonical escaping, fractional PKR, stock, ISBN validation, safe JSON-LD, image restrictions and retained policy terms. No database or network.');
