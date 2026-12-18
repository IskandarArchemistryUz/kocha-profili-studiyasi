import { test, expect, type Page } from './fx';

/** 16.12 Chizmadon sodda koʻrinishi (A varianti): chapda faqat sahifalar, «Albom tarkibi» oynasi, oʻngda Albom/Element, tanlov paneli */
const shots = process.env.GX_SHOTS;
async function project(page: Page, sodda = true): Promise<void> {
  await page.addInitScript(v => { sessionStorage.setItem('chz-sodda-test', '1'); localStorage.setItem('chz-ui', v); }, sodda ? 'sodda' : 'eski');
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '300'); await page.fill('#rh', '200'); await page.click('#rectSite');
  await page.click('[data-step=kocha]'); await page.click('[data-gpre=barselona]'); await page.click('#gridApply');
  await page.click('[data-step=hajm]'); await page.click('#genAll');
  await page.click('#chOpen');
  await expect(page.locator('.ch-start .ch-stbox')).toBeVisible();
  await expect(page.locator('#chStMats [data-vis="loc1"]')).toBeAttached();   // 17.12: mavzu guruhlari sukut boʻyicha yigʻiq
}
/** Albomni tuzish → birinchi varaq chizilguncha vaqt (ms) va 50 ms dan uzun uzilishlar */
async function go(page: Page): Promise<{ ms: number; long: number }> {
  await page.evaluate(() => { (window as unknown as { __lt: number[] }).__lt = []; new PerformanceObserver(l => { for (const e of l.getEntries()) (window as unknown as { __lt: number[] }).__lt.push(e.duration); }).observe({ type: 'longtask', buffered: false }); });
  const t0 = Date.now();
  await page.click('#chStGo');
  await expect(page.locator('.ch-page svg').first()).toBeVisible();
  const ms = Date.now() - t0;
  await page.waitForTimeout(1500);
  const long = await page.evaluate(() => (window as unknown as { __lt: number[] }).__lt.filter(x => x > 50).length);
  return { ms, long };
}
const visibleControls = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.gx.ch button, .gx.ch input, .gx.ch select, .gx.ch textarea')].filter(e => { const r = (e as HTMLElement).getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }).length);
const leftScroll = (page: Page) => page.evaluate(() => { const el = document.querySelector('#chLeft') as HTMLElement; return [el.scrollHeight, el.clientHeight]; });

test('Chizmadon sodda: sahifalar roʻyxati, olib tashlash va qaytarish, albom tarkibi, Albom paneli', async ({ page }) => {
  test.setTimeout(180_000);
  await project(page);
  const g = await go(page);
  await expect(page.locator('#chSPages .ch-srow').first()).toBeVisible();
  await expect(page.locator('[data-sec]')).toHaveCount(0);        // eski akkordeon yoʻq
  await expect(page.locator('#chRTabs')).toHaveCount(0);
  await expect(page.locator('.ch-tools [data-tool]')).toHaveCount(5);
  const n0 = await page.locator('#chSPages .ch-srow').count();
  expect(n0).toBeGreaterThan(3);
  const vis = await visibleControls(page), [sh, ch] = await leftScroll(page);
  console.log('SODDA', JSON.stringify({ ...g, vis, leftScroll: sh, leftClient: ch, pages: n0 }));
  if (shots) await page.screenshot({ path: `${shots}/s1-oyna.png` });

  // sahifani olib tashlash → «Qaytarish»
  const row = page.locator('#chSPages .ch-srow').nth(3), name = (await row.locator('.nm').textContent())!;
  await row.hover(); if (shots) await page.screenshot({ path: `${shots}/s2-sahifa-x.png` });
  await row.locator('.ch-sdel').click();
  await expect(page.locator('#chUndoToast')).toContainText(name);
  if (shots) await page.screenshot({ path: `${shots}/s3-qaytarish.png` });
  await expect(page.locator('#chSPages .nm', { hasText: name })).toHaveCount(0);
  await page.click('#chUndoBtn');
  await expect(page.locator('#chSPages .nm', { hasText: name }).first()).toBeVisible();

  // Albom tarkibi oynasi
  await page.click('#chTarkib');
  await expect(page.locator('#chTarkibDlg')).toBeVisible();
  await expect(page.locator('#chTarkibDlg #chMats .ch-mat').first()).toBeVisible();
  await page.waitForTimeout(400); if (shots) await page.screenshot({ path: `${shots}/s4-tarkib.png` });
  await page.click('[data-tkf=off]');
  await page.fill('#chTkQ', 'zzzz'); await expect(page.locator('#chTarkibDlg .ch-mat:visible')).toHaveCount(0);
  await page.fill('#chTkQ', '');
  await page.keyboard.press('Escape'); await expect(page.locator('#chTarkibDlg')).toHaveCount(0);

  // Albom paneli: boʻlimlar yopiq, ochilganda mazmun chiziladi
  await expect(page.locator('#chRight [data-det]')).not.toHaveCount(0);
  await page.click('[data-det=uslub] summary'); await expect(page.locator('#chSheetPal')).toBeVisible();
  await page.click('[data-det=hudud] summary'); await expect(page.locator('#chWhere')).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/s5-albom-panel.png` });

  // tanlangan elementni joyida olib tashlash
  const v = (await page.locator('.ch-stage').boundingBox())!;
  await page.click('[data-tool=rect]'); await page.mouse.move(v.x + v.width * .2, v.y + v.height * .6); await page.mouse.down(); await page.mouse.move(v.x + v.width * .3, v.y + v.height * .7, { steps: 3 }); await page.mouse.up();
  await expect(page.locator('#chSelBar')).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/s6-tanlov.png` });
  await page.click('#chSelDel'); await expect(page.locator('.ch-page [data-id]')).toHaveCount(0);
  await page.click('#chUndoBtn'); await expect(page.locator('.ch-page [data-id]')).toHaveCount(1);

  // «Yana» menyusi va tekshiruv
  await page.click('#chMore'); await expect(page.locator('#chMoreMenu [data-tool=poly]')).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/s7-yana.png` });
  await page.click('#chMoreMenu [data-tool=poly]'); await expect(page.locator('.ch-tools [data-tool=poly]')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.click('#chCheck'); await expect(page.locator('#chCheckSum')).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/s8-tekshiruv.png` });
});

