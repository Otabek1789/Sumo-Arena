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
  await page.evaluate(() => (window as any).SumoNav.go('/sonar/blind'));
  await expect(page.locator('#lessonTitle')).toBeVisible();
  await page.locator('.lang-btn').click();
  await page.locator('.lang-item[data-lang="ru"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru', { timeout: 30_000 });
  expect(new URL(page.url()).pathname).toBe('/sonar/blind');
  expect(page.url()).not.toContain('#');
});

test('barcha bo\'lim va darslar xatosiz ochiladi', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'uz');
  const list = await routes(page);
  expect(list.length).toBeGreaterThan(20);
  for (const r of list) {
    await page.evaluate((x) => (window as any).SumoNav.go(`/${x}`), r);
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
      await page.evaluate((x) => (window as any).SumoNav.go(`/${x}`), r);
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
  await page.evaluate(() => (window as any).SumoNav.go('/strategy/tournament'));
  await expect(page.locator('#lessonTitle')).toContainText('Sinf turniri');
  // Qurolsiz shablonlardan 4 ta robot kodi: ikkitasiga ism qo'yilgan, yana bittasi buzilgan
  const codes = await page.evaluate<string[]>(
    'Garage.TEMPLATES.map((t) => t.make()).filter((s) => s.slots.chassis && !s.slots.weapon).slice(0, 4).map((s) => Garage.exportCode(s))',
  );
  const text = [`Ali: ${codes[0]}`, `Vali — ${codes[1]}`, codes[2], codes[3], 'Buzuq: SUMO1:abcdefg'].join('\n');
  await page.locator('.side textarea').fill(text);
  await page.locator('.side .btn.primary').first().click();
  await expect(page.locator('.side .plist .prow')).toHaveCount(4);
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

test('sinf turniri: chekka holatlar (bo\'lingan kod, takror, qurolli robot, buzilgan saqlangan ma\'lumot)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await open(page, 'uz');
  await page.evaluate(() => (window as any).SumoNav.go('/strategy/tournament'));
  await expect(page.locator('#lessonTitle')).toContainText('Sinf turniri');
  const data = await page.evaluate<{ legal: string[]; armed: string }>(
    '(() => { const all = Garage.TEMPLATES.filter((t) => t.key !== "empty").map((t) => t.make()); return { legal: all.filter((s) => !s.slots.weapon).slice(0, 2).map((s) => Garage.exportCode(s)), armed: Garage.exportCode(all.find((s) => s.slots.weapon)) }; })()',
  );
  const wrap = (s: string) => (s.match(/.{1,60}/g) ?? []).join('\n');
  const first = `Ali: ${wrap(data.legal[0])}\n\nVali Karimov\n${data.legal[1]}`;
  const box = page.locator('.side textarea');
  const addBtn = page.locator('.side .btn.primary').first();
  const msg = page.locator('.side .card').first();
  // Qatorlarga bo'lingan kod va alohida qatordagi ism to'g'ri o'qiladi
  await box.fill(first);
  await addBtn.click();
  await expect(page.locator('.side .plist .prow')).toHaveCount(2);
  await expect(page.locator('.side .plist')).toContainText('Ali ·');
  await expect(page.locator('.side .plist')).toContainText('Vali Karimov ·');
  // Xuddi shu ro'yxat ikkinchi marta joylansa, nusxa qo'shilmaydi
  await box.fill(first);
  await addBtn.click();
  await expect(msg).toContainText("allaqachon qo'shilgan");
  await expect(page.locator('.side .plist .prow')).toHaveCount(2);
  // Qurolli robot sumo turniriga qabul qilinmaydi
  await box.fill(`Jasur: ${data.armed}`);
  await addBtn.click();
  await expect(msg).toContainText('qurol sumoda taqiqlangan');
  await expect(page.locator('.side .plist .prow')).toHaveCount(2);
  // Buzilgan saqlangan ma'lumot sahifani ishdan chiqarmaydi: yaroqsiz ishtirokchi tashlab yuboriladi
  await page.evaluate(() => {
    const T = JSON.parse(localStorage.getItem('sumo-turnir-v1') ?? '{}');
    T.players.push({ name: 'Buzuq', color: '#fff', code: 'SUMO1:abc' });
    localStorage.setItem('sumo-turnir-v1', JSON.stringify(T));
  });
  await page.reload({ waitUntil: 'load' });
  await expect(page.locator('.side .plist .prow')).toHaveCount(2);
  await expect(page.locator('button', { hasText: 'Turnirni boshlash' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('til: qidiruv tanlangan tilda ishlaydi, saqlangan nom har tilda tarjima bo\'ladi, saqlanmagan ish yo\'qolmaydi', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const setLang = async (l: 'uz' | 'ru' | 'en') => {
    await page.locator('.lang-btn').click();
    await page.locator(`.lang-item[data-lang="${l}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', l, { timeout: 30_000 });
  };
  await open(page, 'uz');
  // 1) Detallar qidiruvi o'zbekcha so'z bilan ham topadi
  await page.evaluate(() => (window as any).SumoNav.go('/lab/library'));
  const search = page.locator('#lessonBody input[type=search]');
  await search.fill('kondensator');
  await expect(page.locator('#lessonBody .side')).toContainText('Kondensator 470');
  // 2) Ustaxonada saqlanmagan o'zgarish til almashganda yo'qolmaydi
  await page.evaluate(() => (window as any).SumoNav.go('/build/garage'));
  await page.locator('.gcards').last().locator('.gcard a.btn').first().click();
  await expect(page.locator('#rName')).toHaveValue('Arvoh');
  await page.locator('.sw').nth(6).click();
  await setLang('ru');
  await expect(page.locator('#rName')).toHaveValue('Призрак');
  await expect(page.locator('.sw').nth(6)).toHaveClass(/on/);
  // 3) Saqlangan robot nomi har tilda o'z tilida ko'rinadi
  await page.locator('button', { hasText: 'Сохранить' }).first().click();
  await page.evaluate(() => (window as any).SumoNav.go('/build/garage'));
  await expect(page.locator('.gcards').first().locator('.gcard .body').first()).toContainText('Призрак');
  await setLang('en');
  await expect(page.locator('.gcards').first().locator('.gcard .body').first()).toContainText('Ghost');
  expect(errors).toEqual([]);
});

test('manzil # belgisiz: to\'g\'ridan-to\'g\'ri ochish, havola, orqaga tugmasi va eski #-havola', async ({ page }) => {
  // Dars manzili to'g'ridan-to'g'ri ochiladi (F5 yoki ulashilgan havola)
  await page.goto('/sonar/blind');
  await expect(page.locator('#lessonTitle')).toBeVisible({ timeout: 30_000 });
  const title = await page.locator('#lessonTitle').innerText();
  expect(new URL(page.url()).pathname).toBe('/sonar/blind');
  // Logotip bosh sahifaga olib boradi — sahifa qayta yuklanmaydi
  await page.evaluate(() => ((window as any).__same = true));
  await page.locator('a.brand').click();
  await expect(page.locator('.h-copy h1')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
  expect(page.url()).not.toContain('#');
  expect(await page.evaluate(() => (window as any).__same)).toBe(true);
  // Brauzerning "orqaga" tugmasi darsga qaytaradi
  await page.goBack();
  await expect(page.locator('#lessonTitle')).toHaveText(title);
  expect(new URL(page.url()).pathname).toBe('/sonar/blind');
  // Eski ko'rinishdagi havola (#/bo'lim/dars) ham ochiladi va toza manzilga aylanadi
  await page.goto('/#/strategy/tournament');
  await expect(page.locator('#lessonTitle')).toBeVisible();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/strategy/tournament');
  expect(page.url()).not.toContain('#');
});

test('garaj: buzilgan kod va saqlangan ma\'lumot sahifani qulatmaydi; o\'lcham qoidasi garajda ham tekshiriladi', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'uz');
  await page.evaluate(() => (window as any).SumoNav.go('/build/garage'));
  await expect(page.locator('.gcards').last().locator('.gcard')).toHaveCount(8);
  const res = await page.evaluate<Record<string, unknown>>(`(() => {
    const enc = (o) => 'SUMO1:' + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
    const T = Garage.TEMPLATES.filter((t) => t.key !== 'empty');
    const mk = (mod) => { const s = JSON.parse(JSON.stringify(T[0].make())); mod(s); return Garage.importCode(enc(s)); };
    const out = {};
    // meros kalitlar strategiya sifatida qabul qilinmaydi (aks holda turnir "brain is not a function" bilan to'xtab qolardi)
    out.proto = mk((s) => { s.brain = { strategy: '__proto__' }; }).brain.strategy;
    out.ctor = mk((s) => { s.brain = { strategy: 'constructor' }; }).brain.strategy;
    // buzilgan stikerlar tashlab yuboriladi, burilish burchagi saqlanadi
    const st = mk((s) => { s.stickers = [null, { id: 'flame', p: [], n: [] }, { id: 'flame', p: [1e9, 0, 0], n: [0, 1, 0], r: 1.2 }]; }).stickers;
    out.stickers = st.length; out.stickerR = st[0] && st[0].r; out.stickerX = st[0] && st[0].p[0];
    // hamma shablon qoidaga mos (o'lcham bilan birga) va stikerlari ro'yxatda bor
    out.ready = T.every((t) => { const s = t.make(); return Garage.analyze(s, Garage.sizeOf(s)).ready; });
    out.stickerIds = T.every((t) => t.make().stickers.every((x) => Parts3D.STICKERS.some((q) => q.id === x.id)));
    // detal ringdan tashqariga surilgan robot garajda ham "qoidaga mos emas" bo'ladi
    const big = T[1].make(); big.offsets = { front: [8, 0, 0, 0] };
    out.bigLegal = Garage.analyze(big, Garage.sizeOf(big)).legal;
    // buzilgan saqlangan ma'lumot: yaroqsiz yozuvlar tashlanadi, noma'lum detallar olib tashlanadi
    localStorage.setItem('sumolab-garaj-v1', JSON.stringify({ v: 1, robots: [null, { id: 5 }, { id: 'x', slots: { chassis: 'nope', motors: 'n20' }, extras: ['zzz'], stickers: 'a' }] }));
    const l = Garage.list(); out.list = l.length; out.slots = JSON.stringify(l[0].slots); out.extras = l[0].extras.length;
    return out;
  })()`);
  expect(res).toMatchObject({ proto: 'charge', ctor: 'charge', stickers: 1, stickerR: 1.2, stickerX: 8, ready: true, stickerIds: true, bigLegal: false, list: 1, slots: '{"motors":"n20"}', extras: 0 });
  // shu buzilgan ma'lumot bilan garaj sahifasi ochiladi
  await page.evaluate(() => (window as any).SumoNav.go('/build/arena'));
  await page.evaluate(() => (window as any).SumoNav.go('/build/garage'));
  await expect(page.locator('.gcards').first().locator('.gcard')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('manzil to\'g\'rilanadi va sahna yon panel bilan birga yuradi', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 760 });
  // "/robots" — bo'limning birinchi darsi; manzil to'liq ko'rinishga keltiriladi
  await page.goto('/robots', { waitUntil: 'load' });
  await expect(page).toHaveURL(/\/robots\/sizes$/);
  await page.goto('/sonar/yoq-dars', { waitUntil: 'load' });
  await expect(page).toHaveURL(/\/sonar\/radar$/);
  // uzun yon panelli darsda pastga aylantirilganda sahna ekranda qoladi
  await page.goto('/strategy/tactics', { waitUntil: 'load' });
  await expect(page.locator('#lessonBody .viz')).toBeVisible();
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(500);
  const top = await page.locator('#lessonBody .viz').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(top).toBeGreaterThanOrEqual(60);
  expect(top).toBeLessThan(200);
});
