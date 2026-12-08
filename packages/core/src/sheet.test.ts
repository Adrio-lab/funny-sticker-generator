import { describe, expect, it } from 'vitest';
import { cutSheet } from './sheet';

/** A 300x300 transparent sheet; `box` paints an opaque (alpha 254, like the model's) rectangle. */
function sheet() {
  const width = 300;
  const height = 300;
  const data = new Uint8ClampedArray(width * height * 4);
  const box = (x: number, y: number, w: number, h: number, a = 254, rgb = [200, 80, 20]) => {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) data.set([...rgb, a], (j * width + i) * 4);
  };
  return { p: { width, height, data }, box };
}

/** nine stickers, one per cell, 60x60 at the centre of each 100x100 cell */
function nine() {
  const s = sheet();
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s.box(c * 100 + 20, r * 100 + 20, 60, 60);
  return s;
}

describe('cutSheet', () => {
  it('finds the nine stickers in reading order, each cropped with a small margin', () => {
    const out = cutSheet(nine().p);
    expect(out).toHaveLength(9);
    expect(out.map((s) => [s.x, s.y])).toEqual([
      [18, 18], [118, 18], [218, 18], [18, 118], [118, 118], [218, 118], [18, 218], [118, 218], [218, 218],
    ]);
    for (const s of out) expect([s.width, s.height]).toEqual([64, 64]);
  });

  it('makes the stickers fully opaque and keeps the margin transparent', () => {
    const [s] = cutSheet(nine().p);
    const at = (x: number, y: number) => s.data[(y * s.width + x) * 4 + 3];
    expect(at(32, 32)).toBe(255);
    expect(at(0, 0)).toBe(0);
  });

  it('drops dust and the faint haze, keeps confetti that belongs to a sticker', () => {
    const s = nine();
    s.box(5, 150, 2, 2); // dust far from everything
    s.box(0, 0, 300, 1, 3); // haze below the opacity threshold
    s.box(84, 30, 4, 4); // confetti 4 px right of the first sticker
    const out = cutSheet(s.p);
    expect(out).toHaveLength(9);
    expect(out[0].width).toBe(88 - 18 + 2); // grown to include the confetti
  });

  it('cuts a neighbour out of a sticker box', () => {
    const s = sheet();
    // an L-shaped sticker in the first cell; the middle sticker's corner falls inside the L's box
    s.box(20, 20, 75, 10);
    s.box(20, 20, 10, 75);
    s.box(70, 70, 45, 45, 254, [0, 0, 255]); // stays clear of the other stickers
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if ((r || c) && !(r === 1 && c === 1)) s.box(c * 100 + 20, r * 100 + 20, 60, 60);
    const out = cutSheet(s.p);
    expect(out).toHaveLength(9);
    const l = out[0];
    expect([l.x, l.y, l.width, l.height]).toEqual([18, 18, 79, 79]);
    let blue = 0;
    for (let i = 0; i < l.data.length; i += 4) if (l.data[i + 2] === 255 && l.data[i + 3]) blue++;
    expect(blue).toBe(0);
  });

  it('falls back to the grid when stickers touch', () => {
    const s = nine();
    s.box(80, 40, 40, 10); // a bridge joining the first two stickers
    const out = cutSheet(s.p);
    expect(out).toHaveLength(9);
    // the first cell ends at its line, the second starts at it
    expect(out[0].x + out[0].width).toBeLessThanOrEqual(100);
    expect(out[1].x).toBeGreaterThanOrEqual(100);
  });

  it('keeps tall stickers whole when the model drew two rows instead of three (no grid line through them)', () => {
    const s = sheet();
    // six stickers, 70 wide and 130 tall, on two rows: each one crosses a grid line
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) s.box(c * 100 + 15, r * 150 + 10, 70, 130);
    const out = cutSheet(s.p);
    expect(out).toHaveLength(6);
    for (const x of out) expect([x.width, x.height]).toEqual([74, 134]);
    expect(out.map((x) => [x.x, x.y])).toEqual([[13, 8], [113, 8], [213, 8], [13, 158], [113, 158], [213, 158]]);
  });

  it('cuts along the grid only the piece where two stickers touch; the others stay whole', () => {
    const s = sheet();
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) s.box(c * 100 + 15, r * 150 + 10, 70, 130);
    s.box(80, 60, 40, 10); // the first two stuck together
    const out = cutSheet(s.p);
    // the stuck piece (side by side) is cut on the column line only: still six stickers, all whole in height
    expect(out).toHaveLength(6);
    expect(out.every((x) => x.height >= 130)).toBe(true); // the cut bits have no margin: 130, the others 134
    expect(out[0].x + out[0].width).toBeLessThanOrEqual(100);
    expect(out[1].x).toBeGreaterThanOrEqual(100);
  });

  it('returns nothing for an empty sheet', () => {
    expect(cutSheet(sheet().p)).toEqual([]);
  });
  it('returns the stickers it finds when the model drew fewer than nine', () => {
    const s = sheet();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (r !== 2 || c !== 2) s.box(c * 100 + 20, r * 100 + 20, 60, 60);
    const out = cutSheet(s.p);
    expect(out).toHaveLength(8);
    expect([out[7].x, out[7].y]).toEqual([118, 218]);
  });

  it('keeps the colours of the sticker untouched', () => {
    const s = sheet();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s.box(c * 100 + 20, r * 100 + 20, 60, 60, 254, [r * 50, c * 50, 99]);
    const out = cutSheet(s.p);
    const mid = (k: number) => Array.from(out[k].data.slice(((32 * out[k].width) + 32) * 4, ((32 * out[k].width) + 32) * 4 + 4));
    expect(mid(0)).toEqual([0, 0, 99, 255]);
    expect(mid(5)).toEqual([50, 100, 99, 255]);
  });
});
