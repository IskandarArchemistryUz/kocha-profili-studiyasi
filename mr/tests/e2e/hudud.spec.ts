import { test, expect, type Page } from './fx';

/** 20.12.2026 (egasi): «Joy» boʻlimi tartibi — qidiruv, keyin topilgan hudud, keyin meʼyor */
const doc = (page: Page) => page.evaluate(() => { const m = (window as any).__mr, d = m.store.doc; return { o: d.origin, seis: d.settings.seismic, pin: d.settings.normSet ?? null, set: m.normSet() }; });
const yangi = async (page: Page) => { await page.goto('./'); await page.click('#newP'); await page.click('#newP-mr'); await expect(page.locator('#q')).toBeVisible(); };
const top = async (page: Page, sel: string) => (await page.locator(sel).boundingBox())!.y;

test('qidiruvgacha hudud va meʼyor yoʻq; qidiruvdan keyin shu tartibda chiqadi', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await yangi(page);
  await expect(page.locator('#joyHudud')).toHaveCount(0); await expect(page.locator('#joyNorma')).toHaveCount(0);
  await page.fill('#q', '50.5186, 30.2506'); await page.click('#qGo'); await page.locator('.res button').first().click();
  await expect(page.locator('#joyHudud')).toContainText('50.51860, 30.25060');
  await expect(page.locator('#joyNorma [data-jn=UA]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await doc(page)).seis).toBe(5);   // 22.12: ball А.1-jadvaldan — Irpin 6 dan kam (avval butun Ukrainada 6 turardi)
  expect(await doc(page)).toMatchObject({ pin: null, set: 'UA' });
  const y = [await top(page, '#q'), await top(page, '#joyHudud'), await top(page, '#caBox'), await top(page, '#joyNorma'), await top(page, '#ctxLoad')];
  expect(y).toEqual([...y].sort((a, b) => a - b));
  // atrof ramkasi ham yangi joyda (eski joyda qolib ketmaydi)
  await expect.poll(() => page.evaluate(() => { const c = (window as any).__mr.carea?.state?.c; return c ? Math.round(c[0]) : null; })).toBe(30);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/joy_tartib.png` });
  expect(errs).toEqual([]);
});

test('meʼyor shu yerda almashtiriladi va joynikiga qaytadi', async ({ page }) => {
  test.setTimeout(120_000);
  await yangi(page);
  await page.fill('#q', '41.35, 69.25'); await page.click('#qGo'); await page.locator('.res button').first().click();
  await expect(page.locator('#joyNorma [data-jn=UZ]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#joyNorma [data-jn=UA]');
  await expect.poll(async () => (await doc(page)).pin).toBe('UA');
  await page.click('#joyNorma [data-jn=UZ]');
  await expect.poll(async () => (await doc(page)).pin).toBe(null);
  expect((await doc(page)).set).toBe('UZ');
});

test('Andijon: DBN ga oʻtib ShNQ ga qaytilsa, 9 ball tiklanadi', async ({ page }) => {
  test.setTimeout(120_000);
  await yangi(page);
  await page.fill('#q', '40.7829, 72.3442'); await page.click('#qGo'); await page.locator('.res button').first().click();
  await expect.poll(async () => (await doc(page)).seis, { timeout: 30_000 }).toBe(9);
  await page.click('#joyNorma [data-jn=UA]'); await expect.poll(async () => (await doc(page)).seis).toBe(6);   // jadval Ukrainadan tashqarini qamramaydi
  await page.click('#joyNorma [data-jn=UZ]'); await expect.poll(async () => (await doc(page)).seis).toBe(9);
});

test('dunyo xaritasidan yaqin joy tanlansa ham hudud va meʼyor chiqadi; doira shakli saqlanadi', async ({ page }) => {
  test.setTimeout(120_000);
  await yangi(page);
  await page.evaluate(() => (window as any).__mr.arriveWorld([69.30, 41.32], 600));
  await expect(page.locator('#joyHudud')).toContainText('41.32000, 69.30000'); await expect(page.locator('#joyNorma')).toBeVisible();
  await page.evaluate(() => { const m = (window as any).__mr; m.carea.setShape('circle'); m.renderPanel(); });
  await page.fill('#q', '50.5186, 30.2506'); await page.click('#qGo'); await page.locator('.res button').first().click();
  await expect.poll(() => page.evaluate(() => { const s = (window as any).__mr.carea.state; return `${s.shape} ${Math.round(s.c[0])}`; })).toBe('circle 30');
});

test('DBN dan oldingi Ukraina loyihasi: nega xalqaro andozada ekani yoziladi', async ({ page }) => {
  test.setTimeout(120_000);
  await yangi(page);
  await page.fill('#q', '50.5186, 30.2506'); await page.click('#qGo'); await page.locator('.res button').first().click();
  await page.evaluate(() => (window as any).__mr.store.dispatch({ type: 'setSettings', patch: { normV: undefined } })); await page.evaluate(() => (window as any).__mr.renderPanel());
  await expect(page.locator('#joyNorma')).toContainText('DBN toʻplami chiqishidan oldin');
  await page.click('#joyNorma [data-jn=UA]'); await expect.poll(async () => (await doc(page)).set).toBe('UA');
  await expect(page.locator('#joyNorma')).toContainText('Joy boʻyicha aniqlandi');
});
