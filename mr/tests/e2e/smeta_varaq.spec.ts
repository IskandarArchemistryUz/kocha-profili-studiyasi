import { test, expect, rectSite, pickLang } from './fx';

/** 04.12.2026: «Yiriklashtirilgan smeta» varagʻi (Varaqlar → Smeta). Hisob — 10-qadamdagi «Narx» boʻlimi bilan bitta (core/cost.ts);
 *  varaq albomga oʻzi qoʻshiladi (bino yoki koʻcha bor boʻlsa); hajm yoʻq — sababi yoziladi. */
type P = import('@playwright/test').Page;
/** 08.12: yangi loyiha sukutda TIA rejimida — bu sinovlar «Batafsil hisob» (narx kitobi, pul oqimi, sezgirlik) ni tekshiradi */
const batafsil = (page: P) => page.evaluate(() => { const ed = (window as any).__mr; ed.run(() => ed.store.dispatch({ type: 'setSettings', patch: { cost: { ...(ed.store.doc.settings.cost ?? {}), mode: 'batafsil' } } })); });
const openSheet = async (page: P, re: RegExp) => {
  const idx = await page.evaluate(s => [...document.querySelectorAll('[data-sheet]')].findIndex(e => new RegExp(s).test(e.textContent ?? '')), re.source);
  expect(idx).toBeGreaterThanOrEqual(0); await page.locator('[data-sheet]').nth(idx).click();
};
const house = (page: P) => page.evaluate(() => {   // uchastka oʻrtasida 60 × 48 m, 9 qavat, 1-qavat noturar (smeta_narx bilan bir xil)
  const ed = (window as any).__mr, r0 = ed.store.doc.site.rings[0] as [number, number][], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
  const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  ed.run(() => ed.store.dispatch({ type: 'addBuilding', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }));
});
const numOf = (s: string) => parseFloat(s.replace(/\s/g, '').replace(',', '.'));

