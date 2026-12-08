import { expect, type Page, type Route } from '@playwright/test';

/**
 * A fake sticker sheet, drawn by the browser like the model's: 1024² transparent, stickers on a 3×3 grid,
 * each a coloured disc with a thick white die-cut border (alpha 254, as the model leaves it).
 */
export async function sheetB64(page: Page, count = 9): Promise<string> {
  return page.evaluate((count) => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d')!;
    for (let i = 0; i < count; i++) {
      const x = (i % 3) * 341 + 170;
      const y = Math.floor(i / 3) * 341 + 170;
      g.fillStyle = 'rgba(255,255,255,0.996)';
      g.beginPath();
      g.arc(x, y, 120, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = `hsl(${i * 40} 70% 50%)`;
      g.beginPath();
      g.arc(x, y, 104, 0, Math.PI * 2);
      g.fill();
    }
    return c.toDataURL('image/png').split(',')[1];
  }, count);
}

export async function photos(page: Page, n: number) {
  const list = await page.evaluate((n) => {
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const c = document.createElement('canvas');
      c.width = 300;
      c.height = 200;
      const g = c.getContext('2d')!;
      g.fillStyle = `hsl(${i * 90} 60% 60%)`;
      g.fillRect(0, 0, 300, 200);
      out.push(c.toDataURL('image/png').split(',')[1]);
    }
    return out;
  }, n);
  return list.map((b64, i) => ({ name: `foto-${i + 1}.png`, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }));
}

export type Reply = { status?: number; remaining?: string; tester?: 'on' | 'off'; b64?: string; message?: string; error?: string };
/** Answers /api/stickers as our Worker would, when `release` is called (so the wait can be seen). */
export function fakeServer(page: Page) {
  const requests: string[] = [];
  /** the x-tester header of each request ('' when absent) */
  const testers: string[] = [];
  let pending: Route[] = [];
  page.route('**/api/stickers', (route) => {
    requests.push(route.request().postDataBuffer()?.toString('latin1') ?? '');
    testers.push(route.request().headers()['x-tester'] ?? '');
    pending.push(route);
  });
  return {
    requests,
    testers,
    waiting: () => pending.length,
    async release(r: Reply) {
      await expect.poll(() => pending.length).toBeGreaterThan(0);
      const route = pending.shift()!;
      const headers: Record<string, string> = { 'content-type': 'application/json' };
      if (r.remaining !== undefined) headers['x-remaining'] = r.remaining;
      if (r.tester) headers['x-tester'] = r.tester;
      const ok = (r.status ?? 200) === 200;
      await route.fulfill({
        status: r.status ?? 200,
        headers,
        body: JSON.stringify(ok ? { data: [{ b64_json: r.b64 }] } : { error: r.error, message: r.message }),
      });
    },
    reset: () => (pending = []),
  };
}


/**
 * The stickers wait for the end of Boo's game: left alone, Boo hits the first chandelier ~7 s after the start,
 * then "Vedi i tuoi adesivi" shows them.
 */
export async function reveal(page: Page) {
  const see = page.getByRole('button', { name: 'Vedi i tuoi adesivi' });
  await expect(see).toBeVisible({ timeout: 15_000 });
  await see.click();
}
