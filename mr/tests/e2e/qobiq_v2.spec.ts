import { test, expect } from './fx';

/* 07.12 — qobiq v2 (egasi tasdiqlagan kanvas «Ilova · 5-qadam», bosh sahifa tili):
   header, qadamlar ustuni va panel ekran chetiga yopishgan; ko‘rsatkichlar — pastki holat chizig‘i (sahna eni bo‘ylab);
   shisha (blur) va suzuvchi soya yo‘q; asboblar holat chizig‘i ustida, sahna markazida, ko‘rsatkichlarni yopmaydi. */
for (const [nm, w, h] of [['1440', 1440, 900], ['1280x720', 1280, 720], ['1366', 1366, 768]] as [string, number, number][]) {
  test(`qobiq v2: ${nm} — chetga yopishgan, yassi`, async ({ page }, info) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
    await expect(page.locator('.rail .rb')).toHaveCount(12);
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
  await expect(page.locator('.rail .rb')).toHaveCount(12);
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
