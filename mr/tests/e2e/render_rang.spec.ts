import { test, expect } from './fx';

/** 23.12 (egasi: «Fasaddagi rangli aksonometriyani Renderga oʻtkazsam, rangsiz boʻlib qolyapti»): «Fasad va tom» qadamidagi material rangi Render kadrida ham qoladi */
test('Render kadri — «Fasad va tom» qadamida material rangi saqlanadi', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.evaluate(() => {
    const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180);
    const R = (x: number, y: number, w: number, d: number) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(q => [o[0] + q[0] / mx, o[1] + q[1] / 111132]);
    m.store.dispatch({ type: 'setSite', rings: [R(-80, -60, 160, 120)] });
    for (const [i, [x, y, f]] of [[-60, -40, 9], [10, -40, 7], [-60, 20, 12], [10, 20, 5]].entries()) m.store.dispatch({ type: 'addBuilding', id: 'b' + i, footprint: R(x, y, 48, 14), floors: f });
    for (const b of [...m.store.doc.buildings]) m.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { mat: 'gisht' } });
    m.scene.setView('axo'); m.scene.frameDoc(m.store.doc);
  });
  /** kadrdagi gʻisht rangli piksellar ulushi */
  const gisht = () => page.evaluate(async () => {
    const im = new Image(); im.src = (window as any).__mr.scene.joriyKadr(16 / 9).img; await im.decode();
    const c = document.createElement('canvas'); c.width = 480; c.height = 270; const x = c.getContext('2d')!; x.drawImage(im, 0, 0, 480, 270);
    const d = x.getImageData(0, 0, 480, 270).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] - d[i + 1] > 30 && d[i] < 200 && d[i + 2] > 40) n++;
    return n / (480 * 270);
  });
  await page.click('[data-step=hajm]'); const hajm = await gisht();   // «Hajmlar»da uzoqdagi binolar sahnaning oʻzida ham oq (yaqindagilari geometrik fasad bilan rangli chiqadi, shuning uchun kadrda toʻrt bino)
  await page.click('[data-step=fasad]'); await expect.poll(() => page.evaluate(() => (window as any).__mr.scene.look?.id)).toBe('nozik');
  const fasad = await gisht();
  expect(fasad).toBeGreaterThan(hajm + 0.02);
  expect(await page.evaluate(() => (window as any).__mr.scene.look?.id)).toBe('nozik');   // kadrdan keyin sahna uslubi qaytadi
});
