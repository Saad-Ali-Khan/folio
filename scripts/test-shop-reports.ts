import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import * as schema from '../lib/db/schema';
import type {Database} from '../lib/db';
import {ADMIN_COOKIE,issueSession} from '../lib/admin-auth';
import {traffic} from '../lib/shop-reports';
import {GET} from '../app/api/admin/analytics/route';

async function main(){
 process.env.ADMIN_PIN='reports-isolated-admin-code';
 process.env.ADMIN_SESSION_SECRET='reports-isolated-session-secret-'.repeat(2);
 delete process.env.DATABASE_URL;
 delete process.env.OBS_GA4_REPORTS;
 let calls=0;
 const savedFetch=globalThis.fetch,savedNow=Date.now;
 globalThis.fetch=async()=>{calls++;throw Error('Unexpected network request')};
 for(const cookie of ['',ADMIN_COOKIE+'=forged',ADMIN_COOKIE+'='+issueSession(Date.now()-9*3600000)]){
  const r=await GET(new Request('https://shop.example/api/admin/analytics',{headers:{cookie}}));assert.equal(r.status,401);assert.equal(r.headers.get('cache-control'),'private, no-store');assert(r.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"));
 }
 assert.equal(calls,0);
 const engine=new PGlite();
 try{
  for(const name of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())await engine.exec(readFileSync('drizzle/'+name,'utf8'));
  const db=drizzle(engine,{schema});
  const globals=globalThis as typeof globalThis & {folioDb?:Promise<Database>;folioDbUrl?:string};
  globals.folioDb=Promise.resolve(db as unknown as Database);globals.folioDbUrl=undefined;
  Date.now=()=>Date.parse('2026-12-15T20:00:00Z');
  const cookie=ADMIN_COOKIE+'='+issueSession();
  const request=(days='1')=>new Request('https://shop.example/api/admin/analytics?days='+days+'&url=https://invalid.example',{headers:{cookie}});
  const createdAt=new Date('2026-12-15T19:00:00Z');
  await db.insert(schema.orders).values([
   {totalCents:1234,status:'paid',currency:'pkr',createdAt,phone:'private-phone-fixture',email:'private@example.invalid'},
   {totalCents:10025,refundedCents:2500,status:'partially_refunded',currency:'pkr',createdAt},
   {totalCents:5075,status:'cash_due',currency:'pkr',createdAt},
   {totalCents:99999,status:'voided',currency:'pkr',createdAt},
   {totalCents:88888,status:'paid',currency:'usd',createdAt},
   {totalCents:77777,status:'paid',currency:'pkr',createdAt:new Date('2026-12-15T18:59:59Z')},
  ]);
  const missing=await GET(request());const html=await missing.text();assert.equal(missing.status,200);assert(html.includes('not connected yet'));assert(html.includes('Rs 87.59'));assert(html.includes('Rs 50.75'));assert(!html.includes('private-phone-fixture'));assert(!html.includes('private@example.invalid'));assert(html.includes('2026-12-16 – 2026-12-16'));assert.equal(calls,0);
  const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  process.env.OBS_GA4_REPORTS=JSON.stringify({client_email:'ga4-reports@oldbookshop-reports.iam.gserviceaccount.com',private_key:privateKey.export({format:'pem',type:'pkcs8'})});
  const row=(label:string,values:number[])=>({dimensionValues:[{value:label}],metricValues:values.map(value=>({value:String(value)}))});
  const report=(label:string,values:number[])=>({rows:[row(label,values)]});
  const mock=(denied=false,partial=false)=>(async(url,options)=>{
   calls++;assert.equal(options?.redirect,'manual');assert.equal(options?.cache,'no-store');
   if(url==='https://oauth2.googleapis.com/token'){
    assert.equal(typeof options?.body,'string');assert.equal(new Headers(options?.headers).get('content-type'),'application/x-www-form-urlencoded');
    const assertion=new URLSearchParams(String(options?.body)).get('assertion')!;const claim=JSON.parse(Buffer.from(assertion.split('.')[1],'base64url').toString());assert.equal(claim.scope,'https://www.googleapis.com/auth/analytics.readonly');assert.equal(claim.aud,'https://oauth2.googleapis.com/token');
    return Response.json({access_token:'fixture-token'});
   }
   assert(String(url).startsWith('https://analyticsdata.googleapis.com/'));assert(String(url).includes('/properties/570010603:'));assert.equal(new Headers(options?.headers).get('authorization'),'Bearer fixture-token');assert.equal(new Headers(options?.headers).get('cookie'),null);
   if(denied)return new Response('No access',{status:403});
   if(String(url).endsWith(':runRealtimeReport'))return Response.json(report('',[4]));
   if(partial)return new Response('Unavailable',{status:503});
   if(String(url).endsWith(':batchRunReports'))return Response.json({reports:[report('20261216',[10,12,20]),report('</td><script>bad()</script>',[8,3]),report('example / referral',[7]),report('Pakistan · Islamabad',[5]),{rows:[row('begin_checkout',[5]),row('cod_requested',[3]),row('cod_confirmed',[2])]}]});
   if(String(url).endsWith(':runFunnelReport'))return Response.json({funnelTable:{rows:[row('1. begin_checkout',[5]),row('2. cod_requested',[3]),row('3. cod_confirmed',[2])]}});
   return Response.json(report('',[10,12,20]));
  }) as typeof fetch;
  const successfulFetch=mock();
  globalThis.fetch=function(this:unknown,...args:Parameters<typeof fetch>){assert.equal(this,globalThis,'Runtime fetch must retain its receiver');return successfulFetch(...args);};
  const full=await GET(request());const body=await full.text();assert(body.includes('40.0%'));assert(body.includes('Most viewed books'));assert(body.includes('&lt;script&gt;bad()&lt;/script&gt;'));assert(!body.includes('<script>bad()'));assert(!body.includes('fixture-token'));assert(!body.includes('PRIVATE KEY'));
  const before=JSON.stringify((await engine.query('select * from orders order by id')).rows);
  globalThis.fetch=mock(true);const denied=await traffic('2026-12-16','2026-12-16');assert('error' in denied);assert(!JSON.stringify(denied).includes('fixture-token'));
  globalThis.fetch=mock(false,true);const partial=await traffic('2026-12-16','2026-12-16');assert(!('error' in partial));assert.equal(partial.live,4);assert.equal(partial.reports,null);assert.equal(partial.totals,null);
  const invalid=await GET(request('999'));assert((await invalid.text()).includes('7 days'));
  assert.equal(JSON.stringify((await engine.query('select * from orders order by id')).rows),before);
  process.env.OBS_GA4_REPORTS='sensitive-invalid-credential';
  const malformed=await traffic('2026-12-16','2026-12-16');assert('error' in malformed);assert.equal(malformed.error,'Google reporting unavailable: credential format.');assert(!JSON.stringify(malformed).includes('sensitive-invalid'));
  process.env.OBS_GA4_REPORTS=JSON.stringify({client_email:'ga4-reports@oldbookshop-reports.iam.gserviceaccount.com',private_key:privateKey.export({format:'pem',type:'pkcs8'})});
  globalThis.fetch=async()=>new Response('sensitive-provider-error',{status:400});
  const oauthDenied=await traffic('2026-12-16','2026-12-16');assert('error' in oauthDenied);assert.equal(oauthDenied.error,'Google reporting unavailable: Google authentication HTTP 400.');assert(!JSON.stringify(oauthDenied).includes('sensitive-provider-error'));
  let redirects=0;globalThis.fetch=async(_url,options)=>{redirects++;assert.equal(options?.redirect,'manual');return new Response(null,{status:302,headers:{location:'https://untrusted.example'}});};
  const redirected=await traffic('2026-12-16','2026-12-16');assert('error' in redirected);assert.equal(redirected.error,'Google reporting unavailable: Google authentication HTTP 302.');assert.equal(redirects,1);
  globalThis.fetch=async()=>{throw new TypeError('Illegal invocation: incorrect this reference; sensitive-fixture');};
  const bindingFailure=await traffic('2026-12-16','2026-12-16');assert('error' in bindingFailure);assert.equal(bindingFailure.error,'Google reporting unavailable: Google authentication connection binding.');assert(!JSON.stringify(bindingFailure).includes('sensitive-fixture'));
  console.log('PASS private reports: anonymous/forged/expired auth, missing configuration, Pakistan date boundary, refunded PKR totals, excluded voided/foreign-currency orders, read-only requests, scoped OAuth, escaped labels, funnel conversion, permission denial and partial failures. Isolated fixtures only.');
 }finally{globalThis.fetch=savedFetch;Date.now=savedNow;delete process.env.OBS_GA4_REPORTS;await engine.close();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
