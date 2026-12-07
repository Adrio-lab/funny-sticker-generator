import { expect, type Page, test } from '@playwright/test';

/** Real PNG files, drawn by the browser itself (no fixtures to keep in the repository). */
async function pngs(page: Page, n: number, size = 1600) {
  const list = await page.evaluate(
    async ({ n, size }) => {
      const out: string[] = [];
      for (let i = 0; i < n; i++) {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = Math.round(size * 0.75);
        const g = c.getContext('2d')!;
        g.fillStyle = `hsl(${i * 70} 70% 55%)`;
        g.fillRect(0, 0, c.width, c.height);
        out.push(c.toDataURL('image/png').split(',')[1]);
      }
      return out;
    },
    { n, size },
  );
  return list.map((b64, i) => ({ name: `foto-${i + 1}.png`, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }));
}

const input = (page: Page) => page.getByTestId('photo-input');
const thumbs = (page: Page) => page.getByRole('list', { name: 'Le tue foto' }).getByRole('listitem');
const next = (page: Page) => page.getByRole('button', { name: 'Continua' });
/** how many photos this browser has kept (IndexedDB writes finish a moment after the screen changes) */
const kept = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((ok) => {
        const r = indexedDB.open('fsg', 1);
        r.onsuccess = () => {
          const q = r.result.transaction('files').objectStore('files').get('photos');
          q.onsuccess = () => ok((q.result ?? []).length);
        };
      }),
  );

async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Crea' }).click();
  await expect(page.getByRole('heading', { name: 'Quali foto usiamo?' })).toBeVisible();
}

test('photos are added, shown on the sheet, kept after a reload and removable', async ({ page }) => {
  await start(page);
  await expect(page.getByRole('button', { name: 'Trascina o tocca' })).toBeVisible();
  await expect(next(page)).toBeDisabled();
  await input(page).setInputFiles(await pngs(page, 2));
  await expect(thumbs(page)).toHaveCount(2);
  await expect(page.getByText('2 di 3')).toBeVisible();
  await expect.poll(() => kept(page)).toBe(2);
  // the photos float in a circle above, one each, upright
  const orbit = page.getByRole('img', { name: 'Le tue foto, da cui nasceranno gli adesivi' }).locator('img');
  await expect(orbit).toHaveCount(2);
  const [a, b] = await orbit.evaluateAll((imgs) => imgs.map((i) => i.getBoundingClientRect().toJSON() as DOMRect));
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.width); // apart, not on top of each other
  await expect(next(page)).toBeEnabled();

  // prepared: at most 1024 px on the long side
  const sizes = await page.locator('.thumb img').evaluateAll((imgs) => imgs.map((i) => [(i as HTMLImageElement).naturalWidth, (i as HTMLImageElement).naturalHeight]));
  expect(sizes).toEqual([[1024, 768], [1024, 768]]);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quali foto usiamo?' })).toBeVisible();
  await expect(thumbs(page)).toHaveCount(2);

  await page.getByRole('button', { name: 'Togli foto-1.png' }).click();
  await expect(thumbs(page)).toHaveCount(1);
  await expect(page.getByText('1 di 3')).toBeVisible();
  await expect.poll(() => kept(page)).toBe(1);
  await page.reload();
  await expect(thumbs(page)).toHaveCount(1);
});

test('at most three photos, and a broken file says what happened without losing the others', async ({ page }) => {
  await start(page);
  await input(page).setInputFiles(await pngs(page, 4, 200));
  await expect(thumbs(page)).toHaveCount(3);
  await expect(page.getByRole('alert')).toContainText('Al massimo 3 foto');
  await expect(page.getByRole('button', { name: 'Aggiungi foto' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Togli foto-3.png' }).click();
  await input(page).setInputFiles([{ name: 'rotta.png', mimeType: 'image/png', buffer: Buffer.from('non sono una foto') }]);
  await expect(page.getByRole('alert')).toContainText('Non riesco ad aprire “rotta.png”');
  await expect(thumbs(page)).toHaveCount(2);

  await input(page).setInputFiles([{ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('ciao') }]);
  await expect(page.getByRole('alert')).toContainText('non sono foto');
  await expect(thumbs(page)).toHaveCount(2);
});

test('style: Meme recommended and pre-selected, a choice is kept, Salta goes back to Meme', async ({ page }) => {
  await start(page);
  await input(page).setInputFiles(await pngs(page, 1, 200));
  await next(page).click();
  await expect(page.getByRole('heading', { name: 'Che stile vuoi?' })).toBeVisible();
  await expect(page.getByRole('radio', { name: /Meme/ })).toBeChecked();
  await expect(page.locator('label', { hasText: 'Meme' }).getByText('consigliato')).toBeVisible();
  const example = page.locator('.sheet .place.style img');
  await expect(example).toHaveAttribute('src', '/styles/meme.svg');

  await page.getByText('Kawaii').click();
  await expect(page.getByRole('radio', { name: /Kawaii/ })).toBeChecked();
  // the new style's sticker pops into the circle, the old one leaves
  await expect(page.locator('.sheet .place.style img[src="/styles/kawaii.svg"]')).toBeVisible();
  await expect(example).toHaveCount(1);
  await expect(example).toHaveAttribute('src', '/styles/kawaii.svg');
  // every example really exists
  for (const id of ['meme', 'cartoon', 'kawaii', 'retro']) expect((await page.request.get(`/styles/${id}.svg`)).ok()).toBe(true);

  await page.reload();
  await expect(page.getByRole('radio', { name: /Kawaii/ })).toBeChecked();
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();
  await expect(page.getByRole('heading', { name: 'I tuoi adesivi' })).toBeVisible();
  await page.getByRole('button', { name: 'Indietro' }).click();
  await page.getByRole('button', { name: 'Salta' }).click();
  await expect(page.getByRole('heading', { name: 'I tuoi adesivi' })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('fsg-state')!).style)).toBe('meme');
});

test('keyboard: the styles are real radio buttons', async ({ page }) => {
  await start(page);
  await input(page).setInputFiles(await pngs(page, 1, 200));
  await next(page).click();
  await page.getByRole('radio', { name: /Meme/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: /Cartoon/ })).toBeChecked();
});
