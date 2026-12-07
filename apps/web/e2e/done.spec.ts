import { expect, type Page, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { fakeServer, photos, sheetB64 } from './helpers';

/** Through the whole path with a fake server, up to "Pronti". */
async function toDone(page: Page, keep?: number[]) {
  const server = fakeServer(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Crea' }).click();
  await page.getByTestId('photo-input').setInputFiles(await photos(page, 1));
  await page.getByRole('button', { name: 'Continua' }).click();
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();
  await server.release({ b64: await sheetB64(page), remaining: '2' });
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
  await expect(page.getByRole('radio', { name: 'Originale' })).toBeChecked();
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

test('WhatsApp: WebP 512 × 512, under 100 KB, centred inside the 16 px margin', async ({ page }) => {
  await toDone(page);
  await page.getByRole('radio', { name: 'WhatsApp' }).check({ force: true });
  await expect(page.getByText('WebP 512 × 512')).toBeVisible();
  const { bytes } = await downloaded(page, () => page.getByRole('button', { name: 'Scarica 9 adesivi' }).click());
  const zip = unzipSync(new Uint8Array(bytes));
  const names = Object.keys(zip).sort();
  expect(names).toHaveLength(9);
  for (const n of names) {
    expect(n).toMatch(/^adesivo-0\d\.webp$/);
    const file = zip[n];
    expect(file.byteLength).toBeLessThanOrEqual(100 * 1024);
    expect(Buffer.from(file.subarray(8, 12)).toString('latin1')).toBe('WEBP');
    const m = await measure(page, file, 'image/webp');
    expect([m.width, m.height]).toEqual([512, 512]);
    expect(m.corners).toEqual([0, 0, 0, 0]);
    const [x0, y0, x1, y1] = m.box!;
    expect(x0).toBeGreaterThanOrEqual(16);
    expect(y0).toBeGreaterThanOrEqual(16);
    expect(x1).toBeLessThanOrEqual(495);
    expect(y1).toBeLessThanOrEqual(495);
    // the disc fills the 480 px inside the margin (a pixel of anti-aliasing either way)
    expect(x1 - x0 + 1).toBeGreaterThanOrEqual(470);
  }
  // the format is kept
  await page.reload();
  await expect(page.getByRole('radio', { name: 'WhatsApp' })).toBeChecked();
});

test('Telegram, one sticker: a PNG with the long side at 512', async ({ page }) => {
  await toDone(page, [5]);
  await page.getByRole('radio', { name: 'Telegram' }).check({ force: true });
  const { name, bytes } = await downloaded(page, () => page.getByRole('button', { name: 'Scarica adesivo' }).click());
  expect(name).toBe('adesivo-05.png');
  const m = await measure(page, bytes, 'image/png');
  expect(Math.max(m.width, m.height)).toBe(512);
  expect(m.corners).toEqual([0, 0, 0, 0]);
  await expect(page.getByRole('status')).toContainText('Adesivo scaricato');
});

test('the whole sheet, and a WhatsApp pack too small says so', async ({ page }) => {
  await toDone(page, [1, 2]);
  const { name, bytes } = await downloaded(page, () => page.getByRole('button', { name: 'Scarica il foglio intero' }).click());
  expect(name).toBe('foglio-adesivi.png');
  const m = await measure(page, bytes, 'image/png');
  expect([m.width, m.height]).toEqual([1024, 1024]);
  await page.getByRole('radio', { name: 'WhatsApp' }).check({ force: true });
  await expect(page.getByText('WhatsApp vuole almeno 3 adesivi')).toBeVisible();
});

test('Copia link and the BTC address go to the clipboard, with a confirmation', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await toDone(page);
  await page.getByRole('button', { name: 'Copia link' }).click();
  await expect(page.getByRole('status')).toContainText('Link copiato');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(page.url()).origin + '/');
  await page.getByRole('button', { name: "Copia l'indirizzo Bitcoin per una donazione" }).click();
  await expect(page.getByRole('status')).toContainText('Indirizzo BTC copiato correttamente');
  await expect(page.getByRole('link', { name: 'Dona con PayPal' })).toHaveAttribute('href', /paypal\.me/);
});

test('Cancella tutto asks first, then leaves nothing behind', async ({ page }) => {
  await toDone(page);
  await page.getByRole('button', { name: 'Cancella tutto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancella tutto' });
  await dialog.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.getByRole('heading', { name: 'Pronti' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancella tutto' }).click();
  await dialog.getByRole('button', { name: 'Cancella' }).click();
  await expect(page.getByRole('button', { name: 'Crea' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Crea' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Riprendi i tuoi adesivi' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Crea' }).click();
  await expect(page.getByRole('button', { name: 'Trascina o tocca' })).toBeVisible();
});

test.describe('on an iPhone', () => {
  test.use({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    viewport: { width: 390, height: 844 },
  });

  test('WhatsApp is suggested and "Salva nelle Foto" hands the files to the share sheet', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { shared: string[] };
      w.shared = [];
      Object.defineProperty(navigator, 'canShare', { value: () => true });
      Object.defineProperty(navigator, 'share', { value: async (d: { files: File[] }) => { w.shared = d.files.map((f) => `${f.name}:${f.type}`); } });
    });
    await toDone(page, [2, 4, 6]);
    await expect(page.getByRole('radio', { name: 'WhatsApp' })).toBeChecked();
    await page.getByRole('button', { name: 'Salva nelle Foto' }).click();
    await expect(page.getByRole('status')).toContainText('Salvati nelle Foto');
    expect(await page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual([
      'adesivo-02.webp:image/webp', 'adesivo-04.webp:image/webp', 'adesivo-06.webp:image/webp',
    ]);
  });
});
