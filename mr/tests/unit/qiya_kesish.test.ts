import { describe, it, expect } from 'vitest';
import { slantTiers, slantEdge, slantWedge, slantRidge } from '../../src/core/slant';
import { tierParts, tieredGfa } from '../../src/core/tiers';
import { area, type XY } from '../../src/core/geo';
const rect = (w: number, d: number): XY[] => [[0, 0], [w, 0], [w, d], [0, d]];
describe('qiya kesilgan hajm (prototip)', () => {
  it('janub devori past, har qavat bir qadam ichkarida', () => {
    const r = rect(60, 14), sl = { lo: 3, edge: 'avto' as const, mode: 'pogona' as const };
    expect(slantEdge(r, 'avto')).toBe(0);   // y = 0 — janub
    const t = slantTiers(r, 9, sl); expect(t.length).toBe(6);
    const P = tierParts(r, 9, t); expect(P.length).toBe(7);
    const A = P.map(p => area(p.ring)); for (let i = 1; i < A.length; i++) expect(A[i]).toBeLessThan(A[i - 1] - 1);
    // har pogʻona faqat janubdan suriladi: shimoliy devor y = 14 da qoladi
    for (const p of P) expect(Math.max(...p.ring.map(q => q[1]))).toBeCloseTo(14, 3);
    const g = tieredGfa(r, 9, t); console.log('GFA', g.toFixed(0), 'toʻliq', 60 * 14 * 9, 'ulush', (g / (60 * 14 * 9)).toFixed(2));
    const w = slantWedge(r, 9, { ...sl, mode: 'qiya' }, f => f * 3);
    expect(w).toBeTruthy(); expect(w!.tris.length).toBeGreaterThan(0);
    // CW tartib ham
    const P2 = tierParts(r.slice().reverse(), 9, slantTiers(r.slice().reverse(), 9, sl)); expect(P2.length).toBe(7);
  });
});

describe('burchakka pogʻona va qiya tizma (10.12 PROTOTIP)', () => {
  const r: [number, number][] = [[0, 0], [40, 0], [40, 30], [0, 30]];
  it('burchak: ikki devordan cheginish — har pogʻona ikki tomondan kichrayadi', () => {
    const t = slantTiers(r, 8, { lo: 3, edge: 0, mode: 'pogona', corner: true });
    expect(t.length).toBe(5); expect(t[0].edge2).toBeDefined();
    const p = tierParts(r, 8, t), last = p[p.length - 1].ring, xs = last.map(q => q[0]), ys = last.map(q => q[1]);
    expect(Math.min(...ys)).toBeGreaterThan(5);   // janubiy devordan
    expect(Math.min(...xs) > 1 || Math.max(...xs) < 39).toBe(true);   // yon devordan ham
    expect(slantWedge(r, 8, { lo: 3, edge: 0, mode: 'qiya', corner: true }, f => f * 3)).toBeNull();
  });
  it('tizma: qisqa devor past, tom ikki tekislik, devorlar fronton bilan', () => {
    const long: [number, number][] = [[0, 0], [60, 0], [60, 14], [0, 14]];
    const g = slantRidge(long, 9, { lo: 3, edge: 'avto', mode: 'tizma' }, f => f * 3)!;
    expect(g).not.toBeNull(); expect(g.z0).toBe(9);
    const zs: number[] = []; for (let i = 2; i < g.roof.length; i += 3) zs.push(g.roof[i]);
    expect(Math.max(...zs)).toBeGreaterThan(27); expect(Math.min(...zs)).toBeCloseTo(9, 5);
  });
});
