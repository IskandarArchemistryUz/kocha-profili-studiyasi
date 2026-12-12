import { test, expect, rectSite } from './fx';

/** «Narx» boʻlimi — yiriklashtirilgan smeta (02.12.2026): 10-qadam, vertikal rejadan keyin. Hajm loyihadan, narx — narx kitobidan yoki foydalanuvchidan */
type P = import('@playwright/test').Page;
/** 08.12: yangi loyiha sukutda TIA rejimida — bu sinovlar «Batafsil hisob» (narx kitobi, pul oqimi, sezgirlik) ni tekshiradi */
const batafsil = (page: P) => page.evaluate(() => { const ed = (window as any).__mr; ed.run(() => ed.store.dispatch({ type: 'setSettings', patch: { cost: { ...(ed.store.doc.settings.cost ?? {}), mode: 'batafsil' } } })); });
const cost = (page: P) => page.evaluate(() => (window as any).__mr.store.doc.settings.cost);
const first = async (page: P, id: string) => parseFloat((await page.locator(`#${id} b`).innerText()).replace(/\s/g, '').replace(',', '.'));
const house = (page: P) => page.evaluate(() => {   // uchastka oʻrtasida 60 × 48 m, 9 qavat, 1-qavat noturar
  const ed = (window as any).__mr, r0 = ed.store.doc.site.rings[0] as [number, number][], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
  const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  ed.run(() => ed.store.dispatch({ type: 'addBuilding', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }));
});
const type = async (page: P, sel: string, v: string) => { await page.locator(sel).fill(v); await page.locator(sel).press('Tab'); };
/** 10.12 (narx kitobi oʻrniga): band — oʻz boʻlimi (yoki obod guruhi) qatorida; boʻlim va bandni ochib, narx maydonini chiqaradi */
const openItem = async (page: P, k: string) => {
  if (await page.locator(`#costP-${k}`).count()) return;
  const s = page.locator(`[data-ks~="${k}"] > button`).first();
  if ((await s.getAttribute('aria-expanded')) !== 'true') await s.click();
  if (!(await page.locator(`#costP-${k}`).count())) await page.locator(`[data-item="${k}"]`).click();
  await expect(page.locator(`#costP-${k}`)).toBeVisible();
};
const unpriced = (page: P) => page.locator('[data-unks]').evaluateAll(els => els.flatMap(e => (e.getAttribute('data-unks') ?? '').split(' ').filter(Boolean)));
/** 07.12 (S12): CI da (#900, #902) til menyusi baʼzan ochilmay qoladi — tugma bosilgan, `.lm-pop` chiqmaydi va `pickLang`
 *  60 s kutib yiqilardi; mahalliy CPU ×8 sekinlashtirishda ham takrorlanmadi. Sinov maqsadi — smeta panelidagi tarjima, til
 *  menyusining oʻzi emas (u 13 ta boshqa sinovda `pickLang` bilan ishlatiladi, masalan `qobiq.spec.ts`): menyu 5 s ichida chiqmasa — yopib, qayta ochiladi (3 urinish). */
const toLang = async (page: P, l: string) => {
  for (let i = 0; ; i++) {
    const r = page.locator('#langSw').first();
    if (!(await r.isVisible().catch(() => false)) && await page.locator('#prefPop').count()) await page.locator('#prefPop').click();
    await r.locator('.lm-btn, .eko-lb, .kl-btn').first().click();
    try { await page.locator(`[data-lang=${l}]:visible`).first().click({ timeout: 5000 }); return; }
    catch (e) { if (i >= 2) throw e; await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); }
  }
};

