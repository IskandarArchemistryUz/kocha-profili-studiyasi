/** 22.12: pogʻonali qavat rejasining hisobi (core/stepplan.ts, core/tiers.ts, core/seysmik.ts) — shakl, burilish, takror binolar va tezlatilgan yoʻllar natijani oʻzgartirmaydi */
import { describe, it, expect } from 'vitest';
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { insetRing, type Tier } from '../../src/core/tiers';
import { planApartments, clearAptCaches, mirrorPlan, type SecPlan } from '../../src/core/apartments';
import { xformPlan } from '../../src/core/sectionplan';
import { aptInterior, pickInterior, normScore, normViol } from '../../src/core/aptplan';
import { structGrid } from '../../src/core/axes';
import { morph, stepRing } from '../../src/core/stepplan';

const rect = (a: number, b: number): XY[] => [[0, 0], [a, 0], [a, b], [0, b]];
const T15: XY[] = [[0, 0], [60, 0], [60, 15], [37.5, 15], [37.5, 33], [22.5, 33], [22.5, 15], [0, 15]], L15: XY[] = [[0, 0], [45, 0], [45, 15], [15, 15], [15, 45], [0, 45]], U15: XY[] = [[0, 0], [60, 0], [60, 36], [45, 36], [45, 15], [15, 15], [15, 36], [0, 36]];
interface B { r: XY[]; floors?: number; nonRes?: number; tiers?: Tier[]; at?: XY; deg?: number }
const mk = (bs: B[], mix?: number[]): Project => {
  const d = { ...blankProject('t'), origin: [69.28, 41.31] } as Project, fr = frame(d.origin as never);
  const put = (p: XY, b: B): XY => { const a = (b.deg ?? 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s + (b.at?.[0] ?? 0), p[0] * s + p[1] * c + (b.at?.[1] ?? 0)]; };
  return { ...d, ...(mix ? { settings: { ...d.settings, aptMix: mix } } : {}), buildings: bs.map((b, i) => ({ id: 'b' + i, footprint: b.r.map(p => fr.toGeo(put(p, b))), floors: b.floors ?? 9, nonRes: b.nonRes ?? 1, use: 'turar', ...(b.tiers ? { tiers: b.tiers } : {}) })) } as Project;
};
const cold = (d: Project): SecPlan[] => { clearAptCaches(); return planApartments(d); };
const m2 = (l: SecPlan['layout']) => l.plan!.apts.map(a => Math.round(area(a.ring))).sort((x, y) => x - y);
/** ikki roʻyxat 1 m² aniqlikda bir xil */
const teng = (a: number[], b: number[]) => { expect(a.length, `${a} | ${b}`).toBe(b.length); a.forEach((v, i) => expect(Math.abs(v - b[i]), `${a} | ${b}`).toBeLessThanOrEqual(1)); };

describe('konsol konturi', () => {
  it('burchaklari toʻla: kertik qolmaydi, burchaklar soni oʻzgarmaydi', () => {
    expect(area(insetRing(rect(30, 15), -1.2)!)).toBeCloseTo(32.4 * 17.4);
    for (const r of [T15, L15, U15]) { const k = insetRing(r, -1.5)!, P = r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0); expect(k.length).toBe(r.length); expect(area(k)).toBeCloseTo(area(r) + 1.5 * P + 4 * 1.5 * 1.5); }
  });
  it('T, U, L shaklda konsol qoʻshilsa kvartira kamayib ketmaydi, hisob ham choʻzilmaydi', () => {
    for (const r of [T15, U15, L15]) {
      const n = cold(mk([{ r }]))[0].layout.apts.length, t = performance.now(), k = cold(mk([{ r, tiers: [{ from: 2, inset: -1.2 }] }]))[0];
      expect(performance.now() - t).toBeLessThan(20000);   // avval ichki burchaklari koʻp konturda antiseysmik boʻlinish daqiqalar olardi
      expect(k.layout.apts.length).toBeGreaterThanOrEqual(0.7 * n);
    }
  }, 60000);
  it('generator bino uchini uzaytirsa — konsol qavat ham shuncha uzayadi, har devori oʻz konsoli bilan', () => {
    const r = rect(30, 15), sr = rect(34, 15);
    expect(area(stepRing(insetRing(r, -1.2)!, r, sr))).toBeCloseTo(36.4 * 17.4);
    const k = stepRing(insetRing(r, -1.2, 0)!, r, sr); expect(area(k)).toBeCloseTo(34 * 16.2); expect(Math.min(...k.map(p => p[1]))).toBeCloseTo(-1.2);
    expect(area(stepRing(insetRing(r, -1.2)!, r, rect(27, 15)))).toBeCloseTo(29.4 * 17.4);   // qisqartirsa ham
    // keng savdo qavati ustidagi minora: savdo qavati konturi oʻzgarmaydi
    expect(area(stepRing([[-8, -8], [38, -8], [38, 23], [-8, 23]], r, sr))).toBeCloseTo(46 * 31);
    // toʻliq zanjir: T shaklli uy, 1-qavat turar, 2-qavatdan konsol. Generator poya uchini uzaytiradi — konsol konturi uzaytirilgan konturdan hamma tomonga 0,9 m, poyasi yuqorida ham qoladi
    const T = (a: number, b: number, w: number, d: number): XY[] => [[0, 0], [a, 0], [a, b], [(a + w) / 2, b], [(a + w) / 2, b + d], [(a - w) / 2, b + d], [(a - w) / 2, b], [0, b]];
    const uy = (r: XY[]) => cold(mk([{ r, floors: 10, nonRes: 0, tiers: [{ from: 2, inset: -0.9 }] }]))[0], net = (l: SecPlan['layout']) => l.plan!.apts.reduce((t, a) => t + area(a.ring), 0);
    const konsol = (r: XY[]) => area(r) + 0.9 * r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0) + 4 * 0.9 * 0.9;
    const t24 = T(60, 15, 15, 24), p = uy(t24);
    expect(area(p.ring)).toBeGreaterThan(area(t24) + 60); expect(Math.abs(area(p.up![0].ring) - konsol(p.ring))).toBeLessThan(3); expect(net(p.up![0].layout)).toBeGreaterThan(net(p.layout) + 100);
    // 23.12: 13,5 m li poya (243 m²) seksiyaga yetmaydi — rejaga kirmaydi, asosi esa toʻliq rejalanadi (avval asosining oʻrtasida 20 m boʻsh qolardi)
    const q = uy(T(64.5, 18, 18, 13.5));
    expect(area(q.ring)).toBeCloseTo(64.5 * 18, 0); expect(q.layout.plan!.wingOff).toBeGreaterThan(200); expect(q.layout.apts.length).toBeGreaterThanOrEqual(12);
    expect(Math.abs(area(q.up![0].ring) - konsol(q.ring))).toBeLessThan(3); expect(q.up![0].layout.apts.length).toBe(q.layout.apts.length);
  }, 30000);
});

