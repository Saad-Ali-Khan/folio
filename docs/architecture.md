# Folio architecture

16 December production reporting verified: authenticated /api/admin/analytics now loads realtime, historical totals, shopping activity, checkout funnel, most-viewed books, traffic sources, locations and daily traffic. Live seven-day view showed 1 active visitor, 1 session, 4 page views, 1 cart addition and 1 checkout start; database sales showed zero paid orders and one outstanding COD order totalling Rs 1,050. Encrypted OBS_GA4_REPORTS and property-level Viewer access are confirmed. The redirect-mode correction resolved the Google request failure. Earlier anonymous verification required admin login. No orders, stock or messages were changed during verification.

16 December confirmed reporting root cause: Workers native Request rejects redirect: "error" with TypeError (only follow/manual supported). Reproduced this exact live failure using the actual reporting helper, synthetic RSA credentials and Workers native Request validation. Changed both OAuth and report requests to redirect: "manual"; existing response.ok checks reject every redirect without forwarding credentials. The same runtime regression failed before the change and passes after it (five synthetic requests). Added it to the isolated release checks. Existing report/auth tests pass; typecheck passes. This fix is prepared, with production verification pending operator deployment. Earlier fetch-binding/body adjustments were not the confirmed cause.

16 December live diagnosis: the updated dashboard reports Google authentication connection failure, before an OAuth HTTP response. Credential parsing and RSA signing pass. Prepared a transport correction that preserves the platform fetch receiver and sends an explicitly encoded form string. Added a receiver-sensitive fetch regression and bounded connection categories without raw error text. Isolated report tests pass. This is a candidate runtime correction, not a confirmed root cause until deployed and verified; GA4 permission and encrypted Worker credential are already confirmed.

16 December reporting follow-up: Cloudflare now lists encrypted OBS_GA4_REPORTS, confirming the Linux Wrangler upload succeeded. Authenticated live dashboard shows sales totals, but Google reporting still fails after configuration is found. Added bounded stage/status diagnostics (credential format/identity/signing, OAuth connection/status, report statuses) without returning credential material, OAuth tokens or provider response bodies. Explicit OAuth form content type and a 15-second authentication deadline are included. Isolated malformed-credential/OAuth-denial tests, existing report tests, typecheck and targeted lint pass. Updated source is prepared for deployment; the live runtime failure is not yet diagnosed or resolved.

16 December deployment verification: the private dashboard is live and database sales totals render, but its Visitors section reports missing configuration. Cloudflare settings confirm OBS_GA4_REPORTS is absent. Operator output identified Windows-only workerd being loaded by WSL during the secret-install step. Updated the helper to install pinned Wrangler in a fresh Linux-only directory under ~/folio-cloud-build, with installation stdin closed so only the final secret upload consumes the credential pipe. Windows project node_modules remain untouched. Syntax checked; operator rerun and live visitor verification are still pending.

16 December update: the Google Admin API create-access-binding request returned 200 with predefinedRoles/viewer for property 570010603. Both realtime and historical reports now return 200 using the existing encrypted service-account key. The permission blocker is resolved. Dashboard deployment and Worker secret installation remain pending: agent WSL execution is denied, and Windows Wrangler is unauthenticated. Run scripts/connect-shop-reports.mjs --install-wsl from the repository in the operator PowerShell, then the prepared release script. The helper validates the pinned public certificate and successful read access before transmitting the secret over stdin; it never writes a decrypted key.

December 15 production source reconciled: verified all FyT8tx snapshot hashes and restored deployed policies, sitemap/robots/book metadata, opt-in GA4 tracking and private analytics references into the main source. Kept the 250-book comparison and unfinished local vendor preview. Expanded explicit production release inputs and filtered vendor-panel wiring only in production copies. Typecheck, targeted lint, analytics/SEO/privacy, comparison, curated-list, COD cash and acknowledgment checks passed; frozen release feature/exclusion and both theme-backup checks passed. Source-only reconciliation: no new deployment, credentials, live order/message or migration. Reporting dashboard still awaits GA4 Viewer access. See docs/source-reconciliation-2026-12-15.md.

December 15 cross-chat recovery: imported the Find Cheapest Original Books conversation status and located its saved release installers. Admin login/HTTPS and a cancelled/restored COD test were verified there; branding, policies, SEO/Search Console and consent-based GA4 tracking were reported deployed. Integrated GA4 reporting remains pending Viewer access and deployment; the scheduled retry already failed for lack of a signed-in browser. Crucially, deployed policy/SEO/GA4 additions live in release snapshot FyT8tx but are absent from the main working tree: reconcile them before preparing a fresh storefront release. No live action or credential change performed during recovery. See docs/chat-handoff-2026-12-15.md.

December 14 private price comparison: crawled the top 250 historical Goodreads books against Linkshop and BooksParadise using cached public feeds/searches and bounded concurrency. 74 books have accepted individual-edition prices, 56 at both shops; 247 candidates retained. Added a searchable/filterable comparison tab and CSV exports inside the existing Goodreads snapshot, keeping rankings and authentication unchanged. Saved reusable crawl/render/refresh/publish commands, title-plus-author matching, translation/set separation and custom title refresh. Matching/parser/robots tests, actual panel script checks and analytics privacy regressions passed. Published only the private R2 goodreads.html object; no storefront bundle, inventory, message or schema changes. See docs/book-price-comparison.md.

December 14 domain origin cutover: verified oldbookshop.pk catalog over HTTPS and www redirect preserving /cart?domain_check=1. Changed live APP_URL through Cloudflare Deploy from workers.dev to https://oldbookshop.pk after the operator encountered Invalid request origin; verified the saved variable and persisted source configuration. Exact-origin admin protection is unchanged. Refreshed login page loads; operator authenticated login remains to be confirmed. No application code bundle, migration, order or customer message was deployed/created. Existing workers.dev hostname and Meta callback remain available.

December 14 custom domain connection: HosterPK confirmed the registry nameservers changed to mckenzie.ns.cloudflare.com and syeef.ns.cloudflare.com. Replaced only the conflicting parking A record with a production custom-domain attachment to existing Worker folio. Deployed www-to-apex 301 redirect preserving paths/query; email records retained. Cloudflare still awaits public nameserver propagation; HTTPS/storefront acceptance and APP_URL cutover remain pending. Live and source APP_URL remain the workers.dev origin, and Meta callbacks remain intact. Persisted the route in source and included Worker configuration in future frozen releases. Verified stale config rejection, fresh snapshot acceptance and diff whitespace checks; no code deployment, messages or stock/order writes. See docs/custom-domain.md.

December 14 OldBookShop storefront deployed: operator output confirms Worker version 29d8260f-a89f-432c-a1e3-80c23d9cd747 at the existing workers.dev origin. Production storefront/database/admin-auth checks and dedicated design/social/curated/private-analytics/preview-exclusion checks passed. Clean warm theme remains in design-backups/storefront-warm-2026-12-13 with scripts/restore-warm-storefront.mjs; original classic backup remains intact. Release backend baseline 1d0739a; unfinished vendor preview was excluded. No migrations, messages, order/stock edits, DNS or secret/flag changes. New domain integration remains pending.

December 14 storefront release correction: the operator run stopped before build/deploy because the pre-deployment history command ran from the source root without a root Wrangler config. Added explicit --name folio to deployments list; verified the installed Wrangler help supports --name and --json. The actual build already copies the named Worker config into its build directory. Frozen storefront source and both theme backups remain unchanged; production rollout is still pending.

December 13 approved OldBookShop storefront release: promoted the simplified black-and-gold preview, aligned the original-books tagline, removed announcement/hero/sun/promotional/footer-brand clutter, added contact links and curated collections. Added a checksummed seven-file clean warm-theme backup and source-only restore command. Storefront-only frozen release preserves the committed backend and excludes unfinished vendor and comparison code. Typecheck, targeted lint, curated edition/draft/empty-state checks and seven monitoring tests passed; production build/deployment remains pending because this session cannot launch WSL and Windows Wrangler is unauthenticated. See docs/oldbookshop-release.md. No live domain, secret, migration, order or messaging changes performed.

December 13 OldBookShop rebrand: updated storefront wordmark, O. monogram, metadata, checkout and consent copy, admin/vendor screens, internal analytics navigation and free-form order acknowledgments. Retained existing cookie/storage keys, database identifiers, Cloudflare resources and domain origin for continuity. Approved Meta COD/dispatch templates and their matching previews retain Folio until replacement templates are approved; replacement approval and deployment remain pending. Classic design backup remains original. Typecheck, targeted lint, COD confirmation, acknowledgment, cash and vendor-auth checks passed. Regression checks exposed missing statement breakpoints before three indexes in the pending vendor migration; corrected them and reran migration/auth checks successfully. No live deployment, DNS, customer message or order mutation performed.

December 13 custom-domain preparation: recorded the oldbookshop.pk rollout in docs/custom-domain.md. The current production origin remains the workers.dev host; exact-origin admin checks require a coordinated APP_URL switch after zone activation and HTTPS verification. Existing Meta callbacks and private analytics remain unchanged. Registration and registrar confirmation are pending; no live routing or DNS changes applied.

December 11 local vendor portal implemented and browser-tested: added owner-only test-vendor creation/approval/suspension, a protected in-memory email outbox, explicit one-use sign-in, vendor-scoped account cards and logout. Tokens travel in URL fragments and are stripped from history; no preview GET consumes them. The prototype requires development mode, an explicit flag and no DATABASE_URL, so production or remote-database configurations fail closed. npm run vendor:preview creates a fresh isolated source/database with synthetic shops and no inherited production credentials. Actual browser tests passed owner → email preview → vendor dashboard → logout and a 390x844 layout inspection. Isolated API tests passed role separation, pending approvals, generic responses, cookie scope, replay, suspension, CSRF/body limits and production/remote-DB guards. See docs/vendor-development.md. No production migration/deployment, real vendor onboarding, external email, customer order or payment occurred. Catalog imports and marketplace commerce remain later work. Final typecheck, targeted lint and existing monitoring/analytics regressions passed. An isolated production build hit the existing Windows EPERM generated-directory limitation; a production bundle/release is not claimed.

December 11 vendor foundation implemented locally: added additive migration 0023_vendor_accounts.sql and typed vendor/user/membership/link/session tables without altering existing catalog/order tables. New lib/vendor-auth.ts supports hash-only, ten-minute single-use sign-in links for existing approved members, throttled requests, transactional replay protection, eight-hour revocable sessions and membership-scoped profile reads. No vendor routes, public signup, real account provisioning, mail delivery or dashboard is exposed. Isolated PGlite tests passed approval, expired/replaced/concurrent links, revoked/suspended sessions, forged/cross-vendor access, throttling, SQL commission bounds and unchanged legacy stock/orders; existing dispatch and internal-analytics auth regressions passed. Live migration remains unapplied. Next account milestone is email sender/provider configuration, owner provisioning and browser sign-in/dashboard.

December 11 vendor sign-in direction recorded: passwordless email sign-in links, separate from the owner admin PIN, with one-use/expiry, hashed tokens, explicit completion and membership/approval checks. Updated docs/marketplace-plan.md with anti-enumeration, scanner, session-revocation and cookie-path requirements. Ten-minute expiry remains proposed; email provider/sender configuration and implementation are pending. No vendor accounts, emails or live authentication changes were created.

December 11 advance-payment verification confirmed: customers submit RaastPay/NayaPay references; Folio manually verifies funds received before releasing the corresponding advance-paid vendor orders and notifying vendors to ship. Updated docs/marketplace-plan.md with auditable channel/amount/reference/admin/time records and duplicate-credit/notification protection. Submitted proof alone is not receipt; no payment automation or live commerce changes applied.

December 11 initial advance-payment channels selected: RaastPay and NayaPay, with funds received by Folio and allocated to the relevant prepaid vendor orders. Updated docs/marketplace-plan.md without assuming API support or automatic confirmation. Receiving details, exact RaastPay service and verification/integration approach remain unresolved; manual owner verification is proposed. Vendor payout accounts remain separate. No credentials, live payment flow or transfer changes applied.

December 11 mixed-payment checkout confirmed: one customer checkout may contain advance-paid and COD vendor orders, with separate Pay now and Pay on delivery totals. Each vendor order proceeds only when its own payment/confirmation requirements are satisfied. Allocate books and customer-paid shipping to the selected method; exclude prepaid amounts from courier COD collection. Parent payment and fulfillment states must represent partial outcomes accurately. Updated docs/marketplace-plan.md; no production payment or checkout changes applied.

December 11 shipping qualification confirmed: free shipping is evaluated per vendor’s book subtotal, not the combined marketplace cart. Each vendor funds its own qualifying shipment; customers pay shipping for nonqualifying vendor orders. Parent checkout shows each vendor charge and the combined total. Updated docs/marketplace-plan.md with mixed-cart examples; the fee and threshold remain configurable. No live shipping or checkout changes applied.

December 11 mixed-vendor checkout confirmed: first marketplace version must allow multiple vendors in one customer checkout. Updated docs/marketplace-plan.md with a parent checkout, separate vendor orders, fulfillment emails, shipments, payment allocations and settlements; independent seller outcomes must not incorrectly complete the entire checkout. Advance-only/COD-only restrictions remain enforced per vendor. Free-shipping qualification per vendor versus whole cart and mixed-method checkout presentation remain open. No live checkout or schema changes applied.

December 11 refused-COD cost allocation confirmed: vendor bears unrecoverable delivery and return courier charges when a customer refuses delivery. Updated docs/marketplace-plan.md to keep actual charges/recoveries separate from commission and distinguish an amount owed from an actual collection. Wrong-address, other return/damage cases, deficit recovery and returned-stock receipt rules remain open. No live order, cash, stock or vendor settlement changes applied.

December 11 free-shipping funding confirmed: the vendor covers the courier cost on qualifying free-shipping orders. Record that cost separately from Folio commission in the vendor settlement statement. Customer-paid shipping still applies below the configurable Rs 5,000 threshold; courier rates and mixed-seller threshold handling remain unresolved. Planning only; no production shipping or payout settings changed.

December 11 marketplace shipping direction recorded: customers pay full shipping below Rs 5,000 and qualifying orders receive free shipping. Provisionally retained the existing inclusive Rs 5,000 threshold; exact-boundary interpretation is documented as an assumption. Both charge and threshold remain configurable for courier negotiations, and each order retains its quoted shipping policy. No marketplace courier rate or subsidy payer was invented; the current shop fee is not a negotiated rate. Free-shipping funding and mixed-seller threshold behavior remain open. No production shipping settings changed.

December 11 commission basis confirmed: commission applies to the book subtotal only, excluding delivery charges. Default remains 5% with per-vendor overrides and the effective rate snapshotted on each order. Recorded the approved Rs 2,000 books / Rs 100 commission example in docs/marketplace-plan.md. Rounding, refunds and other fee allocations remain open; no live commerce behavior changed.

December 11 marketplace commission policy confirmed: default commission is 5%, with configurable per-vendor rates. Updated docs/marketplace-plan.md to snapshot each order’s effective rate and propose integer basis-point storage. The commission base, rounding and refund/reversal treatment remain to be agreed; charging on book subtotal excluding delivery is a proposal. No production commission settings, payout or checkout behavior changed.

December 11 vendor payment policy confirmed: vendors may allow COD only, advance payment only or both; customers choose only among allowed methods. Advance payments go to Folio and must be verified before the vendor fulfillment email/dispatch. Advance-paid vendor payouts become eligible after delivery; COD payouts require delivery plus received courier remittance. Updated docs/marketplace-plan.md with server-side method validation, order-term snapshots, payment verification/notification idempotency, no duplicate COD collection for prepaid orders, and pending reservation/refund rules. Planning documentation only: no checkout, gateway, notification or transfer changes applied.

December 11 marketplace operating model selected: Folio coordinates shipping and receives COD, vendors hold and dispatch their own books after an email notification from Folio, and Folio pays vendor accounts only after delivery and actual receipt of courier COD remittance. Updated docs/marketplace-plan.md to separate fulfillment, courier cash and vendor settlement, with notification retry protection and auditable payout references. Customer-confirmed COD as the vendor-email trigger and one seller per checkout remain proposals; commission, cost allocation, payout frequency and integration choices remain open. No real notification, transfer, vendor onboarding or database migration was performed.

December 11 analytics authenticated acceptance and marketplace planning: browser navigation from unlocked Admin opened the internal reading-tools hub and Goodreads page at /api/admin/reading-tools; selecting Classics returned 100 books, confirming the cookie-scope fix is deployed and usable through the admin entry. No customer message or order mutation was performed. Began docs/marketplace-plan.md for the requested shared multi-vendor storefront: work/edition/seller-offer separation, individual vendor access, draft imports using existing OCR, scoped orders and an incremental migration/testing sequence. Current shop listings remain test data. Shipping/COD custody is awaiting the operator decision; one seller per checkout is proposed but not yet confirmed. No marketplace schema migration or live feature activation occurred.

