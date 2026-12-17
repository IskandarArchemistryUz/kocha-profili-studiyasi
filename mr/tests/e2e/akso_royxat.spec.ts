import { test, expect } from './fx';
import { readFileSync } from 'node:fs';

/**
 * 17.12 (egasi, E varianti): akso varagʻi paneli — qisqa roʻyxat, har boʻlim ichkariga kiradi, rasm ustida kompas.
 * Haqiqiy loyiha (etalon-yt, Yangi Toshkent) — «Namuna» yoʻli orqali ochiladi.
 */
const ETALON = readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8');
for (const [w, hh] of [[1024, 498], [1440, 860]] as const) test(`Varaq akso — qisqa roʻyxat · ${w}×${hh}`, async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => { sessionStorage.setItem('akso-ui-test', '1'); localStorage.removeItem('sh-akso-ui'); });
  await page.route(/namuna-mahalla\.archemistry\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: ETALON }));
  await page.setViewportSize({ width: w, height: hh });
  await page.goto('./#/namuna');
  await expect.poll(() => page.evaluate(() => (window as any).__mr?.store?.doc?.buildings?.length ?? 0), { timeout: 60_000 }).toBeGreaterThan(4);
  await page.evaluate(() => (window as any).__mr.scene.setAxoAngle(135, 50));
  await page.click('#gxOpen'); await page.click('#frOpen');
  await page.click('#shMode [data-mode=akso]');
  const S = process.env.GX_SHOTS, shot = async (n: string) => { if (S) { await page.waitForTimeout(500); await page.screenshot({ path: `${S}/royxat_${w}_${n}.png` }); } };
  // asosiy roʻyxat: 8 qator, panel aylanmaydi
  const rows = page.locator('#shAksoList [data-akso]');
  await expect(rows).toHaveCount(8);
  await expect(page.locator('[data-akso=kamera] .v')).toHaveText('135° · 50°');
  const fits = await page.locator('.sh-scroll').evaluate(e => e.scrollHeight <= e.clientHeight + 1);
  if (w >= 1024 && hh >= 498) expect(fits).toBe(true);
  await expect(page.locator('#shCompass')).toBeVisible();
  await shot('1-asosiy');
  // Kamera ichida: tomon tanlash → qiymat va kompas
  await page.click('[data-akso=kamera]');
  await expect(page.locator('[data-akso-sub=kamera]')).toBeVisible();
  await page.click('#shAxSide [data-az="315"]');
  await expect(page.locator('#shAxAngV')).toHaveText('315° · 50°');
  await expect(page.locator('#shCompass [data-cval]')).toHaveText('315° · 50°');
  await shot('2-kamera');
  // kompasni sudrash: sharq tomoni (90°)
  const box = (await page.locator('#shCompass svg').boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 30); await page.mouse.down(); await page.mouse.move(box.x + 58, box.y + 30, { steps: 4 }); await page.mouse.up();
  await expect(page.locator('#shAxAngV')).toHaveText('90° · 50°');
  await page.click('#shAksoBack');
  await expect(rows).toHaveCount(8);
  // Qatlamlar ichida: suv rangini ochish, qatlamni oʻchirish → «1 oʻzgarish»
  await page.click('[data-akso=qatlam]');
  await expect(page.locator('#shAxLayers')).toBeVisible();
  await page.locator('label:has([data-axl])').last().click();
  await page.locator('[data-axc]').first().click();
  await expect(page.locator('[data-axc]').first()).toHaveAttribute('aria-expanded', 'true');
  await shot('3-qatlam');
  await page.click('#shAksoBack');
  await expect(page.locator('[data-akso=qatlam] .v')).toHaveText('1 oʻzgarish');
  // Binolar: rasmda bosib tanlash ishlaydi (bino sub — open=axo)
  await page.click('[data-akso=bino]');
  await expect(page.locator('#shAxMat')).toBeVisible();
  await page.click('#shAxMat [data-axmat=gips]');
  await shot('4-bino');
  await page.click('#shAksoBack');
  await expect(page.locator('[data-akso=bino] .v')).toHaveText('Gips');
  // Yozuvlar, Namuna, Varaq turi, Shablon, Varaq — har biri ochiladi va orqaga qaytadi
  for (const k of ['yozuv', 'namuna', 'shablon', 'varaq', 'tur']) {
    await page.click(`[data-akso=${k}]`); await expect(page.locator(`[data-akso-sub=${k}]`)).toBeVisible();
    if (k === 'varaq') await expect(page.locator('#gxScale')).toHaveCount(0);   // masshtab akso uchun yoʻq
    await shot(`5-${k}`);
    await page.click('#shAksoBack');
  }
  // namuna almashtirish
  await page.click('[data-akso=namuna]'); await page.click('[data-alook=funksiya]'); await page.click('#shAksoBack');
  await expect(page.locator('[data-akso=namuna] .v')).toHaveText('Funksiya ranglari');
  // varaq turini almashtirsa — reja paneli odatdagidek
  await page.click('[data-akso=tur]'); await page.click('#shMode [data-mode=reja]');
  await expect(page.locator('#shAksoList')).toHaveCount(0);
  await expect(page.locator('#shCompass')).toBeHidden();
});