test('smeta varagʻi: albomda bor, sonlar «Narx» boʻlimi bilan bir xil, quruvchi narxi varaqqa oʻtadi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#costRes')).toBeVisible();
  const panelMid = numOf(await page.locator('#costMid b').innerText());
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Yiriklashtirilgan smeta/);
  const view = page.locator('#gxView svg');
  for (const id of ['Smeta_korsatkichlar', 'Smeta_jadvali', 'Xarajat_tuzilmasi', 'Smeta_izohlar']) await expect(view.locator(`#${id}`)).toBeAttached({ timeout: 20000 });
  await expect(page.locator('#shMode [data-mode=smeta]')).toHaveAttribute('aria-pressed', 'true');
  // jami (oʻrtacha) — paneldagi bilan bir xil son
  const big = await view.locator('#Smeta_jami text').nth(1).textContent();
  expect(big).toContain('mlrd soʻm'); expect(numOf(big!)).toBeCloseTo(panelMid, 2);
  // 11.12 (albom 9-A): varaqda holat belgisi («toʻliq emas») yoʻq — uy-joy sinfi va sotuv narxi
  await expect(view.locator('#Smeta_holat')).toContainText('Uy-joy sinfi'); await expect(view.locator('#Smeta_holat')).not.toContainText('toʻliq emas');
  await expect(view.locator('[data-cost-row="line:bino_monolit"]')).toContainText('8 000 000–9 200 000');
  await expect(view.locator('[data-cost-row="total:total"]')).toBeAttached();
  await expect(page.locator('#gxView #Smeta_izohlar')).toContainText('Hisob uchun boshlangʻich maʼlumotlar'); await expect(page.locator('#gxView')).not.toContainText('M — manbali narx');
  if (process.env.GX_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.GX_SHOTS}/varaq_smeta.png` }); }
});

test('smeta varagʻi: hajm yoʻq — «Smeta» rejimi yoʻq va varaq qoʻshilmaydi; inglizcha — tarjima bilan', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160);
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await expect(page.locator('#shMode [data-mode=smeta]')).toHaveCount(0);
  expect(await page.evaluate(() => [...document.querySelectorAll('[data-sheet]')].some(e => /Yiriklashtirilgan smeta/.test(e.textContent ?? '')))).toBe(false);
  await page.keyboard.press('Escape');
  await house(page); await pickLang(page, 'en');
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Concept cost estimate/);
  await expect(page.locator('#gxView svg #Smeta_jadvali')).toContainText('Unit price, UZS');
  await expect(page.locator('#gxView svg #Xarajat_tuzilmasi')).toContainText('Cost structure');
});

test('smeta Chizmadonda (diagramma + jadval) va Excel faylida («Smeta» varagʻi, soʻm va $)', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=eksport]');
  const [xl] = await Promise.all([page.waitForEvent('download'), page.click('#exXlsx')]);
  const { unzipSync, strFromU8 } = await import('fflate');
  const z = unzipSync(new Uint8Array(await (await import('node:fs/promises')).readFile((await xl.path())!)));
  expect(strFromU8(z['xl/workbook.xml'])).toContain('name="Smeta"');
  const sh = strFromU8(z['xl/worksheets/sheet2.xml']);
  for (const t of ['Birlik narxi, soʻm', 'Summa, $', 'Jami', 'Manbali narxlar ulushi', 'Dollar kursi, soʻm']) expect(sh).toContain(t);
  // Chizmadon «Loyihadan»: chizmadon_royxat.spec.ts bilan bir xil loyiha (generator binolari).
  // 04.12 NUQSON (main da ham): bitta 60 × 48 m, 9 qavatli, 1-qavati noturar bino bilan «Albomni tuzish» sahifani qotiradi — sinov jurnalida.
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.click('#chOpen'); await page.click('#chStGo');
  const list = page.locator('#chMats'); await expect(list).toBeVisible();
  await expect(list.locator('[data-mat="p:chart:smeta"]')).toHaveCount(1);
  await expect(list.locator('[data-mat="p:smeta"]')).toHaveCount(1);
});

test('uy-joy sinfi: «Narx» boʻlimida tanlanadi, bino narxi va varaq shu sinfga oʻtadi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#costRes')).toBeVisible();
  await expect(page.locator('#costCls [data-cls=komfort]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#costClsNote')).toContainText('12,0–13,2');
  const m0 = numOf(await page.locator('#costMid b').innerText());
  await page.click('#costCls [data-cls=premium]');
  await expect(page.locator('#costCls [data-cls=premium]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#costClsNote')).toContainText('sinf nisbati');
  expect(numOf(await page.locator('#costMid b').innerText())).toBeGreaterThan(m0);
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.cls)).toBe('premium');
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Yiriklashtirilgan smeta/);
  const view = page.locator('#gxView svg');
  await expect(view.locator('[data-cost-row="line:bino_monolit"]')).toContainText('12 800 000–20 200 000', { timeout: 20000 });
  await expect(view.locator('#Smeta_izohlar')).toContainText('Premium');
  await page.keyboard.press('Escape');
  await page.click('[data-step=iqtisod]'); await page.click('#costCls [data-cls=komfort]');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.cls)).toBeUndefined();
});

test('4a: yumshoq xarajat foizlari — kompaniya sozlamasi sifatida saqlanadi va boshqa loyihada qoʻllanadi', async ({ page }) => {
  test.setTimeout(120_000);
  const start = async () => { await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
    await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page); await page.click('[data-step=iqtisod]'); await expect(page.locator('#costRes')).toBeVisible(); };
  await start();
  await page.locator('#costPctBox summary').click();   // 10.12: narx kitobidan faqat ustamalar qoldi
  // 06.12 (B1): sukutda namuna foiz (P) — maydonda 4, yonida «namuna» belgisi; kompaniya kiritsa belgi ketadi
  await expect(page.locator('#costPct-boshqaruv')).toHaveValue('4'); await expect(page.locator('[data-sample=boshqaruv]')).toBeVisible();
  await expect(page.locator('#costCoSave')).toBeDisabled();
  await page.fill('#costPct-boshqaruv', '3'); await page.locator('#costPct-boshqaruv').dispatchEvent('change');
  await page.fill('#costPct-loyiha', '4.5'); await page.locator('#costPct-loyiha').dispatchEvent('change');
  await expect(page.locator('[data-sample=boshqaruv]')).toHaveCount(0);
  await page.click('#costCoSave');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('archemistry.costCompanyPct') ?? '{}'))).toEqual({ boshqaruv: { pct: 3 }, loyiha: { pct: 4.5 } });
  await start();
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.pct)).toBeUndefined();   // oʻzi qoʻllanmaydi
  await page.click('#costCoApply');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.pct)).toEqual({ boshqaruv: { pct: 3 }, loyiha: { pct: 4.5 } });
});

test('4b: tushum va foyda — panel, yer toʻlovi qatlami, «Moliyaviy natija» varagʻi va Excel «Moliya»', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#feasRes')).toBeVisible();
  // 08.12 (B3): Toshkent shahrida yer toʻlovi sukutda — auksionlar oʻrtachasi (P), foyda yerdan keyin ham koʻrinadi
  await expect(page.locator('#feasF0 b')).toContainText('soʻm'); await expect(page.locator('#feasF')).toBeVisible();
  await page.locator('#feasIn summary').click();
  await expect(page.locator('#feasLandSrc')).toContainText('Toshkent auksionlari'); await expect(page.locator('#feasLandSrc')).toContainText('P');
  expect(await page.getAttribute('#feas-land', 'placeholder')).not.toBe('—');
  await page.fill('#feas-land', '5000000000'); await page.locator('#feas-land').dispatchEvent('change');
  await expect(page.locator('#feasF')).toBeVisible(); await expect(page.locator('#feasLandSrc')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.feas)).toEqual({ land: 5e9 });
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Moliyaviy natija/);
  const view = page.locator('#gxView svg');
  for (const id of ['Moliya_korsatkichlar', 'Moliya_sharshara', 'Moliya_jadvali', 'Moliya_izohlar']) await expect(view.locator(`#${id}`)).toBeAttached({ timeout: 20000 });
  await expect(view.locator('[data-fall=land]')).toBeAttached();
  await expect(page.locator('#shMode [data-mode=moliya]')).toHaveAttribute('aria-pressed', 'true');
  if (process.env.GX_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.GX_SHOTS}/varaq_moliya.png` }); }
  await page.keyboard.press('Escape');
  await page.click('[data-step=eksport]');
  const [xl] = await Promise.all([page.waitForEvent('download'), page.click('#exXlsx')]);
  const { unzipSync, strFromU8 } = await import('fflate');
  const z = unzipSync(new Uint8Array(await (await import('node:fs/promises')).readFile((await xl.path())!)));
  expect(strFromU8(z['xl/workbook.xml'])).toContain('name="Moliya"');
});

test('4c: yillik pul oqimi — eskrou mablagʻ ehtiyojini oshiradi; varaqda oqim diagrammasi', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#flowRes')).toBeVisible();
  const peak = async () => numOf((await page.locator('#flowPeak b').innerText()).split('·')[0]);
  const p0 = await peak();
  await page.locator('#flowIn summary').click();
  await page.locator('#flowEscrow').click();
  await expect.poll(peak).toBeGreaterThan(p0);
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.feas?.flow)).toEqual({ escrow: true });
  await expect(page.locator('#flowInt b')).toHaveText('qarz ulushi 0');
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Moliyaviy natija/);
  const view = page.locator('#gxView svg');
  for (const id of ['Moliya_oqim', 'Moliya_ehtiyoj', 'Moliya_qoplash']) await expect(view.locator(`#${id}`)).toBeAttached({ timeout: 20000 });
  await expect(view.locator('[data-flow="1"]')).toBeAttached();
  if (process.env.GX_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.GX_SHOTS}/varaq_oqim.png` }); }
});

test('4d: sezgirlik — panelda chegaralar, «Sezgirlik tahlili» varagʻi (tornado va jadval)', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#sensRes')).toBeVisible();
  // 08.12 (B3): kichik uy katta uchastkada — sukut yer toʻlovi bilan zarar; chegaralarni koʻrish uchun yer bor (0)
  await page.locator('#feasIn summary').click(); await page.fill('#feas-land', '0'); await page.locator('#feas-land').dispatchEvent('change');
  await expect(page.locator('#sens-price')).toBeVisible(); await expect(page.locator('#sensPB b')).toContainText('%');
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Sezgirlik tahlili/);
  const view = page.locator('#gxView svg');
  for (const id of ['Sezgir_sarlavha', 'Sezgir_tornado', 'Sezgir_jadval', 'Sezgir_chegara']) await expect(view.locator(`#${id}`)).toBeAttached({ timeout: 20000 });
  await expect(view.locator('[data-cell="0:0"]')).toBeAttached();
  await expect(page.locator('#shMode [data-mode=sezgirlik]')).toHaveAttribute('aria-pressed', 'true');
});

