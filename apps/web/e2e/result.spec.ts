import { expect, type Page, test } from '@playwright/test';
import { fakeServer, photos, reveal, sheetB64 } from './helpers';

const heading = (page: Page, name: string) => page.getByRole('heading', { name });
const tiles = (page: Page) => page.getByRole('group', { name: 'Adesivi' }).getByRole('checkbox');

async function toStyle(page: Page, n = 2) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Crea' }).click();
  await page.getByTestId('photo-input').setInputFiles(await photos(page, n));
  await expect(page.getByText(`${n} di 3`)).toBeVisible();
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(heading(page, 'Che stile vuoi?')).toBeVisible();
}

test('Crea: waits with the ring, sends photos and style, cuts nine stickers, all chosen; choices survive a reload', async ({ page }) => {
  const server = fakeServer(page);
  await toStyle(page, 2);
  await page.getByText('Kawaii').click();
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();

  const status = page.getByRole('status');
  await expect(status.getByRole('heading', { name: 'Creo i tuoi adesivi' })).toBeVisible();
  await expect(status).toContainText('circa 20 secondi');
  await expect.poll(() => server.requests.length).toBe(1);
  const sent = server.requests[0];
  expect(sent.match(/name="image"/g)).toHaveLength(2);
  expect(sent).toMatch(/name="style"\r\n\r\nkawaii\r\n/);

  // while waiting: Boo's little game instead of the sheet; the space bar plays, it does not scroll the page
  const game = page.getByRole('img', { name: /Minigioco mentre aspetti/ });
  await expect(game).toBeVisible();
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  // Annulla still works as a button, it is not a tap of the game
  await expect(page.getByRole('button', { name: 'Annulla' })).toBeEnabled();

  await server.release({ b64: await sheetB64(page), remaining: '2' });
  // ready: the ring is full and purple, but nothing jumps: the stickers wait for the end of the game
  await expect(heading(page, 'Sono pronti!')).toBeVisible();
  await expect(status).toContainText('100%');
  await expect(game).toBeVisible();
  await expect(page.getByText('Finisci la partita e li vedi.')).toBeVisible();
  await reveal(page);
  await expect(heading(page, 'I tuoi adesivi')).toBeVisible();
  await expect(game).toHaveCount(0);
  await expect(tiles(page)).toHaveCount(9);
  for (const t of await tiles(page).all()) await expect(t).toBeChecked();
  await expect(page.getByRole('button', { name: /9 adesivi scelti/ })).toBeVisible();
  await expect(page.getByText('Te ne restano 2 per oggi.')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Il foglio con i tuoi adesivi' }).locator('img')).toHaveCount(9);

  // each sticker cut to its disc (radius 120 → 241 px across) plus a 2 px margin
  const sizes = await page.locator('.tile img').evaluateAll((imgs) => imgs.map((i) => [(i as HTMLImageElement).naturalWidth, (i as HTMLImageElement).naturalHeight]));
  for (const [w, h] of sizes) {
    expect(w).toBeGreaterThanOrEqual(240);
    expect(w).toBeLessThanOrEqual(246);
    expect(h).toBe(w);
  }

  await page.getByRole('checkbox', { name: 'Adesivo 2' }).uncheck({ force: true });
  await expect(page.getByRole('button', { name: /8 adesivi scelti/ })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Il foglio con i tuoi adesivi' }).locator('.sticker.off')).toHaveCount(1);
  await page.reload();
  await expect(heading(page, 'I tuoi adesivi')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Adesivo 2' })).not.toBeChecked();
  await expect(page.getByRole('button', { name: /8 adesivi scelti/ })).toBeVisible();

  // the lilac box chooses all, then none; with none, Continua waits
  await page.getByRole('button', { name: /Li scegli tutti/ }).click();
  await expect(page.getByRole('button', { name: /9 adesivi scelti/ })).toBeVisible();
  await page.getByRole('button', { name: /Li togli tutti/ }).click();
  await expect(page.getByRole('button', { name: /0 adesivi scelti/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continua' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Adesivo 1' }).check({ force: true });
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(heading(page, 'Pronti')).toBeVisible();
});

test('the big view shows one sticker and downloads it', async ({ page }) => {
  const server = fakeServer(page);
  await toStyle(page, 1);
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();
  await server.release({ b64: await sheetB64(page), remaining: '1' });
  await reveal(page);
  await page.getByRole('button', { name: 'Guarda l’adesivo 3 in grande' }).click();
  const dialog = page.getByRole('dialog', { name: 'Adesivo in grande' });
  await expect(dialog).toBeVisible();
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Scarica questo' }).click();
  expect((await download).suggestedFilename()).toBe('adesivo-03.png');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Te ne resta 1 per oggi.')).toBeVisible();
});

test('a refused request explains why and keeps the photos', async ({ page }) => {
  const server = fakeServer(page);
  await toStyle(page, 3);
  await page.getByRole('button', { name: 'Salta' }).click();
  await expect.poll(() => server.requests.length).toBe(1);
  expect(server.requests[0]).toMatch(/name="style"\r\n\r\nmeme\r\n/);
  await server.release({ status: 429, remaining: '0', error: 'visitor', message: 'Hai già creato gli adesivi di oggi: riprova domani.' });
  await expect(page.getByRole('alert')).toHaveText('Hai già creato gli adesivi di oggi: riprova domani.');
  // nothing left today: no point in trying again
  await expect(page.getByRole('button', { name: 'Riprova' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cambia le foto' }).click();
  await expect(page.getByText('3 di 3')).toBeVisible();
});

test('Rifalli that fails keeps the stickers already made; a short sheet says so', async ({ page }) => {
  const server = fakeServer(page);
  await toStyle(page, 1);
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();
  await server.release({ b64: await sheetB64(page, 8), remaining: '2' });
  await reveal(page);
  await expect(tiles(page)).toHaveCount(8);
  await expect(page.getByText('Ne ho ritagliati 8.')).toBeVisible();

  await page.getByRole('button', { name: 'Rifalli' }).click();
  await server.release({ status: 502, error: 'openai', message: 'La generazione non è riuscita: riprova tra poco.' });
  await expect(page.getByRole('alert')).toContainText('I tuoi adesivi di prima sono ancora qui.');
  await expect(tiles(page)).toHaveCount(8);

  await page.getByRole('button', { name: 'Rifalli' }).click();
  await server.release({ b64: await sheetB64(page, 9), remaining: '0' });
  await reveal(page);
  await expect(tiles(page)).toHaveCount(9);
  await expect(page.getByText('Per oggi hai finito: riprova domani.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rifalli' })).toBeDisabled();
});

test('Annulla stops waiting and leaves a way to start again', async ({ page }) => {
  const server = fakeServer(page);
  await toStyle(page, 1);
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();
  await expect.poll(() => server.requests.length).toBe(1);
  await page.getByRole('button', { name: 'Annulla' }).click();
  server.reset();
  await expect(page.getByText('Non li ho ancora creati')).toBeVisible();
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();
  await server.release({ b64: await sheetB64(page), remaining: '1' });
  await reveal(page);
  await expect(tiles(page)).toHaveCount(9);
});

test('tester devices: ?tester= keeps the key (out of the address), sends it, and forgets it when the server does not know it', async ({ page }) => {
  const server = fakeServer(page);
  await page.goto('/?tester=prova-123#x');
  await expect(page.getByText('Modalità prova')).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
  expect(new URL(page.url()).hash).toBe('#x');
  await page.reload(); // kept in this browser
  await expect(page.getByText('Modalità prova')).toBeVisible();

  await page.getByRole('button', { name: 'Crea' }).click();
  await page.getByTestId('photo-input').setInputFiles(await photos(page, 1));
  await page.getByRole('button', { name: 'Continua' }).click();
  await page.getByRole('button', { name: 'Crea gli adesivi' }).click();
  await expect.poll(() => server.testers.length).toBe(1);
  expect(server.testers[0]).toBe('prova-123');
  await server.release({ b64: await sheetB64(page), remaining: '29', tester: 'off' });
  await expect(page.getByText('Modalità prova')).toHaveCount(0);

  // ?tester=off forgets it too
  await page.goto('/?tester=altra');
  await expect(page.getByText('Modalità prova')).toBeVisible();
  await page.goto('/?tester=off');
  await expect(page.getByText('Modalità prova')).toHaveCount(0);
});
