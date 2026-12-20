import { test, expect, type Page } from './fx';

/** 20.12.2026 (egasi): «Joy va uchastka» qadamida avval davlat, keyin norma */
const shot = async (page: Page, n: string) => { if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/${n}.png` }); };
const doc = (page: Page) => page.evaluate(() => { const m = (window as any).__mr, d = m.store.doc; return { o: d.origin, seis: d.settings.seismic, pin: d.settings.normSet ?? null, name: d.name, set: m.normSet() }; });

test('yangi loyiha: Ukraina bosilsa — Kiyev, DBN, 6 ball; nom oʻzgarmaydi; Oʻzbekistonga qaytish', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.click('#newP'); await page.click('#newP-mr');
  await expect(page.locator('[data-davlat=UZ]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#davlatNorm')).toContainText('ShNQ');
  const name = (await doc(page)).name;
  await page.click('[data-davlat=UA]');
  await expect(page.locator('[data-davlat=UA]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#davlatNorm')).toContainText('Ukraina · DBN');
  await expect.poll(async () => (await doc(page)).seis).toBe(6);
  expect(await doc(page)).toMatchObject({ o: [30.5234, 50.4501], pin: null, set: 'UA', name });
  // atrof ramkasi ham yangi joyda (eski joyda qolib ketmaydi)
  await expect.poll(() => page.evaluate(() => { const c = (window as any).__mr.carea?.state?.c; return c ? Math.round(c[0]) : null; })).toBe(31);
  await shot(page, 'davlat_ua');
  await page.click('[data-davlat=UZ]');
  await expect(page.locator('#davlatNorm')).toContainText('ShNQ');
  await expect.poll(async () => (await doc(page)).seis).toBe(8);
  expect(errs).toEqual([]);
});

test('uchastka chizilgan: davlat almashtirilsa avval soʻraladi; qoʻlda tanlangan toʻplam davlatnikiga qaytadi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP'); await page.click('#newP-mr');
  await page.click('[data-davlat=UA]'); await expect(page.locator('#davlatNorm')).toContainText('DBN');
  await page.fill('#rw', '120'); await page.fill('#rh', '100'); await page.click('#rectSite');
  if (!(await page.locator('#normBox').isVisible())) await page.click('#secNorms');
  await page.click('#normBox [data-norms=intl]');
  await expect(page.locator('#davlatNorm')).toContainText('Xalqaro andoza');
  await page.click('[data-davlat=UA]');   // shu davlatning oʻzi: joy qimirlamaydi
  await expect(page.locator('#davlatNorm')).toContainText('DBN');
  expect((await doc(page)).o).toEqual([30.5234, 50.4501]);
  await page.click('[data-davlat=UZ]');
  await expect(page.locator('#mvCarry')).toBeVisible();
  expect((await doc(page)).set).toBe('UA');   // javobgacha hech narsa oʻzgarmaydi
  await page.click('#mvCarry');
  await expect(page.locator('#davlatNorm')).toContainText('ShNQ');
});

test('«Boshqa davlat» — dunyo xaritasi ochiladi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP'); await page.click('#newP-mr');
  await page.click('[data-davlat=boshqa]');
  await expect(page.locator('.wm-on')).toHaveCount(1, { timeout: 30_000 });
  await expect(page.locator('[data-davlat=UZ]')).toHaveAttribute('aria-pressed', 'true');   // joy tanlanguncha oʻzgarmaydi
});