December 10 analytics session-path fix: diagnosed authenticated operators receiving 401 because the existing folio-admin cookie is scoped to /api/admin and is not sent to /reading-tools. Moved the authenticated HTML gateway to /api/admin/reading-tools with hub/Goodreads/Instagram routes and updated the unlocked inventory entry. Internal HTML navigation is rewritten to that same cookie scope; old /reading-tools links redirect only to fixed same-origin admin routes without serving data. Kept the existing cookie path and credentials unchanged. Regression tests exercise the actual authenticated route against the configured session-cookie path, rewritten hub links, legacy redirect and anonymous rejection. Updated the private release verification to check the new canonical paths. Deployment and authenticated browser acceptance of this correction remain pending; the existing deployed Worker continues rejecting anonymous access.

December 10 private analytics deployment verified: operator release output shows a successful Linux production build and Folio Worker version 35b43ee2-b42c-4854-a26f-e368d10c292c, with storefront/database/admin-protection monitors passing. Independent anonymous GET checks confirmed HTTP 401, private/no-store caching and noindex on the hub, Goodreads and Instagram paths on BOTH Folio and the separate reading-tools origin. The public homepage returns 200 and no longer includes the reading-tools footer link. Public access is blocked; earlier pending-deployment/public-exposure notes are historical. Authenticated browser acceptance through unlocked Admin remains to be confirmed by the operator.

December 10 internal-analytics correction at operator request: removed the public footer link and external Next.js redirects. Added a dynamic /reading-tools gateway using the existing Folio admin session, an entry visible only in unlocked inventory, a fixed upstream and a separate server-to-server secret. The tools Worker now denies anonymous/forged requests before R2 access and fails closed when the secret is absent. Both layers disable caching/indexing; the gateway strips cookies/query parameters, rejects upstream redirects and bounds reads. Authentication/data tests passed. Prepared deploy/cloudflare/secure-reading-tools.sh to lock and verify the direct tools Worker before updating Folio; it generates the shared secret privately and preserves existing shop settings/data. Deployment could not run from this agent because WSL returns E_ACCESSDENIED and no Cloudflare credentials exist in its Windows environment. Existing live public URLs remain public until the operator runs the release. Earlier public-navigation notes below are historical.

December 10 reading-tools integration: incorporated the existing independently deployed reading-tools Worker, hub, Goodreads and Instagram HTML/data snapshots into the Folio repository. The storefront footer links to /reading-tools, and three explicit temporary Next.js redirects connect the hub, /instagram and /goodreads to the tools host. Existing private R2 bucket/binding remain separate from shop inventory, photos and WhatsApp. Verified live HTTP 200 responses for all three pages and exact equality with committed HTML sources. Snapshot checks cover 999 unique Goodreads books across 28 overlapping 100-book category lists, descending rating counts, attribution, 372 Instagram rows, GET/HEAD-only Worker access, path allowlisting and missing-object handling. Browser verified category selection, empty search, CSV download and hub navigation; Instagram browser navigation hit a connection reset, but its live HTTP content matched source. Three tools tests, six monitoring regression tests, typecheck, targeted lint and Wrangler dry-run passed. Full Next.js builds in both the normal and a fresh isolated directory failed with Windows EPERM mkdir errors in generated .next directories; a complete production bundle is not claimed. Storefront footer/redirect deployment remains pending; the separate tools host is already live. No customer messages, stock changes or R2 uploads were performed. Marketplace onboarding remains deferred at operator request.

Folio’s reading tools use a separate Cloudflare Worker and private R2 bucket. The Worker serves only the hub, Instagram catalog and Goodreads rankings at fixed paths under `/reading-tools`. This lets the static reading snapshots be republished independently of shop releases.

