// 23.12 (egasi, «Qayerdan?» albomi, K7 va K10): yoysimon va salgina egilgan binoda yoʻlak fasadlarga konsentrik, yadro ichki fasad oʻrtasida, kvartira devorlari
// fasadga tik (radial), uchlari oʻtma kvartira. Uzunligi yoki maydoni meʼyordan oshsa — radial chok bilan teng seksiyalar
import { describe, it, expect } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { planApartments, clearAptCaches } from '../../src/core/apartments';
import { floorPlanSvg, sectionChecks, sectionPlan, stairRect } from '../../src/core/floorplan';
import { sectionAxes } from '../../src/core/secaxes';
import { stripOf, stripAt } from '../../src/core/stripplan';

const ORIGIN: [number, number] = [69.44106, 41.291];
const turn = (r: XY[], rot: number): XY[] => { const c = Math.cos(rot * Math.PI / 180), q = Math.sin(rot * Math.PI / 180); return r.map(p => [p[0] * c - p[1] * q, p[0] * q + p[1] * c]); };
const cm = (r: XY[]): XY[] => r.map(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]);
/** yoy: tashqi radiusi R, eni D, markaziy burchagi deg, har 10° da sinadi */
const arc = (R: number, D: number, deg: number, rot = 0): XY[] => {
  const n = Math.round(deg / 10), P = (r: number, k: number): XY => { const a = (90 + deg / 2 - k * deg / n) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; }, ks = Array.from({ length: n + 1 }, (_, k) => k);
  return turn(cm([...ks.map(k => P(R - D, k)), ...ks.reverse().map(k => P(R, k))]), rot);
};
/** egilgan bino: ichki burchagi deg ° (165–172), tashqi fasadlari a va b, eni w */
const bend = (a: number, b: number, w: number, deg: number, rot = 0): XY[] => {
  const t = deg * Math.PI / 180, U: XY = [Math.cos(t), Math.sin(t)], s = w / Math.tan(t / 2);
  return turn([[0, 0], [a, 0], [a, w], [s, w], [b * U[0] + w * U[1], b * U[1] - w * U[0]], [b * U[0], b * U[1]]], rot);
};
function look(floors: number, ring: XY[]) {
  const doc: Project = blankProject('b'); doc.origin = ORIGIN; doc.settings.aptMix = [45, 35, 15, 5] as never; const fr = frame(doc.origin);
  doc.buildings = [{ id: 'B', footprint: ring.map(p => fr.toGeo(p as never)), floors, nonRes: 1, use: 'turar' }] as never;
  clearAptCaches();
  const p = planApartments(doc)[0], P = sectionPlan(p)!;
  const parts = [...P.apts.map(a => a.ring), ...P.sections.flatMap(s => [...s.mop, ...s.stairs, ...s.lifts]), ...P.rooms.map(r => r.ring)];
  return { p, P, ring: p.ring, secs: P.sections.length, bad: sectionChecks(p, doc.settings.floorHeight ?? 3).filter(c => c.ok === false).map(c => c.id), full: parts.reduce((t, r) => t + area(r), 0) / area(p.ring), eff: P.apts.reduce((t, a) => t + area(a.ring), 0) / area(p.ring) };
}

describe('tasma: shaklni oʻqish', () => {
  it('yoy: eni oʻzgarmaydi, uzunligi oʻrta chiziq boʻyicha, kesim chiziqlari radial', () => {
    const s = stripOf(arc(45, 15, 60, 20))!; expect(s.D).toBeCloseTo(15 * Math.cos(5 * Math.PI / 180), 1); expect(s.L).toBeCloseTo(6 * 2 * 37.5 * Math.sin(5 * Math.PI / 180), 0);
    for (const t of [3, 11, 20, 31]) { const { o, i } = stripAt(s, t), L = Math.hypot(i[0] - o[0], i[1] - o[1]); expect(L).toBeGreaterThan(14.9); expect(L).toBeLessThan(15.2); expect(Math.abs(o[0] * i[1] - o[1] * i[0]) / (Math.hypot(...o) * Math.hypot(...i))).toBeLessThan(0.01); }
    expect(Math.hypot(...stripAt(s, 10).o)).toBeGreaterThan(44);      // o — tashqi (qavariq) fasad
  });
  it('egilgan bino: egilishda bissektrisa, undan 3,3 m narida fasadga tik', () => {
    const s = stripOf(bend(27, 27, 15, 165))!; expect(s.L).toBeCloseTo(2 * (27 - 7.5 / Math.tan(82.5 * Math.PI / 180)), 1);
    const p = stripAt(s, 8), q = stripAt(s, 9), v = [q.o[0] - p.o[0], q.o[1] - p.o[1]], w = [p.i[0] - p.o[0], p.i[1] - p.o[1]]; expect(Math.abs(v[0] * w[0] + v[1] * w[1]) / 15).toBeLessThan(0.01);
  });
  it('toʻgʻri toʻrtburchak, 90° li L va notekis koʻpburchak — tasma emas', () => {
    expect(stripOf([[0, 0], [40, 0], [40, 15], [0, 15]])).toBeNull(); expect(stripOf([[0, 0], [30, 0], [30, 15], [15, 15], [15, 40], [0, 40]])).toBeNull(); expect(stripOf([[0, 0], [30, 0], [36, 18], [15, 30], [-6, 18]])).toBeNull();
  });
});

