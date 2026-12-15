import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../../',import.meta.url));
for(const [file,args] of [['crawl.mjs',process.argv.slice(2)],['render.mjs',[]]]){
 const result=spawnSync(process.execPath,['scripts/book-prices/'+file,...args],{cwd,stdio:'inherit'});
 if(result.error)throw result.error;if(result.status!==0)process.exit(result.status??1);
}
console.log('Updated local analytics snapshot. Publish the reviewed goodreads.html object to the existing private reading-tools bucket.');