test('SWOT: panelda kvadrantlar, band yashiriladi va qoʻshiladi, «SWOT tahlili» varagʻi', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#swotRes')).toBeVisible();
  await page.locator('#swotList summary').click();
  await page.fill('#swotAdd-O', 'Metro liniyasi 2028'); await page.press('#swotAdd-O', 'Enter');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.swot?.add)).toEqual([{ q: 'O', t: 'Metro liniyasi 2028' }]);
  const first = page.locator('#swotList [data-q=W] [data-off]').first(), k = await first.getAttribute('data-off');
  await first.click();
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.swot?.off)).toEqual([k]);
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /SWOT tahlili/);
  const view = page.locator('#gxView svg');
  for (const id of ['Swot_sarlavha', 'Swot_S', 'Swot_W', 'Swot_O', 'Swot_T']) await expect(view.locator(`#${id}`)).toBeAttached({ timeout: 20000 });
  await expect(view.locator('#Swot_O')).toContainText('Metro liniyasi 2028');
  await expect(view.locator(`[data-swot="${k}"]`)).toHaveCount(0);
});

test('B2 (06.12): turargoh sotilish ulushi — sukutda 50 % (namuna), oʻz ulushi tushumni oʻzgartiradi, 0 — turargoh tushumga kirmaydi', async ({ page }) => {
  test.setTimeout(150_000);
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 220, 160);
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.evaluate(() => { const m = (window as any).__mr; Object.assign(m.gen, { parking: 'yer_osti' }); m.renderPanel(); });
  await page.click('#genGo');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.garages.length)).toBeGreaterThan(0);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#feasRes')).toBeVisible();
  await page.locator('#feasIn summary').click();
  await expect(page.locator('#feas-parkSold')).toHaveAttribute('placeholder', /^50 /); await expect(page.locator('#feas-parkSold')).toHaveValue('');
  const t50 = numOf(await page.locator('#feasT b').innerText());
  await page.fill('#feas-parkSold', '100'); await page.locator('#feas-parkSold').dispatchEvent('change');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.feas)).toEqual({ parkSold: 100 });
  const t100 = numOf(await page.locator('#feasT b').innerText());
  await page.fill('#feas-parkSold', '0'); await page.locator('#feas-parkSold').dispatchEvent('change');
  const t0 = numOf(await page.locator('#feasT b').innerText());
  expect(t100).toBeGreaterThan(t50); expect(t50).toBeGreaterThan(t0);
  expect(Math.abs((t100 - t0) - 2 * (t50 - t0))).toBeLessThan(Math.max(2.5, (t100 - t0) * 0.1));   // yarmi ≈ (hammasi − hech biri) ÷ 2 (panel yaxlitlashi bilan)
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Sezgirlik/);
  await expect(page.locator('#gxView svg [data-sens=park]')).toBeAttached({ timeout: 20000 });
});

