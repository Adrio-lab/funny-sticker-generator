/**
 * The look of "Boo scende", in the app's own language: flat colour blocks (the pastel tokens), plain geometric
 * shapes that move a little, big painted words, black for what hurts. The castle is a row of rooms, each one a
 * colour block; it slides at half the speed of the game, for depth. Sizes are fractions of the square area S.
 */
import type { Spike } from '@fsg/core';

type Ctx = CanvasRenderingContext2D;

export const INK = '#1d1d1b';
const WHITE = '#ffffff';
const SUN = '#F2B705';
const FLAME = '#E4572E';
const PURPLE = '#7B5CF0';
/** a colour mixed with white: k = 0 keeps it, 1 is white */
const soft = (hex: string, k: number) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 255 * k).toString(16).padStart(2, '0')).join('');
/** each room: the wall (a pastel block of the app, softened so Boo and the chandeliers stand out) and a deeper tint for things and words */
const tint = (wall: string, deep: string) => [soft(wall, 0.5), soft(deep, 0.32)] as const;
const ROOM = {
  lilac: tint('#c5b0f4', '#9f84ea'),
  cream: tint('#f4ecd6', '#dcc994'),
  mint: tint('#c8e6cd', '#8fc79c'),
  coral: tint('#f3c9b6', '#e59c7f'),
  lime: tint('#dceeb1', '#b0d06f'),
};
type Room = keyof typeof ROOM;

/** what a room draws on its wall: x is the room's left edge (px), t the time (s) for the little movements */
type Paint = (g: Ctx, x: number, S: number, floor: number, t: number, deep: string) => void;

