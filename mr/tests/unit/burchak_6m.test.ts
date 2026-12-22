// 22.12 (egasi, J5 / K4 varaqlari): toʻgʻri burchak seksiyasi — kalta tomoni chokkacha 6 m, chok tomonda fasaddan fasadgacha oʻtma kvartira,
// (eshigi uzun devor oʻrtasida, oʻtma ichki reja chiqadi), 28 m dan baland binoda ikki sxema (zina liftlar yonida — N2; yoki oraliqda yorugʻ xoll),
// 28 m gacha — liftlar ichida turgan uch marshli zina (marshi ≥ 1,05 m)
import { describe, it, expect, afterEach } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { planApartments, clearAptCaches, layoutSection } from '../../src/core/apartments';
import { aptInterior } from '../../src/core/aptplan';
import { cStair, sectionChecks, sectionPlan } from '../../src/core/floorplan';
import { setCornerN2, cornerN2, wingChain } from '../../src/core/chainplan';
import { planChecks } from '../../src/core/sectionplan';

const N2_0 = cornerN2(), dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** uch marshli zina (cStair konturi) marshlarining eni: chap, oʻng, orqa */
const marsh = (u: XY[]) => [dist(u[0], u[1]), dist(u[4], u[5]), dist(u[5], u[6]) - dist(u[1], u[2])];
/** qanoti D, kalta tomoni pr boʻlgan L seksiya; ikki uchida 24 m li qoʻshni seksiyalar */
function corner(D: number, pr: number, floors: number) {
  const a = D + pr, doc: Project = blankProject('b'); doc.origin = [69.44106, 41.291]; doc.settings.aptMix = [45, 35, 15, 5] as never;
  const fr = frame(doc.origin), B = (id: string, ring: XY[]) => ({ id, footprint: ring.map(p => fr.toGeo(p as never)), floors, nonRes: 1, use: 'turar' });
  doc.buildings = [B('B', [[0, 0], [a, 0], [a, D], [D, D], [D, a], [0, a]]), B('n1', [[a, 0], [a + 24, 0], [a + 24, D], [a, D]]), B('n2', [[0, a], [D, a], [D, a + 24], [0, a + 24]])] as never;
  clearAptCaches();   // sxema (setCornerN2) kesh kalitida yoʻq
  const p = planApartments(doc).find(q => q.bid === 'B')!, P = sectionPlan(p)!, apts = P.apts.map(x => ({ k: x.rooms, a: area(x.ring), ring: x.ring, I: aptInterior(x, p.layout.mods) }));
  // oʻtma kvartira: toʻgʻri toʻrtburchak, qanotning ikkala fasadiga (oraligʻi D) yetadi va chokka tegadi
  const span = (r: XY[], j: 0 | 1) => Math.max(...r.map(q => q[j])) - Math.min(...r.map(q => q[j]));
  const L = p.ring as XY[], x1 = Math.max(...L.map(q => q[0])), y1 = Math.max(...L.map(q => q[1]));
  const through = apts.filter(x => [0, 1].some(j => span(x.ring, j as 0 | 1) > D - 0.3 && Math.max(...x.ring.map(q => q[1 - j])) > (j ? x1 : y1) - 0.3 && span(x.ring, (1 - j) as 0 | 1) < 8) && x.a > 0.9 * span(x.ring, 0) * span(x.ring, 1));
  return { P, share: apts.reduce((t, x) => t + x.a, 0) / area(L), apts, through, bad: sectionChecks(p, doc.settings.floorHeight ?? 3).filter(c => c.ok === false).map(c => c.id) };
}
describe('toʻgʻri burchak seksiyasi: 6 m li kalta tomon (egasi, J5 / K4)', () => {
  afterEach(() => setCornerN2(N2_0));
  for (const [D, fl, min] of [[13, 9, 0.78], [13, 12, 0.75], [15, 9, 0.75], [15, 12, 0.75]] as const) it(`${D} m li qanot, ${fl} qavat: ≥ 4 kvartira, chokda oʻtma kvartira, ulush ≥ ${min * 100} %, tekshiruvlar oʻtadi`, () => {
    setCornerN2(true); const c = corner(D, 6, fl);
    expect(c.bad).toEqual([]); expect(c.apts.length).toBeGreaterThanOrEqual(4); expect(c.share).toBeGreaterThanOrEqual(min);
    expect(c.through.length).toBeGreaterThanOrEqual(1); for (const f of c.through) { expect(f.k).toBe(3); expect(f.I && !f.I.simple, 'oʻtma kvartira ichki rejasi').toBe(true); }
  });
  it('15 m li qanot, 12 qavat, yorugʻ xoll sxemasi (11.12 qoidasi): tekshiruvlar oʻtadi, ulush N2 sxemasidan kam', () => {
    setCornerN2(true); const a = corner(15, 6, 12); setCornerN2(false); const b = corner(15, 6, 12);
    expect(b.bad).toEqual([]); expect(b.share).toBeGreaterThanOrEqual(0.69); expect(b.share).toBeLessThan(a.share - 0.03);
  });
  for (const D of [12.5, 13, 14, 15]) it(`${D} m li qanot, 9 qavat: liftlar yonidagi uchala marsh ≥ 1,05 m (ShNQ 2.08.01-24, 8-jadval)`, () => {
    const { P, bad } = corner(D, 6, 9), doors = (P.liftDoors ?? []).map(([a, b]): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    const C = P.stairs.map(st => cStair(st, P.lifts, doors)).filter(Boolean);
    expect(bad).toEqual([]); expect(C.length, 'burchakda bitta uch marshli zina').toBe(1);
    for (const w of marsh(C[0]!.u)) expect(w).toBeGreaterThanOrEqual(1.05 - 1e-6);
  });
});
describe('cStair: liftlar ichida turgan zina uch marsh boʻlib chiziladi', () => {
  const st: XY[] = [[0, 0], [6.4, 0], [6.4, 5.1], [0, 5.1]], lift = (x: number): XY[] => [[x, 1.7], [x + 2.15, 1.7], [x + 2.15, 3.95], [x, 3.95]];
  it('marshlar liftlarni oʻrab oladi, oldida lift xolli', () => {
    const c = cStair(st, [lift(1.05), lift(3.2)], [[2.125, 1.7], [4.275, 1.7]])!;
    expect(c.u.length).toBe(8); marsh(c.u).forEach((w, i) => expect(w).toBeCloseTo([1.05, 1.05, 1.15][i], 6));
    expect(area(c.hall)).toBeCloseTo(4.3 * 1.7, 6);
  });
  it('ichida lift boʻlmagan zina — null (oddiy ikki marsh chiziladi)', () => { expect(cStair(st, [[[7, 0], [9, 0], [9, 2], [7, 2]]], [[8, 2]])).toBeNull(); });
});
describe('kvadrat bino burchak seksiyasi emas', () => {
  const sq = (a: number, b = a): XY[] => [[0, 0], [a, 0], [a, b], [0, b]];
  it('wingChain: kvadratda ikkinchi qanot yoʻq — tugun chiqmaydi; kalta tomoni 6 m li L da bitta tugun', () => {
    for (const r of [sq(12), sq(15), sq(18), sq(15, 15.1)]) expect(wingChain(r)?.nodes.length ?? 0).toBe(0);
    expect(wingChain([[0, 0], [21, 0], [21, 15], [15, 15], [15, 21], [0, 21]])!.nodes.length).toBe(1);
  });
  for (const a of [12, 13, 15, 16.5, 18]) for (const topZ of [25, 36]) it(`${a} × ${a} m, balandligi ${topZ} m: nol maydonli kvartira yoʻq, har kvartirada deraza bor`, () => {
    const L = layoutSection(sq(a), () => false, [20, 40, 30, 10], 3.3, 'M', null, [], undefined, { floors: Math.round(topZ / 3), topZ, floorH: 3 }), pl = L.plan!;
    expect(Math.min(...pl.apts.map(x => area(x.ring)))).toBeGreaterThan(20);
    expect(planChecks(pl, topZ, L.mods as never).find(c => c.id === 'win')!.ok).toBe(true);
  });
});
