import { describe, expect, it } from 'vitest';
import { isFormat, placement, stickerFileName, WHATSAPP_MARGIN, zipFileName } from './formats';

describe('placement', () => {
  it('leaves the original untouched', () => {
    expect(placement('original', 301, 287)).toEqual({ width: 301, height: 287, x: 0, y: 0, drawWidth: 301, drawHeight: 287 });
  });

  it('whatsapp: always 512×512, centred inside the 16 px margin', () => {
    for (const [w, h] of [[301, 287], [120, 300], [900, 400], [64, 64], [1, 500]]) {
      const p = placement('whatsapp', w, h);
      expect([p.width, p.height]).toEqual([512, 512]);
      expect(Math.max(p.drawWidth, p.drawHeight)).toBe(512 - 2 * WHATSAPP_MARGIN);
      expect(p.x).toBeGreaterThanOrEqual(WHATSAPP_MARGIN);
      expect(p.y).toBeGreaterThanOrEqual(WHATSAPP_MARGIN);
      expect(p.x + p.drawWidth).toBeLessThanOrEqual(512 - WHATSAPP_MARGIN);
      expect(p.y + p.drawHeight).toBeLessThanOrEqual(512 - WHATSAPP_MARGIN);
      // centred to the pixel
      expect(Math.abs(p.x - (512 - p.x - p.drawWidth))).toBeLessThanOrEqual(1);
      expect(Math.abs(p.y - (512 - p.y - p.drawHeight))).toBeLessThanOrEqual(1);
      for (const v of Object.values(p)) expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('whatsapp: a small sticker is enlarged, its shape kept', () => {
    const p = placement('whatsapp', 100, 50);
    expect([p.drawWidth, p.drawHeight]).toEqual([480, 240]);
    expect([p.x, p.y]).toEqual([16, 136]);
  });

  it('telegram: the long side is exactly 512, no margin', () => {
    expect(placement('telegram', 300, 200)).toEqual({ width: 512, height: 341, x: 0, y: 0, drawWidth: 512, drawHeight: 341 });
    expect(placement('telegram', 200, 1000)).toMatchObject({ width: 102, height: 512 });
    expect(placement('telegram', 512, 512)).toMatchObject({ width: 512, height: 512 });
    expect(placement('telegram', 2, 1000)).toMatchObject({ width: 1, height: 512 });
  });

  it('refuses an empty sticker', () => {
    expect(() => placement('whatsapp', 0, 10)).toThrow(RangeError);
    expect(() => placement('telegram', Number.NaN, 10)).toThrow(RangeError);
  });
});

describe('names', () => {
  it('numbers the stickers from 01, with the extension of the format', () => {
    expect(stickerFileName(0, 'original')).toBe('adesivo-01.png');
    expect(stickerFileName(8, 'whatsapp')).toBe('adesivo-09.webp');
    expect(stickerFileName(2, 'telegram')).toBe('adesivo-03.png');
  });

  it('dates the zip with the local day', () => {
    expect(zipFileName(new Date(2026, 11, 7, 23, 59))).toBe('adesivi-2026-12-07.zip');
  });

  it('knows its formats', () => {
    expect(isFormat('whatsapp')).toBe(true);
    expect(isFormat('gif')).toBe(false);
    expect(isFormat(3)).toBe(false);
  });
});
