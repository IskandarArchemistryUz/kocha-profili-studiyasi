import { test, expect, rectSite } from './fx';

/**
 * 08.12.2026 — toposyomka importi (1-bosqich, core/topo.ts): CSV (mahalliy tizim) → relyef toʻri s'yomkadan,
 * 1-qadamda holat, X ↔ Y almashtirish, olib tashlash va bekor qilish (Ctrl+Z).
 * Atrof tarmoqsiz: tekis 400 m plitka relyefi bilan sunʼiy toʻplam.
 */
test('toposyomka: CSV yuklanadi, relyef s\'yomkadan, olib tashlash va undo', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await rectSite(page, 160, 120);
  await page.evaluate(() => {
    const ed = (window as any).__mr, R = ed.store.doc.context.radius, step = 10, n = Math.round(2 * R / step) + 1;
    ed.ctxMgr.current = { v: 1, center: ed.store.doc.origin, radius: R, fetched: '2026-12-08T00:00:00Z', missing: [], osm: { roads: [], buildings: [], green: [], water: [], waterways: [], rails: [], trees: [] },
      terrain: { n, step, radius: R, center: ed.store.doc.origin, h: new Float32Array(n * n).fill(400), min: 400, max: 400 } };
    ed.store.dispatch({ type: 'setContext', patch: { loaded: true } });
  });
  await expect(page.locator('#topoAdd')).toBeVisible();
  // mahalliy tizim: «nuqta; X (shimol); Y (sharq); H» — 5 m toʻr, 200 × 200 m, sharqqa 3 % qiya
  const rows: string[] = []; let k = 0;
  for (let x = 0; x <= 200; x += 5) for (let y = 0; y <= 200; y += 5) rows.push(`${++k};${(7000 + x).toFixed(2)};${(3000 + y).toFixed(2)};${(410 + 0.03 * y).toFixed(3)}`);
  const fc = page.waitForEvent('filechooser');
  await page.click('#topoAdd');
  await (await fc).setFiles({ name: 'syomka.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n')) });
  await expect(page.locator('#topoSt')).toContainText('syomka.csv', { timeout: 20000 });
  await expect(page.locator('#topoSt')).toContainText('1 681');
  await expect(page.locator('#topoLocal')).toBeVisible();
  await expect(page.locator('#topoSt')).toContainText('toʻr 2 m', { timeout: 20000 });
  const r = await page.evaluate(() => {
    const ed = (window as any).__mr, g = ed.ctxMgr.current.terrain, c = (g.n - 1) / 2;
    const at = (x: number, y: number) => g.h[Math.round(c + y / g.step) * g.n + Math.round(c + x / g.step)];
    return { topo: g.topo, step: g.step, mid: at(0, 0), east: at(60, 0), west: at(-60, 0), far: at(400, 0), meta: ed.store.doc.topo };
  });
  expect(r.topo.ha).toBeCloseTo(4, 0);
  expect(r.step).toBe(2);
  expect(r.meta).toMatchObject({ crs: 'mahalliy', swapped: true, nPts: 1681 });
  // s'yomka markazi uchastka markazida: 410 + 0,03·100 = 413; sharqqa 3 %
  expect(r.mid).toBeCloseTo(413, 1);
  expect(r.east - r.west).toBeCloseTo(3.6, 1);
  expect(r.far).toBeCloseTo(400, 1);

  // X ↔ Y: qiyalik shimolga oʻtadi
  await page.click('#topoSwap');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.topo?.swapped)).toBe(false);
  await expect.poll(() => page.evaluate(() => { const g = (window as any).__mr.ctxMgr.current.terrain, c = (g.n - 1) / 2, at = (x: number, y: number) => g.h[Math.round(c + y / g.step) * g.n + Math.round(c + x / g.step)]; return Math.round((at(0, 60) - at(0, -60)) * 10) / 10; })).toBeCloseTo(3.6, 1);

  // olib tashlash — plitka relyefi qaytadi; Ctrl+Z — s'yomka qaytadi
  await page.click('#topoOff');
  await expect(page.locator('#topoSt')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as any).__mr.ctxMgr.current.terrain.topo ?? null)).toBeNull();
  await page.keyboard.press('Control+z');
  await expect(page.locator('#topoSt')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__mr.ctxMgr.current.terrain.topo?.ha ?? 0)).toBeGreaterThan(3);
});
