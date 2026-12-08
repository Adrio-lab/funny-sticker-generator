/**
 * "Boo scende": the little game while the stickers are being made. Pure rules, no drawing.
 *
 * Boo hangs from the ceiling of a castle; a tap (or the space bar) sends it down, and it floats back up on its own.
 * Chandeliers hang from the ceiling and come from the right: dip under them.
 * (In the code they are still "spikes": anything hanging that Boo must not touch.) The first seconds are free,
 * then the spikes come faster and closer. The score grows evenly with the time survived.
 * Now and then a chandelier trembles from the moment it appears: it falls as it comes close and shatters on the floor.
 * That one must not be dipped under (it would land on Boo): stay up and it falls past.
 *
 * Everything is in fractions of the (square) play area: x from the left, y from the top, 0…1.
 */

export interface Spike {
  /** left edge */
  x: number;
  width: number;
  /** how far it hangs down from the ceiling, chain and candles included */
  length: number;
  /** a loose one: trembles, falls when it comes close, shatters on the floor */
  falls?: boolean;
  /** how far it has fallen, and how fast */
  drop?: number;
  fallV?: number;
  /** on the floor in pieces: harmless */
  broken?: boolean;
}

export interface Run {
  /** seconds played */
  t: number;
  /** Boo's top edge, and its speed (down is positive) */
  y: number;
  vy: number;
  speed: number;
  spikes: Spike[];
  /** seconds left before the next spike */
  gap: number;
  over: boolean;
}

export const RUN = {
  booX: 0.18,
  booSize: 0.15,
  ceiling: 0.07,
  floor: 0.95,
  /** pulls Boo back up to the ceiling */
  lift: 3.4,
  /** the push down of a tap: Boo dips about kick² / (2 · lift) ≈ 0.45 */
  kick: 1.75,
  /** seconds without spikes at the start */
  grace: 5,
  startSpeed: 0.546,
  maxSpeed: 1.365,
  /** speed added each second after the grace time (full speed about 50 s later) */
  speedUp: 0.01625,
  /** after this many seconds past the grace time, spikes are as close and long as they get */
  hardAfter: 60,
  pointsPerSecond: 10,
  /** loose chandeliers: only after this many seconds past the grace time, and this often */
  fallsAfter: 12,
  fallsChance: 0.22,
  /** a loose one lets go this many seconds before it would be right above Boo, and falls this fast */
  fallLead: 0.9,
  gravity: 1,
} as const;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export const newRun = (): Run => ({ t: 0, y: RUN.ceiling, vy: 0, speed: RUN.startSpeed, spikes: [], gap: 0, over: false });

/** 0 during the grace time, up to 1 when the game is as hard as it gets */
export const difficulty = (r: Run) => Math.min(1, Math.max(0, (r.t - RUN.grace) / RUN.hardAfter));

/** grows evenly with the time survived */
export const score = (r: Run) => Math.floor(r.t * RUN.pointsPerSecond + 1e-6);

/** a tap: down from the ceiling (only from up there, like a jump only from the ground) */
export function tap(r: Run): void {
  if (r.over || r.y > RUN.ceiling + 0.02) return;
  r.vy = RUN.kick;
}

/**
 * How far a spike reaches down at a given x. A chandelier: its whole width reaches the bottom of its candles
 * (the chain above is thin, but Boo comes from below, so only the bottom matters).
 */
export function reach(s: Spike, x: number): number {
  return x < s.x || x > s.x + s.width ? 0 : RUN.ceiling + s.length;
}

/** does a spike touch Boo? A forgiving box: a bit smaller than the drawing */
export function hits(r: Run, s: Spike): boolean {
  if (s.broken) return false;
  const pad = RUN.booSize * 0.18;
  const left = RUN.booX + pad;
  const right = RUN.booX + RUN.booSize - pad;
  const top = r.y + pad;
  const bottom = r.y + RUN.booSize - pad;
  if (s.x > right || s.x + s.width < left) return false;
  const drop = s.drop ?? 0;
  if (RUN.ceiling + drop > bottom) return false; // fallen below Boo
  for (let i = 0; i <= 4; i++) if (reach(s, lerp(left, right, i / 4)) + drop > top) return true;
  return false;
}

/** Moves the game on by dt seconds. `random` gives numbers in [0, 1), so tests can fix it. */
export function step(r: Run, dt: number, random: () => number = Math.random): void {
  if (r.over) return;
  r.t += dt;
  const d = difficulty(r);
  r.speed = Math.min(RUN.maxSpeed, RUN.startSpeed + RUN.speedUp * Math.max(0, r.t - RUN.grace));

  // Boo: pushed down by a tap, pulled back up to the ceiling
  r.vy -= RUN.lift * dt;
  r.y += r.vy * dt;
  if (r.y <= RUN.ceiling) {
    r.y = RUN.ceiling;
    r.vy = 0;
  }
  if (r.y + RUN.booSize >= RUN.floor) {
    r.y = RUN.floor - RUN.booSize;
    r.vy = Math.min(r.vy, 0);
  }

  // the spikes come from the right, closer and longer as it gets harder
  for (const s of r.spikes) {
    s.x -= r.speed * dt;
    if (!s.falls || s.broken) continue;
    // a loose one lets go when it is fallLead seconds away from Boo, and shatters when it hits the floor
    const ahead = s.x + s.width / 2 - (RUN.booX + RUN.booSize / 2);
    if (s.fallV === undefined && ahead < r.speed * RUN.fallLead) s.fallV = 0;
    if (s.fallV !== undefined) {
      s.fallV += RUN.gravity * dt;
      s.drop = (s.drop ?? 0) + s.fallV * dt;
      if (RUN.ceiling + s.drop + s.length >= RUN.floor) {
        s.drop = RUN.floor - RUN.ceiling - s.length;
        s.broken = true;
      }
    }
  }
  r.spikes = r.spikes.filter((s) => s.x + s.width > -0.05);
  if (r.t >= RUN.grace) {
    // counted in time, not distance: Boo always has time to float back up before the next one (a dip lasts ~1 s)
    r.gap -= dt;
    if (r.gap <= 0) {
      const s: Spike = { x: 1.02, width: lerp(0.11, 0.16, random()), length: lerp(0.18, lerp(0.26, 0.35, d), random()) };
      if (r.t - RUN.grace >= RUN.fallsAfter && random() < RUN.fallsChance) {
        s.falls = true;
        s.drop = 0;
      }
      r.spikes.push(s);
      r.gap = lerp(lerp(1.9, 1.25, d), lerp(3, 1.8, d), random());
    }
  }

  if (r.spikes.some((s) => hits(r, s))) r.over = true;
}
