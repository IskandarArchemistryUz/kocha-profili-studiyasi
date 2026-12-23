import { describe, it, expect } from 'vitest';
import { ugPlan, markLines, accStalls, turnOk, rampCurved, EVAC_MAX } from '../../src/core/parkplan';
import { layoutStalls } from '../../src/core/parking';
import { inset } from '../../src/core/generator';
import type { XY } from '../../src/core/geo';
import { reach } from './parkyol_check';

const R = (w: number, h: number): XY[] => [[0, 0], [w, 0], [w, h], [0, h]];
const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];

describe('yer osti / stilobat tipik sathi (08.12)', () => {
  const inR = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  it('rampa, tugunlar, ustunlar; evakuatsiya yoʻlak boʻylab ≤ 40 m; joylar rampa va tugun ostida emas', () => {
    const P = ugPlan(R(100, 70), 'p90', 2, {}, inset)!;
    expect(P.nRamps).toBe(1);
    expect(P.cores.length).toBeGreaterThanOrEqual(Math.max(2, P.otsek + 1));
    expect(P.cols.length).toBeGreaterThan(0);
    expect(P.per).toBe(P.stalls.length);
    expect(P.per).toBeLessThan(layoutStalls(R(100, 70), [], 'p90').n);
    expect(P.evac).toBeGreaterThan(0); expect(P.evac).toBeLessThanOrEqual(EVAC_MAX);
    expect(P.otsek).toBe(3);   // 7000 m² / 3000
  });
  it('1000 dan ortiq joyda 2 ta rampa (37-band)', () => {
    expect(ugPlan(R(200, 150), 'p90', 2, {}, inset)!.nRamps).toBe(2);
  });
  it('pandus kirishi: toʻgʻri sigʻsa — ichkariga; rampa kontur ichida', () => {
    const P = ugPlan(R(100, 70), 'p90', 1, { entry: { at: [50, 0.3], dir: -Math.PI / 2 } }, inset)!;
    // 22.12: ± 2 m — rampa ustunlar orasiga tushsin; kirish belgisi rampa ogʻziga (mouth) koʻchadi
    const c = cen(P.ramps[0]); expect(Math.abs(c[0] - 50)).toBeLessThan(2.01); expect(c[1]).toBeGreaterThan(5);
    expect(Math.abs(P.mouth!.at[0] - c[0])).toBeLessThan(0.01);
    expect(P.rampFit).toBe(true);
  });
  it('tor konturda toʻgʻri rampa sigʻmasa — egri (R 7,4 m) bilan chegara boʻylab, kontur ichida', () => {
    const A = R(120, 18), P = ugPlan(A, 'p90', 1, { entry: { at: [8, 0.3], dir: -Math.PI / 2 } }, inset)!;
    expect(P.rampFit).toBe(true);
    expect(P.ramps.length).toBeGreaterThan(1);   // egri boʻlaklar
    for (const q of P.ramps) for (const p of q) expect(inR(p, A)).toBe(true);
  });
  it('22.12: kirish tor garajni ikkiga boʻlib qoʻysa — rampa chetga koʻchadi, izohda aytiladi', () => {
    // 18 m li garajda yoʻlak bitta: oʻrtadagi rampa uni kesib, joylarning yarmini yoʻlsiz qoldirardi
    const A = R(120, 18), P = ugPlan(A, 'p90', 1, { entry: { at: [60, 0.3], dir: -Math.PI / 2 } }, inset)!;
    expect(Math.abs(P.mouth!.at[0] - 60)).toBeGreaterThan(30);
    expect(P.per).toBeGreaterThan(55);
    expect(P.notes.some(n => /nariga koʻchirildi/.test(n))).toBe(true);
    for (const q of P.ramps) for (const p of q) expect(inR(p, A)).toBe(true);
  });
  it('egri rampa tashqi radiusi ≥ 7,4 m (41-band)', () => {
    const g = rampCurved([0, 0], [0, 1], [1, 0], 3.5), C: XY = [3.9 + 1.75, 0];
    const rs = g.quads.slice(0, 6).flatMap(q => q.map(p => Math.hypot(p[0] - C[0], p[1] - C[1])));
    expect(Math.max(...rs)).toBeGreaterThanOrEqual(7.4 - 1e-6);
  });
  it('22.12: konturda 10 sm li mayda qirra boʻlsa ham joylar devordan ichkarida (0,3 m)', () => {
    const g = 62.00000000000002 * Math.PI / 180 /* shu burchakda insetRobust yiqilardi */, C = Math.cos(g), S = Math.sin(g), A = ([[0, 0], [59.9, 0], [60, 0.17], [60, 40], [0, 40]] as XY[]).map(p => [p[0] * C - p[1] * S, p[0] * S + p[1] * C] as XY);
    const P = ugPlan(A, 'p90', 1, {}, inset)!, loc = (p: XY): XY => [p[0] * C + p[1] * S, -p[0] * S + p[1] * C];
    const d = Math.min(...P.stalls.flat().map(loc).map(([x, y]) => Math.min(x, y, 60 - x, 40 - y)));
    expect(d).toBeGreaterThan(0.28);
  });
  // 80 × 40 m: ikki modul 34 m oladi, qator ortida 5,4 m li tasma boʻsh qoladi. Bir tasmali ichki rampa (3,5 m) oʻsha yerga sigʻadi: qatordan rampaning oʻzi emas, faqat ikki oʻtish joyi ketadi
  for (const [x, per] of [[40, 72], [8, 74]]) it(`22.12: 80 × 40 m, ikki sath, kirish ${x} m da: ichki rampa qator ortidagi boʻsh tasmada, sathda kamida ${per} joy`, () => {
    const A = R(80, 40), P = ugPlan(A, 'p90', 2, { entry: { at: [x, 0.3], dir: -Math.PI / 2 } }, inset)!, r = reach(inset(A, 0.3)!, P, false), I = P.rampList.filter(q => q.kind === 'ichki');
    expect(I.length).toBe(1); expect(Math.min(...I[0].quads.flat().map(p => p[1]))).toBeGreaterThan(34);
    expect(r.stalls.filter(ok => !ok).length).toBe(0); expect(r.ends.every(e => e.ok)).toBe(true);
    expect(P.per).toBeGreaterThanOrEqual(per);
  });
  it('shaxtalar joy oʻrniga koʻchadi — boʻlak ustida emas', () => {
    const P = ugPlan(R(100, 70), 'p90', 1, { shafts: [[30, 35], [70, 20]] }, inset)!;
    expect(P.shafts.length).toBe(2);
    for (const s of P.shafts) expect(P.aisles.some(a => inR(s, a))).toBe(false);
  });
  it('burilish: 6 m boʻlaklar orasida 90° burilish sigʻadi, 3 m da yoʻq', () => {
    expect(turnOk(6, 6)).toBe(true); expect(turnOk(3, 3)).toBe(false);
  });
});

