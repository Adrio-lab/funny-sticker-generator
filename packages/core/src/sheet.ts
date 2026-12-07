/**
 * Cutting a sticker sheet (a transparent PNG with stickers on a 3x3 grid) into single stickers.
 * Pure pixel work: the page decodes the PNG, this finds the pieces.
 *
 * 1. every pixel with some opacity belongs to a piece; pieces are the 4-connected islands;
 * 2. big islands are stickers; tiny ones close to a sticker (confetti, dots) join it, the rest are dust;
 * 3. if that does not give a sensible number of stickers (two touching, for example), cut along the grid instead.
 */
import type { Pixels } from './pixels';

export interface CutSticker {
  /** where it was on the sheet */
  x: number;
  y: number;
  width: number;
  height: number;
  /** RGBA, the sticker alone (bits of neighbours removed), fully opaque inside */
  data: Uint8ClampedArray;
}

export interface CutOptions {
  /** the grid the sheet was asked for */
  cols?: number;
  rows?: number;
  /** below this opacity a pixel is empty */
  alphaMin?: number;
  /** above this opacity a pixel is made fully opaque (the model leaves stickers at ~254) */
  alphaSolid?: number;
}

interface Island { id: number; size: number; x0: number; y0: number; x1: number; y1: number }

/** Labels the 4-connected islands of opaque pixels. Iterative, so big sheets do not overflow the stack. */
function islands(p: Pixels, alphaMin: number): { label: Int32Array; list: Island[] } {
  const { width: W, height: H, data } = p;
  const label = new Int32Array(W * H);
  const list: Island[] = [];
  const stack: number[] = [];
  for (let s = 0; s < W * H; s++) {
    if (label[s] || data[s * 4 + 3] <= alphaMin) continue;
    const isl: Island = { id: list.length + 1, size: 0, x0: W, y0: H, x1: -1, y1: -1 };
    label[s] = isl.id;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % W;
      const y = (i - x) / W;
      isl.size++;
      if (x < isl.x0) isl.x0 = x;
      if (x > isl.x1) isl.x1 = x;
      if (y < isl.y0) isl.y0 = y;
      if (y > isl.y1) isl.y1 = y;
      if (x > 0) visit(i - 1);
      if (x < W - 1) visit(i + 1);
      if (y > 0) visit(i - W);
      if (y < H - 1) visit(i + W);
    }
    list.push(isl);
  }
  return { label, list };

  function visit(j: number) {
    if (!label[j] && data[j * 4 + 3] > alphaMin) {
      label[j] = list.length + 1;
      stack.push(j);
    }
  }
}

/** Gap between two boxes, in pixels (0 when they touch or overlap). */
const gap = (a: Island, b: Island) =>
  Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1), Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1));

/** Copies the pixels of the given islands inside a box: everything else in the box becomes transparent. */
function crop(p: Pixels, label: Int32Array, ids: Set<number>, x0: number, y0: number, x1: number, y1: number, solid: number, pad = 2): CutSticker {
  const bx = Math.max(0, x0 - pad);
  const by = Math.max(0, y0 - pad);
  const w = Math.min(p.width - 1, x1 + pad) - bx + 1;
  const h = Math.min(p.height - 1, y1 + pad) - by + 1;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (by + y) * p.width + bx + x;
      if (!ids.has(label[i])) continue;
      const o = (y * w + x) * 4;
      out[o] = p.data[i * 4];
      out[o + 1] = p.data[i * 4 + 1];
      out[o + 2] = p.data[i * 4 + 2];
      const a = p.data[i * 4 + 3];
      out[o + 3] = a >= solid ? 255 : a;
    }
  }
  return { x: bx, y: by, width: w, height: h, data: out };
}

export function cutSheet(p: Pixels, o: CutOptions = {}): CutSticker[] {
  const cols = o.cols ?? 3;
  const rows = o.rows ?? 3;
  const alphaMin = o.alphaMin ?? 16;
  const solid = o.alphaSolid ?? 200;
  const { label, list } = islands(p, alphaMin);
  const cellArea = (p.width / cols) * (p.height / rows);
  // a sticker covers a good part of its cell; dust is a few pixels
  const big = list.filter((i) => i.size >= cellArea * 0.08);
  const small = list.filter((i) => i.size < cellArea * 0.08);
  const near = Math.round(Math.min(p.width / cols, p.height / rows) * 0.06);
  const groups = big.map((b) => ({ ids: new Set([b.id]), ...b }));
  for (const s of small) {
    if (s.size < 12) continue; // dust
    let best: (typeof groups)[number] | null = null;
    let bestGap = Infinity;
    for (const g of groups) {
      const d = gap(s, g);
      if (d < bestGap) {
        bestGap = d;
        best = g;
      }
    }
    if (best && bestGap <= near) {
      best.ids.add(s.id);
      best.x0 = Math.min(best.x0, s.x0);
      best.y0 = Math.min(best.y0, s.y0);
      best.x1 = Math.max(best.x1, s.x1);
      best.y1 = Math.max(best.y1, s.y1);
    }
  }
  const tooWide = groups.some((g) => g.x1 - g.x0 > (p.width / cols) * 1.3 || g.y1 - g.y0 > (p.height / rows) * 1.3);
  if (groups.length >= Math.ceil((cols * rows) / 2) && groups.length <= cols * rows && !tooWide) {
    // reading order: by grid row, then left to right
    const rowOf = (g: Island) => Math.floor(((g.y0 + g.y1) / 2 / p.height) * rows);
    groups.sort((a, b) => rowOf(a) - rowOf(b) || a.x0 - b.x0);
    return groups.map((g) => crop(p, label, g.ids, g.x0, g.y0, g.x1, g.y1, solid));
  }
  return cutByGrid(p, label, list, cols, rows, solid);
}

/** Fallback: one sticker per grid cell, cropped to what is opaque in it. */
function cutByGrid(p: Pixels, label: Int32Array, list: Island[], cols: number, rows: number, solid: number): CutSticker[] {
  const out: CutSticker[] = [];
  const all = new Set(list.filter((i) => i.size >= 12).map((i) => i.id));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx0 = Math.round((c * p.width) / cols);
      const cx1 = Math.round(((c + 1) * p.width) / cols) - 1;
      const cy0 = Math.round((r * p.height) / rows);
      const cy1 = Math.round(((r + 1) * p.height) / rows) - 1;
      let x0 = cx1;
      let y0 = cy1;
      let x1 = cx0 - 1;
      let y1 = cy0 - 1;
      for (let y = cy0; y <= cy1; y++) {
        for (let x = cx0; x <= cx1; x++) {
          if (!all.has(label[y * p.width + x])) continue;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
      if (x1 < x0) continue; // empty cell
      // only this cell, no margin: a sticker spilling into the next cell is cut at the line
      out.push(crop(p, label, all, x0, y0, x1, y1, solid, 0));
    }
  }
  return out;
}
