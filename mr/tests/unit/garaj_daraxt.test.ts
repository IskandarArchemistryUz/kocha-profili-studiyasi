/**
 * Qabul testi (23.12.2026, egasi): «qimmatbaho tur kesilmaydi. Avtoturargoh chegarasi oʻzgaradi. Diametri 15 santimetrgacha boʻlgan koʻchiriladi».
 * Huquqiy qaror — core/treelaw (VMQ-342, 2-band; moratoriy), masofa — ShNQ 2.07.01-23, 35-jadval: inshoot devoridan daraxt poyasigacha 5 m, toj 5 m dan katta boʻlsa koʻproq.
 */
import { describe, it, expect } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { frame, type XY } from '../../src/core/geo';
import { sizeGarage } from '../../src/core/garagedoc';
import { avoidRings, garagesHit, keepTrees } from '../../src/core/garajdaraxt';
import { existTrees } from '../../src/core/treespots';
import { area, inside, ringD } from '../../src/core/parkgeo';

const R = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
type T = { at: XY; sp?: string; d?: number; c?: number };
const CHINOR = { sp: 'Sharq chinori', d: 60 }, KICHIK = { sp: 'Eldor qaragʻay', d: 10 };
/** 160 × 110 m daha, janubda koʻcha, ikki qatorda toʻrt uy; hovli oʻrtada (y 27–82) */
const mk = (trees: T[]) => {
  let d = blankProject('t'); const fr = frame(d.origin), ring = (r: XY[]) => r.map(fr.toGeo);
  d = apply(d, { type: 'addStreet', axis: ring([[-60, -14], [220, -14]]), profile: 'otish-8' } as never);
  d = apply(d, { type: 'replaceGroup', grp: 'g1', sections: [[10, 12], [90, 12], [10, 82], [90, 82]].map(([x, y]) => ({ footprint: ring(R(x, y, x + 60, y + 15)), floors: 9, nonRes: 0, use: 'turar', kind: 'oddiy' })),
    garage: { kind: 'yer_osti', ring: ring(R(3, 3, 157, 107)), levels: 1, spaces: 0, need: 999 } } as never);
  d = { ...d, treeInv: trees.map(t => ({ ...t, at: fr.toGeo(t.at), src: 'reyestr' as const })) } as Project;
  const g = d.garages[0], S = sizeGarage(d, g, { A: g.ring.map(fr.toLocal), levels: 1, fit: true })!;
  return { d, fr, g, S, ring: S.patch?.ring?.map(fr.toLocal) as XY[] };
};
const clear = (p: XY, r: XY[]) => (inside(p, r) ? -1 : 1) * ringD(p, r);

describe('yer osti avtoturargoh chegarasi qimmatbaho daraxtni chetlab oʻtadi', () => {
  it('hovlidagi chinor (toj 12 m): kontur 5 + 3,5 m dan yaqin kelmaydi, joylar talabni qoplaydi, izohda aytiladi', () => {
    const p: XY = [80, 55], x = mk([{ at: p, ...CHINOR, c: 12 }]);
    expect(clear(p, x.ring)).toBeGreaterThan(8.4);
    for (const q of [...x.S.patch!.stalls!, ...x.S.patch!.aisles!, ...x.S.patch!.ramps!]) expect(clear(p, q.map(x.fr.toLocal))).toBeGreaterThan(8);
    expect(x.S.patch!.spaces!).toBeGreaterThanOrEqual(x.S.patch!.need!);
    expect(x.S.notes.join('\n')).toMatch(/Qimmatbaho daraxt saqlanadi: 1 ta/);
  }, 60_000);
  it('≤ 15 sm qimmatbaho va kam qimmatli tur chegarani oʻzgartirmaydi: natija daraxtsiz bilan bir xil', () => {
    const a = mk([]), b = mk([{ at: [80, 55], ...KICHIK }, { at: [60, 50], sp: 'Terak', d: 40 }, { at: [40, 50] }]);
    expect(b.S).toEqual(a.S);
  }, 60_000);
  it('≤ 15 sm boʻlsa ham Qizil kitob turi va diametri nomaʼlum qimmatbaho tur saqlanadi', () => {
    const { d } = mk([{ at: [80, 55], sp: 'Sharq chinori', d: 10 }, { at: [70, 55], sp: 'Eldor qaragʻay' }, { at: [60, 55], ...KICHIK }]);
    expect(keepTrees(d).length).toBe(2);
  }, 60_000);
  it('bino ostidagi daraxt garajni qirqmaydi (toʻqnashuv binoniki)', () => { expect(keepTrees(mk([{ at: [40, 20], ...CHINOR }]).d)).toEqual([]); }, 60_000);
  it('bir qator chinor: har biri xavfsiz, reja chiqadi, rampa sigʻadi', () => {
    const ts: XY[] = [30, 45, 60, 75, 90].map(x => [x, 55]), x = mk(ts.map(at => ({ at, ...CHINOR })));
    for (const p of ts) expect(clear(p, x.ring)).toBeGreaterThan(4.9);
    expect(x.S.patch!.spaces!).toBeGreaterThan(100); expect(x.S.notes.join('\n')).not.toContain('Rampa kontur ichiga sigʻmadi');
  }, 60_000);
  it('hisob takrorlansa kontur yana qirqilmaydi', () => {
    const x = mk([{ at: [80, 55], ...CHINOR }]), k = keepTrees(x.d); expect(avoidRings(x.ring, k)).toEqual([x.ring]);
  }, 60_000);
  it('reyestr garajdan keyin yuklansa: eski kontur topiladi, qayta hisobdan keyin topilmaydi', () => {
    const x = mk([{ at: [80, 55], ...CHINOR }]); expect(garagesHit(x.d).length).toBe(1);
    expect(garagesHit({ ...x.d, garages: [{ ...x.g, ...x.S.patch! }] } as Project)).toEqual([]);
  }, 60_000);
  it('qirqilgan kontur oddiy halqa, ruxsat etilgan chegaradan chiqmaydi', () => {
    const A = R(0, 0, 100, 60); for (const r of avoidRings(A, [{ p: [50, 30], r: 5 }, { p: [20, 58], r: 5 }, { p: [103, 30], r: 5 }])) {
      expect(area(r)).toBeLessThan(area(A)); expect(area(r)).toBeGreaterThan(0.6 * area(A));
      for (const p of r) { expect(p[0]).toBeGreaterThan(-0.01); expect(p[0]).toBeLessThan(100.01); }
      for (const t of [[50, 30], [20, 58], [103, 30]] as XY[]) expect(clear(t, r)).toBeGreaterThan(4.95);
    }
  });
  it('sahnada: garaj ustida qolgan qimmatbaho daraxt yashirilmaydi, kesiladigani yashiriladi', () => {
    const { d } = mk([{ at: [80, 55], ...CHINOR }, { at: [60, 50], sp: 'Terak', d: 40 }]); expect(existTrees(d).pts.length).toBe(1);
  }, 60_000);
});
