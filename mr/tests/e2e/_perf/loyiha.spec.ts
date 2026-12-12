import { test } from '../fx';
import * as fs from 'fs';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
test('loyiha: paket oldin/keyin', async ({ page, context }) => {
  test.setTimeout(500_000);
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.waitForSelector('#openFile');
  const inp = page.locator('input[type=file]').first(); await inp.setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(4000);
  const out: any = {};
  for (const v of ['axo']) {
    const r = await page.evaluate(async (v) => {
      const e = (window as any).__mr, s = e.scene, R = s.renderer;
      s.setView(v); s.frameDoc(e.store.doc); s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' }); await new Promise(f => setTimeout(f, 2000));
      const cam = s.rcam(), gl = R.getContext(), W = R.domElement.width, H = R.domElement.height;
      const grab = () => { const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const cmp = (x: Uint8Array, y: Uint8Array) => { let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 40) n++; return n; };
      const bench = (n = 6) => { const ts: number[] = []; let info: any; for (let i = 0; i < n; i++) { const undo = s.batch.begin(); (window as any).__bd = [s.world.children.filter((o: any) => o.visible).length, s.batch.group.visible, undo.toString().length, s.batch.fp, s.batch.fingerprint(), s.batch.enabled]; const t = performance.now(); R.render(s.scene, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); ts.push(performance.now() - t); info = { calls: R.info.render.calls, tris: R.info.render.triangles, lines: R.info.render.lines }; undo(); } ts.sort((a, b) => a - b); return { ms: +ts[n >> 1].toFixed(0), ...info, bd: (window as any).__bd }; };
      s.batch.enabled = false; const a = bench(); const A = grab(); const png1 = R.domElement.toDataURL('image/png');
      s.batch.enabled = true; s.batch.flush(); const u0 = s.batch.begin(); let vis = 0; s.world.children.forEach((o: any) => { if (o.visible) vis++; }); const gv = s.batch.group.visible, gn = s.batch.group.children.length; u0(); const b = bench(); const undo = s.batch.begin(); R.render(s.scene, cam); const B = grab(); const png2 = R.domElement.toDataURL('image/png'); undo();
      const bb = e.store.doc.buildings[0], f0 = bb.floors, E: any[] = [];
      for (let i = 0; i < 2; i++) { const t = performance.now(); e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { floors: f0 + (i % 2 ? 0 : 1) } }); const t1 = performance.now(); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); const t2 = performance.now(); await new Promise(f => setTimeout(f, 1200)); E.push({ sync: Math.round(t1 - t), toFrame: Math.round(t2 - t), rebuild: s.batch.stats.ms, builds: s.batch.stats.builds }); }
      const c2 = bench();
      let n = 0; s.world.traverse(() => n++);
      const tops: any = {}; s.scene.children.forEach((c: any) => { let m = 0, mats = new Set(); c.traverseVisible((o: any) => { if (o.isMesh || o.isLine || o.isSprite) { m++; const M = o.material; for (const x of Array.isArray(M) ? M : [M]) mats.add(x.id); } }); tops[(c.name || c.type) + '#' + c.id] = { vis: m, mats: mats.size, kids: c.children.length, ud: JSON.stringify(c.userData).slice(0, 40) }; }); const ulk = s.ul ? [...s.ul.keys()] : null;
      return { edit: E, afterEdit: c2, off: a, on: b, diffPx: cmp(A, B), total: W * H, stats: s.batch.stats, objs: n, png1, png2 };
    }, v);
    const save = (d: string, f: string) => fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'));
    save(r.png1, `/tmp/loyiha/${v}-oldin.png`); save(r.png2, `/tmp/loyiha/${v}-keyin.png`); delete r.png1; delete r.png2;
    out[v] = r;
  }
  console.log(JSON.stringify(out));
});
