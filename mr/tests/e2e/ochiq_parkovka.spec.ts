import { test, expect } from './fx';

/** 09.12 (egasi): «Avtoturargoh» parseli — ochiq: variant tanlovi (burchak, daraxt, yashil tasma, qoplama) va «Joylashtirish» (core/openlot) */
test('ochiq avtoturargoh · variantlar va joylashtirish', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '100'); await page.fill('#rh', '70'); await page.click('#rectSite');
  await page.evaluate(() => { const ed = (window as any).__mr; ed.store.dispatch({ type: 'setZones', zones: [{ id: 'z0', at: ed.store.doc.origin, use: 'avtoturargoh' }] }); });
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await expect(page.locator('#mlType [data-ptype=ochiq]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#mlOpen')).toContainText('joy');
  await page.click('#lotTrees [data-v="6"]');
  await page.click('#lotCover [data-v="gazon"]');
  await expect(page.locator('#lotTrees [data-v="6"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#genGo');
  await expect(page.locator('#mlOpen')).toContainText('m²/joy');
  const g = await page.evaluate(() => { const d = (window as any).__mr.store.doc; const x = d.garages.find((q: any) => q.kind === 'yer_usti'); return x ? { sp: x.spaces, st: x.stalls?.length, tr: x.trees?.length, is: x.islands?.length, cv: x.cover, acc: x.acc?.length, sw: x.sweeps?.length, big: (x.aisles ?? []).filter((q: any) => q.length > 5).length } : null; });
  expect(g).not.toBeNull();
  expect(g!.sp).toBe(g!.st); expect(g!.sp).toBeGreaterThan(100); expect(g!.tr).toBeGreaterThan(10); expect(g!.is).toBeGreaterThan(10); expect(g!.cv).toBe('gazon');
  // 09.12 (egasi: «burilish radiuslari koʻrinmagan»): tashqi burchaklarda avtomobil izi R 6,2 m, burchaklarda yumaloq qayrilmalar
  expect(g!.sw).toBeGreaterThan(0); expect(g!.big).toBeGreaterThan(0);
  expect(g!.acc).toBeGreaterThanOrEqual(Math.ceil(g!.sp * 0.05));
  // 413-band: koʻkalamzorli ochiq — ≥ 35 m²/joy
  expect(7000 / g!.sp).toBeGreaterThanOrEqual(35 - 0.05);
  await page.click('[data-view=axo]');
  await expect.poll(() => page.evaluate(() => { let c = 0; (window as any).__mr.scene.world.traverse((o: any) => { if (o.userData?.garage) c++; }); return c; }), { timeout: 15_000 }).toBeGreaterThan(3);
  if (process.env.GX_SHOTS) { await page.waitForTimeout(800); await page.screenshot({ path: `${process.env.GX_SHOTS}/ochiq_axo.png` }); await page.click('[data-view=plan]'); await page.waitForTimeout(800); await page.screenshot({ path: `${process.env.GX_SHOTS}/ochiq_plan.png` }); }
});

/** 10.12 (egasi: «atrofdagi yoʻlga ulanishi kerak; ushlab tortsa qayta generatsiya qiladimi»): kirish eng yaqin yoʻl tomonda,
 *  chiqishdan qatnov qismigacha kirish yoʻli; koʻcha surilsa — avtoturargoh qayta joylashadi */
test('ochiq avtoturargoh · yoʻlga ulanadi va koʻcha surilsa qayta joylashadi', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '100'); await page.fill('#rh', '70'); await page.click('#rectSite');
  await page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132];
    ed.store.dispatch({ type: 'setZones', zones: [{ id: 'z0', at: o, use: 'avtoturargoh' }] });
    ed.store.dispatch({ type: 'addStreet', axis: [[-150, -52], [150, -52]].map(G), profile: 'mahalla-15' }); });
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.click('#genGo');
  await expect(page.locator('#genNotes')).toContainText('yoʻliga ulandi');
  const minY = () => page.evaluate(() => { const d = (window as any).__mr.store.doc, o = d.origin, x = d.garages.find((q: any) => q.kind === 'yer_usti'); return x ? Math.min(...x.aisles.flat().map((p: number[]) => (p[1] - o[1]) * 111132)) : 0; });
  // chiqish janubda (koʻcha tomonda), kirish yoʻli uchastka chegarasidan (−35) qatnov qismigacha (≈ −52 + 3)
  expect(await minY()).toBeLessThan(-40);
  // koʻcha shimolga surilsa (uchastka chegarasi oʻzgaradi) — avtoturargoh qayta joylashadi, kirish yana yoʻlgacha
  const sp0 = await page.evaluate(() => (window as any).__mr.store.doc.garages.find((q: any) => q.kind === 'yer_usti')?.spaces);
  await page.evaluate(() => { const ed = (window as any).__mr, d = ed.store.doc, o = d.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132], prev = ed.plan();
    ed.run(() => ed.store.dispatch({ type: 'updateStreet', id: d.streets[0].id, patch: { axis: [[-150, -30], [150, -30]].map(G) } })); ed.regenAfterStreets(prev); });
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.garages.find((q: any) => q.kind === 'yer_usti')?.spaces), { timeout: 10_000 }).toBeLessThan(sp0);
  expect(await minY()).toBeLessThan(-22);
});
