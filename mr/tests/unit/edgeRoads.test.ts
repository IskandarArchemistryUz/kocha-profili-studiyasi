import { describe, expect, it } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { frame, polyArea, type XY } from '../../src/core/geo';
import { computePlan, drawingFaces } from '../../src/core/plan';
import { streetEdges } from '../../src/scene/edgeRoads';
import { inRings, projectStreetsGeo, type StreetIn } from '../../src/scene/streets3d';

const rect = (x: number, y = x, size = 60): XY[] => [[x,y], [size,y], [size,size], [x,size]];
const road = (pts: XY[], cls = 'residential', w = 7): StreetIn => ({ pts, cls, w });
const cross = [road([[-80,0],[0,0],[80,0]]), road([[0,-80],[0,0],[0,80]])];
const contains = (polys: XY[][][], q: XY) => polys.some(poly => inRings(q, poly));
const area = (polys: XY[][][]) => polys.reduce((s, p) => s + polyArea(p), 0);

describe('Uchastka chetidagi mavjud koʻchalar', () => {
  it('sahna OSM burilishini asosiy yoʻl qatlamlariga oladi', () => {
    const site = [rect(5.7)];
    const g = projectStreetsGeo([], () => 0, cross, { site });
    expect(g.red.length).toBe(1);
    expect(inRings([6,6], g.footprint.flat())).toBe(true);
    expect(inRings([8,8], g.footprint.flat())).toBe(false);
    expect(g.layers.trotuar.length).toBeGreaterThan(0);
  });

  it('loyiha koʻchasi boʻlmasa ham rangli yuza yoy boʻylab kesiladi, eski hisob saqlanadi', () => {
    const doc = blankProject(), fr = frame(doc.origin), site = [rect(5.7)];
    doc.site = { rings: site.map(r => r.map(fr.toGeo)) };
    doc.streetGeometry = undefined;
    const plan = computePlan(doc), before = JSON.stringify([doc, plan, site, cross]);
    const edge = streetEdges(site, cross);
    const faces = drawingFaces(plan, edge.mask);
    expect(edge.red).toHaveLength(1);
    const line = edge.red[0];
    expect(line.length).toBeGreaterThanOrEqual(7);
    for (const [x,y] of line) expect(Math.hypot(x - 9.5, y - 9.5)).toBeCloseTo(3.8, 5);
    expect(edge.asphalt).toEqual([]);
    expect(contains(edge.walk, [6,6])).toBe(true);
    expect(contains(faces.map(f => f.rings), [6,6])).toBe(false);
    expect(contains(faces.map(f => f.rings), [8,8])).toBe(true);
    expect(area(faces.map(f => f.rings)) + area(edge.walk)).toBeCloseTo(plan.blocks[0].area, 4);
    expect(JSON.stringify([doc, plan, site, cross])).toBe(before);
  });

  it.each([0, 17, 45, 91, 214])('%i° burilganda ham tutashuvda teshik yoki kesuvchi chiziq yoʻq', angle => {
    const a = Math.PI * angle / 180;
    const rot = ([x,y]: XY): XY => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const e = streetEdges([rect(2).map(rot)], cross.map(r => road(r.pts.map(rot))));
    expect(e.mask).toHaveLength(1);
    expect(e.mask[0]).toHaveLength(1);
    expect(e.red).toHaveLength(1);
    expect(contains(e.asphalt, rot([4,4]))).toBe(true);
    expect(contains(e.walk, rot([4,4]))).toBe(false);
    expect(contains(e.walk, rot([5.8,6]))).toBe(true);
    expect(contains(e.mask, rot([7,7]))).toBe(false);
    expect(area(e.walk) + area(e.asphalt)).toBeCloseTo(area(e.mask), 5);
  });

  it.each([30, 60, 120, 141])('%i° qiya chorrahada faqat yoy ochiq qoladi', angle => {
    const a = Math.PI * angle / 180, c = Math.cos(a), s = Math.sin(a);
    const x = 5.7 * (1 + c) / s, ox = 9.5 * (1 + c) / s;
    const site: XY[] = [[x,5.7], [x+65,5.7], [x+65*(1+c),5.7+65*s], [x+65*c,5.7+65*s]];
    const e = streetEdges([site], [road([[0,0],[150,0]]), road([[0,0],[150*c,150*s]])]);
    expect(e.mask).toHaveLength(1);
    expect(e.red).toHaveLength(1);
    for (const [u,v] of e.red[0]) expect(Math.hypot(u - ox, v - 9.5)).toBeCloseTo(3.8, 4);
  });

  it('ustma-ust qiya qirralarda ham kesish natijasi saqlanadi', () => {
    const a = Math.PI / 60;
    const rot = ([x,y]: XY): XY => [x * Math.cos(a) - y * Math.sin(a) + 171.4, x * Math.sin(a) + y * Math.cos(a) - 557.3];
    const e = streetEdges([rect(5.7).map(rot)], cross.map(r => road(r.pts.map(rot))));
    expect(e.red).toHaveLength(1);
    expect(area(e.mask)).toBeCloseTo(area(streetEdges([rect(5.7)], cross).mask), 3);
  });

  it('ikki xil trotuar eni va boʻlingan yoʻl boʻlaklari bitta yoyga ulanadi', () => {
    const e = streetEdges([rect(5.7, 11)], [
      road([[0,0],[80,0]], 'primary', 14),
      road([[0,0],[0,2]]), road([[0,2],[0,80]]),
    ]);
    expect(e.red).toHaveLength(1);
    expect(e.red[0].length).toBeGreaterThanOrEqual(7);
    for (const [x,y] of e.red[0]) expect(Math.hypot(x - 7.7, y - 13)).toBeCloseTo(2, 5);
  });

  it('ichki, kesib oʻtuvchi, piyoda va uzoq yoʻllar kvartalni kesmaydi', () => {
    const roads = [
      road([[6,20],[54,20]]), road([[6,6],[54,6]]), road([[20,-40],[20,80]]),
      road([[0,0],[80,0]], 'footway'), road([[0,-20],[80,-20]]),
    ];
    const empty = { mask: [], red: [], walk: [], asphalt: [] };
    expect(streetEdges([rect(5)], roads)).toEqual(empty);
    expect(streetEdges([rect(15)], cross)).toEqual(empty);
    expect(streetEdges([], cross)).toEqual(empty);
    expect(streetEdges([rect(5)], [])).toEqual(empty);
  });

  it('tekis koʻcha chetida faqat ichkariga kirgan tasma kesiladi, anklav oʻz holida qoladi', () => {
    const e = streetEdges([rect(2), [[10,3],[15,3],[15,5],[10,5]]], [cross[0]]);
    expect(area(e.mask)).toBeCloseTo(58 * 3.7 - 10);
    expect(area(e.asphalt)).toBeCloseTo(58 * 1.5 - 2.5);
    expect(e.red).toHaveLength(1);
    expect(e.red[0].every(([, y]) => Math.abs(y - 5.7) < 1e-6)).toBe(true);
  });
});
