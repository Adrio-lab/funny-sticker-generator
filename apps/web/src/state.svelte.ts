/**
 * Shared state of the path: landing screen, step and choices (localStorage, see Saved in the core).
 * The files themselves are in files.svelte.ts (IndexedDB).
 */
import { DEFAULT_SAVED, loadSaved, reachableStep, SAVE_KEY, type Saved, STEPS } from '@fsg/core';
import { files } from './files.svelte';

export { STEPS };

function readSaved(): Saved {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return loadSaved(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULT_SAVED };
  }
}

const start = readSaved();

export const app = $state({
  ...start,
  /** false until the files are read: until then the page cannot know which step it can show */
  ready: false,
  /** sheets the visitor can still make today, once the server said so */
  remaining: null as number | null,
});

/** what the steps can count on */
export const progress = () => ({ photos: files.photos.length, stickers: files.stickers.length });

export function save() {
  const { intro, step, style, selected, format } = app;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: start.v, intro, step, style, selected, format } satisfies Saved));
  } catch {
    /* private windows may refuse: nothing to do */
  }
}

/** Reads the files, then opens the saved step if it still has something to show. */
export async function boot() {
  await files.load();
  const ids = new Set(files.stickers.map((s) => s.id));
  app.selected = app.selected.filter((id) => ids.has(id));
  app.step = reachableStep(app.step, progress());
  app.ready = true;
}

/** Moves to a step, never past what can be shown. */
export const go = (to: number) => {
  app.step = reachableStep(to, progress());
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
};
