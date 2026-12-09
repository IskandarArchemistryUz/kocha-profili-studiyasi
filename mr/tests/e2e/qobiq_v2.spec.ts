import { test, expect, sceneSettings, closeSettings } from './fx';

/* 07.12 — qobiq v2 (egasi tasdiqlagan kanvas «Ilova · 5-qadam», bosh sahifa tili):
   header, qadamlar ustuni va panel ekran chetiga yopishgan; ko‘rsatkichlar — pastki holat chizig‘i (sahna eni bo‘ylab);
   shisha (blur) va suzuvchi soya yo‘q; asboblar holat chizig‘i ustida, sahna markazida, ko‘rsatkichlarni yopmaydi. */
for (const [nm, w, h] of [['1440', 1440, 900], ['1280x720', 1280, 720], ['1366', 1366, 768]] as [string, number, number][]) {
  test(`qobiq v2: ${nm} — chetga yopishgan, yassi`, async ({ page }, info) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
    await expect(page.locator('.rail .rb')).toHaveCount(13);
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const R = (s: string) => { const e = document.querySelector(s) as HTMLElement | null; return e ? e.getBoundingClientRect() : null; };
      const top = R('.top')!, rail = R('.rail')!, panel = R('.panel.sp')!, kpi = R('.kpibar')!, tb = R('.tb')!;
      const cs = (s: string) => getComputedStyle(document.querySelector(s) as HTMLElement);
      return {
        top: [top.left, top.top, Math.round(innerWidth - top.right)], rail: [rail.left, Math.round(rail.top - top.bottom)],
        panel: [Math.round(panel.left - rail.right), Math.round(panel.top - top.bottom), Math.round(innerHeight - panel.bottom)],
        kpi: [Math.round(kpi.left - panel.right), Math.round(innerWidth - kpi.right), Math.round(innerHeight - kpi.bottom)],
        tbAbove: Math.round(kpi.top - tb.bottom), tbMid: Math.round((tb.left + tb.right) / 2 - (panel.right + innerWidth) / 2),
        blur: [cs('.top').backdropFilter, cs('.kpibar').backdropFilter, cs('.tb').backdropFilter], radius: [cs('.top').borderTopLeftRadius, cs('.panel.sp').borderTopRightRadius],
      };
    });
    await info.attach(`${nm}.png`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(r.top).toEqual([0, 0, 0]);
    expect(r.rail).toEqual([0, 0]);
    expect(r.panel).toEqual([0, 0, 0]);
    expect(r.kpi).toEqual([0, 0, 0]);
    expect(r.tbAbove).toBeGreaterThanOrEqual(8);
    expect(Math.abs(r.tbMid)).toBeLessThanOrEqual(2);
    expect(r.blur.every(b => b === 'none' || b === '')).toBe(true);
    expect(r.radius).toEqual(['0px', '0px']);
  });
}

test('qobiq v2: panel yig‘ilsa — holat chizig‘i va asboblar sahna bo‘ylab', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await expect(page.locator('.rail .rb')).toHaveCount(13);
  await page.waitForTimeout(600);
  await page.locator('.rail .rb[aria-current="step"]').click();
  await expect(page.locator('.panel.sp')).toBeHidden();
  const r = await page.evaluate(() => {
    const rail = document.querySelector('.rail')!.getBoundingClientRect(), kpi = document.querySelector('.kpibar')!.getBoundingClientRect(), tb = document.querySelector('.tb')!.getBoundingClientRect();
    return { kpiL: Math.round(kpi.left - rail.right), tbMid: Math.round((tb.left + tb.right) / 2 - (rail.right + innerWidth) / 2) };
  });
  expect(r.kpiL).toBe(0);
  expect(Math.abs(r.tbMid)).toBeLessThanOrEqual(2);
});

/** 07.12 (qobiq 1b, egasi tasdiqlagan I1, I3, I4): yuqori panel qisqardi — hech bir id yoʻqolmadi, menyularga koʻchdi;
 *  Tab / sarlavhadagi tugma — panel va qadamlar ustuni yigʻiladi, pastki chapda qadam chipi; «Taqdimot» — yuqori panel ham yashirin */
