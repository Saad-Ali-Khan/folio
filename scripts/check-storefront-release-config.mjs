import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Old frozen releases must not silently restore a retired origin or drop routes.
const root = fileURLToPath(new URL('../', import.meta.url));
const name = readFileSync(join(root, '.folio-cloudflare/oldbookshop-release-name.txt'), 'utf8').trim();
if (!/^release-oldbookshop-20261213-[A-Za-z0-9]+$/.test(name)) {
  throw new Error('Invalid frozen release name.');
}
const config = 'deploy/cloudflare/wrangler.jsonc';
const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex');
if (digest(join(root, config)) !== digest(join(root, '.folio-cloudflare', name, config))) {
  throw new Error('Frozen Worker configuration is out of date. Run node scripts/prepare-oldbookshop-release.mjs before deploying; review the domain and APP_URL first.');
}
console.log('PASS frozen Worker configuration matches the reviewed domain and origin settings.');
