import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { storefrontReleaseFiles, productionSource } from './storefront-release-files.mjs';

// Freeze the committed backend and overlay only the reviewed storefront files.
const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, '.folio-cloudflare');
mkdirSync(output, { recursive: true });
const release = mkdtempSync(join(output, 'release-oldbookshop-20261213-'));
const archive = join(release, 'baseline.tar');
const baseline = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
writeFileSync(archive, execFileSync('git', ['archive', 'HEAD'], { cwd: root, maxBuffer: 100 * 1024 * 1024 }));
execFileSync('tar', ['-xf', archive, '-C', release]);
const overlay = storefrontReleaseFiles;
const files = {};
for (const name of overlay) {
  const target = join(release, name);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, productionSource(name, readFileSync(join(root, name), 'utf8')));
  files[name] = createHash('sha256').update(readFileSync(target)).digest('hex');
}
const backup = JSON.parse(readFileSync(join(root, 'design-backups/storefront-warm-2026-12-13/manifest.json'), 'utf8'));
for (const name of ['manifest.json', ...Object.keys(backup.files).map(name => name + '.snapshot')]) {
  const relative = 'design-backups/storefront-warm-2026-12-13/' + name;
  mkdirSync(dirname(join(release, relative)), { recursive: true });
  copyFileSync(join(root, relative), join(release, relative));
}
writeFileSync(join(release, 'storefront-release.json'), JSON.stringify({ baseline, files, createdAt: new Date().toISOString(), notes: 'Reviewed storefront and Worker configuration overlay; no vendor prototype, schema migration, secrets or messaging activation. Custom domain follows deploy/cloudflare/wrangler.jsonc.' }, null, 2));
writeFileSync(join(output, 'oldbookshop-release.json'), JSON.stringify({ release, baseline }, null, 2));
writeFileSync(join(output, 'oldbookshop-release-name.txt'), basename(release));
console.log('Prepared storefront-only release: ' + release);
console.log('Committed backend baseline: ' + baseline);
