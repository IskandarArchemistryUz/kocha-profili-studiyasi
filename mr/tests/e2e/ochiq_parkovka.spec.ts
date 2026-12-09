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
