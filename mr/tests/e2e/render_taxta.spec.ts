import { test, expect } from './fx';
import { join } from 'node:path';

/**
 * 11.12 (PROTOTIP): Render → «Bosh reja taxtasi». Taxta loyihadan kod bilan chiziladi (render/taxta.ts), tanga sarflanmaydi;
 * yozuvsiz qatlam asos rasm boʻladi (AI bilan boyitish uchun), sozlama manba bilan saqlanadi.
 * Atrof testda yoʻq (tarmoq oʻchiq, kesh boʻsh) — «Atrof» tugmalari oʻchiq va izoh koʻrinadi.
 */
test('Render: «Bosh reja taxtasi» oynasi — taxta loyihadan chiziladi, sozlamalar ishlaydi, yozuvsiz qatlam asos rasm boʻladi', async ({ page }) => {
  test.setTimeout(240_000);
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('./');
  await page.setInputFiles('#file', join(process.cwd(), 'tests/fixtures/etalon/etalon-yt.archemistry.json'));
  await page.waitForURL(/#\/p\/p_/);
  await page.waitForFunction(() => !!(window as unknown as { __mr?: { store?: unknown } }).__mr?.store);
  const pid = await page.evaluate(() => (window as unknown as { __mr: { store: { doc: { id: string } } } }).__mr.store.doc.id);
  await page.waitForTimeout(1500);   // avtosaqlash (500 ms) — loyiha bazaga yoziladi
  await page.goto(`./render.html?p=${encodeURIComponent(pid)}`);
  await page.waitForSelector('#renRight');
  await expect(page.locator('#srcTaxta')).toContainText('Bosh reja taxtasi');
  await page.locator('#srcTaxta').click();
  const dlg = page.locator('#renTaxta'), svg = dlg.locator('svg.ren-txsvg');
  await expect(svg).toBeVisible({ timeout: 150_000 });   // birinchi chizish: koʻrsatkichlar hisobi (kvartiralar) ~10 s
  // yozuv va raqamlar loyihadan (etalon raqamlari), binolar soni hujjatdagidek
  await expect(svg).toContainText('SHARTLI BELGILAR');
  await expect(svg).toContainText('118 846 m²');
  await expect(svg).toContainText('1 319');
  await expect(svg).toContainText('Qurib boʻlmaydigan joy');
  expect(await svg.locator('path[stroke="#2e2924"][stroke-width=".8"][stroke-linejoin="round"]').count()).toBe(40);
  // atrof yuklanmagan — izoh, kengaytirish tugmalari oʻchiq
  await expect(dlg.locator('#txNoCtx')).toBeVisible();
  await expect(dlg.locator('#txAround button[data-v="200"]')).toBeDisabled();
  // sozlamalar: sarlavha, cheklovlar, rang toʻplami
  await dlg.locator('#txTitle').fill('Yangi Toshkent'); await dlg.locator('#txTitle').dispatchEvent('change');
  await expect(svg).toContainText('Yangi Toshkent');
  await dlg.locator('#txLim').uncheck();
  await expect(svg).not.toContainText('Qurib boʻlmaydigan joy');
  await dlg.locator('#txLim').check();
  await dlg.locator('#txPal button[data-v="qum"]').click();
  await expect(dlg.locator('#txPal button[data-v="qum"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(svg.locator('rect').first()).toHaveAttribute('fill', '#d6cab2');
  // yozuvsiz qatlam — asos rasm; uslub sukuti akvarel, sodiqlik qatʼiy
  await dlg.locator('#txBase').click();
  await expect(dlg).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('.ren-base .cap')).toContainText('Bosh reja taxtasi · Yangi Toshkent');
  await expect(page.locator('.ren-base .cap code')).toHaveText('2800×1980');
  await expect(page.locator('#sty [data-sty=akvarel]')).toHaveAttribute('aria-pressed', 'true');
  // sozlama saqlandi — qayta ochilganda oʻsha rang toʻplami
  await page.locator('#srcTaxta').click();
  await expect(page.locator('#renTaxta #txPal button[data-v="qum"]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#renTaxta')).toHaveCount(0);
  expect(errs).toEqual([]);
});
