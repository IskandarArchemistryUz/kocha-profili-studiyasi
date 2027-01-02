import { test, expect } from './fx';

test('Render kadri — fasad va tom ranglari qadamga bogʻliq emas, muharrir holati saqlanadi', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  const camera = await page.evaluate(() => {
    const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180);
    const R = (x: number, y: number, w: number, d: number) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(q => [o[0] + q[0] / mx, o[1] + q[1] / 111132]);
    m.store.dispatch({ type: 'setSite', rings: [R(-80, -60, 160, 120)] });
    for (const [i, [x, y, f]] of [[-60, -40, 9], [10, -40, 7], [-60, 20, 12], [10, 20, 5]].entries()) m.store.dispatch({ type: 'addBuilding', id: 'b' + i, footprint: R(x, y, 48, 14), floors: f });
    m.store.dispatch({ type: 'styleBuildings', ids: m.store.doc.buildings.map((b: any) => b.id), mat: 'gisht', roofUse: { green: 0.6, gt: 'ekstensiv' } });
    // Yon panelning eni qadamga qarab oʻzgaradi. Faqat materialni solishtirish uchun kadr va kamerani bir xil tutamiz.
    Object.assign(m.scene.host.style, { position: 'fixed', inset: '0 auto auto 0', width: '960px', height: '540px', pointerEvents: 'none' });
    m.scene.resize(); m.scene.setView('axo'); m.scene.frameDoc(m.store.doc);
    return m.scene.getCamera();
  });
  const rang = () => page.evaluate(async cam => {
    const s = (window as any).__mr.scene, im = new Image();
    s.setCamera(cam);
    im.src = s.joriyKadr(16 / 9).img; await im.decode();
    const c = document.createElement('canvas'); c.width = 480; c.height = 270; const x = c.getContext('2d')!; x.drawImage(im, 0, 0, 480, 270);
    const d = x.getImageData(0, 0, 480, 270).data; let gisht = 0, tom = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] - d[i + 1] > 30 && d[i] < 200 && d[i + 2] > 40) gisht++;
      if (d[i + 1] - d[i] > 25 && d[i + 1] - d[i + 2] > 40) tom++;
    }
    return { gisht, tom };
  }, camera);
  await page.click('[data-step=hajm]');
  // Tom ustqurmalari ishchi oqimdan keyinroq keladi. Ikkala suratda ham bir xil geometriya boʻlsin.
  await page.waitForFunction(() => (window as any).__mr.scene.rbLast.size === 4);
  const hajm = await rang();
  expect(await page.evaluate(() => (window as any).__mr.scene.fineMat)).toBe(false);
  await page.click('[data-step=fasad]'); await expect.poll(() => page.evaluate(() => (window as any).__mr.scene.look?.id)).toBe('nozik');
  const fasad = await rang();
  expect(fasad.gisht).toBeGreaterThan(2000);
  expect(fasad.tom).toBeGreaterThan(300);
  expect(hajm).toEqual(fasad);
  const holat = () => page.evaluate(() => {
    const s = (window as any).__mr.scene;
    return [s.lookId, s.fineMat, s.selected, s.paint, s.aptViewOn];
  });
  expect((await holat()).slice(0, 2)).toEqual(['nozik', true]);
  await page.evaluate(() => {
    const s = (window as any).__mr.scene;
    s.setLook('yengil'); s.select('b0'); s.setPaint('qavatlilik');
  });
  const oldin = await holat();
  expect(await rang()).toEqual(fasad);
  expect(await holat()).toEqual(oldin);
  await page.evaluate(() => {
    const s = (window as any).__mr.scene;
    s.setAptView(new Map([['b0', { f0: 0, f1: 9 }]]));
  });
  const xonadon = await holat();
  expect(await rang()).toEqual(fasad);
  expect(await holat()).toEqual(xonadon);
  // Surat olish uzilsa ham vaqtinchalik ranglar muharrirda qolmasin.
  await expect(page.evaluate(() => {
    const s = (window as any).__mr.scene, snapshot = s.snapshot;
    s.snapshot = () => { throw new Error('kadr sinovi'); };
    try { s.joriyKadr(); } finally { s.snapshot = snapshot; }
  })).rejects.toThrow('kadr sinovi');
  expect(await holat()).toEqual(xonadon);
});

test('Renderdan soʻng xonadon koʻrinishidan chiqilganda atrof ranglari tiklanadi', async ({ page, context }) => {
  const geometry = [[69.281, 41.311], [69.2812, 41.311], [69.2812, 41.3111], [69.281, 41.3111], [69.281, 41.311]].map(([lon, lat]) => ({ lon, lat }));
  await context.route(/overpass|interpreter/, r => r.fulfill({ json: { elements: [
    { type: 'way', id: 1, tags: { building: 'house', 'building:levels': '1' }, geometry },
  ] } }));
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP'); await page.click('#newP-mr'); await page.click('#ctxLoad');
  await page.waitForFunction(() => !!(window as any).__mr.scene.ctx?.group.getObjectByName('binolar'));
  for (const look of ['nozik', 'studiya']) {
    const { before, hidden, after } = await page.evaluate(id => {
      const s = (window as any).__mr.scene;
      s.setLook(id);
      const objects = s.ctx.group.children.filter((o: any) => o.name === 'binolar' || o.name === 'tomlar');
      const colors = () => objects.map((o: any) => o.material.color.getHex());
      const before = colors();
      s.setAptView(new Map());
      s.joriyKadr(16 / 9);
      const hidden = objects.map((o: any) => o.userData.isoM.color.getHex());
      s.setAptView(null);
      return { before, hidden, after: colors() };
    }, look);
    expect(before).toHaveLength(2);   // devor va qiya tom
    expect(hidden).toEqual(before);
    expect(after).toEqual(before);
  }
});
