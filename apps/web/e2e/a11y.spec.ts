import { expect, test } from '@playwright/test';
import { photos } from './helpers';

test('the privacy note opens from the landing screen and closes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Privacy' }).click();
  const dialog = page.getByRole('dialog', { name: 'Privacy' });
  await expect(dialog).toContainText('restano in questo browser');
  await expect(dialog).toContainText('OpenAI');
  await dialog.getByRole('button', { name: 'Va bene' }).click();
  await expect(dialog).toBeHidden();
});

test('a new step puts the focus on its question', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Crea' }).click();
  await page.getByTestId('photo-input').setInputFiles(await photos(page, 1));
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.getByRole('heading', { name: 'Che stile vuoi?' })).toBeFocused();
});

test('the whole path works from the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Crea' }).focus();
  await page.keyboard.press('Enter');
  await page.getByTestId('photo-input').setInputFiles(await photos(page, 1));
  await expect(page.getByRole('button', { name: 'Continua' })).toBeEnabled();
  await page.getByRole('button', { name: 'Continua' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Che stile vuoi?' })).toBeVisible();
  await page.getByRole('button', { name: 'Indietro' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Quali foto usiamo?' })).toBeVisible();
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('nothing moves, everything is in its final place', async ({ page }) => {
    await page.goto('/');
    const anims = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    await expect(page.getByRole('heading', { name: 'Adesivi dalle tue foto' })).toBeVisible();
    expect(await anims()).toBe(0);
    await page.getByRole('button', { name: 'Crea' }).click();
    await expect(page.getByRole('heading', { name: 'Quali foto usiamo?' })).toBeVisible();
    expect(await anims()).toBe(0);
  });
});
