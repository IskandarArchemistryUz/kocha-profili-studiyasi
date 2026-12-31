import { test, expect, rectSite } from './fx';

test('Toposyomka masshtabi — qarshi burchak joyida qoladi, relyef va sahna undo/redo bilan yangilanadi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await page.click('#newP');
  await page.click('#newP-mr');
  await page.click('[data-step=uchastka]');
  await rectSite(page, 160, 120);
  await page.evaluate(() => {
    const ed = (window as any).__mr, { context, origin } = ed.store.doc;
    const radius = context.radius, step = 10, n = Math.round(2 * radius / step) + 1;
    ed.ctxMgr.current = {
      v: 1, center: origin, radius, fetched: '2026-12-08T00:00:00Z', missing: [],
      osm: { roads: [], buildings: [], green: [], water: [], waterways: [], rails: [], trees: [] },
      terrain: { n, step, radius, center: origin, h: new Float32Array(n * n).fill(400), min: 400, max: 400 },
    };
    ed.store.dispatch({ type: 'setContext', patch: { loaded: true } });
  });

  // Mahalliy koordinatalar, 100 × 100 m. Sharqqa 3 % nishab, balandlik 410–413 m.
  const rows: string[] = [];
  for (let north = 0; north <= 100; north += 5) for (let east = 0; east <= 100; east += 5) {
    rows.push(`${rows.length + 1};${7000 + north};${3000 + east};${(410 + .03 * east).toFixed(3)}`);
  }
  const picker = page.waitForEvent('filechooser');
  await page.click('#topoAdd');
  await (await picker).setFiles({ name: 'masshtab.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n')) });
  await expect(page.locator('#topoLocal')).toBeVisible({ timeout: 20_000 });

  // Bir xil 40 m kesimdagi farq ham relyef toʻrida, ham 3D sahnada oʻzgarishi kerak.
  const terrain = () => page.evaluate(() => {
    const ed = (window as any).__mr, t = ed.store.doc.topo, g = ed.ctxMgr.current.terrain;
    const c = (g.n - 1) / 2, at = (x: number) => g.h[c * g.n + c + Math.round(x / g.step)];
    return {
      scale: t.fit?.scale ?? 1, zmin: t.zmin, zmax: t.zmax,
      area: Math.round(g.topo?.ha * 10_000),
      grid: Math.round((at(20) - at(-20)) * 100),
      scene: Math.round((ed.scene.H(20, 0) - ed.scene.H(-20, 0)) * 100),
    };
  });
  const verify = (scale: number, area: number, cm: number) => expect.poll(terrain, { timeout: 15_000 })
    .toEqual({ scale, zmin: 410, zmax: 413, area, grid: cm, scene: cm });
  await verify(1, 10_000, 120);

  await page.click('#topoFit');
  const pct = page.locator('#tfScale');
  await expect(page.locator('.tf-hc')).toBeVisible();
  await expect(pct).toBeDisabled();
  await expect(page.locator('.tf-grip')).toHaveCount(0);
  await page.click('#tfUnlock');
  await expect(page.locator('.tf-grip')).toHaveCount(4);
  const corner = (i: number) => page.locator('.tf-grip.g' + i).evaluate(el => {
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await page.locator('.tf-grip.g2').hover();
  const a = await corner(0), b = await corner(2);
  await page.mouse.down();
  await page.mouse.move(a.x + .7 * (b.x - a.x), a.y + .7 * (b.y - a.y), { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('.tf-grip.g0.pin')).toBeVisible();
  expect(Math.abs(Number(await pct.inputValue()) - 70)).toBeLessThan(1);
  const fixed = await corner(0);
  expect(Math.hypot(fixed.x - a.x, fixed.y - a.y)).toBeLessThan(2);

  // Son bilan ham oʻsha tayanchga nisbatan oʻlchanadi. Markaz ikkala oʻqda 10 m ga siljiydi.
  await pct.fill('80');
  await page.click('#tfSave');
  await verify(.8, 6400, 150);
  expect(await page.evaluate(() => (window as any).__mr.store.doc.topo.fit)).toMatchObject({ dx: -10, dy: -10, rot: 0, scale: .8 });
  await page.keyboard.press('Control+z');
  await verify(1, 10_000, 120);
  await page.keyboard.press('Control+Shift+z');
  await verify(.8, 6400, 150);

  // Qayta ochganda tutqichlar yopiq. Siljish va burilish oʻzgarmasa ham masshtab keshni yangilaydi.
  await page.click('#topoFit');
  await expect(page.locator('.tf-hc')).toBeVisible();
  await expect(pct).toHaveValue('80');
  await expect(pct).toBeDisabled();
  await page.click('#tfUnlock');
  await pct.fill('90');
  await page.click('#tfSave');
  await verify(.9, 8100, 133);
});
