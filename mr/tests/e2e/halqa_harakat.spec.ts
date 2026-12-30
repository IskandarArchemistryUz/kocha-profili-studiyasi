import { expect, test } from './fx';
import { frame } from '../../src/core/geo';
import { profileById } from '../../src/core/profiles';

declare const process: { env: { GX_SHOTS?: string } };

for (const [kind, preset, shot] of [
  ['avtobus', 's-r4brt', 'velo-brt'],
  ['tramvay', 's-tramm', 'velo-tram'],
] as const) {
  test(`Aylanmada velohalqa va markazdagi ${kind} yoʻlagi`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.setViewportSize({ width: 1600, height: 960 });
    await page.goto('./');
    await page.click('#newP');
    await page.click('#newP-mr');
    await page.waitForFunction(() => !!(window as any).__mr?.store);

    const origin = await page.evaluate(() => (window as any).__mr.store.doc.origin);
    const { toGeo } = frame(origin);
    // Magistralning ikki chetiga Koʻchasozdagi kabi veloyoʻlak qoʻshamiz.
    const base = profileById(preset);
    const parts = base.parts.slice();
    parts.splice(-2, 0, { k: 'velo', w: 1.8 });
    parts.splice(2, 0, { k: 'velo', w: 1.8 });
    await page.evaluate(({ site, main, side, profile, preset }) => {
      const { store } = (window as any).__mr;
      store.dispatch({ type: 'setSite', rings: [site] });
      store.dispatch({ type: 'addStreet', axis: main, profile: preset });
      store.dispatch({ type: 'applyProfile', streets: [store.doc.streets[0].id], profile });
      store.dispatch({ type: 'addStreet', axis: side, profile: 's-r2b' });
    }, {
      site: [toGeo([-125, -95]), toGeo([125, -95]), toGeo([125, 95]), toGeo([-125, 95])],
      main: [toGeo([-125, 0]), toGeo([125, 0])],
      side: [toGeo([0, -95]), toGeo([0, 95])],
      profile: { ...base, id: shot, parts }, preset,
    });
    await page.click('[data-step=parsel]');
    await page.click('#stylePop');
    await page.click('[data-style=zona]');
    if (await page.locator('[data-style=zona]').isVisible()) await page.click('#stylePop');

    const change = (around: boolean) => page.evaluate(around => {
      const { scene, store } = (window as any).__mr;
      const r = { id: 'R', at: store.doc.origin, r: 22, kind: 'katta' };
      store.dispatch({ type: 'setRounds', rounds: [around ? { ...r, transit: 'around' } : r] });
      scene.setView('plan');
      scene.frameView(-20, 0, 88);
    }, around);

    // Uchburchaklar ichidagi nuqtalarni tekshiramiz. Masalan, markazni
    // qoplagan toʻrtburchakning uchlari markazdan uzoqda boʻlishi mumkin.
    const read = () => page.evaluate(kind => {
      const layers = (window as any).__mr.scene.streetGeoKey?.sg.layers;
      if (!layers?.[kind]?.length || !layers.velo?.length) return null;
      const covers = (a: number[], x: number, y: number) => {
        const cross = (u: number, v: number) =>
          (a[v] - a[u]) * (y + a[u + 2]) + (a[v + 2] - a[u + 2]) * (x - a[u]);
        for (let i = 0; i < a.length; i += 9) {
          const p = cross(i, i + 3), q = cross(i + 3, i + 6), r = cross(i + 6, i);
          if (Math.abs(p + q + r) < 1e-8) continue;
          if (Math.min(p, q, r) >= -1e-7 || Math.max(p, q, r) <= 1e-7) return true;
        }
        return false;
      };
      const gaps: number[] = [];
      const radius = 22 + 5 + 1.8 / 2;
      for (let deg = 0; deg < 360; deg += 5) {
        const t = deg * Math.PI / 180;
        if (!covers(layers.velo, radius * Math.cos(t), radius * Math.sin(t))) gaps.push(deg);
      }
      return {
        gaps,
        center: covers(layers[kind], 0, 1),
        bend: covers(layers[kind], -6.44, 6.44),
        approaches: [-65, 65].every(x => covers(layers[kind], x, 1)),
        finite: Object.values(layers as Record<string, number[]>).every(a => a.every(Number.isFinite)),
      };
    }, kind);

    await change(false);
    const through = { gaps: [], bend: false, center: true, approaches: true, finite: true };
    await expect.poll(read).toEqual(through);
    if (process.env.GX_SHOTS) {
      await page.mouse.move(4, 4);
      await page.waitForTimeout(700);
      await page.locator('#scene canvas').first().screenshot({ path: `${process.env.GX_SHOTS}/${shot}.png` });
    }
    await change(true);
    await expect.poll(read).toEqual({ ...through, center: false });
    await change(false);
    await expect.poll(read).toEqual(through);
    // Oʻq markazda 90° ga buriladi. Oddiy ko‘cha qolgan ikki kirishda.
    await page.evaluate(({ a, b }) => {
      const { store } = (window as any).__mr;
      const [p, q] = store.doc.streets;
      store.dispatch({ type: 'updateStreet', id: p.id, patch: { axis: a } });
      store.dispatch({ type: 'updateStreet', id: q.id, patch: { axis: b } });
    }, {
      a: [toGeo([-125, 0]), origin, toGeo([0, 95])],
      b: [toGeo([125, 0]), origin, toGeo([0, -95])],
    });
    await expect.poll(read).toEqual({ ...through, center: false, bend: true, approaches: false });
    if (process.env.GX_SHOTS) {
      await page.waitForTimeout(500);
      await page.locator('#scene canvas').first().screenshot({ path: `${process.env.GX_SHOTS}/${shot}-burilish.png` });
    }
    expect(errors).toEqual([]);
  });
}
