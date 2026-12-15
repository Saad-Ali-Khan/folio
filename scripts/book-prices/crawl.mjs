import {plain,norm,baseTitle,matching,parseLinkshop,robotsAllows} from './matching.mjs';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Read-only public catalog comparison. No model calls, login, cart or checkout.
const project = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name)+1] : fallback;
const limit = Number(option('--limit', '250'));
if(!Number.isInteger(limit)||limit<1||limit>999) throw Error('Use --limit 1..999');
const root = join(project, '.folio-local/book-prices'); mkdirSync(root,{recursive:true});
const query = option('--query', '');
const queryAuthor = option('--author', '');
if(query&&!queryAuthor)throw Error('--query requires --author to prevent ambiguous matches');
const cache = join(root, 'cache'); mkdirSync(cache, { recursive: true });
const snapshot = join(project, 'deploy/reading-tools/goodreads.html');
const data = JSON.parse(readFileSync(snapshot,'utf8').match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const ranked = Object.entries(data.books).map(([id,[title,author,count,rating]])=>({id,title,author,count,rating})).sort((a,b)=>b.count-a.count).slice(0,limit);
const priorPath=join(root,'crawl-results.json');
const prior=existsSync(priorPath)?JSON.parse(readFileSync(priorPath,'utf8')):null;
const sameBook=(a,b)=>norm(a.title)===norm(b.title)&&norm(a.author)===norm(b.author);
const requested={title:query,author:queryAuthor};
const known=query?(prior?.shortlist??ranked).find(b=>sameBook(b,requested)):null;
const shortlist=query?[known??{id:'custom-'+createHash('sha256').update(query+'|'+queryAuthor).digest('hex').slice(0,12),...requested,count:null,rating:null}]:[...ranked,...(prior?.shortlist??[]).filter(b=>b.id.startsWith('custom-')&&!ranked.some(r=>sameBook(r,b)))];
const nextStart=new Map();
const robots=new Map();
async function mapPool(items,task){let cursor=0;await Promise.all(Array.from({length:3},async()=>{while(cursor<items.length){const index=cursor++;await task(items[index],index);}}));}
const log = []; let requests=0, hits=0;
const delay = ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function get(url,json=false){
 const destination=new URL(url);
 if(destination.protocol!=='https:'||!['www.linkshop.pk','www.booksparadise.pk'].includes(destination.hostname)||destination.username||destination.password)throw Error('Unsupported crawler destination');
 if(destination.pathname!=='/robots.txt'){
  if(!robots.has(destination.origin))robots.set(destination.origin,get(destination.origin+'/robots.txt'));
  if(!robotsAllows(await robots.get(destination.origin),destination.pathname+destination.search))throw Error('Crawl path disallowed by robots.txt');
 }
 const key=createHash('sha256').update(url).digest('hex')+(json?'.json':'.html'); const path=join(cache,key);
 if(existsSync(path)&&Date.now()-statSync(path).mtimeMs<24*60*60*1000){hits++;return readFileSync(path,'utf8');}
 const host=new URL(url).host;const at=Math.max(Date.now(),nextStart.get(host)||0);nextStart.set(host,at+700);await delay(Math.max(0,at-Date.now()));requests++;
 const response=await fetch(url,{redirect:'error',headers:{'User-Agent':'OldBookShopCatalogResearch/1.0 (read-only price comparison)'},signal:AbortSignal.timeout(35000)});
 log.push({url,status:response.status,checked_at:new Date().toISOString()});
 if(response.status===429||response.status>=500){await delay(4000);throw Error('Temporary HTTP '+response.status+'; rerun to resume cached progress: '+url);}
 if(!response.ok)throw Error('HTTP '+response.status+' '+url);
 let text=await response.text();
 if(!json)text=text.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 writeFileSync(path,text);return text;
}
const candidates=[];const coverage=[];const paradise=[];
// Shopify feed pages are much cheaper than opening every product in a browser.
let catalogComplete=false;
for(let page=1;page<=20;page++){
 try{
  const products=JSON.parse(await get(`https://www.booksparadise.pk/products.json?limit=250&page=${page}`,true)).products;
  for(const p of products)for(const v of p.variants??[]){
   paradise.push({site:'BooksParadise',title:p.title+(v.title&&v.title!=='Default Title'?' — '+v.title:''),author:p.vendor??'',description:plain(p.body_html),price:Number(v.price)||null,url:`https://www.booksparadise.pk/products/${p.handle}?variant=${v.id}`,availability:v.available?'available':'sold out',variant_id:v.id});
  }
  console.log(`BooksParadise page ${page}: ${products.length} products`);
  if(products.length<250){catalogComplete=true;break;}
 }catch(e){coverage.push({site:'BooksParadise',error:e.message});break;}
}
await mapPool(shortlist,async(book,index)=>{
 if(!catalogComplete && !paradise.some(p=>{const m=matching(book,p);return m.titleMatch&&m.authorMatch&&m.kind==='individual edition; language unverified';})){
  try {
   const query=baseTitle(book.title);
   const url='https://www.booksparadise.pk/search/suggest.json?q='+encodeURIComponent(query)+'&resources[type]=product&resources[limit]=10';
   const found=JSON.parse(await get(url,true)).resources.results.products;
   for(const p of found){
    if(paradise.some(existing=>existing.url.includes('/products/'+p.handle+'?')))continue;
    const probe={site:'BooksParadise',title:p.title,author:p.vendor??'',description:plain(p.body),price:Number(p.price_min??p.price)||null,url:'https://www.booksparadise.pk/products/'+p.handle,availability:p.available?'available':'sold out'};
    if(!matching(book,probe).titleMatch)continue;
    const detail=JSON.parse(await get('https://www.booksparadise.pk/products/'+p.handle+'.js',true));
    for(const v of detail.variants??[])paradise.push({...probe,title:p.title+(v.title&&v.title!=='Default Title'?' — '+v.title:''),price:Number(v.price)/100,url:probe.url+'?variant='+v.id,availability:v.available?'available':'sold out',variant_id:v.id});
   }
   coverage.push({site:'BooksParadise',book:book.id,search_url:url,returned:found.length,predictive_search:true});
  }catch(e){coverage.push({site:'BooksParadise',book:book.id,error:e.message});}
 }
 for(const product of paradise){const m=matching(book,product);if(m.titleMatch)candidates.push({...book,...product,goodreads_title:book.title,goodreads_author:book.author,...m});}
 const query=baseTitle(book.title);
 const search='https://www.linkshop.pk/index.php?route=product/search&search='+encodeURIComponent(query);
 try{
  const html=await get(search);const products=parseLinkshop(html);
  const matches=products.filter(p=>matching(book,p).titleMatch);
  for(const product of matches)candidates.push({...book,...product,goodreads_title:book.title,goodreads_author:book.author,...matching(book,product)});
  coverage.push({site:'Linkshop',book:book.id,search_url:search,returned:products.length,matched:matches.length,pagination:html.includes('class="pagination"')});
  console.log(`Linkshop ${index+1}/${shortlist.length}: ${query} — ${matches.length} title matches`);
 }catch(e){coverage.push({site:'Linkshop',book:book.id,search_url:search,error:e.message});}
});
// Verify product-level price/stock for Linkshop matches; cards alone cannot establish stock.
const linkDetails=new Map();
await mapPool([...new Map(candidates.filter(c=>c.site==='Linkshop'&&c.authorMatch).map(c=>[c.url,c])).values()],async(item)=>{
 if(!linkDetails.has(item.url)){
  try{
   const html=await get(item.url);const text=plain(html);
   const current=html.match(/class="product-price-new"[^>]*>([\s\S]*?)<\/[^>]+>/)?.[1]??html.match(/class="product-price"[^>]*>([\s\S]*?)<\/[^>]+>/)?.[1];
   const amount=Number(plain(current).match(/Rs\.?\s*([\d,]+(?:\.\d+)?)/i)?.[1]?.replaceAll(',',''));
   const stock=text.match(/(?:Availability|Stock)\s*:\s*(In Stock|Out Of Stock|Pre[- ]?Order|[\d]+)\b/i)?.[1];
   const author=plain(html.match(/class="product-manufacturer"[^>]*>([\s\S]*?)<\/div>/)?.[1]);
   linkDetails.set(item.url,{detail_price:Number.isFinite(amount)&&amount>0?amount:null,availability:stock??item.availability,detail_author:author,detail_checked:true});
  }catch(e){linkDetails.set(item.url,{detail_checked:false,detail_error:e.message});}
 }
 Object.assign(item,linkDetails.get(item.url));if(item.detail_price)item.price=item.detail_price;
});
for(const item of candidates.filter(c=>c.site==='Linkshop')){Object.assign(item,linkDetails.get(item.url));if(item.detail_price)item.price=item.detail_price;}
const checked=new Date().toISOString();
let summary=shortlist.map((book,i)=>{
 const row={rank:i+1,title:book.title,author:book.author,goodreads_ratings_historical:book.count,goodreads_average_historical:book.rating,goodreads_url:'https://www.goodreads.com/book/show/'+book.id,checked_at:checked};
 for(const site of ['Linkshop','BooksParadise']){
  const overlaps=candidates.filter(c=>c.id===book.id&&c.site===site);
  const all=overlaps.filter(c=>c.authorMatch);
  // Translation/set prices are retained in the detailed file, never treated as equivalent editions.
  const individual=all.filter(c=>c.kind==='individual edition; language unverified'&&c.price>0);
  const available=individual.filter(c=>!/sold out|out of stock/i.test(c.availability));
  const pick=(available.length?available:individual).sort((a,b)=>a.price-b.price)[0];
  const prefix=site==='Linkshop'?'linkshop':'booksparadise';
  const failure=coverage.find(c=>c.site===site&&c.error&&(!c.book||c.book===book.id));
  row[prefix+'_price_pkr']=pick?.price??'';row[prefix+'_availability']=pick?.availability??(failure?'crawl failed':all.length?'only translations / sets matched':overlaps.length?'title overlap; author not matched (excluded)':'not found in checked results');
  row[prefix+'_title']=pick?.title??'';row[prefix+'_match']=pick?.match??'';row[prefix+'_url']=pick?.url??'';row[prefix+'_other_matches']=all.length;
 }
 return row;
});
if(prior&&query){
 const key=b=>norm(b.title)+'|'+norm(b.author);
 const replace=new Set(shortlist.map(key));
 summary=[...prior.summary.filter(r=>!replace.has(key(r))),...summary];
 const keep=prior.candidates.filter(c=>!shortlist.some(b=>c.id===b.id));candidates.unshift(...keep);
}
summary.sort((a,b)=>(b.goodreads_ratings_historical??-1)-(a.goodreads_ratings_historical??-1)||a.title.localeCompare(b.title));
summary.forEach((r,i)=>r.rank=i+1);
function csv(rows){const keys=[...new Set(rows.flatMap(Object.keys))];const q=v=>'"'+String(v??'').replaceAll('"','""')+'"';return '\ufeff'+[keys.map(q).join(','),...rows.map(r=>keys.map(k=>q(r[k])).join(','))].join('\r\n');}
writeFileSync(join(root,'price-comparison.csv'),csv(summary));
writeFileSync(join(root,'all-matches.csv'),csv(candidates.map(c=>({goodreads_title:c.goodreads_title,goodreads_author:c.goodreads_author,site:c.site,listing:c.title,listed_author:c.author,price_pkr:c.price,availability:c.availability,match:c.match,kind:c.kind,url:c.url,checked_at:checked}))));
writeFileSync(join(root,'crawl-results.json'),JSON.stringify({checked_at:checked,ranking_source:'Historical Goodbooks-10k data embedded in existing reading tool; NOT current Goodreads rankings',ranking_source_url:'https://github.com/zygmuntz/goodbooks-10k',scope:query?'Historical shortlist plus manually searched titles':`${limit} highest historical rating counts among the reading tool subset of ${Object.keys(data.books).length} books`,catalogComplete,paradiseVariants:paradise.length,requests,cacheHits:hits,shortlist:prior&&query?[...prior.shortlist.filter(b=>!shortlist.some(n=>sameBook(n,b))),...shortlist]:shortlist,summary,candidates,coverage,requests_log:log},null,2));
console.log(JSON.stringify({completed:true,books:summary.length,candidates:candidates.length,requests,cacheHits:hits,catalogComplete,output:root,matchedBooks:summary.filter(r=>r.linkshop_price_pkr||r.booksparadise_price_pkr).length}));
