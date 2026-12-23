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

/** 23.12: umumiy koʻrinishda panel ichi 24 px chekka bilan — 300 px panelda tugma, sanagich, jadval va talab matni ham shu ustundan chiqmaydi */
for (const til of ['uz', 'pt'] /* portugalcha — eng uzun soʻzlar */) test(`ensiz panel · 13 qadamda hech narsa ustun chetidan chiqmaydi (1024px, ${til})`, async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, til);
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '160'); await page.fill('#rh', '110'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('[data-typ=taunhaus]'); await page.click('#genGo');
  await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.some((x: any) => x.gen?.plot));
  const chiqqan: string[] = [];
  for (const q of await page.$$eval('[data-step]', a => [...new Set(a.map(e => (e as HTMLElement).dataset.step!))])) {
    await page.click(`[data-step=${q}]`);
    if (q === 'xizmat') await expect(page.locator('#svcTab')).toBeVisible({ timeout: 30_000 });
    if (q === 'kvartira') { await page.evaluate(() => { const ed = (window as any).__mr, b = ed.store.doc.buildings.filter((x: any) => x.gen?.plot)[4]; ed.sel = b.id; ed.scene.select(b.id); ed.renderPanel(); }); await expect(page.locator('#houseEdit .stepper').first()).toBeAttached(); }
    chiqqan.push(...await page.evaluate(q => {
      const B = document.querySelector('.panel.sp > .body') as HTMLElement, o = B.getBoundingClientRect().left + B.clientWidth - parseFloat(getComputedStyle(B).paddingRight), y: string[] = [];
      for (const d of Array.from(B.querySelectorAll('details:not([open])')) as HTMLDetailsElement[]) d.open = true;
      for (const e of Array.from(B.querySelectorAll('*')) as HTMLElement[]) {
        const r = e.getBoundingClientRect(); if (!r.width || !r.height || (e.closest('svg') && e.tagName !== 'svg')) continue;
        let a = e.parentElement, kes = false; while (a && a !== B) { if (/auto|scroll|hidden|clip/.test(getComputedStyle(a).overflowX)) { kes = true; break; } a = a.parentElement; }
        // belgi tugmasi va jadval foni optik tekislash uchun 6 px tashqariga chiqadi
        if (!kes && r.right > o + (e.classList.contains('ib') || e.closest('#svcTab') ? 6.6 : 1.5)) y.push(`${q}: ${e.tagName.toLowerCase()}#${e.id}.${String(e.className).slice(0, 24)} +${Math.round(r.right - o)} «${(e.textContent ?? '').trim().slice(0, 24)}»`);
      }
      return y;
    }, q));
  }
  expect(chiqqan).toEqual([]);
  // obodonlashtirish summasi oʻz sarlavhasidan chiqib turmaydi (sigʻmasa — ikkinchi qatorda)
  await page.click('[data-step=iqtisod]'); await expect(page.locator('#obodSum')).toBeVisible();
  expect(await page.evaluate(() => { const b = document.querySelector('#obodSum')!, h = b.parentElement!; return Math.round(b.getBoundingClientRect().right - h.getBoundingClientRect().right); })).toBeLessThanOrEqual(1);
  // pastki sonlar qatorida meʼyor holati («N mos emas») oʻng chetda kesilmaydi
  for (const w of [1024, 961, 901, 820]) {
    await page.setViewportSize({ width: w, height: 900 });
    await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('#kMore')!.getBoundingClientRect().right - innerWidth)), { message: `${til}, ${w}px` }).toBeLessThanOrEqual(0);
  }
});
