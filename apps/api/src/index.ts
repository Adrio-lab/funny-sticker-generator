/**
 * Server side of the site (Cloudflare Worker). The page and its files are served as static assets;
 * this only answers POST /api/stickers. Phase 0: generation is not wired yet, so it says so.
 */
export const NOT_ACTIVE = { error: 'config', message: 'Gli adesivi non sono ancora attivi.' } as const;

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/stickers') {
      return new Response(JSON.stringify(NOT_ACTIVE), {
        status: 503,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      });
    }
    return new Response('Not found', { status: 404 });
  },
};