describe('bir xil bino — bir xil reja', () => {
  it('koʻcha boʻylab burilgan binoda yuqori qavat toʻgʻri turgan binodagidek', () => {
    // (asosiy rejani generator hovli tomoniga qarab tanlaydi — burilganda asosiy rejasi oʻzgarmaydigan binolar olingan)
    for (const [r, tiers, deg] of [[rect(30, 15), [{ from: 6, inset: 3 }], 26], [rect(45, 15), [{ from: 6, inset: 6.6, edge: 1 }], 26], [rect(45, 15), [{ from: 6, inset: 6.6, edge: 1 }], 41.3], [rect(45, 15), [{ from: 7, inset: 3 }], 41.3]] as [XY[], Tier[], number][]) {
      const a = cold(mk([{ r, tiers }]))[0], b = cold(mk([{ r, tiers, deg }]))[0]; teng(m2(b.layout), m2(a.layout));
      a.up!.forEach((u, i) => { teng(m2(b.up![i].layout), m2(u.layout)); expect(area(b.up![i].ring)).toBeCloseTo(area(u.ring), 1); });
    }
  }, 30000);
  it('kvartaldagi bir xil binolar bir marta hisoblanadi, har biri oʻz joyida', () => {
    const at: XY[] = [[0, 0], [80, 0], [0, 60], [83.217, 61.443]], q = cold(mk(at.map(p => ({ r: rect(45, 15), tiers: [{ from: 7, inset: 3 }], at: p }))));
    q.forEach((p, i) => {
      const u = p.up![0], v = q[0].up![0]; teng(m2(u.layout), m2(v.layout));
      expect(Math.min(...u.ring.map(x => x[0]))).toBeCloseTo(at[i][0] + 3, 2); expect(Math.min(...u.ring.map(x => x[1]))).toBeCloseTo(at[i][1] + 3, 2);
      u.layout.plan!.apts.forEach((a, k) => a.ring.forEach((x, j) => { const o = v.layout.plan!.apts[k].ring[j]; expect(x[0] - at[i][0]).toBeCloseTo(o[0], 2); expect(x[1] - at[i][1]).toBeCloseTo(o[1], 2); }));
      // derazalar ham shu binoning oʻz fasadida
      for (const m of u.layout.mods) expect(Math.min(m.a[0], m.b[0])).toBeGreaterThan(at[i][0] + 2.9);
      expect(u.layout.mods.map(m => Math.round(m.az))).toEqual(v.layout.mods.map(m => Math.round(m.az)));
    });
  }, 30000);
  it('miks oʻzgarganda eslab qolingan pogʻona sovuq hisob bilan aynan bir xil', () => {
    const bs: B[] = [{ r: L15, tiers: [{ from: 6, inset: 3 }] }], x = mk(bs, [40, 30, 20, 10]); cold(mk(bs)); const warm = JSON.stringify(planApartments(x)); expect(warm).toBe(JSON.stringify(cold(x)));
  }, 30000);
});

