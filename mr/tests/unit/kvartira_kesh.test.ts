/**
 * Kvartira rejasi — binoma-bino kesh (10.12.2026). Kesh faqat tezlik uchun: har qanday tahrirdan keyin keshli natija keshsiz («sovuq») hisob bilan
 * aynan bir xil boʻlishi shart. Sinov etalon loyihada tahrirlar ketma-ketligini ikki marta yuradi — keshsiz va issiq kesh bilan — va solishtiradi.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { planApartments, aptCache, clearAptCaches, seedSecPlans, peekSecPlans } from '../../src/core/apartments';
import type { Project } from '../../src/core/doc';

const load = (n: string): Project => importJSON(fs.readFileSync(new URL(`../fixtures/etalon/${n}.archemistry.json`, import.meta.url), 'utf8'), () => 'kesh');
/** hisob workeridagi kabi: hujjat har safar nusxa (obyekt identifikatori boʻyicha kesh ishlamaydi) */
const run = (doc: Project): { v: string; miss: number; n: number } => { const m0 = aptCache.miss; const p = planApartments(structuredClone(doc)); return { v: JSON.stringify(p), miss: aptCache.miss - m0, n: p.length }; };
const upd = (doc: Project, i: number, f: (b: Project['buildings'][number]) => Partial<Project['buildings'][number]>): Project =>
  ({ ...doc, buildings: doc.buildings.map((b, j) => j === i ? { ...b, ...f(b) } : b) });

describe('kvartira rejasi keshi', () => {
  const d0 = load('etalon-mu');
  const res = d0.buildings.map((b, i) => [b, i] as const).filter(([b]) => b.floors - b.nonRes >= 3 && !b.gen?.kind).map(([, i]) => i);
  const [a, b, c] = [res[0], res[Math.floor(res.length / 2)], res[res.length - 1]];
  const steps: { name: string; doc: Project; zero?: boolean }[] = [];
  let d = d0;
  const add = (name: string, nd: Project, zero = false): void => { d = nd; steps.push({ name, doc: nd, zero }); };
  add('boshlangʻich', d0);
  add('oʻzgarishsiz nusxa', structuredClone(d0), true);
  add('fasad materiali (rejaga taʼsir qilmaydi)', upd(d, a, () => ({ mat: 'gisht' })), true);
  add('qavat +1', upd(d, a, x => ({ floors: x.floors + 1 })));
  add('boshqa binoda qavat −2', upd(d, b, x => ({ floors: x.floors - 2 })));
  add('binoni 4 m surish', upd(d, c, x => ({ footprint: x.footprint.map(p => [p[0] + 0.00005, p[1]] as [number, number]) })));
  add('noturar qavat qoʻshish', upd(d, b, x => ({ nonRes: x.nonRes + 1 })));
  add('binoni oʻchirish', { ...d, buildings: d.buildings.filter((_, j) => j !== c) });
  add('kvartira miksi', { ...d, settings: { ...d.settings, aptMix: [20, 30, 30, 20] } });
  add('boshlangʻich holatga qaytish', d0, true);

  it('har tahrirdan keyin keshli natija keshsiz hisob bilan bir xil', () => {
    const cold = steps.map(s => { clearAptCaches(); return run(s.doc).v; });
    clearAptCaches();
    steps.forEach((s, i) => {
      const w = run(s.doc);
      expect(w.v === cold[i], `${s.name}: keshli natija keshsizdan farq qiladi`).toBe(true);
      if (i === 0) expect(w.n).toBeGreaterThan(10);
      if (s.zero) expect(w.miss, `${s.name}: qayta hisoblangan seksiyalar`).toBe(0);
    });
  }, 600_000);

  it('workerdan kelgan rejalar asosiy oqim keshini toʻldiradi', () => {
    clearAptCaches(); aptCache.collect = true;
    const w = run(d0), list = structuredClone(aptCache.fresh), used = [...aptCache.used];
    expect(list.length).toBe(w.miss);
    // ishlatilgan kalitlar: yangi hisoblanganlarning hammasi shu roʻyxatda; ikkinchi hisobda (hammasi keshdan) roʻyxat oʻsha-oʻsha
    expect(list.every(([k]) => used.includes(k))).toBe(true);
    aptCache.used.clear(); run(d0);
    expect([...aptCache.used].sort()).toEqual([...used].sort());
    const kept = structuredClone(peekSecPlans(used));
    expect(kept.length).toBe(used.length);
    aptCache.collect = false; clearAptCaches();
    // brauzer xotirasidan oʻqilgandek: faqat oxirgi hisobda ishlatilgan yozuvlar bilan — qayta hisob yoʻq, natija bir xil
    seedSecPlans(kept);
    const m = run(d0);
    expect(m.miss).toBe(0);
    expect(m.v === w.v).toBe(true);
  }, 600_000);
});
