// Exercise the real reporting helper against Workers' native Request validation.
// All credentials and responses are synthetic; no requests reach Google.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {generateKeyPairSync} from 'node:crypto';
import ts from 'typescript';
import {Miniflare} from 'miniflare';
const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const credential=JSON.stringify({client_email:'ga4-reports@oldbookshop-reports.iam.gserviceaccount.com',private_key:privateKey.export({type:'pkcs8',format:'pem'})});
const helper=ts.transpileModule(readFileSync('lib/shop-reports.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const script=helper+`\nexport default {async fetch(){
 process.env.OBS_GA4_REPORTS=${JSON.stringify(credential)};
 let calls=0;
 const result=await traffic('2026-12-16','2026-12-16',async(input,options)=>{
  new Request(input,options);calls++;
  if(input==='https://oauth2.googleapis.com/token')return Response.json({access_token:'synthetic-only'});
  if(input.endsWith(':batchRunReports'))return Response.json({reports:[{},{},{},{},{}]});
  return Response.json({});
 });
 return Response.json({calls,result});
}}`;
const mf=new Miniflare({unsafeDevRegistryPath:resolve('.folio-local/reports-runtime-registry'),workers:[{config:{name:'synthetic-report-runtime',compatibilityDate:'2026-11-16',compatibilityFlags:['nodejs_compat','global_fetch_strictly_public','no_handle_cross_request_promise_resolution'],manifest:{mainModule:'worker.mjs',modulesRoot:'/',modules:{'worker.mjs':{type:'esm',contents:script}}}}}]});
try{
 const response=await mf.dispatchFetch('https://example.invalid');
 const {calls,result}=await response.json();
 assert(!('error' in result),JSON.stringify(result));
 assert.equal(calls,5);assert.equal(result.live,0);
 console.log('PASS Workers runtime: real RSA signing and native OAuth/report Request validation; five synthetic requests, no external data or credentials.');
}finally{await mf.dispose();}
