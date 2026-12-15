# Internal Folio reading analytics

These pages are for authenticated Folio administrators. The public storefront footer must not link to them. After unlocking inventory at /admin, choose Internal reading analytics. The /api/admin/reading-tools routes validate the existing admin session before requesting any HTML, within the existing /api/admin cookie scope. Legacy /reading-tools links redirect to these fixed same-origin paths. They do not redirect the browser to the separate Worker.

The separate folio-reading-tools Worker reads three allowlisted HTML objects from the private folio-reading-tools R2 bucket. It also requires a separate READING_TOOLS_TOKEN bearer secret. Missing configuration fails closed; anonymous and forged requests cannot read the bucket. Both layers return private, no-store and noindex headers. The gateway uses a fixed upstream address, omits browser cookies and arbitrary query parameters, refuses redirects and limits responses to 1 MiB.

## Deploy the privacy correction

From PowerShell at the repository root:

~~~powershell
wsl --exec bash /mnt/c/Users/xsaaa/Documents/Codex/2026-11-11/ho/folio/deploy/cloudflare/secure-reading-tools.sh
~~~

The launcher uses the existing Ubuntu Node 24 and Wrangler login, creates a fresh source-only release, generates a server-to-server secret without printing it, protects the tools Worker first and verifies anonymous 401 responses, publishes that same secret to Folio, then builds/deploys Folio and checks its unauthenticated routes. It removes the temporary secret file on exit. It does not modify the shop's existing WhatsApp switches, inventory or R2 objects. If the storefront build fails after the tools Worker is protected, direct access stays denied. Rerunning rotates the gateway secret on both Workers.

Until this release runs successfully, the previous public deployment is unchanged. Previously downloaded copies cannot be revoked. The older pages allowed five-minute browser caching.

## Versioned snapshots

December 14: Goodreads also contains the private searchable 250-book shop-price comparison. See [comparison refresh and publication instructions](../../docs/book-price-comparison.md). The existing Worker, gateway allowlist, secrets and authentication remain unchanged; refreshes upload only the reviewed goodreads.html object.

- goodreads.html: 999 unique books across 28 overlapping Top 100 lists, category/title/author filtering and CSV download. Historical Goodbooks-10k data, with original attribution and CC BY-SA 4.0 notice retained.
- instagram.html: 372 external seller listings with search, seller/status filters and sorting. Prices/availability can be stale; these are internal reference records, not Folio shop inventory.
- index.html: tools navigation hub.

These data snapshots are versioned in the repository. Access control applies to deployed web access; collaborators who can read the repository can also read its committed snapshots. Generated Wrangler files and local credentials are excluded from Git.

## Local verification

~~~powershell
node --test scripts/test-reading-tools.mjs
npx tsx scripts/test-reading-tools-auth.ts
npm run typecheck
~~~
