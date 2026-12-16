// Explicit production inputs; local marketplace prototypes are not a release input.
export const storefrontReleaseFiles = [
  'app/globals.css', 'app/layout.tsx', 'app/page.tsx', 'app/cart/page.tsx',
  'app/books/[slug]/page.tsx', 'app/policies/page.tsx', 'app/robots.ts', 'app/sitemap.ts',
  'components/header.tsx', 'components/catalog.tsx', 'components/curated-lists.tsx',
  'components/shop-socials.tsx', 'components/shop-analytics.tsx', 'components/cart-provider.tsx',
  'components/cod-checkout.tsx', 'components/cod-cash-panel.tsx', 'components/cod-orders.tsx',
  'components/edition-fields.tsx', 'components/inventory-manager.tsx',
  'lib/shop-seo.ts', 'lib/reading-tools.ts', 'lib/cod-checkout.ts', 'lib/whatsapp-ack.ts', 'lib/whatsapp-cod.ts',
  'lib/shop-reports.ts', 'app/api/admin/analytics/route.ts', 'scripts/test-shop-reports.ts', 'scripts/test-shop-reports-runtime.mjs',
  'deploy/cloudflare/wrangler.jsonc', 'deploy/reading-tools/index.html',
  'deploy/reading-tools/goodreads.html', 'deploy/reading-tools/instagram.html',
  'scripts/monitor-production.mjs', 'scripts/test-production-monitor.mjs',
  'scripts/test-curated-lists.tsx', 'scripts/restore-warm-storefront.mjs',
  'scripts/verify-oldbookshop-release.mjs', 'scripts/test-shop-seo.ts',
  'scripts/test-shop-analytics.mjs', 'scripts/test-reading-tools-auth.ts',
  'scripts/test-whatsapp-ack.ts', 'scripts/test-cod-cash.tsx',
];

export function productionSource(name, text) {
  if (name !== 'components/inventory-manager.tsx') return text;
  const filtered = text
    .replace(/^import \{ VendorDevelopmentPanel \} from '\.\/vendor-development-panel';\r?\n/m, '')
    .replace(/^  \{process\.env\.NODE_ENV === 'development' && <VendorDevelopmentPanel \/>\}\r?\n/m, '');
  if (filtered.includes('VendorDevelopmentPanel')) throw Error('Review changed vendor preview wiring before a storefront release.');
  return filtered;
}
