/**
 * POST /api/stickers: adds the secret OpenAI key, asks for a sticker sheet made from the visitor's
 * images in the chosen style, and hands the answer back untouched (the page decodes it).
 * The `x-remaining` header says how many sheets the visitor can still make today.
 *
 * Tester devices: a request carrying the secret TESTER_KEY in the `x-tester` header skips the visitor's daily
 * limit and the site's total, and counts against a separate, small ceiling of its own (DAILY_LIMIT_TESTER).
 * A wrong key is simply an ordinary visitor; the answer says `x-tester: off` so the page can forget it.
 */
import { stickerPrompt } from './prompt';
import { type QuotaLimits, today, visitorId } from './quota';

export interface Env {
  OPENAI_API_KEY?: string;
  /** optional: Cloudflare Turnstile secret; when set, every request must carry a valid token */
  TURNSTILE_SECRET?: string;
  /** optional overrides */
  OPENAI_IMAGE_MODEL?: string;
  OPENAI_IMAGE_QUALITY?: string;
  DAILY_LIMIT_PER_VISITOR?: string;
  DAILY_LIMIT_TOTAL?: string;
  /** optional secret: the owner's devices send it to test without the daily limit */
  TESTER_KEY?: string;
  DAILY_LIMIT_TESTER?: string;
  STICKER_QUOTA: DurableObjectNamespaceLike;
}

/** The little of the Durable Object API used here (no extra type package needed). */
export interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(input: string, init?: RequestInit): Promise<Response> };
}

export const MAX_IMAGES = 3; // same as MAX_PHOTOS in the page
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const DEFAULT_MODEL = 'gpt-image-2.5-sunburst'; // supports transparent backgrounds
const OPENAI_EDITS = 'https://api.openai.com/v1/images/edits';
const TURNSTILE_VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Errors the page shows to the visitor, in Italian. */
const MESSAGES = {
  method: 'Usa una richiesta POST.',
  form: 'Invia le immagini come modulo.',
  count: `Carica da 1 a ${MAX_IMAGES} immagini.`,
  type: 'Le immagini devono essere PNG, JPG o WebP.',
  size: 'Ogni immagine deve pesare al massimo 4 MB.',
  human: 'Verifica non riuscita: ricarica la pagina e riprova.',
  visitor: 'Hai già creato gli adesivi di oggi: riprova domani.',
  total: 'Per oggi gli adesivi sono finiti: riprova domani.',
  config: 'Gli adesivi non sono ancora attivi.',
  openai: 'La generazione non è riuscita: riprova tra poco.',
} as const;

type Code = keyof typeof MESSAGES;

const json = (status: number, error: Code, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error, message: MESSAGES[error] }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });

/** a whole number ≥ 0 from the config, or the default (0 is allowed: it switches generation off) */
const count = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return v !== undefined && v.trim() !== '' && Number.isInteger(n) && n >= 0 ? n : fallback;
};

const limits = (env: Env): QuotaLimits => ({
  perVisitor: count(env.DAILY_LIMIT_PER_VISITOR, 3),
  total: count(env.DAILY_LIMIT_TOTAL, 20),
});

/** who is asking: an ordinary visitor (counted in the site's quota), or a tester (counted in a quota of its own) */
type Who = { pool: 'global' | 'tester'; visitor: string; limits: QuotaLimits };

async function quota(env: Env, action: 'take' | 'give-back', day: string, who: Who): Promise<{ ok: boolean; reason?: Code; remaining?: number }> {
  const stub = env.STICKER_QUOTA.get(env.STICKER_QUOTA.idFromName(who.pool));
  const res = await stub.fetch(`https://quota/${action}`, {
    method: 'POST',
    body: JSON.stringify({ day, visitor: who.visitor, limits: who.limits }),
  });
  return res.json();
}

const sha = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/** is this the tester key? Compared as hashes, byte by byte to the end, so the time taken says nothing about it */
async function isTester(env: Env, sent: string | null): Promise<boolean> {
  if (!env.TESTER_KEY || !sent) return false;
  const [a, b] = await Promise.all([sha(env.TESTER_KEY), sha(sent)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function human(env: Env, token: string, ip: string): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  const res = await fetch(TURNSTILE_VERIFY, { method: 'POST', body });
  const out = (await res.json()) as { success?: boolean };
  return out.success === true;
}

export async function handleStickers(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return json(405, 'method');
  if (!env.OPENAI_API_KEY) return json(503, 'config');
  // refuse oversized bodies before reading them
  if (Number(request.headers.get('content-length')) > MAX_IMAGES * MAX_IMAGE_BYTES + 64 * 1024) return json(413, 'size');
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, 'form');
  }
  const images = form.getAll('image').filter((v): v is File => typeof v !== 'string');
  if (images.length < 1 || images.length > MAX_IMAGES) return json(400, 'count');
  if (images.some((f) => !TYPES.includes(f.type))) return json(400, 'type');
  if (images.some((f) => f.size > MAX_IMAGE_BYTES)) return json(400, 'size');

  const ip = request.headers.get('cf-connecting-ip') ?? '';
  const token = form.get('cf-turnstile-response');
  if (!(await human(env, typeof token === 'string' ? token : '', ip))) return json(403, 'human');

  const day = today();
  const sentKey = request.headers.get('x-tester');
  const tester = await isTester(env, sentKey);
  const testerLimit = count(env.DAILY_LIMIT_TESTER, 30);
  const who: Who = tester
    ? { pool: 'tester', visitor: 'tester', limits: { perVisitor: testerLimit, total: testerLimit } }
    : { pool: 'global', visitor: await visitorId(day, ip), limits: limits(env) };
  const testerHeader: Record<string, string> = sentKey ? { 'x-tester': tester ? 'on' : 'off' } : {};
  const q = await quota(env, 'take', day, who);
  if (!q.ok) return json(429, q.reason === 'total' && !tester ? 'total' : 'visitor', { 'x-remaining': '0', ...testerHeader });

  const ask = (model: string) => {
    const body = new FormData();
    body.append('model', model);
    // only a known style id chooses the prompt; anything else gets the default
    body.append('prompt', stickerPrompt(form.get('style')));
    body.append('size', '1024x1024');
    body.append('quality', env.OPENAI_IMAGE_QUALITY || 'medium');
    body.append('background', 'transparent');
    body.append('output_format', 'png');
    body.append('n', '1');
    for (const f of images) body.append('image[]', f, f.name || 'image');
    return fetch(OPENAI_EDITS, { method: 'POST', headers: { authorization: `Bearer ${env.OPENAI_API_KEY}` }, body });
  };

  const model = env.OPENAI_IMAGE_MODEL || DEFAULT_MODEL;
  let res: Response;
  try {
    res = await ask(model);
    // a faster model set in wrangler.jsonc that refuses the request (an option it does not know): once more with the default
    if (res.status === 400 && model !== DEFAULT_MODEL) {
      console.error('openai', model, 400, (await res.text()).slice(0, 500), '→ retry with', DEFAULT_MODEL);
      res = await ask(DEFAULT_MODEL);
    }
  } catch {
    await quota(env, 'give-back', day, who);
    return json(502, 'openai');
  }
  if (!res.ok) {
    // keep the detail in the Worker log, never show it (or the key) to the visitor
    console.error('openai', res.status, (await res.text()).slice(0, 500));
    await quota(env, 'give-back', day, who);
    return json(502, 'openai');
  }
  // passed through as it is: parsing a few MB of base64 here would cost CPU time the free plan does not have
  return new Response(res.body, {
    status: 200,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-remaining': String(q.remaining ?? 0), ...testerHeader },
  });
}
