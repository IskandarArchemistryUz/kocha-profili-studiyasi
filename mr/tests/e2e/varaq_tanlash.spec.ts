import { test, expect, rectSite } from './fx';

/** 10.12 (egasi: «varaqlarda boshida qandaydir oyna chiqsada odam oʻzi tanlasa qaysi listlarni qoʻshmoqchi»; prototipdan A varianti):
 *  albom hali yoʻq — «Albom tarkibi» oynasi darhol ochiladi; tayyor toʻplam, guruh va varaq tanlanadi; faqat tanlanganlar yaratiladi;
 *  boshqa varaqlar fonda chizilmaydi (masshtab — «Avto»); albom saqlanadi (qayta ochilganda oyna chiqmaydi); «Albom tarkibi» tugmasi
 *  bilan varaq qoʻshiladi va olib tashlanadi. Maʼlumoti yoʻq tahlil varaqlari (shamol, relyef…) toʻplamlarga kirmaydi, sababi koʻrinadi. */
type P = import('@playwright/test').Page;
const house = (page: P) => page.evaluate(() => {
  const ed = (window as any).__mr, r0 = ed.store.doc.site.rings[0] as [number, number][], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
  const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  ed.run(() => ed.store.dispatch({ type: 'addBuilding', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }));
});
const nSheets = (page: P) => page.locator('[data-sheet]').count();

for (const [w, dark] of [[1440, false], [1024, true]] as const) test(`albom tarkibi oynasi — ${w}px${dark ? ' · tungi' : ''}`, async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => { try { sessionStorage.setItem('alb-test', '1'); localStorage.removeItem('mr-albom-tanlash'); } catch { /* */ } });
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);

  // 1) birinchi ochilish — Varaqlar oynasi emas, «Albom tarkibi»; 17.12 (egasi): sukut — boʻsh («Oʻzim tanlayman»), «Yaratish» oʻchiq
  await page.click('[data-step=eksport]'); await page.click('#exGx');
  const pick = page.locator('#albumPick');
  await expect(pick).toBeVisible();
  await expect(page.locator('.gx.sh')).toHaveCount(0);
  await expect(pick.locator('[data-pre=ozim]')).toHaveAttribute('aria-checked', 'true');
  await expect(pick.locator('#apGo')).toBeDisabled();
  // muhandislik tayyorlash (relyef, vertikal reja, kartogramma) — relyef yuklanmagan: maʼlumot yoʻq, sababi yozilgan; hech biri belgilanmagan
  await expect(pick.locator('[data-g=muhandis] .ap-nd')).toBeVisible();
  await pick.locator('[data-g=muhandis] .ap-gb').click();
  await expect(pick.locator('.ap-why').first()).toBeVisible();
  expect(await pick.locator('.ap-grid input:checked').count()).toBe(0);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/albom_tanlash_${w}${dark ? 'd' : 'l'}.png` });

  // 2) «Taqdimot» → bitta varaqni qoʻlda qoʻshish → «Oʻzim tanlayman»
  await pick.locator('[data-pre=taqdimot]').click();
  const nPre = Number((await pick.locator('[data-pre=taqdimot] .n').innerText()).trim());
  expect(nPre).toBeGreaterThanOrEqual(6);
  await expect(page.locator('#apN')).toContainText(String(nPre));
  await pick.locator('[data-g=asosiy] .ap-gb').click();
  await pick.locator('.ap-it[data-item="reja|zona||"]').click();
  await expect(pick.locator('[data-pre=ozim]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#apN')).toContainText(String(nPre + 1));
  // raqamlar albom tartibida: bosh reja — MR-01, zonalashtirish — MR-03 (funksional rejadan keyin)
  await expect(pick.locator('.ap-it[data-item="reja|bosh||"] .ap-no')).toHaveText('MR-01');
  await expect(pick.locator('.ap-it[data-item="reja|zona||"] .ap-no')).toHaveText('MR-03');

  // 3) yaratish — faqat tanlanganlar; birinchi varaq chizilgan, qolganlari fonda chizilmaydi
  const t0 = Date.now();
  await page.click('#apGo');
  await expect(pick).toHaveCount(0);
  await expect(page.locator('[data-sheet]').first()).toBeVisible();
  expect(Date.now() - t0).toBeLessThan(15000);
  expect(await nSheets(page)).toBe(nPre + 1);
  await expect.poll(() => page.locator('#gxView svg').evaluate(e => e.innerHTML.length)).toBeGreaterThan(2000);
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-sheet="2"]')).toContainText('Avto');   // ochilmagan varaq — chizilmagan (avval fonda chizilardi)
  await page.locator('[data-sheet="2"]').click();
  await expect(page.locator('[data-sheet="2"]')).toContainText('1:');
  const saved = await page.evaluate(() => (window as any).__mr.store.doc.sheets.length);
  expect(saved).toBe(nPre + 1);

  // 4) yopib qayta ochish — oyna chiqmaydi, albom oʻsha
  await page.click('#gxClose'); await page.click('#exGx');
  await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await expect(pick).toHaveCount(0);
  expect(await nSheets(page)).toBe(nPre + 1);

  // 5) «Albom tarkibi»: iqtisodiyot guruhini qoʻshish, zonalashtirishni olib tashlash; farq pastda koʻrinadi
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/albom_varaqlar_${w}${dark ? 'd' : 'l'}.png` });
  await page.click('#shPick');
  await expect(pick).toBeVisible();
  await expect(pick.locator('[data-pre=ozim]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#apGo')).toBeDisabled();   // oʻzgarish yoʻq
  await pick.locator('[data-g=iqtisod] .ap-gb').click();
  const ecoAll = await pick.locator('.ap-grid .ap-it').count(), ecoOn = await pick.locator('.ap-grid input:checked').count();
  await page.click('#apAll');
  await pick.locator('[data-g=asosiy] .ap-gb').click();
  await pick.locator('.ap-it[data-item="reja|zona||"]').click();
  await expect(page.locator('#apDiff')).toContainText(`+${ecoAll - ecoOn}`);
  await expect(page.locator('#apDiff')).toContainText('−1');
  await page.click('#apGo');
  await expect(pick).toHaveCount(0);
  expect(await nSheets(page)).toBe(nPre + 1 + ecoAll - ecoOn - 1);
  const names = await page.evaluate(() => [...document.querySelectorAll('[data-sheet]')].map(e => e.textContent ?? ''));
  expect(names.some(t => /Zonalashtirish/.test(t))).toBe(false);
  expect(names.some(t => /SWOT/.test(t))).toBe(true);

  // 6) Esc — oyna yopiladi, albom oʻzgarmaydi
  await page.click('#shPick'); await expect(pick).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(pick).toHaveCount(0);
  await expect(page.locator('.gx.sh')).toBeVisible();
  expect(await nSheets(page)).toBe(nPre + ecoAll - ecoOn);
});
