/**
 * Sovuq hisob parallel (10.12.2026). Seksiyalar yordamchi oqimlarda rejalanadi (planSecs), natija keshga tushadi (seedSecPlans) va oʻtish keshdan
 * yigʻiladi. Parallel yoʻl faqat tezlik uchun: natija bir oqimli («sovuq») hisob bilan aynan bir xil boʻlishi shart.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { planApartments, planApartmentsAsync, missingSecs, planSecs, seedSecPlans, aptCache, clearAptCaches } from '../../src/core/apartments';
import { PlanPool, poolSize, type PlanEntry, type PoolWorker } from '../../src/workers/planpool';
import type { PlanDoc } from '../../src/core/apartments';
import type { Project } from '../../src/core/doc';

const load = (n: string): Project => importJSON(fs.readFileSync(new URL(`../fixtures/etalon/${n}.archemistry.json`, import.meta.url), 'utf8'), () => 'par');
const slim = (d: Project): PlanDoc => structuredClone({ origin: d.origin, settings: d.settings, buildings: d.buildings, site: d.site });

/** soxta yordamchi oqim: plan.worker bilan bir xil protokol, hujjat va javob nusxa boʻlib oʻtadi (postMessage kabi), javob keyingi navbatda */
class FakeWorker implements PoolWorker {
  onmessage: PoolWorker['onmessage'] = null; onerror: PoolWorker['onerror'] = null;
  job: { doc: PlanDoc; mix: number[] } | null = null; got: number[] = []; dead = false;
  constructor(private fail = false) {}
  postMessage(m0: unknown): void {
    const m = structuredClone(m0) as { doc?: PlanDoc; mix?: number[]; id?: number; idxs?: number[] };
    if (m.doc && m.mix) this.job = { doc: m.doc, mix: m.mix };
    if (m.id === undefined || !m.idxs) return;
    this.got.push(...m.idxs);
    setTimeout(() => {
      if (this.dead) return;
      if (this.fail) { this.onmessage?.({ data: { id: m.id, error: 'yiqildi' } }); return; }
      this.onmessage?.({ data: structuredClone({ id: m.id, plans: planSecs(this.job!.doc, this.job!.mix, m.idxs!) }) });
    }, 0);
  }
  terminate(): void { this.dead = true; }
}

describe('sovuq hisob parallel', () => {
  it('oqimlar soni: bitta yadro asosiy oynaga, 3 yadrodan kamida hovuz yoʻq', () => {
    expect([undefined, 1, 2, 3, 4, 8, 16, 64].map(c => poolSize(c))).toEqual([0, 0, 0, 2, 3, 6, 6, 6]);
  });

  for (const name of ['etalon-mu', 'etalon-yt']) it(`${name}: parallel natija bir oqimli hisob bilan bir xil, oʻtishlar faqat keshdan yigʻiladi`, async () => {
    const d0 = load(name);
    const docs: Project[] = [d0, { ...d0, settings: { ...d0.settings, aptMix: [20, 30, 30, 20] } }, { ...d0, buildings: d0.buildings.map((b, i) => i % 3 === 0 && b.floors - b.nonRes >= 3 ? { ...b, floors: b.floors + 2 } : b) }];
    for (const doc of docs) {
      clearAptCaches(); const cold = JSON.stringify(planApartments(structuredClone(doc)));
      clearAptCaches();
      const ws: FakeWorker[] = [], seen: string[] = [];
      const pool = new PlanPool(() => { const w = new FakeWorker(); ws.push(w); return w; }, 3, list => { seedSecPlans(list); seen.push(...list.map(x => x[0])); });
      const m0 = aptCache.miss, d = structuredClone(doc); let passes = 0;
      const out = await planApartmentsAsync(d, async mix => { passes++; const miss = missingSecs(d, mix); if (miss.length) expect(await pool.run(slim(d), mix, miss)).toBe(true); });
      pool.dispose();
      expect(JSON.stringify(out)).toBe(cold);
      expect(aptCache.miss - m0, 'oʻtishda hisoblangan seksiya qolmasligi kerak').toBe(0);
      expect(passes).toBeGreaterThanOrEqual(1);
      expect(new Set(seen).size, 'har seksiya bir marta').toBe(seen.length);
      expect(ws.length).toBeLessThanOrEqual(3);
      // natija planApartments keshida — derive qayta hisoblamaydi
      const p0 = aptCache.passes; expect(planApartments(d)).toBe(out); expect(aptCache.passes).toBe(p0);
    }
  }, 120_000);

  it('hovuz: har seksiya aynan bir marta beriladi, oqimlar orasida taqsimlanadi', async () => {
    const doc = slim(load('etalon-mu')); clearAptCaches();
    const mix = doc.settings.aptMix, miss = missingSecs(doc, mix);
    expect(miss.length).toBeGreaterThan(12);
    const ws: FakeWorker[] = [], got: PlanEntry[] = [];
    const pool = new PlanPool(() => { const w = new FakeWorker(); ws.push(w); return w; }, 4, list => { got.push(...list); });
    expect(await pool.run(doc, mix, miss)).toBe(true);
    expect(ws.length).toBe(4);
    expect(ws.flatMap(w => w.got).sort((a, b) => a - b)).toEqual([...miss].sort((a, b) => a - b));
    expect(ws.every(w => w.got.length > 0)).toBe(true);
    expect(got.length).toBe(miss.length);
    pool.dispose(); expect(ws.every(w => w.dead)).toBe(true);
  }, 120_000);

  it('oqim yiqilsa: run false, hovuz oʻchadi, chaqiruvchi oʻzi hisoblaydi — natija oʻsha-oʻsha', async () => {
    const d0 = load('etalon-yt');
    clearAptCaches(); const cold = JSON.stringify(planApartments(structuredClone(d0)));
    clearAptCaches();
    const ws: FakeWorker[] = [];
    const pool = new PlanPool(() => { const w = new FakeWorker(true); ws.push(w); return w; }, 3, seedSecPlans);
    const d = structuredClone(d0); const oks: boolean[] = [];
    const out = await planApartmentsAsync(d, async mix => { if (pool.ok) oks.push(await pool.run(slim(d), mix, missingSecs(d, mix))); });
    expect(oks).toEqual([false]); expect(pool.ok).toBe(false); expect(ws.every(w => w.dead)).toBe(true);
    expect(JSON.stringify(out)).toBe(cold);
    // ochilmaydigan oqim (fayl topilmadi va h.k.)
    const bad = new PlanPool(() => { throw new Error('ochilmadi'); }, 3, seedSecPlans);
    expect(await bad.run(slim(d), d.settings.aptMix, [0, 1, 2])).toBe(false); expect(bad.ok).toBe(false);
  }, 120_000);
});