const circle = (g: Ctx, x: number, y: number, r: number, fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};
const box = (g: Ctx, x: number, y: number, w: number, h: number, fill: string, r = 0) => {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const tri = (g: Ctx, pts: number[], fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fill();
};
/** a candle flame: a circle that breathes, each on its own beat */
const flicker = (g: Ctx, x: number, y: number, r: number, t: number, seed: number, fill = SUN) =>
  circle(g, x, y, r * (1 + 0.18 * Math.sin(t * 9 + seed * 2.3) + 0.08 * Math.sin(t * 23 + seed)), fill);

/** big painted words, the way WeTransfer writes on its walls */
function words(g: Ctx, lines: string[], x: number, y: number, S: number, fill: string, size = 0.085) {
  g.fillStyle = fill;
  g.font = `800 ${Math.round(S * size)}px Inter, system-ui, sans-serif`;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  lines.forEach((l, i) => g.fillText(l, x, y + i * S * size * 1.02));
}

// ---- the things on the walls

const door: Paint = (g, x, S, floor, _t, deep) => {
  const w = 0.17 * S, h = 0.4 * S;
  box(g, x, floor - h + w / 2, w, h - w / 2, WHITE);
  circle(g, x + w / 2, floor - h + w / 2, w / 2, WHITE);
  box(g, x + w * 0.2, floor - h * 0.62, w * 0.6, h * 0.62, deep, w * 0.06);
  circle(g, x + w * 0.7, floor - h * 0.32, S * 0.012, WHITE);
};

const painting: Paint = (g, x, S, _f, t, deep) => {
  const w = 0.24 * S, h = 0.17 * S, y = 0.24 * S;
  box(g, x, y, w, h, WHITE, S * 0.01);
  g.save();
  g.beginPath();
  g.rect(x + S * 0.016, y + S * 0.016, w - S * 0.032, h - S * 0.032);
  g.clip();
  box(g, x, y, w, h, '#dff0ff');
  circle(g, x + w * 0.7, y + h * (0.42 + 0.06 * Math.sin(t * 1.3)), h * 0.16, SUN); // the sun rises and sets
  tri(g, [x, y + h, x + w * 0.35, y + h * 0.45, x + w * 0.7, y + h], deep);
  tri(g, [x + w * 0.4, y + h, x + w * 0.7, y + h * 0.6, x + w, y + h], INK);
  g.restore();
};

const table: Paint = (g, x, S, floor, t, deep) => {
  const w = 0.24 * S, top = floor - 0.14 * S;
  box(g, x, top, w, S * 0.025, deep, S * 0.006);
  box(g, x + w * 0.1, top, S * 0.02, floor - top, deep);
  box(g, x + w * 0.9 - S * 0.02, top, S * 0.02, floor - top, deep);
  box(g, x + w * 0.25, top - S * 0.06, S * 0.018, S * 0.06, WHITE, S * 0.004);
  flicker(g, x + w * 0.25 + S * 0.009, top - S * 0.075, S * 0.012, t, 1);
  // a pear and an apple: a ghost's breakfast
  circle(g, x + w * 0.62, top - S * 0.02, S * 0.02, FLAME);
  circle(g, x + w * 0.76, top - S * 0.022, S * 0.022, ROOM.lime[1]);
};

/** the easter egg: Cutting Mat Wallpaper, the sister app, as a little mat pinned on the wall */
const cuttingMat: Paint = (g, x, S, _f, t) => {
  const w = 0.3 * S, h = 0.21 * S, y = 0.25 * S;
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate(-0.06 + 0.02 * Math.sin(t * 0.8));
  box(g, -w / 2, -h / 2, w, h, '#1D7A55', S * 0.016);
  g.strokeStyle = '#E4F0EA';
  g.lineWidth = Math.max(1, S * 0.004);
  const i = S * 0.02;
  g.strokeRect(-w / 2 + i, -h / 2 + i, w - 2 * i, h - 2 * i);
  g.beginPath();
  for (const k of [1 / 3, 2 / 3]) { g.moveTo(-w / 2 + i + (w - 2 * i) * k, -h / 2 + i); g.lineTo(-w / 2 + i + (w - 2 * i) * k, h / 2 - i); }
  g.moveTo(-w / 2 + i, 0);
  g.lineTo(w / 2 - i, 0);
  g.stroke();
  g.setLineDash([S * 0.008, S * 0.008]);
  g.beginPath();
  g.moveTo(-w / 2 + i, h / 2 - i);
  g.lineTo(w / 2 - i, -h / 2 + i);
  g.stroke();
  g.setLineDash([]);
  // the round Boo of its icon
  circle(g, 0, 0, h * 0.2, '#1D7A55');
  circle(g, 0, 0, h * 0.15, '#E4F0EA');
  circle(g, h * 0.07, -h * 0.01, h * 0.018 * 1.4, '#1D7A55');
  circle(g, h * 0.02, -h * 0.035, h * 0.018 * 1.4, '#1D7A55');
  // a pin
  circle(g, 0, -h / 2 + S * 0.01, S * 0.012, FLAME);
  g.restore();
};

const shelf: Paint = (g, x, S, _f, _t, deep) => {
  const w = 0.24 * S, y = 0.62 * S;
  box(g, x, y, w, S * 0.02, deep, S * 0.004);
  const books: [number, number, string][] = [[0.07, 0.024, PURPLE], [0.09, 0.02, WHITE], [0.06, 0.026, SUN], [0.08, 0.02, INK]];
  let bx = x + S * 0.01;
  for (const [h, bw, c] of books) {
    box(g, bx, y - h * S, bw * S, h * S, c, S * 0.003);
    bx += bw * S + S * 0.004;
  }
  // a plant: a pot and three leaves
  const px = x + w * 0.8;
  tri(g, [px - S * 0.025, y - S * 0.04, px + S * 0.025, y - S * 0.04, px + S * 0.018, y, px - S * 0.018, y], FLAME);
  circle(g, px, y - S * 0.065, S * 0.02, ROOM.mint[1]);
  circle(g, px - S * 0.02, y - S * 0.05, S * 0.016, ROOM.mint[1]);
  circle(g, px + S * 0.02, y - S * 0.05, S * 0.016, ROOM.mint[1]);
};

const fireplace: Paint = (g, x, S, floor, t, deep) => {
  const w = 0.36 * S, h = 0.27 * S, top = floor - h;
  box(g, x - S * 0.015, top - S * 0.03, w + S * 0.03, S * 0.03, WHITE, S * 0.006);
  box(g, x, top, w, h, deep);
  const ow = w * 0.58, ox = x + (w - ow) / 2, oy = top + h * 0.28;
  g.fillStyle = INK;
  g.beginPath();
  g.moveTo(ox, floor);
  g.lineTo(ox, oy + ow / 2);
  g.arc(ox + ow / 2, oy + ow / 2, ow / 2, Math.PI, 0);
  g.lineTo(ox + ow, floor);
  g.fill();
  // the fire: triangles that dance
  for (let k = 0; k < 3; k++) {
    const fx = ox + ow * (0.3 + k * 0.2);
    const fh = S * (0.07 + 0.02 * Math.sin(t * 7 + k * 2)) * (k === 1 ? 1.3 : 1);
    tri(g, [fx - S * 0.025, floor - S * 0.02, fx, floor - S * 0.02 - fh, fx + S * 0.025, floor - S * 0.02], k === 1 ? SUN : FLAME);
  }
  box(g, ox + ow * 0.15, floor - S * 0.022, ow * 0.7, S * 0.016, deep, S * 0.006);
};

const window_: Paint = (g, x, S, _f, t, deep) => {
  const r = 0.1 * S, cx = x + r, cy = 0.33 * S;
  circle(g, cx, cy, r, WHITE);
  circle(g, cx, cy, r * 0.84, '#2b2d5c');
  // the moon goes by, stars blink
  circle(g, cx + r * 0.3 * Math.cos(t * 0.4), cy - r * 0.25, r * 0.26, '#fff6d8');
  circle(g, cx - r * 0.45, cy + r * 0.3, S * 0.004 * (1 + Math.sin(t * 5)), WHITE);
  circle(g, cx - r * 0.1, cy + r * 0.5, S * 0.003 * (1 + Math.sin(t * 4 + 1)), WHITE);
  box(g, cx - S * 0.004, cy - r * 0.84, S * 0.008, r * 1.68, WHITE);
  box(g, cx - r * 0.84, cy - S * 0.004, r * 1.68, S * 0.008, WHITE);
  box(g, cx - r * 1.1, cy + r * 0.98, r * 2.2, S * 0.018, deep, S * 0.006);
};

const candelabra: Paint = (g, x, S, floor, t, deep) => {
  const cx = x + 0.06 * S, top = floor - 0.34 * S;
  tri(g, [cx - S * 0.045, floor, cx, floor - S * 0.04, cx + S * 0.045, floor], deep);
  box(g, cx - S * 0.007, top + S * 0.05, S * 0.014, floor - top - S * 0.08, deep);
  box(g, cx - S * 0.06, top + S * 0.05, S * 0.12, S * 0.014, deep, S * 0.006);
  [-0.055, 0, 0.055].forEach((dx, k) => {
    box(g, cx + dx * S - S * 0.008, top, S * 0.016, S * 0.05, WHITE, S * 0.003);
    flicker(g, cx + dx * S, top - S * 0.016, S * 0.011, t, k + 3);
  });
};

const broom: Paint = (g, x, S, floor, t, deep) => {
  g.save();
  g.translate(x + 0.05 * S, floor);
  g.rotate(-0.28 + 0.04 * Math.sin(t * 1.7)); // it wants to sweep
  box(g, -S * 0.007, -S * 0.36, S * 0.014, S * 0.3, deep, S * 0.006);
  tri(g, [-S * 0.04, 0, -S * 0.014, -S * 0.075, S * 0.014, -S * 0.075, S * 0.04, 0], SUN);
  g.restore();
};

const clock: Paint = (g, x, S, floor, t, deep) => {
  const cx = x + 0.08 * S, cy = 0.3 * S, r = 0.065 * S;
  box(g, cx - r * 0.7, cy, r * 1.4, floor - cy, deep, S * 0.01);
  // the pendulum
  const a = 0.35 * Math.sin(t * 3.2);
  g.save();
  g.translate(cx, cy + r);
  g.rotate(a);
  box(g, -S * 0.003, 0, S * 0.006, S * 0.14, WHITE);
  circle(g, 0, S * 0.14, S * 0.018, SUN);
  g.restore();
  circle(g, cx, cy, r, WHITE);
  g.strokeStyle = INK;
  g.lineCap = 'round';
  g.lineWidth = Math.max(1.5, S * 0.007);
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + r * 0.7 * Math.sin(t * 2), cy - r * 0.7 * Math.cos(t * 2));
  g.moveTo(cx, cy);
  g.lineTo(cx + r * 0.45 * Math.sin(t / 6), cy - r * 0.45 * Math.cos(t / 6));
  g.stroke();
};

