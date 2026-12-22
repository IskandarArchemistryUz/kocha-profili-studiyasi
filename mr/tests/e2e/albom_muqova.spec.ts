import { test, expect, type Page } from './fx';
import * as fs from 'node:fs';

/**
 * 18.12 (albom, prototip): «Loyiha albomi» maketida TIA darajasi — muqova (render yoki aksonometriya + loyiha nomi, besh koʻrsatkich,
 * qurilish izi, mundarija haqiqiy varaq raqamlari bilan), undan keyin «Qisqa xulosa», Meʼyorlar oxirida; yangi sahifalar kanvas tartibida.
 * Etalon loyihada albom «Master reja albomi» maketida saqlangan — sinov uni «Loyiha albomi»ga (yangi albomlar sukuti) almashtiradi.
 * GX_SHOTS=papka — muqova suratlari.
 */
const FX = 'tests/fixtures/etalon/etalon-yt.archemistry.json', shots = process.env.GX_SHOTS;
test.use({ deviceScaleFactor: shots ? 2.5 : 1 });

async function openTia(page: Page, lang = 'uz'): Promise<string[]> {
  await page.addInitScript(l => { sessionStorage.setItem('chz-sodda-test', '1'); localStorage.setItem('chz-ui', 'sodda'); if (l !== 'uz') { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); } }, lang);
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  const raw = JSON.parse(fs.readFileSync(FX, 'utf8'));
  raw.project.chizmadon.auto.fam = 'la';
  await page.setInputFiles('#file', { name: 'etalon-yt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)) });
  await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as unknown as { __mr?: { store?: unknown } }).__mr?.store);
  await page.click('#chOpen');
  if (await page.locator('.ch-start .ch-stbox').isVisible().catch(() => false)) { await page.click('#chStLvl [data-lvl=tia]'); await page.click('#chStGo'); }
  else {
    await page.click('#chTarkib'); await expect(page.locator('#chTarkibDlg #chMats .ch-mat').first()).toBeVisible();
    await page.click('#chTkLvl [data-lvl=tia]'); await expect(page.locator('#chTkLvl [data-lvl=tia]')).toHaveAttribute('aria-checked', 'true', { timeout: 60_000 });
    await page.keyboard.press('Escape');
  }
  await expect(page.locator('.ch-page svg').first()).toBeVisible({ timeout: 60_000 });
  // toʻliq nom — tugma sarlavhasida (#1080 dan beri uzun nom roʻyxatda «asosiy + oldi» boʻlib koʻrinadi)
  return page.locator('#chSPages .ch-srow .ch-sgo').evaluateAll(els => els.map(e => e.getAttribute('title') ?? ''));
}

test('Albom TIA «Loyiha albomi»da: muqova va mundarija, xulosa boshida, Meʼyorlar oxirida', async ({ page }) => {
  test.setTimeout(240_000);
  const names = await openTia(page);
  console.log('ALBOM LA TIA', names.length, JSON.stringify(names));
  expect(names[1]).toBe('Qisqa xulosa');
  expect(names[names.length - 1]).toBe('Meʼyorlar roʻyxati');
  const at = (t: string) => { const i = names.indexOf(t); expect(i, t).toBeGreaterThan(0); return i; };
  // hudud varagʻi va Joylashuv, Huquqiy — rejalardan oldin
  expect(at('Hudud va iqlim')).toBeLessThan(at('Joylashuv va atrof'));
  expect(at('Joylashuv va atrof')).toBeLessThan(at('Huquqiy rejim'));
  expect(at('Huquqiy rejim')).toBeLessThan(at('Bosh reja'));
  // qolgan yangi sahifalar kanvas tartibida, boshqa varaqlardan keyin
  const tail = ['Hovli landshafti', 'Koʻchalar va transport', 'Quyosh va soya', 'Ijtimoiy taʼminot', 'Pul oqimi va navbatlar', 'Sezgirlik va SWOT', 'Xonadon tarkibi', 'Koʻrsatkichlar', 'Meʼyorlar roʻyxati'].map(at);
  expect(tail).toEqual([...tail].sort((a, b) => a - b));
  expect(tail[0]).toBeGreaterThan(at('Bosh reja'));

  // muqova: 1-varaq
  await page.locator('#chSPages .ch-srow').first().click();
  const pg = page.locator('.ch-page svg').first();
  await expect(pg).toContainText('Texnik-iqtisodiy asoslash albomi');
  const txt = (await pg.textContent()) ?? '';
  for (const k of ['Turar joy mavzesi', 'Uchastka', 'Binolar', 'Umumiy maydon', 'Xonadonlar', 'Aholi', '8,00 ga', '1\u00a0249', '2\u00a0673 kishi', 'Qurilish izi. Uchastka', 'Archemistry Lab', 'Texnik-iqtisodiy asoslash']) expect(txt, k).toContain(k);
  // mundarija: har varaq nomi va raqami (muqovadan keyingilari)
  for (const [i, t] of names.entries()) if (i > 0) expect(txt, t).toContain(t);
  expect(txt).toContain(`${names.length}Meʼyorlar roʻyxati`);
  expect(txt).toContain('2Qisqa xulosa');
  // muqova rasmi: fasadli aksonometriya (renderi yoʻq loyiha) tepada
  await expect(pg.locator('[data-el="p:axo:fasad"]')).toHaveCount(1);
  if (shots) { await page.waitForTimeout(1500); await page.locator('.ch-stage').screenshot({ path: `${shots}/albom-muqova.png` }); }
});

test('Albom TIA muqovasi ruscha: oʻzbekcha soʻz qolmaydi', async ({ page }) => {
  test.setTimeout(240_000);
  const names = await openTia(page, 'ru');
  expect(names[1]).toBe('Краткие выводы');
  await page.locator('#chSPages .ch-srow').first().click();
  const pg = page.locator('.ch-page svg').first();
  await expect(pg).toContainText('Альбом ТЭО');
  const txt = (await pg.textContent()) ?? '';
  for (const k of ['Жилой массив', 'Участок', 'Здания', 'Общая площадь', 'Квартиры', 'Население', 'чел.', 'Пятно застройки', 'Технико-экономическое обоснование', 'Краткие выводы', 'Перечень норм']) expect(txt, k).toContain(k);
  for (const w of ['Qurilish', 'Turar', 'asoslash', 'Uchastka', 'kishi', 'Binolar', 'Aholi', 'xulosa', 'Hudud', 'yana', 'shimol']) expect(txt, w).not.toContain(w);
  if (shots) { await page.waitForTimeout(1500); await page.locator('.ch-stage').screenshot({ path: `${shots}/albom-muqova-ru.png` }); }
});
