import { test, expect, tor } from './fx';

/** Egasi (30.10): koʻcha toʻri taklif qilinganda insolyatsiya avtomat hisobga olinsin — kompas va «Mos burchak» tugmasi */
for (const [w, dark] of [[1440, false], [1024, true]] as const) {
  test(`insolyatsiya kompasi: toʻr burchagi — mos burchak qoʻllanadi, 4/4 fasad (${w}${dark ? ', tungi' : ''})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
    await page.setViewportSize({ width: w, height: 820 }); if (dark) await page.addInitScript(() => { try { localStorage.setItem('mr-theme', 'dark'); } catch { /* */ } });
    await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
    // sharq–gʻarb choʻzilgan uchastka: avto burchak 0° — shimoliy fasad quyoshsiz
    await page.click('[data-step=uchastka]'); await page.fill('#rw', '400'); await page.fill('#rh', '300'); await page.click('#rectSite');
    await page.click('[data-step=kocha]'); await tor(page);
    await expect(page.locator('#insolCompass')).toBeVisible();
    await expect(page.locator('#insolCompass .tk-n')).toContainText('3 / 4');
    if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/kompas_0${dark ? '_dark' : ''}.png` });
    await page.click('#gridBest');
    await expect(page.locator('#insolCompass .tk-n')).toContainText('4 / 4');
    await expect(page.locator('#gridBest')).toHaveCount(0);
    await expect(page.locator('#gridAngV')).toHaveText('45°');                // 22.12: burilish — kompasning oʻzida (alohida surgich yoʻq)
    // klaviatura: strelka — 5°, Shift bilan — 1°, Home — avtomatik burchak; soʻng yana mos burchak
    await page.focus('#gridAng'); await page.keyboard.press('ArrowRight'); await expect(page.locator('#gridAngV')).toHaveText('50°');
    await page.keyboard.press('Shift+ArrowLeft'); await expect(page.locator('#gridAngV')).toHaveText('49°');
    await page.keyboard.press('Home'); await expect(page.locator('#gridAngV')).toHaveText('0°'); await page.click('#gridBest'); await expect(page.locator('#gridAngV')).toHaveText('45°');
    if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/kompas_45${dark ? '_dark' : ''}.png` });
    await page.click('#gridApply');
    await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.streets.length)).toBeGreaterThan(2);
    // koʻchalar 45° ga burilgan
    const angs = await page.evaluate(() => { const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180); return m.store.doc.streets.filter((st: any) => st.gen === 'grid').map((st: any) => { const s = st.axis, a = s[0], b = s[s.length - 1], q = ((Math.atan2((b[1] - a[1]) * 111132, (b[0] - a[0]) * mx) * 180 / Math.PI) % 90 + 90) % 90; return Math.min(q, 90 - q); }) as number[]; });
    expect(angs.length).toBeGreaterThan(2); for (const q of angs) expect(q).toBeCloseTo(45, 0);
  });
}

/** 23.12: klaviatura bilan burash — tugmalar orasida foydalanuvchi tezligida (≥ 300 ms) kutiladi. Koʻrsatkichlar hisoblanib boʻlgach (~120 ms) panel qayta chiziladi;
    fokus kompasda qolmasa ikkinchi bosish sahifaga tushardi va burchak oʻzgarmasdi (CI da «1024, tungi» sinovi shu sababli beqaror edi) */
test('kompas: klaviatura bilan ketma-ket burilganda panel qayta chizilsa ham fokus kompasda qoladi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '400'); await page.fill('#rh', '300'); await page.click('#rectSite');
  await page.click('[data-step=kocha]'); await tor(page); await expect(page.locator('#insolCompass')).toBeVisible();
  await page.focus('#gridAng');
  for (const [tugma, kutilgan] of [['ArrowRight', '5°'], ['ArrowRight', '10°'], ['Shift+ArrowLeft', '9°'], ['Home', '0°']] as const) {
    await page.waitForTimeout(350); await page.keyboard.press(tugma);
    await expect(page.locator('#gridAngV'), tugma).toHaveText(kutilgan);
  }
  await expect(page.locator('#gridAng')).toBeFocused();
});

/** 04.11 (egasi: interfeysni soddalashtirish, A): Koʻchalar → Toʻr — «Toʻrni qoʻllash» kompasdan keyin darhol; profillar va perimetr «Qoʻshimcha» ichida. 22.12: burilish — kompasning oʻzida */
for (const [w, dark] of [[1440, false], [1024, true]] as const) test(`koʻcha toʻri paneli A · ${w}px${dark ? ' · tungi' : ''}`, async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: w, height: 860 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '400'); await page.fill('#rh', '300'); await page.click('#rectSite');
  await page.click('[data-step=kocha]'); await tor(page);
  await expect(page.locator('#gridMore')).not.toHaveAttribute('open', '');
  await expect(page.locator('#gridAng')).toBeVisible();
  for (const q of ['#gridPerim', '#gridMain']) { await expect(page.locator(q)).toHaveCount(1); await expect(page.locator(q)).toBeHidden(); }
  await expect(page.locator('#insolCompass')).toBeVisible();
  expect(await page.evaluate(() => { const a = document.querySelector('#insolCompass')!, b = document.querySelector('#gridApply')!, c = document.querySelector('#gridMore')!; return !!(a.compareDocumentPosition(b) & 4) && !!(b.compareDocumentPosition(c) & 4); })).toBe(true);
  if (process.env.GX_SHOTS) { await page.locator('#gridApply').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.GX_SHOTS}/tor_a_${w}${dark ? 'd' : 'l'}.png` }); }
  await page.click('#gridPerim');
  await expect(page.locator('#gridMore')).toHaveAttribute('open', '');
  await expect(page.locator('#gridMore > summary')).toContainText('perimetr');
  await page.click('#gridApply');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.streets.length)).toBeGreaterThan(2);
});
