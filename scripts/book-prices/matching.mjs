const plain = s=>String(s??'').replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
const norm = s=>plain(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const baseTitle = s=>s.replace(/\s*\([^)]*\)/g,'').split(/:\s|\s+-\s+/)[0].replace(/^Moby-Dick or, The Whale$/i,'Moby Dick').trim();
function classify(title){return /\b(set|collection|box|trilogy|bundle|series of)\b/i.test(title)?'set / collection':/urdu|ترجم|اردو/i.test(title)?'Urdu translation':'individual edition; language unverified';}
function matching(book,product){
 let wanted=norm(baseTitle(book.title));let offered=norm(product.title);
 if(wanted.includes('sorcerer s stone')){wanted=wanted.replace('sorcerer s stone','philosopher s stone');offered=offered.replace('sorcerer s stone','philosopher s stone');}
 const titleMatch=(' '+offered+' ').includes(' '+wanted+' ');
 const surname=norm(book.author.split(',')[0]).split(' ').at(-1);
 const authorMatch=(' '+norm(product.author+' '+product.description)+' ').includes(' '+surname+' ');
 return {titleMatch,authorMatch,match:authorMatch?'title + author':'title overlap; author not matched — excluded from comparison',kind:classify(product.title)};
}
function parseLinkshop(html){
 const main=html.slice(html.indexOf('main-products-wrapper'));
 return main.split(/<div\s+class="product-layout\b/).slice(1).map(card=>{
  const name=card.match(/class="name"[^>]*>\s*<a\b([^>]*)>([\s\S]*?)<\/a>/);
  if(!name)return null;
  const url=plain(name[1].match(/href="([^"]+)"/)?.[1]);
  const current=card.match(/class="price-new"[^>]*>([\s\S]*?)<\/span>/)?.[1]??card.match(/class="price"[^>]*>\s*<div[^>]*>([\s\S]*?)<\/div>/)?.[1];
  const amount=Number(plain(current).match(/Rs\.?\s*([\d,]+(?:\.\d+)?)/i)?.[1]?.replaceAll(',',''));
  const author=plain(card.match(/class="stats"[^>]*>([\s\S]*?)<div\s+class="name"/)?.[1]).replace(/^Writer:\s*/,'');
  const canonical=new URL(url);canonical.search='';
  return {site:'Linkshop',title:plain(name[2]),author,description:'',price:Number.isFinite(amount)&&amount>0?amount:null,url:canonical.href,availability:'not confirmed on product page',kind:classify(plain(name[2]))};
 }).filter(Boolean);
}

function robotsAllows(text,path){
 const rules=[];let agents=[],started=false;
 for(const raw of text.split(/\r?\n/)){
  const line=raw.split('#')[0].trim();const match=line.match(/^(User-agent|Allow|Disallow):\s*(.*)$/i);if(!match)continue;
  const key=match[1].toLowerCase(),value=match[2].trim();
  if(key==='user-agent'){if(started){agents=[];started=false}agents.push(value.toLowerCase());continue}
  started=true;if(!value||(agents.length&&!agents.includes('*')))continue;
  const pattern='^'+value.replace(/[.+?^{}()|[\]\\]/g,'\\$&').replaceAll('*','.*');
  if(new RegExp(pattern).test(path))rules.push({allow:key==='allow',length:value.replaceAll('*','').length});
 }
 rules.sort((a,b)=>b.length-a.length||Number(b.allow)-Number(a.allow));return rules[0]?.allow??true;
}
export {plain,norm,baseTitle,classify,matching,parseLinkshop,robotsAllows};
