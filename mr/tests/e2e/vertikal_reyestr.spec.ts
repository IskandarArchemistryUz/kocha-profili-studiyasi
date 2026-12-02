import { test, expect, rectSite, pickLang } from './fx';

/** 02.12.2026: vertikal reja → 11-qadam meʼyoriy reyestri (601-band, 55-jadval, koʻcha qiyaligi) */
const relief = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const ed = (window as any).__mr, n = 81, step = 10, r = (n - 1) / 2 * step, h = new Float32Array(n * n), o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (x: number, y: number) => [o[0] + x / mx, o[1] + y / 111132];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = 420 + 0.02 * (-r + i * step) + 0.005 * (-r + j * step);
  ed.ctxMgr.current = { fetched: 1, osm: { roads: [], buildings: [], green: [], water: [], waterways: [], rails: [], trees: [] }, terrain: { n, step, radius: r, center: o, h, min: 400, max: 450 } };
  ed.store.dispatch({ type: 'addStreet', axis: [G(-100, 0), G(100, 0)], profile: 'mahalla-15' });
});

test('reyestr: hisobsiz — «—» va yoʻriq; hisobdan keyin — nolli balans mos; loyiha oʻzgarsa — koʻrib chiqish', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await relief(page);
  const rows = () => page.evaluate(() => Object.fromEntries(((window as any).__mr.allRules() as { id: string; status: string; note?: string }[]).filter(r => r.id.startsWith('grade-')).map(r => [r.id, r])));
  let r = await rows();
  expect(Object.keys(r).sort()).toEqual(['grade-55', 'grade-601', 'grade-street']);
  expect(r['grade-601'].status).toBe('na'); expect(r['grade-601'].note).toContain('10-qadam');
  await page.click('[data-step=muhandis]'); await page.click('#gradeGo'); await expect(page.locator('#gradeRes')).toHaveAttribute('data-stale', 'false', { timeout: 20000 });
  await page.click('[data-step=tekshiruv]');
  const row = page.locator('[data-rule=grade-601]');
  await expect(row).toBeVisible(); await expect(row).toContainText('Yer massalarining nolli balansi'); await expect(row).toContainText('601-band');
  r = await rows();
  expect(r['grade-601'].status).toBe('pass'); expect(r['grade-street'].status).toBe('pass'); expect(r['grade-55'].status).not.toBe('na');
  // loyiha oʻzgardi — natija eskirgan
  await page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180); ed.store.dispatch({ type: 'addBuilding', footprint: [[o[0] + 20 / mx, o[1] + 20 / 111132], [o[0] + 60 / mx, o[1] + 20 / 111132], [o[0] + 60 / mx, o[1] + 40 / 111132], [o[0] + 20 / mx, o[1] + 40 / 111132]], floors: 5 }); });
  await expect.poll(async () => (await rows())['grade-601'].status).toBe('review');
  // ruscha: nom va izoh tarjima qilingan
  await pickLang(page, 'ru'); await page.click('[data-step=tekshiruv]');
  await expect(page.locator('[data-rule=grade-601]')).toContainText('Нулевой баланс земляных масс');
});
