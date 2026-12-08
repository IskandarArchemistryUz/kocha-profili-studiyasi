import { describe, it, expect } from 'vitest';
import { ugPlan, markLines, accStalls, CORE_REACH } from '../../src/core/parkplan';
import { layoutStalls } from '../../src/core/parking';
import { inset } from '../../src/core/generator';
import type { XY } from '../../src/core/geo';

const R = (w: number, h: number): XY[] => [[0, 0], [w, 0], [w, h], [0, h]];
const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];

describe('yer osti / stilobat tipik sathi (08.12)', () => {
  it('rampa, kamida 2 tugun, ustunlar; joylar rampa va tugun ostida emas', () => {
    const P = ugPlan(R(100, 70), 'p90', 2, undefined, inset)!;
    expect(P.ramps.length).toBe(1);
    expect(P.cores.length).toBeGreaterThanOrEqual(2);
    expect(P.cols.length).toBeGreaterThan(0);
    expect(P.per).toBe(P.stalls.length);
    // ustunlar va rampa hisobga olingani uchun ustunsiz moduldan kam
    expect(P.per).toBeLessThan(layoutStalls(R(100, 70), [], 'p90').n);
    // har joydan eng yaqin tugungacha ≤ 40 m (TALQIN)
    const cc = P.cores.map(cen);
    for (const s of P.stalls) { const c = cen(s); expect(Math.min(...cc.map(t => Math.hypot(t[0] - c[0], t[1] - c[1])))).toBeLessThanOrEqual(CORE_REACH + 1); }
  });
  it('1000 dan ortiq joyda 2 ta rampa (37-band)', () => {
    const P = ugPlan(R(200, 150), 'p90', 2, undefined, inset)!;
    expect(P.ramps.length).toBe(2);
  });
  it('pandus kirishi berilsa rampa undan ichkariga', () => {
    const P = ugPlan(R(100, 70), 'p90', 1, { at: [50, 0], dir: -Math.PI / 2 }, inset)!;
    const c = cen(P.ramps[0]); expect(Math.abs(c[0] - 50)).toBeLessThan(0.5); expect(c[1]).toBeGreaterThan(5);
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
