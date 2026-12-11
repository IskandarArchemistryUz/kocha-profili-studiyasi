import { describe, it, expect } from 'vitest';
import { slantTiers, slantEdge, slantWedge, slantRidge, slantLow, slantShared, tizmaPlan } from '../../src/core/slant';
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
    expect(t.length).toBe(5); expect(t[0].ex?.length).toBe(1);
    const p = tierParts(r, 8, t), last = p[p.length - 1].ring, xs = last.map(q => q[0]), ys = last.map(q => q[1]);
    expect(Math.min(...ys)).toBeGreaterThan(5);   // janubiy devordan
    expect(Math.min(...xs) > 1 || Math.max(...xs) < 39).toBe(true);   // yon devordan ham
    expect(slantWedge(r, 8, { lo: 3, edge: 0, mode: 'qiya', corner: true }, f => f * 3)!.tris.length).toBeGreaterThan(0);
  });
  it('tizma: qisqa devor past, tom ikki tekislik, devorlar fronton bilan', () => {
    const long: [number, number][] = [[0, 0], [60, 0], [60, 14], [0, 14]];
    const g = slantRidge(long, 9, { lo: 3, edge: 'avto', mode: 'tizma' }, f => f * 3)!;
    expect(g).not.toBeNull(); expect(g.z0).toBe(9);
    const zs: number[] = []; for (let i = 2; i < g.roof.length; i += 3) zs.push(g.roof[i]);
    expect(Math.max(...zs)).toBeGreaterThan(27); expect(Math.min(...zs)).toBeCloseTo(9, 5);
  });
});

describe('burchak (L) seksiya — ikki ichki devordan (11.12)', () => {
  // L: janubiy qanot 60×14, gʻarbiy qanot 14×60, hovli shimoli-sharqda
  const L: XY[] = [[0, 0], [60, 0], [60, 14], [14, 14], [14, 60], [0, 60]], c: XY = [60, 60];
  it('ikkala ichki devor past, qadam bir xil, pogʻonalar choki bissektrisada', () => {
    const lw = slantLow(L, 9, { lo: 4, edge: 'hovli', mode: 'pogona' }, c)!;
    expect(new Set(lw.K)).toEqual(new Set([2, 3]));
    const t = slantTiers(L, 9, { lo: 4, edge: 'hovli', mode: 'pogona' }, c), P = tierParts(L, 9, t);
    expect(P.length).toBe(6);
    const top = P[P.length - 1].ring, ys = top.filter(q => q[0] > 30).map(q => q[1]), xs = top.filter(q => q[1] > 30).map(q => q[0]);
    expect(Math.max(...ys)).toBeLessThan(14 - 4); expect(Math.max(...xs)).toBeLessThan(14 - 4);
    // ichki burchak uchi diagonal boʻylab siljigan
    const inner = top.find(q => q[0] < 14 && q[1] < 14 && q[0] > 1 && q[1] > 1)!; expect(Math.abs(inner[0] - inner[1])).toBeLessThan(0.05);
  });
  it('qiya pona botiq dogʻda ham quriladi', () => {
    const w = slantWedge(L, 9, { lo: 4, edge: 'hovli', mode: 'qiya' }, f => f * 3, c)!;
    expect(w.tris.length / 9).toBeGreaterThan(10);
    const zs: number[] = []; for (let i = 2; i < w.tris.length; i += 3) zs.push(w.tris[i]); expect(Math.min(...zs)).toBe(12); expect(Math.max(...zs)).toBe(27);
  });
});

describe('tutash seksiyalar (11.12)', () => {
  const ll = (r: XY[]) => r as unknown as [number, number][];
  const C: XY[] = [[0, 0], [30, 0], [30, 14], [14, 14], [14, 30], [0, 30]], S1: XY[] = [[30, 0], [60, 0], [60, 14], [30, 14]], S2: XY[] = [[60, 0], [90, 0], [90, 14], [60, 14]];
  it('tutash devor past tomon boʻlmaydi', () => {
    const sk = slantShared(S1, [C, S2]); expect([...sk].sort()).toEqual([1, 3]);
    const t = slantTiers(S1, 8, { lo: 3, edge: 'hovli', mode: 'pogona' }, [30, 40], sk); expect(t[0].edge).toBe(2); expect(t[0].ex).toBeUndefined();
  });
  it('tizma: burchakdan uzoqlashgan sari Λ/V — choklarda balandlik teng', () => {
    const P = tizmaPlan([{ id: 'c', footprint: ll(C) }, { id: 'a', footprint: ll(S1) }, { id: 'b', footprint: ll(S2) }], p => p as unknown as XY);
    expect(P.has('c')).toBe(false); expect(P.get('a')).toBe(1); expect(P.get('b')).toBe(3);
  });
});

describe('siniq tizma (11.12)', () => {
  it('uchlarda baland, oʻrtada bukilib past', () => {
    const r: XY[] = [[0, 0], [14, 0], [14, 60], [0, 60]];
    const g = slantRidge(r, 9, { lo: 5, edge: 0, mode: 'siniq' }, f => f * 3)!;
    const pts: number[][] = []; for (let i = 0; i < g.roof.length; i += 3) pts.push([g.roof[i], g.roof[i + 1], g.roof[i + 2]]);
    const eaveAt = (y: number) => Math.min(...pts.filter(p => Math.abs(p[1] - y) < 0.01).map(p => p[2]));
    expect(eaveAt(0)).toBeCloseTo(27, 5); expect(eaveAt(60)).toBeCloseTo(27, 5); expect(eaveAt(27)).toBeCloseTo(15, 5);
    expect(slantTiers(r, 9, { lo: 5, edge: 0, mode: 'siniq' })).toEqual([]);
  });
});
