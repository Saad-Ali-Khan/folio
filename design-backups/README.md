# Storefront design backups

The classic storefront is preserved in `storefront-classic-2026-12-07/`, before the warm editorial redesign. Its baseline is commit `8137712`, also tagged locally as `storefront-classic-2026-12-07`.

The directory contains the exact bytes of twelve original source files with `.snapshot` suffixes and a SHA-256 manifest. The suffix prevents archived TypeScript from entering the application build. Include this directory when committing the redesign; it then travels with the repository and does not depend on the local Git tag.

From the Folio project folder, verify the backup without changing anything:

```powershell
npm run storefront:restore -- --check
```

Restore the classic source:

```powershell
npm run storefront:restore -- --apply
```

The restore checks every backup and path before writing, then saves the current twelve files in a uniquely named `.folio-cloudflare/storefront-before-restore-*` directory. It restores only the listed storefront files. The backend, database, inventory, orders, runtime credentials and WhatsApp settings are not changed. New unused files such as `components/storefront-icons.tsx` may remain; the classic design does not import them.

Restoration overwrites subsequent edits in these twelve source files, so review the saved copy when merging later storefront work. Restart local development to see the restored layout. The live website changes only after building and deploying the restored source. There is no instant production switch.

After restoring, deploy the classic storefront from PowerShell with:

```powershell
wsl --exec bash /mnt/c/Users/xsaaa/Documents/Codex/2026-11-11/ho/folio/deploy/cloudflare/restore-classic-storefront.sh
```

This WSL launcher verifies that the twelve source files match the classic snapshot, captures the current application source into a fresh Linux build folder, builds/deploys it, and checks the resulting classic homepage. It preserves newer backend code and existing Worker secrets. It uses the same Ubuntu Node 24/Wrangler account as the normal Folio releases. Do not deploy a previously prepared editorial archive after restoring, since that archive contains the newer design.

The deployed Cloudflare version before the redesign also remains a separate operational rollback option; restoring a whole Worker version may undo unrelated changes in that version, whereas this source restore is limited to the storefront files.
