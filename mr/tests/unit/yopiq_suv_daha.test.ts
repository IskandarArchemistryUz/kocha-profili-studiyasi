import { describe, it, expect } from 'vitest';
import { computePlan } from '../../src/core/plan';
import { limitZones, landBalance, type Limit } from '../../src/core/limits';
import { limitChecks } from '../../src/core/limitcheck';
import { blankProject } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { frame, type XY } from '../../src/core/geo';

/** 23.12 (egasi: «suv zonani ikkiga boʻlgan ekan — men suvni yopiq deb qoʻygandim»): usti yopiladigan suv dahani kesmaydi (ELU zonasi kabi), lekin ustiga bino qoʻyilmaydi */
const sq = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const mk = (yopiq: boolean, extra: { rings: XY[] }[] = [], bld?: XY[]) => {
  let d = blankProject('t') as any; const G = (p: XY) => frame(d.origin).toGeo(p);
  d.site = { rings: [sq(-150, -100, 150, 100).map(G)] };
  const add = (limit: Partial<Limit>) => { d = apply(d, { type: 'addLimit', limit: { status: 'saqlanadi', src: 'qolda', ...limit } } as any); };
  add({ id: 'suv', kind: 'suv', axis: ([[-20, -120], [0, 0], [20, 120]] as XY[]).map(G) as any, suv: { t: 'kanal', q: 2, ...(yopiq ? { yopiq: true as const } : {}) } });
  extra.forEach((e, i) => add({ id: `x${i}`, kind: 'boshqa', rings: [e.rings.map(G) as any] }));
  if (bld) d = apply(d, { type: 'addBuilding', id: 'b0', footprint: bld.map(G), floors: 9, nonRes: 0, use: 'turar' } as any);
  return d;
};
const sum = (d: any) => computePlan(d).blocks.reduce((t, b) => t + b.area, 0);

describe('usti yopiq suv va dahalar', () => {
  it('ochiq kanal tasmasi dahadan kesiladi, usti yopilgani — yoʻq (bitta yaxlit daha)', () => {
    expect(sum(mk(false))).toBeLessThan(60_000 - 1_700);   // 203 m × 9 m tasma
    const y = computePlan(mk(true)).blocks;
    expect(y).toHaveLength(1); expect(y[0].area).toBeCloseTo(60_000, -1);
  });
  it('zona va yaroqli maydon oʻzgarmaydi; yopiq suv ustidagi bino — qirgʻoq mintaqasi buzilishi', () => {
    expect(landBalance(mk(true))!.usableHa).toBeCloseTo(landBalance(mk(false))!.usableHa, 6);
    expect(limitZones(mk(true)).yopiq.length).toBeGreaterThan(0); expect(limitZones(mk(false)).yopiq).toHaveLength(0);
    expect(limitChecks(mk(true, [], sq(-10, -10, 10, 10))).suv.some(x => x.shore && x.bid === 'b0')).toBe(true);
  });
  it('yopiq suv ustiga tushgan boshqa saqlanadigan obyekt kesilganicha qoladi', () => {
    const o = [{ rings: sq(-30, -20, 30, 20) }];
    expect(sum(mk(true, o))).toBeCloseTo(60_000 - 2_400, -1);
  });
});
