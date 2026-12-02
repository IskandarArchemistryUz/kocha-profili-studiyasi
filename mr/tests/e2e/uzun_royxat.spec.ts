import { test, expect } from './fx';

/** 02.12 (egasi: «kerakligini topish uchun pastga cheksiz tushish kerak»): uzun roʻyxat — turi boʻyicha guruh, «Yana N ta», qidiruv; tanlangan qator doim koʻrinadi */
for (const [w, dark] of [[1440, false], [1024, true]] as const) test(`uzun roʻyxat · ${w}px${dark ? ' · tungi' : ''}`, async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '400'); await page.fill('#rh', '300'); await page.click('#rectSite');
  // 1-qadam: 9 ta sanoat korxonasi + 2 ta qabriston (11 > 8 — guruhlanadi)
  await page.evaluate(() => {
    const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (a: number, b: number) => [o[0] + a / mx, o[1] + b / 111132];
    const sq = (x: number, y: number) => [[g(x, y), g(x + 20, y), g(x + 20, y + 20), g(x, y + 20)]];
    for (let i = 0; i < 9; i++) m.store.dispatch({ type: 'addLimit', limit: { id: `s${i}`, kind: 'sanoat', status: 'saqlanadi', src: 'qolda', rings: sq(400 + i * 30, 400) } });
    for (let i = 0; i < 2; i++) m.store.dispatch({ type: 'addLimit', limit: { id: `q${i}`, kind: 'qabriston', status: 'saqlanadi', src: 'qolda', rings: sq(-500 - i * 30, -500) } });
    m.renderPanel();
  });
  const secL = page.locator('#secLimits');
  if (await secL.getAttribute('aria-expanded') === 'false') await secL.click();
  await expect(page.locator('#limListQ')).toBeVisible();
  await expect(page.locator('#limList [data-llg]')).toHaveCount(2);
  // sanoat: 6 ta koʻrinadi + «Yana 3 ta»
  await expect(page.locator('#limList [data-lim^=s]:visible')).toHaveCount(6);
  await expect(page.locator('#limList [data-llmore=sanoat]')).toContainText('3');
  await page.click('#limList [data-llmore=sanoat]');
  await expect(page.locator('#limList [data-lim^=s]:visible')).toHaveCount(9);
  // qidiruv: faqat mos qatorlar, «Yana» yashirin
  await page.fill('#limListQ', 'C-11');
  await expect(page.locator('#limList [data-lim]:visible')).toHaveCount(1);
  await expect(page.locator('#limList [data-lim=q1]')).toBeVisible();
  await expect(page.locator('#limList [data-llcnt=qabriston]')).toHaveText('1');
  await expect(page.locator('#limList [data-llg=sanoat]')).toBeHidden();
  await page.fill('#limListQ', '');
  await expect(page.locator('#limList [data-llcnt=sanoat]')).toHaveText('9');
  // guruhni yopish va ochish
  await page.click('#limList [data-llg=qabriston]');
  await expect(page.locator('#limList [data-lim=q0]')).toBeHidden();
  await page.click('#limList [data-llg=qabriston]');
  await expect(page.locator('#limList [data-lim=q0]')).toBeVisible();
  // tanlangan qator «Yana» ichida qolmaydi (yangi holat — «Yana» bosilmagan)
  await page.evaluate(() => { const m = (window as any).__mr; m.ll.lim.more.clear(); m.pickLimit('s8'); m.renderPanel(); });
  await expect(page.locator('#limList [data-lim=s8]')).toBeVisible();
  await expect(page.locator('[data-limedit=s8]')).toBeVisible();
  if (process.env.GX_SHOTS) await page.locator('section.panel.sp').screenshot({ path: `${process.env.GX_SHOTS}/uzun_royxat_${w}${dark ? 'd' : 'l'}.png` });
});
