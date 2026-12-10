import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";

const directory = "design-backups/storefront-classic-2026-12-07";
const manifest = JSON.parse(readFileSync(join(directory, "manifest.json"), "utf8"));
const root = mkdtempSync(join(tmpdir(), "folio-storefront-restore-"));
cpSync(directory, join(root, directory), { recursive: true });
mkdirSync(join(root, "scripts"), { recursive: true });
cpSync("scripts/restore-storefront.mjs", join(root, "scripts/restore-storefront.mjs"));
for (const name of Object.keys(manifest.files)) {
  const target = join(root, name); mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, "New design fixture: " + name);
}
mkdirSync(join(root, "lib"), { recursive: true });
const sentinel = join(root, "lib/business-rules.txt"); writeFileSync(sentinel, "Unrelated business rules stay unchanged.");
const run = flag => spawnSync(process.execPath, [join(root, "scripts/restore-storefront.mjs"), flag], { cwd: root, encoding: "utf8" });
assert.equal(run("--check").status, 0);
assert.equal(readFileSync(join(root, "app/page.tsx"), "utf8"), "New design fixture: app/page.tsx", "preview does not restore");
const restored = run("--apply"); assert.equal(restored.status, 0, restored.stderr);
for (const [name, hash] of Object.entries(manifest.files)) assert.equal(createHash("sha256").update(readFileSync(join(root, name))).digest("hex"), hash);
assert.equal(readFileSync(sentinel, "utf8"), "Unrelated business rules stay unchanged.");
const saved = restored.stdout.match(/Previous source saved in (.+)/)?.[1]?.trim(); assert.ok(saved);
assert.equal(readFileSync(join(saved, "app/page.tsx"), "utf8"), "New design fixture: app/page.tsx");
writeFileSync(join(root, directory, "app/page.tsx.snapshot"), "Tampered backup");
const before = readFileSync(join(root, "app/page.tsx"));
assert.notEqual(run("--apply").status, 0); assert.deepEqual(readFileSync(join(root, "app/page.tsx")), before);
console.log("PASS isolated classic restore: all 12 source hashes match; preview is read-only; prior design saved; unrelated files untouched; tampered backup refuses before writing.");
