import {spawnSync} from 'node:child_process';
import {readFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const folder=join(root,'.folio-local/book-prices/publish-'+Date.now());mkdirSync(folder,{recursive:true});
const wrangler=join(root,'node_modules/wrangler/bin/wrangler.js');
const file=join(root,'deploy/reading-tools/goodreads.html');
const html=readFileSync(file,'utf8');
if(!html.includes('id="price-data"')||Buffer.byteLength(html)>950*1024)throw Error('Build and review the comparison first.');
const config=join(root,'deploy/reading-tools/wrangler.jsonc');
function run(args){const r=spawnSync(process.execPath,[wrangler,...args,'--config',config],{cwd:root,stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status??1);}
// Requires the existing Wrangler login with access to this private bucket.
run(['r2','object','get','folio-reading-tools/goodreads.html','--file',join(folder,'before.html'),'--remote']);
run(['r2','object','put','folio-reading-tools/goodreads.html','--file',file,'--content-type','text/html; charset=utf-8','--remote']);
run(['r2','object','get','folio-reading-tools/goodreads.html','--file',join(folder,'after.html'),'--remote']);
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
if(digest(file)!==digest(join(folder,'after.html')))throw Error('Uploaded analytics checksum mismatch. Recovery copy: '+folder);
for(const url of ['https://folio-reading-tools.saadalik11.workers.dev/reading-tools/goodreads','https://folio.saadalik11.workers.dev/api/admin/reading-tools/goodreads']){
 const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)});if(response.status!==401)throw Error('Expected private analytics: HTTP '+response.status);
}
console.log('PASS private analytics snapshot published; checksum verified. Recovery copy: '+folder);
