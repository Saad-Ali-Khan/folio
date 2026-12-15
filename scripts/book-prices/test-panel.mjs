import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
// Exercise the actual client script with the generated snapshot, without login or a browser crawler.
const html=readFileSync(new URL('../../deploy/reading-tools/goodreads.html',import.meta.url),'utf8');
const payload=html.match(/id="price-data">([\s\S]*?)<\/script>/)?.[1];assert(payload);
const template=readFileSync(new URL('./comparison-panel.html',import.meta.url),'utf8');
const code=template.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
class Element {
 constructor(tag='div'){this.tag=tag;this.children=[];this.events={};this.value='';this.textContent='';this.hidden=false;this.checked=false;}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=children}
 setAttribute(k,v){this[k]=v}
 addEventListener(name,fn){this.events[name]=fn}
 after(){}remove(){}click(){this.events.click?.()}
}
const nodes=new Map();const byId=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
byId('price-data').textContent=payload;
for(const [id,value] of Object.entries({'price-shop':'all','price-kind':'individual','price-stock':'all','price-sort':'rank'}))byId(id).value=value;
const ranked=new Element(),header=new Element(),tabs=new Element();
const document={getElementById:byId,createElement:tag=>new Element(tag),body:new Element(),querySelector:s=>s.startsWith('main')?ranked:s==='header'?header:tabs};
runInNewContext(code,{document,URL,Blob,location:{hash:'#prices',pathname:'/api/admin/reading-tools/goodreads'},history:{replaceState(){}},setTimeout,console});
assert.equal(byId('price-list').children.length,250);assert(ranked.hidden);assert(!byId('prices-panel').hidden);
byId('price-query').value='Animal Farm';byId('price-query').events.input();assert.equal(byId('price-list').children.length,1);
const rowsText=e=>[e.textContent,...e.children.filter(c=>c instanceof Element).map(rowsText)].join(' ');
assert(rowsText(byId('price-list')).includes('Rs 350'));assert(rowsText(byId('price-list')).includes('Rs 300'));
byId('price-kind').value='Urdu translation';byId('price-kind').events.change();assert(rowsText(byId('price-list')).includes('Urdu'));
byId('price-query').value='Twilight';byId('price-query').events.input();assert(!rowsText(byId('price-list')).includes('Nietzsche'));
byId('price-query').value='no-such-book-xyz';byId('price-query').events.input();assert.equal(byId('price-list').children.length,0);assert(!byId('price-empty').hidden);
byId('rankings-tab').click();assert(!ranked.hidden);assert(byId('prices-panel').hidden);
console.log('PASS actual comparison client: 250 rows, tab switching, search, both shop prices, translations, false-positive exclusion and empty state.');
