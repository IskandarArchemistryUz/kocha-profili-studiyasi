import { test, expect } from './fx';

test('uslublar, portlatilgan qatlamlar, kamera: obyektiv, koʻz sathi, 2 nuqta, kadr, saqlangan koʻrinish', async ({ page }) => {
  test.setTimeout(120_000);
  const shots = process.env.GX_SHOTS;
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('#stylePop');
  // 07.12 (R1): uslublar (09.12: +Oq maket, 22.12: +Nozik) bitta guruhda (styles2.ts)
  await expect(page.locator('#styleSw [data-style]')).toHaveCount(11);
  for (const st of ['zona', 'funksiya', 'aksent', 'fasad', 'maket', 'karton', 'shtrix', 'studiya', 'yengil', 'oqmaket', 'nozik']) {
    await page.click(`[data-style=${st}]`);
    await expect(page.locator(`[data-style=${st}]`)).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => (window as any).__mr.scene.lookId)).toBe(st);
    if (shots) await page.screenshot({ path: `${shots}/st_${st}.png` });
  }
  await page.click('[data-style=maket]');
  await page.click('#presPop');   // 08.12: portlatilgan qatlamlar — «Taqdimot» menyusida
  await page.check('#exOn');
  // 17-band: har qatlam (koʻchalar, kvartallar, binolar) tagida yer plitasi
  const plates = () => page.evaluate(() => (window as any).__mr.scene.explodeLabels.filter((o: any) => o.userData.explodePlate).length);
  expect(await plates()).toBe(3);
  if (shots) await page.screenshot({ path: `${shots}/st_exploded.png` });
  await page.uncheck('#exOn');
  expect(await plates()).toBe(0);
  await page.click('#presPop');
  // kamera
  await page.click('#camPop');
  await page.click('[data-lens="24"]');
  await expect(page.locator('[data-lens="24"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#eyeLvl');
  await expect(page.locator('[data-view=persp]')).toHaveAttribute('aria-pressed', 'true');
  await page.check('#twoPt');
  await page.click('[data-frame="16:9"]');
  await expect(page.locator('#scene .frame')).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/cam_eye.png` });
  await page.fill('#vName', 'Koʻcha koʻzi'); await page.click('#vSave');
  await expect(page.locator('.views')).toContainText('Koʻcha koʻzi');
  await expect(page.locator('.views')).toContainText('24 mm · 2 nuqta · 16:9');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#shotFrame')]);
  expect(dl.suggestedFilename()).toMatch(/_kadr\.png$/);
  await page.click('[data-frame=erkin]');
  await expect(page.locator('#scene .frame')).toHaveCount(0);
  // boshqa koʻrinishga oʻtib, saqlanganiga qaytish
  await page.click('#camPop');
  await page.click('[data-view=axo]');
  await page.click('#camPop');
  await page.click('[data-view-id]');
  await expect(page.locator('[data-view=persp]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#scene .frame')).toBeVisible();
  // undo — koʻrinish oʻchadi
  await page.click('#camPop');
  await page.keyboard.press('Control+z');
  await page.click('#camPop');
  await expect(page.locator('.pop')).toContainText('Hali yoʻq');
});

/** 07.12 (R1, topshiriq claude/topshiriq-renderer-uslublar-07-12.md, 7-bo‘lim): eski tanlov ko‘chadi; tungi mavzu — Studiya; loyiha ham uslub rangida */
test('sahna uslublari: eski tanlov ko‘chadi, tunda Studiya, loyiha binolari uslub rangida', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('r1')) { localStorage.setItem('mr-style', 'arctic'); sessionStorage.setItem('r1', '1'); } } catch { /* */ } });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  const st = () => page.evaluate(() => { const sc = (window as any).__mr.scene; return { look: sc.lookId, base: sc.style, bg: '#' + sc.scene.background.getHexString(), ls: localStorage.getItem('mr-style') }; });
  // Gips maket → Maket; tanlov yangi nom bilan saqlanadi
  expect(await st()).toEqual({ look: 'maket', base: 'arctic', bg: '#f3f1ec', ls: 'maket' });
  await page.click('#stylePop');
  await expect(page.locator('[data-style=maket]')).toHaveAttribute('aria-pressed', 'true');
  // loyiha binosi tomi — uslub toni (Karton: 08.12 dan oq karton, atrof kraft)
  const roof = () => page.evaluate(() => { const sc = (window as any).__mr.scene; const m = sc.world.children.find((o: any) => o.userData.bOwner && Array.isArray(o.material)); return m ? '#' + m.material[0].color.getHexString() : null; });
  await page.click('[data-style=karton]');
  expect(await roof()).toBe('#fffcf5');
  expect((await st()).bg).toBe('#e8dcc4');
  await page.click('[data-style=yengil]');
  expect(await roof()).toBe('#ffffff');
  // tungi mavzu — avtomatik Studiya (saqlangan tanlov o‘zgarmaydi), kunduzga qaytsa — oldingi uslub
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await expect.poll(async () => (await st()).look).toBe('studiya');
  expect(await st()).toMatchObject({ bg: '#15181c', ls: 'yengil' });
  expect(await roof()).toBe('#dedad2');
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  await expect.poll(async () => (await st()).look).toBe('yengil');
  // Studiya kunduzgi mavzuda ham tanlanadi
  if (!(await page.locator('[data-style=studiya]').isVisible())) await page.click('#stylePop');
  await page.click('[data-style=studiya]');
  expect(await st()).toMatchObject({ look: 'studiya', bg: '#15181c', ls: 'studiya' });
  await page.click('[data-style=yengil]');
  // varaq aksonometriyasi — eski uslubda; keyin sahna yangi uslubiga qaytadi
  const back = await page.evaluate(() => { const m = (window as any).__mr, sc = m.scene; m.axoShot('oq', undefined, false, 1.4); return { look: sc.lookId, base: sc.style }; });
  expect(back).toEqual({ look: 'yengil', base: 'arctic' });
});

/** 07.12 (egasi): uslub va grafika shabloni — ikki qatlam: uslub qogʻoz va material, shablon funksiya ranglari; bir-birini bekor qilmaydi */
test('uslub + grafika shabloni: Zona dahalari shablon rangida, fon uslubdan, varaq rasmi — shablonning oʻzi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('#stylePop');
  await page.click('[data-style=zona]');
  await page.click('#presPop'); await page.click('#gsMore summary');   // 08.12: grafika shabloni — «Taqdimot» menyusida
  await expect(page.locator('#gsNote')).toContainText('funksiya ranglari');
  const blk = () => page.evaluate(() => { const sc = (window as any).__mr.scene; const m = sc.world.children.find((o: any) => o.userData.block != null); return { c: '#' + m.material.color.getHexString(), use: m.userData.use, bg: '#' + sc.scene.background.getHexString(), look: sc.lookId }; });
  const z0 = await blk();
  await page.click('#scGStyle [data-gstyle=yorqin]');
  await expect(page.locator('#scGStyle [data-gstyle=yorqin]')).toHaveAttribute('aria-pressed', 'true');
  const z1 = await blk();
  const tpl = await page.evaluate(u => { const g = (window as any).__mr.scene.gsc; return g?.uses?.[u] ?? null; }, z1.use);
  expect(z1).toMatchObject({ look: 'zona', bg: '#fafaf8' });   // uslub qoladi
  if (tpl) expect(z1.c).toBe(tpl.toLowerCase());               // daha — shablon rangida
  expect(z1.c).not.toBe(z0.c);
  // Karton: fon — uslubdan (kraft), shablon tanlangan boʻlsa ham
  await page.click('#presPop');   // «Taqdimot» menyusini yopish
  if (!(await page.locator('[data-style=karton]').isVisible())) await page.click('#stylePop');
  await page.click('[data-style=karton]');
  expect((await blk()).bg).toBe('#e8dcc4');
  // varaq aksonometriyasi — shablonning oʻzi (eski uslub), keyin sahna uslubi qaytadi
  const back = await page.evaluate(() => { const m = (window as any).__mr, sc = m.scene; m.axoShot('oq', undefined, false, 1.4); return { look: sc.lookId, bg: '#' + sc.scene.background.getHexString() }; });
  expect(back).toEqual({ look: 'karton', bg: '#e8dcc4' });
});