const heart: Paint = (g, x, S, _f, t) => {
  const s = S * 0.05 * (1 + 0.08 * Math.sin(t * 6)), cx = x + s, cy = 0.5 * S;
  circle(g, cx - s * 0.5, cy, s * 0.55, FLAME);
  circle(g, cx + s * 0.5, cy, s * 0.55, FLAME);
  tri(g, [cx - s * 1.03, cy + s * 0.15, cx, cy + s * 1.2, cx + s * 1.03, cy + s * 0.15], FLAME);
};

/** words on a wall, at a height (fraction of S) */
const say = (lines: string[], y = 0.17, size = 0.085): Paint => (g, x, S, _f, _t, deep) => words(g, lines, x, y * S, S, deep, size);

/** the castle, room after room: [colour, width, [what, where (from the room's left edge)]…]; it repeats */
const ROOMS: [Room, number, [Paint, number][]][] = [
  ['lilac', 0.95, [[say(["IT'S TIME", 'TO SHOW UP']), 0.06], [door, 0.66]]],
  ['cream', 0.85, [[painting, 0.1], [table, 0.48]]],
  ['mint', 0.8, [[cuttingMat, 0.1], [shelf, 0.48]]],
  ['coral', 1.1, [[say(['MAKE A DONATION', 'TO SUPPORT BOO'], 0.15, 0.075), 0.06], [fireplace, 0.5]]],
  ['lime', 0.8, [[window_, 0.08], [candelabra, 0.45], [broom, 0.64]]],
  ['lilac', 0.9, [[clock, 0.08], [say(["DON'T", 'LOOK UP'], 0.4), 0.3]]],
  ['cream', 0.85, [[say(['BOO', 'LOVES', 'YOU'], 0.17, 0.09), 0.08], [heart, 0.56], [shelf, 0.5]]],
  ['mint', 0.75, [[painting, 0.12], [door, 0.5]]],
];
const LENGTH = ROOMS.reduce((n, [, w]) => n + w, 0);

