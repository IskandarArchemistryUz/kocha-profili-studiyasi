import { expect, it } from 'vitest';
import { Grid } from '../../src/bogshunos/grid';
import { bogTarmogi, type Od } from '../../src/bogshunos/tarmoq';
import { VARS } from '../../src/bogshunos/design';
import type { Ctx } from '../../src/bogshunos/analyze';
import type { XY } from '../../src/bogshunos/types';

function sinov(G: Grid, E: Float32Array, a: XY, b: XY, manzil = false) {
  const grades: number[] = [];
  const C = { G, E, boundary: [[-20,-20],[50,-20],[50,50],[-20,50]], paths: [{ g: [a, b], h: 'footway' }],
    blds: [], lakes: [], playgrounds: [], pitches: [], fixed: [], trees: [], canal: G.u8() } as unknown as Ctx;
  const od: Od = { a, b: manzil ? [9,9] : b, f: 1, path: [], prd: 0 };
  if (manzil) od.q = [[[[0,0],[15,0],[15,15],[0,15]]]];
  bogTarmogi({ C, vd: { ...VARS[0], promenade: false }, tarixiy: false, ok: G.u8(), pen: G.f32(1),
    nishab: g => { grades.push(g); return 1; }, gates: [a], bridges: [], ods: [od], qosh: () => {} });
  return { grades, od };
}
it('toʻr chetidan tashqarida nishab sunʼiy davom etmaydi', () => {
  const G = new Grid(0,0,3,2,2);
  const { grades } = sinov(G, Float32Array.of(0,3,0,3), [-10,1], [-2,1]);
  expect(grades.length).toBeGreaterThan(0);
  expect(Math.max(...grades)).toBe(0);
});
it('bir ustunli toʻrda balandlik qoʻshni qatordan olinadi', () => {
  const G = new Grid(0,0,3,1,2);
  const { grades } = sinov(G, Float32Array.of(0,3), [1.5,1.5], [1.5,4.5]);
  expect(grades).toContain(100);
});
it('maydon ichidagi yoʻl tuguni manzilga nol xarajat bilan ulanadi', () => {
  const { od } = sinov(new Grid(0,0,3,6,6), new Float32Array(36), [3,3], [5,3], true);
  expect(od.path).toEqual([[3,3],[9,9]]);
});