test('qobiq 1b: yuqori panel 15 → 8, menyularda — Loyihalar, Sodda/Toʻliq, Dunyo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await expect(page.locator('.rail .rb')).toHaveCount(13);
  for (const s of ['#back', '#liteSeg', '#worldBtn']) await expect(page.locator(`.top ${s}, .mapctl ${s}`)).toHaveCount(0);
  for (const s of ['#svcPop', '[data-view=plan]', '#camPop', '#presPop', '#teamPop', '#prefPop']) await expect(page.locator(`.top ${s}`)).toBeVisible();
  await expect(page.locator('#teamPop')).toContainText('Ulashish');
  await page.click('#prefPop'); await expect(page.locator('.pop #back')).toBeVisible(); await expect(page.locator('.pop #themeBtn')).toBeVisible(); await page.click('#prefPop');
  await page.click('#stylePop'); await expect(page.locator('.pop #worldBtn')).toBeVisible(); await page.click('#stylePop');
  await sceneSettings(page); await expect(page.locator('#settings #liteSeg [data-lite=toliq]')).toBeVisible(); await closeSettings(page);   // 08.12: Sozlamalar › Koʻrinish
  await page.click('#stylePop');
  // koʻrinish tugmalari ikki oraliq orasida — yuqori panel oʻrtasiga yaqin
  const mid = await page.evaluate(() => { const r = document.querySelector('.top .seg')!.getBoundingClientRect(); return Math.round((r.left + r.right) / 2 - innerWidth / 2); });
  expect(Math.abs(mid)).toBeLessThan(220);
});

test('qobiq 1b: Tab — panel va qadamlar yigʻiladi, qadam chipi; «Taqdimot» rejimi', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await expect(page.locator('.rail .rb')).toHaveCount(13); await page.waitForTimeout(600);
  await page.click('#panelHide');
  await expect(page.locator('.panel.sp')).toBeHidden(); await expect(page.locator('.rail')).toBeHidden();
  await expect(page.locator('#stepChip')).toContainText('1 ·'); await expect(page.locator('#stepChip')).toContainText('Tab');
  const kl = await page.evaluate(() => Math.round(document.querySelector('.kpibar')!.getBoundingClientRect().left));
  expect(kl).toBe(0);
  await page.click('#stepChip');
  await expect(page.locator('.panel.sp')).toBeVisible(); await expect(page.locator('.rail')).toBeVisible(); await expect(page.locator('#stepChip')).toHaveCount(0);
  // Tab (fokus panelda emas) — yigʻadi va ochadi
  await page.mouse.click(900, 400); await page.keyboard.press('Tab');
  await expect(page.locator('#stepChip')).toBeVisible();
  await page.keyboard.press('Tab'); await expect(page.locator('.panel.sp')).toBeVisible();
  // Taqdimot: yuqori panel, asboblar, holat chizigʻi yashirin; nomi va raqamlar; quyosh surgichi; Esc — chiqish
  await page.click('#presPop'); await page.click('#sahnaBtn');
  for (const s of ['.top', '.tb', '.kpibar', '.rail']) await expect(page.locator(s)).toBeHidden();
  await expect(page.locator('#sahnaInfo')).toContainText('UMN');
  await expect(page.locator('.sahna-bar #sbSun')).toBeAttached(); await expect(page.locator('.sahna-bar #sahnaStyle')).toBeVisible();
  const d0 = await page.locator('#sbDate').textContent(); await page.click('#sbDate'); await expect(page.locator('#sbDate')).not.toHaveText(d0 ?? '');
  const bar = await page.evaluate(() => { const r = document.querySelector('.sahna-bar')!.getBoundingClientRect(); return Math.round((r.left + r.right) / 2 - innerWidth / 2); });
  expect(Math.abs(bar)).toBeLessThanOrEqual(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('.top')).toBeVisible(); await expect(page.locator('#sahnaInfo')).toHaveCount(0);
});
