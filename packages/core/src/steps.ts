/** The steps of the path, in order, after the landing screen. */
export const STEPS = ['photos', 'style', 'stickers', 'done'] as const;
export type Step = (typeof STEPS)[number];

/** Keeps a step number inside the path (0 … last). */
export const clampStep = (n: number): number =>
  Number.isInteger(n) ? Math.max(0, Math.min(STEPS.length - 1, n)) : 0;

/** What the visitor has so far, as counts. */
export interface Progress { photos: number; stickers: number }

/** Can this step be shown? Style and stickers need photos (or stickers already made); download needs stickers. */
export function canReach(step: number, p: Progress): boolean {
  switch (clampStep(step)) {
    case 0: return true;
    case 1: return p.photos > 0;
    case 2: return p.photos > 0 || p.stickers > 0;
    default: return p.stickers > 0;
  }
}

/** The step to show for a saved one: the furthest reachable step not after it (a reload never opens an empty screen). */
export function reachableStep(step: number, p: Progress): number {
  for (let s = clampStep(step); s > 0; s--) if (canReach(s, p)) return s;
  return 0;
}
