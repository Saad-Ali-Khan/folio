// Uses the existing Windows DPAPI credential; never writes a decrypted key.
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash,createPrivateKey,X509Certificate,sign} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const mode=process.argv[2]||'--check';
assert(['--check','--install','--install-wsl'].includes(mode),'Use --check, --install or --install-wsl');
const dir=resolve(process.argv[3]||'../../../2026-12-14/new-chat/work/ga4-credential');
const client_email='ga4-reports@oldbookshop-reports.iam.gserviceaccount.com';
const pem=readFileSync(join(dir,'public.pem'));
assert.equal(createHash('sha256').update(pem).digest('hex'),'34ab737348eb2508fb5448a92bf7494e63503f1f72d52a5dd0557e2672b9ca4c');
const cert=new X509Certificate(pem);
assert(Date.parse(cert.validTo)>Date.now(),'Reporting certificate expired');
const decode='$ErrorActionPreference="Stop";Add-Type -AssemblyName System.Security;$bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($env:OBS_KEY_FILE),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser);[Console]::OpenStandardOutput().Write($bytes,0,$bytes.Length)';
const der=execFileSync(join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoProfile','-NonInteractive','-Command',decode],{env:{...process.env,OBS_KEY_FILE:join(dir,'reports.dpapi')},windowsHide:true,stdio:['ignore','pipe','pipe']});
const key=createPrivateKey({key:der,format:'der',type:'pkcs8'}); der.fill(0);
assert(cert.checkPrivateKey(key),'Reporting key mismatch');
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const iat=Math.floor(Date.now()/1000),aud='https://oauth2.googleapis.com/token';
const payload=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:client_email,aud,iat,exp:iat+600,scope:'https://www.googleapis.com/auth/analytics.readonly'});
const assertion=payload+'.'+sign('RSA-SHA256',Buffer.from(payload),key).toString('base64url');
const oauth=await fetch(aud,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),redirect:'error',signal:AbortSignal.timeout(15000)});
assert(oauth.ok,'Google authentication failed: HTTP '+oauth.status);
const {access_token}=await oauth.json(); assert(access_token,'No Google access token');
for(const method of ['runRealtimeReport','runReport']){
 const body=method==='runReport'?{dateRanges:[{startDate:'7daysAgo',endDate:'today'}],metrics:[{name:'activeUsers'}]}:{metrics:[{name:'activeUsers'}]};
 const response=await fetch('https://analyticsdata.googleapis.com/v1beta/properties/570010603:'+method,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+access_token},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
 assert(response.ok,'GA4 '+method+' failed: HTTP '+response.status+'. Worker unchanged.');
 console.log('PASS GA4 '+method+': HTTP '+response.status);
}
if(mode!=='--check'){
 const private_key=key.export({type:'pkcs8',format:'pem'});
 const input=JSON.stringify({client_email,private_key});
 if(mode==='--install-wsl'){
  assert.match(process.cwd(),/^[A-Za-z]:\\/,'Run from the Windows repository directory');
  const cwd='/mnt/'+process.cwd()[0].toLowerCase()+process.cwd().slice(2).replaceAll('\\','/');
  // Do not load the Windows checkout's platform-specific node_modules in WSL.
  // Installation must not consume stdin: it carries the credential for Wrangler.
  const command='set -e; source "$HOME/.nvm/nvm.sh" </dev/null; nvm use 24 </dev/null >/dev/null; mkdir -p "$HOME/folio-cloud-build"; reports_cli=$(mktemp -d "$HOME/folio-cloud-build/reports-cli-XXXXXX"); npm install --prefix "$reports_cli" --no-audit --no-fund wrangler@4.162.0 </dev/null; cd "$reports_cli"; node node_modules/wrangler/bin/wrangler.js secret put OBS_GA4_REPORTS --name folio --config "$1/deploy/cloudflare/wrangler.jsonc"';
  execFileSync('wsl.exe',['--exec','bash','-c',command,'reports-install',cwd],{input,stdio:['pipe','inherit','inherit'],windowsHide:true});
 }else execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','secret','put','OBS_GA4_REPORTS','--name','folio','--config','deploy/cloudflare/wrangler.jsonc'],{input,stdio:['pipe','inherit','inherit'],windowsHide:true});
 console.log('PASS reporting secret installed for Worker folio');
}
