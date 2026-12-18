import { test, expect, type Page } from './fx';

/**
 * 17.12 (egasi): Chizmadonga oʻtish ogʻir edi (Chrome «Sahifa javob bermayapti») — akso rasmlari endi navbat bilan;
 * kirish oynasida «Loyihadan tayyor» mavzular boʻyicha yigʻiladi; belgi bosilganda roʻyxat tepaga sakramaydi.
 */
const shots = process.env.GX_SHOTS;
async function project(page: Page): Promise<void> {
  await page.addInitScript(() => { sessionStorage.setItem('chz-sodda-test', '1'); localStorage.setItem('chz-ui', 'sodda'); });
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '300'); await page.fill('#rh', '200'); await page.click('#rectSite');
  await page.click('[data-step=kocha]'); await page.click('[data-gpre=barselona]'); await page.click('#gridApply');
  await page.click('[data-step=hajm]'); await page.click('#genAll');
}

test('Chizmadon ochilishi: akso navbat bilan, mavzu guruhlari, belgilashda aylantirish joyi saqlanadi', async ({ page }) => {
  test.setTimeout(180_000);
  await project(page);
  await page.click('#chOpen');
  await expect(page.locator('.ch-start .ch-stbox')).toBeVisible();
  const top = () => page.evaluate(() => (document.querySelector('.ch-start .ch-stl') as HTMLElement).scrollTop);

  // mavzular: sukut boʻyicha yigʻiq, sarlavhada «yoqilgan/hammasi»
  const grp = page.locator('#chStMats .ch-stg');
  expect(await grp.count()).toBeGreaterThanOrEqual(5);
  await expect(page.locator('#chStMats [data-vis="p:plan:bosh"]')).toBeHidden();
  await expect(page.locator('[data-theme=reja] .ch-stg-t .num')).toHaveText(/^\d+\/\d+$/);
  if (shots) await page.screenshot({ path: `${shots}/o1-yigiq.png` });

  // guruhni ochish → bandlar koʻrinadi; aylantirib, pastdagi bandni belgilash — joy saqlanadi
  for (const t of ['reja', 'tahlil', 'transport', 'hajm']) await page.click(`[data-theme-open=${t}]`);
  await expect(page.locator('#chStMats [data-vis="p:plan:bosh"]')).toBeVisible();
  const last = page.locator('[data-theme=hajm] [data-vis]').last();
  await last.scrollIntoViewIfNeeded();
  const st0 = await top();
  expect(st0).toBeGreaterThan(50);
  const was = await last.getAttribute('aria-pressed');
  await last.click();
  // fondagi yangilanish (akso navbati tugashi, atrof kelishi) ham joyni saqlaydi
  for (let k = 0; k < 3; k++) { await page.evaluate(() => { const m = (window as any).__mr; m.chAxoCb?.([]); m.chCtxCb?.(); }); await page.waitForTimeout(200); }
  await expect(page.locator('[data-theme=hajm] [data-vis]').last()).toHaveAttribute('aria-pressed', was === 'true' ? 'false' : 'true');
  expect(Math.abs((await top()) - st0)).toBeLessThan(4);
  if (shots) await page.screenshot({ path: `${shots}/o2-ochiq.png` });

  // guruh belgisi: hammasini olib tashlash / qaytarish
  const ck = page.locator('[data-theme-ck=transport]');
  // aralash (bir qismi yoqilgan) → hammasi; yana bosilsa → hech biri; yana → hammasi
  await ck.click(); await expect(ck).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-theme=transport] [data-vis][aria-pressed=false]')).toHaveCount(0);
  await ck.click(); await expect(ck).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-theme=transport] [data-vis][aria-pressed=true]')).toHaveCount(0);
  await ck.scrollIntoViewIfNeeded(); const sb = await top();
  await ck.click(); await expect(ck).toHaveAttribute('aria-pressed', 'true');
  expect(Math.abs((await top()) - sb)).toBeLessThan(4);

  // akso rasmlari: avval oʻrinbosar, keyin rasm (navbat tugaydi)
  await page.click('#chStGo');
  await expect(page.locator('.ch-page svg').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.querySelector('.ch-body')?.innerHTML.includes('tayyorlanmoqda') ?? false), { timeout: 60_000 }).toBe(false);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.ch-body image')].some(i => (i.getAttribute('href') ?? '').startsWith('data:image'))), { timeout: 60_000 }).toBe(true);

  // chap panel (sahifalar): pastdagi sahifani bosish roʻyxatni tepaga qaytarmaydi
  const sl = page.locator('#chLeft');
  await sl.evaluate(e => { e.scrollTop = e.scrollHeight; });
  const s1 = await sl.evaluate(e => e.scrollTop);
  if (s1 > 0) { await page.locator('#chSPages .ch-sgo').last().click(); expect(Math.abs((await page.locator('#chLeft').evaluate(e => e.scrollTop)) - s1)).toBeLessThan(4); }
});
