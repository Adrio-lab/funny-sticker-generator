/**
 * Server side of the site (Cloudflare Worker). The page and its files are served as static assets;
 * this only answers POST /api/stickers. A Worker module may export only handlers and classes.
 */
import { DurableObject } from 'cloudflare:workers';
import { type Env, handleStickers } from './handler';
import { QuotaCounter, type QuotaLimits } from './quota';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/stickers') return handleStickers(request, env);
    return new Response('Not found', { status: 404 });
  },
};

/** The Durable Object holding today's counts (one instance for the whole site). */
export class StickerQuota extends DurableObject {
  async fetch(request: Request): Promise<Response> {
    const counter = new QuotaCounter(this.ctx.storage);
    const { day, visitor, limits } = (await request.json()) as { day: string; visitor: string; limits: QuotaLimits };
    if (new URL(request.url).pathname === '/give-back') {
      await counter.giveBack(day, visitor);
      return Response.json({ ok: true });
    }
    return Response.json(await counter.take(day, visitor, limits));
  }
}
