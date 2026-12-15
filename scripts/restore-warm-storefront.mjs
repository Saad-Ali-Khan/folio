import { createHash, randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const backup = join(root, 'design-backups/storefront-warm-2026-12-13');
const expected = ['app/globals.css', 'app/layout.tsx', 'app/page.tsx', 'components/header.tsx', 'components/catalog.tsx', 'components/curated-lists.tsx', 'components/shop-socials.tsx'];
if (process.argv.slice(2).some(arg => !['--apply', '--check'].includes(arg))) throw Error('Use --check or --apply.');
const manifest = JSON.parse(readFileSync(join(backup, 'manifest.json'), 'utf8'));
if (JSON.stringify(Object.keys(manifest.files).sort()) !== JSON.stringify([...expected].sort())) throw Error('Unexpected backup files.');
const files = expected.map(name => {
  const bytes = readFileSync(join(backup, name + '.snapshot'));
  if (createHash('sha256').update(bytes).digest('hex') !== manifest.files[name]) throw Error('Backup checksum failed: ' + name);
  return { name, bytes };
});
console.log('PASS warm storefront backup verified: ' + files.length + ' files.');
if (process.argv.includes('--apply')) {
  const saved = join(root, '.folio-cloudflare', 'before-warm-restore-' + randomUUID());
  for (const { name, bytes } of files) {
    const target = join(root, name), safety = join(saved, name);
    mkdirSync(dirname(safety), { recursive: true });
    if (existsSync(target)) copyFileSync(target, safety);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
  }
  console.log('Warm theme source restored. Previous source saved at ' + saved);
  console.log('Build/deploy separately to change the live theme. Database and service settings are untouched.');
} else console.log('Check only. Use --apply to restore warm theme source.');
