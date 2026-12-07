/**
 * Download formats: where a cut sticker goes on the file it is saved as. Pure geometry and names;
 * the page does the drawing and the encoding (OffscreenCanvas).
 *
 * - original: the sticker as cut, untouched;
 * - whatsapp: WebP 512×512 exactly, the sticker centred inside a 16 px margin, at most 100 KB;
 * - telegram: PNG with the long side exactly 512 (the other at most 512), no margin, at most 512 KB.
 */

export const FORMATS = ['original', 'whatsapp', 'telegram'] as const;
export type ExportFormat = (typeof FORMATS)[number];

export const isFormat = (v: unknown): v is ExportFormat => typeof v === 'string' && (FORMATS as readonly string[]).includes(v);

export const STICKER_SIZE = 512;
export const WHATSAPP_MARGIN = 16;
export const WHATSAPP_MAX_BYTES = 100 * 1024;
export const TELEGRAM_MAX_BYTES = 512 * 1024;
/** WhatsApp wants a pack of at least 3 stickers */
export const WHATSAPP_MIN_PACK = 3;
/** WebP qualities to try, best first, until the file fits in WHATSAPP_MAX_BYTES */
export const WEBP_QUALITIES = [0.9, 0.8, 0.7, 0.6, 0.5] as const;

export const MIME: Record<ExportFormat, 'image/png' | 'image/webp'> = {
  original: 'image/png',
  whatsapp: 'image/webp',
  telegram: 'image/png',
};
const EXT: Record<ExportFormat, string> = { original: 'png', whatsapp: 'webp', telegram: 'png' };

/** The file's size and where the sticker is drawn in it, all in whole pixels. */
export interface Placement {
  width: number;
  height: number;
  x: number;
  y: number;
  drawWidth: number;
  drawHeight: number;
}

/** Scales w×h to fit inside box×box (up or down), keeping its shape; both sides at least 1. */
function fit(w: number, h: number, box: number): { w: number; h: number } {
  const k = box / Math.max(w, h);
  return { w: Math.max(1, Math.min(box, Math.round(w * k))), h: Math.max(1, Math.min(box, Math.round(h * k))) };
}

export function placement(format: ExportFormat, width: number, height: number): Placement {
  if (!(width >= 1 && height >= 1)) throw new RangeError('a sticker is at least 1×1');
  const w = Math.round(width);
  const h = Math.round(height);
  if (format === 'original') return { width: w, height: h, x: 0, y: 0, drawWidth: w, drawHeight: h };
  if (format === 'telegram') {
    const f = fit(w, h, STICKER_SIZE);
    return { width: f.w, height: f.h, x: 0, y: 0, drawWidth: f.w, drawHeight: f.h };
  }
  const inner = STICKER_SIZE - 2 * WHATSAPP_MARGIN;
  const f = fit(w, h, inner);
  return {
    width: STICKER_SIZE,
    height: STICKER_SIZE,
    x: Math.floor((STICKER_SIZE - f.w) / 2),
    y: Math.floor((STICKER_SIZE - f.h) / 2),
    drawWidth: f.w,
    drawHeight: f.h,
  };
}

/** adesivo-01.png … adesivo-09.webp (index from 0) */
export const stickerFileName = (index: number, format: ExportFormat): string =>
  `adesivo-${String(index + 1).padStart(2, '0')}.${EXT[format]}`;

/** adesivi-AAAA-MM-GG.zip, local date */
export function zipFileName(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `adesivi-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}.zip`;
}

export const SHEET_FILE_NAME = 'foglio-adesivi.png';
