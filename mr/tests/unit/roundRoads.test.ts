import { describe, expect, it } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { endShapes } from '../../src/core/streetends';
import { profileById } from '../../src/core/profiles';
import { buildNet, inRings, projectStreetsGeo, type ProjStreet } from '../../src/scene/streets3d';
import { roundLayout } from '../../src/scene/roundRoads';

const doc = blankProject(), fr = frame(doc.origin);
const round = (r: number, x = 0) => endShapes({ ...doc, rounds: [{ id: 'a', at: fr.toGeo([x,0]), r }] })[0];
const st = (id: string, axis: XY[], profile = 'mahalla-15'): ProjStreet =>
  ({ id, axis, parts: profileById(profile).parts });
const side = (x: number) => st('y'+x, [[x,-100],[x,100]]);
const main = st('x', [[-100,0],[100,0]], 's-r4brt');
const cross = [main, side(0)];
const proj = (streets: ProjStreet[], rounds: ReturnType<typeof round>[]) =>
  projectStreetsGeo(streets, () => 0, [], { rounds, curbR: 6 });
const on = (arr: number[] = [], x: number, y: number) => {
  for (let i = 0; i < arr.length; i += 9) {
    const tri: XY[] = [0, 3, 6].map(k => [arr[i+k], -arr[i+k+2]]);
    if (inRings([x,y], [tri])) return true;
  }
  return false;
};

describe('Aylanma qatnovi', () => {
  it('BRT markazgacha yetmaydi, trotuar ogʻizni yopmaydi va oroldan asfalt oʻtmaydi', () => {
    const a = proj(cross, [round(22)]);
    for (const sign of [-1,1]) {
      for (const t of [21,22.5,23.9,25,28,38,45]) {
        expect(on(a.layers.qatnov, sign*t, 2.2)).toBe(true);
        expect(on(a.layers.qatnov, 2.2, sign*t)).toBe(true);
      }
      expect(on(a.layers.avtobus, sign*35, 0.6)).toBe(false);
      expect(on(a.layers.avtobus, sign*60, 0.6)).toBe(true);
      expect(on(a.layers.yashil, sign*24, 0.2)).toBe(true);
    }
    for (const p of ['qatnov','avtobus','chiziq']) expect(on(a.layers[p], 1, 1)).toBe(false);
    expect(on(a.layers.yashil, 1, 1)).toBe(true);
    expect(a.red.flat().every(([x,y]) => Math.hypot(x,y) > 24)).toBe(true);
  });
  it('faqat katta halqa va qarama-qarshi keng shoxlarda ikki tasma', () => {
    const arms = buildNet(cross, []).list;
    expect(roundLayout(round(22), arms)).toMatchObject({ lanes: 2, arms: { length: 4 } });
    expect(roundLayout(round(14), arms).lanes).toBe(1);
    const tee = buildNet([st('a', [[-80,0],[0,0]], 's-r4brt'), side(0)], []).list;
    expect(roundLayout(round(22), tee).lanes).toBe(1);
    const g = proj([st('a', [[-80,0],[0,0]], 's-r4brt'), side(0)], [round(22)]);
    expect(on(g.layers.qatnov, 23, 1.1)).toBe(false);
  });
  it('kirishda yoʻl berish, chiqishda ochiq yoʻl, mini halqada boʻyalgan markaz', () => {
    const g = proj([st('a',[[-75,0],[75,0]]), side(0)], [round(14)]);
    expect(on(g.layers.chiziq, 14.56, 1.67)).toBe(true);
    expect(on(g.layers.chiziq, 14.56, -1.67)).toBe(false);
    const m = proj(cross, [round(8)]);
    expect(on(m.layers.chiziq, 1, 1)).toBe(true);
    expect(on(m.layers.yashil, 1, 1)).toBe(false);
  });
  it('qoʻshni halqalar oraligʻidagi qatnov uzilmaydi', () => {
    const g = proj([main, side(-29), side(29)], [round(14,-29), round(14,29)]);
    for (let i = -16; i <= 16; i++) expect(on(g.layers.qatnov, i + 0.01, 2.14)).toBe(true);
    expect(g.trees.every(([x,y]) => Math.min(Math.hypot(x+29,y), Math.hypot(x-29,y)) > 16)).toBe(true);
  });
  it('halqa kirishidan qolgan qisqa tasmaga parkovka qaytmaydi', () => {
    const line = (x: number) => [st('a', [[0,0],[x,0]], 'turar-20'), side(0), side(x)];
    expect(proj(line(36), [round(14)]).layers.parkovka).toHaveLength(0);
    expect(proj(line(58), [round(14)]).layers.parkovka.length).toBeGreaterThan(0);
  });
  it('R da va undan keyin qoʻshilgan yordamchi nuqta kirishni yopmaydi', () => {
    const line = st('x', [[-100,0],[-25,0],[-22,0],[0,0],[22,0],[100,0]], 's-r4brt');
    const layout = roundLayout(round(22), buildNet([line, side(0)], []).list);
    expect(layout.arms.filter(a => a.count === 2).map(a => a.len)).toEqual([44, 44]);
    expect(layout.lanes).toBe(2);
  });

  it('qiya kesishmada toʻliq va chekli geometriya, dastlabki hujjat oʻzgarmaydi', () => {
    for (const deg of [36, 57, 75, 94, 110, 145]) {
      const x = Math.cos(deg*Math.PI/180)*76, y = Math.sin(deg*Math.PI/180)*76;
      const list = [main,st('y',[[-x,-y],[x,y]])], before = JSON.stringify(list);
      const g = proj(list, [round(22)]);
      expect(Object.values(g.layers).every(t => t.length % 9 === 0 && t.every(Number.isFinite))).toBe(true);
      expect(on(g.layers.qatnov, 0.5, 0.5)).toBe(false);
      expect(JSON.stringify(list)).toBe(before);
    }
  });
});