/** the castle behind, slid by `offset` (fractions of S); t (s) moves the little things */
export function drawWall(g: Ctx, S: number, offset: number, ceiling: number, floor: number, t: number) {
  g.save();
  const start = -(offset % LENGTH);
  for (let round = 0; round < 2; round++) {
    let at = start + round * LENGTH;
    for (const [room, w, things] of ROOMS) {
      if (at < 1 && at + w > 0) {
        const [wall, deep] = ROOM[room];
        const x = at * S;
        box(g, x, 0, w * S + 1, S, wall);
        box(g, x, floor * S, w * S + 1, S - floor * S, deep); // the floor of the room
        g.save();
        g.beginPath();
        g.rect(x, 0, w * S, S);
        g.clip();
        for (const [paint, dx] of things) paint(g, x + dx * S, S, floor * S, t, deep);
        g.restore();
      }
      at += w;
    }
  }
  // the ceiling: a black beam, where the chandeliers hang from
  box(g, 0, 0, S, ceiling * S, INK);
  g.restore();
}

/**
 * A chandelier, all geometry and all black, filling its spike's box exactly (what you see is what hurts).
 * A loose one trembles from the moment it appears, orange flames, its chain broken at the top, dust falling from the ceiling;
 * it falls with its broken chain, then lies on the floor in pieces.
 */
export function drawChandelier(g: Ctx, S: number, s: Spike, ceiling: number, t: number) {
  if (s.broken) return drawShards(g, S, s, t);
  const drop = (s.drop ?? 0) * S;
  const falling = drop > 0;
  g.save();
  if (s.falls) {
    // the tremble: quick and small while it hangs, a slow spin once it lets go
    const anchorX = (s.x + s.width / 2) * S, anchorY = ceiling * S;
    if (!falling) {
      g.translate(S * 0.006 * Math.sin(t * 47 + s.x * 30), S * 0.003 * Math.sin(t * 61));
      g.translate(anchorX, anchorY);
      g.rotate(0.05 * Math.sin(t * 38 + s.x * 9));
      g.translate(-anchorX, -anchorY);
      // dust falling from where it hangs
      for (let k = 0; k < 3; k++) {
        const p = (t * 1.6 + k / 3 + s.x) % 1;
        circle(g, anchorX + S * 0.02 * Math.sin(k * 2.1 + p * 3), anchorY + S * (0.01 + p * 0.12), S * 0.004 * (1 - p), INK);
      }
    } else {
      g.translate(0, drop);
      const mid = (ceiling + s.length / 2) * S;
      g.translate(anchorX, mid);
      g.rotate(Math.min(0.5, drop / S) * 0.35 * Math.sin(s.x * 13));
      g.translate(-anchorX, -mid);
    }
  }
  drawHanging(g, S, s, ceiling, t);
  g.restore();
}

