const pages = new Map([
  ["/reading-tools", "index.html"],
  ["/reading-tools/instagram", "instagram.html"],
  ["/reading-tools/goodreads", "goodreads.html"],
]);

const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "public, max-age=300",
  "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

const worker = {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const url = new URL(request.url);
    if (url.pathname === "/") return Response.redirect(new URL("/reading-tools", url), 302);
    const key = pages.get(url.pathname.replace(/\/$/, ""));
    if (!key) return new Response("Page not found", { status: 404 });
    const object = request.method === "HEAD"
      ? await env.READING_TOOLS.head(key)
      : await env.READING_TOOLS.get(key);
    if (!object) return new Response("Page unavailable", { status: 503 });
    return new Response(object.body ?? null, { headers: { ...headers, ETag: object.httpEtag } });
  },
};

export default worker;