test('B5 (06.12): sotuv narxi tuman boʻyicha — Yangihayot 11,0–13,2 mln (M), maʼlumot yoʻq hudud — «narx topilmadi»', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  const setD = (d: string) => page.evaluate(v => { const ed = (window as any).__mr; ed.run(() => ed.store.dispatch({ type: 'setSettings', patch: { district: v } })); }, d);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#feasRes')).toBeVisible();
  await page.locator('#feasIn summary').click();
  await expect(page.locator('#feasSalePlace')).toContainText('Toshkent shahri');
  await expect(page.locator('#feasComPlace')).toContainText('Toshkent shahri');   // 07.12: tijorat narxi qatori — komfort × 0,97 (P)
  await expect(page.locator('#feasComPlace')).toContainText('P');
  await setD('1726292');
  await expect(page.locator('#feasSalePlace')).toContainText('Yangihayot'); await expect(page.locator('#feasSalePlace')).toContainText('11');
  // 07.12 (S4): tijorat narxi — tumanning noturar oʻrtachasi (Ommaviy baholash markazi, 01.07.2026): Yangihayot 9,8–11,8 mln (M) — tushumda
  expect(await page.evaluate(() => (window as any).__mr.feasIn()?.rev?.find((r: any) => r.k === 'com'))).toMatchObject({ t: 'M', p: { lo: 9_800_000, hi: 11_760_000 } });
  await expect(page.locator('#feasComPlace')).toContainText('Yangihayot'); await expect(page.locator('#feasComPlace')).toContainText('9,8'); await expect(page.locator('#feasComPlace')).toContainText('M');
  expect(await page.getAttribute('#feas-saleCom', 'placeholder')).not.toBe('narx yoʻq');
  await setD('1703');
  await expect(page.locator('#feasSalePlace')).toContainText('topilmadi'); await expect(page.locator('#feasFlag')).toContainText('toʻliq emas');
  await expect(page.locator('#feasComPlace')).toContainText('tijorat narxi topilmadi');
  expect(await page.evaluate(() => (window as any).__mr.feasIn()?.rev?.find((r: any) => r.k === 'com')?.sum ?? null)).toBeNull();
});

