// Skrinshot olish yordamchisi:
//   node scripts/shot.mjs <yo'l> <fayl> [kenglik] [balandlik] [kutish ms] [qadamlar...]
// Qadamlar: click:Matn | wait:ms | role:button:Nom | key:Tugma | shot:fayl.png
import { chromium } from '@playwright/test';

const [, , route = 'uz', file = 'shot.png', w = '1280', h = '900', wait = '2500', ...steps] = process.argv;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
await page.goto('http://localhost:3000/' + route, { waitUntil: 'networkidle', timeout: 90000 }).catch((e) => errors.push('NAV ' + e.message));
await page.waitForTimeout(Number(wait));
for (const step of steps) {
  const [kind, ...rest] = step.split(':');
  const arg = rest.join(':');
  try {
    if (kind === 'click') await page.getByText(arg, { exact: false }).first().click({ timeout: 15000 });
    else if (kind === 'role') { const [role, ...n] = arg.split(':'); await page.getByRole(role, { name: n.join(':') }).first().click({ timeout: 15000 }); }
    else if (kind === 'wait') await page.waitForTimeout(Number(arg));
    else if (kind === 'key') await page.keyboard.press(arg);
    else if (kind === 'shot') await page.screenshot({ path: arg });
    else if (kind === 'text') console.log('TEXT', (await page.locator(arg).first().innerText({ timeout: 5000 })).slice(0, 1500));
  } catch (e) {
    errors.push(`STEP ${step}: ${String(e.message).split('\n')[0]}`);
  }
}
await page.screenshot({ path: file, fullPage: false });
console.log('URL', page.url());
console.log(errors.length ? 'ERRORS\n' + errors.slice(0, 12).join('\n') : 'no console errors');
await browser.close();
