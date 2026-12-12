import { test } from '../fx';
import * as fs from 'fs';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
test('paket: oldin/keyin', async ({ page }) => {
  test.setTimeout(400_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', String(process.env.RW || 420)); await page.fill('#rh', String(process.env.RH || 320)); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.length > 0, null, { timeout: 120_000 });
  await page.evaluate(() => { const m = (window as any).__mr; m.store.dispatch({ type: 'styleBuildings', ids: m.store.doc.buildings.map((b: any) => b.id), winPat: 'tasodifiy', bal: 'ochiq' }); });
  await page.waitForTimeout(2000);
  const out: any = {};
  for (const v of (process.env.VIEWS || 'axo,persp,plan').split(',')) {
    const r = await page.evaluate(async (v) => {
      const e = (window as any).__mr, s = e.scene, R = s.renderer;
      s.setView(v); s.frameDoc(e.store.doc); if (v !== 'plan') { if (s.cam === s.ortho) { s.ortho.zoom *= 2.2; s.ortho.updateProjectionMatrix(); } else { const d = s.persp.position.clone().sub(s.ctl.target).multiplyScalar(0.45); s.persp.position.copy(s.ctl.target).add(d); } } s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' });
      await new Promise(f => setTimeout(f, 1500));
      const frame = async () => { s.invalidate(true); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); return { calls: R.info.render.calls, tris: R.info.render.triangles, lines: R.info.render.lines }; };
      const px = () => { const c = R.domElement; return c.toDataURL('image/png'); };
      const rb = () => { const r: any[] = []; s.world.children.forEach((o: any) => { const m = o.material; if (!m || Array.isArray(m) || !m.transparent || !o.isMesh) return; r.push([m.type, m.opacity, m.colorWrite, m.depthWrite, m.depthTest, o.renderOrder, JSON.stringify(o.userData).slice(0, 60), JSON.stringify(m.userData).slice(0, 60), o.geometry.attributes.position.count, m.color && m.color.getHexString()]); }); return r.slice(0, 5).concat([r.length]); }; (window as any).__rb = rb();
      s.batch.enabled = false; const a = await frame(); const ia = px();
      s.batch.enabled = true; s.batch.flush(); const b = await frame(); const ib = px();
      const gl = R.getContext(), W = R.domElement.width, H = R.domElement.height;
      const grab = () => { const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const cmp = (x: Uint8Array, y: Uint8Array) => { let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 40) n++; return n; };
      const cam = s.rcam();
      s.batch.enabled = false; R.render(s.scene, cam); const A = grab();
      s.batch.enabled = true; s.batch.flush(); let undo = s.batch.begin(); R.render(s.scene, cam); const B = grab(); undo();
      (window as any).__dbg = cmp(A, B) + ' / ' + (W * H);
      let n = 0; s.world.traverse(() => n++); (window as any).__dbg0 = eval(`const s = __mr.scene; const r = {}; const mats = new Set();
for (const o of s.world.children) { const m = o.material; const k = [o.type, o.visible, o.layers.mask, Array.isArray(m) ? 'arr' : m?.type, m?.transparent, !!o.customDepthMaterial, o.geometry ? Object.keys(o.geometry.attributes).join('+') + (o.geometry.index ? 'i' : '') : '-'].join('|'); r[k] = (r[k] || 0) + 1; if (m && !Array.isArray(m)) mats.add(m.id); }
JSON.stringify({ r, mats: mats.size, n: s.world.children.length });
`);
      return { rb: (window as any).__rb, dbg: (window as any).__dbg, off: a, on: b, stats: s.batch.stats, objs: n, ia, ib, buildings: e.store.doc.buildings.length };
    }, v);
    const save = (d: string, f: string) => fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'));
    save(r.ia, `/tmp/paket-${v}-oldin.png`); save(r.ib, `/tmp/paket-${v}-keyin.png`); delete r.ia; delete r.ib;
    out[v] = r;
  }
  console.log(JSON.stringify(out));
});
