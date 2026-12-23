import { test, expect } from './fx';

/** Bino tahriri: siljitish/burish ketma-ket ishlaydi; oʻrtadagi nuqta devorni parallel suradi (yangi burchak — Alt bilan) */
for (const [w, dark] of [[1440, false], [1024, true]] as const) {
  test(`bino tahriri: siljitish, burish va devorni itarish (${w}${dark ? ', tungi' : ''})`, async ({ page }) => {
    test.setTimeout(120_000);
    const shots = process.env.GX_SHOTS;
    await page.setViewportSize({ width: w, height: 820 }); if (dark) await page.addInitScript(() => { try { localStorage.setItem('mr-theme', 'dark'); } catch { /* */ } });
    await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as any).__mr?.store);
    await page.evaluate(() => {
      const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132];
      m.store.dispatch({ type: 'setSite', rings: [[[-80, -60], [80, -60], [80, 60], [-80, 60]].map(G)] });
      m.store.dispatch({ type: 'addBuilding', id: 'bt1', footprint: [[-15, -6], [15, -6], [15, 6], [-15, 6]].map(G), floors: 5 });
    });
    if (dark) await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.click('[data-step=hajm]');
    await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.some((b: any) => b.id === 'bt1'));
    await page.evaluate(() => { const m = (window as any).__mr; m.sel = 'bt1'; m.scene.select('bt1'); m.renderAll(); });
    await expect(page.locator('.btools')).toBeVisible();
    // asboblar paneli chap panel ostida qolmaydi
    const [pb, tb] = await Promise.all([page.locator('.panel').boundingBox(), page.locator('.btools').boundingBox()]);
    expect(tb!.x).toBeGreaterThanOrEqual(pb!.x + pb!.width);
    const fp = () => page.evaluate(() => {
      const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), b = m.store.doc.buildings.find((x: any) => x.id === 'bt1');
      return b.footprint.map((p: number[]) => [(p[0] - o[0]) * mx, (p[1] - o[1]) * 111132]) as number[][];
    });
    const cen = (r: number[][]) => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
    // ikki marta sharqqa — ikkalasi ham ishlaydi (avval ikkinchisi «qotib» qolardi)
    await page.click('[aria-label="Sharqqa 1 m"]'); await page.click('[aria-label="Sharqqa 1 m"]');
    expect(cen(await fp())[0]).toBeCloseTo(2, 1);
    // burish — siljigan joyida aylanadi (eski joyga qaytmaydi)
    await page.click('#rotL');
    const r1 = await fp(), c1 = cen(r1);
    expect(c1[0]).toBeCloseTo(2, 1); expect(c1[1]).toBeCloseTo(0, 1);
    expect(Math.abs(r1[1][1] - r1[0][1])).toBeGreaterThan(1);   // haqiqatan burildi
    // Ctrl+Z — burish qaytadi, bino siljigan joyida qoladi (siljitishlar bitta qadamga qoʻshilishi mumkin — shuning uchun faqat bir marta)
    await page.keyboard.press('Control+z');
    await expect.poll(async () => { const r = await fp(); return Math.abs(r[1][1] - r[0][1]); }).toBeLessThan(0.05);
    // keyingi tekshiruvlar uchun binoni boshlangʻich joyiga qoʻyamiz
    await page.evaluate(() => { const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132]; m.store.dispatch({ type: 'updateBuilding', id: 'bt1', patch: { footprint: [[-15, -6], [15, -6], [15, 6], [-15, 6]].map(G) } }); });
    expect(cen(await fp())[0]).toBeCloseTo(0, 1);
    // oʻrtadagi nuqta (janubiy devor oʻrtasi) — devor parallel suriladi, burchaklar soni oʻzgarmaydi
    const scr = (x: number, y: number) => page.evaluate(([x, y]) => (window as any).__mr.scene.toScreen(x, y, (window as any).__mr.scene.H(x, y) + 0.8), [x, y]);
    const a = await scr(0, -6), b = await scr(0, -12);
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up();
    const r2 = await fp();
    expect(r2.length).toBe(4);
    expect(r2[0][1]).toBeLessThan(-9); expect(r2[1][1]).toBeLessThan(-9);   // ikkala burchak birga
    expect(Math.abs(r2[0][1] - r2[1][1])).toBeLessThan(0.01);               // devor parallel
    expect(r2[0][0]).toBeCloseTo(-15, 1); expect(r2[2][1]).toBeCloseTo(6, 1);
    // qulf — sichqoncha bilan tahrir oʻchadi (faqat tanlash)
    await page.click('#iLock');
    await expect(page.locator('#iLock')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#dragHint')).toContainText('qulflangan');
    if (shots) await page.screenshot({ path: `${shots}/bino_tahrir_${w}${dark ? '_dark' : ''}.png` });
    await page.click('#iLock');
    await expect(page.locator('#iLock')).toHaveAttribute('aria-pressed', 'false');
  });
}

