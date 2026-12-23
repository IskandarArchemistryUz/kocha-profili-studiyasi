import { test, expect } from './fx';

/**
 * 23.12 (egasi: «yoʻl chizganimda yoʻlning chizigʻi koʻrinmayapti»): «Nozik» uslubida hudud varagʻi shaffof navbatda chiziladi —
 * chizilayotgan chiziq va yopishish belgisi uning ustida qolishi shart. Sahnadagi obyekt emas, ekrandagi piksel tekshiriladi.
 */
for (const uslub of ['nozik', 'yengil']) test(`koʻcha chizishda chiziq ekranda koʻrinadi · ${uslub}`, async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(s => { localStorage.setItem('mr-style', s); localStorage.setItem('mr-style-v', '2'); }, uslub);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.waitForFunction(() => (window as any).__mr?.scene);
  await page.evaluate(() => {
    const mr = (window as any).__mr, [lng, lat] = mr.store.doc.origin, k = 1 / 111320, kx = k / Math.cos(lat * Math.PI / 180);
    const g = (x: number, y: number) => [lng + x * kx, lat + y * k];
    mr.store.dispatch({ type: 'setSite', rings: [[g(-150, -100), g(150, -100), g(150, 100), g(-150, 100)]] });
    mr.store.dispatch({ type: 'addStreet', axis: [g(100, -90), g(100, 90)], profile: 'mahalla-15' });
  });
  await page.click('[data-step=kocha]'); await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__mr.scene.lookId)).toBe(uslub);
  if ((await page.locator('#drawStreet').getAttribute('class'))?.includes('btn-primary') === false) await page.click('[data-ktab=tor]');
  await page.click('#drawStreet');
  const bb = (await page.locator('#scene canvas').boundingBox())!;
  const at = async (x: number, y: number) => { const s = await page.evaluate(([x, y]) => { const sc = (window as any).__mr.scene; return sc.toScreen(x, y, sc.H(x, y) + 0.5); }, [x, y]) as { x: number; y: number }; return [bb.x + s.x, bb.y + s.y] as const; };
  const A = await at(-20, 50), B = await at(60, -30);
  await page.mouse.move(...A); await page.mouse.click(...A); await page.mouse.move(...B, { steps: 3 }); await page.waitForTimeout(400);
  // chiziq boʻylab 9 nuqta: har birining atrofida (±3 px) koʻk piksel bormi
  const topildi = async () => {
    const png = (await page.screenshot()).toString('base64');
    return page.evaluate(async ([src, a, b]) => {
      const im = new Image(); im.src = `data:image/png;base64,${src}`; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d')!; x.drawImage(im, 0, 0);
      let n = 0;
      for (let i = 1; i <= 9; i++) {
        const t = i / 10, d = x.getImageData(Math.round(a[0] + (b[0] - a[0]) * t) - 3, Math.round(a[1] + (b[1] - a[1]) * t) - 3, 7, 7).data;
        for (let k = 0; k < d.length; k += 4) if (d[k + 2] - d[k] > 60) { n++; break; }
      }
      return n;
    }, [png, A, B] as [string, readonly [number, number], readonly [number, number]]);
  };
  expect(await topildi()).toBeGreaterThanOrEqual(8);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/chizish_${uslub}.png` });
});

/** 23.12 (egasi: «suv zonani ikkiga boʻlgan ekan — men suvni yopiq deb qoʻygandim») */
test('usti yopiq suv: daha boʻlinmaydi, generator zonaga bino qoʻymaydi', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.waitForFunction(() => (window as any).__mr?.scene);
  const suv = (yopiq: boolean) => page.evaluate(y => {
    const mr = (window as any).__mr, [lng, lat] = mr.store.doc.origin, k = 1 / 111320, kx = k / Math.cos(lat * Math.PI / 180);
    const g = (x: number, y2: number) => [lng + x * kx, lat + y2 * k];
    if (!mr.store.doc.site) mr.store.dispatch({ type: 'setSite', rings: [[g(-110, -80), g(110, -80), g(110, 80), g(-110, 80)]] });
    if (mr.store.doc.limits?.length) mr.store.dispatch({ type: 'updateLimit', id: 'suv1', patch: { suv: { t: 'kanal', q: 2, ...(y ? { yopiq: true } : {}) } } });
    else mr.store.dispatch({ type: 'addLimit', limit: { id: 'suv1', kind: 'suv', axis: [g(-25, -100), g(-10, 0), g(30, 100)], status: 'saqlanadi', src: 'osm', suv: { t: 'kanal', q: 2, ...(y ? { yopiq: true } : {}) } } });
  }, yopiq);
  await suv(false); await page.click('[data-step=parsel]');
  const panel = page.locator('.body').first();
  await expect(panel).not.toContainText('3,52 ga'); await suv(true);
  await expect(panel).toContainText('1 ta · 3,52 ga');   // 220 × 160 m — yaxlit daha
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.buildings.length), { timeout: 60_000 }).toBeGreaterThan(1);
  // kanal oʻqidan 4,5 m ichida bino burchagi yoki qirrasi yoʻq (har qirra 0,5 m da tekshiriladi)
  const eng = await page.evaluate(() => {
    const d = (window as any).__mr.store.doc, [lng, lat] = d.origin, k = 1 / 111320, kx = k / Math.cos(lat * Math.PI / 180), L = (p: number[]) => [(p[0] - lng) / kx, (p[1] - lat) / k];
    const ax = d.limits[0].axis.map(L); let m = Infinity;
    for (const b of d.buildings) { const r = b.footprint.map(L); for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.5);
      for (let q = 0; q < n; q++) { const x = a[0] + (c[0] - a[0]) * q / n, y = a[1] + (c[1] - a[1]) * q / n; for (let j = 1; j < ax.length; j++) { const [x0, y0] = ax[j - 1], dx = ax[j][0] - x0, dy = ax[j][1] - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(x - x0 - dx * t, y - y0 - dy * t)); } } } }
    return m;
  });
  expect(eng).toBeGreaterThanOrEqual(4.4);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/yopiq_suv.png` });
});
