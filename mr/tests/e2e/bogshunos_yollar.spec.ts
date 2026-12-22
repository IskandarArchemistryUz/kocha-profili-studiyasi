import { test, expect } from './fx';

/* 22.12 (egasi: «bogʻ yoʻllari» prototipi). Hisob qoidalari — tests/unit/bogshunos_tarmoq.test.ts da; bu yerda — foydalanuvchi koʻradigan oqim:
   bogʻ xaritadan tanlanadi, yuklanadi, uch variantda ham yoʻllar bitta tarmoq, haykal atrofidagi halqa xaritada ham aniq aylana. */
const LAT = 41.31184, LON = 69.27952, KY = 111320, KX = KY * Math.cos(LAT * Math.PI / 180), R = 20;
const n = (x: number, y: number) => ({ lat: LAT + y / KY, lon: LON + x / KX });
const way = (id: number, tags: Record<string, string>, p: [number, number][]) => ({ type: 'way', id, tags, geometry: p.map(q => n(q[0], q[1])) });
const halqa = Array.from({ length: 13 }, (_, i): [number, number] => [R * Math.cos(i % 12 * Math.PI / 6), R * Math.sin(i % 12 * Math.PI / 6)]);
const PARK = way(1, { leisure: 'park', name: 'Sinov bogʻi' }, [[-110, -90], [110, -90], [110, 90], [-110, 90], [-110, -90]]);
const ICHI = [
  way(2, { highway: 'footway' }, halqa),
  way(3, { highway: 'footway' }, [[-110, 0], [-R, 0]]),            // gʻarbiy darvozadan halqagacha
  way(4, { highway: 'footway' }, [[34, 0], [110, 0]]),             // sharqdagi yoʻl halqaga 14 m yetmaydi
  way(5, { highway: 'footway' }, [[-60, 90], [-60, 45], [-20, 45]]),   // shimoldagi yoʻl hech qayerga ulanmagan
  ...[[-130, -110, 130, -110], [130, -110, 130, 110], [130, 110, -130, 110], [-130, 110, -130, -110]].map((q, i) => way(10 + i, { highway: 'residential' }, [[q[0], q[1]], [q[2], q[3]]])),
  { type: 'node', id: 20, tags: { historic: 'monument', name: 'Haykal' }, ...n(0, 0) },
];

test('Bogʻ yoʻllari: uch variantda ham bitta tarmoq, haykal halqasi xaritada aniq aylana', async ({ page }) => {
  test.setTimeout(120_000);
  const json = (o: unknown) => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(o) });
  let k = 0; await page.route(/\/data\/overpass/, r => r.fulfill(json({ elements: k++ ? [PARK, ...ICHI] : [PARK] })));
  await page.route(/\/data\/trees/, r => r.fulfill(json({ trees: [] })));
  const errs: string[] = []; page.on('pageerror', e => errs.push(String(e.message ?? e)));
  const tinch = () => expect(page.locator('#bgStatus')).toBeHidden({ timeout: 60_000 });
  const ot = async (q: number) => { await page.click(`[data-step="${q}"]`); await expect(page.locator(`[data-step="${q}"]`)).toHaveAttribute('aria-current', 'step', { timeout: 40_000 }); await tinch(); };

  await page.goto('bogshunos.html'); await page.click('#pwNew'); await page.waitForURL(/bogshunos\.html\?p=s_\w+/);
  await page.waitForFunction(() => !!(window as any).bgMap?.getSource?.('bg-site'));
  const c = await page.evaluate(q => { const m = (window as any).bgMap; m.jumpTo({ center: q, zoom: 16.5 }); const b = m.getContainer().getBoundingClientRect(), s = m.project(q); return [b.left + s.x, b.top + s.y]; }, [LON, LAT]);
  await page.mouse.click(c[0], c[1]); await expect(page.locator('#bgKind')).toBeVisible({ timeout: 40_000 });
  await ot(2); await page.click('#bgLoad'); await expect(page.locator('[data-step="3"]')).toHaveAttribute('aria-current', 'step', { timeout: 60_000 }); await tinch();
  await ot(5); await expect(page.locator('.bg-var')).toHaveCount(3, { timeout: 60_000 });

  for (const V of ['A', 'B', 'C']) {
    await ot(5); await page.locator('#bgVarSeg button', { hasText: V }).first().click(); await tinch();
    // xaritada chizilgan halqa: kesmalar uchi va oʻrtasining markazdan uzoqligi (farqi — «burchakliligi») va necha gradus chizilgani
    const h = await page.evaluate(async ([lon, lat, kx, ky, r]) => {
      const m = (window as any).bgMap; m.jumpTo({ center: [lon, lat], zoom: 16.5 }); await new Promise(ok => { m.once('idle', ok); setTimeout(ok, 5000); });
      const xy = (q: number[]) => [(q[0] - lon) * kx, (q[1] - lat) * ky], bor = new Set<number>(), uz: number[] = [];
      for (const f of m.queryRenderedFeatures({ layers: ['bg-vpath'] })) for (const g of f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [f.geometry.coordinates]) for (let i = 1; i < g.length; i++) {
        const a = xy(g[i - 1]), b = xy(g[i]), on = (p: number[]) => Math.abs(Math.hypot(p[0], p[1]) - r) < 0.6; if (!on(a) || !on(b)) continue;
        const u = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], A = Math.atan2(a[1], a[0]), d = Math.atan2(Math.sin(Math.atan2(b[1], b[0]) - A), Math.cos(Math.atan2(b[1], b[0]) - A));
        uz.push(Math.hypot(a[0], a[1]), Math.hypot(u[0], u[1]), Math.hypot(b[0], b[1])); for (let j = 0; j <= 90; j++) bor.add(Math.floor(((A + d * j / 90) * 180 / Math.PI + 360) % 360));
      }
      return { farq: Math.max(...uz) - Math.min(...uz), gradus: bor.size };
    }, [LON, LAT, KX, KY, R]);
    expect(h.gradus, `${V}: halqa toʻliq chizilgan`).toBeGreaterThan(340);
    expect(h.farq, `${V}: halqa radiuslari farqi, m`).toBeLessThan(0.12);
    await ot(6); await expect(page.locator('#bgBody'), V).toContainText(/Yoʻllar tarmogʻi[^]{0,40}bitta tarmoq/);
  }
  expect(errs, errs.join('\n')).toEqual([]);
});
