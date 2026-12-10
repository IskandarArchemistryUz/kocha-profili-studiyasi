import { test } from '../fx';
import * as fs from 'fs';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
test.use({ deviceScaleFactor: 2, viewport: { width: 1200, height: 760 } });
// 10.12: tushuntirish rasmlari — oddiy / tanlangan, yaqin koʻrinish va uning uchburchak toʻri, toifalar rangda
test('rasm: tushuntirish kadrlari', async ({ page, context }) => {
  test.setTimeout(900_000);
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.waitForSelector('#openFile');
  await page.locator('input[type=file]').first().setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(8000);
  const shot = async (name: string) => { await page.waitForTimeout(1800); const d = await page.evaluate(() => { const s = (window as any).__mr.scene, R = s.renderer; const undo = s.batch.begin(); R.render(s.scene, s.rcam()); undo(); return R.domElement.toDataURL('image/png'); }); fs.writeFileSync(`/tmp/loyiha/rasm/${name}.png`, Buffer.from(d.split(',')[1], 'base64')); };
  const info: any = {};
  // tanlov kadri: oʻrta bino atrofida persp (≈ 250 m)
  const pickBi = () => page.evaluate(() => { const e = (window as any).__mr, s = e.scene, P = s.bctx.P3; let cx = 0, cy = 0; P.forEach((p: any) => { cx += p.ring[0][0] / P.length; cy += p.ring[0][1] / P.length; }); let bi = 0, bd = 1e9; P.forEach((p: any, i: number) => { const d = Math.hypot(p.ring[0][0] - cx, p.ring[0][1] - cy), b = e.store.doc.buildings[i]; if (d < bd && b.floors >= 7 && !b.gen?.kind?.startsWith('uy')) { bd = d; bi = i; } }); return bi; });
  const cam = (bi: number, off: number[]) => page.evaluate(([bi, ox, oy, oz]) => { const e = (window as any).__mr, s = e.scene, P = s.bctx.P3[bi]; s.setView('persp'); const x = P.ring[0][0], y = P.ring[0][1], z = (P.base + P.top) / 2; s.ctl.target.set(x, z * 0.6, -y); s.rcam().position.set(x + ox, z + oy, -y + oz); s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' }); }, [bi, ...off]);
  const bi0 = await pickBi();
  await cam(bi0, [120, 110, 140]); await page.waitForTimeout(2500);
  await shot('a1-oddiy');
  // eng koʻp qoʻshnisi bor oʻrta bino — tanlash
  info.sel = await page.evaluate(() => { const e = (window as any).__mr, s = e.scene, P = s.bctx.P3; let cx = 0, cy = 0; P.forEach((p: any) => { cx += p.ring[0][0] / P.length; cy += p.ring[0][1] / P.length; }); let bi = 0, bd = 1e9; P.forEach((p: any, i: number) => { const d = Math.hypot(p.ring[0][0] - cx, p.ring[0][1] - cy), b = e.store.doc.buildings[i]; if (d < bd && b.floors >= 7 && !b.gen?.kind?.startsWith('uy')) { bd = d; bi = i; } }); const b = e.store.doc.buildings[bi]; e.sel = b.id; s.select(b.id); e.renderAll(); return { bi, id: b.id, floors: b.floors, at: P[bi].ring[0] }; });
  await shot('a2-tanlangan');
  await page.evaluate(() => { const e = (window as any).__mr, s = e.scene; e.sel = null; s.select(null); e.renderAll(); });
  // yaqin koʻrinish (persp): tanlangan bino atrofida
  await cam(info.sel.bi, [42, 26, 48]);
  await page.waitForTimeout(2500);
  info.lod = await page.evaluate(() => { const s = (window as any).__mr.scene; s.refreshLod?.(); return s.detIds.size; });
  await page.waitForTimeout(2000);
  await shot('b1-yaqin');
  info.yaqinTarkib = await page.evaluate(() => { const s = (window as any).__mr.scene, R = s.renderer; s.batch.enabled = false; R.render(s.scene, s.rcam()); const a = { calls: R.info.render.calls, tri: R.info.render.triangles }; s.batch.enabled = true; let fac = 0, bal = 0, hajm = 0, tree = 0, all = 0; for (const root of s.world.children) root.traverse((o: any) => { if (!o.isMesh || !o.visible || !o.geometry) return; const g = o.geometry, n = Math.round((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); all += n; if (o.userData.tree || root.userData.tree) tree += n; else if (root.userData.bOwner) { const m = o.material; if (!Array.isArray(m) && m?.userData?.cache) fac += n; else if (Array.isArray(m)) hajm += n; else bal += n; } }); return { ...a, lod: s.detIds.size, fasadDetal: fac, balkonTom: bal, hajm, daraxt: tree, jami: all }; });
  // uchburchak toʻri: bino obyektlari wireframe
  await page.evaluate(() => { const s = (window as any).__mr.scene; (window as any).__wf = []; s.batch.enabled = false; for (const root of s.world.children) if (root.userData.bOwner) root.traverse((o: any) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.wireframe) continue; (window as any).__wf.push([m, m.color?.getHex(), m.map, m.colorWrite, m.depthWrite]); m.wireframe = true; m.colorWrite = true; m.depthWrite = true; if (m.color) m.color.setHex(0x1f3a5f); m.map = null; m.needsUpdate = true; } }); s.invalidate?.(); });
  await shot('b2-tor');
  await page.evaluate(() => { const s = (window as any).__mr.scene; for (const [m, c, map, cw, dw] of (window as any).__wf) { m.wireframe = false; if (m.color && c != null) m.color.setHex(c); m.map = map; m.colorWrite = cw; m.depthWrite = dw; m.needsUpdate = true; } s.batch.enabled = true; s.invalidate?.(); });
  // toifalar rangda: fasad detali — qizil, balkon/soyabon/tom — toʻq sariq, hajm — och kulrang
  await page.evaluate(() => { const s = (window as any).__mr.scene; (window as any).__cc = []; s.batch.enabled = false; for (const root of s.world.children) if (root.userData.bOwner) root.traverse((o: any) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m.color) continue; const fac = !Array.isArray(o.material) && m.userData?.cache; (window as any).__cc.push([m, m.color.getHex(), m.map]); m.color.setHex(fac ? 0xd64532 : Array.isArray(o.material) ? 0xe9e7e2 : 0xe8a23a); m.map = null; m.needsUpdate = true; } }); s.invalidate?.(); });
  await shot('b3-toifa');
  await page.evaluate(() => { const s = (window as any).__mr.scene; for (const [m, c, map] of (window as any).__cc) { m.color.setHex(c); m.map = map; m.needsUpdate = true; } s.batch.enabled = true; s.invalidate?.(); });
  fs.writeFileSync('/tmp/loyiha/rasm/info.json', JSON.stringify(info, null, 1));
  console.log(JSON.stringify(info));
});
