/**
 * Download formats, page side: draws each chosen sticker into its file (see placement in the core),
 * packs several in a ZIP, or hands them to the phone's share sheet ("Salva nelle Foto").
 */
import {
  type ExportFormat,
  MIME,
  placement,
  SHEET_FILE_NAME,
  stickerFileName,
  TELEGRAM_MAX_BYTES,
  WEBP_QUALITIES,
  WHATSAPP_MAX_BYTES,
  zipFileName,
} from '@fsg/core';
import { zipSync } from 'fflate';
import type { Sticker } from './files.svelte';

/** Can this browser write WebP? (Safari before 17 writes PNG instead, silently) */
let webp: Promise<boolean> | null = null;
export function canWriteWebp(): Promise<boolean> {
  return (webp ??= (async () => {
    try {
      const c = new OffscreenCanvas(2, 2);
      c.getContext('2d')!.fillRect(0, 0, 1, 1); // a canvas without a context refuses to encode
      const b = await c.convertToBlob({ type: 'image/webp' });
      return b.type === 'image/webp';
    } catch {
      return false;
    }
  })());
}

/** One sticker → its file in this format. */
export async function encodeSticker(s: Sticker, format: ExportFormat): Promise<Blob> {
  if (format === 'original') return s.png;
  const p = placement(format, s.width, s.height);
  const bitmap = await createImageBitmap(s.png);
  const canvas = new OffscreenCanvas(p.width, p.height);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, p.x, p.y, p.drawWidth, p.drawHeight);
  bitmap.close();
  if (format === 'telegram') {
    const png = await canvas.convertToBlob({ type: 'image/png' });
    if (png.size <= TELEGRAM_MAX_BYTES || !(await canWriteWebp())) return png;
    return canvas.convertToBlob({ type: 'image/webp', quality: 0.9 });
  }
  // whatsapp: the best quality that fits in 100 KB
  let out: Blob | null = null;
  for (const quality of WEBP_QUALITIES) {
    out = await canvas.convertToBlob({ type: MIME.whatsapp, quality });
    if (out.size <= WHATSAPP_MAX_BYTES) break;
  }
  return out!;
}

/** The chosen stickers as files, numbered as on the sheet (adesivo-03 stays 03 even when 1 and 2 are left out). */
export async function stickerFiles(all: Sticker[], chosen: Set<string>, format: ExportFormat): Promise<File[]> {
  const picked = all.map((s, i) => ({ s, i })).filter(({ s }) => chosen.has(s.id));
  return Promise.all(
    picked.map(async ({ s, i }) => {
      const blob = await encodeSticker(s, format);
      return new File([blob], stickerFileName(i, format), { type: blob.type });
    }),
  );
}

/** Several files → one ZIP (stored, not compressed: PNG and WebP already are). */
export async function zipFiles(list: File[], date = new Date()): Promise<File> {
  const entries: Record<string, Uint8Array> = {};
  for (const f of list) entries[f.name] = new Uint8Array(await f.arrayBuffer());
  const bytes = zipSync(entries, { level: 0 });
  return new File([bytes], zipFileName(date), { type: 'application/zip' });
}

export const sheetFile = (sheet: Blob) => new File([sheet], SHEET_FILE_NAME, { type: 'image/png' });

export function download(file: File) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** iPhone and iPad: the share sheet is the way to put images in Photos */
export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isPhone = () => isIos() || /Android|Mobi/i.test(navigator.userAgent);

/** On a phone, the share sheet when it takes these files; false elsewhere. */
export const canShareFiles = (list: File[]) => isPhone() && list.length > 0 && !!navigator.canShare?.({ files: list });

/** The chosen stickers exactly as cut (transparent PNG): ready at once, no drawing needed. */
export const originalFiles = (all: Sticker[], chosen: Set<string>): File[] =>
  all.flatMap((s, i) => (chosen.has(s.id) ? [new File([s.png], stickerFileName(i, 'original'), { type: 'image/png' })] : []));

/**
 * 'shared' | 'closed' (the visitor closed the sheet) | 'again' (the browser wants a fresh tap: Safari refuses a share
 * that comes too long after the tap). Other failures throw, and the caller falls back to a download.
 */
export async function shareFiles(list: File[]): Promise<'shared' | 'closed' | 'again'> {
  try {
    await navigator.share({ files: list });
    return 'shared';
  } catch (e) {
    const name = (e as Error)?.name;
    if (name === 'AbortError') return 'closed';
    if (name === 'NotAllowedError') return 'again';
    throw e;
  }
}
