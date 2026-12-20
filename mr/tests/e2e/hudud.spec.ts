import { test, expect } from './fx';

/** 20.12.2026 (egasi): yangi loyihada avval hudud, keyin norma */
test('yangi loyiha: Ukraina tanlansa DBN va 6 ball, tanlov eslab qolinadi', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.click('#newP');
  await expect(page.locator('#hududPick input[value=UZ]')).toBeChecked();
  await expect(page.locator('#hududNorm')).toContainText('ShNQ');
  await page.locator('#hududPick input[value=UA]').check();
  await expect(page.locator('#newMenu')).toBeVisible();
  await expect(page.locator('#hududNorm')).toContainText('Ukraina · DBN');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/hudud_menyu.png` });
  await page.click('#newP-mr');
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '120'); await page.fill('#rh', '100'); await page.click('#rectSite');
  if (!(await page.locator('#normBox').isVisible())) await page.click('#secNorms');
  await expect(page.locator('#normBadge')).toHaveAttribute('data-set', 'UA');
  await expect(page.locator('#uaOffer')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.seismic)).toBe(6);
  if (process.env.GX_SHOTS) { await page.locator('#normBadge').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.GX_SHOTS}/hudud_dbn.png` }); }
  await page.goto('./#/'); await page.click('#newP');
  await expect(page.locator('#hududPick input[value=UA]')).toBeChecked();
  expect(errs).toEqual([]);
});

test('yangi loyiha: «Boshqa davlat» dunyo xaritasidan boshlanadi, Oʻzbekiston — avvalgidek', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP');
  await page.locator('#hududPick input[value=boshqa]').check(); await page.click('#newP-mr');
  await expect(page.locator('.wm-on')).toHaveCount(1, { timeout: 30_000 });
  if (process.env.GX_SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.GX_SHOTS}/hudud_dunyo.png` }); }
  await page.goto('./#/'); await page.click('#newP');
  await page.locator('#hududPick input[value=UZ]').check(); await page.click('#newP-mr');
  await page.click('[data-step=uchastka]');
  await expect(page.locator('.wm-on')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__mr.normSet())).toBe('UZ');
});
