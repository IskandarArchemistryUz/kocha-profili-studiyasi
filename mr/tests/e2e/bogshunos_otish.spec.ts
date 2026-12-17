import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

const fixture = 'tests/fixtures/etalon/etalon-yt.archemistry.json';

async function openEtalon(page: import('@playwright/test').Page): Promise<{ id: string; d2: number }> {
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'etalon-yt.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(fixture) });
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  return page.evaluate(() => {
    const ed = (window as any).__mr;
    const d2 = ed.plan().blocks.findIndex((_: unknown, i: number) => ed.unitName(i) === 'D-2');
    return { id: ed.store.doc.id, d2 };
  });
}

test('Bogʻshunos tabi tanlangan D-2 blok indeksini yuboradi', async ({ page }) => {
  test.setTimeout(120_000);
  const { id, d2 } = await openEtalon(page);
  expect(d2).toBeGreaterThanOrEqual(0);
  await page.click('[data-step=parsel]');
  await page.locator(`[data-block="${d2}"]`).click();
  await page.click('#svcTab-bg');
  await page.waitForURL(new RegExp(`bogshunos\\.html\\?p=${id}&blk=${d2}`));
});

test('Bogʻshunos tabi tanlovsiz blk parametrini yubormaydi', async ({ page }) => {
  test.setTimeout(120_000);
  const { id } = await openEtalon(page);
  expect(await page.evaluate(() => (window as any).__mr.selBlock)).toBeNull();
  await page.click('#svcTab-bg');
  await page.waitForURL(new RegExp(`bogshunos\\.html\\?p=${id}$`));
});

/** 17.12 (egasi: «Amir Temur markazini ochyapti, men tanlagan hovlini emas, yonidagi parkni»): blk bilan ochilganda
 *  xarita birinchi kadrdan loyiha joyida, tanlangan dahaning hovlisi olinadi, blk URL dan olinadi (bir martalik) */
test('Bogʻshunos blk bilan tanlangan hovlini darhol ochadi', async ({ page }) => {
  test.setTimeout(120_000);
  const { id, d2 } = await openEtalon(page);
  await page.goto(`bogshunos.html?p=${id}&blk=${d2}`);
  await page.waitForFunction(() => typeof (window as any).bgMap?.getCenter === 'function', null, { timeout: 30_000 });   // #bgMap DOM elementi ham window.bgMap
  const c = await page.evaluate(() => { const m = (window as any).bgMap.getCenter(); return [m.lng, m.lat]; });
  expect(Math.hypot(c[0] - 69.2797, c[1] - 41.3111)).toBeGreaterThan(0.01);   // Amir Temur (sukut) emas
  await expect(page.locator('#bgMr [aria-pressed=true]')).toContainText('Hovli · D-2');
  expect(page.url()).not.toContain('blk=');
});
