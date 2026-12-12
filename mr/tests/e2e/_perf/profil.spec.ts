import { test } from '../fx';
import * as fs from 'fs';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1, /tmp/loyiha/loyiha.json va MR_PERF_URL (minifikatsiyasiz yigʻma: vite build --minify false) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
// 10.12: CPU profili — tahrir, tanlov, surish va qadam almashishda asosiy oqim vaqti qaysi funksiyalarga ketadi
test('profil: asosiy oqim', async ({ page, context }) => {
  test.setTimeout(1_200_000);
  const base = process.env.MR_PERF_URL ?? './';
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base); await page.waitForSelector('#openFile');
  await page.locator('input[type=file]').first().setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(9000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  type Node = { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] };
  const agg = (p: { nodes: Node[]; samples: number[]; timeDeltas: number[] }) => {
    const byId = new Map(p.nodes.map(n => [n.id, n])), self = new Map<number, number>();
    p.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (p.timeDeltas[i] ?? 0) / 1000));
    const name = (n: Node) => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()?.split('?')[0] ?? ''}:${n.callFrame.lineNumber + 1}`;
    const selfBy = new Map<string, number>(), incBy = new Map<string, number>();
    let idle = 0, gc = 0, total = 0;
    const walk = (id: number, stack: Set<string>): number => {
      const n = byId.get(id)!, nm = name(n), s = self.get(id) ?? 0; let t = s;
      const fn = n.callFrame.functionName;
      if (fn === '(idle)') { idle += s; return 0; }
      if (fn === '(garbage collector)') gc += s;
      selfBy.set(nm, (selfBy.get(nm) ?? 0) + s);
      const top = !stack.has(nm); if (top) stack.add(nm);
      for (const c of n.children ?? []) t += walk(c, stack);
      if (top) { stack.delete(nm); incBy.set(nm, (incBy.get(nm) ?? 0) + t); }
      return t;
    };
    total = walk(p.nodes[0].id, new Set());
    const top = (m: Map<string, number>, k: number) => [...m.entries()].filter(([n]) => !/^\((root|program)\)/.test(n)).sort((a, b) => b[1] - a[1]).slice(0, k).map(([n, v]) => [n, Math.round(v)]);
    return { band: Math.round(total), boʻsh: Math.round(idle), gc: Math.round(gc), program: Math.round(selfBy.get('(program) :1') ?? 0), ichki: top(incBy, 45), oʻz: top(selfBy, 30) };
  };
  const out: Record<string, unknown> = {};
  const prof = async (name: string, act: string, ms: number) => {
    await cdp.send('Profiler.start');
    await page.evaluate(act);
    await page.waitForTimeout(ms);
    const { profile } = await cdp.send('Profiler.stop') as { profile: { nodes: Node[]; samples: number[]; timeDeltas: number[] } };
    out[name] = agg(profile);
  };
  const pre = `const e = window.__mr, s = e.scene, B = e.store.doc.buildings;`;
  await prof('tahrir (qavat +1)', `${pre} e.store.dispatch({ type: 'updateBuilding', id: B[0].id, patch: { floors: B[0].floors + 1 } });`, 5000);
  await prof('tahrir (qaytdi)', `${pre} e.store.dispatch({ type: 'updateBuilding', id: B[0].id, patch: { floors: B[0].floors - 1 } });`, 5000);
  await prof('bino tanlash', `${pre} e.sel = B[6].id; s.select(B[6].id); e.renderAll();`, 2500);
  await prof('surish 14 kadr', `(async () => { ${pre} const b = B[6], fp0 = b.footprint; for (let i = 1; i <= 14; i++) { await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { footprint: fp0.map(p => [p[0] + i * 0.000004, p[1]]) } }, 'drag-profil'); } await new Promise(f => setTimeout(f, 1500)); e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { footprint: fp0 } }, 'drag-profil'); })()`, 4000);
  await prof('tanlovni olib tashlash', `${pre} e.sel = null; s.select(null); e.renderAll();`, 2500);
  for (const id of ['parsel', 'hajm', 'fasad', 'kvartira', 'xizmat', 'iqtisod', 'tekshiruv', 'hajm', 'fasad', 'iqtisod'])
    await prof(`qadam: ${id}${out[`qadam: ${id}`] ? ' (2-marta)' : ''}`, `document.querySelector('[data-step="${id}"]').click()`, id === 'fasad' ? 6000 : 4000);
  fs.writeFileSync('/tmp/loyiha/profil.json', JSON.stringify(out, null, 1));
});
