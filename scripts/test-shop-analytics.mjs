import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const source=readFileSync(new URL('../components/shop-analytics.tsx',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
function browser({origin='https://oldbookshop.pk',path='/',consent,storageFails=false}={}){
 const storage=new Map(consent?[['obs.analytics.v1',consent]]:[]),scripts=[],listeners={};let reloads=0;
 const location={origin,pathname:path,reload(){reloads++}};
 const document={cookie:'',head:{appendChild(s){scripts.push(s)}},createElement(){return {}},querySelector(selector){return selector.includes('canonical')?{href:origin+path}:null}};
 const window={addEventListener(k,fn){listeners[k]=fn},removeEventListener(){}};
 const exports={};
 const require=name=>name==='react'?{useEffect:fn=>fn(),useState:value=>[value,()=>{}]}:name==='next/navigation'?{usePathname:()=>path}:{jsx(){},jsxs(){},Fragment:'fragment'};
 const localStorage={getItem(k){if(storageFails)throw Error('Storage blocked');return storage.get(k)??null},setItem(k,v){storage.set(k,v)}};
 runInNewContext(code,{exports,require,window,document,location,localStorage,Date,URL,console});
 return {api:exports,window,document,storage,scripts,listeners,reloads:()=>reloads,events:()=>Array.from(window.dataLayer??[],v=>Array.from(v))};
}
test('analytics stays off until explicit consent and fails closed when storage is blocked',()=>{
 for(const config of [{},{consent:'no'},{storageFails:true}]){const b=browser(config);b.api.measure('page_view');assert.equal(b.scripts.length,0);assert.equal(b.events().length,0)}
});
test('consenting public visitors load one tag with advertising disabled and clean page context',()=>{
 const b=browser({consent:'yes'});b.api.measure('page_view');b.api.measure('add_to_cart',{currency:'PKR',value:12.34});
 assert.equal(b.scripts.length,1);assert.equal(b.scripts[0].referrerPolicy,'no-referrer');
 assert.equal(b.events().filter(e=>e[0]==='config').length,1);
 const settings=b.events().find(e=>e[0]==='config')[2];assert.equal(settings.allow_google_signals,false);assert.equal(settings.send_page_view,false);
 assert(b.events().every(e=>!e[2]?.page_location||e[2].page_location==='https://oldbookshop.pk/'));
});
test('admin, private tools, unknown routes and alternate origins never initialize analytics',()=>{
 for(const config of [{path:'/admin'},{path:'/api/admin/reading-tools/goodreads'},{path:'/reading-tools'},{path:'/unknown'},{origin:'https://folio.saadalik11.workers.dev'}]){const b=browser({...config,consent:'yes'});b.api.measure('page_view');assert.equal(b.events().length,0)}
});
test('revoking consent in another tab disables an already loaded tag',()=>{
 const b=browser({consent:'yes'});b.api.ShopAnalytics();assert.equal(b.scripts.length,1);
 b.storage.set('obs.analytics.v1','no');b.listeners.storage({key:'obs.analytics.v1'});
 assert.equal(b.window['ga-disable-G-28M14QSH5N'],true);assert.equal(b.reloads(),1);
 const before=b.events().length;b.api.measure('cod_confirmed');assert.equal(b.events().length,before);
});
