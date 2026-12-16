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
  echo 'Use Node 24 in Ubuntu before deploying.' >&2
  exit 1
fi
node "$project_dir/scripts/check-storefront-release-config.mjs"
release_name="$(cat "$project_dir/.folio-cloudflare/oldbookshop-release-name.txt")"
if [[ ! "$release_name" =~ ^release-oldbookshop-20261213-[A-Za-z0-9]+$ ]]; then
  echo 'Invalid frozen release name.' >&2; exit 1
fi
snapshot="$project_dir/.folio-cloudflare/$release_name"
mkdir -p "$HOME/folio-cloud-build"
release_dir="$(mktemp -d "$HOME/folio-cloud-build/release-oldbookshop-20261213-XXXXXX")"
tar -cf - -C "$snapshot" app components lib public deploy scripts drizzle docs design-backups package.json package-lock.json next.config.ts postcss.config.mjs tsconfig.json README.md BACKLOG.md storefront-release.json | tar -xf - -C "$release_dir"
cd "$release_dir"
node --input-type=module <<'NODE'
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const manifest=JSON.parse(readFileSync('storefront-release.json','utf8'));
for(const [file,expected] of Object.entries(manifest.files))if(createHash('sha256').update(readFileSync(file)).digest('hex')!==expected)throw Error('Release checksum failed: '+file);
for(const file of ['app/vendor','app/api/vendor','app/theme-comparison','components/preview-theme.tsx','drizzle/0023_vendor_accounts.sql'])if(existsSync(file))throw Error('Unreviewed preview source in release: '+file);
console.log('PASS reviewed storefront overlay and committed backend baseline '+manifest.baseline);
NODE
npm ci --include=dev --no-audit --no-fund
npx wrangler whoami
npx wrangler deployments list --name folio --json > "$release_dir/deployments-before.json"
node scripts/restore-warm-storefront.mjs --check
npx next typegen
npm run typecheck
node --test scripts/test-production-monitor.mjs scripts/test-shop-analytics.mjs
npx tsx scripts/test-shop-seo.ts
npx tsx scripts/test-reading-tools-auth.ts
npx tsx scripts/test-shop-reports.ts
node scripts/test-shop-reports-runtime.mjs
npx tsx scripts/test-curated-lists.tsx
npm run deploy:cloudflare 2>&1 | tee "$release_dir/deploy.log"
npm run monitor:production
node scripts/verify-oldbookshop-release.mjs
echo "Deployment log: $release_dir/deploy.log"
echo "Previous deployment identifiers: $release_dir/deployments-before.json"
echo 'PASS storefront release completed. Existing Worker origin, bindings, secrets, WhatsApp flags and database preserved. No migration, messages, orders or stock edits performed.'
