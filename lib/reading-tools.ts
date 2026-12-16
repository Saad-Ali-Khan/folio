import { requestIsAdmin } from './admin-auth';

const upstream = 'https://folio-reading-tools.saadalik11.workers.dev';
export const readingToolsHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

export async function serveReadingTools(request: Request, paths: string[] = [], fetcher: typeof fetch = fetch) {
  if (!requestIsAdmin(request)) return new Response('Unlock inventory at /admin to view internal analytics.', { status: 401, headers: readingToolsHeaders });
  if (paths.length > 1 || (paths.length === 1 && !['goodreads', 'instagram'].includes(paths[0]))) {
    return new Response('Not found', { status: 404, headers: readingToolsHeaders });
  }
  const token = process.env.READING_TOOLS_TOKEN;
  if (!token || token.length < 32) return new Response('Internal analytics unavailable.', { status: 503, headers: readingToolsHeaders });
  try {
    const response = await fetcher(upstream + '/reading-tools' + (paths.length ? '/' + paths[0] : ''), {
      method: request.method === 'HEAD' ? 'HEAD' : 'GET',
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(15000),
    });
    if (response.status !== 200 || !response.headers.get('content-type')?.includes('text/html')) throw Error('Unexpected response');
    let body: Uint8Array | null = null;
    if (request.method !== 'HEAD') {
      const reader = response.body?.getReader();
      if (!reader) throw Error('Missing body');
      const chunks: Uint8Array[] = []; let bytes = 0;
      try {
        while (true) { const { done, value } = await reader.read(); if (done) break; bytes += value.byteLength; if (bytes > 1024 * 1024) throw Error('Response too large'); chunks.push(value); }
      } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
      body = new Uint8Array(bytes); let offset = 0; for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    }
    // Keep all tool navigation within the existing /api/admin session-cookie scope.
    let html = body ? new TextDecoder().decode(body).replaceAll('href="/reading-tools', 'href="/api/admin/reading-tools') : null;
    if (html) {
      html = html.replaceAll('>Folio reading tools<', '>OldBookShop reading tools<')
        .replaceAll(' | Folio</title>', ' | OldBookShop</title>');
      if (!paths.length) {
        html = html.replace(/<main\b[^>]*>/i, tag=>tag+'<p><a href="/api/admin/analytics">Shop analytics · Traffic, orders and revenue ↗</a></p>');
        html = html.replace('href="https://folio.saadalik11.workers.dev/">Folio</a>', 'href="/">OldBookShop</a>')
          .replace('href="https://folio.saadalik11.workers.dev/">OldBookShop</a>', 'href="/">OldBookShop</a>');
        if (!html.includes('id="shop-comparisons"')) html = html.replace('</main>', "<style>#shop-comparisons a{color:#205b47}#shop-comparisons nav{margin-top:12px;line-height:2}#shop-comparisons li{padding:8px 0;border-top:1px solid #dde4db}#shop-comparisons ul{list-style:none;padding:0}#shop-comparisons strong{float:right}#shop-comparisons small{display:block;clear:both;color:#506257}</style><article id=\"shop-comparisons\" style=\"grid-column:1/-1\"><h2>Bookstore price comparisons</h2><p>14 December 2026 · PKR before delivery · Select a seller below to visit its storefront.</p><nav><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://newbooksnbooks.pk/\">BooksNBooks</a> · <a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://noorisons.com/\">Noori Sons</a> · <a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://www.linkshop.pk/\">Linkshop</a> · <a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://tamaam.pk/\">Tamaam</a> · <a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://readings.com.pk/\">Readings</a> · <a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://libertybooks.com/\">Liberty Books</a> · <a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://www.bookshub.pk/\">Books Hub</a></nav>\n<h3>Pride and Prejudice</h3><ul><li><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://www.linkshop.pk/pride-and-prejudice\">Linkshop</a> <strong>Rs. 600</strong><small>Readings Classics · ISBN 9789699903069</small></li><li><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://newbooksnbooks.pk/collections/fiction-non-fiction-in-english/products/pride-and-prejudice-readings-classics-jane-austen\">BooksNBooks</a> <strong>Rs. 640</strong><small>Same ISBN</small></li><li><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://www.bookshub.pk/product/reading-books/fiction-books/english-novels/pride-and-prejudice-by-jane-austen/\">Books Hub</a> <strong>Rs. 550</strong><small>Publisher and ISBN unconfirmed</small></li></ul>\n<h3>East of Eden</h3><ul><li><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://newbooksnbooks.pk/products/east-of-eden-john-steinbeck\">BooksNBooks</a> <strong>Rs. 910</strong><small>Readings · ISBN 9789696403562</small></li><li><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://noorisons.com/collections/ilqa-publications/products/east-of-eden\">Noori Sons</a> <strong>Rs. 975</strong><small>Edition unconfirmed</small></li><li><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://www.linkshop.pk/east-of-eden\">Linkshop</a> <strong>Rs. 1,050</strong><small>668 pages · ISBN unconfirmed</small></li><li><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://readings.com.pk/book/2017257\">Readings</a> <strong>Rs. 1,169</strong><small>Readings · ISBN 9789696403562</small></li></ul>\n<h3>Kafka on the Shore</h3><ul><li><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://tamaam.pk/product/kafka-on-the-shore-imported-premium/\">Tamaam</a> <strong>Rs. 1,800</strong><small>Seller lists as imported and original · ISBN unconfirmed</small></li><li><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://libertybooks.com/products/kafka-on-the-shore\">Liberty Books</a> <strong>Rs. 2,155.50</strong><small>Random House UK · ISBN 9780099494096</small></li></ul><p>Prices and availability can change. A listed ISBN identifies the edition but cannot authenticate a physical copy.</p></article>" + '</main>');
      }
    }
    return new Response(html, { headers: { ...readingToolsHeaders, 'Content-Type': 'text/html; charset=utf-8' } });
  } catch {
    return new Response('Internal analytics unavailable. Try again later.', { status: 503, headers: readingToolsHeaders });
  }
}
