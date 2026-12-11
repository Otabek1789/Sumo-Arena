import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const mk = async () => { const ctx = await b.newContext({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const dialogs = []; p.on('dialog', d => { dialogs.push(d.message()); d.accept().catch(() => {}); }); await p.goto('http://localhost:3000/#/strategy/tournament', { waitUntil: 'load' }); await p.waitForTimeout(1800); return { ctx, p, errs, dialogs }; };
const codesOf = (p, n) => p.evaluate((n) => Garage.TEMPLATES.filter(t => t.key !== 'empty').slice(0, n).map(t => Garage.exportCode(t.make())), n);
const names = (p) => p.evaluate(() => (JSON.parse(localStorage.getItem('sumo-turnir-v1')) || { players: [] }).players.map(x => x.name));
const add = async (p, text) => { await p.locator('.side textarea').fill(text); await p.locator('.side .btn.primary').first().click(); await p.waitForTimeout(400); return (await p.locator('.side .card').first().locator('p').last().innerText()).replace(/\n/g, ' | '); };
// 1) buzilgan saqlangan ma'lumot
{ const { ctx, p, errs } = await mk(); await p.evaluate(() => localStorage.setItem('sumo-turnir-v1', JSON.stringify({ players: [{ name: 'Buzuq', color: '#fff', code: 'SUMO1:abc' }, { name: 'Yaxshi', color: '#3b82f6', speed: 6, dist: 45, strat: 'charge', wedge: true }], rounds: null, seed: 5 }))); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500);
  console.log('1) corrupt saved code → page errors:', errs.length ? errs[0].slice(0, 90) : 'none', '| rows:', await p.locator('.side .plist .prow').count(), '| title visible:', await p.locator('#lessonTitle').isVisible()); await ctx.close(); }
// 2) qatorlarga bo'linib ketgan kodlar va ism alohida qatorda
{ const { ctx, p, errs } = await mk(); const c = await codesOf(p, 3); const wrap = (s) => s.match(/.{1,60}/g).join('\n');
  console.log('2a) wrapped codes:', await add(p, 'Ali: ' + wrap(c[0]) + '\nVali: ' + wrap(c[1])), '→', JSON.stringify(await names(p)));
  await p.evaluate(() => localStorage.removeItem('sumo-turnir-v1')); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500);
  console.log('2b) name on own line:', await add(p, 'Ali\n' + c[0] + '\n\nVali Karimov\n' + c[1]), '→', JSON.stringify(await names(p)));
  console.log('3) same text pasted again:', await add(p, 'Ali\n' + c[0] + '\n\nVali Karimov\n' + c[1]), '→', JSON.stringify(await names(p)), errs); await ctx.close(); }
// 4) qurolli (jang) robotlar sumo turnirida, harakatlana olmaydigan robot
{ const { ctx, p } = await mk(); const info = await p.evaluate(() => { const out = []; for (const t of Garage.TEMPLATES) { const s = t.make(); const a = Garage.analyze(s); if (s.slots.weapon || !a.ready || t.key === 'empty') out.push({ name: s.name, weapon: s.slots.weapon || null, mass: a.mass, legal: a.legal, ready: a.ready, code: Garage.exportCode(s) }); } return out; });
  console.log('4) special robots:', info.map(x => `${x.name}[w:${x.weapon ? 'yes' : 'no'},${x.mass}g,legal:${x.legal},ready:${x.ready}]`).join(' '));
  console.log('   accepted with "only legal" ON:', await add(p, info.map(x => x.code).join('\n')), '→', JSON.stringify(await names(p))); await ctx.close(); }
// 5) 32 ta garaj roboti bilan "hammasini tez o'ynash" vaqti
{ const { ctx, p, errs } = await mk(); const c = await codesOf(p, 21); let text = ''; for (let i = 0; i < 32; i++) text += `O${i + 1}: ${c[i % c.length]}\n`;
  const msg = await add(p, text); await p.locator('button', { hasText: 'Turnirni boshlash' }).click(); await p.waitForTimeout(300);
  const t0 = Date.now(); await p.locator('button', { hasText: 'Hammasini tez' }).click(); await p.locator('.podium .champ').waitFor({ timeout: 60000 }); console.log('5) 32 robots:', msg.slice(0, 40), '| play-all took', Date.now() - t0, 'ms | errors', errs); 
  // 6) jonli jang paytida sahifadan chiqish → yarim natija saqlanib qoladimi
  await p.locator('button', { hasText: 'Qayta boshlash' }).click(); await p.waitForTimeout(300); await p.locator('button', { hasText: "Ko'rish" }).first().click(); await p.waitForTimeout(9000);
  const partial = await p.evaluate(() => { const T = JSON.parse(localStorage.getItem('sumo-turnir-v1')); return T.rounds[0].filter(m => m.winner == null && (m.log || []).length).length; });
  await p.locator('button', { hasText: "Ko'rish" }).nth(1).click(); await p.waitForTimeout(1500); await p.evaluate(() => location.hash = '#/strategy/dohyo'); await p.waitForTimeout(600); await p.evaluate(() => location.hash = '#/strategy/tournament'); await p.waitForTimeout(1500);
  console.log('6) unfinished matches showing a partial score after switching/leaving:', await p.evaluate(() => [...document.querySelectorAll('.match')].filter(m => m.querySelector('.acts .btn') && [...m.querySelectorAll('.sc')].some(s => s.textContent.trim() !== '' && s.textContent.trim() !== '0')).length), '| stored partial before:', partial, '| errors', errs); await ctx.close(); }
await b.close();
