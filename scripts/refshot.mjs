import { chromium } from '@playwright/test';
const [, , file, outDir, ...routes] = process.argv;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
for (const r of routes) {
  await page.goto('file:///' + file + '#/' + r, { waitUntil: 'load' }).catch(() => {});
  await page.reload().catch(() => {});
  await page.waitForTimeout(3500);
  const name = r.replace(/\//g, '_');
  await page.screenshot({ path: `${outDir}/ref_${name}.png` });
  const txt = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 1800));
  console.log(`===== ${r}\n${txt}`);
}
await browser.close();
