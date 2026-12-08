/** Asks our server (/api/stickers) for a sheet made from the photos, in the chosen style. */
import type { StyleId } from '@fsg/core';
import type { Photo } from './files.svelte';
import { checkAnswer, tester } from './tester.svelte';
import { turnstileToken } from './turnstile';

export class SheetError extends Error {
  /** sheets left today, when the server said so (a 429 says 0) */
  remaining: number | null = null;
}

const FAILED = 'La generazione non è riuscita: riprova tra poco.';

export interface SheetAnswer {
  sheet: Blob;
  /** sheets left today, when the server says so */
  remaining: number | null;
}

/** read from the answer, or null when absent or nonsense */
export const remainingOf = (res: Response): number | null => {
  const v = res.headers.get('x-remaining');
  const n = v === null ? NaN : Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
};

export async function requestSheet(photos: Photo[], style: StyleId, signal?: AbortSignal): Promise<SheetAnswer> {
  let token = '';
  try {
    token = await turnstileToken();
  } catch {
    throw new SheetError('Verifica non riuscita: ricarica la pagina e riprova.');
  }
  const body = new FormData();
  for (const p of photos) body.append('image', p.blob, p.name.replace(/\.\w+$/, '') + (p.blob.type === 'image/webp' ? '.webp' : '.png'));
  body.append('style', style);
  if (token) body.append('cf-turnstile-response', token);
  let res: Response;
  try {
    res = await fetch('/api/stickers', { method: 'POST', body, signal, headers: tester.key ? { 'x-tester': tester.key } : {} });
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    throw new SheetError('Connessione non riuscita: controlla la rete e riprova.');
  }
  checkAnswer(res);
  if (!res.ok) {
    const out = (await res.json().catch(() => null)) as { message?: string } | null;
    const err = new SheetError(out?.message ?? FAILED);
    err.remaining = remainingOf(res);
    throw err;
  }
  const out = (await res.json().catch(() => null)) as { data?: { b64_json?: string }[] } | null;
  const b64 = out?.data?.[0]?.b64_json;
  if (!b64) throw new SheetError(FAILED);
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return { sheet: new Blob([bytes], { type: 'image/png' }), remaining: remainingOf(res) };
}