/** Yaqin masshtab: bino ekrandan pastga chiqib ketsa ham bino asboblari pastki qatorlar (asboblar, koʻrsatkichlar) ostida qolmaydi va ekran ichida turadi */
for (const [w, h] of [[1186, 946], [1440, 900], [1024, 498]] as const) {
  test(`bino asboblari yaqin masshtabda pastki qatorlar ostida qolmaydi (${w}×${h})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as any).__mr?.store);
    await page.evaluate(() => {
      const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132];
      m.store.dispatch({ type: 'setSite', rings: [[[-80, -60], [80, -60], [80, 60], [-80, 60]].map(G)] });
      m.store.dispatch({ type: 'addBuilding', id: 'bt1', footprint: [[-15, -6], [15, -6], [15, 6], [-15, 6]].map(G), floors: 5 });
    });
    await page.click('[data-step=hajm]');
    await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.some((b: any) => b.id === 'bt1'));
    await page.evaluate(() => { const m = (window as any).__mr; m.sel = 'bt1'; m.scene.select('bt1'); m.renderAll(); });
    await expect(page.locator('.btools')).toBeVisible();
    type Q = { l: number; r: number; t: number; b: number } | null;
    const box = (q: string): Promise<Q> => page.evaluate((s) => { const e = document.querySelector(s) as HTMLElement | null; if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }, q);
    const kesishadi = (a: Q, b: Q) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    const c = await page.evaluate(() => { const r = document.querySelector('#scene canvas')!.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.mouse.move(c.x, c.y);
    let eng = 0;   // asboblar paneli eng pastga tushgan joyi (ekran pastki yarmiga tushmasa, sinov boʻsh qoladi)
    for (let i = 1; i <= 14; i++) {
      await page.mouse.wheel(0, -500); await page.waitForTimeout(250);
      const [bt, tb, kp] = await Promise.all([box('.btools'), box('.tb'), box('.kpibar')]);
      expect(bt, `${i}-qadam: asboblar paneli koʻrinadi`).not.toBeNull();
      expect(kesishadi(bt, tb), `${i}-qadam: asboblar paneli pastki asboblar qatori ostida: ${JSON.stringify({ bt, tb })}`).toBe(false);
      expect(kesishadi(bt, kp), `${i}-qadam: asboblar paneli koʻrsatkichlar qatori ostida: ${JSON.stringify({ bt, kp })}`).toBe(false);
      expect(bt!.b, `${i}-qadam: ekran ichida`).toBeLessThanOrEqual(h);
      eng = Math.max(eng, bt!.t);
    }
    expect(eng, 'bino ekrandan pastga chiqqan holat sinovda erishildi').toBeGreaterThan(h / 2);
  });
}

/** Bino asboblari joyida turadi (egasi, 23.12: «knopkalar siljib ketadi»): bino siljisa, qavat qoʻshilsa, sahna surilsa, aylansa yoki yaqinlashsa ham tugmalar oʻz joyida, boshqa qatorlar bilan ustma-ust tushmaydi */
for (const [w, h] of [[1024, 498], [1440, 900], [1920, 1000]] as const) {
  test(`bino asboblari doimiy joyda: tahrir va kamera siljitmaydi (${w}×${h})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as any).__mr?.store);
    await page.evaluate(() => {
      const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132];
      m.store.dispatch({ type: 'setSite', rings: [[[-80, -60], [80, -60], [80, 60], [-80, 60]].map(G)] });
      m.store.dispatch({ type: 'addBuilding', id: 'bt1', footprint: [[-15, -6], [15, -6], [15, 6], [-15, 6]].map(G), floors: 8 });
    });
    await page.click('[data-step=hajm]');
    await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.some((b: any) => b.id === 'bt1'));
    await page.evaluate(() => { const m = (window as any).__mr; m.sel = 'bt1'; m.scene.select('bt1'); m.renderAll(); });
    await expect(page.locator('.btools')).toBeVisible(); await page.waitForTimeout(600);
    // bosilgan tugma bir lahza kichrayadi (scale) — shuning uchun joyi panel ichida offsetLeft bilan, panelniki ekranda oʻlchanadi
    const joy = () => page.evaluate(() => { const p = document.querySelector('.btools')!, r = p.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), ...[...p.querySelectorAll('button')].map(b => b.offsetLeft)]; });
    const bosh = await joy(), teng = async (nima: string) => { await page.waitForTimeout(150); expect(await joy(), nima).toEqual(bosh); };
    for (const l of ['Qavat qoʻshish', 'Qavat qoʻshish', 'Shimolga 1 m', 'Sharqqa 1 m', '5° chapga burish']) { await page.click(`.btools [aria-label="${l}"]`); await teng(l); }
    const c = await page.evaluate(() => { const s = document.querySelector('#scene canvas')!.getBoundingClientRect(), p = document.querySelector('.panel')!.getBoundingClientRect(); return { x: (p.right + s.right) / 2, y: s.top + s.height * 0.45 }; });
    for (const v of ['Reja', 'Aksonometriya', 'Perspektiva']) {
      await page.getByRole('button', { name: v, exact: true }).first().click(); await teng(v);
      for (const button of ['right', 'left'] as const) {   // surish va aylantirish
        await page.mouse.move(c.x, c.y); await page.mouse.down({ button }); await page.mouse.move(c.x + 160, c.y - 90, { steps: 6 }); await teng(`${v}: ${button}`); await page.mouse.up({ button });
      }
      for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -500);
      await teng(`${v}: yaqinlashtirish`);
    }
    const ustma = await page.evaluate(() => { const a = document.querySelector('.btools')!.getBoundingClientRect(); return ['.tb', '.kpibar', '.mapctl', '.panel', '.hint', '.top'].filter(q => { const r = document.querySelector(q)?.getBoundingClientRect(); return !!r && r.width > 0 && a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom; }); });
    expect(ustma, 'boshqa qatorlar bilan kesishmaydi').toEqual([]);
    if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/doimiy_${w}.png` });
  });
}
