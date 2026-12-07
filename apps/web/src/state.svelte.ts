/** Shared state of the path: landing screen or step. Phase 3 adds photos, style, stickers and saving. */
import { clampStep, STEPS } from '@fsg/core';

export { STEPS };

export const app = $state({
  /** the landing screen, before the four steps */
  intro: true,
  /** 0..3 */
  step: 0,
});

export const go = (to: number) => {
  app.step = clampStep(to);
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
