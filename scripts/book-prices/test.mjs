import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matching,classify,baseTitle,parseLinkshop,robotsAllows} from './matching.mjs';
test('reject unrelated title overlaps using author evidence',()=>{
 const twilight=matching({title:'Twilight (Twilight, #1)',author:'Stephenie Meyer'},{title:'Twilight Of the Idols',author:'Friedrich Nietzsche',description:''});assert(twilight.titleMatch);assert(!twilight.authorMatch);
 const year=matching({title:'1984',author:'George Orwell'},{title:'Politics 1974 to 1984',author:'Dr. Israr Ahmed',description:''});assert(year.titleMatch);assert(!year.authorMatch);
});
test('support canonical title aliases and subtitles while separating translations and sets',()=>{
 const alias=matching({title:"Harry Potter and the Sorcerer's Stone (Harry Potter, #1)",author:'J.K. Rowling, Mary GrandPré'},{title:"Harry Potter and the Philosopher's Stone - Part 1",author:'J K Rowling',description:''});assert(alias.titleMatch&&alias.authorMatch);
 assert.equal(baseTitle('Outliers: The Story of Success'),'Outliers');assert.equal(classify('Animal Farm Urdu Translation'),'Urdu translation');assert.equal(classify('Harry Potter Box Set'),'set / collection');
});
test('extract current sale price and writer from OpenCart cards without including image or old price',()=>{
 const cards=parseLinkshop('<div class="main-products-wrapper"><div class="product-layout" data-product-id="1"><div class="stats">Writer: <a>George Orwell</a></div><div class="name"><a href="https://www.linkshop.pk/animal-farm?search=Animal">Animal Farm</a></div><div class="price"><div><span class="price-new">Rs.350</span><span class="price-old">Rs.500</span></div></div>');
 assert.equal(cards.length,1);assert.equal(cards[0].price,350);assert.equal(cards[0].author,'George Orwell');assert.equal(cards[0].url,'https://www.linkshop.pk/animal-farm');
});
test('honor relevant robots rules without following instructions embedded in comments',()=>{
 const rules='User-agent: *\nAllow: /\nDisallow: /collections/*sort_by*\nDisallow: /cart/\nUser-agent: other-bot\nDisallow: /\n';
 assert(robotsAllows(rules,'/products.json?limit=250'));assert(!robotsAllows(rules,'/collections/all?sort_by=created-descending'));assert(!robotsAllows(rules,'/cart/1'));
 assert(!robotsAllows('Disallow: /*?filter_name=','/index.php?filter_name=book'));
});
