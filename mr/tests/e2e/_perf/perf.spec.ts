import { test, type BrowserContext } from '../fx';
import * as fs from 'fs';

// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
const O = [69.2797, 41.3111];
const kx = 111_320 * Math.cos(O[1] * Math.PI / 180), ky = 111_132;
const ll = (x: number, y: number) => ({ lon: O[0] + x / kx, lat: O[1] + y / ky });
/** Toshkentga oʻxshash zich shahar: 1,6 × 1,6 km, koʻchalar 100 m da, har kvartalda 4 bino, koʻcha daraxtlari */
function city() {
  const el: unknown[] = []; let id = 1; const R = 800;
  for (let c = -R; c <= R; c += 100) {
    el.push({ type: 'way', id: id++, tags: { highway: c % 400 === 0 ? 'primary' : 'residential' }, geometry: [ll(c, -R), ll(c, R)] });
    el.push({ type: 'way', id: id++, tags: { highway: c % 400 === 0 ? 'primary' : 'residential' }, geometry: [ll(-R, c), ll(R, c)] });
  }
  for (let bx = -R + 50; bx < R; bx += 100) for (let by = -R + 50; by < R; by += 100) {
    if (Math.abs(bx) < 120 && Math.abs(by) < 120) continue;
    for (const [dx, dy] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) {
      const x = bx + dx, y = by + dy, lv = 2 + ((Math.abs(x * 7 + y * 13) / 10) % 14 | 0);
      el.push({ type: 'way', id: id++, tags: { building: 'apartments', 'building:levels': String(lv) }, geometry: [ll(x - 15, y - 9), ll(x + 15, y - 9), ll(x + 15, y + 9), ll(x - 15, y + 9), ll(x - 15, y - 9)] });
    }
  }
  return { elements: el };
}
async function mockNet(ctx: BrowserContext) {
  await ctx.route(/overpass|interpreter/, r => r.fulfill({ json: city() }));
  await ctx.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap/, r => r.fulfill({ status: 404, body: '' }));
}

