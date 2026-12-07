import { expect, test } from '@playwright/test';

test('landing screen, then the four steps with the same Continua', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Adesivi dalle tue foto' })).toBeVisible();
  await page.getByRole('button', { name: 'Crea' }).click();

  const bar = page.getByRole('progressbar');
  const titles = ['Quali foto usiamo?', 'Che stile vuoi?', 'I tuoi adesivi', 'Pronti'];
  for (const [i, title] of titles.entries()) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(bar).toHaveAttribute('aria-valuenow', String(i + 1));
    if (i < titles.length - 1) await page.getByRole('button', { name: 'Continua' }).click();
  }

  // back walks the path in reverse and returns to the landing screen
  for (let i = 0; i < titles.length; i++) await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('button', { name: 'Crea' })).toBeVisible();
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
