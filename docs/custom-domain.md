# oldbookshop.pk domain integration

Status (December 14, 2026): the new domain now serves the OldBookShop catalog over HTTPS. Browser navigation to `https://www.oldbookshop.pk/cart?domain_check=1` reached `https://oldbookshop.pk/cart?domain_check=1`, confirming path/query preservation. The operator reported “Invalid request origin” at admin login because APP_URL still named workers.dev. Updated the live APP_URL text variable using Cloudflare's Deploy action and verified its saved value is `https://oldbookshop.pk`; persisted the same value in source. Exact-origin protection remains unchanged. The operator must refresh `/admin` and sign in again; successful authenticated login is not yet verified.

The existing storefront runs on Worker `folio` at https://folio.saadalik11.workers.dev. Connect the domain to this Worker rather than creating a second storefront or database. The operator requested OldBookShop branding on December 13; the current design is retained. Resource names and the fallback Worker hostname remain unchanged.

## Registration and DNS prerequisites

1. Confirm that the operator owns `oldbookshop.pk` and identify its registrar. An inaccessible website or missing DNS record does not establish domain availability; check registration through PKNIC or the registrar.
2. Add the domain as a zone in the same Cloudflare account as Worker `folio`. Preserve any existing email, verification and other DNS records before changing nameservers.
3. At the registrar, use the exact nameservers assigned to this zone by Cloudflare. Do not invent nameservers or copy those from another domain. Wait for the zone to become Active.
4. Check existing DNSSEC configuration before a nameserver change; coordinate any registrar DS record with the new DNS provider's instructions.

## Connect and switch

1. Attach `oldbookshop.pk` to `folio` in Workers & Pages > folio > Domains > Add Domain. Cloudflare creates its DNS record and certificate. Check for conflicting records first. Retain `workers_dev: true`.
2. Verify DNS and HTTPS on the new hostname before changing the application origin. At this point public reads can be checked, but admin writes on the new hostname are not expected to work while `APP_URL` still names the old host.
3. The attached custom-domain route is persisted in `deploy/cloudflare/wrangler.jsonc` using `routes: [{ "pattern": "oldbookshop.pk", "custom_domain": true }]`. Its `vars.APP_URL` and the live variable are now `https://oldbookshop.pk`. The current live APP_URL is a plain variable; do not display credentials while checking for any override.
4. Sign in again at the new domain's `/admin`. Cookies are host-specific. `lib/admin-auth.ts` accepts production write origins only when they exactly match APP_URL; after cutover, use the new hostname for admin work. Do not weaken this check to accept arbitrary request hosts.
5. Decide whether `www.oldbookshop.pk` should redirect to the apex. It needs its own DNS/HTTPS setup before enabling a redirect; preserve paths and query parameters. Do not add a blanket redirect on the old Worker hostname that could disrupt POST webhooks.
6. Keep the existing Meta callback at the workers.dev URL initially. Custom-domain attachment does not require changing it. Any later callback move requires separate Meta verification and signed-webhook acceptance.

## Acceptance and rollback

- Verify valid HTTPS, homepage, book details, cart and protected admin endpoints on the new host. Inspect checkout without creating an order or sending a WhatsApp message.
- Confirm authenticated admin access and internal analytics, plus anonymous rejection of analytics and media. Sign-in at the old hostname does not carry over.
- Check production monitoring against the new origin as well as the existing Worker endpoint. Review canonical URLs and any absolute email links before launch; the vendor portal remains a local development preview.
- Registration/domain connection alone does not configure a sending mailbox, vendor emails or payment providers.
- Roll back the application origin to the previous workers.dev address and redeploy if acceptance fails; use that hostname for admin again. Keep the current Worker and its database, media bindings and secrets intact.

No live deployment is authorized by this document itself. Do not bundle unrelated, uncommitted vendor prototype changes into a domain-only release without reviewing that release's contents.

References: https://developers.cloudflare.com/workers/configuration/routing/custom-domains/ and https://www.pknic.net.pk/.

## December 14 activation progress

Assigned Cloudflare nameservers (read from the domain-specific activation screen):

- `mckenzie.ns.cloudflare.com`
- `syeef.ns.cloudflare.com`

The initial five imported records included an apex parking A `45.79.150.137` (proxied). Cloudflare rejected the first Worker attachment because that record conflicted. Removed only that recoverable parking record and successfully attached the production custom domain `oldbookshop.pk` to `folio`; the Worker Domains table confirms the attachment. To restore parking if needed, remove the Worker domain and recreate the original apex A record above.

Retained www CNAME `oldbookshop.pk` (proxied), null MX `.` priority 0, apex TXT `v=spf1 -all`, and _dmarc TXT `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s`. Optional page-insight sharing was turned off during onboarding; no paid plan selected.

HosterPK service 297341 now lists the assigned nameservers and confirms “Nameservers changed.” It says the .pk public zone updates in batches; registry acceptance does not prove public propagation. A public DS lookup before the switch returned no DS answer. No DNSSEC protection was disabled.

Cloudflare Single Redirect “OldBookShop www to primary domain” is deployed and enabled: wildcard `*://www.oldbookshop.pk/*` to `https://oldbookshop.pk/${2}`, status 301, preserve query string on. Public HTTPS redirect acceptance passed using `/cart?domain_check=1`; HTTP-to-HTTPS behavior has not been independently checked.

Worker configuration is included in future frozen storefront overlays and their checksum manifest. `scripts/check-storefront-release-config.mjs` runs before the release script copies/builds anything, rejecting a stale frozen config so a rerun cannot silently discard the new domain or undo a later APP_URL cutover. Prepare a fresh reviewed snapshot before the next deployment; the already deployed snapshot remains historical. Keep the existing Worker storefront and Meta callback operational during activation.
