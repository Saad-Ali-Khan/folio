# Internal book price comparison

The Goodreads analytics page now has a **Compare shop prices** tab. Open `/api/admin/reading-tools/goodreads#prices` after unlocking `/admin` on the same hostname. Existing rankings remain available in their original tab. The storefront and its database are not involved in catalog crawling.

The initial comparison covers 250 books with the largest historical rating counts within the existing reading tool's 999-book Goodbooks-10k subset. It is not a current Goodreads ranking. Source attribution and CC BY-SA 4.0 notice remain in the page. Prices are public shop observations from Linkshop and BooksParadise, excluding delivery. Initial accepted individual-edition prices: 74 books, including 56 on both shops; 247 candidates retained for review.

Search by title/author, filter by shop, edition type and reported stock, sort by popularity/title/price, expand alternative listings and download the filtered comparison or all candidates as CSV. Main price comparisons require title plus author evidence. Translations and sets are separate filters. Rejected overlaps, including Nietzsche's Twilight of the Idols and unrelated titles containing 1984, cannot become prices for the target works. ISBN, edition equivalence, original printing, authenticity, language and physical condition are not established by this crawl. Cheap Edition wording is retained.

## Refresh without AI calls

Run at the repository root with Node 24 or later:

```powershell
npm run prices:refresh -- --limit 250
```

Add or refresh a particular title without replacing the saved shortlist:

```powershell
npm run prices:refresh -- --query "Animal Farm" --author "George Orwell"
```

The website searches the saved snapshot; typing does not contact a seller or invoke AI. New crawling runs through the local command, followed by publication. New titles not in the historical shortlist require an author; custom titles have no invented Goodreads rating count. Ordinary refreshes retain custom additions. Query refreshes preserve existing comparison dates for unchanged books and retain historical ranking order.

The crawler uses Node's built-in fetch and three workers, with starts spaced at least 700ms per host. It reads robots.txt, restricts requests to the two HTTPS shop hosts, refuses redirects, times out requests and caches stripped HTML/JSON for 24 hours. Failed requests remain visibly failed, rather than becoming evidence of no stock. Rerunning resumes from cached successful requests. BooksParadise scanning is capped at 20 pages of 250 products; titles missing an accepted individual edition receive targeted predictive searches and product-variant reads. Linkshop uses title searches and matched product-page price/stock checks. Paginated search truncation, alternate spellings, missing author evidence and the catalog cap can cause missed listings; “not found” is not an exhaustive inventory claim.

Raw responses, audit JSON, recovery copies and CSV exports are under ignored `.folio-local/book-prices/`. Code is in `scripts/book-prices/`; the reviewed generated page is `deploy/reading-tools/goodreads.html`. Rendering is repeatable and replaces its own marked section, preserving the existing 28 category lists and source data. Embedded JSON escapes `<`, seller content renders through textContent, and product links are restricted to the known HTTPS shops.

## Publish only the analytics object

```powershell
wsl --exec bash /mnt/c/Users/xsaaa/Documents/Codex/2026-11-11/ho/folio/deploy/cloudflare/publish-book-prices.sh
```

This uses the existing Ubuntu Wrangler login, saves the remote object before overwriting, uploads only `folio-reading-tools/goodreads.html`, downloads it to verify SHA-256 equality, and checks anonymous rejection on the tools Worker and canonical storefront Worker. No Worker bundle, secret, authentication rule, public bucket access or schema changes are required. If using a shell already authenticated with Wrangler, `npm run prices:publish` is equivalent. Local photo-only R2 credentials do not grant analytics-bucket access and must not be broadened just for this workflow.

The existing 1 MiB authenticated gateway limit remains; the renderer refuses snapshots above 950 KiB. The initial generated snapshot is approximately 385 KiB. Keep analytics internal; do not move this file into `public/` or enable R2 public access. Restore a saved `before.html` as the same object to roll back.

## Verification

```powershell
node --test scripts/book-prices/test.mjs scripts/test-reading-tools.mjs
node scripts/book-prices/test-panel.mjs
npx tsx scripts/test-reading-tools-auth.ts
```

December 14: uploaded the snapshot through the authenticated Cloudflare bucket UI. Public bucket access remained Disabled. Downloaded content matched source after excluding nonce attributes added during browser transfer. Actual panel-script checks passed 250-row rendering, tabs, search, both prices, translations, overlap rejection and empty state. Both direct tools and canonical storefront Worker returned anonymous HTTP 401 with private/no-store. The in-app browser also showed the new-domain admin-login requirement; authenticated live UI acceptance needs an admin session. Shell DNS for the new domain still reached the registrar parking page during propagation, so its HTTP 200 response was not treated as analytics exposure or acceptance.
