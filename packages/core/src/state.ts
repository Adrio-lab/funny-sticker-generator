/**
 * What the page keeps in localStorage between visits (the files themselves live in IndexedDB).
 * Never break a save: every field has a default, wrong or unknown fields are dropped.
 */
import { type ExportFormat, isFormat } from './formats';
import { clampStep } from './steps';
import { DEFAULT_STYLE, type StyleId, styleOf } from './styles';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'fsg-state';
/** a sheet has 9 stickers; a few spare places in case the model draws more */
const MAX_SELECTED = 12;

export interface Saved {
  v: typeof SAVE_VERSION;
  /** still on the landing screen */
  intro: boolean;
  /** 0..3, the step the visitor was on */
  step: number;
  style: StyleId;
  /** ids of the stickers chosen for download */
  selected: string[];
  /** null: not chosen yet, the page picks one for this device */
  format: ExportFormat | null;
}

export const DEFAULT_SAVED: Readonly<Saved> = { v: SAVE_VERSION, intro: true, step: 0, style: DEFAULT_STYLE, selected: [], format: null };

const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;

/** Any parsed JSON (or nothing) → a valid save. */
export function loadSaved(raw: unknown): Saved {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    v: SAVE_VERSION,
    intro: typeof o.intro === 'boolean' ? o.intro : DEFAULT_SAVED.intro,
    step: typeof o.step === 'number' ? clampStep(o.step) : DEFAULT_SAVED.step,
    style: styleOf(o.style),
    selected: Array.isArray(o.selected) ? [...new Set(o.selected.filter(isId))].slice(0, MAX_SELECTED) : [],
    format: isFormat(o.format) ? o.format : null,
  };
}
