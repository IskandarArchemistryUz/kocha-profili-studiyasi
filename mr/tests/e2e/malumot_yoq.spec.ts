import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** A3 «maʼlumot yoʻq ≠ 0» (06.12.2026; `claude/topshiriq-etalon-zanjir-06-12.md`, 3-ish). Tashqi manba (Overpass) javob bermasa:
 *  9-qadamda xizmatlar «0 %» emas — «yuklanmadi» (kulrang `data-s=na`), xulosa chiqmaydi; SWOT varagʻida xizmat radiusi band boʻlib
 *  kirmaydi (04.12 sinovi 44-band: «0 % i radius ichida» zaif tomon deb yozilgan edi) va «hisoblanmagan» roʻyxati koʻrinadi.
 *  Etalon loyiha (Yangi Toshkent) bilan — haqiqiy hajmlar ustida. */
const FX = 'tests/fixtures/etalon/etalon-yt.archemistry.json';

test('Overpass 404: 9-qadam «yuklanmadi», SWOT da xizmat 0 % emas — «hisoblanmagan» panelda', async ({ page }) => {
  test.setTimeout(180_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|interpreter|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'etalon-yt.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.evaluate(() => { (window as any).__mr.constructor.POI_WAIT = 3000; });
  // 9-qadam: obyekti yoʻq turlar — kulrang «yuklanmadi», qizil «0 %» yoʻq; aniq xabar va «Qayta urinish»
  await page.click('[data-step=xizmat]');
  await expect(page.locator('#svcTab')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#svcErr')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('#svcRetry')).toBeVisible();
  const na = await page.locator('#svcTab .chip[data-s=na]').count(); expect(na).toBeGreaterThan(0);
  const zero = await page.locator('#svcTab').evaluate(el => [...el.querySelectorAll('.chip')].filter(c => /^\s*0\s*%/.test(c.textContent ?? '') && c.getAttribute('data-s') !== 'na').length);
  expect(zero, 'OSM yuklanmagan xizmat qizil 0 % boʻlmasin').toBe(0);
  // SWOT: ilova panelida «Hisoblanmagan tahlillar» roʻyxati bor; varaqda (11.12, albom 10 — mijoz albomida usul yoʻq) roʻyxat yoʻq, xizmat radiusi bandi ham yoʻq
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#swotMiss')).toBeVisible({ timeout: 30000 });
  // 22.12: atrofdagi binolar yuklanmagan — «Koʻchiriladigan aholi yoʻq» kuchli tomon deb yozilgan edi; endi band yoʻq, «Mavjud binolar» hisoblanmaganlar roʻyxatida
  await expect(page.locator('#swotRes')).not.toContainText('Koʻchiriladigan aholi yoʻq'); await expect(page.locator('#swotMiss')).toContainText('Mavjud binolar');
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible({ timeout: 60000 });
  const idx = await page.evaluate(() => [...document.querySelectorAll('[data-sheet]')].findIndex(e => /SWOT/.test(e.textContent ?? '')));
  expect(idx).toBeGreaterThanOrEqual(0); await page.locator('[data-sheet]').nth(idx).click();
  const view = page.locator('#gxView');
  await expect(view.locator('svg #Swot_sarlavha')).toBeAttached({ timeout: 30000 });
  await expect(view).not.toContainText('hisoblanmagan');
  const txt = await view.innerText();
  expect(txt, 'SWOT: OSM yuklanmagan xizmat «0 % i radius ichida» deb yozilmasin').not.toMatch(/faqat 0 % i/);
  await page.keyboard.press('Escape');
});
