import { expect, test, type Page } from '@playwright/test';

// Asosiy sayt (public/sumolab) uchun testlar: bosh sahifa, til almashtirish, barcha darslar va tarjima to'liqligi.
// 3D sahnalar ko'p: standart (tezroq) headless rejim ishlatiladi, og'ir testlarga uzoqroq vaqt beriladi.
test.use({ launchOptions: { args: [] } });

async function routes(page: Page): Promise<string[]> {
  // Lessons — global `const` (window xossasi emas), shuning uchun ifoda satr ko'rinishida beriladi
  return page.evaluate<string[]>('Lessons.list.map((l) => l.section + "/" + l.id)');
}

async function open(page: Page, lang: 'uz' | 'ru' | 'en') {
  await page.goto('/', { waitUntil: 'load' });
  await page.evaluate((l) => localStorage.setItem('sumolab-lang', l), lang);
  await page.reload({ waitUntil: 'load' });
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await expect(page.locator('.h-copy h1')).toBeVisible();
}

test('bosh sahifa ochiladi va til almashadi', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('.h-copy h1')).toContainText('Robotingni');
  await page.locator('.lang-btn').click();
  await page.locator('.lang-item[data-lang="en"]').click();
  await expect(page.locator('.h-copy h1')).toContainText('Build your robot', { timeout: 30_000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // Til sahifa yangilangandan keyin ham saqlanadi
  await page.reload();
  await expect(page.locator('.h-copy h1')).toContainText('Build your robot');
});

test('til almashtirilganda ochiq dars joyida qoladi', async ({ page }) => {
  await open(page, 'uz');
  await page.evaluate(() => (location.hash = '#/sonar/blind'));
  await expect(page.locator('#lessonTitle')).toBeVisible();
  await page.locator('.lang-btn').click();
  await page.locator('.lang-item[data-lang="ru"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru', { timeout: 30_000 });
  expect(page.url()).toContain('#/sonar/blind');
});

test('barcha bo\'lim va darslar xatosiz ochiladi', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'uz');
  const list = await routes(page);
  expect(list.length).toBeGreaterThan(20);
  for (const r of list) {
    await page.evaluate((x) => (location.hash = `#/${x}`), r);
    await page.waitForTimeout(500);
    expect(errors, r).toEqual([]);
  }
});

for (const lang of ['uz', 'en'] as const) {
  test(`tarjima to'liq: ${lang} tilida kirillcha matn qolmaydi`, async ({ page }) => {
    test.setTimeout(600_000);
    await open(page, lang);
    const leaks: string[] = [];
    for (const r of await routes(page)) {
      await page.evaluate((x) => (location.hash = `#/${x}`), r);
      await page.waitForTimeout(600);
      const found = await page.evaluate(() => {
        const out: string[] = [];
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          const el = n.parentElement;
          if (!el || el.closest('script,style,.lang,textarea')) continue;
          const v = (n.nodeValue ?? '').replace(/\s+/g, ' ').trim();
          if (/[А-Яа-яЁё]/.test(v)) out.push(v.slice(0, 80));
        }
        return out;
      });
      for (const f of found) leaks.push(`${r}: ${f}`);
    }
    expect(leaks).toEqual([]);
  });
}

test('sinf turniri: kodlar orqali robot qo\'shiladi va chempion aniqlanadi', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'uz');
  await page.evaluate(() => (location.hash = '#/strategy/tournament'));
  await expect(page.locator('#lessonTitle')).toContainText('Sinf turniri');
  // Shablonlardan 5 ta robot kodi: ikkitasiga ism qo'yilgan, bittasi buzilgan
  const codes = await page.evaluate<string[]>(
    'Garage.TEMPLATES.filter((t) => t.key !== "empty").slice(0, 5).map((t) => Garage.exportCode(t.make()))',
  );
  const text = [`Ali: ${codes[0]}`, `Vali — ${codes[1]}`, codes[2], codes[3], codes[4], 'Buzuq: SUMO1:abcdefg'].join('\n');
  await page.locator('.side textarea').fill(text);
  await page.locator('.side .btn.primary').first().click();
  await expect(page.locator('.side .plist .prow')).toHaveCount(5);
  await expect(page.locator('.side .plist')).toContainText('Ali ·');
  await expect(page.locator('.side .card').first()).toContainText('kod buzilgan');
  await page.locator('button', { hasText: 'Turnirni boshlash' }).click();
  await page.locator('button', { hasText: 'Hammasini tez' }).click();
  await expect(page.locator('.podium .champ')).toContainText('Chempion');
  await expect(page.locator('.podium .place').first()).toContainText("2-o'rin");
  // Natija sahifa yangilangandan keyin ham saqlanadi
  await page.reload({ waitUntil: 'load' });
  await expect(page.locator('.podium .champ')).toBeVisible();
  expect(errors).toEqual([]);
});