describe('yoysimon bino (K10)', () => {
  for (const [R, deg, fl, secs] of [[45, 60, 5, 1], [60, 60, 5, 2], [60, 60, 12, 2], [40, 90, 9, 2], [90, 40, 5, 2], [90, 40, 12, 2]] as const) it(`R${R} ${deg}°, ${fl} qavat: ${secs} seksiya, hamma tekshiruvdan oʻtadi`, () => {
    const c = look(fl, arc(R, 15, deg)); expect(c.bad).toEqual([]); expect(c.secs).toBe(secs); expect(c.full).toBeGreaterThan(0.98); expect(c.eff).toBeGreaterThan(0.72);
    expect(c.P.rest.reduce((s, q) => s + area(q), 0)).toBeLessThan(0.1);   // fasad sinishi yonida egasiz uchburchak qolmaydi
  }, 30000);
  it('yoʻlak tashqi fasadga konsentrik, zina ichki fasadda', () => {
    const { P } = look(5, arc(45, 15, 60)), rad = (q: XY[]) => q.map(p => Math.hypot(p[0], p[1])); expect(P.stairs.length).toBe(1);
    const fr = frame(ORIGIN); void fr; expect(rad(P.stairs[0]).every(x => x < 37)).toBe(true);
  }, 30000);
});

describe('salgina egilgan bino (K7)', () => {
  // 39 + 33 m, 12 qavat (≥ 28 m): seksiya ≤ 32,8 m (ShNQ 2.08.01-24, 175-band) — uchta
  for (const [deg, a, b, fl, secs] of [[165, 27, 27, 5, 2], [172, 27, 27, 5, 2], [172, 27, 27, 12, 2], [172, 39, 33, 5, 2], [172, 39, 33, 12, 3]] as const) it(`${deg}°, ${a}/${b} m, ${fl} qavat: ${secs} seksiya`, () => {
    const c = look(fl, bend(a, b, 15, deg)); expect(c.bad).toEqual([]); expect(c.secs).toBe(secs); expect(c.full).toBeGreaterThan(0.98); expect(c.eff).toBeGreaterThan(0.72);
  }, 30000);
  it('33° ga burilgan binoda reja aynan oʻsha', () => {
    const k = (c: ReturnType<typeof look>) => ({ bad: c.bad, secs: c.secs, areas: c.P.apts.map(a => Math.round(a.area)).sort((x, y) => x - y) });
    expect(k(look(5, bend(39, 33, 15, 172, 33)))).toEqual(k(look(5, bend(39, 33, 15, 172)))); expect(k(look(5, arc(45, 15, 60, 33)))).toEqual(k(look(5, arc(45, 15, 60))));
  }, 30000);
});

describe('yoysimon va oʻtkir burchakli bino chizmasi', () => {
  it('yoy: raqamli oʻqlar radial (kvartira devorlari ustida), nomlari 1 dan tartib bilan; harflar konsentrik, faqat bir marta yozilgan', () => {
    const pl = look(5, arc(45, 15, 60)).p, P = pl.layout.plan!, ax = sectionAxes(pl.grid!, pl.ring), num = ax.filter(a => a.fam === 'num'), let_ = ax.filter(a => a.fam === 'let' && !a.quiet);
    expect(num.map(a => a.id)).toEqual(num.map((_, i) => String(i + 1))); expect(let_.length).toBeLessThanOrEqual(4); expect(new Set(let_.map(a => a.id)).size).toBe(let_.length);
    // har radial devor oʻz oʻqida
    for (const [a, b] of P.axisLines!) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; expect(Math.min(...num.map(x => Math.abs((m[0] - x.p[0]) * x.d[1] - (m[1] - x.p[1]) * x.d[0])))).toBeLessThan(0.2); }
  }, 30000);
  it('yoy: fasad sinishi zina katagidan oʻtsa ham pogʻonalar chiziladi', () => {
    const st = look(5, arc(45, 15, 60)).P.stairs[0], q = stairRect(st); expect(q.length).toBe(4); expect(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1])).toBeGreaterThan(5.4); expect(Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])).toBeGreaterThan(2.35);
    expect(area(q)).toBeLessThanOrEqual(area(st) + 0.05);
  }, 30000);
  it('oʻtkir burchak: balkonga ajratilgan uch rejada chiziladi va yoziladi', () => {
    const t = 50 * Math.PI / 180, U = [Math.cos(t), Math.sin(t)], s = 15 / Math.tan(t / 2), pl = look(9, [[0, 0], [54, 0], [54, 15], [s, 15], [42 * U[0] + 15 * U[1], 42 * U[1] - 15 * U[0]], [42 * U[0], 42 * U[1]]]).p;
    expect(pl.layout.plan!.balc!.length).toBe(1); const r = floorPlanSvg(pl, { scale: 200, dims: false, title: 'S', floor: 3 }); expect(r.svg).toContain('data-balc'); expect(r.svg).toContain('>balkon<');
    const one = floorPlanSvg({ ...pl, layout: { ...pl.layout, plan: { ...pl.layout.plan!, balc: [] } } }, { scale: 200, dims: false, title: 'S', floor: 3 }); expect(r.widthMm).toBeGreaterThan(one.widthMm);      // varaq uchni ham sigʻdiradi
  }, 30000);
});
