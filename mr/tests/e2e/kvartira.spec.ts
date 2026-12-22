import { test, expect } from './fx';

test('kvartiralar: miks, deraza insolyatsiyasi, fasad belgilari, reyestr', async ({ page }) => {
  const shots = process.env.GX_SHOTS;
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.click('#stylePop');
  await expect(page.locator('[data-style=nozik]')).toHaveAttribute('aria-pressed', 'true');   // 22.12 (egasi): sukut — Nozik (avval Yengil)
  await page.click('[data-style=zona]'); await expect(page.locator('[data-style=nozik]')).toHaveAttribute('aria-pressed', 'false');
  await page.click('[data-style=nozik]'); await page.click('#stylePop');
  await expect(page.locator('.pop')).toHaveCount(0);
  await page.click('[data-step=fasad]');
  await page.click('[data-row=win]'); await page.click('[data-win=klassik]');
  await expect(page.locator('#facCheck')).toContainText('1:');
  await page.click('[data-win=panorama]');
  await expect(page.locator('#facCheck')).toContainText('93-band');   // 0102-25, 93-band: faqat yuqori chegara (1:10 gacha) — panorama 1:2,4 mos
  // 07.12: fasad qatorlari — mos; tom qatorlari (#roofSt) alohida: koʻp qavatli turar joyda panelsiz tom 116-band boʻyicha «mos emas» (H1)
  await expect(page.locator('#facCheck > .li .chip.bad')).toHaveCount(0);
  await expect(page.locator('#pv116 .chip.bad')).toHaveCount(1);
  await page.click('[data-win=klassik]');
  await page.click('[data-step=kvartira]');
  await expect(page.locator('#aptPlan')).toContainText('xonadon');
  const n0 = Number((await page.locator('#aptPlan b').textContent())!.replace(/\D/g, ''));
  expect(n0).toBeGreaterThan(50);
  // faqat 1 xonali → kvartiralar koʻpayadi
  for (const [i, v] of [[1, '100'], [2, '0'], [3, '0'], [4, '0']] as const) { await page.locator(`[data-mix="${i}"]`).fill(v); await page.locator(`[data-mix="${i}"]`).dispatchEvent('change'); }
  const n1 = Number((await page.locator('#aptPlan b').textContent())!.replace(/\D/g, ''));
  expect(n1).toBeGreaterThan(n0);
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  await page.click('#aptGo');
  await expect(page.locator('#aptSt')).toContainText('xonadon mos', { timeout: 90000 });
  await page.click('[data-am=west]');
  await expect(page.locator('#aptSt')).toContainText('gʻarb taqiqi'); await expect(page.locator('#aptSt')).toContainText('janub/sharq talabi');
  // 3D kvartiralar: turi / insolyatsiya; oʻlcham; qavat slideri
  if (shots) await page.screenshot({ path: `${shots}/apt_tur.png` });
  await page.click('[data-a3d=insol]');
  await expect(page.locator('[data-a3d=insol]')).toHaveAttribute('aria-pressed', 'true');
  if (shots) await page.screenshot({ path: `${shots}/apt_insol.png` });
  // har tur kvartiraning oʻrtacha maydoni (#mixRow: «soni · ulushi · ~maydon m²»)
  const areas = () => page.evaluate(() => [...document.querySelectorAll('#mixRow .t-small')].map(e => { const m = (e.textContent ?? '').replace(/\s/g, '').match(/~([\d]+)m/); return m ? +m[1] : 0; }));
  const aM = await areas();   // shu miksda M
  await page.click('[data-size=L]');
  await expect(page.locator('[data-size=L]')).toHaveAttribute('aria-pressed', 'true');
  // L — kattaroq kvartiralar (04.11: miks loyiha boʻyicha maqsadga tuzatiladi — soni emas, har turning maydoni solishtiriladi)
  await expect.poll(async () => { const aL = await areas(); return aL.filter((x, i) => x > 0 && aM[i] > 0 && x > aM[i]).length; }).toBeGreaterThanOrEqual(2);
  await page.click('[data-size=M]');
  // seksiya rejasi: SVG koʻrinadi, yuklab olinadi
  await expect(page.locator('#planBox svg')).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#planSvg')]);
  expect(dl.suggestedFilename()).toMatch(/bino.*\.svg$/);
  if (shots) await dl.saveAs(`${shots}/reja.svg`);
  // qavat stepper: 1-qavat — savdo + yashovchilar xonalari (noturar boʻlsa) yoki kirish qavati
  for (let i = 0; i < 30 && !(await page.locator('#planDown').isDisabled()); i++) await page.click('#planDown');
  await expect(page.locator('#planFloorLbl')).toContainText('1-qavat');
  await expect(page.locator('#planBox svg')).toContainText('1-qavat');
  if (shots) await page.screenshot({ path: `${shots}/apt_q1.png` });
  await page.click('#planUp'); await page.click('#planUp');
  // albom: 3-qavat; kvartirani texnik xonaga aylantirish → kvartiralar soni kamayadi; «Asl reja» → qaytadi
  const nBefore = Number((await page.locator('#aptPlan b').textContent())!.replace(/\D/g, ''));
  await page.click('#planEditBtn');
  await expect(page.locator('#album')).toBeVisible();
  await expect(page.locator('#albStack .alb-floor')).not.toHaveCount(0);
  await page.locator('#albPlan [data-apt="0"]').click();
  await page.click('#albTex');
  await page.click('#albMode-devor');
  const box = await page.locator('#albPlan [data-apt="1"]').boundingBox();
  if (box) await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
  if (shots) await page.screenshot({ path: `${shots}/apt_album.png` });
  await page.click('#albSave');
  await page.click('#albClose');
  await expect(page.locator('#album')).toHaveCount(0);
  const nAfter = Number((await page.locator('#aptPlan b').textContent())!.replace(/\D/g, ''));
  expect(nAfter).toBeLessThan(nBefore);
  await page.click('#planEditClear');
  await expect(page.locator('#aptPlan b')).toHaveText(new RegExp(String(nBefore).replace(/(\d)(?=(\d{3})+$)/g, '$1.?')));
  await page.locator('#planBox').scrollIntoViewIfNeeded();
  await page.click('#aptGo');   // tahrirdan keyin insolyatsiya natijasi eskirgan — qayta hisoblash
  await expect(page.locator('#aptSt')).toContainText('xonadon mos', { timeout: 90000 });
  if (shots) await page.screenshot({ path: `${shots}/apt_reja.png` });
  await page.locator('#aptFloor').fill('3'); await page.locator('#aptFloor').dispatchEvent('input');
  if (shots) await page.screenshot({ path: `${shots}/apt_qavat.png` });
  await page.locator('#aptFloor').evaluate(e => { const i = e as HTMLInputElement; i.value = i.max; i.dispatchEvent(new Event('input')); });
  await page.click('#kMore');
  await expect(page.locator('.drawer [data-rule=insol-apartments]')).toContainText('94, 95');
  await expect(page.locator('.drawer [data-rule=west-apartments]')).toContainText('15');
  await expect(page.locator('.drawer [data-rule=se-apartments]')).toContainText('15');   // 0102-25, 15-band 2-xatboshi: janub / janubi-sharq / sharq
  await expect(page.locator('.drawer [data-rule=plan-access]')).toContainText('yoʻlak');   // reyestrda qoladi
  await expect(page.locator('.drawer [data-rule=plan-stairs]')).toContainText('5.13');
  await expect(page.locator('.drawer [data-rule=school]')).toContainText('stat.uz');
});
