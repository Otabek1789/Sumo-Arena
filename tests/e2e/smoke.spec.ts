import { expect, test } from '@playwright/test';

// Bosh sahifa va til almashtirish testlari tests/e2e/sumolab.spec.ts faylida (asosiy sayt — public/sumolab).

test('asosiy sahifalar xatosiz yuklanadi', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const path of ['/uz/academy', '/uz/academy/sensorlar', '/uz/garage', '/uz/brain', '/uz/arena', '/uz/lab', '/uz/profile', '/en/lab']) {
    const res = await page.goto(path, { waitUntil: 'load' });
    expect(res?.status(), path).toBe(200);
    await expect(page.locator('main h1').first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("arenada oson botga qarshi jang oxirigacha o'ynaladi", async ({ page }) => {
  await page.goto('/uz/arena?bot=easy');
  await page.getByText('Tez start').click();
  await page.getByRole('button', { name: 'Jangni boshlash' }).click();
  await page.getByRole('button', { name: '4×' }).click();
  await expect(page.getByText(/G'alaba!|Mag'lubiyat|Durang/)).toBeVisible({ timeout: 110_000 });
  await expect(page.getByText(/Seed: \d+/)).toBeVisible();
});

test("test javoblari tekshiriladi va XP beriladi", async ({ page }) => {
  await page.goto('/uz/academy/robot-sumo-nima');
  await page.getByRole('button', { name: /Test/ }).click();
  for (const [i, k] of [1, 2, 0, 3, 1].entries()) {
    await page.locator(`input[name="q${i}"]`).nth(k).check();
  }
  await page.getByRole('button', { name: 'Tekshirish' }).click();
  await expect(page.getByText('Testdan o\'tdingiz!')).toBeVisible();
});
