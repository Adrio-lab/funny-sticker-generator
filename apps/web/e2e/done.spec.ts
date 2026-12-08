import { expect, type Page, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { fakeServer, photos, reveal, sheetB64 } from './helpers';

/** Through the whole path with a fake server, up to "Pronti". */
async function toDone(page: Page, keep?: number[]) {
  const server = fakeServer(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Crea' }).click();
  await page.getByTestId('photo-input').setInputFiles(await photos(page, 1));
  await page.getByRole('button', { name: 'Continua' }).click();
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();
  await server.release({ b64: await sheetB64(page), remaining: '2' });
  await reveal(page);
  const boxes = page.getByRole('group', { name: 'Adesivi' }).getByRole('checkbox');
  await expect(boxes).toHaveCount(9);
  if (keep) for (let i = 0; i < 9; i++) if (!keep.includes(i + 1)) await boxes.nth(i).uncheck({ force: true });
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.getByRole('heading', { name: 'Pronti' })).toBeVisible();
}

async function downloaded(page: Page, click: () => Promise<void>) {
  const wait = page.waitForEvent('download');
  await click();
  const d = await wait;
  const chunks: Buffer[] = [];
  for await (const c of (await d.createReadStream())!) chunks.push(c as Buffer);
  return { name: d.suggestedFilename(), bytes: Buffer.concat(chunks) };
}

interface Measure { type: string; width: number; height: number; corners: number[]; box: [number, number, number, number] | null }
/** Decodes a file in the browser and measures it: size, corner alpha, box of the opaque pixels. */
function measure(page: Page, bytes: Buffer | Uint8Array, type: string): Promise<Measure> {
  return page.evaluate(
    async ({ b64, type }) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bin], { type }));
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const g = c.getContext('2d')!;
      g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, bmp.width, bmp.height).data;
      const a = (x: number, y: number) => d[(y * bmp.width + x) * 4 + 3];
      let x0 = bmp.width, y0 = bmp.height, x1 = -1, y1 = -1;
      for (let y = 0; y < bmp.height; y++)
        for (let x = 0; x < bmp.width; x++)
          if (a(x, y) > 16) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const W = bmp.width - 1, H = bmp.height - 1;
      return { type, width: bmp.width, height: bmp.height, corners: [a(0, 0), a(W, 0), a(0, H), a(W, H)],
        box: x1 < 0 ? null : ([x0, y0, x1, y1] as [number, number, number, number]) };
    },
    { b64: Buffer.from(bytes).toString('base64'), type },
  );
}

const today = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `adesivi-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.zip`;
};

test('Originale: a ZIP with the chosen stickers, numbered as on the sheet, untouched', async ({ page }) => {
  await toDone(page, [1, 3, 4, 5, 6, 7, 9]);
  // one black button, nothing to choose
  await expect(page.getByRole('radio')).toHaveCount(0);
  const { name, bytes } = await downloaded(page, () => page.getByRole('button', { name: 'Scarica 7 adesivi' }).click());
  expect(name).toBe(today());
  const zip = unzipSync(new Uint8Array(bytes));
  expect(Object.keys(zip).sort()).toEqual(['adesivo-01.png', 'adesivo-03.png', 'adesivo-04.png', 'adesivo-05.png', 'adesivo-06.png', 'adesivo-07.png', 'adesivo-09.png']);
  const m = await measure(page, zip['adesivo-01.png'], 'image/png');
  expect(m.width).toBeGreaterThanOrEqual(240);
  expect(m.width).toBeLessThanOrEqual(246);
  expect(m.corners).toEqual([0, 0, 0, 0]);
  await expect(page.getByRole('status')).toContainText('Adesivi scaricati');
});

test('on a computer there is no Condividi, and one sticker downloads as a PNG', async ({ page }) => {
  await fakeShare(page);
  await toDone(page, [5]);
  await expect(page.getByRole('button', { name: 'Condividi' })).toHaveCount(0);
  const { name, bytes } = await downloaded(page, () => page.getByRole('button', { name: 'Scarica adesivo' }).click());
  expect(name).toBe('adesivo-05.png');
  const m = await measure(page, bytes, 'image/png');
  expect(m.corners).toEqual([0, 0, 0, 0]);
  await expect(page.getByRole('status')).toContainText('Adesivo scaricato');
});

