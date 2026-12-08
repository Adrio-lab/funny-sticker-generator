/**
 * Making a sheet: photos → server → sheet → stickers. Lives here, not in a screen, so going back and
 * forth does not lose it. The old stickers are replaced only when the new ones are here.
 */
import { cutStickers } from './cut';
import { files, type Sticker } from './files.svelte';
import { SheetError, requestSheet } from './sheet-request';
import { app } from './state.svelte';

const FAILED = 'La generazione non è riuscita: riprova tra poco.';

class Maker {
  /** when the sheet being made was asked for (performance.now), null when nothing is being made */
  started = $state<number | null>(null);
  error = $state('');
  /** how many stickers the last sheet gave, when fewer than nine */
  short = $state(0);
  /**
   * The new stickers are here but not shown yet: the waiting screen stays (ring full, purple) until the visitor,
   * done with the little game, taps "Vedi i tuoi adesivi". Not kept across a reload: then they are simply shown.
   */
  held = $state(false);
  private controller: AbortController | null = null;

  get making() {
    return this.started !== null;
  }

  /** the waiting screen: while making, and while the finished stickers wait for the end of the game */
  get waiting() {
    return this.making || this.held;
  }

  /** "Vedi i tuoi adesivi" */
  reveal() {
    this.held = false;
  }

  async make() {
    if (this.making || !files.photos.length) return;
    this.started = performance.now();
    this.error = '';
    this.held = false;
    this.controller = new AbortController();
    try {
      const { sheet, remaining } = await requestSheet(files.photos, app.style, this.controller.signal);
      const pieces = await cutStickers(sheet);
      if (!pieces.length) throw new SheetError('Nel foglio non ho trovato adesivi: riprova.');
      const stamp = Date.now().toString(36);
      const stickers: Sticker[] = pieces.map((p, i) => ({ id: `${stamp}-${i}`, ...p }));
      await files.setSheet(sheet, stickers);
      app.selected = stickers.map((s) => s.id);
      app.remaining = remaining;
      this.short = stickers.length < 9 ? stickers.length : 0;
      this.held = true;
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return;
      this.error = e instanceof SheetError ? e.message : FAILED;
      if (e instanceof SheetError && e.remaining !== null) app.remaining = e.remaining;
    } finally {
      this.started = null;
      this.controller = null;
    }
  }

  /** "Annulla": stops waiting (what the server already started may still count for today) */
  cancel() {
    this.controller?.abort();
  }
}

export const maker = new Maker();
