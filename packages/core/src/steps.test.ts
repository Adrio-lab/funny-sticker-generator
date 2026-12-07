import { describe, expect, it } from 'vitest';
import { clampStep, STEPS } from './steps';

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
});