test('the whole sheet, from the small underlined link at the bottom', async ({ page }) => {
  await toDone(page, [1, 2]);
  const { name, bytes } = await downloaded(page, () => page.getByRole('button', { name: 'Scarica il foglio intero' }).click());
  expect(name).toBe('foglio-adesivi.png');
  const m = await measure(page, bytes, 'image/png');
  expect([m.width, m.height]).toEqual([1024, 1024]);
});

test('the BTC address goes to the clipboard, with a confirmation; PayPal is a link', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await toDone(page);
  await expect(page.getByRole('button', { name: 'Copia link' })).toHaveCount(0);
  await page.getByRole('button', { name: "Copia l'indirizzo Bitcoin per una donazione" }).click();
  await expect(page.getByRole('status')).toContainText('Indirizzo BTC copiato correttamente');
  await expect(page.getByRole('link', { name: 'Dona con PayPal' })).toHaveAttribute('href', /paypal\.me/);
});

test('Ricomincia asks first, then leaves nothing behind', async ({ page }) => {
  await toDone(page);
  await page.getByRole('button', { name: 'Ricomincia' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ricomincia' });
  await dialog.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.getByRole('heading', { name: 'Pronti' })).toBeVisible();
  await page.getByRole('button', { name: 'Ricomincia' }).click();
  await dialog.getByRole('button', { name: 'Ricomincia' }).click();
  await expect(page.getByRole('button', { name: 'Crea' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Crea' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Riprendi i tuoi adesivi' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Crea' }).click();
  try {
    await expect(page.getByRole('button', { name: 'Trascina o tocca' })).toBeVisible();
  } catch (e) {
    // seen only on GitHub, now and then: say what the page shows and what this browser still keeps
    throw new Error(`${(e as Error).message}
--- page ---
${await page.locator('body').innerText()}
--- kept ---
${await kept(page)}`);
  }
});

/** what localStorage and IndexedDB still hold, in short */
async function kept(page: Page) {
  return page.evaluate(async () => {
    const local = localStorage.getItem('fsg-state');
    const db = await new Promise<IDBDatabase>((ok, ko) => {
      const r = indexedDB.open('fsg', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    const all = (fn: 'getAllKeys' | 'getAll') => new Promise<unknown[]>((ok) => {
      const r = db.transaction('files').objectStore('files')[fn]();
      r.onsuccess = () => ok(r.result);
    });
    const [keys, values] = [await all('getAllKeys'), await all('getAll')];
    db.close();
    const size = (v: unknown) => (Array.isArray(v) ? `${v.length} items` : v instanceof Blob ? `blob ${v.size}` : typeof v);
    return `localStorage: ${local}
indexedDB: ${keys.map((k, i) => `${k}=${size(values[i])}`).join(', ') || 'empty'}`;
  });
}

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

/** A share sheet that records what it was given. `refuseFirst`: like Safari when the tap is too old. */
async function fakeShare(page: Page, o: { refuseFirst?: boolean; canShare?: boolean } = {}) {
  await page.addInitScript((o) => {
    const w = window as unknown as { shared: string[][]; refused: number };
    w.shared = [];
    w.refused = o.refuseFirst ? 1 : 0;
    Object.defineProperty(navigator, 'canShare', { value: () => o.canShare !== false });
    Object.defineProperty(navigator, 'share', {
      value: async (d: { files: File[] }) => {
        if (w.refused > 0) {
          w.refused--;
          throw new DOMException('Too late after the tap', 'NotAllowedError');
        }
        w.shared.push(d.files.map((f) => `${f.name}:${f.type}`));
      },
    });
  }, o);
}
const shared = (page: Page) => page.evaluate(() => (window as unknown as { shared: string[][] }).shared);

test.describe('on an iPhone', () => {
  test.use({ userAgent: IPHONE, viewport: { width: 390, height: 844 }, hasTouch: true });

  test('"Salva nelle Foto" comes first and sends the transparent PNGs to the share sheet', async ({ page }) => {
    await fakeShare(page);
    await toDone(page, [2, 4, 6]);
    const save = page.getByRole('button', { name: 'Salva nelle Foto' });
    await expect(save).toBeVisible();
    await expect(page.getByText('Nel menu che si apre scegli “Salva 3 immagini”.')).toBeVisible();
    // it is the first action of the card, above everything else
    const order = await page.locator('.card button').evaluateAll((bs) => bs.map((b) => b.textContent?.trim()));
    expect(order[0]).toBe('Salva nelle Foto');
    await save.click();
    await expect(page.getByRole('status')).toContainText('Salvati nelle Foto');
    expect(await shared(page)).toEqual([['adesivo-02.png:image/png', 'adesivo-04.png:image/png', 'adesivo-06.png:image/png']]);
  });

  test('Condividi, under Salva: the same transparent PNGs, and how to make a WhatsApp pack of them', async ({ page }) => {
    await fakeShare(page);
    await toDone(page, [1, 2, 3]);
    await expect(page.getByRole('region', { name: 'Per le app di chat' })).toHaveCount(0);
    const order = await page.locator('.card button').evaluateAll((bs) => bs.map((b) => b.textContent?.trim()));
    expect(order.slice(0, 3)).toEqual(['Salva nelle Foto', 'Condividi', 'Come farne un pacchetto WhatsApp']);
    await page.getByRole('button', { name: 'Condividi' }).click();
    await expect(page.getByRole('status')).toContainText('Adesivi condivisi');
    expect(await shared(page)).toEqual([['adesivo-01.png:image/png', 'adesivo-02.png:image/png', 'adesivo-03.png:image/png']]);
    await page.getByRole('button', { name: 'Come farne un pacchetto WhatsApp' }).click();
    const howto = page.getByRole('dialog', { name: 'Pacchetto WhatsApp' });
    await expect(howto.getByText('Sticker Maker')).toBeVisible();
    await expect(howto.getByText('Salva nelle Foto')).toBeVisible();
    await howto.getByRole('button', { name: 'Ho capito' }).click();
    await expect(howto).toBeHidden();
  });

  test('when Safari wants a fresh tap, the button says so and the second tap saves', async ({ page }) => {
    await fakeShare(page, { refuseFirst: true });
    await toDone(page);
    await page.getByRole('button', { name: 'Salva nelle Foto' }).click();
    await page.getByRole('button', { name: 'Tocca di nuovo per salvare' }).click();
    await expect(page.getByRole('status')).toContainText('Salvati nelle Foto');
    expect(await shared(page)).toHaveLength(1);
    // nothing was downloaded instead
  });

  test('the big view saves one sticker to Photos, and tells about the long press', async ({ page }) => {
    await fakeShare(page);
    await toDone(page);
    await page.getByRole('button', { name: 'Indietro' }).click();
    await page.getByRole('button', { name: 'Guarda l’adesivo 3 in grande' }).click();
    const dialog = page.getByRole('dialog', { name: 'Adesivo in grande' });
    await expect(dialog.getByText('tenere premuto')).toBeVisible();
    await dialog.getByRole('button', { name: 'Salva nelle Foto' }).click();
    await expect(page.getByRole('status')).toContainText('Salvato nelle Foto');
    expect(await shared(page)).toEqual([['adesivo-03.png:image/png']]);
  });

  test('a phone that cannot share files gets the ZIP', async ({ page }) => {
    await fakeShare(page, { canShare: false });
    await toDone(page, [1, 2]);
    const { name } = await downloaded(page, () => page.getByRole('button', { name: 'Salva nelle Foto' }).click());
    expect(name).toBe(today());
  });
});

test.describe('on Android', () => {
  test.use({ userAgent: ANDROID, viewport: { width: 412, height: 915 }, hasTouch: true });

  test('"Salva nella Galleria", without the iPhone hint', async ({ page }) => {
    await fakeShare(page);
    await toDone(page, [1]);
    await page.getByRole('button', { name: 'Salva nella Galleria' }).click();
    await expect(page.getByRole('status')).toContainText('Salvati nella Galleria');
    await expect(page.getByText('Nel menu che si apre')).toHaveCount(0);
    expect(await shared(page)).toEqual([['adesivo-01.png:image/png']]);
  });
});

test.describe('on a small iPhone (375 × 667)', () => {
  test.use({ userAgent: IPHONE, viewport: { width: 375, height: 667 }, hasTouch: true });

  test('"Salva nelle Foto" is on the first screen, no scrolling needed', async ({ page }) => {
    await fakeShare(page);
    await toDone(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    const save = page.getByRole('button', { name: 'Salva nelle Foto' });
    await expect(save).toBeInViewport({ ratio: 1 });
  });
});
