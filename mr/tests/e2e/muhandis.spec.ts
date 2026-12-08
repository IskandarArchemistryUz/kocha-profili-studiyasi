import { test, expect, rectSite, pickLang } from './fx';

/** 10-qadam «Muhandislik tayyorlash» — vertikal rejalashtirish (01.12.2026): relyef → loyiha sirti → qazish/toʻkish hajmi, balans, xaritadagi qatlam */
const relief = (page: import('@playwright/test').Page) => page.evaluate(() => {   // sharqqa 3 %, shimolga 1 % qiya tekislik
  const ed = (window as any).__mr, n = 81, step = 10, r = (n - 1) / 2 * step, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = 420 + 0.03 * (-r + i * step) + 0.01 * (-r + j * step);
  ed.ctxMgr.current = { fetched: 1, osm: { roads: [], buildings: [], green: [], water: [], waterways: [], rails: [], trees: [] }, terrain: { n, step, radius: r, center: ed.store.doc.origin, h, min: 400, max: 450 } };
});
const num = async (page: import('@playwright/test').Page, id: string) => parseFloat((await page.locator(`#${id} b`).innerText()).replace(/[^\d,.\-+]/g, '').replace(',', '.'));

test('muhandislik: relyefsiz — yoʻriq; relyef bilan — hajmlar, nolli balans, qatlam', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=muhandis]');
  await expect(page.locator('#gradeNoSite')).toBeVisible();
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160);
  await page.click('[data-step=muhandis]');
  await expect(page.locator('#gradeNoRelief')).toBeVisible(); await expect(page.locator('#gradeGo')).toHaveCount(0);

  await relief(page); await page.click('[data-step=uchastka]'); await page.click('[data-step=muhandis]');
  await expect(page.locator('.sp-step')).toContainText('10');
  // sukut: lyoss, 301–450 mm → 5–10 ‰; manba va birlik izohi koʻrinadi
  await expect(page.locator('#gradeSoil')).toHaveValue('lyoss');
  await expect(page.locator('#gradeRain [data-rain="2"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#gradeLim')).toContainText('5–10 ‰');
  await expect(page.locator('#gradeUnitNote')).toBeVisible();
  await expect(page.locator('#gradeBal')).toBeChecked();

  await page.click('#gradeGo');
  await expect(page.locator('#gradeRes')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#gradeApprox')).toBeVisible();
  const cut = await num(page, 'gradeCut'), fill = await num(page, 'gradeFill');
  expect(cut).toBeGreaterThan(100); expect(fill).toBeGreaterThan(100);
  expect(Math.abs(fill - cut) / (fill + cut)).toBeLessThan(0.05);
  await expect(page.locator('#gradeDiff')).toContainText('nolli balans');
  expect(await num(page, 'gradeArea')).toBeCloseTo(3.2, 1);
  // qatlam sahnada; tugma bilan yashiriladi; qadamdan chiqqanda oʻchadi
  expect(await page.evaluate(() => (window as any).__mr.grd.on)).toBe(true);
  await page.click('#gradeLayer'); expect(await page.evaluate(() => (window as any).__mr.grd.on)).toBe(false);
  await page.click('#gradeLayer'); expect(await page.evaluate(() => (window as any).__mr.grd.on)).toBe(true);

  // sozlama oʻzgarsa — natija eskirgan deb belgilanadi, loyihada saqlanadi
  await page.selectOption('#gradeSoil', 'loy');
  await expect(page.locator('#gradeLim')).toContainText('3–50 ‰');
  await expect(page.locator('#gradeRes')).toHaveAttribute('data-stale', 'true'); await expect(page.locator('#gradeStale')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.grade)).toMatchObject({ soil: 'loy' });
  await page.click('#gradeUnit [data-unit=foiz]'); await expect(page.locator('#gradeLim')).toContainText('3–50 %');
  await page.click('#gradeUnit [data-unit=promille]');
  await page.click('#gradeGo'); await expect(page.locator('#gradeRes')).toHaveAttribute('data-stale', 'false', { timeout: 20000 });

  // balanssiz: surilish 0
  await page.locator('#gradeBal').click(); await page.click('#gradeGo');
  await expect(page.locator('#gradeRes')).toHaveAttribute('data-stale', 'false', { timeout: 20000 });
  expect(await num(page, 'gradeShift')).toBe(0);

  await page.click('[data-step=tekshiruv]');
  expect(await page.evaluate(() => (window as any).__mr.grd.on)).toBe(false);
  await expect(page.locator('.sp-step')).toContainText('12-qadam');   // 08.12: 11 — «Iqtisodiyot», tekshiruv — 12
});

test('muhandislik: ruscha — atamalar tarjima qilingan, oʻzbekcha qoldiq yoʻq', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await relief(page);
  await pickLang(page, 'ru');
  await page.click('[data-step=muhandis]'); await page.click('#gradeGo');
  await expect(page.locator('#gradeRes')).toBeVisible({ timeout: 20000 });
  const t = await page.locator('.panel.sp').innerText();
  for (const w of ['Инженерная подготовка', 'Вертикальная планировка', 'Грунт', 'Выемка', 'Насыпь', 'нулевой баланс', 'приблизительно']) expect(t).toContain(w);
  expect(t).not.toMatch(/Qazish|Toʻkish|Tuproq|taxminiy|Yillik/);
});