test('narx: hajm yoʻq — yoʻriq; bino bilan — oraliq va «toʻliq emas»; svay, quruvchi narxi, ustama, kurs, QQS — saqlanadi', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=iqtisod]');
  await expect(page.locator('#costEmpty')).toBeVisible(); await expect(page.locator('#costRes')).toHaveCount(0);

  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=iqtisod]');
  await expect(page.locator('#costRes')).toBeVisible();
  // manbali narx bilan oraliq; ustamalar foizi topilmagan — «toʻliq emas»
  await expect(page.locator('#costFlag')).toHaveText('toʻliq emas');
  await expect(page.locator('#costTot b')).toContainText('mlrd soʻm'); await expect(page.locator('#costTot b')).toContainText('–');
  await expect(page.locator('#costUsd b')).toContainText('mln $');
  await expect(page.locator('#costRateSrc')).toContainText('02.12.2026');
  const lo = await first(page, 'costTot'), mid = await first(page, 'costMid');
  expect(lo).toBeGreaterThan(50); expect(mid).toBeGreaterThan(lo);
  await expect(page.locator('#costSec-bino')).toBeVisible(); await expect(page.locator('#costSec-tarmoq')).not.toContainText('—');   // 02.12: Lab bazasi

  // 10.12: bandlar boʻlim qatorida (narx kitobi yoʻq): boʻlim → band → manba va oʻz narxi; svay yoqilsa — band paydo boʻladi (Lab bazasi narxi bilan)
  await openItem(page, 'bino_monolit');
  await expect(page.locator('#costDet-bino_monolit')).toContainText('archemistry lab');
  await expect(page.locator('[data-ks~="poydevor_svay"]')).toHaveCount(0);
  await page.locator('#costPiles').click();
  await expect(page.locator('[data-ks~="poydevor_svay"]')).toHaveCount(1);
  expect(await unpriced(page)).not.toContain('poydevor_svay');
  expect(await cost(page)).toMatchObject({ piles: true });

  // quruvchi narxi: narxsiz bandlar toʻldiriladi, ustama foizlari kiritiladi → smeta toʻliq
  for (let i = 0; i < 12; i++) {
    const ks = await unpriced(page); if (!ks.length) break;
    const k = ks[0]; await openItem(page, k);
    await type(page, `#costP-${k}`, k === 'poydevor_svay' ? '1000000' : '200000');
    await expect.poll(() => unpriced(page)).not.toContain(k);
  }
  await openItem(page, 'poydevor_svay'); await type(page, '#costP-poydevor_svay', '1000000');
  await openItem(page, 'tarmoq'); await type(page, '#costP-tarmoq', '200000');
  await page.click('#costPctBox summary');
  for (const k of ['loyiha', 'ekspertiza', 'nazorat', 'boshqaruv', 'kutilmagan']) { await type(page, `#costPct-${k}`, '2'); await expect(page.locator(`#costPct-${k}`)).toHaveValue('2'); }
  await expect(page.locator('#costRes')).toHaveAttribute('data-complete', 'true'); await expect(page.locator('#costFlag')).toHaveText('taxminiy');
  const c1 = await cost(page);
  expect(c1.prices.poydevor_svay.mid).toBe(1_000_000); expect(c1.prices.tarmoq.mid).toBe(200_000); expect(c1.pct.loyiha.pct).toBe(2);
  expect(await first(page, 'costMid')).toBeGreaterThan(mid);

  // QQS: jami 12 % ga oshadi
  const m0 = await first(page, 'costMid'); await page.locator('#costVat').click();
  await expect.poll(async () => (await first(page, 'costMid')) / m0).toBeGreaterThan(1.1);
  expect((await first(page, 'costMid')) / m0).toBeLessThan(1.14);
  // kurs ikki baravar — dollardagi summa ikki baravar kamayadi; manba yozuvi yoʻqoladi
  const u0 = await first(page, 'costUsd'); await type(page, '#costRate', '24043.64');
  await expect(page.locator('#costRateSrc')).toHaveCount(0);
  expect((await first(page, 'costUsd')) / u0).toBeCloseTo(0.5, 1);
  expect((await cost(page)).rate).toBe(24043.64);
  // narx oʻchirilsa — band yana manbaga (yoki «—» ga) qaytadi; boʻlim va band ochiq qoladi
  await openItem(page, 'tarmoq'); await type(page, '#costP-tarmoq', '');
  await expect(page.locator('.obod-it[data-k=tarmoq][data-un=false]')).toBeVisible();
  expect((await cost(page)).prices.tarmoq).toBeUndefined();
});

test('narx: ruscha — atamalar tarjima qilingan, oʻzbekcha qoldiq yoʻq', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await batafsil(page);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await toLang(page, 'ru');
  await page.click('[data-step=iqtisod]'); await page.locator('#costPiles').click();
  await expect(page.locator('[data-ks~="poydevor_svay"]')).toHaveCount(1);
  // 10.12: bandlar boʻlim qatorida — bir vaqtda bitta boʻlim ochiq: bino bandi (toʻliq nomi) va tarmoqlar (narxsiz band) navbat bilan
  await page.click('#costPctBox summary'); await openItem(page, 'bino_monolit');
  let t = await page.locator('.panel.sp').innerText();
  await page.locator('[data-secb=tarmoq]').click(); await expect(page.locator('[data-secb=tarmoq]')).toHaveAttribute('aria-expanded', 'true');
  t += '\n' + await page.locator('.panel.sp').innerText();
  for (const w of ['Стоимость — укрупнённая смета', 'неполная', 'млрд сум', 'В долларах', 'Курс доллара', 'Свайный фундамент', 'Жилой дом — монолитные железобетонные стены', 'нет цены', 'Проектно-изыскательские работы', 'НДС']) expect(t).toContain(w);
  const own = await page.locator('#costRes, #costPctBox').allInnerTexts();
  expect(own.join('\n')).not.toMatch(/ʻ|soʻm|Jami|Narx|band|narx/);
});