December 10 reading tools release: the hub and both tools are live at [Folio Reading Tools](https://folio-reading-tools.saadalik11.workers.dev/reading-tools). The live responses match the three R2 uploads, and browser checks passed for navigation, catalog search, Goodreads category selection and CSV download. The storefront footer link and redirects are in source and await a storefront release. The Windows build compiled and passed TypeScript, then failed while writing prerendered files. WSL could not start in the current session.

December 10 title/OCR-first edition review: at operator request, checked existing titles, ISBNs, images and edition records before requesting new physical details. Existing Tesseract OCR read John Steinbeck/East of Eden from catalog cover 12449298; OCR on cover 11386937 was inconclusive. Neither listing has an uploaded physical-copy photo. Existing ISBN 9780140186390 matched Open Library OL1710270M (Penguin Books paperback, 1992); stored an unreviewed matching candidate plus catalog-supported fields for listing 53. Cover ID 11386937 links to OL22640535M (Heinemann hardcover reprint, 1970); retained as a suggestion for manual listing 19 without assigning its candidate ISBN or verified physical fields. Both retain unverified review status; all book rows, stock, prices and ISBNs were transactionally unchanged. Added the future title/saved-image/OCR-first workflow to AGENTS.md, without OCR-engine redevelopment.

December 10 duplicate review resolved: operator confirmed East of Eden listings 19 and 53 are different editions, so both remain published without invented binding/printing labels. Operator identified the second Kafka listing as a testing duplicate. Archived the sold-out Rs 750 listing 128 by setting status to draft, retaining the Rs 1,500 listing 125 with stock one. Transaction assertions verified that status was the only changed book field; a fresh database read and live HTTP checks confirmed draft status, duplicate product 404 and retained product 200. No stock, price, message, photo or history deletion. Published catalog now has eight listings, all with positive stock at this check. Exact customer-facing East of Eden edition distinctions still need physical metadata.

December 10 catalog descriptions applied at operator request: seven approved work-level summaries now populate all nine published listings (19,52,53,119,120,125,126,127,128). Preserved prior provenance/operator descriptions for 120,126,128 in existing edition evidence with revision increments; no translator, binding, edition approval or physical-condition claim was invented. Verified an encrypted recovery copy before the transaction, and transaction assertions confirmed all other book fields, prices, stock, publication state and unrelated edition records unchanged. No message or order was created. Same-title edition/condition distinctions and physical stock/price review remain pending.

December 10 shop-readiness review: production health probes passed. Read-only catalog review found nine published listings (eight with positive stock), nineteen drafts, six empty descriptions and three customer descriptions containing provenance/operator notes. Same-title listings need verified edition/condition distinctions; no automatic merging or price/stock edits were made. A 390x844 browser check covered The little prince product page through the COD form: Rs 500 plus Rs 250 delivery, required-field validation and visible WhatsApp consent. Test cart was restored empty; no new request or message was created. Added docs/shop-owner-demo.md with a five-minute demonstration, current catalog review and original description drafts for operator review. Physical stock, prices and edition claims remain owner decisions.

December 10 test order #9 cleanup complete at operator request: verified the shipped/cash_due order, linked confirmed request 9E7917837BE9, single one-copy line for book 125 and original reservation audit. Saved and decrypted an authenticated AES-256-GCM recovery copy before the transactional mutation. Removed only order #9, its line and linked test request/confirmation; restored The Complete Stories stock from zero to one with an explicit cleanup stock audit. Transaction checks preserved all other orders/books, and a fresh database read confirmed removal and restored stock. Retained WhatsApp inbox/dispatch delivery history and original stock audits. No delivery, sale, cash collection/remittance or new message was recorded. Earlier notes that the test order remains shipped are historical.

December 10 dispatch live acceptance complete: operator enabled WHATSAPP_DISPATCH_ENABLED for Worker folio and tested shipped COD order #9. The reviewed dispatch template included courier postex and tracking 123987. Operator confirmed receipt on the test WhatsApp number ending 3536 while the free-text reply window was closed. After refreshing and reopening the order, the supplied screenshot showed the original message with WhatsApp status delivered and no second-send control. This confirms live template delivery, signed delivery-status visibility and persistence of the existing dispatch claim across refresh; backend concurrency/replay protection remains covered by the earlier regression tests. No additional message was sent for this check. Order #9 remains shipped/cash_due; no cleanup, delivery or cash settlement is implied. Earlier activation/live-acceptance-pending notes below are historical.

December 10 acceptance and Meta recheck: live storefront passed a 390x844 browser viewport inspection of the hero, two-column catalog and empty/populated cart. Author search for Homer returned The Odyssey; Available now returned seven books; Under Rs 2,000 returned eight books and excluded the Rs 3,000 edition. Adding The Odyssey produced Rs 800 subtotal plus Rs 250 delivery; increasing to two produced Rs 1,850 total and blocked checkout because only one copy was available. Removed the test cart item, restoring the empty baseline. No checkout request, order, inventory write or customer message was created. Independent deployed storefront and protected inbox/media/dispatch checks passed; isolated classic restore/tamper tests and six production-monitor regression tests passed. Authenticated Meta retrieval at 2026-12-10T06:54:36Z confirmed folio_order_dispatched_v1/en (1448632740395464) APPROVED as UTILITY with exact matching body/components. Prepared a private switch-only activation helper requiring an approval check less than thirty minutes old; production activation and controlled dispatch delivery acceptance remain pending. Earlier pending-approval/mobile-check notes are historical.

December 7 editorial desktop visual check: operator supplied a screenshot of the deployed storefront showing the cream/forest editorial header and hero, live nine-book catalog, search, real availability/price filter links, contained book covers and cart count. This provides desktop visual evidence after the earlier localhost browser-access limitation. The screenshot does not establish mobile layout, filter interaction, cart/checkout acceptance or an independently verified Worker version; those remain pending. The classic checksum backup, source-restore command and current-source WSL restore launcher remain available. Earlier design-deployment/desktop-visual-pending notes below are historical.


December 7 warm editorial storefront implemented at operator request: selected modern editorial composition with warm literary cream/forest palette. Added delivery strip, bold wordmark and editorial hero, prominent title/author search, real availability/under-Rs-2,000 filters, aligned book cards with untruncated titles and contained covers, refreshed book/cart headings and footer. Search and filter changes preserve one another and pagination; search/filter/page navigation uses a compact heading and catalog anchor. Delivery wording derives from the existing shared policy; no invented genre assignments, reviews, rankings or promotions. Existing cart, checkout, stock, order, cash and WhatsApp behavior remains unchanged. Customer catalog failures now have plain-language copy, and monitoring recognizes both classic and editorial error states. Before editing, captured twelve original source files with SHA-256 manifest under design-backups/storefront-classic-2026-12-07 and local Git tag at 8137712. npm run storefront:restore -- --check verifies; --apply saves the current files before restoring only those storefront files. No runtime switch or instant live restore is claimed: restored source needs rebuild/deployment. Isolated restore/tamper/safety tests, request-scoped rendered catalog fixtures (search, filters, pagination, escaped input, product details and unchanged data), stylesheet compilation, lint and typecheck pass. Browser tools could not reach localhost, so actual browser visual and live storefront acceptance remain pending. No production data writes or customer messages. Source deployment remains pending. See design-backups/README.md for recovery instructions.


December 7 dispatch code deployed: operator confirmed running the prepared WSL release. Independent production checks passed deployed dispatch review/send/status controls, the authenticated dispatch endpoint, existing inbox/acknowledgment controls and protected media endpoint. Meta recheck at 2026-12-07T13:05:25Z returned folio_order_dispatched_v1/en (1448632740395464) PENDING, category UTILITY, with matching body/components. Dispatch activation and controlled live sending remain pending; no customer message or order change was performed by these checks. Earlier dispatch-code-deployment-pending notes below are historical.


December 7 WhatsApp dispatch updates implemented: shipped COD orders have an owner-operated courier entry, exact message/recipient preview, explicit Send dispatch update action and refreshable send status. The approved-template path delivers order number, courier and saved tracking directly without requiring a customer reply or an open 24-hour window. Requires WHATSAPP_DISPATCH_ENABLED=true plus the existing direct-Meta inbox configuration; default remains disabled. Server verifies shipped/cash_due-or-paid COD order, current phone/tracking and linked order-management WhatsApp consent. Approved checkout requests are retained during later request cleanup so their consent/confirmation history survives dispatch delays; abandoned expired requests still expire. No consent backfill is invented for older deleted records. One deterministic inbox UUID claim per shop/order is saved transactionally before transport, with the shared 50-attempt daily budget. Repeated/concurrent submissions, reloads, rejected sends and unknown delivery never create a second attempt; existing signed status callbacks preserve fast delivery and record status in the inbox. Tracking and order state are rechecked against the reviewed snapshot. No order, cash or stock mutation is coupled to sending; no automatic dispatch send or incoming-message handled suppression is added. Uses existing inbox schema, so no migration required. New Utility template folio_order_dispatched_v1/en submitted to Meta as 1448632740395464, initial status PENDING. Deployment, approval, activation and controlled live acceptance remain pending. No customer message sent. Delay/pickup/delivery-issue templates remain later work.


December 7 inbox attachment live acceptance complete: after the redirect compatibility fix was deployed, the operator screenshot confirmed that the real incoming photo renders in the admin inbox with a Download photo link. The operator subsequently confirmed completion of the requested PDF load/download test. Photo preview and document download acceptance are complete. Earlier attachment deployment/live-acceptance-pending notes below are historical. Attachments still load on demand from Meta and are not permanently archived in R2; incoming webhook media references have seven-day download availability per current Meta documentation.


December 7 media download compatibility fix: operator deployed 04b175bb-9d0a-46c1-b537-4e639d341018 and release smoke checks passed, but live photo viewing returned a generic error. Read-only diagnosis found valid stored JPEG metadata; the original file downloaded and passed size/hash checks in local Node. Reproduced the actual failure in the installed Workers runtime at compatibility date 2026-11-16: redirect:error throws before fetching. Changed both authenticated media requests to redirect:manual and reject every non-2xx response, keeping redirect destinations unreachable. Regression tests cover metadata and file redirects for 301/302/303/307/308; no token forwarding or automatic redirect retry. Fixed release deployment and live photo/PDF acceptance remain pending. Meta current media documentation specifies seven-day download availability for incoming webhook media IDs; five-minute URLs are renewed on request. Permanent attachment archiving is not implemented.


December 7 inbox attachments: migration 0022 adds nullable media metadata to incoming messages. Signed callbacks save image/document IDs, MIME types, SHA-256, captions and bounded filenames without downloading bytes; duplicate callbacks preserve original message/read/handled state. Admins can request JPEG/PNG previews (up to 5 MB) or load/download PDF, text/CSV or office documents (up to 10 MB). The authenticated media route scopes by shop and incoming message ID, asks Graph to check phone ownership, restricts downloads to HTTPS lookaside.fbsbx.com WhatsApp paths, refuses redirects, bounds streams and verifies size plus webhook/Graph checksums. Documents are forced downloads with octet-stream, nosniff and sandbox headers. Files load only on explicit request; provider tokens and remote media URLs remain server-side. Browser object URLs are released when the component closes. This does not archive files in R2: backups retain metadata only, availability depends on Meta, and unavailable files need resending. Old placeholders cannot be recovered because earlier callbacks discarded media IDs. Voice notes, outgoing attachments and closed-window template restart remain future work. Migration 0022 applied after verifying the sole pending ledger entry; original business/message columns retained matching checksums. Isolated media, inbox, COD, acknowledgment and encrypted backup/restore checks pass. Deployment/live attachment acceptance pending; existing COD/inbox/acknowledgment switches remain active.


December 7 automatic acknowledgment live acceptance complete: operator ran the prepared release; independent production checks found the acknowledgment inbox controls and protected route. A second authorized controlled checkout (reference 20DEE7CB54D1, test order #8, listing #19 one copy, Rs 3,250) delivered the template, confirmed through the real customer button and reserved one copy. The linked cod_ack message was delivered with the correct order number, Rs 3,250 total, Rs 3,000 books and Rs 250 delivery. Repeating the public checkout and two controlled signed confirmation replays preserved the same acknowledgment inbox/provider IDs, exactly one acknowledgment and exactly one order/line/reservation; no additional send occurred. Normal audited cancellation restored stock to two and identity-guarded cleanup removed only test order #8, its line and linked request/confirmation. Inbox acknowledgment/message history and stock audits retained. Both automatic confirmations and acknowledgments are active. New-order acknowledgment is live-tested; combined-order totals/free delivery/fractional PKR and failure cases were verified on isolated fixtures. Earlier acknowledgment-not-implemented/deployment-pending notes below are historical.


December 7 automatic acknowledgment implementation: new WHATSAPP_ACK_ENABLED switch (default off) requires direct Meta and enabled inbox. Approval accepts an optional in-transaction callback; for a new customer button confirmation, it saves an immutable inbox cod_ack message containing the order number, total, books/delivery breakdown and pay-on-delivery wording, and links its ID from cod_whatsapp. Amendments use the combined order total including recalculated shipping. Message and reservation/order commit or roll back together; already-approved historical requests create no new acknowledgment. Exact triggering inbox message ID is recorded in reply_to. After commit, queued-to-sending row locking permits one transport attempt. Normal callback retries can recover a committed queued row; a sending/unknown/failed acknowledgment is never resent automatically. Shared inbox transport/status callbacks preserve fast delivery status and display the acknowledgment in admin. Expired 24-hour reply window, daily 50-attempt budget or closed order suppress queued sends with visible not_sent state. Failed stock/price approval sends no success acknowledgment and stays needs_review. One template plus one acknowledgment consumes two attempts from the same application daily budget. Manual admin approvals and retained YCloud mode do not auto-acknowledge. No background sender/guaranteed delivery is claimed. Isolated new/amended/fractional-price/replay/failure/window/budget/cancelled-order tests and restore with acknowledgment foreign keys pass. Migration 0021_cod_acknowledgment.sql applied; original messages and business records retained matching checksums. Code not yet deployed or enabled; no live acknowledgment test has been sent.


December 7 automatic WhatsApp COD live acceptance complete: operator enabled production WHATSAPP_COD_ENABLED=true while retaining the inbox. One explicitly authorized test checkout to the operator test number used listing #19 East of Eden, one copy, Rs 3,250 and a NOT A CUSTOMER / DO NOT SHIP address. Request A5C8D850F3A1 template delivery was confirmed; the operator tapped Confirm order and production created unfulfilled COD order #7 with one line/one reserved copy (stock 2 to 1). An identical public checkout retry reused the same request and WhatsApp message ID. Two controlled signed webhook replays using the original inbound ID, sender and outbound context caused no extra order/line/stock change; these were synthetic callback replays, not additional Meta deliveries. Normal audited cancellation restored stock to two, then identity-guarded cleanup removed only test order #7, its line and linked request/confirmation. Test message and stock audit history retained; no additional WhatsApp messages sent. Production automatic confirmations are now active. Automatic order acknowledgment/final-total follow-up is still not implemented. Local private acceptance report records the checks. This completes template/automatic confirmation/live stock-and-replay acceptance; earlier pending notes below are historical.


December 7 automatic COD acceptance preparation: Meta recheck confirms approved folio_cod_confirm/en Utility, verified CLOUD_API phone 1388064411067646, correct app subscription and active messages callback. Operator explicitly approved a single test message to the prior test number ending 3536. Readiness found old unfulfilled order #2, so no message was sent. Operator then authorized cancelling it and purging all earlier orders. Created encrypted backup folio-2026-12-07T07-25-19.814Z-35ffcc.foliobackup and passed isolated restore of 22 tables/181 rows/7 photos/7 objects/7 sequences. Transaction compared order/request/line/return/checkout records to that backup, used normal audited cancellation for order #2 (two copies restored), and purged orders #1-3 and linked earlier requests/lines. Delivered/settled #1 and already-cancelled #3 did not restore stock. Original inventory changed only by the two expected restored copies; inbox and stock audit history retained. Prepared one controlled checkout for listing #19 East of Eden, quantity one, initial stock two, total Rs 3,250, clearly marked NOT A CUSTOMER/DO NOT SHIP. No test checkout/message has been submitted yet; activation requires operator WSL execution because agent WSL access is denied. Future confirmation must create only one order/stock reservation, then cancellation must restore the test copy.


December 4 inbox attention live acceptance complete: deployed Cloudflare version 8ba3d6f9-b5c1-4d96-8974-96c232a862e0 from release-inbox-attention-20261204-EBxaXI. Production release checks passed storefront/database, admin protection, R2 checksums, cash controls and attention UI markers. Operator screenshots verified profile name plus unread and Needs reply badges; opening and marking handled cleared them; a subsequent customer message restored both indicators. This completes the live attention-state acceptance. Existing inbox remains enabled and automatic checkout confirmation remains disabled pending template approval and controlled stock/replay acceptance. Earlier attention deployment/visual-acceptance pending notes below are historical.


December 4 inbox attention release ready: applied only 0020_inbox_attention.sql after verifying the migration ledger. Original message columns and existing books, editions, photos, orders, stock audits, COD requests and confirmation records retained matching checksums. Isolated attention tests, inbox send/reception tests, encrypted backup restore, lint and project typecheck pass. Prepared secret-free checksummed release and verification of deployed unread/needs-reply/handled controls. Operator must run the WSL deployment because agent WSL access is denied. Production still serves the previous inbox UI until deployment; no message was sent and no read/handled state was changed on real conversations by this agent. Visual/live attention acceptance remains pending.


December 4 inbox attention implementation: migration 0020 adds nullable read_at, handled_at and contact_name plus reply_to JSON IDs defaulting to an empty array. Unread means an incoming message has not been explicitly acknowledged as displayed; GETs never mutate state. Admin read/handled POSTs are same-origin authenticated and apply only exact displayed incoming IDs within the configured shop/customer. This state is shared by the shop admin, not individual browser sessions. Needs reply is independent of reading: explicit handling or an accepted/sent/delivered/read reply covering that incoming ID suppresses attention; failed/unknown sends do not. Replies include IDs from the displayed conversation, so concurrent unseen messages remain outstanding. Older clients send without reply_to and conservatively leave needs-reply indicators outstanding. Existing historical messages become unread/unhandled initially; no heuristic backfill clears them. New matching webhook contact profile names are shown when supplied; existing conversations remain phone-only until new metadata arrives. Added All/Unread/Needs reply filters before the 50-conversation limit, unread counts for the displayed list and Mark handled. No background polling, notification automation, WhatsApp read receipts or automatic messages were added. Isolated race/replay/failure/filter/auth tests pass; production migration/deployment pending.


December 4 live inbox acceptance: operator deployed release 05a69cc8-5c26-4e04-8a89-e5c787191a94 from /home/saad/folio-cloud-build/release-whatsapp-inbox-20261204-6V8hzd. Release checks passed storefront/database read, admin protection, original R2 image checksums, cash controls, inbox UI asset markers and protected inbox endpoint. Operator successfully uploaded WHATSAPP_INBOX_ENABLED=true and WHATSAPP_COD_ENABLED=false. Screenshot confirms a live incoming conversation in admin; operator then confirmed the manual reply arrived on the test phone. Basic incoming-text and outgoing-reply acceptance is complete. Template folio_cod_confirm/en was still PENDING on the latest authenticated check. Remaining: template approval and controlled automatic checkout confirmation/stock/replay acceptance. Attachments are placeholders; template restart from inbox, phone-hidden username-only senders, unread indicators and automated confirmation acknowledgments remain outside the current inbox implementation. No Git commit implies activation of automatic checkout messages. Earlier inbox-not-deployed/acceptance-pending entries below are historical.


December 4 inbox release preparation completed: lint and TypeScript checks passed; isolated inbox tests cover auth/origin, signature/receiver scope, duplicate/old/future callbacks, reply window, persistent send claims, transport ambiguity, fast/out-of-order delivery status, shared budget and pagination. Existing COD regression tests and encrypted backup/restore with a synthetic inbox row passed. Applied only 0019_whatsapp_inbox.sql after confirming it was the sole pending migration; existing books, editions, photos, orders, lines, stock history, COD requests and COD WhatsApp records retained matching checksums. Production inbox is still disabled pending operator deployment. Prepared checksummed source archive, deployment verification of protected API/admin controls and activation of WHATSAPP_INBOX_ENABLED=true with WHATSAPP_COD_ENABLED=false. Agent WSL access is denied, so operator executes the prepared deployment command. Real inbox delivery/reply and visual acceptance remain pending; no real messages sent. Template folio_cod_confirm/en remains PENDING.


December 4 admin inbox implementation: added authenticated /api/admin/whatsapp/inbox and the admin WhatsApp inbox panel, plus additive migration 0019_whatsapp_inbox.sql. WHATSAPP_INBOX_ENABLED is independent of WHATSAPP_COD_ENABLED and defaults off. Signed Meta callbacks scoped to the configured shop store incoming text/button replies with provider-ID deduplication; unsupported media is a placeholder, no downloads or full webhook payload retention. Reaction/system messages and phone-hidden username-only senders are not supported in this first version. Reply eligibility uses the newest provider timestamp plus 24 hours (old retries cannot extend it); server rechecks at send time. UUID claims make same-request replies idempotent, transport uncertainty is never retried automatically, signed status callbacks can recover an ambiguous send, and states cannot regress after delivery/read. Inbox and COD sends share the 50-attempt UTC daily application budget; manual replies also have a per-phone minute limit. List is bounded to 50 conversations with phone search, history paginates 60 messages, and matching recent COD/order details are read only. Existing admin session and same-origin protections apply; no public inbox endpoint or auto-reply. Message bodies are stored in Neon and included in encrypted application backups; no automatic retention/deletion policy has been introduced. Visual preview via Chrome timed out; visual acceptance remains pending. Source is not yet deployed or enabled.


December 4 deployed schema status: operator deployed disabled Meta release abe60755-ae99-4d7f-9198-0943053530b0 from /home/saad/folio-cloud-build/release-whatsapp-meta-20261204-7Ypofy. Release checks passed storefront/database read, admin protection, original R2 photo checksums and cash controls; one storefront response took 6.1 seconds, not a demonstrated persistent fault. Read-only database ledger showed only 0018_cod_whatsapp.sql pending. Applied that additive migration through the transactional migration runner; before/after checksums for books, editions, photos, orders, order items, stock movements and COD requests matched. No messages, orders or stock changes occurred. Template folio_cod_confirm/en remains PENDING on the latest authenticated check. Automatic messaging stays disabled. Remaining: template approval, controlled live activation/confirmation/replay test and customer inbox/reply route; business verification remains Unverified. Earlier missing-deployment/schema notes are historical.


December 4 activation preparation: the operator uploaded all eight direct Meta settings to Cloudflare with WHATSAPP_COD_ENABLED=false. Production verification challenge returns the exact challenge with HTTP 200; signed empty callbacks return HTTP 200. App 29070768825916637 has the correct active callback and messages field. Token introspection confirms a valid SYSTEM_USER token for that app, required WhatsApp scopes and no scheduled expiry. Subscribed Folio messaging account 1134730409199370 to this app via Graph, then independently retrieved the subscription successfully. Utility template folio_cod_confirm/en remains PENDING. Typecheck and isolated direct-COD confirmation/replay tests pass. Prepared a secret-free, checksummed disabled release archive and WSL deploy command for December 4; operator execution, migration 0018, approval and live acceptance remain pending. No customer messages, orders or stock changes occurred. This supersedes earlier missing-secret/subscription notes.


December 4, 2026 direct Meta setup: operator reports disconnecting YCloud, deleting the empty phone-app account, verifying and registering the existing shop number, and adding billing. Screenshots show Folio messaging account 1134730409199370 owned by Folio - test, with account status Approved and business verification Unverified. Read-only authenticated Graph requests returned HTTP 200: phone ID 1388064411067646 matches +923255539117, code_verification_status VERIFIED and platform_type CLOUD_API. The account template list is empty. Local Meta access token and app secret are present; a webhook verification token was generated privately. Credential presence is not proof that the app secret or live webhook subscription matches. Automatic messaging remains disabled. No messages, orders or stock changes were made. Remaining: approved utility template, destination-app/token permissions and expiry validation, production secrets/callback deployment and subscription, migration 0018, controlled acceptance, and a customer inbox/reply route. This supersedes earlier retained-YCloud/no-account-move status notes.


December 3 deployment direction: operator chose direct Meta API-only using the existing shop number ending 9117. Prepare WHATSAPP_PROVIDER=meta, WHATSAPP_COD_ENABLED=false locally; production and current YCloud coexistence remain unchanged until destination registration is ready. Existing direct Meta sender and signed callback share durable consent/request and idempotent stock approval with the retained YCloud adapter. Destination account/token/template and an API-only customer inbox/reply interface still require setup/work. Account migration cannot be achieved by changing the provider flag; no number disconnection, app-account deletion or production activation has occurred. See [transition steps](whatsapp-live.md).

December 2 YCloud provider selected: WHATSAPP_PROVIDER=ycloud uses fixed YCloud sendDirectly with X-API-Key and a dedicated `/api/webhooks/ycloud` receiver using YCLOUD_WEBHOOK_SECRET; Meta test/production credentials are separate. Existing cod_whatsapp.phone_number_id namespaces YCloud records as ycloud:<shop-number>, preventing mixed-provider context matching. Status updates translate external request reference and WhatsApp wamid into shared state/approval processing; YCloud internal message IDs never authorize confirmations. Receiver verifies timestamp/raw bytes, scopes shop/sender/context and commits before acknowledgment; transient or unresolved fast-context failures return 503 for retry. Existing request/stock transactions provide replay protection. A background queue is not implemented. Code is locally tested; account onboarding, credentials, approved template and production activation remain pending. See [setup](whatsapp-live.md).

December 2 shop-initiated COD implementation: optional WHATSAPP_COD_ENABLED switches checkout from manual wa.me to a server-held direct Meta sender. Migration 0018 adds cod_whatsapp with consent/version, immutable checkout fingerprint/key, receiving phone ID, template, outbound ID, delivery and confirmation states. A durable pre-send claim prevents repeat sends after uncertain transport results. Signed callbacks scope phone ID, sender, reference and original context before invoking existing idempotent approval/stock reservation. Browser status polling continues cart cleanup; failures stay for manual review. Production remains on manual mode pending coexistence onboarding, template approval, migration and acceptance. Operator requires phone-app preservation; any selected provider needs an authenticated adapter, not reused direct-Meta credentials. Details: [live WhatsApp setup](whatsapp-live.md).

December 2 shop contact activated in production: operator output confirms successful upload of COD_WHATSAPP_NUMBER to Worker folio through the prepared Linux script. Storefront/database checks returned HTTP 200 and unauthenticated admin protection returned HTTP 401. This completes the contact-setting update for the existing manual WhatsApp checkout handoff; no checkout request, order, stock change or message was created during validation, and no end-to-end checkout handoff was tested. Phone-app coexistence eligibility, Cloud API onboarding, utility-template approval and automated confirmation/reply implementation remain pending. This supersedes contact-update-pending notes below.

December 2 WhatsApp contact configuration: operator supplied a dedicated number already registered in the WhatsApp Business phone app. Saved and validated local COD_WHATSAPP_NUMBER; Cloudflare secret update is pending in the operator's authenticated Linux session because Windows Wrangler here is unauthenticated. No checkout/message/order was created for validation. The existing manual checkout handoff can use this contact setting; Cloud API coexistence and automated confirmation/reply integration are separate pending work, not enabled by a phone-app registration or contact-number change.

November 27 operator scope decision: defer further OCR tuning and benchmark/live-acceptance follow-ups unless a practical need arises. These are optional future enhancements, not active project requirements or completion blockers. Preserve the current mobile OCR, contrast review fallback, manual title/author correction and barcode flow; no services or features were disabled. Do not resume proactive OCR investigation or request test uploads without a new need/operator request.

November 27 receipt-format production deployment complete: operator output from /home/saad/folio-cloud-build/release-cash-receipt-20261127-vJImZK/deploy.log confirms storefront HTTP 200, database availability HTTP 200, unauthenticated admin protection HTTP 401, unchanged Little Prince/Odyssey R2 image checksums and deployed admin assets containing explicit PKR fractional precision with cash controls preserved. This completes deployment of the receipt display correction from commit 93f8ef6. No Worker version ID was supplied, and no authenticated production cash write was performed by these checks. This supersedes deployment-pending notes below.

November 27 receipt-format release handoff: prepared the dedicated .folio-cloudflare/deploy-cash-receipt.sh launcher and verifier for release-cash-receipt-20261127.tar.gz. It builds the source snapshot on Linux, retains the private PHOTO_BUCKET binding, runs production rendering/database/auth checks and existing photo checksums, and checks deployed admin assets for explicit PKR fractional precision. No secrets/runtime data are included. This agent's direct WSL probe returned Wsl/E_ACCESSDENIED; the final Linux build/deploy must run in the operator's PowerShell session. This preparation is not a production deployment or authenticated production cash-write claim.

November 27 cash GUI acceptance completed on an isolated synthetic fixture: Chrome used the actual CodOrders/CodCashPanel components and real cash GET/POST route handlers against in-memory PGlite. The fixture removed DATABASE_URL, supplied only ephemeral test authentication server-side, rejected non-cash writes and blocked external fetches; no production credentials or data were used. Browser rejected Rs 3,249.99 collection for a Rs 3,250 total, accepted the exact total, exposed payout entry, saved Rs 3,000.25 with GUI-SYNTHETIC-20261127, removed the settled order from the active queue and recovered the receipt by order number after page reload. Private database verification confirmed 300025 minor units, paid/collected state, stock 7 and only the original receipt stock movement. The browser exposed PKR currency-default rounding (3,000.25 displayed as 3,000; 249.75 as 250). Updated shared formatPrice to explicitly retain two fractional digits for non-whole PKR amounts and omit them for whole rupees; other currencies keep their existing formatting. Cash receipt and currency regression tests, typecheck and targeted lint pass. A newly seeded settled fixture verified corrected browser text Rs 3,000.25 and Rs 249.75; this second check is display validation, not another cash submission. Test tabs/server closed; original abandoned fixture process was also stopped after a resume timeout. No live order, stock or money changed. Production currency-format deployment is pending; authenticated production cash writes remain untested.

November 27 approved contrast fallback integrated locally: the photo retention/review path now calls findCoverReviewSuggestions. Existing suggestions always return first without any contrast preparation, health call or inference. Only an empty result with mobile mode enabled can enter one normalized green-channel detection and unchanged-word adjacent-row composition. Health, preprocessing, scan and remaining catalog lookup share a six-second additional deadline; offline/busy workers, errors and timeout retain the barcode/manual path, and late work cannot start another lookup. A process-local guard prevents concurrent contrast scans. Original uploaded bytes remain the artwork-comparison input; automatic recognition, ISBN assignment, quantity and confirmation are unchanged. Work-only proposals use the existing unmatched-artwork warning, separate preview/confirm/cancel, unlinked ISBN and no copied edition/artwork metadata. Ordering, disabled/offline/busy mode, deadline/late-result and concurrency tests pass, as do automatic mobile-import, suggestion/stock confirmation regressions, typecheck and lint. Read-only actual-helper verification using saved three-stage OCR returned Catcher as title-author-only review (~8.0 seconds including initial suggestion lookup) and retained Kafka's existing artwork-backed proposal (~6.0 seconds). This is not a fresh full OCR/Discord import acceptance test. Local dev photo route recompiled and GET returned 405 without any photo submission; Gateway unchanged, no Cloudflare deployment needed. No real messages, uploads or inventory writes occurred.

November 27 full contrast/multiline experiment completed on all 28 frozen photos: 56 fresh local mobile detections compare same-size RGB control with normalized green channel. Experimental adjacent-row composition joins only unchanged text from at most three aligned, nearby, similarly sized rows at confidence >=85; it does not repair spelling, split fused author initials or expand author names. Captured rows tested against other labelled works produced zero cross-work false evidence, and synthetic negatives reject missing/changed numbers, extra title words, weak/distant/misaligned rows and incompatible/fused author evidence. Green plus multiline composition recovers vintage Catcher as an exact title/author review proposal; neither change alone supplied exact work evidence for that case. Combining all added OCR before existing search lost Kafka's earlier proposal despite successful catalog responses. Therefore reject wholesale replacement: the follow-up comparison keeps existing proposals first and invokes experimental review only after no existing proposal. That evaluation preserves six existing review cases, adds one correct Catcher proposal, and leaves Mockingbird and handheld Fahrenheit unresolved, with zero returned mismatches. Nineteen earlier automatic paths are preserved by stage ordering, not freshly remeasured as automatic imports. Baseline/experimental catalog calls occur at different times, not frozen-response replay; this is a curated development corpus, not general accuracy. Median control preprocessing+inference was 1390 ms; additional green preprocessing+inference was 1409 ms, excluding startup/catalog/end-to-end latency. Experimental scripts are not imported by the bot; no runtime policy activation, stock change or Discord message occurred. Reports: .folio-ocr/contrast-benchmark.json and contrast-policy-check.json. Typecheck, targeted lint, suggestion regressions and experimental negative tests pass. Next: integrate only as a bounded fallback after existing suggestions if adopted, retain confirmation/edition uncertainty, and verify runtime deadline and stock safeguards.

November 27 remaining-cover investigation: ran twelve read-only mobile OCR probes on the three saved unresolved photos (original at a bounded size, normalized green channel, and +/-12-degree rotations). Mockingbird still misses Harper Lee and reads Mockinghird/Mockingbhird; handheld Fahrenheit remains FAHRENNEIT/FAHRENWEIT/FAHRENNET. Green-channel Catcher recovers the CATCHER and in the RYE at about 99.7% confidence each, but fuses the fresh author as J. DSALINGER. A live-catalog review replay combining this probe with saved OCR returned no suggestions. Current exact work-review matching also cannot combine two multiword title lines; this is a targeted follow-up opportunity, not evidence to relax spelling/author requirements. All three cases remain unresolved in the active policy. No production OCR/matcher change was activated, uploads replayed, messages sent or stock changed. Private reports: .folio-ocr/hard-cover-probes.json and hard-cover-green-review.json. Before adoption, evaluate generic color preprocessing and multirow phrase handling across the full corpus with negative/ambiguous cases and timing.

November 27 authenticated Chrome cash-panel review: operator unlocked production admin. Expanded order #2 without submitting any action; its awaiting-packing state shows Cash due on delivery and no collection/payout form, as intended before delivery. No eligible delivered order was available in the active queue, so live collection/payout form interaction and persistence are not claimed. Fresh isolated cash regression passed delivered collection, collected/payout and settled receipt rendering, validation/auth/stale snapshots/replay/concurrency and unchanged stock. No production order, cash or inventory write occurred. Keep full browser acceptance on a synthetic delivered fixture as a follow-up.

November 27 runtime verification: shut down only the owned loopback OCR worker; the existing supervisor reloaded the updated bridge automatically. New log reports Mobile OCR ready after 34,759 ms. One OCR restart is the deliberate reload; API and bot restart counts remain zero. This verifies activation and normal cached startup, not a reproduction of the older slow-load condition or long-term stability. No image inference, Discord message, database or inventory write was used.

November 27 OCR restart investigation: repeated November 26 exits occurred about 90–96 seconds after launch, with logs ending during cached detector initialization and no Python traceback. This matches the bridge's former 90-second startup watchdog; the underlying slow initialization cause is unproven. Increased only model startup allowance to 180 seconds, retained the 27-second bridge/25-second Python inference bounds and supervisor heartbeat checks, and added startup-duration plus distinct timeout/process-exit/pipe/protocol diagnostics. Intentional shutdown now clears its startup timer, and late ready messages cannot revive a stopped backend. Simulated lifecycle tests cover slow startup, bounded hangs, shutdown, crashes and inference timing; local OCR/service regressions, typecheck and lint pass. Live worker reload/readiness verification is recorded separately.

## Text-only work review (November 27, 2026)

November 27 safe Fahrenheit review check: added a deterministic isolated test that enters the fallback with controlled title/author evidence and mismatched artwork, rather than sending a normal upload that can automatically import. The real inventory API preview and Discord embed builder show the unmatched-artwork warning. Preview, cancellation and a stale confirmation leave every listing and stock-audit row unchanged. The full cover-suggestion suite passes with network disabled. This verifies API/UI payload behavior, not Discord client rendering or live button delivery; that live acceptance remains separate.

November 27 live test exception: the worn Fahrenheit benchmark upload took automatic recognition and created draft #129 with one copy; it did not exercise title/author-only review. Saved-OCR replay does not guarantee the same branch under fresh OCR/catalog responses. Verified the actual Discord attachment against the saved photo, source import command, creation time, single receipt and absence of order lines. Corrected only the benchmark copy from one to zero through the audited admin adjustment path, preserving the draft, photo and receipt. Transaction checksums confirmed all other table rows unchanged. No upload replay or bot message was sent. Live fallback preview/cancel acceptance remains open; prepare a review-only test before another benchmark upload.

Service reload subsequently completed through the operator's local:up. Independent supervisor status confirms API/bot/OCR ready, degraded=false and modelLoads=1 with zero restarts in the new session. Updated Gateway UI is loaded; real Discord text-only preview/cancel acceptance remains separate from the isolated tests and saved-photo replay. No real stock import was used for this readiness check.

After operator approval, unresolved scans can offer a title/author-only review without similar artwork. Eligibility requires confidence >=85, bounded visible text height, an exact complete title phrase including numeric tokens, and exact full author or explicitly visible initials. Only adjacent observed words may be joined; missing words, OCR typos and author aliases are not guessed. Independent title evidence and existing visible-initial checks still apply. Candidates use the existing trusted-source allowlist, overall suggestion deadline and at-most-three choices. Matched artwork proposals take precedence for the same work; text-only choices may survive an image-read failure but never a missing catalog match.

The persisted choice carries title-author-only evidence and no ISBN/publisher inference. Both public suggestion and private preview warn that catalog artwork is unmatched and the edition unverified; the catalog image is illustrative. Final confirmation reuses the separate manual-draft path and retains the uploaded photo. The catalog cover is never set as primary and work-only candidates are filtered out at storeEditionCandidates, preventing an admin edition proposal from accidentally adopting them. Owner/channel, original expiry, edit/cancel invalidation and one-time stock claims remain unchanged. No schema migration or Cloudflare release is required. Gateway reload is needed for the updated embed warning; agent stop succeeded but scheduled-task startup failed, leaving operator local:up acceptance pending.

Isolated confirmation/replay tests and edition/manual/retained-photo regressions pass. Saved-OCR/live-catalog replay preserves nineteen earlier automatic paths and produces six correct review cases, leaving three unresolved. The added case is worn Fahrenheit 451 with a correct work-only suggestion; this is not fresh OCR inference or automatic identification. Weak/missing author text and misspelled/incomplete title readings remain manual/barcode cases.

## Open Library cover transport correction (November 27, 2026)

The cover-specific reader follows at most three redirects from an exact Open Library cover-ID URL. Destinations must be HTTPS Internet Archive current l_covers or legacy olcovers paths derived from that same ID, or matching iaNNNNNN.us.archive.org view_archive image requests. Arbitrary hosts, credentials/ports/fragments, mismatched image/archive identities, unexpected queries, redirect loops and non-image responses are rejected. Reads remain bounded to 2 MB and the original caller's deadline. General metadata fetches retain redirect rejection. This repairs actual 302 cover downloads for both publisher lookup and review suggestions without loosening identity/artwork thresholds. Regression tests use the observed current and legacy chains; actual downloads also passed. Newly reachable Kafka work artwork prompted suppression of unsupported catalog-title expansions by token containment, including rearranged titles; visible distinguishing title words preserve alternatives. Saved-OCR replay still gives nineteen preserved automatic paths, five correct review cases and four unresolved photos; alternate artwork coverage is not automatic recognition evidence. See [Open Library cover API](https://openlibrary.org/dev/docs/api/covers).

## Backup retention preview (November 26, 2026)

Operator subsequently approved the eight local removals. Preflight verified all candidate/retained hashes, sizes and directory boundaries; only the approved archive files were removed, preserving five daily points, protected reference/download files and verification sidecars. A private cleanup receipt records the exact removed hashes. No remote objects changed and the planner remains non-destructive.

`backup:retention` provides a local-only review manifest: latest per seven available Toronto backup dates plus four additional older Monday-start weeks, preserving gaps/the latest point rather than expiring everything by age. Authenticated snapshot timestamps drive selection; unknown/manual names, nonregular/symlink paths, failed integrity checks and missing restore reports are protected. The ignored manifest includes hashes to support a later stale-file check. It cannot delete files or access R2. Tests cover date/DST boundaries, duplicate days, sparse/old history, file integrity and non-destructive scanning. Five currently retained daily points passed fresh isolated restore; eight excess local archives await cleanup approval. The single R2 backup remains unchanged; remote lifecycle automation is not enabled. See [retention details](r2-backups.md#retention-policy).

## Off-device R2 archive upload (November 26, 2026)

Scripted S3 acceptance subsequently passed November 26 after the operator saved separate folio-backups-only credentials. The initial token was revoked and replaced with identical scope after credential-saving confusion; photo access was unchanged. backup:upload verified the 520,479-byte archive locally, uploaded the content-hash object, verified its downloaded SHA-256 and restored twenty tables, 158 rows, six photos/archived objects and seven sequences in isolation. The private success receipt is saved beside the local archive. The original manually uploaded object remains as another copy of that same recovery point. This completes credential/transport activation; no backup scheduling or automatic retention deletion follows.

Live dashboard acceptance completed November 26: folio-backups exists with Standard storage and public access disabled. The 520,479-byte November 26 encrypted archive was uploaded manually, downloaded, matched to the original SHA-256 and restored in isolated PGlite (twenty tables, 158 rows, six photos/archived objects, seven sequences). No key or runtime credentials were uploaded. This validates the first off-device recovery point, separately from the scripted S3 transport; command-line credentials remain unconfigured. No automatic backup schedule or retention deletion was enabled.

The opt-in local `backup:upload` command uses a separate private folio-backups bucket and separate S3 credentials, never a storefront Worker binding. It decrypts/restores the selected encrypted archive before upload, uses an immutable SHA-256 key/conditional PUT, then downloads, compares bytes and performs isolated recovery again before saving a local receipt. The recovery key is never sent. A full bounded bucket listing enforces 1 GB/100 objects; a locked local ledger caps attempted requests at 200 per UTC month. No retries, pruning, background schedule or production restore is introduced. These single-workspace safeguards complement the photo allocation but cannot guarantee account-wide free usage. See [setup and recovery](r2-backups.md). Bucket creation and the first manual remote recovery check are complete as recorded above; separate S3 credentials and live scripted-upload acceptance remain pending. Isolated transport bounds/hash/replay tests, type checking and lint pass.

Dracula review acceptance (November 25): operator screenshots and a read-only database check verify the correct author/artwork warning, private preview and persisted cancellation. No test listing or processed import was created. Cancellation results are now persisted; repeat actions on cancelled cover choices return Cancelled/Stock unchanged, including older cancelled rows without a result, rather than an ambiguous already-handled message. No inventory behavior changes.

## Complementary cover clues and author/artwork proposals (November 25, 2026)

Unresolved-cover search now combines up to four prominent fragments with up to four distinct high-confidence fragments (eight total), preserving small author text while preventing promotional text from occupying all slots. It removes leading attribution labels and may join adjacent high-confidence single-word rows; it never repairs spelling or invents missing words. Readings lookups use these bounded queries. Open Library discovery uses two title/author pairings and at most four author searches (six docs each), with up to three discovered title lookups in Readings. Trusted work artwork URLs may be compared directly, carrying no publication ISBN. Images remain limited to twelve, 2 MB each; the total proposal deadline stays twelve seconds. Completed comparisons are retained if another source stalls.

Normal partial-title/author proposals keep existing review thresholds. A separate author/artwork proposal requires the exact visible full author name (at least two meaningful words) and a tighter grayscale/color distance <=0.12. Its title is explicitly labelled as proposed catalog data, not verified OCR, in both the suggestion and final preview. Visible initials prevent incompatible full authors sharing a surname from being offered. When a stronger same-author base-title match exists, unsupported extended/collection titles are suppressed. All proposals still require the existing private preview and explicit final confirmation, create separate zero-price drafts, keep physical ISBN unlinked and leave stock untouched before confirmation.

The final read-only replay of saved OCR/live catalogs retained the nineteen previous automatic results and four earlier correct review cases, added a correct Dracula review case, and left four photos unresolved. Every returned title/author was checked against its label; no wrong-title proposals remained in that run. This measures suggestion availability on the saved corpus, not a new OCR-engine accuracy claim. Tests cover source restrictions, stronger author-only thresholds, incompatible initials, collection alternatives, slow-source partial results and existing owner/expiry/replay/stock boundaries. Gateway restart and real preview/cancel acceptance remain pending; no storefront deployment is needed.

## Admin COD cash reconciliation (November 25, 2026)

The admin fulfillment page exposes the existing CLI cash workflow in two distinct stages: exact customer cash collection after delivery, then net courier payout to Folio with a statement reference. `cod-cash-panel.tsx` displays separate customer/courier statuses, timestamps, payout receipt and the difference from customer payment (not automatically classified as a fee). Delivered cash-due/paid orders without a remittance remain in the active queue. Settled orders leave that queue and remain available by order number. No courier/bank integration or actual transfer is triggered.

The existing authenticated, same-origin `/api/admin/cod/orders` endpoint accepts collected/remitted actions with a decimal PKR string and the displayed fulfillment/subtotal/total/payment/timestamp snapshot. `parseCodCash` converts decimal text to integer paisa without floating rounding; negative/exponent/excess precision/overflow inputs are rejected. Collection must equal the order total. Payout must be between zero and that total, with a bounded nonempty reference. `recordCodEvent` locks the order and checks stale snapshots. Identical web retries return success without rewriting timestamps; changed payout/reference replays fail. CLI calls retain their existing single-event behavior. Collection records paid/collectedAt; remittance records remittedCents/reference/remittedAt. These fields already exist, so no schema migration is needed; neither action changes inventory. Isolated API/order tests cover authorization, validation, stages, stale edits, concurrent/repeated requests, zero payouts, queue transitions and rendered GUI controls. Production release/operator UI review is pending.

Production release completed November 25 as Worker ff63a5b6-3dd6-4128-bc52-930bf581c50d. Public rendering, availability/database reads and unauthenticated admin rejection passed in the operator's release run. A photo-check connection timeout stopped later verification; independent read-only retries passed both R2 image hashes and deployed admin asset checks for the cash forms. No redeployment or authenticated cash writes were needed. November 26 read-only GUI acceptance verified the active awaiting-packing order has no cash-entry form, while fresh number lookup retrieves the completed delivered order's saved collection, payout, reference and difference without submission controls. Existing records rendered legibly at the narrow browser width. No live write or real-world payment verification was performed.

## Windows lifecycle acceptance (November 25, 2026)

The operator completed the requested sleep/wake test and subsequent Windows restart/sign-in test, running only `npm run local:status` after waiting for automatic startup. Both outputs report API, Discord bot and paddle-mobile OCR ready, degraded=false, one model load and zero API/bot/OCR restarts. Startup and resume readiness acceptance is complete; this supersedes historical pending logon checks below. These status checks do not probe Neon or create an inventory import. Local imports continue to require an awake, connected PC.

## Partial OCR suggestions after unresolved recognition (November 25, 2026)

November 26 candidate-budget refinement: words belonging to a candidate's author cannot also count as independent title evidence (for example, The Stories of Ray Bradbury cannot gain title support solely from Ray Bradbury). Author-only candidates may consume at most three of the existing twelve artwork comparisons, preserving capacity for title-supported results arriving from other catalog queries. Existing review thresholds, explicit confirmation and unlinked-ISBN behavior remain unchanged. Focused isolated tests pass; saved-OCR/live-catalog replay retains nineteen earlier automatic paths and five correct review cases, with four unresolved. Visual inspection of those remaining cases found missing author OCR on Mockingbird and different compared catalog jackets on vintage Catcher and both Fahrenheit photos; this is not proof that matching jackets are unavailable from every source. No new automatic recognition claim or production inventory change follows from this refinement.

The successful mobile → Tesseract → crop identification path is unchanged. Only an unresolved scan supplies accumulated OCR lines to `cover-suggestions.ts`. It selects at most four distinct short fragments with confidence >=70 and nontrivial text height, rejects common promotional/imprint text, searches Readings, and makes two bounded Open Library title/author discovery searches with the two strongest fragments in either order. Discovery supplies catalog titles for additional Readings lookups; it does not verify an author expansion or ISBN. There is no paid API requirement. Source discovery is currently limited to Open Library plus Readings; other stores and weak/absent text remain manual/barcode cases.

Proposals require separate fragments supporting title and author, fixed public catalog/image origins, and the existing review-level spatial grayscale/color comparison. At most twelve candidate images (2 MB each) are compared; at most three proposals are returned, within a 12-second suggestion deadline. Failures fall back to the retained-cover/manual response. This review threshold never becomes automatic work identification. A replay from the existing 28-image corpus preserved nineteen previous automatic successes and produced four correctly labelled suggestions, including Kafka, leaving five unresolved. This used saved OCR and live catalogs, not new engine inference; results are private in `.folio-ocr/suggestions-review.json` and can be repeated with `npx tsx scripts/ocr/review-suggestions.ts`.

`suggested-cover.ts` stores proposals in existing `cover_barcode_choices` JSON with the saved-cover owner/channel/expiry and `manualEntryId`. No schema migration is needed. A Review suggestion button requests a private preview of the saved photo alongside the catalog cover; final confirmation reuses the manual retained-cover claim/import flow. It creates a separate zero-price draft with unlinked ISBN, retained photo and unverified edition proposals, never merging by title or ISBN. Suggestions and previews add no stock. Manual editing cancels old proposals; used/expired covers, wrong owners/channels and replays cannot receive another copy. Local Gateway restart is required for the new button handler; Cloudflare storefront deployment is unaffected because local inventory routes are excluded.

The Gateway reload and real Kafka suggestion/preview/cancel acceptance were verified November 25. The proposed title/author matched, private preview returned HTTP 200 and cancellation persisted without a new draft; existing listings #125/#128 remained at stock 1/0. Whole upload handling took 36.6 seconds including all recognition, catalog and storage stages. Live receiving was deliberately not exercised with an extra test copy; isolated confirmation/concurrency tests cover that path.

## Independent listings with a shared ISBN (November 25, 2026)

An ISBN identifies a publication, not a sellable inventory row. Multiple listings can share a checksum-valid canonical ISBN while each listing ID owns its price, quantity, slug, photos, description and edition review. Migration 0017 removes raw/canonical real-ISBN uniqueness, adds a nonunique canonical lookup index, and retains uniqueness for non-ISBN internal import keys. Physical-copy confirmation and stale-save checks remain required; linking an ISBN never transfers stock, merges metadata or changes another listing.

Migration 0017 is applied on Neon. Before/after checksums for books, edition details, photos, orders, order lines and stock audit rows matched; activation changed only schema/migration history. Operator save/persistence acceptance confirmed listings #125/#128 share ISBN 9780805210552 with separate IDs/slugs and unchanged stock (1/0). Cloudflare Worker version 658f5e01-ca21-4bbd-b91c-d95965e981bc deployed November 25, 2026. Operator release output confirms live admin assets include the shared-ISBN policy and listing IDs; storefront/database checks, admin access protection and existing R2 photo checksums pass. Release verification performed no authenticated admin writes.

ISBN-10 and ISBN-13 aliases return every matching listing. Imports serialize on the canonical ISBN and reject ambiguous automatic receiving. Barcode scans with two to five matches use the existing explicit stock-choice confirmation; larger sets require an ID/slug. A waiting retained cover cannot be silently attached to one of several matches. Text inventory commands and the CLI accept `id:<listing ID>` / `slug:<slug>` and reject ambiguous ISBNs. Admin cards/editors expose listing IDs so identical titles can be distinguished. Cart, checkout, fulfillment, photos and audit remain keyed by listing ID. Manual cover import keys stay unique for replay safety. The Cloudflare build omits local inventory channels; its admin must be redeployed for the revised ISBN-linking policy.

Folio is a Next.js bookstore with a storefront, an inventory console, and cash on delivery checkout. Cloudflare Workers hosts the web app, Neon PostgreSQL stores business data, and the Discord inventory bot and photo OCR run on the operator’s Windows PC.

### Manual identification of retained covers

The operator completed the real manual form/preview/confirmation path for Kafka on November 25. It created a separate draft (#128) with one copy while the original published edition (#125) stayed at one. The accidentally confirmed test copy was subsequently corrected by a guarded 1 → 0 admin adjustment with a recorded reason; the draft and photo/history were retained. Live UI acceptance is therefore verified, without treating this test as an additional physical copy.

The admin's matching Readings proposal is evidence of successful catalog/artwork search after title and author are known, not independent OCR success. The saved-cover proposal endpoint supplies stored book.title/book.author and no OCR clues to lookupPublisherCover, which retrieves candidates and compares artwork. Partial-OCR candidate discovery plus visual review may be a future assisted-identification stage; it must remain separate from automatic ISBN/edition verification.

When automatic recognition fails and the photo is retained, the bot offers a title-and-author modal as an alternative to ISBN scanning. Opening the modal has no database/network delay; submitting it calls the authenticated inventory route with the Discord account/channel and saved-cover ID. The server validates one-line bounded fields and checks that the same account/channel still owns an unexpired waiting cover. It queues only a private preview; stock is untouched until Confirm draft. The original retained quantity and expiry remain authoritative, and the preview includes the saved photo. Editing creates a new confirmation and cancels older pending previews so old buttons cannot apply newly edited text. Private previews use deferred interaction updates; public existing barcode/title confirmations retain their previous reply behavior.

Manual confirmations reuse `cover_barcode_choices` JSON metadata and the established retained-cover claim/promotion/import transaction. `manualEntryId` identifies the source cover, yielding a unique `manual-entry-…` inventory key rather than inferring ISBN or catalog work identity. A confirmed request creates a separate zero-price draft with the canonical saved photo; it never merges by title/author with an existing edition. A matching title/author is flagged in the preview, directing the operator to ISBN entry when receiving into that edition is intended. Public ISBN rendering already shows these manual keys as Not verified. Publisher, translator and edition metadata remain unset. Cancellation adds no stock; expiry retains the existing private-object cleanup. Edits/confirmations share a per-cover advisory lock, and used-cover checks plus existing import source IDs protect concurrent/replayed confirmations. A manual request cannot use Barcode only to bypass its saved-cover confirmation.

No new tables or migration are required. Isolated database/object-store tests exercise owner/channel isolation, validation, preview-only submission, edit invalidation, cancellation/expiry, replay/racing confirmations, retained quantity, existing-edition protection and temporary-versus-permanent photo cleanup. The Discord modal serializer/prefill and authenticated form endpoint are tested without sending messages. The change requires a local bot reload (`npm run local:restart`); operator UI acceptance is pending. A read-only Kafka crop probe still failed the cursive word, so this is an explicit operator correction path rather than a claimed automatic recognition fix.

### Persistent local mobile OCR integration

A fresh operator Discord upload passed the real import path on November 24: mobile-stage match, normal bot reply, one processed attachment, and a persisted Blood Meridian / Cormac McCarthy draft (#127, stock 1) with its uploaded photo referenced in R2. No pending confirmation remained. The API's complete request took 24.7 seconds; that includes catalog, publisher, image storage and database work and is not standalone model inference latency. Verification was read-only and did not replay the upload. This completes initial live mobile-path acceptance for one cover, not general OCR accuracy or fallback coverage. Physical edition verification, price and publication remain operator review steps; Kafka and other unresolved covers still follow the barcode/manual path.

Activation completed on November 24: the operator supplied the final managed-worker PASS after the model smoke checks, and the activation marker plus managed worker ready log at 13:12:21 UTC were independently verified. The earlier degraded/readiness-false status in the command output was a startup snapshot taken before model initialization finished. Mobile-first recognition is now enabled in the managed local API; production Cloudflare hosting was unchanged. A fresh operator Discord cover upload remains the end-to-end acceptance step. Activation itself replayed no photos and changed no stock. Earlier pending-activation notes below are historical.

The corrected real-model smoke check passed in the operator's WSL session. The next activation step exposed a stale supervisor-control endpoint: its owner PID no longer existed and neither the control endpoint nor port 3000 was listening. `local:stop` now handles already-stopped services idempotently, deleting unchanged stale control state only after refusal/missing-file errors and proof the saved PID is dead. It never treats permission denial, a timeout or a live/starting owner as stale. Owner PID/nonce is included in new control records; replacement records are protected from cleanup races. A successful stop also waits until its control and lock state have been released before returning, preventing activation from mistaking an old supervisor's acknowledgement for completed shutdown. The actual stale record was recovered without terminating processes. Real model preflight is verified; final managed-worker startup/activation remains pending the operator rerun.

The first operator activation attempt loaded the persistent worker and passed two detector/pipeline scans but rejected the direct-recognition text before enabling the marker. The smoke fixture now gives the detector its full canvas and the recognition-only model a tightly cropped line; a geometry regression verifies foreground occupancy rather than claiming model accuracy. Private `ocr-smoke-check.json` stores only synthetic check results and direct-line dimensions/confidence, never uploaded book text. The installed PaddleX flag is `PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK`; correcting it avoids the unnecessary startup host-connectivity check when cached models are used. Actual successful model preflight/activation still requires the operator retry. Failure cleanup was verified: no activation marker or worker state remained.

Mobile-first recognition is implemented behind a local activation marker, `.folio-local/ocr-enabled`. Without the marker, managed services continue using Tesseract. `ocr:enable` first warms an isolated persistent worker, performs repeated synthetic mobile scans and a direct-line scan, checks readiness/one primary model initialization, stops the preflight worker, then restarts the existing local supervisor with mobile enabled. It reuses the isolated WSL Python environment and cached mobile models from the trial. `ocr:check` performs only the smoke check; `ocr:disable` removes the marker and restarts with Tesseract. Activation cannot be completed by this agent because Windows denies WSL execution; actual worker startup and operator acceptance remain pending. No Cloudflare changes are needed for this local service.

The supervisor launches a Node bridge child, which owns one WSL Python process. Python loads the mobile detector/recognizer once, then lazily retains a direct-line recognizer for crop fallback. Model settings match the trial: detector max960, CPU/two threads, batch one, orientation/unwarping off. Node listens only on 127.0.0.1 with an ephemeral port and random bearer token in private runtime state; the API reads that state and validates bounded responses. Requests contain prepared image bytes, never database credentials or catalog access. Python accepts private stdio requests, keeps images in memory and exits on parent-pipe EOF. The bridge admits one job, rejects busy/oversize/unready requests, checks a 27-second response deadline and restarts on worker failure; Python has a 25-second inference watchdog. Tokens and image bodies are not logged. Supervisor heartbeat/restart and model readiness appear in local status/health, with degraded mode retaining Tesseract availability.

`recognizeCover` prepares a maximum-1600px image and runs mobile catalog matching first. A successful match stops the chain. Worker unavailability uses Tesseract; a genuine no-match uses initial+focused Tesseract output, then at most eight crop/line views if mobile was available. A catalog exception does not trigger more OCR in the mobile policy. The whole recognition stage has a 40-second deadline and one-cover admission guard; its late work can only return metadata, never write inventory. The existing route performs authorized stock/title-choice/photo writes only after an accepted result, preserving replay protection and edition isolation. Unresolved/timed-out covers use the existing retention/barcode flow. Barcode scans still precede all cover OCR. The legacy Tesseract-only route retains its existing first-pass/focused catalog retry. Stage/matched status is logged without cover text or image contents.

Production and benchmark share crop preparation/row-order code in `lib/cover-geometry.ts`; all 160 frozen crop hashes matched after extraction. HTTP auth/busy/size/readiness tests, policy early-exit/outage/cancellation tests, and an isolated mobile HTTP → authenticated import → persisted draft/photo test pass, including duplicate-message and catalog-outage stock protection. Existing photo-import/title-choice and supervisor lifecycle tests pass. These checks validate integration logic; they do not replace actual WSL model smoke testing or fresh Discord acceptance, and do not establish live end-to-end latency.

### Local cover recognition: November 24 correction

The refreshed staged-policy report completed at 11:37 UTC: 19/28 exact title+author matches, zero returned mismatches and no policy catalog outages. It retains all 17 mobile successes, adds Odyssey through Tesseract and Wuthering Heights through crops; uploads 5/6, web photos 12/16, clean covers 2/6. Seventeen cases stop at mobile, one at Tesseract and ten reach crops. Median summed inference cost is 1.730s using cached stage measurements; this excludes model startup, catalog reads and Discord latency and is not a live service benchmark. The all-at-once crop engine remains at 17 exact successes with a noncanonical Odyssey/title mismatch, so it is not a suitable unconditional replacement. Kafka and eight other policy cases remain unresolved. The author-appended Fahrenheit label is fixed by a captured regression, but live candidate ambiguity still gives no match for that geometry case. Future reporting memoizes identical OCR lookups within a run, including misses/outages, to avoid duplicate queries. All integration tests pass in isolation. This establishes a promising policy on the curated development corpus, not a production engine switch. A persistent local mobile worker, bounded fallback execution and explicit operator review still require implementation/acceptance; live bot remains Tesseract.

The initial geometry run completed all 28 cases: row ordering alone remained at 17 correct labels, and combining all crop readings also gave 17, with two returned-label/work-record mismatches. Additional evidence regressed one previously successful Durant cover. Median combined OCR was 3.649s, initialization 15.668s and peak Python RSS 734.6MiB. It recovered Odyssey lettering but selected a noncanonical same-work record after mixing evidence; Kafka's cursive title remains unresolved. These results motivated a benchmark-only staged policy: retain a mobile match, then try Tesseract on no-match, then crop evidence. A catalog exception stops evaluation as an outage instead of triggering more OCR. Expected labels are used only for scoring, never stage selection. The current crop-order correction separates smaller text above a larger title, and the cover formatter now strips an appended verified author only when the remaining edition label exactly equals the canonical work title. Original geometry reports are retained under `*-geometry-initial.json`; the refreshed five-engine policy report is pending. The live OCR engine remains Tesseract.

The next geometry experiment is benchmark-only: generate two overlapping 60%-height photo crops and up to six full-width row crops based on prominent mobile OCR regions, bypassing the detector for the latter with the same English mobile recognizer. Crop selection never reads expected labels; each view has an input hash and original-image transform. Detector-crop boxes map back exactly; direct-line results retain their source-row anchor because recognition alone supplies no geometry. Overlapping regions are grouped only when every member substantially overlaps vertically, then read left-to-right; raw coordinates remain separate. This addresses tall initials and fragmented rows without fuzzy title guessing. Four-engine reporting separates Tesseract, unchanged mobile, mobile with only row ordering, and mobile with crop passes. Crop inference runs on all 28 cases to measure regressions and additional cost; this is not a deployed fallback policy. Outputs use the geometry suffix and retain earlier trials. Live engine remains Tesseract, and runtime measurement awaits operator WSL execution.

The operator completed the controlled server-recognizer comparison on the identical 28-photo manifest. Fresh current-matcher results were 17/28 exact title+author matches for mobile and 17/28 for server recognition, without Paddle catalog outages. Each cohort tied (uploads 4/6, real web photos 11/16, clean covers 2/6), but individual successes changed: server gained two photos and lost two, with fused author tokens causing regressions. Both still fail Kafka and Odyssey. Server additionally selected correct Fahrenheit work OL103123W with an author-appended edition title, recorded as a returned-label mismatch rather than a different-book match. This remains an open formatter regression. Median measured OCR increased 1.274s → 2.431s, startup 13.249s → 16.566s, and peak Python RSS 762.4 → 855.4MiB. Tesseract had 6 correct results and one catalog outage; its two-pass timing is not normal first-pass bot latency. Results support keeping mobile as the leading trial candidate, not activating the heavier model. Text detection/crops and reading order need separate evaluation; the detector did not change in this comparison. These are curated development-set results, not a general accuracy guarantee. Reports: .folio-ocr/comparison-stronger.json and group-summary-stronger.json. No bot engine or production deployment changed.

The next isolated trial changes only PP-OCRv5 mobile English recognition to PP-OCRv5 server recognition; mobile detection remains capped at 960 with batch one and two CPU threads. `ocr:stronger` validates frozen photo hashes and complete saved baselines before invoking WSL, reuses the Python environment and leaves original reports untouched. It measures initialization/peak RSS and records incomplete output before model initialization so startup failures cannot masquerade as a prior success. A separate three-engine report applies the current matcher to saved Tesseract/mobile OCR plus new stronger OCR, with throttled live search/author reads. This provides a controlled recognizer comparison, not a detector improvement or an automatic engine rollout. Execution/results remain pending the operator's WSL-capable terminal.

The subsequent matcher correction separates visible work-title evidence from edition labels. It strips only verified author attributions, known format qualifiers and author-named collection wrappers; arbitrary subtitles/sequels are retained. Anthologies and adaptations require their full identifying labels, and author-only evidence is rejected. Two distinctive words of at least four characters each can now establish a stacked title, still in order and with visible author evidence. Near-equal duplicate records remain ambiguous; dominance requires 2× edition count for the same primary author ID, 3× otherwise. A much weaker abbreviated-author duplicate may be ignored only when its title agrees and the stronger fully supported author contains its non-initial name parts. This does not establish a new author alias.

Captured-response replay improved Paddle matching from 13 to 17 correct among 27 cases with fully recorded requests; Tesseract remains 5/27. Both captured-only cohorts have zero returned-title mismatches after the change. One additional case per engine uses a separately labelled Homer author fixture: Odyssey is corrected for Tesseract, while Paddle's Odissey transcription still fails. Seven recorded regression cases plus negative tests cover title labels, translations, collections, adaptations, author identity and ambiguity. `ocr:replay` intercepts every fetch, requires exact recorded queries and labels absent responses; it neither repeats OCR nor mutates inventory. The original measured report is preserved. These are improvements on a curated development set, not held-out OCR accuracy or a live catalog check. Tesseract remains the active engine; no Worker deployment was performed.

The expanded November 24 evaluation covered 28 distinct images / 19 titles. Correct catalog title+author counts were Tesseract 3/6 vs Paddle mobile 4/6 on saved uploads/variants, 1/16 vs 8/16 on real web photos, and 1/6 vs 1/6 on clean covers (5/28 vs 13/28 overall). Each had one returned-label mismatch, with no catalog outages. The mismatches were an illustrated Odyssey label/work and a Dune audiobook edition title; they should not be described as two unrelated-title errors. At least three Paddle no-match cases had complete expected title/author words, demonstrating that catalog matching is a distinct bottleneck. The trial therefore supports continued Paddle evaluation, not automatic activation. Median measured OCR times were 2.611s for always-two-pass Tesseract and 1.274s for Paddle, with 13.249s model initialization separately and 762.4MiB peak Python process RSS. These timings exclude overall Discord/catalog response latency. Detailed reviewed evidence remains in `.folio-ocr/evaluation.txt` and the private JSON outputs. This is a curated development set with repeated titles, not a held-out general accuracy measurement.

The OCR benchmark now distinguishes saved operator photos, real-world web photo candidates, and clean catalog baselines. `ocr:expand` reads listing-photo references and photo bytes without calling inventory routes, tests the saved-photo cohort first, then retrieves a bounded curated web manifest. Photos/labels/source links/contact sheets remain under ignored `.folio-ocr/`. Proposed source labels require visual verification before contributing to verified counts. Duplicate normalized pixels are skipped, repeated books are not treated as independent titles, and groups are reported separately. Validated seed inputs are frozen copies rather than the mutable latest Discord download. Normal catalog requests in the benchmark are throttled to 1.1-second spacing. No photo is uploaded to an OCR provider or published as product artwork by corpus collection.

Catalog tracing explained the trial's Little Prince false match: splitting an edition label at its colon made the visible author name look like an exact title for another book by that author. Cover matching now disallows author-only title evidence, including resolved author aliases. An eponymous title therefore needs other evidence/barcode review rather than author-only automatic identification. OCR merging also compares text spans before replacing a weaker row, so a confident two-letter fragment cannot erase a complete title line. Recorded catalog-response regression tests cover the misleading Letters to Mother record and the correct Little Prince work; these checks do not mutate existing listings.

The first successful mobile Paddle trial completed on November 24: all three images (two books) resolved to the expected title/author, per-image OCR took approximately 1.1–2.3s, and peak Python process RSS was 680.5MiB. Model initialization took 27.016s separately; any production local integration should use a long-running worker. These small-sample observations do not establish general accuracy or end-to-end speed. The same comparison exposed a Tesseract-path Little Prince result named Lettres A Sa Mere despite 100% title/author word coverage. Catalog tracing was added to distinguish recognition evidence from work/edition/title selection errors. No engine switch or inventory mutation is part of this read-only trial.

The OCR replacement trial initially used server models and failed attempting an approximately 9.4GiB allocation on the operator's machine. Its next candidate uses PP-OCRv5 mobile detection/English recognition with a 960-pixel detector maximum side, batch size one and two CPU threads; optional orientation models are disabled. This is an experimental workload reduction, not a measured memory guarantee. The report records exact configuration and completion status, and the comparison rejects partial runs. The normal bot remains on Tesseract pending successful measurement and acceptance.

An independent replacement experiment is available through `npm run ocr:trial`; see `scripts/ocr/README.md`. Windows Node prepares bounded/hash-identified inputs and the Tesseract baseline; an isolated WSL Python 3.12 environment runs pinned PaddleOCR/PaddlePaddle on CPU. The same catalog matcher evaluates both engines without invoking inventory endpoints. Raw OCR, labels, model startup/per-image times and catalog outcomes remain private in `.folio-ocr/`, which is excluded from Git and normal application backups. Benchmark photos persist independently of temporary Discord-cover expiry. Cold-start timing and uncalibrated confidence/word-coverage limitations are reported explicitly. This experiment has no effect on the production Worker or current local bot engine. A broader labelled dataset and operator acceptance are required before an engine migration.

Follow-up verification used the actual Discord attachment, not just the clipboard crop. Tall connected border components are removed from the adaptive mask before row detection, and an additional view isolates dominant-height lettering from small conjunctions and decorative rules. The untouched mixed-size view remains available. Overlapping one-character variants prefer the stronger reading; this does not introduce fuzzy acceptance of catalog titles. Both photo variants passed OCR, and the operator-run read-only diagnostic verified the actual attachment against live Open Library work OL1073943W with Will Durant as author. No import or stock mutation occurred. The sanitized OCR output is a durable test fixture; the attachment and diagnostic report remain private/ignored. Operator acceptance completed November 24 at 02:19 Toronto time: the normal Discord response confirmed one received copy, draft stock 1 and the uploaded cover saved as the second listing photo. This was a normal operator upload, not a diagnostic replay; physical edition review remains separate.

Large serif lettering and long stacked titles need layout recovery before catalog matching. The focused OCR pass now detects text rows from local contrast against a blurred background, reads bounded padded line crops at normal character sizes, and includes a second view for rows mixing small words with large capitals. Existing full-page and fixed-band views remain available for other layouts and cover-edge text. Two concurrent scans, a 15-second hard deadline and a shorter optional-pass budget bound local work. Coordinates are image-relative across passes; stronger overlapping readings replace weak duplicates, without raising confidence in unrelated text.

Catalog queries combine up to eight confident lines and use AND word searches so omitted conjunctions need not defeat discovery. Search discovery alone never verifies a book: a long-title fallback requires at least three distinctive words, all present in order, plus the existing visible-author check. Only exact concatenations of catalog words can repair missing OCR spaces. A work match supplies neither a physical ISBN nor edition artwork. Catalog outages and OCR time limits now have separate bot explanations while retaining the same private-photo expiry and barcode-confirmation workflow.

The reported Durant photo passed real OCR and mocked-catalog regression testing; this does not establish live catalog availability or completed Discord acceptance. Run `npx tsx scripts/test-cover-recognition.ts` for matching safety tests, or append the private photo path to repeat OCR without database writes. These modules run in the local Next development API and reload on the next request; no Worker release or Discord Gateway restart is required. The agent's November 24 external DNS and local-control restrictions prevent independent live acceptance, which was subsequently completed through operator-assisted diagnostics and the normal Discord import recorded above.

```mermaid
flowchart LR
    Browser[Customer or admin browser] --> Worker[Cloudflare Worker]
    Browser --> Assets[Cloudflare static assets]
    Worker --> Neon[Neon PostgreSQL]
    Discord[Discord bot on Windows] --> Local[Local Folio inventory API and OCR]
    Local --> Neon
    Browser --> WhatsApp[WhatsApp chat with Folio]
```

## Frontend and request flow

The local database cache tracks the configured database URL and transport so
a configuration change replaces the previous connection. Failed initialization
can be retried. Neon uses the HTTP Drizzle adapter for ordinary statements and
the serverless adapter with Node `ws` for interactive transactions. The database
object delegates its transaction method to that WebSocket adapter so nested
savepoints and existing callers retain transactional behavior. Database HTTP
uses Undici directly, independently of Next.js rendering fetch hooks. Its transaction
pool allows three connections. This avoids direct
PostgreSQL connection timeouts observed locally and retains transactional
inventory and order operations. Other PostgreSQL hosts use `postgres`. Pools
use a 20-second connection timeout for Neon and 10 seconds for other PostgreSQL
hosts, and close after 20 idle seconds. Catalog page results include their total
count in the same read, with one retry after a failed connection. Empty pages
load a separate count to preserve pagination. Book details and uploaded photo
reads also retry one network failure. SQL validation failures are surfaced
immediately, and writes and transactions are never automatically replayed.
Each database HTTP request has a 10-second deadline so a stalled connection
cannot leave the loading fallback waiting indefinitely.
Development keeps one cart context across hot reloads to preserve the provider
identity used by streamed book controls.

- **Stack.** Next.js 16 App Router, React 19, TypeScript, and Tailwind CSS. The [root layout](../app/layout.tsx) provides the shared header, footer, typography, and cart provider.
- **Storefront.** `/` renders the searchable [catalog](../components/catalog.tsx). `/books/[slug]` reads the current listing from Neon and returns 404 for an unknown or hidden book. The Worker renders these pages on request.
- **Uploaded covers.** Identified front-cover imports save a resized, auto-oriented WebP as the listing's second image; catalog artwork stays first. One photo per listing is referenced atomically with the stock import, including deferred title choices and duplicate deliveries. The original implementation stores base64 in `book_photos`. The November 23 R2 release adds private object references, guarded local uploads, native Worker reads and verified database fallback. Existing originals are preserved. Enable local `PHOTO_STORAGE=r2` only after the new Worker passes deployment checks. The photo endpoint still serves published, priced listings only. See the R2 cutover section for release status and migrations 0014–0015.
- **Cover recognition.** The focused OCR fallback adds single-line reads with horizontal expansion for prominent, condensed lettering and retains individually confident words when surrounding artwork lowers the line score. It combines the initial and focused text so a successful author read is retained. Cover matching can verify an author against alternate names from that same Open Library author record, allowing an English name such as Homer to match the catalog's Greek name. Wrapped title phrases use their largest text height. Duplicate-work comparisons tolerate a leading article while retaining the existing edition-count dominance check. These changes recovered The Odyssey from the November 20 upload.
- **Discord availability.** The local inventory server and the Discord bot must both run for uploads and title buttons to receive replies. The bot sends a typing indicator while processing photos and replies when the inventory connection fails. After an ambiguous timeout, the operator checks stock before submitting a new message because Discord gives each resend a new identifier.
- **Title-button status.** The bot immediately replies with an explicit saving status. Once the API returns a completed title choice, it replaces the original prompt with the result and removes its buttons, then updates the private reply. Updating the public result independently lets the saved outcome remain visible if the private interaction response fails. Discord REST calls use a 10-second timeout and one retry.
- **Cart.** React handles quantity and removal controls. The [cart provider](../components/cart-provider.tsx) keeps cart items in browser `localStorage`. The [cart view](../components/cart-view.tsx) calls `/api/books` for current price and stock.
- **Checkout.** `/api/checkout` creates a pending COD request and returns a prefilled WhatsApp link plus a private status token. The shop reviews the message and approves the request from `/admin`. Approval creates the order and deducts available stock in one database transaction. On return and while visible, the browser checks `/api/checkout/status` and removes only the approved copies it still has in the cart. Pending and closed requests preserve cart quantities. See the [COD implementation](../lib/cod-order.ts) and [cart reconciliation](../components/cart-provider.tsx).
- **Admin.** `/admin` labels the credential **Admin access code**. Production verifies the code set during deployment and checks write requests against the configured HTTPS origin. In development, the local admin code takes priority and the Discord PIN is the fallback. Development uses the incoming host for origin checks because Next.js may normalize the request URL to `localhost` even when the browser uses `127.0.0.1`. The inventory and COD APIs validate the signed, HTTP-only session cookie. See [admin authentication](../lib/admin-auth.ts).
- **WhatsApp test.** The admin sender and private checkout test share the fixed Meta template and configured recipient. The checkout option requires an admin session and matches the entered phone against the server configuration. It validates the cart and uses the database rate limiter to claim one delivery attempt per cart and recipient in a 15-minute window, including during concurrent submissions or an ambiguous network timeout. It creates no order or reservation. Public checkout uses the manual WhatsApp link. The [webhook](../app/api/webhooks/whatsapp/route.ts) verifies Meta’s challenge and callback signatures and logs a generic receipt.
- **Stock history.** The edition editor loads the existing stock movement log from the authenticated [stock history API](../app/api/admin/books/stock/route.ts). Changes to available copies in the editor require a reason. The reason is written in the same transaction as the stock change and recorded by the database trigger.
- **Fulfillment.** The admin COD fulfillment section lists orders awaiting packing, shipment, or delivery. Its [orders API](../app/api/admin/cod/orders/route.ts) and the order CLI use the same transition and cancellation logic. Admin writes compare the displayed order stage and subtotal to current values so a stale view cannot pack or cancel an amended order. Shipping requires tracking. Cancellation before dispatch restores available stock in the same transaction.
- **Returns.** A shipped COD order marked refused stays in the fulfillment list while returning. Recording receipt changes the order stage. The operator then enters inspected, resellable quantities on the order lines. Returned and delivered orders can be reopened by order number. Admin restock retries use the displayed returned quantity to identify the same action, and the server caps cumulative restocking at the quantity ordered.

## Cloudflare hosting

The `folio` Worker serves [the live site](https://folio.saadalik11.workers.dev/). The [Wrangler config](../deploy/cloudflare/wrangler.jsonc) points to `.open-next/worker.js` and binds `.open-next/assets` for static files such as JavaScript, CSS, and fonts. Page rendering and API requests execute in the Worker. Open Library cover images load from their source, with Next.js image optimization disabled in the Cloudflare build.

The [build script](../scripts/build-cloudflare.mjs) stages a fresh copy of the app and runs OpenNext to turn the Next.js output into a Workers bundle. Run `npm run deploy:cloudflare` from the repository root in Ubuntu (WSL) to build and invoke Wrangler from that exact staging directory. Wrangler publishes a Worker version. This release path is currently manual. See [deployment setup](../README.md#cloudflare-workers).

The Worker receives `DATABASE_URL`, `ADMIN_PIN`, `ADMIN_SESSION_SECRET`, and `COD_WHATSAPP_NUMBER` as runtime secrets. Its [database adapter](../deploy/cloudflare/db.ts) uses Drizzle and Neon’s WebSocket driver to support interactive transactions. Database migrations run separately from the Worker deployment. See the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare) and [Neon serverless driver](https://neon.com/docs/serverless/serverless-driver#use-the-driver-over-websockets).

## Application backup and isolated recovery

`scripts/backup.ts` creates encrypted, compressed Folio application bundles using
the existing database transport. Snapshot reads run in one repeatable-read,
read-only transaction and include all public tables, uploaded cover data,
applied migration sources, and sequence state. Each table has a canonical row
checksum. The recovery SQL reconstructs an empty database from those migrations,
loads parent tables before dependent rows with user audit triggers temporarily
disabled, reenables the triggers, and restores sequence values without reusing
numbers consumed by deleted test records. It refuses a nonempty public schema.

Verification reconstructs the original snapshot in fresh in-memory PGlite, checks
full row checksums, columns and sequence values, then tests the photo hydration
statements included in recovery SQL. It never accepts a production restore target.
Referenced and ready R2 objects are archived as encrypted image bytes with their
content-addressed keys, not just URLs. Recovery SQL materializes those bytes into
listing rows and title-choice metadata so recovery does not depend on R2 access.
Backups download objects after the consistent database snapshot; immutable keys
and checksums bind them to that snapshot. R2 usage-budget accounting writes occur
outside the snapshot; business data is read only.
AES-256-GCM authenticates the archive; bad keys and modified ciphertext fail
before any SQL is executed. The key and archives are excluded from Git. SQL
export requires `--allow-plaintext` because the resulting recovery file contains
private customer data. Keep off-device archive and key copies separately.

This provides a recovery path while native PostgreSQL clients are unavailable
on the operator's PC. It covers Folio's migration-managed public schema, not
roles, account configuration, arbitrary extensions, non-public schemas, or
Cloudflare runtime secrets. The exporter refuses source application relations
over 64 MiB and external photo payloads over 64 MiB; total portable archive JSON
is limited to 128 MiB. Use a dedicated object backup before reaching that photo
limit; `pg_dump` alone does not preserve R2 object bytes. Native unpooled `pg_dump`
is the documented path for larger or
independently managed databases. A fresh-target recovery and a verified cutover
are the rollback procedure; the tool does not overwrite production or reverse
individual migrations. Account-specific Neon retention, off-device copies, and
backup scheduling remain operational follow-ups in the backlog.

On November 21, the first live application backup restored successfully into
isolated PGlite: 15 tables, 106 rows, two uploaded photos, and seven sequences
matched. Source Postgres was 18.7 and the restore engine was 18.6. The exact
generated recovery SQL was reverified against the saved encrypted archive after
implementation. No plaintext recovery file was exported and production was
read only. Tests also cover authenticated encryption failure, nonempty-target
refusal, pending-migration exclusion, schema drift, and sequence gaps. The
archive and local key still need separate off-device storage, and the Neon
project's configured history window has not been inspected. A daily reminder
was subsequently configured for 9 PM America/Toronto, prompting the operator
to run the backup command manually. It does not execute backups or resume
other paused backlog work. Off-device storage remains deferred.

## Design decisions

| Decision | Reason and operational effect |
| --- | --- |
| Run Next.js and the API in one Worker | The storefront and admin share a deployment, origin, and API. |
| Use Neon as the shared database | The Worker and local inventory API see the same listings, stock, and orders. Stock reservations and order creation use a transaction. |
| Keep Discord and OCR local | The storefront and admin can operate while the PC is off. Discord imports require both the local bot and the inventory API to be running. The Worker build excludes the Discord, SMS, Telegram, and legacy Stripe routes. |
| Track stock per listing and confirm ambiguous matches | Stock commands resolve the listing by ISBN, explicit `slug:`, or an unambiguous match. Discord asks the operator to confirm an edition when listings share a title. Barcode commands use the scanned ISBN. Stock changes continue to be recorded by the database audit trigger. |
| Share the listing price limit between admin and Discord | Both paths use the same Rs 1,000,000 maximum in [store policy](../lib/store-policy.ts) and accept up to two decimal places. |
| Disable Cache Components and partial prefetching in both builds | Database-backed pages use request-time rendering locally and in production, avoiding staged rendering that can leave the catalog fallback unresolved. Book pages resolve the slug before returning a listing or 404. |
| Use manual WhatsApp confirmation | The customer sends a prefilled reference, and the shop verifies the sender and approves in admin. The handoff uses a link and the operator confirms the order manually. |
| Reconcile the cart after server approval | Browser storage tracks the submitted copy IDs and a signed status token. The WhatsApp message carries the reference alone. The status endpoint returns only the request state, so an unsent message, expiration, or quantities added later cannot clear the cart. Rotating the signing secret invalidates previously issued status tokens. |
| Add verified follow-ups to the existing unshipped COD order | Matching name and address keep the fulfillment destination consistent. Approval reserves the added stock and recalculates one shipping fee in the same transaction. A packed order returns to the packing queue. Follow-up references remain linked to the order after request cleanup so status checks and approval retries resolve correctly. |
| Offer COD nationwide in Pakistan without the Rs 5,000 order cap | The customer enters a city or town and a Pakistani mobile number. The operator reviews the address during WhatsApp approval. Rs 5,000 is the free-shipping threshold. The server guards against amounts that overflow the database's integer columns. |

## Keeping this knowledge base current

### R2 billing controls

The operator activated R2 and configured account-wide $1 warning and $5 urgent
budget email alerts on November 23, alongside Cloudflare's auto-created $10 alert.
The screenshot shows one recipient each and zero spend, but labels the period
Dec 2026; billing-period coverage and email delivery remain unverified. These
alerts do not stop R2 usage or cap its bill, and are separate from free-tier
resource thresholds. The copy and reference preparation status is recorded below.

### R2 photo copy stage (November 23)

The destination is the private Standard-class bucket `folio-photos`. The operator
created it and configured bucket-scoped credentials in ignored local settings.
An encrypted pre-migration backup created at 12:15 UTC on November 23 passed its
isolated restore check: 16 tables, 113 rows, two photos and seven sequences.
Migration 0014 was then applied to the shared database. Both listing photos
(two unique objects, 184,618 bytes total) were copied and downloaded for SHA-256
verification. A separate `--verify` run passed for both reserved objects.
Before/after record counts and checksums confirmed the original books, orders,
order lines, returns, uploaded photos and stock history unchanged. No Neon
photo bytes were deleted; Worker serving and inventory imports still use Neon.

`npm run photos:migrate -- --plan` reads the saved listing photos without writing.
The November 23 plan found two unique photos totaling 184,618 decoded bytes.
With bucket-scoped Object Read & Write credentials in local environment variables
and migration 0014 applied, `--copy` reserves capacity, copies sequentially, and verifies each downloaded copy
by SHA-256. It never removes or changes the original `book_photos` rows.
`--verify` checks all reserved objects, including uncertain prior uploads.
The existing storefront URL and authenticated local import continue using Neon.
The R2-enabled Worker release and local import activation status are recorded below.
Neon original reclamation and historical title-choice cleanup remain pending until
production serving and a new upload are verified.

The fixed copy policy is 512 KiB per optimized WebP, 8,000,000,000 total tracked
bytes, and 10,000 PUT attempts per UTC calendar month. A transaction-scoped global
advisory lock reserves bytes and one attempt before external work. Content-addressed
keys deduplicate identical permanent images. Reservations survive failure/crashes;
permanent reservations are not released automatically. Temporary reservations
are released only after confirmed cleanup deletion. Repeat copies refuse unresolved objects until a
checksum verification succeeds. Requests use one PUT with no automatic retries,
a create-only condition, private signed S3 access, bounded reads and deadlines.
Ready objects are skipped by `--copy`; run `--verify` before any future cutover.

These are application controls for this tool, database ledger and single bucket,
not an account spending stop. Direct dashboard/API uploads, other applications,
other buckets and object retention outside this ledger remain outside the
limit. Keep the ledger and credentials tied to the same bucket/account; never
reset the ledger or switch destinations to bypass an unresolved upload. The
8 GB ceiling intentionally leaves headroom, but free-tier eligibility and billing
periods still require account review. No continuous quota polling was added.

### R2 cutover (November 23; production deployed)

Migration 0015 adds nullable `book_photos.object_key` and a monthly read counter.
The pre-migration encrypted backup restored successfully with 18 tables and both
checksum-matched object originals. Both existing photos were then freshly verified
and linked to their R2 keys without deleting their database bytes. Before/after
checksums confirmed original books, orders, lines, returns, stock history and
inline photo bytes unchanged. Direct local R2 reads matched both originals.
The subsequent `folio-2026-11-23T13-14-38.247Z-625e07.foliobackup` passed restore:
18 tables, 118 rows, two photos, two archived R2 objects and seven sequences.

The Cloudflare build replaces `lib/photo-store.ts` with the native binding adapter
and binds `PHOTO_BUCKET` to private `folio-photos`. S3 keys stay local; the Worker
does not need them. The same published/priced database gate precedes object access,
and both transports verify the object content hash. The existing URL and no-store
policy remain. Missing/corrupt/unavailable R2 reads use a preserved inline original;
without one they return 503, rather than exposing another image. The diagnostic
`X-Folio-Photo-Storage` header reports the actual source, allowing deployment checks
to reject a silent fallback. Draft requests cannot consume an R2 read.

All controlled R2 downloads reserve a read attempt atomically before access, capped
at 1,000,000 per UTC calendar month, including migration verification and backups.
Failed reads remain counted; there are no object-read retries. The limits cover
Folio paths, not direct Cloudflare/S3 use or another application. Accounting adds
a database write to R2 reads; ordinary storefront traffic already queries Neon,
and no background poller was added. Budget exhaustion can return 503 for R2-only
images; preserved originals continue to work.

With local `PHOTO_STORAGE=r2`, front-cover processing uploads and verifies the
object before queueing a title choice or adding stock. The metadata and listing
store only a key for new uploads, avoiding duplicate base64 payloads. The existing
claim/stock transaction validates the ready key, including deferred confirmation;
storage failure adds no stock. The flag was enabled after independent production
R2 checks passed, and supervised local services were restarted. Existing pending
base64 choices still resolve. A new front-cover Discord import is still required
to complete live acceptance.

The detached restart did not survive in the agent execution environment; a
persistent foreground supervisor session restored the configured/OCR-ready local
API and the connected, ready Discord bot. Windows-logon startup acceptance remains
separately tracked; the production Worker does not depend on this local process.

Rollback to pre-R2 code requires stopping new R2 imports (unset PHOTO_STORAGE),
then `npm run photos:migrate -- --rollback` before deploying the old Worker/local
code. This downloads and verifies R2-only listing and title-choice bytes, uses
compare-and-set writes to materialize legacy fallbacks, and never changes stock.
Keep the additive schema. It is idempotent; stop on any error. If R2 is unavailable,
recover the encrypted backup into a new database, verify it and perform a controlled
database cutover instead. Isolated tests cover both rollback paths. No old-code
rollback has been performed. Verified inline-payload reclamation is recorded below.

`scripts/prepare-photo-release.mjs` builds a credential-free source snapshot with
file checksums and known public photo hashes. The prepared Linux launcher builds
and deploys it, runs existing production smoke checks, then requires actual R2
responses and matching checksums for both published photos. Windows still rejects
WSL launch from the agent with Wsl/E_ACCESSDENIED, so the operator must execute the
prepared launcher in their session. The operator deployed snapshot
`release-r2-20261123-V4MpuM` as version `c1ffb35f-4b6d-4071-abfd-7616e9ee12c6`.
Release smoke checks and independent actual-R2/header/checksum checks passed for
both existing photos. The subsequent recovery, local fallback workflow, and
database reclamation are recorded below. The release is a checksummed
working-tree snapshot based on 15477538594cf29f430e3d8202931eb55f094bf1, not a claim
that the R2 implementation has already been committed or pushed.

The first new-photo acceptance attempt on November 23 exposed a recognition
limitation: The Complete Stories cover uses a cursive title and rotated F. Kafka
credit, neither recovered by the initial/focused OCR passes. A subsequent barcode
scan identified ISBN 9780805210552 and created draft 125 with one copy. The original
failed cover was then recovered for that operator-confirmed same book, optimized,
uploaded through guarded R2 storage and linked without changing stock or any book
fields; downloaded bytes matched. The public prompt and private title-button
acknowledgment repeat the success text, but the database contains one import and
one +1 movement. This manual recovery verifies actual new-photo storage, not a
successful automatic front-cover recognition test. Typography recognition and
safe association of a failed cover with a subsequent barcode remain backlog work.
The follow-up archive `folio-2026-11-23T14-09-17.223Z-273962.foliobackup`
passed isolated restore with 18 tables, 124 rows, three listing photos, three
archived R2 objects and seven sequences, including the recovered Kafka cover.

### Failed-cover and barcode confirmation (local workflow)

Migration 0016 adds `pending_covers` and `cover_barcode_choices`. When cover
identification still fails, the authenticated importer saves an optimized private
WebP under `pending/<random-id>/<content-hash>.webp` for 15 minutes. It binds the
record to source message, Discord user and channel, and retains the requested
quantity. A duplicate delivery reuses the record; no stock is added. Retention is
capped at four active covers per user/channel and 32 globally, in addition to R2
byte, PUT and read budgets. If storage is unavailable the bot says it could not
retain the image; it does not falsely claim success.
R2 PUTs explicitly set Content-Length: Next.js can otherwise stream the signed
request without a length and R2 rejects it with HTTP 411. The real local HTTP
check exposed this difference from direct CLI uploads; transport tests now assert
the exact length header.

An ADD barcode scan by that same user/channel now pauses when retained covers
exist. The bot fetches previews from a secret-authenticated local endpoint, shows
up to four labeled image attachments and asks which is the same physical book.
Nothing is auto-associated. Wrong account/channel, unoffered IDs, expired covers,
and already-used covers are rejected. Preview failure hides confirmation buttons.
Barcode-only and cancellation options remain explicit. The original retained
quantity applies unless the barcode caption explicitly supplies a quantity.

Confirmation locks the barcode request and claims the selected cover with a short
processing lease. It verifies/downloads the temporary image and promotes it to a
separate permanent `covers/` object before atomically importing stock or queueing
the English/original title choice. The stock claim uses the barcode message ID,
so repeats and concurrent clicks cannot receive it twice. Title selection, if
needed, still precedes stock receipt. Failed promotion leaves stock unchanged;
retries cannot extend a processing lease indefinitely. Once used, the temporary
object expires immediately; permanent objects are never eligible for this cleanup.

The local supervisor scans cleanup deadlines once at startup and sleeps until
known expiry. The API notifies its authenticated loopback control endpoint before
replying, with bot IPC as another notification path. Thus a lost Discord response
does not normally lose the cleanup deadline. No periodic empty-table polling was
added. Confirmed DELETE precedes ledger-capacity release; errors retain the
reservation and schedule a ten-minute retry. If the PC is asleep/off, access
expires on time but physical deletion waits for resume/startup. This is a local
service responsibility, not a Cloudflare cron or a new cloud subscription.

Temporary images are intentionally excluded from encrypted backups; immutable
permanent listing/title-choice images remain included. Recovery does not resurrect
expired image bytes. Minimal request tombstones remain for duplicate protection.
The Worker excludes Discord routes, so these changes do not require another
Cloudflare deployment. Completed title/cover actions now acknowledge privately
with a short reference to the updated public prompt rather than duplicating the
full stock-success message. Isolated tests cover ownership, preview protection,
expiry, quantities, selection, replay/concurrent confirmation, failed promotion,
cleanup, scheduler wakeups and permanent-photo backup recovery.

### Reclaiming legacy photo payloads

`photos:migrate --prepare-reclaim` prepares permanent copies for legacy listing
photos and terminal/expired title-choice payloads without deleting anything.
Create a fresh encrypted backup after this step. `--reclaim BACKUP_FILE` opens
and restore-verifies the archive, requires matching archived rows and image bytes,
downloads and verifies live R2 bytes, then clears only those inline payloads in
one compare-and-set transaction. Title metadata keeps a permanent object key;
active pending choices are untouched. No book, quantity, order or stock-audit
update is performed. Replays are harmless. The archive and the rollback helper
can still materialize legacy bytes if needed. Actual cleanup results are recorded
in the backlog; this mechanism must not be replaced with a blanket SQL deletion.

On November 23 the old payloads were prepared, then encrypted archive
`folio-2026-11-23T15-31-41.412Z-39e9b1.foliobackup` passed restore verification.
The guarded command cleared two listing payloads and two terminal title-choice
payloads (492,320 logical text bytes) atomically. Physical database storage may
reclaim dead tuples later; this is not a claim of an immediate billing reduction.
All three listing photos now have no inline data and use permanent R2 references.
Independent checks verified all three published image URLs served matching R2
bytes and books, quantities, orders, lines, returns and stock/import audits matched
the pre-cleanup archive. The cleaned-state archive
`folio-2026-11-23T15-34-39.293Z-cddc49.foliobackup` also passed: 20 tables,
127 rows, three photos/archived R2 objects and seven sequences.

The actual local HTTP workflow was exercised with the previously unrecognized
Kafka cover: retain privately, scan its barcode, fetch the correct authenticated
preview and cancel. No stock import occurred. Temporary object and test records
were removed. Early attempts exposed missing Content-Length (fixed) and transient
database-read failures; cleanup was verified separately. Operator catalog edits
made during those checks were preserved. The local API and bot report ready;
next-book preview/button acceptance in Discord remains the final operator UI check.
R2 deletion does not delete original Discord uploads or purge Discord CDN caches.

### Windows service ownership follow-up (November 24)

The November 24 offline report exposed an unfinished startup-acceptance boundary:
prior connected/ready checks did not prove survival of the agent execution session
or Windows sleep/logon. Current agent loopback checks fail EACCES and Task Scheduler
CIM access is unavailable, so the cause and installed task state are unconfirmed.
Historical DNS/heartbeat gaps alone do not establish a cable fault or reboot.

The Windows `local:up` path now requests the user's `Folio Local Inventory` task
instead of spawning an agent-owned detached Node process. A dedicated hidden task
host owns the foreground supervisor independently of terminal/Codex lifetime.
The installer supports `-Update`, validates action and working-directory ownership,
and configures logon, five-minute recurring start checks, StartWhenAvailable,
IgnoreNew and bounded failure restarts without stored passwords or admin elevation.
The recurring trigger restarts a stopped task; component health/reconnect logic
continues inside a running supervisor. An intentional `local:stop` writes a pause
marker honored by the host; `local:up` clears it. A still-running manual supervisor
is detected rather than duplicated. Windows stop/launch commands have timeouts.

Permission-denied control errors are distinguished from connection refusal and
cannot silently cause another supervisor launch. `local:up` waits for both API and
bot readiness before reporting success. Host output goes to a bounded private log.
These changes passed syntax/runtime checks but could not be installed from this
restricted agent session; actual task update, ready status and logon/recovery
acceptance remain required. No upload is automatically replayed, no stock changes
were requested, and sleep/shutdown still stops local imports. No execution-policy
or machine-security setting was changed to bypass the installation block.

The operator subsequently updated the Windows task on November 24 and supplied
successful `local:up` and `local:status` outputs: API/OCR and Discord ready, zero
restarts. The dedicated startup log and fresh 05:15 UTC Gateway connection confirm
the hidden host launched. Actual later logon/sleep-recovery acceptance remains
separate. Agent Discord history access still fails DNS (ENOTFOUND), so the latest
missed upload has not been declared processed or safe to resend; its read-only
source-message check is prepared for the operator's working session.

### Production monitoring implementation

The dependency-free `scripts/monitor-production.mjs` checks the existing public
storefront, database-backed availability endpoint, and unauthenticated admin
boundary. It performs only GET requests, rejects redirects, bounds response size
and time, and retries one failed read. Full HTML is consumed so a streamed catalog
failure with HTTP 200 can fail the check. An empty availability result is healthy:
the valid positive ID still executes the database query. The monitor needs no
admin or database credentials and does not create orders, imports, or messages.
It logs safe status/timing summaries rather than responses or exception details.

The GitHub Actions workflow runs hourly on a standard Linux runner, with read-only
repository permission and no npm dependency installation. This keeps monitoring
independent of the local PC and requires no paid monitoring account. Hourly reads
may wake Neon, but allow autosuspension between runs; low-frequency polling is an
intentional free-tier tradeoff. GitHub failure email requires the operator's
notification settings and scheduled-workflow ownership. An explicit manual-only
notification test fails deliberately without changing production. Schedules can
be delayed or disabled by GitHub inactivity rules, so these are smoke checks,
not guaranteed continuous monitoring. Push-triggered and normal manual checks passed on GitHub; the operator confirmed failure-test email delivery on November 22, 2026. On November 23, three recent scheduled runs were verified successful under actor Saad-Ali-Khan; scheduled execution and operator attribution are confirmed.

Cloudflare/Neon account usage is a separate concern. The workflow cannot measure
CU-hours, account-wide requests, storage, or transfer from public storefront
responses. Actual allowances, provider alert eligibility, recipients and billing
controls must be checked in the account dashboards. The proposed warning/urgent
thresholds are 80%/90%; no account-level alerts are claimed as installed. The
README documents review steps and rollback; the release-history JSON records
verified deployments without inventing a source SHA. Rollback stays an explicit
operator decision because older code may not match current schema or bindings.

### Local inventory service supervision

`scripts/local-services.ts` supervises the local Next webpack development server
and Discord bot without adding a hosted worker or paid supervisor. This keeps OCR
and Discord on the operator's PC. `local:up` launches hidden; `local:status` reads
authenticated loopback control; `local:stop` stops only children of that launcher.
Exclusive PID/nonce locks reject duplicate supervisors and bot sessions. Stale
locks are recovered only when the recorded process no longer exists. Unknown or
uninspectable processes are left alone. Port 3000 must be available before launch.

The local-only `/api/local/health` route requires the inventory shared secret,
returns uncached configuration/image-library/OCR-asset readiness, and is excluded
from Cloudflare staging alongside the Discord routes. It deliberately does not
query Neon: a 15-second database probe would prevent free-tier autosuspension.
Readiness is not a database or full OCR import test. Discord sends a local IPC
heartbeat every ten seconds. Crashes use exponential backoff capped at a minute;
Gateway/heartbeat loss lasting 90 seconds triggers recovery. Three API failures
suspend the bot, and API recovery has a two-minute grace. Import writes are never
automatically replayed. Existing source-message idempotency remains the safeguard
when an interrupted import is inspected and retried by the operator.

Private runtime/control files and logs live in Git-ignored `.folio-local`.
Control binds only to loopback and requires a random per-launch bearer token.
Logs redact configured secret values and database URLs, assemble complete lines
before redaction, drop oversized lines, and rotate at 5 MiB with two archives per
component. A prepared current-user, limited-privilege Windows logon task launches
hidden and avoids storing credentials. Its installation was blocked in the agent
environment, but the operator subsequently registered it successfully. A post-logon check remains backlog work.
PC sleep, logout, network loss, or shutdown can still interrupt imports. The
Cloudflare storefront continues to operate separately against the shared database.

Update this page in the same change whenever routes, rendering, data flows, authentication, integrations, or deployment change. For a significant design decision, record what changed, why, and what it means for running the store. Put proposed changes and unresolved issues in the [backlog](../BACKLOG.md). Keep credentials and customer data out of the documentation.

### Cover artwork and edition identity

`book_editions` stores structured publisher, translator, language, edition/printing,
an evidence note, review status, optimistic revision and bounded catalog proposals
beside the stable `books` row. A separate table keeps older deployed code compatible
with the additive migration. New cover imports retain close candidate sources and
artwork even when visual scores are tied; storing proposals never sets reviewed
fields or a physical ISBN. Refresh runs in the authenticated, same-origin local-only
`/api/admin/books/edition/candidates` route and is excluded from Cloudflare builds.
The cloud admin can read/review proposals already stored in Neon. Search is bounded
by existing catalog/image budgets and three requests per listing per minute.

The admin form saves book edits and edition edits in one transaction. Metadata
revision and expected ISBN prevent stale saves, including concurrent import or
candidate refresh. Edition-only changes create no stock movement. Candidate cover
application is explicit. Changing a structured field clears review in the GUI;
reviewed values require an evidence note. Public pages render reviewed, nonempty
metadata or exact catalog-supported fields for the linked canonical ISBN. The
latter are explicitly attributed to the matching catalog; unsupported manual
values stay hidden and review status is not changed. Multiple same-ISBN sources
are ranked by agreement with saved fields. Public pages no longer claim every
book is a paperback. Unknown work
keys display as “Not verified” rather than masquerading as an ISBN. Evidence notes
and candidate lists remain admin-only. Existing generated description notes are
preserved; review those notes too when correcting previously unverified details.

Proposal application was extended after operator GUI feedback on November 22:
the button fills all available edition fields and stages an ISBN for a manual
work key, while clearing reviewed/physical-confirmation state. Missing fields stay
blank. Only the existing save transaction can persist or link it. Readings detail
enrichment fetches at most five exact `/api/books/{id}` records within the existing
12-second budget and 1 MB response bound, checking record ID, ISBN, title and author
against the compared artwork record. It maps recognized language codes and records
binding/publication year without claiming a numbered printing. It never extracts
a translator from marketing prose or related books. Open Library uses explicit
translator contributors, language and edition name; Google Books contributes
language and labeled publication year. Old stored proposals remain valid but need
a refresh to gain these fields. A pure client staging helper is regression-tested
for populated fields, missing metadata, and retention of all ISBN protections.

The November 23 Little Prince GUI check exposed an overly strict proposal filter:
the actual saved photo and the matching Readings jacket had grayscale distance
about 0.279 and exposure-adjusted color distance about 0.120, outside the former
review pool despite matching artwork. Review-only proposals now also accept gray
distance up to 0.32 when color distance is at most 0.18, in addition to the old
0.22/0.22 pool. They are labeled possible; the automatic 0.16/0.16 criteria and
runner-up gap are unchanged. A direct read-only replay of the actual photo found
Readings record 950841 with English and paperback/published 2016, without assigning
a cover or ISBN. Framing/exposure and wrong-cover regressions protect that boundary.

Linking a manual work key to a physical ISBN validates the checksum, canonicalizes
ISBN-10 to ISBN-13 and requires physical-copy attestation. The server records that confirmation and a matching stored catalog source automatically; the operator may add an optional note. The ID,
slug, photos and order references remain stable; metadata operations never merge
listings or transfer stock. A collision aborts the entire edit. The immutable SQL
`folio_isbn_key` function and expression unique index protect canonical aliases
across concurrent writers. Invalid legacy keys return NULL and retain their raw
uniqueness constraint. Existing aliases that collide stop migration, rather than
silently repairing data. Imports match canonical valid ISBNs. Existing different
ISBNs cannot be replaced in this workflow. Deletion checks metadata revision as
well as existing book snapshots and reservation/order safeguards; metadata cascades
only when a safe listing deletion succeeds. Backup/restore regression includes
the new migration-managed table, function and index.

November 23 GUI feedback showed saved publisher/language/edition values hidden
behind the separate review checkbox after physical ISBN linking. ISBN-backed,
per-field catalog attribution now avoids that redundant visibility gate without
publishing unknown translators. Applying catalog details stages its cover by
default, and an existing ISBN rejects a differently identified catalog cover.
At the operator's explicit request, Little Prince listing 119's primary artwork
was changed to Readings record 950841. Transaction checks preserved every other
book field and the uploaded-photo checksum. Local HTML checks confirmed that
cover, publisher, English, paperback/published 2016 and source attribution render.

Cover-only OCR identifies a work and author without verifying publisher, translator, or ISBN. `lib/publisher-cover.ts` and `lib/cover-catalogs.ts` search Readings, Open Library editions, and Google Books concurrently. They require matching title and author (Open Library editions must reference the already identified work), apply recognized visible publisher/imprint clues, and compare up to six candidate covers per source with the uploaded photo using normalized grayscale and exposure-adjusted spatial color layout. Open Library examines the first 40 edition records; Google Books requests 20 search results. Three small crop variants tolerate framing differences. Conservative distance thresholds and a minimum gap between candidates reject weak or ambiguous matches. Repeated catalog ISBN evidence is grouped across sources before checking ambiguity, without assigning that ISBN to inventory. This is an artwork heuristic, not proof of edition identity.

A successful match supplies catalog artwork while retaining the uploaded photo as the second listing image. Its source URL and explicit ISBN/translator uncertainty are saved in the draft description and survive a pending title choice. Artwork matching never assigns an ISBN or infers a translator. Unknown or unavailable matches keep the original work metadata with an empty catalog cover. Requests use fixed source hosts, encoded search terms, no redirects, response size and pixel limits, and a 12-second network budget. Catalog discovery has a four-second deadline; image downloads run four at a time. Returned Google image URLs must use the exact approved host/path before HTTPS fetching. No paid search service is required; optional `GOOGLE_BOOKS_API_KEY` uses the operator's API quota. Google Books returned HTTP 429 in the November 20 live check; Open Library edition lookup returned HTTP 200. Source errors are isolated so other catalogs continue. Direct adapters for other publisher websites and unrestricted web search are not implemented. ISBN imports bypass this heuristic. Published listings are not silently rescanned or restocked.

On November 20, 2026, the Odyssey listing's incorrect Stephen Mitchell artwork was replaced with the visually matching Readings bird-and-waves cover through this resolver. Its manual work key, one-copy stock, and uploaded photo were preserved. The translator remains unverified because the matching catalog record does not name one. Full title/copyright pages are not fetched or fabricated.

### Production release, November 20, 2026

The subsequent cataloging release was built/deployed November 23 from exact source
`d89764720a10b6e58be8ef368fb69d4823ee468f`, Linux folder
`release-cataloging-20261123-o3WaNu`. GitHub main was independently verified at
that commit. Operator deployment checks passed for storefront/database/admin
protection, Odyssey/photo/admin pages, authenticated-only edition reads (401)
and exclusion of local candidate refresh (404). Independent live Little Prince
checks confirmed the Readings cover, publisher, English, 2016 publication details
and catalog attribution. The operator subsequently supplied Worker version
`3265780b-d44b-417d-8a85-c3e32a276c1a` from this release's deployment log.
Operator post-save screenshots and an independent persisted-record read confirmed
Little Prince edition revision 5, reviewed status and saved Readings/English/2016
details. Release verification is complete. The November 20 record below is history.

Cloudflare Worker version `3d1d7633-3771-453c-a8d5-96e0445d994f` was deployed from the prepared `release-20261120-cover-catalogs` Linux source snapshot. The deployment checks returned HTTP 200 for the home page, Odyssey book page, uploaded photo, admin sign-in page, and cart. Independent requests also verified the matching Readings artwork, second-photo URL, edition uncertainty note, and the 134,864-byte uploaded image. These are read-only checks; no checkout, stock adjustment, or authenticated admin write was performed during deployment verification. Discord, OCR, and artwork discovery remain local services against the shared database, as designed.

On November 21, production title editing was verified by the operator in Chrome, including saving a temporary title and restoring it. An independent reload confirmed the restored draft and all original editor fields, with stock still at nine copies. The in-app browser had returned “Failed to fetch” for its save attempt; Chrome completed both saves. Treat an ambiguous save response as unknown until reloading and checking the saved state, rather than resubmitting immediately. Subsequent publishing, stock, and order API verification is recorded below.

Later on November 21, authenticated production API checks passed for publishing and stock adjustments using disposable listing #121. Missing price and missing adjustment reason were rejected; a positive-price, zero-stock listing rendered as sold out; returning it to draft produced 404; draft stock changes persisted with audit reasons and were restored to zero. The operator entered the admin code privately through a local PowerShell runner. Cleanup deleted the fixture, and independent queries verified all 23 original listings against their pre-test checksum and retained the synthetic adjustment audit records. No customer order was touched. These API checks complement the Chrome title-edit check.

Fulfillment and returns were then verified through the production APIs using three seeded synthetic orders (#4–6) and hidden listings (#122–124). The checks covered cancellation and one-time stock restoration, packing, required tracking, shipment, delivery, stale snapshots and invalid transitions, refusal, receipt without automatic restocking, item ownership, quantity caps, partial returns, and safe replay of inspected-copy restocks. All 13 checks passed. Cleanup removed the synthetic orders, lines, return claims, and listings; an independent database comparison confirmed the original books, orders, order lines, and returns matched their pre-test checksums. Synthetic stock audit records remain. No customer messages, courier bookings, cash settlement, or remittance occurred. Fixtures were seeded directly, so these checks validate fulfillment endpoints rather than creation of a new checkout or WhatsApp approval.
# Private shop reports (16 December 2026)

The prepared `/api/admin/analytics` dashboard uses the existing admin session,
private no-store responses and a script-free HTML document. Google credentials
remain server-side in `OBS_GA4_REPORTS`; reporting is restricted to GA4 property
570010603 and the analytics.readonly OAuth scope. It displays traffic, book
interest, sources, locations and the checkout funnel alongside database-derived
PKR revenue and outstanding COD. Pakistan calendar dates define order ranges;
refunds reduce revenue, and voided orders and other currencies are excluded.
Unavailable Google data is shown as unavailable rather than zero. No order,
message or stock mutation is performed by this dashboard.

Source and isolated regression tests are prepared, but this dashboard has not
been deployed. Google accepts the existing enabled service account credential
for OAuth (200), while the property report returns 403 insufficient permissions.
GA4's property access form rejects the exact account email as not matching a
Google Account. Viewer access is therefore still ungranted; changing Cloud IAM
roles or replacing keys is not a demonstrated remedy. Resolve the GA4 grant and
verify a successful property report before installing the Worker credential and
deploying the dashboard. Existing local vendor work remains outside this release.
