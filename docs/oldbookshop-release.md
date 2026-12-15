# OldBookShop black-and-gold release

The operator approved deploying the simplified black-and-gold design on December 13, 2026. The site keeps its existing Worker `folio` and workers.dev origin. Domain registration, DNS and APP_URL cutover are a separate pending task.

The approved layout uses the OLDBOOKSHOP wordmark with the tagline “Buy and sell original books, old and new.” aligned to the visible left edge of the italic O. It has no announcement banner, promotional hero, sun, repeated shelf headings or footer brand block. It includes header/footer WhatsApp and Instagram links, a floating WhatsApp contact button and a curated-lists tab. Contact links open WhatsApp or Instagram; they do not send a message automatically. The Instagram logo remains separate from the website.

## Release isolation

`node scripts/prepare-oldbookshop-release.mjs` freezes the committed application backend and overlays only the named storefront, monitoring and verification files. The resulting ignored directory under `.folio-cloudflare/release-oldbookshop-20261213-*` has a checksummed `storefront-release.json`. The build does not include the uncommitted vendor portal, its migration, preview credentials, sample database, theme comparison page or preview-theme switch. It does not include local environment files or change Worker secrets and feature flags. The Node preparation command prints the exact committed baseline for review.

Curated collections are explicit work-title selections: modern classics, a short escape and into the dark. They query current published, positive-price books at request time. Case differences and separate seller URLs do not break selection; distinct editions retain their original inventory records. Drafts are excluded. This is an initial code-managed selection, not an owner-facing list editor.

The main working tree contains other unfinished work. Deploy the frozen release using the release script; do not replace it with an unreviewed deployment of the entire working tree.

## Deploy

From the operator's PowerShell terminal:

```powershell
wsl --exec bash /mnt/c/Users/xsaaa/Documents/Codex/2026-11-11/ho/folio/deploy/cloudflare/release-oldbookshop.sh
```

The script uses the existing Ubuntu Node 24 and Wrangler login, verifies the frozen files and theme backup, records previous deployment IDs, generates Next.js route types, checks TypeScript and isolated regressions, builds/deploys, then runs read-only production checks. A failure stops the script. It does not run database migrations or send messages. Until the build, deploy and live checks succeed, the rollout is pending.

## Old-theme recovery

The cleaned-up cream-and-green theme is preserved in `design-backups/storefront-warm-2026-12-13`, with SHA-256 checksums for all seven storefront files.

```powershell
node scripts/restore-warm-storefront.mjs --check
node scripts/restore-warm-storefront.mjs --apply
```

`--apply` first saves the current storefront source under `.folio-cloudflare/before-warm-restore-*`. It restores only storefront files, not data or configuration. Prepare a new frozen release and rebuild/deploy to make that restored theme live. Before the new deployment completes, the live appearance does not change. The older classic theme backup and its existing restore command remain intact.

For an immediate production rollback, use the previous Worker deployment recorded by the release script. Confirm the target version ID from `deployments-before.json`; do not guess one. A Worker rollback changes application code and does not rewind database history.

## Verification

TypeScript, targeted lint, seven production-monitor tests, isolated curated-list rendering/database fixtures and both backup checks passed locally. Curated tests cover live-title matching, independent editions, draft exclusion, empty/invalid collections and unchanged stock. Production build and deployment require the operator's Ubuntu terminal: this agent cannot start WSL (`Wsl/E_ACCESSDENIED`), and Windows Wrangler is not signed in. No production deployment is claimed until output or live verification confirms it.

December 14 correction: pre-deployment history retrieval explicitly uses `wrangler deployments list --name folio --json`, because the release source root has no root Wrangler config. The first operator run stopped at that read-only history step, before build or deployment. Rerun the same deployment command after this launcher fix.

## Production completion — December 14, 2026

Deployed version: 29d8260f-a89f-432c-a1e3-80c23d9cd747. Operator output confirms the build/deploy and all live release checks passed at https://folio.saadalik11.workers.dev. Deployment log and previous IDs are under `/home/saad/folio-cloud-build/release-oldbookshop-20261213-iNSHSv/`. Historical pending notes above describe preparation; this deployment completes the black-and-gold rollout. Domain onboarding remains separate.
# December 15 source reconciliation

The deployed branding/policies/SEO/GA4 snapshot has been reconciled into the main project. Release preparation now uses `scripts/storefront-release-files.mjs` to retain these features and private comparison data while filtering development-only vendor-panel wiring from the generated release. See [reconciliation evidence](source-reconciliation-2026-12-15.md). No production deployment occurs just by preparing a snapshot.