test('Chizmadon: eski va sodda koʻrinish — ochilish vaqti va boshqaruvlar soni', async ({ page }) => {
  test.setTimeout(180_000);
  await project(page, false);
  const g = await go(page);
  const vis = await visibleControls(page), [sh, ch] = await leftScroll(page);
  console.log('ESKI', JSON.stringify({ ...g, vis, leftScroll: sh, leftClient: ch }));
});

/** sodda koʻrinishning yangi satrlari — inglizcha va ruschada tarjimasiz qolmasin */
const SODDA_KEYS = ['Sahifalar', 'Sahifani olib tashlash', 'Albom tarkibi', 'Albom sozlamalari', 'Albom maketi', 'Hech narsa tanlanmagan — butun albom sozlamalari. Varaqdagi elementni bosing, bu yerda uning sozlamalari chiqadi.',
  'Matnlar va shtamp', 'Bu sahifa joylashuvi', 'Belgilar va kutubxona', 'Material qidirish', 'Material nomi…', 'Albomda', 'Albomda yoʻq', '${a} / ${b} material albomda',
  'Loyihadan qaysi materiallar albomga kirsin. Belgilanganlari sahifalarga oʻzi joylanadi; katakka sudrab ham qoʻyish mumkin.', '«${n}» sahifasi olib tashlandi', 'Tanlangan element', '${n} ta element olib tashlandi',
  'Albom darajasi', 'Yengil (albom darajasi)', 'TIA (albom darajasi)', 'Batafsil (albom darajasi)', 'birinchi uchrashuv', 'investor va bank', 'rasmiy topshirish', '«${n}» darajasi: ${b} sahifa',
  'Texnik-iqtisodiy asoslash (feasibility study): investor va bank uchun, har qaror raqam bilan asoslanadi.', 'Tarkibni oʻzingiz tanlagansiz. Darajani bossangiz, roʻyxat shu daraja boʻyicha qayta tuziladi.'];