test('B8 (06.12): «Ishonch» qatori — panelda chip (sukut «oʻrta»), yer kiritilsa band oʻzgaradi; Moliya varagʻida yoʻq (11.12, albom 9-A), yer toʻlovi — boshlangʻich maʼlumotlarda', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#feasRes')).toBeVisible();
  const chip = page.locator('#feasTrust');
  await expect(chip).toHaveAttribute('data-level', 'oʻrta'); await expect(chip).toHaveAttribute('title', /○ Yer toʻlovi — namuna: Toshkent auksionlari/);   // 08.12 (B3)
  await page.locator('#feasIn summary').click();
  await page.fill('#feas-land', '5000000000'); await page.locator('#feas-land').dispatchEvent('change');
  await expect(chip).toHaveAttribute('title', /✓ Yer toʻlovi kiritilgan/);
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Moliyaviy natija/);
  await expect(page.locator('#gxView svg #Moliya_izohlar')).toContainText('Yer toʻlovi', { timeout: 20000 });
  await expect(page.locator('#gxView svg #Moliya_ishonch')).toHaveCount(0);
});

test('S9 (07.12): ekonomika sozlamalari sahifa qayta yuklanganda saqlanadi (sinf, yer toʻlovi, turargoh ulushi)', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.evaluate(() => { const ed = (window as any).__mr; ed.run(() => ed.store.dispatch({ type: 'setSettings', patch: { cost: { cls: 'biznes', feas: { land: 5e9, parkSold: 30, flow: { phases: 2 } } } } })); });
  await page.waitForTimeout(1500);   // IndexedDB ga yozilishi
  const url = page.url(); await page.reload(); await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.buildings?.length);
  expect(page.url()).toBe(url);
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost)).toEqual({ cls: 'biznes', feas: { land: 5e9, parkSold: 30, flow: { phases: 2 } } });
});

test('07.12: sotuv narxi joyi — «Yangi Toshkent» tanlanadi, narx 10,9–13,9 mln (P), saqlanadi', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#feasRes')).toBeVisible();
  await page.locator('#feasIn summary').click();
  await page.selectOption('#feasPlace', 'yangi-toshkent');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.place)).toBe('yangi-toshkent');
  await expect(page.locator('#feasSalePlace')).toContainText('Yangi Toshkent'); await expect(page.locator('#feasSalePlace')).toContainText('10,9');
});
