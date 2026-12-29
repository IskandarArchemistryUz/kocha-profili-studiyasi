import { test, expect } from './fx';
import { frame, type XY } from '../../src/core/geo';
import { blankProject } from '../../src/core/doc';

test('mavjud asfalt ochiq, kvartallar burilish yoyi ichiga kirmaydi', async ({ page }) => {
  test.setTimeout(150_000);
  const fr = frame([69.2797, 41.3111]);
  const geo = (p: XY[]) => p.map(fr.toGeo);
  const roads = [
    { type: 'way', id: 1001, tags: { highway: 'residential', lanes: '2' },
      geometry: geo([[-60,-160],[-60,160]]).map(([lon, lat]) => ({ lon, lat })) },
  ];
  await page.route(/overpass|interpreter/, r => r.fulfill({ status: 200, json: { elements: roads } }));
  await page.goto('./');
  await page.click('#newP');
  await page.click('#newP-mr');
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('#ctxLoad');
  await page.waitForSelector('#ctxSt', { timeout: 60000 });
  await page.evaluate(({ site, axes, zones, parcels }) => {
    const ed = (window as any).__mr;
    ed.store.dispatch({ type: 'setSite', rings: [site] });
    axes.forEach((axis, i) => ed.store.dispatch({ type: 'addStreet', axis, profile: i ? 'otish-8' : 'mahalla-15' }));
    ed.store.dispatch({ type: 'setZones', zones });
    ed.store.dispatch({ type: 'setParcels', block: 'ne', parcels });
  }, {
    site: geo([[-54,-66],[120,-66],[120,66],[-54,66]]),
    axes: [geo([[-60,0],[140,0]]), geo([[9,-90],[33,90]])],
    zones: [{ id: 'ne', at: fr.toGeo([52,27]), use: 'turar' }, { id: 'sw', at: fr.toGeo([-20,-27]), use: 'yashil' }],
    parcels: [25,74].map((x,i) => ({ id: 'p' + i, use: i ? 'turar' : 'savdo', rings: [geo([[x,0],[x+49,0],[x+49,70],[x,70]])] })),
  });
  await page.click('[data-step=parsel]');
  await page.click('#stylePop');
  await page.click('[data-style=zona]');
  if (await page.locator('[data-style=zona]').isVisible()) await page.click('#stylePop');
  await page.waitForFunction(() => (window as any).__mr.scene.ctx?.roads?.some((r: any) => r.pts.length && Math.abs(r.pts[0][0] + 60) < 0.5), null, { timeout: 10000 });
  await page.evaluate(() => { const s = (window as any).__mr.scene; s.setView('plan'); s.frameView(-20, 0, 100); });
  await expect.poll(() => page.evaluate(() => (window as any).__mr.scene.world.children.filter((o: any) => o.userData.redLine).length)).toBeGreaterThan(1);
  const shot = process.env.GX_SHOTS;
  if (shot) {
    for (const [name, x] of [['tutashuv', -60], ['parsel', 21]] as const) {
      await page.evaluate(x => (window as any).__mr.scene.frameView(x, 0, 55), x);
      await page.waitForTimeout(900);
      await page.locator('#scene canvas').first().screenshot({ path: shot + '/' + name + '.png' });
    }
  }
  const count = await page.evaluate(() => {
    const s = (window as any).__mr.scene;
    let walk = 0, spill = 0, plots = 0, corners = 0;
    s.world.traverse((m: any) => {
      if (!m.isMesh) return;
      const p = m.geometry.attributes.position;
      if (m.userData.corrBase || m.userData.kochaQatlam === 'trotuar') {
        walk++;
        for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) + 60) < 3) spill++;
      }
      if (m.userData.block != null) {
        plots++;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = -p.getZ(i);
          if (Math.abs(y) < 8.5 && Math.abs(x - 21 - y * 2 / 15) < 5.5) corners++;
        }
      }
    });
    return { walk, spill, plots, corners };
  });
  expect(count.walk).toBeGreaterThan(0);
  expect(count.plots).toBeGreaterThanOrEqual(4);
  expect(count.spill).toBe(0);
  expect(count.corners).toBe(0);
});

test('eski hisobdan oʻtganda va undo/redo paytida ayni parsel tanlanadi', async ({ page }) => {
  const d = blankProject(), fr = frame(d.origin);
  delete d.streetGeometry;
  const geo = (r: XY[]) => r.map(fr.toGeo);
  d.site = { rings: [geo([[-100,-100],[100,-100],[100,100],[-100,100]])] };
  d.streets = [geo([[-150,0],[150,0]]), geo([[0,-150],[0,150]])].map((axis,i) => ({
    axis, id: 's' + i, profile: 'mahalla-15',
  }));
  for (const [x,y] of [[1,1],[-1,1],[-1,-1],[1,-1]]) {
    const id = 'z' + d.zones.length;
    d.zones.push({ id, at: fr.toGeo([50*x,50*y]), use: 'turar' });
    d.parcels.push({ id: 'p' + id, block: id, use: 'turar', rings: [geo([[0,0],[100*x,0],[100*x,100*y],[0,100*y]])] });
  }
  await page.goto('./');
  await page.click('#newP');
  await page.click('#newP-mr');
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.evaluate(d => (window as any).__mr.store.load(d), d);
  await page.click('[data-step=parsel]');
  await page.locator('[data-block="0"]').first().click();
  const results = await page.evaluate(() => {
    const ed = (window as any).__mr;
    const state = () => [ed.plan().blocks[ed.selBlock]?.parcelId, ed.scene.selBlock === ed.selBlock,
      ed.blockIndexAt([8,8]), ed.blockIndexAt([25,25]) != null];
    const before = state();
    ed.store.dispatch({ type: 'updateParcel', id: before[0], patch: { use: 'savdo' } });
    const after = state();
    ed.store.undo();
    const undo = state();
    ed.store.redo();
    return [before, after, undo, state()];
  });
  expect(results[0][0]).toMatch(/^pz/);
  for (const r of results) expect(r).toEqual([results[0][0], true, null, true]);

  // Ikkinchi tahrirda hujjat allaqachon yangi hisobda. Maydon tartibiga qarab tanlamaslik kerak.
  const shifted = geo([[12,-150],[12,150]]);
  const changes = await page.evaluate(axis => {
    const ed = (window as any).__mr;
    const selected = () => [ed.plan().blocks[ed.selBlock]?.parcelId, ed.scene.selBlock === ed.selBlock];
    const ids = [selected()];
    for (const command of [
      { type: 'setSettings', patch: { recon: true } },
      { type: 'updateStreet', id: 's1', patch: { axis } },
    ]) {
      ed.store.dispatch(command); ids.push(selected());
      ed.store.undo(); ids.push(selected());
      ed.store.redo(); ids.push(selected());
    }
    return ids;
  }, shifted);
  for (const state of changes) expect(state).toEqual([results[0][0], true]);
});
