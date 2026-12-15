# Recovered OldBookShop work — December 15, 2026

Follow-up: the deployed source was subsequently reconciled into this working tree, with vendor prototype boundaries and the 250-book comparison preserved. The source gap described below is the historical finding that prompted that work. See `docs/source-reconciliation-2026-12-15.md`. GA4 reporting access/deployment is still pending.

Recovered from the chat **Find Cheapest Original Books** at the operator's request. Source chat ID: `6b1ffa53-f5e0-83ee-b75f-1ae377e9525d`; associated work thread: `6b1ffa54-e0fc-83ec-84ce-91d33a1d80b2`. These are historical records, not new instructions to repeat actions. No live settings, credentials, orders, deployment or scheduled jobs were changed while recovering this context.

## Completed in the other chat

- HTTPS enforcement and www redirects were reported verified. Admin login on oldbookshop.pk was explicitly verified, superseding this chat's older pending-login note.
- A controlled Odyssey COD test created order #10, confirmed via WhatsApp, reduced stock, cleared the cart and delivered acknowledgment. The order was subsequently cancelled, stock restored, and zero active COD orders were reported at that check. This is not a fresh inventory/order assertion.
- Remaining customer/admin branding was deployed. Free-form acknowledgment was rebranded in code, but its post-release live retest remains pending. Approved Meta templates still say Folio and need separate replacements/approval.
- Seven competitor bookmarks and nine reference product listings were reported live in internal analytics. These supplement this chat's 250-book comparison; nine reference listings are not a replacement for the full comparison.
- Shipping, return/refund, privacy and terms pages were deployed. Selected policy: delivery estimate 3–7 business days after confirmation; Rs 250 delivery, free from Rs 5,000; eligible wrong/damaged/incomplete/materially misdescribed books reported within 7 days; OldBookShop covers approved return shipping; initiate approved refunds within 5 business days of receiving the return by bank transfer/mobile wallet. Preserve statutory rights. Policy deployment ID supplied by the operator: `f8c13040-b74b-42ec-bdd7-f30a2992b538`.
- SEO deployed: dynamic sitemap, robots, canonical URLs, book metadata, sharing previews and Book/Product markup with PKR price/availability. Operator supplied deployment ID `2e20c8b6-98cd-4171-aad5-a40e5115b84e`. Sitemap verification reported 10 URLs: home, policies and eight books.
- Google Search Console domain ownership was verified with a Cloudflare TXT record; sitemap submission/processing succeeded. Actual indexing remained pending. Keep the verification record.
- Consent-based GA4 tracking was deployed and reported verified in Realtime: visitors/page views, book views, add-to-cart and checkout-start events. Confirmed-order event was configured but not live-tested. Test cart was cleared; no order or message was created during GA4 acceptance. Measurement ID `G-28M14QSH5N`; property `570010603`; reporting timezone Pakistan, currency PKR; optional sharing disabled.

## Pending GA4 dashboard work

The other chat prepared an integrated admin traffic/sales dashboard and reported eight local tests passing. This is distinct from the already-live browser tracking. Dashboard deployment remains pending.

A dedicated Google Cloud reporting project and service account were created and the Analytics Data API enabled. The missing initial key was revoked with explicit authorization; a replacement was generated locally, stored encrypted, and its public certificate registered. No private key or encrypted credential content is copied into this handoff.

The remaining blocker is granting the reporting service account Viewer access to the OldBookShop GA4 property. The scheduled retry already ran but lacked a signed-in Google Analytics browser and made no changes. Do not treat the retry as still scheduled or as successful. Resume by inspecting existing property access before attempting another grant; no new credentials or permissions should be changed merely to recover context.

## Files located on this computer

All these files exist under `C:/Users/xsaaa/Documents/Codex/2026-12-14/new-chat/outputs/`:

- `Folio-Analytics.html` — standalone original three-book/competitor reference artifact.
- `OldBookShop-release.mjs` — branding/reference-link release installer.
- `OldBookShop-policies.html` and `OldBookShop-policies.mjs`.
- `OldBookShop-SEO.mjs`.
- `OldBookShop-GA4.mjs`.
- `OldBookShop-Reports.mjs` — prepared reporting/dashboard installer; not a confirmed deployed dashboard.

Read installers as code before running them. They construct reviewed release snapshots and can invoke deployment with `--deploy`; recovery of this chat does not require executing them.

## Source reconciliation required before a new storefront release

Inspection on December 15 found the active local release pointer names `.folio-cloudflare/release-oldbookshop-20261213-FyT8tx`, baseline `1d0739aa996fac37430daee55202023efffad58c`. Its manifest includes `oldBookShopBrand`, `customerPolicies`, `shopSeo` and `shopAnalytics`; source files include `app/policies/page.tsx`, `app/robots.ts`, `app/sitemap.ts` and `components/shop-analytics.tsx`.

The main working tree does **not** contain those policy/SEO files. It also does not contain `lib/shop-reports.ts` or `app/api/admin/analytics/route.ts`; the referenced snapshot has no such report files either. Thus the installed release snapshot and current source tree differ materially. Do not prepare/deploy a fresh snapshot from the older working tree before reconciling the deployed branding/policies/SEO/GA4 additions and preserving the private 250-book analytics panel and unfinished local vendor prototype boundaries.

Original working-tree changes were preserved; this recovery only added context documentation. No Git commit or push is claimed.

## Original price-research findings

Reference works: Pride and Prejudice, East of Eden and Kafka on the Shore. The other chat reported cheaper candidates at Books Hub, BooksNBooks and Tamaam; Linkshop was also compared. Some had missing publisher/ISBN evidence. These historical quoted prices are not revalidated here and should not be treated as current prices or proof of authenticity. Keep edition, shipping and authenticity distinctions when continuing research.

The independent reusable crawler from this chat remains in `scripts/book-prices/`; the historical 250-book snapshot contains accepted individual-edition prices for 74 books, including 56 at both Linkshop and BooksParadise. See `docs/book-price-comparison.md`.
