import { test, expect } from './fx';
import { frame } from '../../src/core/geo';

test('BRT va aylanma, turini almashtirish va qaytarish', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./');
  await page.click('#newP');
  await page.click('#newP-mr');
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  const origin = await page.evaluate(() => (window as any).__mr.store.doc.origin);
  const { toGeo } = frame(origin);
  await page.evaluate(({ site, axes }) => {
    const ed = (window as any).__mr;
    ed.store.dispatch({ type: 'setSite', rings: [site] });
    axes.forEach((axis, i) => ed.store.dispatch({ type: 'addStreet', axis, profile: i ? 'mahalla-15' : 's-r4brt' }));
  }, {
    site: [toGeo([-120,-90]),toGeo([120,-90]),toGeo([120,90]),toGeo([-120,90])],
    axes: [[toGeo([-120,0]),toGeo([120,0])], [toGeo([0,-90]),toGeo([0,90])]],
  });
  await page.click('[data-step=parsel]');
  await page.click('#stylePop');
  await page.click('[data-style=zona]');
  if (await page.locator('[data-style=zona]').isVisible()) await page.click('#stylePop');
  const change = async (r: number, around = false) => page.evaluate(({r, around}) => {
    const ed = (window as any).__mr;
    ed.store.dispatch({ type: 'setRounds', rounds: r ? [{ id:'R', r, at:ed.store.doc.origin, transit: around ? 'around' : 'auto' }] : [] });
    ed.scene.setView('plan'); ed.scene.frameView(0, 0, 65);
  }, { r, around });
  const read = () => page.evaluate(() => {
    const scene = (window as any).__mr.scene;
    const g = scene.streetGeoKey?.sg;
    if (!g) return -1;
    let closest = Infinity;
    for (let i = 0; i < g.layers.avtobus.length; i += 3)
      closest = Math.min(closest, Math.abs(g.layers.avtobus[i]));
    return closest;
  });
  await change(22, true);
  await expect.poll(read).toBeGreaterThan(42);
  if (process.env.GX_SHOTS) {
    await page.waitForTimeout(700);
    await page.locator('#scene canvas').first().screenshot({ path: process.env.GX_SHOTS + '/aylanma.png' });
  }
  await change(14, true);
  await expect.poll(read).toBeLessThan(42);
  await expect.poll(read).toBeGreaterThan(30);
  await change(14);
  await expect.poll(read).toBeLessThan(2);
  await change(0);
  await expect.poll(read).toBeLessThan(9);
});
