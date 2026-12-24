import { test, expect } from './fx';

/** 04.11 (egasi): seysmiklik shahar boʻyicha — QMQ 2.01.03-19, 1-ilova; aholi punkti tanlansa ball shu punktdan */
for (const [w, dark] of [[1440, false], [1024, true]] as const) test(`seysmiklik aholi punktidan · ${w}px${dark ? ' · tungi' : ''}`, async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: w, height: 860 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.origin);
  await page.click('#kMore'); await page.locator('.drawer #regSet > summary').click();   // 04.11 (A): hisob shartlari — «Qoʻshimcha» ichida
  const row = page.locator('.drawer #seisPlaceRow');
  await row.scrollIntoViewIfNeeded();
  await expect(page.locator('#seisPlaceSub')).toContainText('8');          // Toshkent — 8 ball (andoza)
  await page.selectOption('#seisPlace', { label: 'Samarqand — 9' });
  await expect(page.locator('#seisBall [data-ball="9"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.seismic)).toBe(9);
  await expect(page.locator('#seisPlaceSub')).toContainText('9');
  if (process.env.GX_SHOTS) { await page.locator('.drawer #seisRow').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.GX_SHOTS}/seyspunkt_${w}${dark ? 'd' : 'l'}.png` }); }
  // grunt boʻyicha qoʻlda +1 — farq izohda koʻrinadi
  await page.click('#seisBall [data-ball="10"]');
  await expect(page.locator('#seisPlaceSub')).toContainText('1.1');
});

/** 24.12: 9* ball (ZMEB zona) — qabul testi (egasi tasdiqlagan): Quvasoyda 3 qavatli monolit uy «mos emas», 2 qavatli — «koʻrib chiqish» (1.6-band). Toʻliq holatlar — unit/seys_9yulduz.test.ts */
test('9* ball punkti — chegaralar 3.1-jadvalning oʻz ustunidan', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.origin);
  await page.click('#kMore'); await page.locator('.drawer #regSet > summary').click();
  await page.selectOption('#seisPlace', { label: 'Samarqand — 9' });
  await expect(page.locator('.drawer #seisLim')).toContainText('≤ 36 m');
  await page.selectOption('#seisPlace', { label: 'Quvasoy — 9*' });
  await expect(page.locator('.drawer #seisLim')).toContainText('≤ 30 m');
  const uy = (floors: number) => page.evaluate(f => {
    const m = (window as any).__mr, o = m.store.doc.origin, kx = 1 / (111320 * Math.cos(o[1] * Math.PI / 180)), ky = 1 / 110540, b = m.store.doc.buildings[0];
    if (b) m.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: f } });
    else m.store.dispatch({ type: 'addBuilding', footprint: [[0, 0], [24, 0], [24, 15], [0, 15]].map(([x, y]) => [o[0] + x * kx, o[1] + y * ky]), floors: f, nonRes: 0, use: 'turar' });
    const r = m.evalRule('seismic-height', m.store.doc); return `${r.status} · ${r.limit}`;
  }, floors);
  expect(await uy(3)).toBe('fail · ≤ 9 m (2)');
  expect(await uy(2)).toBe('review · ≤ 9 m (2)');
  // reyestrda: qator «koʻrib chiqish», izohida sabab va band
  const row = page.locator('.drawer .rrow', { hasText: 'Seysmik balandlik va qavatlar soni' }).first();
  await expect(async () => { await row.scrollIntoViewIfNeeded({ timeout: 2000 }); await row.click({ timeout: 2000 }); await expect(page.locator('.drawer').getByText('Qoʻshimcha tadqiqotsiz qurilishga ruxsat yoʻq (1.6-band)').first()).toBeVisible({ timeout: 1000 }); }).toPass({ timeout: 20_000 });
  if (process.env.GX_SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.GX_SHOTS}/seys_9yulduz.png` }); }
});
