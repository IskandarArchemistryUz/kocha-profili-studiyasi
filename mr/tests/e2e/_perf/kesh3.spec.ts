import { test } from '../fx';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
test('kesh3: tartib farqi', async ({ page, context }) => {
  test.setTimeout(500_000);
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.waitForSelector('#openFile');
  await page.locator('input[type=file]').first().setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(4000);
  const r = await page.evaluate(async () => {
    const e = (window as any).__mr, s = e.scene, R = s.renderer, gl = R.getContext(), W = R.domElement.width, H = R.domElement.height;
    const wait = (ms: number) => new Promise(f => setTimeout(f, ms));
    const grab = () => { s.batch.flush(); const undo = s.batch.begin(); R.render(s.scene, s.rcam()); undo(); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    const cmp = (x: Uint8Array, y: Uint8Array) => { let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 40) n++; return n; };
    const sig = () => s.world.children.map((o: any) => `${o.userData.bOwner ?? ''}:${o.type}:${o.renderOrder}:${o.position.y.toFixed(2)}:${o.visible ? 1 : 0}:${(o.material && !Array.isArray(o.material)) ? o.material.color?.getHexString() + '/' + o.material.opacity + '/' + (o.material.map ? 'm' : '-') : Array.isArray(o.material) ? o.material.map((m: any) => m.color?.getHexString()).join('+') : ''}:${o.geometry?.id ?? ''}:${o.layers.mask}:${o.castShadow ? 1 : 0}`);
    const bsig = () => s.batch.group.children.map((o: any) => `${o.type}:${o.renderOrder}:${o.geometry.attributes.position.count}:${o.count ?? ''}`);
    const out: any = {};
    s.setView('axo'); s.frameDoc(e.store.doc); s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' }); await wait(1500);
    const bb = e.store.doc.buildings[0], f0 = bb.floors;
    e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { floors: f0 + 1 } }); await wait(2000);
    const A = grab(), sA = sig(), bA = bsig();
    s.update(e.store.doc); await wait(1000); const B = grab(), sB = sig(), bB = bsig();
    out.diff = cmp(A, B); out.nA = sA.length; out.nB = sB.length;
    const d: any[] = []; for (let i = 0; i < Math.max(sA.length, sB.length); i++) if (sA[i] !== sB[i]) { d.push([i, sA[i], sB[i]]); if (d.length > 12) break; }
    out.worldDiff = d; out.nDiff = sA.filter((x: string, i: number) => x !== sB[i]).length;
    // geometry-id-siz solishtirish
    const strip = (a: string[]) => a.map(x => x.replace(/:(\d+):(\d+):(\d)$/, ':$2:$3'));
    out.nDiffNoGeo = strip(sA).filter((x: string, i: number) => x !== strip(sB)[i]).length;
    const bd: any[] = []; for (let i = 0; i < Math.max(bA.length, bB.length); i++) if (bA[i] !== bB[i]) { bd.push([i, bA[i], bB[i]]); if (bd.length > 12) break; }
    out.batchDiff = bd; out.bA = bA.length; out.bB = bB.length;
    return out;
  });
  console.log(JSON.stringify(r));
});
