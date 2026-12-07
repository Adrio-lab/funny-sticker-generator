/** The steps of the path, in order, after the landing screen. */
export const STEPS = ['photos', 'style', 'stickers', 'done'] as const;
export type Step = (typeof STEPS)[number];

/** Keeps a step number inside the path (0 … last). */
export const clampStep = (n: number): number =>
  Number.isInteger(n) ? Math.max(0, Math.min(STEPS.length - 1, n)) : 0;