test('perf', async ({ page, context }) => {
  test.setTimeout(420_000);
  await mockNet(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '200'); await page.fill('#rh', '160'); await page.click('#rectSite');
  await page.click('#ctxLoad').catch(() => {});
  await page.waitForFunction(() => !!(window as any).__mr.scene.ctx?.group.getObjectByName('daraxtlar'), null, { timeout: 60_000 }).catch(() => {});
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.length > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
  const cpu = await page.evaluate(async () => {
    const m = (window as any).__mr, s = m.scene, R = s.renderer, out: any = {};
    const T = (f: () => void, n = 5) => { const ts: number[] = []; for (let i = 0; i < n; i++) { const t = performance.now(); f(); ts.push(performance.now() - t); } ts.sort((a, b) => a - b); return +ts[n >> 1].toFixed(1); };
    out.update = T(() => { s.lastDoc = null; s.update(m.store.doc); }, 3);
    const cam = s.rcam(); out.fitSprites = T(() => s.fitSprites(cam), 20);
    out.onView = T(() => s.onView?.(), 20);
    // zoom sequence: long tasks + rebuild calls
    const lt: number[] = []; const po = new PerformanceObserver(l => l.getEntries().forEach(e => lt.push(e.duration))); po.observe({ type: 'longtask', buffered: false });
    let ups = 0, rb = 0; const u0 = s.update.bind(s), r0 = s.rebuildBuildings.bind(s); s.update = (...a: any[]) => { ups++; return u0(...a); }; s.rebuildBuildings = (...a: any[]) => { rb++; return r0(...a); };
    s.setView('persp'); await new Promise(f => setTimeout(f, 600));
    const el = R.domElement, bb = el.getBoundingClientRect();
    const frames: number[] = []; let last = performance.now(); let run = true; const tick = () => { const t = performance.now(); frames.push(t - last); last = t; if (run) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    for (let i = 0; i < 24; i++) { el.dispatchEvent(new WheelEvent('wheel', { deltaY: i < 12 ? -120 : 120, clientX: bb.left + bb.width / 2, clientY: bb.top + bb.height / 2, bubbles: true })); await new Promise(f => setTimeout(f, 120)); }
    await new Promise(f => setTimeout(f, 1500)); run = false; po.disconnect();
    s.update = u0; s.rebuildBuildings = r0;
    frames.sort((a, b) => a - b);
    out.zoom = { updates: ups, rebuilds: rb, longTasks: lt.length, longMax: Math.round(Math.max(0, ...lt)), longSum: Math.round(lt.reduce((a, b) => a + b, 0)), frameP50: Math.round(frames[frames.length >> 1]), frameP95: Math.round(frames[Math.floor(frames.length * 0.95)]) };
    return out;
  });
  console.log('CPU', JSON.stringify(cpu));
  const res = await page.evaluate(async () => {
    const s = (window as any).__mr.scene, R = s.renderer, gl = R.getContext();
    const sync = () => { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    s.setView('axo'); await new Promise(f => setTimeout(f, 800));
    const cam = s.rcam();
    const bench = (shadow: boolean, n = 12) => { const ts: number[] = []; let info: any = null;
      for (let i = 0; i < n; i++) { if (shadow) R.shadowMap.needsUpdate = true; const t = performance.now(); R.render(s.scene, cam); sync(); ts.push(performance.now() - t); info = { calls: R.info.render.calls, tris: R.info.render.triangles, lines: R.info.render.lines }; }
      ts.sort((a, b) => a - b); return { ms: +ts[n >> 1].toFixed(1), ...info }; };
    const out: any = { pr: R.getPixelRatio(), size: [R.domElement.width, R.domElement.height], programs: R.info.programs.length, geos: R.info.memory.geometries, tex: R.info.memory.textures, shadowMap: s.sun.shadow.mapSize.x };
    out.base = bench(false); out.baseShadow = bench(true);
    // breakdown by top-level groups
    const groups: any = {};
    const add = (k: string, o: any) => { const g = groups[k] ??= { obj: 0, tris: 0, inst: 0, cast: 0 }; g.obj++; const geo = o.geometry; if (!geo) return; const n = (geo.index ? geo.index.count : geo.attributes.position?.count || 0) / 3; const ic = o.isInstancedMesh ? o.count : 1; g.tris += Math.round(n * ic); if (o.isInstancedMesh) g.inst += ic; if (o.castShadow) g.cast++; };
    s.scene.traverseVisible((o: any) => { if (!o.isMesh && !o.isLine && !o.isPoints && !o.isSprite) return; let p = o, path: string[] = []; while (p && p !== s.scene) { path.unshift(p.name || p.type); p = p.parent; } const k = path.slice(0, 2).join('/') + (o.isInstancedMesh ? ' [inst]' : o.isLine ? ' [line]' : ''); add(k, o); });
    out.groups = Object.fromEntries(Object.entries(groups).sort((a: any, b: any) => b[1].tris - a[1].tris).slice(0, 25));
    // idle renders
    let n = 0, ns = 0; const orig = R.render.bind(R); R.render = (...a: any[]) => { n++; if (R.shadowMap.needsUpdate) ns++; return orig(...a); };
    await new Promise(f => setTimeout(f, 2000)); out.idle2s = { renders: n, shadow: ns };
    n = 0; ns = 0; for (let i = 0; i < 20; i++) { s.ctl.dispatchEvent({ type: 'change' }); await new Promise(f => requestAnimationFrame(f)); } await new Promise(f => setTimeout(f, 1200)); out.orbit20 = { renders: n, shadow: ns };
    R.render = orig;
    // experiments
    const exp: any = {};
    const sm = s.sun.shadow.mapSize.x;
    R.shadowMap.enabled = false; s.scene.traverse((o: any) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); bench(false, 3); exp.noShadow = bench(false); R.shadowMap.enabled = true; s.scene.traverse((o: any) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); bench(true, 3);
    for (const sz of [2048, 1024]) { s.sun.shadow.mapSize.setScalar(sz); s.sun.shadow.map?.dispose(); s.sun.shadow.map = null; exp['shadow' + sz] = bench(true); }
    s.sun.shadow.mapSize.setScalar(sm); s.sun.shadow.map?.dispose(); s.sun.shadow.map = null; bench(true, 2);
    const hide = (pred: (o: any) => boolean) => { const h: any[] = []; s.scene.traverse((o: any) => { if (o.visible && pred(o)) { o.visible = false; h.push(o); } }); return () => h.forEach(o => o.visible = true); };
    let un = hide(o => o.isLine); exp.noLines = bench(false); exp.noLinesShadow = bench(true); un();
    un = hide(o => o.isInstancedMesh); exp.noInstanced = bench(false); exp.noInstancedShadow = bench(true); un();
    un = s.ctx ? hide(o => o === s.ctx.group) : () => {}; exp.noCtx = bench(false); exp.noCtxShadow = bench(true); un();
    un = hide(o => o === s.world); exp.noWorld = bench(false); exp.noWorldShadow = bench(true); un();
    const pr = R.getPixelRatio(); R.setPixelRatio(1); s.resize(false); exp.pr1 = bench(false); R.setPixelRatio(pr); s.resize(false);
    out.exp = exp;
    return out;
  });
  fs.writeFileSync(process.env.PERF_OUT || '/tmp/perf.json', JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
});
