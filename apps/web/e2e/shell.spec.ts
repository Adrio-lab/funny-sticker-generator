import { expect, type Page, test } from '@playwright/test';

/** Puts files in the app's IndexedDB store, as the app itself would after an upload or a sheet. */
async function seed(page: Page, what: { photos?: number; stickers?: number }) {
  await page.evaluate(async ({ photos = 0, stickers = 0 }) => {
    const square = async (hue: number) => {
      const c = new OffscreenCanvas(64, 64);
      const g = c.getContext('2d')!;
      g.fillStyle = `hsl(${hue} 70% 50%)`;
      g.fillRect(8, 8, 48, 48);
      return c.convertToBlob({ type: 'image/png' });
    };
    const db = await new Promise<IDBDatabase>((ok, ko) => {
      const r = indexedDB.open('fsg', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    const put = (key: string, value: unknown) =>
      new Promise<void>((ok, ko) => {
        const r = db.transaction('files', 'readwrite').objectStore('files').put(value, key);
        r.onsuccess = () => ok();
        r.onerror = () => ko(r.error);
      });
    if (photos) {
      const list = [];
      for (let i = 0; i < photos; i++) list.push({ id: `p${i}`, name: `foto-${i}.png`, blob: await square(i * 60) });
      await put('photos', list);
    }
    if (stickers) {
      const list = [];
      for (let i = 0; i < stickers; i++) list.push({ id: `s${i}`, png: await square(i * 40), width: 64, height: 64 });
      await put('sheet', await square(0));
      await put('stickers', list);
    }
    db.close();
  }, what);
}

const heading = (page: Page, name: string) => page.getByRole('heading', { name });
/** the app has read its files and saved its own state: a save written by hand after this is not overwritten */
const ready = (page: Page) => page.getByRole('button', { name: 'Crea' }).waitFor();
const next = (page: Page) => page.getByRole('button', { name: 'Continua' });

test('without photos the path stops at the first step', async ({ page }) => {
  await page.goto('/');
  await expect(heading(page, 'Adesivi dalle tue foto')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Riprendi i tuoi adesivi' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Crea' }).click();
  await expect(heading(page, 'Quali foto usiamo?')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  await expect(next(page)).toBeDisabled();
  await expect(page.getByRole('img', { name: 'Il foglio di adesivi, ancora vuoto' })).toBeVisible();
  await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('button', { name: 'Crea' })).toBeVisible();
});

test('with photos: the sheet shows them, and a reload stays on the same step', async ({ page }) => {
  await page.goto('/');
  await seed(page, { photos: 2 });
  await page.reload();
  await page.getByRole('button', { name: 'Crea' }).click();
  const sheet = page.getByRole('img', { name: 'Le tue foto, da cui nasceranno gli adesivi' });
  // first step: the photos float round, one each
  await expect(sheet.locator('img')).toHaveCount(2);
  await next(page).click();
  await expect(heading(page, 'Che stile vuoi?')).toBeVisible();
  // style step: the same circle carries on, with the chosen style's sticker going round too
  await expect(sheet.locator('img')).toHaveCount(3);
  await expect(sheet.locator('.place.style img')).toHaveAttribute('src', '/styles/meme.webp');
  await page.reload();
  await expect(heading(page, 'Che stile vuoi?')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
  // a site without the OpenAI key: the server says so, and the photos stay
  await page.route('**/api/stickers', (r) =>
    r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'config', message: 'Gli adesivi non sono ancora attivi.' }) }),
  );
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();
  await expect(heading(page, 'I tuoi adesivi')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('Gli adesivi non sono ancora attivi.');
  // no stickers yet: the download step cannot open
  await expect(next(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Indietro' }).click();
  await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByText('2 di 3')).toBeVisible();
});

test('with stickers: "Riprendi" opens them, and the last step survives a reload', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await seed(page, { photos: 1, stickers: 9 });
  await page.evaluate(() => localStorage.setItem('fsg-state', JSON.stringify({ v: 1, intro: true, step: 0, selected: ['s0', 's1', 's2'] })));
  await page.reload();
  await page.getByRole('button', { name: 'Riprendi i tuoi adesivi' }).click();
  await expect(heading(page, 'I tuoi adesivi')).toBeVisible();
  const sheet = page.getByRole('img', { name: 'Il foglio con i tuoi adesivi' });
  await expect(sheet.locator('img')).toHaveCount(9);
  // the stickers not chosen are faded
  await expect(sheet.locator('.sticker.off')).toHaveCount(6);
  await next(page).click();
  await expect(heading(page, 'Pronti')).toBeVisible();
  await page.reload();
  await expect(heading(page, 'Pronti')).toBeVisible();
  // back walks the path in reverse and returns to the landing screen
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('button', { name: 'Crea' })).toBeVisible();
});

test('a save pointing past what is in the browser, or a broken one, never opens an empty screen', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.evaluate(() => localStorage.setItem('fsg-state', JSON.stringify({ v: 1, intro: false, step: 3 })));
  await page.reload();
  await expect(heading(page, 'Quali foto usiamo?')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('fsg-state', '{rotto'));
  await page.reload();
  await expect(heading(page, 'Adesivi dalle tue foto')).toBeVisible();
});

test('the interface uses the shared design tokens', async ({ page }) => {
  await page.goto('/');
  // resolved through a real element, so the minifier's shorthand (#000) does not matter
  const token = (name: string) =>
    page.evaluate((n) => {
      const el = document.createElement('i');
      el.style.color = `var(${n})`;
      document.body.append(el);
      const c = getComputedStyle(el).color;
      el.remove();
      return c;
    }, name);
  expect(await token('--ink')).toBe('rgb(0, 0, 0)');
  expect(await token('--surface-soft')).toBe('rgb(247, 247, 245)');
  expect(await token('--muted')).toBe('rgb(107, 107, 103)');
  expect(await token('--success')).toBe('rgb(46, 158, 91)');
});
