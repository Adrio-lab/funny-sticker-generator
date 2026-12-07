import { describe, expect, it } from 'vitest';
import { canReach, clampStep, reachableStep, STEPS } from './steps';

describe('steps', () => {
  it('has the four steps of the plan, in order', () => {
    expect(STEPS).toEqual(['photos', 'style', 'stickers', 'done']);
  });

  it('keeps a step number inside the path', () => {
    expect(clampStep(-1)).toBe(0);
    expect(clampStep(2)).toBe(2);
    expect(clampStep(9)).toBe(3);
    expect(clampStep(1.5)).toBe(0);
    expect(clampStep(Number.NaN)).toBe(0);
  });

  it('opens a step only when there is something to show on it', () => {
    const none = { photos: 0, stickers: 0 };
    const photos = { photos: 2, stickers: 0 };
    const made = { photos: 2, stickers: 9 };
    expect([0, 1, 2, 3].map((n) => canReach(n, none))).toEqual([true, false, false, false]);
    expect([0, 1, 2, 3].map((n) => canReach(n, photos))).toEqual([true, true, true, false]);
    expect([0, 1, 2, 3].map((n) => canReach(n, made))).toEqual([true, true, true, true]);
    // stickers kept, photos removed: the result and the download still open
    expect(canReach(2, { photos: 0, stickers: 9 })).toBe(true);
  });

  it('a reload goes back to the furthest step that still has something to show', () => {
    expect(reachableStep(3, { photos: 2, stickers: 9 })).toBe(3);
    expect(reachableStep(3, { photos: 2, stickers: 0 })).toBe(2);
    expect(reachableStep(2, { photos: 0, stickers: 0 })).toBe(0);
    expect(reachableStep(3, { photos: 0, stickers: 9 })).toBe(3);
    expect(reachableStep(1, { photos: 0, stickers: 9 })).toBe(0);
    expect(reachableStep(-4, { photos: 5, stickers: 9 })).toBe(0);
  });
});
