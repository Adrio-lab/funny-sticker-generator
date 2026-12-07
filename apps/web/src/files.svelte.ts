/**
 * The visitor's files: photos, the last sheet and the stickers cut from it. Kept in IndexedDB,
 * never in localStorage (too big) and never sent anywhere except the photos, when "Crea" is pressed.
 */
import { clearAll, get, put } from './idb';

export interface Photo { id: string; blob: Blob; name: string }
export interface Sticker { id: string; png: Blob; width: number; height: number }

const KEYS = { photos: 'photos', sheet: 'sheet', stickers: 'stickers' } as const;

const isBlob = (v: unknown): v is Blob => v instanceof Blob;
const goodPhoto = (p: Photo) => p && typeof p.id === 'string' && isBlob(p.blob);
const goodSticker = (s: Sticker) => s && typeof s.id === 'string' && isBlob(s.png) && s.width > 0 && s.height > 0;

class Files {
  photos = $state.raw<Photo[]>([]);
  sheet = $state.raw<Blob | null>(null);
  stickers = $state.raw<Sticker[]>([]);

  private urls = new Map<string, string>();
  /** an address the page can show a file with (made once per id) */
  url(id: string, blob: Blob): string {
    let u = this.urls.get(id);
    if (!u) this.urls.set(id, (u = URL.createObjectURL(blob)));
    return u;
  }
  private forget(ids: Iterable<string>) {
    for (const id of ids) {
      const u = this.urls.get(id);
      if (u) URL.revokeObjectURL(u);
      this.urls.delete(id);
    }
  }

  /** Reads what this browser kept; a broken save is simply ignored. */
  async load() {
    const [photos, sheet, stickers] = await Promise.all([
      get<Photo[]>(KEYS.photos),
      get<Blob>(KEYS.sheet),
      get<Sticker[]>(KEYS.stickers),
    ]);
    // a save from when the limit was 5: the first 3 (MAX_PHOTOS, not imported to keep this file free of photos.ts)
    this.photos = Array.isArray(photos) ? photos.filter(goodPhoto).slice(0, 3) : [];
    this.sheet = isBlob(sheet) ? sheet : null;
    this.stickers = Array.isArray(stickers) ? stickers.filter(goodSticker) : [];
  }

  async setPhotos(list: Photo[]) {
    const keep = new Set(list.map((p) => p.id));
    this.forget(this.photos.filter((p) => !keep.has(p.id)).map((p) => p.id));
    this.photos = list;
    await put(KEYS.photos, list).catch(() => {});
  }

  /** a new sheet replaces the old one only once it is here */
  async setSheet(sheet: Blob, stickers: Sticker[]) {
    this.forget(['sheet', ...this.stickers.map((s) => s.id)]);
    this.sheet = sheet;
    this.stickers = stickers;
    await Promise.all([put(KEYS.sheet, sheet), put(KEYS.stickers, stickers)]).catch(() => {});
  }

  /** "Cancella tutto" */
  async clear() {
    this.forget([...this.urls.keys()]);
    this.photos = [];
    this.sheet = null;
    this.stickers = [];
    await clearAll().catch(() => {});
  }
}

export const files = new Files();
