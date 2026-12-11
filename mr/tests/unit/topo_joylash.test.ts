import { describe, it, expect } from 'vitest';
import { planTopo, fitXyz, fitPoint, fitFromPairs, cityFitOf, fitFromCity, cleanTopo, topoCenter, type TopoMeta, type TopoRaw } from '../../src/core/topo';
import { apply } from '../../src/core/commands';
import { blankProject } from '../../src/core/doc';

/** 11.12: toposyomkani joyiga qoʻyish — siljish + burilish, 2 nuqta, shahar xotirasi */
const KY = 111_132, kx = (lat: number) => 111_320 * Math.cos(lat * Math.PI / 180);
const A: [number, number] = [72.3696, 40.7651];
/** mahalliy tizimdagi 30 × 20 nuqtali toʻr (5 m), markazi (7 810 000, −5 530 000) */
function rawGrid(e0 = 7_810_000, n0 = -5_530_000): TopoRaw {
  const pts: number[] = []; for (let i = 0; i < 30; i++) for (let j = 0; j < 20; j++) pts.push(e0 - 72.5 + i * 5, n0 - 47.5 + j * 5, 500 + i * 0.1);
  return { format: 'dxf', pts, lines: [], zFrom: 'geom', order: null, warn: [] };
}
const meta = (p: ReturnType<typeof planTopo>): TopoMeta => ({ id: 'topo_t', name: 't', crs: p.crs, swapped: p.swapped, nPts: p.nPts, nLines: p.nLines, zmin: p.zmin, zmax: p.zmax, bbox: p.bbox, added: '', ...(p.loc ? { loc: p.loc } : {}) });
const dist = (a: number[], b: number[]) => Math.hypot((a[0] - b[0]) * kx(a[1]), (a[1] - b[1]) * KY);

describe('toposyomka joylash', () => {
  it('mahalliy tizim: markaz fayl koordinatasi (loc) saqlanadi', () => {
    const p = planTopo(rawGrid(), A); expect(p.crs).toBe('mahalliy');
    expect(p.loc!.e).toBeCloseTo(7_810_000, 3); expect(p.loc!.n).toBeCloseTo(-5_530_000, 3);
  });
  it('fitXyz: markaz siljiydi, burchak saqlanadi, masofalar oʻzgarmaydi', () => {
    const p = planTopo(rawGrid(), A), c = topoCenter(p.bbox), f = { dx: 12, dy: -7, rot: 15, how: 'qol' as const };
    const o = fitXyz(p.xyz, p.bbox, f);
    expect(dist(fitPoint(c, c, f), c)).toBeCloseTo(Math.hypot(12, 7), 2);
    expect(dist([o[0], o[1]], [o[3], o[4]])).toBeCloseTo(dist([p.xyz[0], p.xyz[1]], [p.xyz[3], p.xyz[4]]), 2);
    expect(o[2]).toBe(p.xyz[2]);
    expect(fitXyz(p.xyz, p.bbox, null)).toBe(p.xyz);
  });
  it('2 nuqta: maʼlum siljish va burilish qayta topiladi, xato ≈ 0', () => {
    const p = planTopo(rawGrid(), A), truth = { dx: 23.4, dy: -11.2, rot: -4.3, how: 'qol' as const };
    const S: [number, number][] = [[p.xyz[0], p.xyz[1]], [p.xyz[3 * 599], p.xyz[3 * 599 + 1]], [p.xyz[3 * 300], p.xyz[3 * 300 + 1]]];
    const r = fitFromPairs(S.map(s => [s, fitPoint(s, topoCenter(p.bbox), truth)]), p.bbox);
    expect(r.dx).toBeCloseTo(23.4, 2); expect(r.dy).toBeCloseTo(-11.2, 2); expect(r.rot).toBeCloseTo(-4.3, 3); expect(r.err!).toBeLessThan(0.01);
    // 50 sm shovqin — xato koʻrinadi
    const r2 = fitFromPairs(S.map((s, k) => { const q = fitPoint(s, topoCenter(p.bbox), truth); return [s, [q[0] + (k === 2 ? 0.5 / kx(q[1]) : 0), q[1]]]; }), p.bbox);
    expect(r2.err!).toBeGreaterThan(0.2);
  });
  it('shahar xotirasi: birinchi s\'yomka joylansa, shu tizimdagi ikkinchisi oʻzi oʻz joyiga tushadi', () => {
    const truth = { dx: 31, dy: 18, rot: 3.2, how: 'qol' as const };
    const p1 = planTopo(rawGrid(), A), m1 = { ...meta(p1), fit: truth };
    const mem = cityFitOf(m1)!; expect(mem).toBeTruthy();
    // ikkinchi s'yomka 400 m sharqda, 250 m shimolda (oʻsha tizim), boshqa uchastka markazi bilan ochilgan
    const B: [number, number] = [A[0] + 0.004, A[1] - 0.002];
    const p2 = planTopo(rawGrid(7_810_400, -5_529_750), B), m2 = meta(p2);
    const f2 = fitFromCity(m2, [mem])!; expect(f2.how).toBe('shahar');
    // haqiqiy joy: birinchi s'yomka joylangan markazidan burilgan (400, 250) vektor
    const c1 = fitPoint(topoCenter(p1.bbox), topoCenter(p1.bbox), truth), a = 3.2 * Math.PI / 180;
    const want = [c1[0] + (400 * Math.cos(a) - 250 * Math.sin(a)) / kx(c1[1]), c1[1] + (400 * Math.sin(a) + 250 * Math.cos(a)) / KY];
    const got = fitPoint(topoCenter(p2.bbox), topoCenter(p2.bbox), f2);
    expect(dist(got, want)).toBeLessThan(0.3);
    // boshqa tizim (100 km uzoqda) — xotira qoʻllanmaydi
    expect(fitFromCity(meta(planTopo(rawGrid(7_910_000, -5_530_000), A)), [mem])).toBeNull();
  });
  it('hujjat: setTopoFit qoʻyadi va olib tashlaydi, cleanTopo fit ni tekshiradi', () => {
    const p = planTopo(rawGrid(), A); let d = blankProject('t');
    d = apply(d, { type: 'setTopo', topo: meta(p) });
    d = apply(d, { type: 'setTopoFit', fit: { dx: 5, dy: 6, rot: 1.5, how: 'nuqta', err: 0.12 } });
    expect(d.topo!.fit).toEqual({ dx: 5, dy: 6, rot: 1.5, how: 'nuqta', err: 0.12 });
    expect(d.topo!.loc).toBeTruthy();
    d = apply(d, { type: 'setTopoFit', fit: null }); expect(d.topo!.fit).toBeUndefined();
    expect(cleanTopo({ ...meta(p), fit: { dx: 1e9, dy: 0, rot: 0 } })!.fit).toBeUndefined();
  });
});
