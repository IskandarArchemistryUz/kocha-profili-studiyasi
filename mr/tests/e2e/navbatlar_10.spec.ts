import { test, expect } from './fx';

/** 06.12 (B4, E4): 10-qadam boshida «Qurilish navbatlari» — qoʻlda belgilanmagan boʻlsa taklif (P) oʻzi ishlaydi (soni yalpi maydondan),
 *  pul oqimi shu navbatlardan; navbatlar soni tanlanadi va saqlanadi (1 — bitta navbat); «Qurilish navbatlari» varagʻi albomga oʻzi qoʻshiladi */
type P = Parameters<Parameters<typeof test>[2]>[0]['page'];
/** 08.12: yangi loyiha sukutda TIA rejimida — bu sinovlar «Batafsil hisob» (narx kitobi, pul oqimi, sezgirlik) ni tekshiradi */
const batafsil = (page: P) => page.evaluate(() => { const ed = (window as any).__mr; ed.run(() => ed.store.dispatch({ type: 'setSettings', patch: { cost: { ...(ed.store.doc.settings.cost ?? {}), mode: 'batafsil' } } })); });
const rectSite = async (page: P, w: number, h: number) => { await page.fill('#rw', String(w)); await page.fill('#rh', String(h)); await page.click('#rectSite'); };
/** ikki bino 60 × 48 m, 9 qavat (2 × 25 920 = 51 840 m² → taklif 2 navbat) */
const houses = (page: P) => page.evaluate(() => {
  const ed = (window as any).__mr, r0 = ed.store.doc.site.rings[0] as [number, number][], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
  const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  const dx = (r[1][0] - r[0][0]) * 0.28;
  ed.run(() => { for (const k of [-1, 1]) ed.store.dispatch({ type: 'addBuilding', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.25 + k * dx, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }); });
});

test('10-qadam: navbatlar taklifi (P), soni tanlanadi va saqlanadi, oqim va varaq shu navbatlardan', async ({ page }) => {
  test.setTimeout(150_000);
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 260, 160); await houses(page);
  await page.click('[data-step=muhandis]');
  const res = page.locator('#stagesRes');
  await expect(res).toBeVisible(); await expect(res).toHaveAttribute('data-auto', 'true'); await expect(res).toHaveAttribute('data-n', '2');
  await expect(res.locator('[data-stage]')).toHaveCount(2); await expect(page.locator('#stagesSrc')).toContainText('taklif');
  const peakAuto = await page.locator('#flowPeak b').innerText().catch(() => '');
  // 1 — bitta navbat: saqlanadi, taklif qayta ishlamaydi
  await page.click('#stagesN [data-nstage="1"]');
  await expect(res).toHaveAttribute('data-auto', 'false'); await expect(res).toHaveAttribute('data-n', '1');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.feas?.flow?.phases)).toBe(1);
  // 3 — binolarga yoziladi (qoʻlda), 2 bino → 2 navbat
  await page.click('#stagesN [data-nstage="3"]');
  await expect(res).toHaveAttribute('data-auto', 'false');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.buildings.filter((b: any) => (b.stage ?? 1) >= 2).length)).toBeGreaterThan(0);
  if (peakAuto) expect(await page.locator('#flowPeak b').innerText()).not.toBe('');
  // varaq: «Qurilish navbatlari ketma-ketligi» albomga oʻzi qoʻshilgan (2+ navbat)
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  const idx = await page.evaluate(() => [...document.querySelectorAll('[data-sheet]')].findIndex(e => /Qurilish navbatlari/.test(e.textContent ?? '')));
  expect(idx).toBeGreaterThanOrEqual(0); await page.locator('[data-sheet]').nth(idx).click();
  await expect(page.locator('#gxView svg [data-stage-panel]').first()).toBeAttached({ timeout: 20000 });
});