describe('razmetka', () => {
  it('joyning boʻlak tomoni ochiq: 3 ta chiziq', () => {
    const stall: XY[] = [[0, 0], [2.5, 0], [2.5, -5.5], [0, -5.5]], aisle: XY[] = [[0, 0], [10, 0], [10, 6], [0, 6]];
    const ls = markLines([stall], [aisle]);
    expect(ls.length).toBe(3);
    expect(ls.some(([a, b]) => a[1] === 0 && b[1] === 0)).toBe(false);
  });
  it('nogironlar joylari 5 % (kamida 1), maqsadga eng yaqin', () => {
    const S: XY[][] = Array.from({ length: 30 }, (_, i) => [[i * 2.5, 0], [i * 2.5 + 2.5, 0], [i * 2.5 + 2.5, 5.5], [i * 2.5, 5.5]] as XY[]);
    const a = accStalls(S, [[100, 0]]);
    expect(a).toEqual([29, 28]);
  });
});

describe('ustun toʻri bino oʻqlariga (2-tur)', () => {
  it('bino ostida ustunlar bino torets fasadidan karkas qadami bilan; hovlida 8,5 m', async () => {
    const { colGrid, bldStep, YARD_STEP } = await import('../../src/core/parkplan');
    const A = R(120, 60), b: XY[] = [[10, 40], [70, 40], [70, 55], [10, 55]];
    const g = colGrid(A, [b], 8)!;
    expect(bldStep(8)).toBe(6);
    expect(g.lines).toContain(10); expect(g.lines).toContain(16); expect(g.lines).toContain(70);
    expect(g.lines.some(u => Math.abs(u - (70 + YARD_STEP)) < 1e-6)).toBe(true);
    const P = ugPlan(A, 'p90', 1, { blds: [b], seismic: 8 }, inset)!;
    // bino ostidagi ustunlar u = 10 + 6k chiziqlarida
    const under = P.cols.filter(c => { const m = cen(c); return m[0] > 10 && m[0] < 70 && m[1] > 40 && m[1] < 55; });
    expect(under.length).toBeGreaterThan(0);
    for (const c of under) { const u = cen(c)[0]; expect(Math.abs(((u - 10) / 6) - Math.round((u - 10) / 6))).toBeLessThan(0.02); }
  });
});