function drawHanging(g: Ctx, S: number, s: Spike, ceiling: number, t: number) {
  const left = s.x * S, w = s.width * S, cx = left + w / 2;
  const top = ceiling * S, bottom = (ceiling + s.length) * S;
  const bh = Math.min(s.length * 0.55, 0.11) * S;
  const body = bottom - bh;
  // the chain: a line of beads (a loose one: broken at the top, a gap and an open link)
  const from = s.falls ? top + S * 0.035 : top;
  box(g, cx - S * 0.0025, from, S * 0.005, body + bh * 0.45 - from, INK);
  for (let y = top + S * 0.02; y < body + bh * 0.3; y += S * 0.028) if (!s.falls || y > from) circle(g, cx, y, S * 0.0065, INK);
  if (s.falls) {
    box(g, cx - S * 0.0025, top, S * 0.005, S * 0.014, INK);
    g.strokeStyle = INK;
    g.lineWidth = Math.max(1, S * 0.004);
    g.beginPath();
    g.arc(cx, from - S * 0.002, S * 0.008, Math.PI * 0.15, Math.PI * 0.85, true);
    g.stroke();
  }
  // the bar, the bowl under it, the drop at the bottom
  const barY = body + bh * 0.42;
  box(g, left, barY, w, bh * 0.13, INK, bh * 0.06);
  g.fillStyle = INK;
  g.beginPath();
  g.arc(cx, barY + bh * 0.1, w * 0.2, 0, Math.PI);
  g.fill();
  circle(g, cx, bottom - bh * 0.09, bh * 0.09, INK);
  // four candles with breathing flames
  [0.08, 0.32, 0.68, 0.92].forEach((k, i) => {
    const x = left + w * k;
    const ch = i === 0 || i === 3 ? bh * 0.24 : bh * 0.18;
    box(g, x - w * 0.035, barY - ch, w * 0.07, ch, INK, w * 0.01);
    flicker(g, x, barY - ch - bh * 0.09, bh * (s.falls ? 0.085 : 0.065), t, i + s.x * 10, s.falls ? FLAME : INK); // a loose one: orange flames, at a glance
  });
}

/** a chandelier in pieces on the floor: the bowl cracked in two, candles lying down, shards around (flames out) */
function drawShards(g: Ctx, S: number, s: Spike, t: number) {
  const w = s.width * S, cx = (s.x + s.width / 2) * S;
  const floor = (s.length + (s.drop ?? 0) + 0.07) * S; // its bottom lay on the floor
  const r = w * 0.3;
  g.save();
  // the two halves of the bowl, tipped apart
  for (const side of [-1, 1]) {
    g.save();
    g.translate(cx + side * r * 0.7, floor);
    g.rotate(side * 0.5);
    g.fillStyle = INK;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, r, side < 0 ? Math.PI / 2 : 0, side < 0 ? Math.PI : Math.PI / 2);
    g.closePath();
    g.fill();
    g.restore();
  }
  // the bar, snapped, and the candles lying around
  box(g, cx - w * 0.55, floor - S * 0.012, w * 0.4, S * 0.012, INK, S * 0.004);
  box(g, cx + w * 0.2, floor - S * 0.012, w * 0.36, S * 0.012, INK, S * 0.004);
  [-0.85, -0.6, 0.65, 0.95].forEach((k) => box(g, cx + k * w - w * 0.06, floor - w * 0.07, w * 0.12, w * 0.07, INK, w * 0.01));
  // shards: little black triangles thrown about
  const pieces = [-1.1, -0.75, -0.3, 0.15, 0.45, 0.8, 1.2];
  pieces.forEach((k, i) => {
    const x = cx + k * w, sz = S * (0.012 + 0.006 * ((i * 7) % 3));
    tri(g, [x - sz, floor, x + sz * 0.3, floor - sz * 1.6, x + sz, floor], INK);
  });
  // a last wisp of smoke from a candle
  const p = (t * 0.7 + s.x) % 1;
  circle(g, cx + w * 0.65 + S * 0.01 * Math.sin(p * 6), floor - w * 0.1 - S * 0.06 * p, S * 0.007 * (1 - p), soft(INK, 0.6));
  g.restore();
}
