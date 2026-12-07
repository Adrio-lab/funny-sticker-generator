/** Sheet PNG → one PNG per sticker. Runs in a worker when it can, in the page otherwise. */
import { cutSheet } from '@fsg/core';

export interface Piece { png: Blob; width: number; height: number }

/** The pixel work, shared by the worker and the page. */
export async function cutPixels(sheet: Blob, cut: typeof cutSheet): Promise<Piece[]> {
  const bitmap = await createImageBitmap(sheet);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pieces = cut(ctx.getImageData(0, 0, canvas.width, canvas.height));
  return Promise.all(
    pieces.map(async (p) => {
      const c = new OffscreenCanvas(p.width, p.height);
      c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
      return { png: await c.convertToBlob({ type: 'image/png' }), width: p.width, height: p.height };
    }),
  );
}

function inWorker(sheet: Blob): Promise<Piece[]> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./cut.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ ok: boolean; pieces?: Piece[]; message?: string }>) => {
      w.terminate();
      if (e.data.ok && e.data.pieces) resolve(e.data.pieces);
      else reject(new Error(e.data.message));
    };
    w.onerror = (e) => {
      w.terminate();
      reject(new Error(e.message));
    };
    w.postMessage(sheet);
  });
}

export async function cutStickers(sheet: Blob): Promise<Piece[]> {
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    try {
      return await inWorker(sheet);
    } catch {
      /* an old browser without module workers: do it here */
    }
  }
  return cutPixels(sheet, cutSheet);
}
