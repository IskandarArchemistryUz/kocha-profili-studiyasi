import { test, expect } from './fx';

/** 08.12 (egasi): ensiz panelda (≤1180 px → 300 px) «Noturar qavat» yorligʻi harfma-harf vertikal boʻlib qolardi,
 *  stepper/toggle'lar oʻng chetda kesilardi; 9-qadam jadvalida «Aholi» ustuni kesilardi. */
const overflow = (s: string) => {
  const body = document.querySelector(s) as HTMLElement, br = body.getBoundingClientRect(), edge = br.left + body.clientWidth + 0.5, bad: string[] = [];
  for (const el of Array.from(body.querySelectorAll('*')) as HTMLElement[]) { if (!el.offsetParent) continue; const r = el.getBoundingClientRect(); if (r.width && r.right > edge) bad.push(`${el.tagName}.${el.className} +${Math.round(r.right - edge)}`); }
  return bad.slice(0, 5);
};
for (const w of [1440, 1100]) test(`ensiz panel · ${w}px`, async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-view=axo]');
  const c = page.locator('#scene canvas'), bb = (await c.boundingBox())!, px = bb.x + bb.width * 0.62, py = bb.y + bb.height * 0.32;
  await expect.poll(() => page.evaluate(([x, y]) => !!(window as any).__mr.scene.pickBuilding(x, y), [px, py]), { timeout: 15_000 }).toBe(true);
  await page.mouse.click(px, py);
  await expect(page.locator('.panel[data-mode=bino]')).toBeVisible();
  await page.evaluate(() => { const m = (window as any).__mr, b = m.store.doc.buildings.find((x: any) => x.id === m.sel); m.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { nonRes: 1 } }); });
  await expect(page.locator('#iGround')).toBeVisible();
  // yorliqlar torayib soʻz ichida uzilmaydi, select yorliq ostida
  const ks = await page.$$eval('.panel[data-mode=bino] .ibody .li > .k', els => els.filter(e => (e.textContent ?? '').trim().length > 6).map(e => Math.round(e.getBoundingClientRect().width)));
  expect(Math.min(...ks)).toBeGreaterThanOrEqual(80);
  const g = await page.evaluate(() => { const dd = document.getElementById('iGround')!.closest('.dd')!, k = dd.closest('.li')!.querySelector(':scope > .k')!; return { ddTop: dd.getBoundingClientRect().top, kBot: k.getBoundingClientRect().bottom, kH: k.getBoundingClientRect().height }; });
  expect(g.ddTop).toBeGreaterThanOrEqual(g.kBot - 1); expect(g.kH).toBeLessThan(30);
  // hech bir boshqaruv oʻng chetdan chiqmaydi
  expect(await page.evaluate(overflow, '.panel[data-mode=bino] > .body')).toEqual([]);
  // 9-qadam: xizmatlar jadvali sigʻadi (OSM yoʻq — «yuklanmadi» belgilari bilan ham)
  await page.keyboard.press('Escape');
  await page.click('[data-step=xizmat]');
  await expect(page.locator('#svcTab')).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(overflow, '.panel.sp > .body')).toEqual([]);
});