describe('tezlatilgan hisob natijani oʻzgartirmaydi', () => {
  it('ichki reja tanlovi: mebel yoʻlini tekshirmasdan ham aynan shu xonalar', () => {
    let n = 0;
    for (const r of [rect(45, 15), rect(48, 18), L15, T15]) for (const l of [cold(mk([{ r }]))[0].layout]) for (const a of l.plan!.apts) {
      const f = aptInterior(a, l.mods), c = pickInterior(a, l.mods), key = (I: typeof f) => I && JSON.stringify([I.rooms, I.walls, I.entry, I.simple, I.kFit, normScore(normViol(I, a, l.mods))]); n++;
      expect(key(c)).toBe(key(f));
    }
    expect(n).toBeGreaterThan(40);
  }, 60000);
  it('toraytirish va kengaytirish (oʻqlarga parallel shaklda) geometriya kutubxonasi bilan bir xil', () => {
    const ar = (r: number[][]) => { let t = 0; for (let i = 0; i + 1 < r.length; i++) t += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return t / 2; }, A = (mp: MultiPolygon) => mp.reduce((t, pp) => t + pp.reduce((s, r, i) => s + (i ? -1 : 1) * Math.abs(ar(r)), 0), 0);
    const strips = (mp: MultiPolygon, d: number): Polygon[] => mp.flatMap(pp => pp.flatMap(r => r.slice(0, -1).map((a, i) => { const b = r[i + 1], x0 = Math.min(a[0], b[0]) - d, x1 = Math.max(a[0], b[0]) + d, y0 = Math.min(a[1], b[1]) - d, y1 = Math.max(a[1], b[1]) + d; return [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] as Polygon; })));
    let s = 7, holes = 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, q = (a: number, b: number) => Math.round((a + (b - a) * rnd()) * 20) / 20;
    for (let t = 0; t < 250; t++) {
      const rs = Array.from({ length: 2 + Math.floor(rnd() * 5) }, () => { const x = q(0, 14), y = q(0, 10), w = q(0.4, 9), h = q(0.4, 6), k = (v: number) => Math.round(v * 1000) / 1000; return [[[x, y], [k(x + w), y], [k(x + w), k(y + h)], [x, k(y + h)], [x, y]]] as Polygon; });
      if (t % 5 === 0) { const x = q(0, 4), y = q(0, 4), w = q(6, 14), h = q(5, 10), b = (x0: number, y0: number, x1: number, y1: number): Polygon => { const k = (v: number) => Math.round(v * 1000) / 1000; return [[[k(x0), k(y0)], [k(x1), k(y0)], [k(x1), k(y1)], [k(x0), k(y1)], [k(x0), k(y0)]]]; }; rs.push(b(x, y, x + w, y + 1), b(x, y + h - 1, x + w, y + h), b(x, y, x + 1, y + h), b(x + w - 1, y, x + w, y + h)); }   // teshikli shakl
      const mp = polygonClipping.union(rs[0], ...rs.slice(1)), d = [0.45, 1.2, 1.5, 0.3][t % 4]; if (mp.some(p => p.length > 1)) holes++;
      for (const g of [1, -1]) {
        const m = morph(mp, g * d), e = g > 0 ? polygonClipping.difference(mp, ...strips(mp, d)) : polygonClipping.union(mp, ...strips(mp, d));
        expect(Math.abs(A(m) - A(e))).toBeLessThan(1e-6); if (m.length && e.length) expect(A(polygonClipping.xor(m, e))).toBeLessThan(1e-6);
        expect(m.every(pp => ar(pp[0]) > 0 && pp.slice(1).every(h => ar(h) < 0))).toBe(true);
      }
    }
    expect(holes).toBeGreaterThan(5);
  }, 30000);
  it('antiseysmik boʻlinish: ichki burchaklari koʻp konturda ham tez, maydon yoʻqolmaydi', () => {
    // kertikli T: har burchakda 1,2 m li tish (eski konsol konturi shunday edi)
    const t: XY[] = []; T15.forEach((p, i) => { const a = T15[(i + 7) % 8], b = T15[(i + 1) % 8], u = (q: XY): XY => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l * 1.2, (q[1] - p[1]) / l * 1.2]; }, x = u(a), y = u(b); t.push([p[0] + x[0], p[1] + x[1]], [p[0] + x[0] + y[0], p[1] + x[1] + y[1]], [p[0] + y[0], p[1] + y[1]]); });
    const s = performance.now(), g = structGrid(t, null, { sys: 'monolit', seismic: 8, H: 30, floors: 9 }); expect(performance.now() - s).toBeLessThan(5000);
    expect(g.blocks.reduce((q, b) => q + area(b.ring), 0)).toBeGreaterThan(0.97 * area(t));
  }, 30000);
  it('lift oʻlchamlari («lift4») koordinata emas: koʻchirish va koʻzguda oʻzgarmaydi', () => {
    const P = { ...cold(mk([{ r: rect(30, 15) }]))[0].layout.plan!, lift4: [1.7, 2.1] } as never as Parameters<typeof mirrorPlan>[0] & { lift4: number[] };
    expect(xformPlan(P, p => [p[0] + 100, p[1] - 50]).lift4).toEqual([1.7, 2.1]); expect((mirrorPlan(P, rect(30, 15), 0) as typeof P).lift4).toEqual([1.7, 2.1]);
  });
});
