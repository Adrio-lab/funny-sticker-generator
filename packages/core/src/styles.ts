/**
 * The sticker styles the visitor can pick. Only the id travels to the server, which owns the prompts:
 * no free text from the page ever reaches the model.
 */
export const STYLE_IDS = ['meme', 'cartoon', 'kawaii', 'retro'] as const;
export type StyleId = (typeof STYLE_IDS)[number];

export interface Style {
  id: StyleId;
  /** tile label */
  name: string;
  /** one short line under the name */
  hint: string;
}

export const STYLES: readonly Style[] = [
  { id: 'meme', name: 'Meme', hint: 'Espressioni esagerate e umorismo assurdo' },
  { id: 'cartoon', name: 'Cartoon', hint: 'Linee pulite e colori pieni' },
  { id: 'kawaii', name: 'Kawaii', hint: 'Tenero, pastello, occhi grandi' },
  { id: 'retro', name: 'Retrò', hint: 'Grana, colori sbiaditi, anni ’70' },
];

/** the recommended one, pre-selected and used when the step is skipped */
export const DEFAULT_STYLE: StyleId = 'meme';

export const isStyle = (v: unknown): v is StyleId => typeof v === 'string' && (STYLE_IDS as readonly string[]).includes(v);

/** Any value → a known style (unknown → the default). */
export const styleOf = (v: unknown): StyleId => (isStyle(v) ? v : DEFAULT_STYLE);
