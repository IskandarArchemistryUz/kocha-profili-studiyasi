import { test, expect } from './fx';

/** Berk koʻcha oxiri (31.10): 57-band — aylana R 15 m yoki 20 × 20 m; chorraha aylanmasi (27-band); meʼyoriy tekshiruv */
for (const [w, dark] of [[1440, false], [1024, true]] as const) test(`berk uchlar va aylanmalar · ${w}px${dark ? ' · tungi' : ''}`, async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '200'); await page.fill('#rh', '160'); await page.click('#rectSite');
  // T shakl: chegaradan chegaraga koʻcha va undan ichkariga 60 m berk koʻcha
  await page.evaluate(() => {
    const mr = (window as any).__mr, d = mr.store.doc, [lng, lat] = d.origin, k = 1 / 111320, kx = k / Math.cos(lat * Math.PI / 180);
    const g = (x: number, y: number) => [lng + x * kx, lat + y * k];
    mr.store.dispatch({ type: 'addStreet', axis: [g(-110, 0), g(110, 0)], profile: 'mahalla-15' });
    mr.store.dispatch({ type: 'addStreet', axis: [g(0, 0), g(0, 60)], profile: 'mahalla-15' });
  });
  await page.click('[data-step=kocha]');
  await expect(page.locator('#uchKq')).toContainText('1 ta kamchilik'); await page.click('#uchOch'); await expect(page.locator('#tekBerk')).toContainText('Burilish joyi yoʻq');
  // 22.12: burilish joyi va aylanma — faqat bosilgan joyda, oʻsha joyning kartasida (31.10 qarori: hammasiga birdan qoʻyilmaydi)
  await expect(page.locator('#roundPlace')).toHaveCount(0); await expect(page.locator('#roundsAll')).toHaveCount(0);
  const sc = page.locator('#scene canvas'), bb = (await sc.boundingBox())!;
  const at = async (x: number, y: number) => { const s = await page.evaluate(([x, y]) => (window as any).__mr.scene.toScreen(x, y, 0), [x, y]) as { x: number; y: number }; await page.mouse.click(bb.x + s.x, bb.y + s.y); };
  const karta = page.locator('#tugunKarta'), rounds = () => page.evaluate(() => ((window as any).__mr.store.doc.rounds ?? []).map((r: any) => [r.kind, r.r]));
  await at(2, 57); await expect(karta).toHaveAttribute('data-t', 'uch'); await expect(page.locator('[data-ek]')).toHaveCount(3);   // berk uch yonida
  await expect(page.locator('[data-ek=""]')).toHaveAttribute('aria-pressed', 'true'); await page.click('[data-ek=aylana]');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.streets[1].ends)).toEqual({ b: 'aylana' });
  await expect(karta).toBeHidden(); await expect(page.locator('#uchKq')).toHaveCount(0);   // kamchilik qolmadi
  await at(3, -2); await expect(karta).toHaveAttribute('data-t', 'jn'); await page.click('[data-rk=kichik]'); expect(await rounds()).toEqual([['kichik', 14]]);   // chorraha → kichik aylanma
  await expect(karta).toBeHidden(); await at(3, -2); await page.click('[data-rk=mini]'); expect(await rounds()).toEqual([['mini', 8]]);   // boshqa tur — almashtiriladi
  await expect(karta).toBeHidden(); await at(3, -2); await page.click('[data-rk=""]'); expect(await rounds()).toEqual([]);                 // «Oddiy» — olib tashlanadi
  await expect(karta).toBeHidden(); await at(3, -2); await page.click('[data-rk=kichik]'); expect((await rounds()).length).toBe(1);
  await page.waitForTimeout(700);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/berk_uch_${w}${dark ? 'd' : 'l'}.png` });
});
