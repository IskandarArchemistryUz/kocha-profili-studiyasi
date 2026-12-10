import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** Etalon loyihalar — jonli zanjir (A1, 06.12.2026; `claude/topshiriq-etalon-zanjir-06-12.md`): `tests/fixtures/etalon/*.archemistry.json`
 *  fayldan ochiladi → 11-qadam «Iqtisodiyot» (smeta paneli) → 13-qadam varaqlar (soni kutilgandek, smeta varagʻi panel bilan bir xil son) → albom roʻyxati.
 *  Tashqi xaritalar va Overpass 404 — natija tarmoqqa bogʻliq boʻlmasin. Etalon fayl yoʻq boʻlsa sinov oʻtkazib yuboriladi. */
const DIR = 'tests/fixtures/etalon';
const files = fs.existsSync(DIR) ? (fs.readdirSync(DIR) as string[]).filter(f => f.endsWith('.archemistry.json')) : [];
const numOf = (s: string) => parseFloat(s.replace(/\s/g, '').replace(',', '.'));

test.skip(files.length === 0, 'etalon fayl yoʻq — tests/fixtures/etalon/README.md');
for (const f of files) test(`etalon ${f.replace(/\.archemistry\.json$/, '')}: fayl → smeta → varaqlar → albom`, async ({ page }) => {
  test.setTimeout(180_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await page.setInputFiles('#file', { name: f, mimeType: 'application/json', buffer: fs.readFileSync(`${DIR}/${f}`) });
  await expect(page).toHaveURL(/#\/p\/p_/);
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  const exp = fs.existsSync(`${DIR}/${f.replace(/\.archemistry\.json$/, '.expected.json')}`) ? JSON.parse(fs.readFileSync(`${DIR}/${f.replace(/\.archemistry\.json$/, '.expected.json')}`, 'utf8')) : null;
  // yuklangan hujjat — fixture bilan bir xil hajm (binolar soni)
  const nB = await page.evaluate(() => (window as any).__mr.store.doc.buildings.length);
  expect(nB).toBeGreaterThan(0); if (exp) expect(nB).toBe(exp.buildings);
  // 10-qadam: smeta paneli
  await page.click('[data-step=iqtisod]');
  // 10.12 (X6): TIA rejimida saqlangan fayl (yangi loyiha sukuti) — zanjir «Batafsil hisob» da tekshiriladi (raqamlar ikkala darajada bir xil)
  if (await page.locator('#costMode [data-mode=batafsil][aria-pressed=false]').count()) await page.click('#costMode [data-mode=batafsil]');
  await expect(page.locator('#costRes')).toBeVisible({ timeout: 30000 });
  const panelMid = numOf(await page.locator('#costMid b').innerText()); expect(panelMid).toBeGreaterThan(0);
  // 06.12 (B7): koʻcha qurilmasi narxi 2024-07 — 6 oydan eski: panelda ogohlantirish va bandda belgi; ishonch chipi bor
  if (exp?.cost_kocha > 0) { await expect(page.locator('#costStale')).toBeVisible(); await page.locator('#costBook summary').click(); await expect(page.locator('[data-stale=kocha_qurilma]')).toBeVisible(); }
  await expect(page.locator('#feasTrust')).toBeVisible();
  // 10.12 (X6): xorijiy etalon (Olmaota) — panel dollarda, «Soʻmda» qatori bilan; jami = etalon raqami (soʻm → $ loyiha kursi bilan).
  // X7: xorijda ekonomika varaqlari ham bor va dollarda — quyidagi zanjir (varaq jami = panel) ikkala valyutada bir xil tekshiriladi
  if (exp?.intlK != null) {
    await expect(page.locator('#costIntl')).toBeVisible();
    await expect(page.locator('#costMid')).toContainText('$'); await expect(page.locator('#costUsd')).toContainText('Soʻmda');
    const e = await page.evaluate(() => { const x = (window as any).__mr.costSheetIn(); return { mid: x.total.mid as number, rate: x.rate as number }; });
    const tx = await page.locator('#costMid').innerText(), sc = /mlrd/.test(tx) ? 1e9 : /mln/.test(tx) ? 1e6 : /ming/.test(tx) ? 1e3 : 1;
    expect(Math.abs(panelMid * sc / (e.mid / e.rate) - 1), `panel ${tx}`).toBeLessThan(0.01);
    expect(Math.abs(e.mid / exp.costTotal - 1), 'panel jami = etalon').toBeLessThan(0.005);
  }
  // 13-qadam: varaqlar — ekonomika varaqlari bor; smeta varagʻidagi jami = panel
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible({ timeout: 60000 });
  const names = await page.evaluate(() => [...document.querySelectorAll('[data-sheet]')].map(e => e.textContent ?? ''));
  expect(names.length).toBeGreaterThanOrEqual(10);
  for (const re of [/Yiriklashtirilgan smeta/, /Moliyaviy natija/, /Sezgirlik/, /SWOT/]) expect(names.some(n => re.test(n)), re.source).toBe(true);
  await page.locator('[data-sheet]').nth(names.findIndex(n => /Yiriklashtirilgan smeta/.test(n))).click();
  const view = page.locator('#gxView svg');
  await expect(view.locator('#Smeta_jami')).toBeAttached({ timeout: 30000 });
  const big = await view.locator('#Smeta_jami text').nth(1).textContent();
  expect(numOf(big!)).toBeCloseTo(panelMid, 1);
  if (exp?.intlK != null) expect(big).toContain('$');   // 10.12 (X7): xorijda varaq ham dollarda
  // 07.12 (S5): ekonomika varaqlari mazmuni ramkadan ichkarida — hech bir matn, chiziq yoki toʻrtburchak `#vp` chetidan 1 mm dan yaqin emas
  // (oldin «Belgi» ustuni, «toʻliq emas», «Summa, mln soʻm · oʻrta» ramka ustiga tushib kesilardi; chap matn ramkaga yopishardi)
  for (const re of [/Yiriklashtirilgan smeta/, /Moliyaviy natija/, /Sezgirlik/, /SWOT/]) {
    await page.locator('[data-sheet]').nth(names.findIndex(n => re.test(n))).click();
    await expect(view.locator('#Mazmun text').first()).toBeAttached({ timeout: 30000 });
    const near = await view.evaluate((svg: SVGSVGElement) => {
      const r = svg.querySelector('#vp rect')!, L = +r.getAttribute('x')!, T = +r.getAttribute('y')!, R = L + +r.getAttribute('width')!, B = T + +r.getAttribute('height')!;
      return ([...svg.querySelectorAll('#Mazmun text, #Mazmun line, #Mazmun rect')] as SVGGraphicsElement[]).map(el => ({ el, b: el.getBBox() }))
        .filter(({ b }) => (b.width || b.height) && Math.min(b.x - L, R - b.x - b.width, b.y - T, B - b.y - b.height) < 1)
        .slice(0, 5).map(({ el }) => `${el.tagName} «${(el.textContent ?? '').slice(0, 30)}»`);
    });
    expect(near, re.source).toEqual([]);
  }
  // 07.12 (S6): roʻyxatda «!» — faqat haqiqiy eslatmada (avval yozuv chizilmaydigan varaqlarda ham uchastkalar sanalib, har varaqda «!» turardi)
  await page.locator('[data-sheet]').nth(names.findIndex(n => /Bosh reja/.test(n))).click();
  await expect(view.locator('#Mazmun, #Yangi_binolar').first()).toBeAttached({ timeout: 30000 });
  for (const re of [/Bosh reja/, /Yiriklashtirilgan smeta/, /Moliyaviy natija/, /Sezgirlik/, /SWOT/]) {
    const w = await page.locator('[data-sheet]').nth(names.findIndex(n => re.test(n))).locator('.chip.warn').evaluateAll(es => es.map(e => e.getAttribute('title')));
    expect(w, re.source).toEqual([]);
  }
  await page.keyboard.press('Escape');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/etalon_${f.replace(/\.archemistry\.json$/, '')}.png` });
});
