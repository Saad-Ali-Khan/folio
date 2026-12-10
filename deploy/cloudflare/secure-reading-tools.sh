#!/usr/bin/env bash
set -euo pipefail
repo_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  set +u
  . "$HOME/.nvm/nvm.sh"
  nvm use 24 >/dev/null
  set -u
fi
mkdir -p "$HOME/folio-cloud-build"
release_dir="$(mktemp -d "$HOME/folio-cloud-build/private-reading-tools-XXXXXX")"
tar -C "$repo_dir" --exclude='.folio-cloudflare' --exclude='.wrangler' -cf - app components lib public scripts deploy design-backups docs drizzle package.json package-lock.json next.config.ts postcss.config.mjs tsconfig.json | tar -xf - -C "$release_dir"
cd "$release_dir"
npm ci --include=dev --no-audit --no-fund
secret_file="$release_dir/reading-tools-secret.json"
trap 'rm -f -- "$secret_file"' EXIT
node --input-type=module - "$secret_file" <<'NODE'
import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
writeFileSync(process.argv[2],JSON.stringify({READING_TOOLS_TOKEN:randomBytes(48).toString('hex')}),{mode:0o600});
NODE
# Lock the direct tools origin first. A later storefront build failure stays closed.
npx wrangler secret bulk "$secret_file" --config deploy/reading-tools/wrangler.jsonc
npx wrangler deploy --config deploy/reading-tools/wrangler.jsonc
node --input-type=module <<'NODE'
for(const path of ['/reading-tools','/reading-tools/goodreads','/reading-tools/instagram']) {
 const r=await fetch('https://folio-reading-tools.saadalik11.workers.dev'+path,{cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(r.status!==401)throw Error('Direct analytics URL is not private: '+path+' HTTP '+r.status);
}
console.log('PASS direct analytics origin rejects unauthenticated requests.');
NODE
npx wrangler secret bulk "$secret_file" --config deploy/cloudflare/wrangler.jsonc
node --test scripts/test-reading-tools.mjs
npx tsx scripts/test-reading-tools-auth.ts
npm run deploy:cloudflare
npm run monitor:production
node --input-type=module <<'NODE'
for(const path of ['/reading-tools','/reading-tools/goodreads','/reading-tools/instagram']) {
 const r=await fetch('https://folio.saadalik11.workers.dev/api/admin'+path,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(r.status!==401||r.headers.get('cache-control')!=='private, no-store')throw Error('Folio analytics authentication check failed: '+path);
}
console.log('PASS internal analytics requires Folio admin login; public access blocked. Open /admin and choose Internal reading analytics.');
NODE