test('Chizmadon sodda: inglizcha va ruscha — yangi satrlar tarjima qilingan', async ({ page }) => {
  test.setTimeout(240_000);
  for (const lang of ['en', 'ru']) {
    await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); localStorage.setItem('i18n-miss', '1'); }, lang);
    await project(page);
    await go(page);
    const row = page.locator('#chSPages .ch-srow').nth(3);
    await row.hover(); await row.locator('.ch-sdel').click(); await expect(page.locator('#chUndoToast')).toBeVisible();
    await page.click('#chTarkib'); await expect(page.locator('#chTarkibDlg #chMats .ch-mat').first()).toBeVisible();
    await page.click('#chTkLvl [data-lvl=tia]'); await expect(page.locator('#chTkLvl [data-lvl=tia]')).toHaveAttribute('aria-checked', 'true');
    await page.waitForTimeout(400); if (shots) await page.screenshot({ path: `${shots}/s-tarkib-${lang}.png` });
    await page.click('#chMats [data-vis="sun"]'); await expect(page.locator('#chTkLvl [aria-checked=true]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    for (const d of ['matn', 'joy', 'uslub', 'qatlam', 'kutubxona', 'hudud']) await page.click(`[data-det=${d}] summary`);
    await page.waitForTimeout(300); if (shots) await page.screenshot({ path: `${shots}/s-oyna-${lang}.png` });
    const v = (await page.locator('.ch-stage').boundingBox())!;
    await page.click('[data-tool=rect]'); await page.mouse.move(v.x + v.width * .2, v.y + v.height * .6); await page.mouse.down(); await page.mouse.move(v.x + v.width * .3, v.y + v.height * .7, { steps: 3 }); await page.mouse.up();
    await page.click('#chSelDel'); await expect(page.locator('#chUndoToast')).toBeVisible();
    await page.click('#chMore'); await expect(page.locator('#chMoreMenu')).toBeVisible(); await page.keyboard.press('Escape');
    const miss = await page.evaluate(() => [...((window as unknown as { __i18nMiss?: Set<string> }).__i18nMiss ?? [])]);
    console.log(lang, 'SODDA MISS', JSON.stringify(miss.filter(s => /[ʻʼ]|\b(va|bilan|uchun|varaq|katak|sahifa|albom)\b/i.test(s)).slice(0, 40)));
    expect(miss.filter(s => SODDA_KEYS.includes(s))).toEqual([]);
  }
});

test('Chizmadon sodda: albom darajasi — Yengil, TIA, Batafsil; qaytarish va oʻzi tanlagan tarkib', async ({ page }) => {
  test.setTimeout(180_000);
  await project(page);
  await expect(page.locator('#chStLvl [data-lvl]')).toHaveCount(3);
  await page.click('#chStLvl [data-lvl=yengil]');
  await expect(page.locator('#chStLvl [data-lvl=yengil]')).toHaveAttribute('aria-checked', 'true');
  if (shots) await page.screenshot({ path: `${shots}/d1-kirish.png` });
  await go(page);
  const rows = page.locator('#chSPages .ch-srow'), count = () => rows.count();
  const nY = await count();
  await page.click('#chTarkib'); await expect(page.locator('#chTkLvl [data-lvl=yengil]')).toHaveAttribute('aria-checked', 'true');
  const t0 = Date.now();
  await page.click('#chTkLvl [data-lvl=tia]'); await expect(page.locator('#chTkLvl [data-lvl=tia]')).toHaveAttribute('aria-checked', 'true');
  const msT = Date.now() - t0, nT = await count();
  if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/d2-tarkib-tia.png` }); }
  const t1 = Date.now();
  await page.click('#chTkLvl [data-lvl=batafsil]'); await expect(page.locator('#chTkLvl [data-lvl=batafsil]')).toHaveAttribute('aria-checked', 'true');
  const msB = Date.now() - t1, nB = await count();
  console.log('DARAJA', JSON.stringify({ yengil: nY, tia: nT, batafsil: nB, msT, msB }));
  expect(nY).toBeGreaterThan(3); expect(nT).toBeGreaterThan(nY); expect(nB).toBeGreaterThan(nT);
  // maʼlumotsiz reja (relyef yuklanmagan) darajaga qaramay yoqilmaydi
  await expect(page.locator('#chMats [data-vis="p:plan:relyef"]')).not.toBeChecked();
  // Qaytarish — avvalgi daraja
  await page.click('#chUndoBtn'); await expect(page.locator('#chTkLvl [data-lvl=tia]')).toHaveAttribute('aria-checked', 'true');
  expect(await count()).toBe(nT);
  // qoʻlda oʻzgartirilsa — hech bir daraja tanlanmagan
  await page.click('#chMats [data-vis="p:plan:bosh"]');
  await expect(page.locator('#chTkLvl [aria-checked=true]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  if (shots) { await page.click('#chTarkib'); await page.click('#chTkLvl [data-lvl=yengil]'); await expect(page.locator('#chTkLvl [data-lvl=yengil]')).toHaveAttribute('aria-checked', 'true'); await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/d3-yengil.png` }); }
});
