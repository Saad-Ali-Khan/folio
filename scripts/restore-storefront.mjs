import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const backup = join(root, "design-backups/storefront-classic-2026-12-07");
const expected = ["app/page.tsx", "app/layout.tsx", "app/globals.css", "app/books/[slug]/page.tsx", "app/cart/page.tsx",
  "components/header.tsx", "components/catalog.tsx", "components/book-card.tsx", "components/book-cover.tsx",
  "components/search-form.tsx", "components/add-to-cart.tsx", "components/cart-view.tsx"];
if (process.argv.slice(2).some(arg => !["--apply", "--check"].includes(arg))) throw Error("Use --check (preview) or --apply to restore the classic storefront.");
const manifest = JSON.parse(readFileSync(join(backup, "manifest.json"), "utf8"));
if (JSON.stringify(Object.keys(manifest.files).sort()) !== JSON.stringify([...expected].sort())) throw Error("Unexpected files in the storefront backup.");
const files = expected.map(name => {
  const source = resolve(backup, name + ".snapshot"), target = resolve(root, name);
  if (!source.startsWith(resolve(backup) + sep) || !target.startsWith(resolve(root) + sep)) throw Error("Backup path escaped the project.");
  const bytes = readFileSync(source);
  if (createHash("sha256").update(bytes).digest("hex") !== manifest.files[name]) throw Error("Backup checksum failed: " + name);
  return { name, target, bytes };
});
console.log(`PASS verified classic storefront backup (${files.length} files, baseline ${manifest.commit.slice(0, 7)}).`);
if (!process.argv.includes("--apply")) {
  console.log("Preview only. Run node scripts/restore-storefront.mjs --apply to restore these storefront files. No backend, database or environment settings are changed.");
} else {
  const saved = resolve(root, ".folio-cloudflare", "storefront-before-restore-" + randomUUID());
  if (!saved.startsWith(resolve(root, ".folio-cloudflare") + sep)) throw Error("Invalid safety snapshot path.");
  mkdirSync(saved, { recursive: true });
  for (const file of files) if (existsSync(file.target)) {
    const target = join(saved, file.name); mkdirSync(dirname(target), { recursive: true }); copyFileSync(file.target, target);
  }
  writeFileSync(join(saved, "restore-plan.json"), JSON.stringify({ baseline: manifest.commit, files: expected }, null, 2));
  for (const file of files) { mkdirSync(dirname(file.target), { recursive: true }); writeFileSync(file.target, file.bytes); }
  console.log("Restored classic storefront source. Previous source saved in " + saved);
  console.log("Restart local development to see it. Build/deploy to apply this design to the live store; live data and services are untouched.");
}
