#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  set +u
  . "$HOME/.nvm/nvm.sh"
  nvm use 24 >/dev/null
  set -u
fi
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" != "24" ]; then
  echo 'Use Node 24 in Ubuntu before deploying the classic storefront.' >&2
  exit 1
fi
cd "$project_dir"
node scripts/restore-storefront.mjs --check
node --input-type=module <<'NODE'
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const {files}=JSON.parse(readFileSync('design-backups/storefront-classic-2026-12-07/manifest.json','utf8'));
for(const [name,expected] of Object.entries(files))if(createHash('sha256').update(readFileSync(name)).digest('hex')!==expected)throw Error('Classic source is not restored. First run npm run storefront:restore -- --apply.');
console.log('PASS all twelve current storefront files match the classic backup.');
NODE
mkdir -p "$HOME/folio-cloud-build"
release_dir="$(mktemp -d "$HOME/folio-cloud-build/release-classic-storefront-XXXXXX")"
# Capture current application source, so later backend changes are preserved.
# Only named source directories/files are included; no .env, databases or backup keys.
tar -cf - -C "$project_dir" app components lib public deploy scripts drizzle docs design-backups package.json package-lock.json next.config.ts postcss.config.mjs tsconfig.json README.md BACKLOG.md | tar -xf - -C "$release_dir"
cd "$release_dir"
npm ci --include=dev --no-audit --no-fund
npx wrangler whoami
npm run deploy:cloudflare 2>&1 | tee "$release_dir/deploy.log"
npm run monitor:production
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
const response=await fetch('https://folio.saadalik11.workers.dev/',{cache:'no-store',signal:AbortSignal.timeout(30000)});
assert.equal(response.status,200);
const html=await response.text();
assert(html.includes('Books worth keeping.'));
assert(html.includes('Search by title or author'));
assert(!html.includes('editorial-hero'));
assert(!html.includes('The catalog is not ready yet'));
console.log('PASS classic storefront restored. Current backend source and existing Worker secrets preserved; no customer messages or order changes performed.');
NODE
echo "Deployment log: $release_dir/deploy.log"
