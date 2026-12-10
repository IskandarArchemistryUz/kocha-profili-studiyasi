import { test, expect, rectSite } from './fx';

/**
 * 09.12.2026 — relyef tahriri: maydoncha (core/pads.ts; egasi: Hektar namunasi).
 * 10-qadam «Muhandislik tayyorlash» (09.12, egasi: 1-qadamdan ko'chirildi; 1-qadamda — havola) → «Maydoncha chizish»: sahnada poligon → otmetka (mavjud yer o'rtachasi) → otmetkani o'zgartirish,
 * qiyalik, qazish/to'kish, o'chirish va bekor qilish (Ctrl+Z). Atrof tarmoqsiz: tekis 400 m relyef.
 */
test('maydoncha: chiziladi, otmetka va qiyalik relyefni o\'zgartiradi, undo', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await rectSite(page, 160, 120);
  await page.evaluate(() => {
    const ed = (window as any).__mr, R = ed.store.doc.context.radius, step = 10, n = Math.round(2 * R / step) + 1;
    ed.ctxMgr.current = { v: 1, center: ed.store.doc.origin, radius: R, fetched: '2026-12-09T00:00:00Z', missing: [], osm: { roads: [], buildings: [], green: [], water: [], waterways: [], rails: [], trees: [] },
      terrain: { n, step, radius: R, center: ed.store.doc.origin, h: new Float32Array(n * n).fill(400), min: 400, max: 400 } };
    ed.store.dispatch({ type: 'setContext', patch: { loaded: true } });
  });
  // 1-qadamda tahrir yo'q — faqat 10-qadamga havola
  await expect(page.locator('#padAdd')).toHaveCount(0);
  await page.click('#padGo');
  await expect(page.locator('.sp-step')).toContainText('10');
  await expect(page.locator('#padAdd')).toBeEnabled();
  await page.click('#padAdd');
  await expect(page.locator('#padAdd')).toHaveClass(/btn-primary/);
  // sahna markazi atrofida to'rt nuqta, Enter — yopish
  const box = (await page.locator('#scene canvas, canvas').first().boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  for (const [dx, dy] of [[-60, -40], [60, -40], [60, 40], [-60, 40]]) { await page.mouse.click(cx + dx, cy + dy); await page.waitForTimeout(150); }
  await page.keyboard.press('Enter');
  await expect(page.locator('#pad0')).toBeVisible({ timeout: 10000 });
  const p0 = await page.evaluate(() => (window as any).__mr.store.doc.pads?.[0]);
  expect(p0.z).toBeCloseTo(400, 1); expect(p0.slope).toBe(2); expect(p0.ring.length).toBe(4);

  // otmetka +3 m → markazda 403, atrofida to'kish qiyaligi, qazish yo'q
  await page.fill('#padZ0', '403'); await page.locator('#padZ0').dispatchEvent('change');
  const at = () => page.evaluate(() => { const g = (window as any).__mr.ctxMgr.current.terrain, c = (g.n - 1) / 2; return { mid: g.h[Math.round(c) * g.n + Math.round(c)], far: g.h[Math.round(c) * g.n + Math.round(c + 300 / g.step)], step: g.step, pads: g.pads }; });
  await expect.poll(async () => (await at()).mid, { timeout: 15000 }).toBeCloseTo(403, 1);
  const r = await at();
  expect(r.step).toBeLessThanOrEqual(2.5);
  expect(r.far).toBeCloseTo(400, 1);
  expect(r.pads[0].cut).toBe(0); expect(r.pads[0].fill).toBeGreaterThan(1000);
  await expect(page.locator('#padSt0')).toContainText('m³');
  // qiyalik 1:3 — to'kish hajmi kattalashadi
  const f2 = r.pads[0].fill;
  await page.selectOption('#padS0', '3');
  await expect.poll(async () => (await at()).pads?.[0]?.fill ?? 0, { timeout: 15000 }).toBeGreaterThan(f2);
  // −0,5 tugmasi
  await page.locator('#pad0 button', { hasText: '−0,5' }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.pads?.[0]?.z)).toBeCloseTo(402.5, 2);

  // «Balansga keltirish»: tekis yerda qazish = to'kish → otmetka yerga (400) qaytadi
  await page.click('#padBal0');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.pads?.[0]?.z), { timeout: 15000 }).toBeCloseTo(400, 1);
  await page.keyboard.press('Control+z');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.pads?.[0]?.z)).toBeCloseTo(402.5, 2);

  // o'chirish — relyef tekis; Ctrl+Z — qaytadi
  await page.click('#padDel0');
  await expect(page.locator('#pad0')).toHaveCount(0);
  await expect.poll(async () => (await at()).mid, { timeout: 15000 }).toBeCloseTo(400, 1);
  await page.keyboard.press('Control+z');
  await expect(page.locator('#pad0')).toBeVisible();
  await expect.poll(async () => (await at()).mid, { timeout: 15000 }).toBeCloseTo(402.5, 1);
});
