import { test, expect, type Page } from './fx';

/**
 * 17.12 (egasi): Chizmadonga oʻtish ogʻir edi (Chrome «Sahifa javob bermayapti») — akso rasmlari endi navbat bilan;
 * kirish oynasida «Loyihadan tayyor» mavzular boʻyicha yigʻiladi; belgi bosilganda roʻyxat tepaga sakramaydi.
 */
const shots = process.env.GX_SHOTS;
async function project(page: Page): Promise<void> {
  await page.addInitScript(() => { sessionStorage.setItem('chz-sodda-test', '1'); localStorage.setItem('chz-ui', 'sodda'); });
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '300'); await page.fill('#rh', '200'); await page.click('#rectSite');
  await page.click('[data-step=kocha]'); await page.click('[data-gpre=barselona]'); await page.click('#gridApply');
  await page.click('[data-step=hajm]'); await page.click('#genAll');
}

test('Chizmadon ochilishi: akso navbat bilan, mavzu guruhlari, belgilashda aylantirish joyi saqlanadi', async ({ page }) => {
  test.setTimeout(180_000);
  await project(page);
  await page.click('#chOpen');
  await expect(page.locator('.ch-start .ch-stbox')).toBeVisible();
  const top = () => page.evaluate(() => (document.querySelector('.ch-start .ch-stl') as HTMLElement).scrollTop);

  // mavzular: sukut boʻyicha yigʻiq, sarlavhada «yoqilgan/hammasi»
  const grp = page.locator('#chStMats .ch-stg');
  expect(await grp.count()).toBeGreaterThanOrEqual(5);
  await expect(page.locator('#chStMats [data-vis="p:plan:bosh"]')).toBeHidden();
  await expect(page.locator('[data-theme=reja] .ch-stg-t .num')).toHaveText(/^\d+\/\d+$/);
  if (shots) await page.screenshot({ path: `${shots}/o1-yigiq.png` });

  // guruhni ochish → bandlar koʻrinadi; aylantirib, pastdagi bandni belgilash — joy saqlanadi
  for (const t of ['reja', 'tahlil', 'transport', 'hajm']) await page.click(`[data-theme-open=${t}]`);
  await expect(page.locator('#chStMats [data-vis="p:plan:bosh"]')).toBeVisible();
  const last = page.locator('[data-theme=hajm] [data-vis]').last();
  await last.scrollIntoViewIfNeeded();
  const st0 = await top();
  expect(st0).toBeGreaterThan(50);
  const was = await last.getAttribute('aria-pressed');
  await last.click();
  // fondagi yangilanish (akso navbati tugashi, atrof kelishi) ham joyni saqlaydi
  for (let k = 0; k < 3; k++) { await page.evaluate(() => { const m = (window as any).__mr; m.chAxoCb?.([]); m.chCtxCb?.(); }); await page.waitForTimeout(200); }
  await expect(page.locator('[data-theme=hajm] [data-vis]').last()).toHaveAttribute('aria-pressed', was === 'true' ? 'false' : 'true');
  expect(Math.abs((await top()) - st0)).toBeLessThan(4);
  if (shots) await page.screenshot({ path: `${shots}/o2-ochiq.png` });

  // guruh belgisi: hammasini olib tashlash / qaytarish
  const ck = page.locator('[data-theme-ck=transport]');
  // aralash (bir qismi yoqilgan) → hammasi; yana bosilsa → hech biri; yana → hammasi
  await ck.click(); await expect(ck).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-theme=transport] [data-vis][aria-pressed=false]')).toHaveCount(0);
  await ck.click(); await expect(ck).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-theme=transport] [data-vis][aria-pressed=true]')).toHaveCount(0);
  await ck.scrollIntoViewIfNeeded(); const sb = await top();
  await ck.click(); await expect(ck).toHaveAttribute('aria-pressed', 'true');
  expect(Math.abs((await top()) - sb)).toBeLessThan(4);

  // akso rasmlari: avval oʻrinbosar, keyin rasm (navbat tugaydi)
  await page.click('#chStGo');
  await expect(page.locator('.ch-page svg').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.querySelector('.ch-body')?.innerHTML.includes('tayyorlanmoqda') ?? false), { timeout: 60_000 }).toBe(false);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.ch-body image')].some(i => (i.getAttribute('href') ?? '').startsWith('data:image'))), { timeout: 60_000 }).toBe(true);

  // 22.12: orqada boshqa varaqlar uchun surat tayyor boʻlsa, ochiq varaqdagi elementlar almashtirilmaydi — bosilayotgan katak yoʻqolib qolmaydi
  await page.evaluate(() => { (document.querySelector('.ch-page svg') as SVGElement).dataset.belgi = '1'; (window as any).__mr.chAxoCb?.([]); });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (document.querySelector('.ch-page svg') as SVGElement).dataset.belgi)).toBe('1');

  // yozilayotgan maydon ham almashmaydi: matn va kursor joyida qoladi; maydondan chiqilgach panel yangilanadi
  const belgi = () => page.evaluate(() => document.querySelector('#chRight')?.getAttribute('data-belgi') ?? null);
  await page.click('[data-det=hudud] summary'); await page.click('#chLocQL'); await page.keyboard.type('chil');
  await page.evaluate(() => { document.querySelector('#chRight')!.setAttribute('data-belgi', '1'); (window as any).__mr.chAxoCb?.([]); });
  await page.waitForTimeout(600); await page.keyboard.type('on');
  await expect(page.locator('#chLocQL')).toHaveValue('chilon'); expect(await belgi()).toBe('1');
  await page.locator('#chLocQL').blur(); await expect.poll(belgi).toBe(null); await expect(page.locator('#chLocQL')).toHaveValue('chilon');
  // bosib turilgan tugma ham: qoʻyib yuborilganda bosish ishlaydi
  const tug = (await page.locator('#chSPages .ch-sgo').nth(2).boundingBox())!;
  await page.mouse.move(tug.x + tug.width / 2, tug.y + tug.height / 2); await page.mouse.down();
  await page.evaluate(() => (window as any).__mr.chAxoCb?.([])); await page.waitForTimeout(500); await page.mouse.up();
  await expect(page.locator('#chPageNo')).toHaveText(/^3 \//);
  // brauzer qoʻyib yuborilganini aytmasa ham (ochiluvchi roʻyxat, oʻng tugma menyusi) yangilanish toʻxtab qolmaydi: sichqoncha qimirlashi yetarli
  await expect.poll(belgi).toBe(null);
  await page.evaluate(() => { document.querySelector('#chRight')!.setAttribute('data-belgi', '1'); document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, buttons: 1 })); (window as any).__mr.chAxoCb?.([]); });
  await page.waitForTimeout(400); expect(await belgi()).toBe('1');
  await page.mouse.move(tug.x + 4, tug.y + 4); await expect.poll(belgi, { timeout: 4000 }).toBe(null);

  // chap panel (sahifalar): pastdagi sahifani bosish roʻyxatni tepaga qaytarmaydi
  const sl = page.locator('#chLeft');
  await sl.evaluate(e => { e.scrollTop = e.scrollHeight; });
  const s1 = await sl.evaluate(e => e.scrollTop); expect(s1).toBeGreaterThan(0);
  // 22.12: orqada surat tayyor boʻlganda ham roʻyxat joyida qoladi (oldin har safar ochiq varaqqa — bu yerda 3-ga — sakrab ketardi)
  await page.evaluate(() => (window as any).__mr.chAxoCb?.([])); await page.waitForTimeout(500);
  expect(Math.abs((await sl.evaluate(e => e.scrollTop)) - s1)).toBeLessThan(4);
  await page.locator('#chSPages .ch-sgo').last().click(); expect(Math.abs((await sl.evaluate(e => e.scrollTop)) - s1)).toBeLessThan(4);
});

