import { test, expect } from './fx';

/** 30.12: «Qizil chiziqlarni solishtirish» varagʻi — katalogdan tanlanadi, atrof yuklanmagan boʻlsa ham bosh reja va kadastr qatlamidan chiziladi.
 *  Qatlamlar yuklanishi alohida sinaladi (shahar_bosh_reja, kadastr_uchastka); bu yerda ular tayyor deb olinadi. */
test('qizil chiziqlarni solishtirish: qatlamsiz — sababi yozilgan; qatlam bilan — ikki chiziq va jadval', async ({ page }) => {
  test.setTimeout(100_000);
  await page.addInitScript(() => { try { sessionStorage.setItem('alb-test', '1'); localStorage.removeItem('mr-albom-tanlash'); } catch { /* */ } });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.evaluate(() => {
    const ed = (window as any).__mr, o = ed.store.doc.origin, M = 111320, kx = M * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / kx, o[1] + p[1] / M];
    ed.run(() => ed.store.dispatch({ type: 'setSite', rings: [[[-150, -120], [150, -120], [150, 120], [-150, 120]].map(G)] }));
    for (const a of [[[-150, 4], [150, 4]], [[60, 4], [60, 120]]]) ed.run(() => ed.store.dispatch({ type: 'addStreet', axis: a.map(G), profile: 'turar-20' }));
  });
  const pick = page.locator('#albumPick'), it = pick.locator('.ap-it[data-item="reja|qizil||"]');
  const och = async () => { await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(pick).toBeVisible(); if (!await it.isVisible()) await pick.locator('[data-g=tahlil] .ap-gb').click(); await expect(it).toBeVisible(); };
  await och(); await expect(it).toHaveAttribute('title', /yuklanmagan/);
  await page.keyboard.press('Escape'); await expect(pick).toHaveCount(0);

  await page.evaluate(() => {
    const ed = (window as any).__mr, R = (a: number, b: number, c: number, d: number) => [[a, b], [c, b], [c, d], [a, d]], m = { date: '30.12.2026' };
    ed.genplanSheet = () => ({ ...m, src: 'dshk.shaffofqurilish.uz', zones: [{ polys: [[R(-400, -10, 400, 10)]], color: '#e60000', cat: 'Qizil chiziq — koʻcha koridori', street: true, p: {} }] });
    ed.kadastrSheet = () => ({ ...m, src: 'open.ngis.uz', parcels: [{ polys: [[R(-40, 10, -22, 60)]], turi: 'Noturar', color: '#aaaaaa', m2: 900 }, { polys: [[R(30, 10, 90, 80)]], turi: 'Noturar', color: '#aaaaaa', m2: 4200 }] });
  });
  await och(); await expect(it).not.toHaveAttribute('title', /yuklanmagan/);
  await it.click(); await page.click('#apGo');
  const svg = page.locator('#gxView svg');
  await expect(svg.locator('#Loyiha_qizil_chiziqlari')).toHaveCount(1, { timeout: 20_000 }); await expect(svg.locator('#Qizil_chiziqlar')).toHaveCount(1);
  await expect(svg.locator('#Qizil_chiziq_farqi')).toContainText('−72');
  await expect(svg).toContainText('dshk.shaffofqurilish.uz, 30.12.2026'); await expect(svg).toContainText('open.ngis.uz');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/qizil.png` });
});
