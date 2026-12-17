import { test, expect } from './fx';
import * as fs from 'node:fs';

/**
 * 17.12 (albom, prototip): Chizmadon «TIA» darajasida yangi uslubdagi iqtisodiy sahifalar — «Pul oqimi va navbatlar»,
 * «Sezgirlik va SWOT» — jonli loyiha hisobidan (etalon: Yangi Toshkent). Sahifalar roʻyxatda bor, chiziladi, raqamlar Lab hisobi bilan bir xil.
 * GX_SHOTS=papka — sahifalar suratlari.
 */
const FX = 'tests/fixtures/etalon/etalon-yt.archemistry.json', shots = process.env.GX_SHOTS;
test.use({ deviceScaleFactor: shots ? 2.5 : 1 });

test('Albom TIA: Pul oqimi va Sezgirlik sahifalari jonli loyihadan', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => { sessionStorage.setItem('chz-sodda-test', '1'); localStorage.setItem('chz-ui', 'sodda'); });
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'etalon-yt.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as unknown as { __mr?: { store?: unknown } }).__mr?.store);
  await page.click('#chOpen');
  // etalon loyihada albom saqlangan — boshlash oynasi oʻrniga «Albom tarkibi» orqali TIA darajasi
  if (await page.locator('.ch-start .ch-stbox').isVisible().catch(() => false)) {
    await page.click('#chStLvl [data-lvl=tia]'); await page.click('#chStGo');
  } else {
    await page.click('#chTarkib'); await expect(page.locator('#chTarkibDlg #chMats .ch-mat').first()).toBeVisible();
    await page.click('#chTkLvl [data-lvl=tia]'); await expect(page.locator('#chTkLvl [data-lvl=tia]')).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
  }
  await expect(page.locator('.ch-page svg').first()).toBeVisible({ timeout: 60_000 });
  const names = await page.locator('#chSPages .ch-srow .nm').allTextContents();
  console.log('ALBOM TIA', names.length, JSON.stringify(names));
  for (const [t, keys] of [['Pul oqimi va navbatlar', ['1-navbat', '73,4', '203,0', '157,1', 'Mablagʻ ehtiyoji']], ['Sezgirlik va SWOT', ['Foyda tushumga nisbatan', '19,75', 'Kuchli tomonlar']]] as const) {
    const row = page.locator('#chSPages .ch-srow', { has: page.locator('.nm', { hasText: t }) }).first();
    await expect(row).toBeVisible();
    await row.click();
    const pg = page.locator('.ch-page svg').first();
    await expect(pg).toContainText(new RegExp(t, 'i'));
    const txt = (await pg.textContent()) ?? '';
    for (const k of keys) expect(txt, `${t}: ${k}`).toContain(k);
    if (shots) { await page.waitForTimeout(600); await page.locator('.ch-stage').screenshot({ path: `${shots}/albom-${t.split(' ')[0].toLowerCase()}.png` }); }
  }
});
