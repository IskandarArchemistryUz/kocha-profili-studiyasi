import { test, expect, rectSite } from './fx';

/**
 * 11.12 (albom tekshiruvi 5, egasi «ok» maketga): «Albom tarkibi» oynasida maʼlumoti yoʻq varaqlar tasmasi va «Yuklab toʻldirish» oynasi —
 * internetdan (atrof va relyef, atrof obyektlari, iqlim), kompyuterda (insolyatsiya, yuza qizishi), qoʻlda (ijtimoiy bino, cheklov) guruhlari;
 * belgilanganlari bajariladi, holati qatorda, tugagach katalog yangilanadi. Toʻldirilmagan varaq PDF albomga kirmaydi (raqam va «N / M» qolganlar boʻyicha).
 * Testda tashqi tarmoq yopiq (fx.ts) — internet qatorlari oʻchirib qoʻyiladi; iqlim maʼlumoti ilova ichida (climate/uz_climate.json).
 */
type P = import('@playwright/test').Page;
const house = (page: P) => page.evaluate(() => {
  const ed = (window as any).__mr, r0 = ed.store.doc.site.rings[0] as [number, number][], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
  const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  ed.run(() => ed.store.dispatch({ type: 'addBuilding', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }));
});
const offN = async (page: P) => Number((await page.locator('#apFillN').innerText()).match(/\d+/)![0]);

test('albom tarkibi: «Yuklab toʻldirish» — hisoblanadiganlar toʻladi; toʻlmagan varaq PDF ga kirmaydi', async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript(() => { try { sessionStorage.setItem('alb-test', '1'); localStorage.removeItem('mr-albom-tanlash'); } catch { /* */ } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=eksport]'); await page.click('#exGx');
  const pick = page.locator('#albumPick');
  await expect(pick).toBeVisible();

  // 1) tasma: maʼlumoti yoʻq varaqlar soni va «Yuklab toʻldirish…»
  await expect(page.locator('#apFillN')).toHaveText(/^\d+ varaqda maʼlumot yoʻq$/);
  const n0 = await offN(page); expect(n0).toBeGreaterThanOrEqual(5);
  await page.click('#apFillGo');
  const box = page.locator('#apFillBox');
  await expect(box).toBeVisible();
  for (const k of ['ctx', 'poi', 'wind', 'insol', 'heat']) await expect(box.locator(`[data-need=${k}] input[data-fill=${k}]`)).toBeChecked();
  for (const k of ['social', 'limits']) { await expect(box.locator(`[data-need=${k}] .apf-dash`)).toBeVisible(); await expect(box.locator(`[data-need=${k}] input`)).toHaveCount(0); }
  await expect(box.locator('[data-how=load] .apf-h')).toHaveText('Internetdan yuklanadi');
  await expect(box.locator('[data-need=insol] .apf-note')).toContainText('haftalik bepul yoki tanga');
  await expect(page.locator('#apfMsg')).toHaveText('Toʻldirib boʻlmagan varaqlar PDF albomga kirmaydi.');

  // 2) tarmoq yopiq — internet qatorlari olib tashlanadi; qolganlari bajariladi
  for (const k of ['ctx', 'poi']) await box.locator(`label.ck:has([data-fill=${k}])`).click();
  await page.click('#apfGo');
  await expect(page.locator('#apfClose')).toBeVisible({ timeout: 180_000 });
  for (const k of ['wind', 'insol', 'heat']) await expect(box.locator(`[data-need=${k}] .apf-st`)).toHaveText('Tayyor');
  for (const k of ['ctx', 'poi']) await expect(box.locator(`[data-need=${k}] .apf-st`)).toHaveCount(0);
  await expect(page.locator('#apfMsg')).toHaveText('3 ta varaq toʻldi');
  await page.click('#apfClose');
  await expect(box).toHaveCount(0);
  expect(await offN(page)).toBe(n0 - 3);
  await pick.locator('[data-g=tabiiy] .ap-gb').click();
  await expect(pick.locator('.ap-it[data-item="reja|shamol||"] .ap-nd')).toHaveCount(0);
  await expect(pick.locator('.ap-it[data-item="reja|issiq||"] .ap-nd')).toHaveCount(0);
  await expect(pick.locator('.ap-it[data-item="reja|hand||"] .ap-nd')).toHaveCount(1);   // relyef yuklanmagan

  // 3) maʼlumoti yoʻq varaqni qoʻlda qoʻshish (relyef) — albomda bor, PDF da yoʻq; raqam va «N / M» qolganlar boʻyicha
  await pick.locator('[data-pre=taqdimot]').click();
  await pick.locator('[data-g=muhandis] .ap-gb').click();
  await pick.locator('.ap-it[data-item="reja|relyef||"]').click();
  await page.click('#apGo');
  await expect(page.locator('[data-sheet]').first()).toBeVisible();
  const n = await page.locator('[data-sheet]').count();
  await page.evaluate(() => { const w = window as any; w.__busy = []; const f = () => { const t = document.querySelector('#shBusyN')?.textContent; if (t) w.__busy.push(t); w.__raf = requestAnimationFrame(f); }; f(); });
  const dl = page.waitForEvent('download', { timeout: 180_000 });
  await page.click('#shAlbum');
  expect((await dl).suggestedFilename()).toMatch(/_albom\.pdf$/);
  const seen: string[] = await page.evaluate(() => { const w = window as any; cancelAnimationFrame(w.__raf); return [...new Set(w.__busy as string[])]; });
  expect(seen.some(t => /varaq chizildi/.test(t)), seen.join(' | ')).toBe(true);
  expect(seen.filter(t => /varaq chizildi/.test(t)).every(t => t.includes(`/ ${n - 1}`)), seen.join(' | ')).toBe(true);
  await expect(page.locator('.toast').filter({ hasText: '1 ta varaq maʼlumot yoʻqligi uchun albomga kirmadi' }).first()).toBeVisible({ timeout: 30_000 });
});
