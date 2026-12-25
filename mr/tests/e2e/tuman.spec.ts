import { test, expect } from './fx';

/** 25.12 (egasi: «oq tumanni uzoqlashtirib, yaqinlashtirsa boʻladigan»): Uslub oynasidagi siljitkich. Faqat uniform oʻzgaradi — sahna qayta qurilmaydi */
test('oq tuman masofasi: siljitkich tumanni suradi, sahna qayta qurilmaydi, tanlov saqlanadi', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.scene);
  await page.click('#stylePop'); await expect(page.locator('#fogR')).toHaveCount(0);   // uchastka yoʻq — tuman ham yoʻq
  await page.click('#stylePop');
  await page.evaluate(() => { const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180);
    m.store.dispatch({ type: 'setSite', rings: [[[-80, -60], [80, -60], [80, 60], [-80, 60]].map(p => [o[0] + p[0] / mx, o[1] + p[1] / 111132])] }); });
  await page.waitForTimeout(600);
  await page.click('#stylePop');
  await expect(page.locator('#fogR')).toHaveValue('350'); await expect(page.locator('#fogVal')).toHaveText('350 m');
  const r = await page.evaluate(async () => {
    const s = (window as any).__mr.scene; let upd = 0; const u = s.update.bind(s); s.update = (...a: unknown[]) => { upd++; return u(...a); };
    const tex = s.fogU.sfgT.value, inp = document.querySelector('#fogR') as HTMLInputElement, at: number[] = [];
    for (const v of ['500', '700', '900']) { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); at.push(s.fogU.sfgK.value.x); }
    inp.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(f => setTimeout(f, 300));
    return { upd, at, same: tex === s.fogU.sfgT.value };
  });
  expect(r).toEqual({ upd: 0, at: [500, 700, 900], same: true });
  await expect(page.locator('#fogVal')).toHaveText('900 m');
  expect(await page.evaluate(() => localStorage.getItem('mr-tuman'))).toBe('900');
  await page.reload(); await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.site);
  await expect.poll(() => page.evaluate(() => (window as any).__mr.scene.fogU.sfgK.value.x)).toBe(900);
});
