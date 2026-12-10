# Folio reading tools

These snapshots belong to the Folio repository. The storefront footer opens `/reading-tools`; Next.js temporarily redirects the hub, `/instagram` and `/goodreads` to the independently deployed `folio-reading-tools` Worker. Each tool links back to the hub, and the hub links back to the store. The storefront integration requires the next normal storefront deployment.

The Worker reads only three allowlisted HTML object keys from the existing private `folio-reading-tools` R2 bucket through the `READING_TOOLS` binding. It accepts GET/HEAD only. No shop database, checkout, inventory, WhatsApp settings or seller accounts are connected to these snapshots. Instagram listings are external reference listings, not inventory customers can buy through Folio.

## Included snapshots

- `goodreads.html`: embedded historical Goodbooks-10k rankings, title/author search, category selection and CSV export. Attribution and the CC BY-SA 4.0 link remain inside the page. Ratings and rating counts are historical, not live Goodreads statistics. Category lists overlap.
- `instagram.html`: seller listings with search, seller/availability filters and sorting. Prices and availability reflect source posts and can be stale; confirm with the seller. Existing post links remain intact.
- `index.html`: the navigation hub.

The HTML files include the uploaded data, so the current snapshots are versioned with the application. Generated Wrangler bundles and local credentials are excluded from Git. No paid API or new dependency is required to browse these pages.

## Check and publish

From the repository root:

```powershell
node --test scripts/test-reading-tools.mjs
npx wrangler deploy --config deploy/reading-tools/wrangler.jsonc --dry-run --outdir .folio-cloudflare/reading-tools-check
```

To publish an intentional snapshot refresh to the existing bucket, review the HTML first, then run:

```powershell
npx wrangler r2 object put folio-reading-tools/index.html --file deploy/reading-tools/index.html --content-type "text/html; charset=utf-8" --remote
npx wrangler r2 object put folio-reading-tools/instagram.html --file deploy/reading-tools/instagram.html --content-type "text/html; charset=utf-8" --remote
npx wrangler r2 object put folio-reading-tools/goodreads.html --file deploy/reading-tools/goodreads.html --content-type "text/html; charset=utf-8" --remote
npx wrangler deploy --config deploy/reading-tools/wrangler.jsonc
```

These commands update the separate tools Worker/bucket. Deploy Folio normally for footer or Next.js redirect changes. They do not import external seller listings into the shop catalog. Public page caching is five minutes; snapshot changes may take that long to appear.
