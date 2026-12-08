import { test, expect } from './fx';

/**
 * 08.12 (egasi): reja koʻrinishida binoga yaqinlashganda (geometrik fasad, LOD) soyada deraza teshiklari koʻrinardi —
 * yashirin tekis devor `visible = false` boʻlgani uchun soya xaritasidan ham tushib qolardi, oyna esa soya tashlamaydi.
 * Endi devor ekranga chizilmaydi (colorWrite yoʻq), lekin soya xaritasida qoladi.
 */
test('soya: geometrik fasadli binoning soyasi teshiksiz', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.length > 0, null, { timeout: 60_000 });
  await page.evaluate(() => { const m = (window as any).__mr; m.store.dispatch({ type: 'styleBuildings', ids: m.store.doc.buildings.map((b: any) => b.id), winPat: 'tasodifiy', bal: 'ochiq' }); });
  await page.click('[data-step=quyosh]');
  const bb = (await page.locator('#scene canvas').boundingBox())!; await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await expect.poll(async () => { const d = await page.evaluate(() => (window as any).__mr.scene.detailCount as number); if (!d) { await page.mouse.wheel(0, -400); await page.waitForTimeout(200); } return d; }, { timeout: 30_000 }).toBeGreaterThan(0);
  const walls = () => page.evaluate(() => { const sc = (window as any).__mr.scene; let hid = 0, off = 0, cast = 0; sc.world.traverse((o: any) => { if (!o.isMesh) return; for (const x of Array.isArray(o.material) ? o.material : [o.material]) { if (x.userData?.shadowOnly) { hid++; if (x.visible && !x.colorWrite && o.castShadow) cast++; } if (x.visible === false) off++; } }); return { hid, off, cast }; });
  const w = await walls();
  expect(w.hid).toBeGreaterThan(0);   // geometrik fasad ostidagi tekis devor bor
  expect(w.cast).toBe(w.hid);         // va u soya tashlaydi (koʻrinmasa ham)
  expect(w.off).toBe(0);              // `visible = false` material yoʻq — soya xaritasidan tushmaydi
  if (process.env.GX_SHOTS) { await page.waitForTimeout(800); await page.screenshot({ path: `${process.env.GX_SHOTS}/soya_deraza.png` }); }
});