test('eski versiyada saqlangan albom oʻz darajasida ochiladi: begona varaq qoʻshilmaydi, quyosh yoʻli qaytadi, keyingi tanlov saqlanadi', async ({ page }) => {
  test.setTimeout(180_000);
  await project(page);
  await page.click('#chOpen'); await page.click('#chStLvl [data-lvl=yengil]'); await page.click('#chStGo');
  const nomlar = () => page.locator('#chSPages .ch-srow .nm').allTextContents(), oyna = page.locator('.ch-page svg').first();
  const auto = () => page.evaluate(() => (window as any).__mr.store.doc.chizmadon.auto), yop = async () => { await page.click('#chBack'); await expect(page.locator('.gx.ch')).toHaveCount(0); };
  await expect(oyna).toBeVisible(); const n0 = await nomlar(); expect(n0.length).toBeGreaterThan(3); await yop();
  expect((await auto()).tv).toBe(1);
  // eski albom: versiya belgisi yoʻq, yangi sahifa va yirik boʻlakning holati saqlanmagan, quyosh yoʻli daraja bilan «oʻchiq» yozilgan
  await page.evaluate(() => { const { store } = (window as any).__mr, d = JSON.parse(JSON.stringify(store.doc.chizmadon)); delete d.auto.tv; delete d.auto.mats['p:page:a:hud']; delete d.auto.mats['p:axo:yirik']; d.auto.mats.sun.visible = false; store.dispatch({ type: 'setChizmadon', data: d }); });
  await page.click('#chOpen'); await expect(oyna).toBeVisible();
  expect(await nomlar()).toEqual(n0);
  await page.click('#chTarkib'); await expect(page.locator('#chTkLvl [data-lvl=yengil]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#chTarkibDlg [data-vis=sun]')).toHaveAttribute('aria-checked', 'true');
  // endi quyosh yoʻlini foydalanuvchining oʻzi oʻchiradi — qayta ochilganda qaytib yonmaydi
  await page.click('#chTarkibDlg [data-vis=sun]'); await page.keyboard.press('Escape'); await yop();
  await page.click('#chOpen'); await expect(oyna).toBeVisible(); expect((await auto()).mats.sun.visible).toBe(false);
  await page.click('#chTarkib'); await expect(page.locator('#chTarkibDlg [data-vis=sun]')).toHaveAttribute('aria-checked', 'false');
});
