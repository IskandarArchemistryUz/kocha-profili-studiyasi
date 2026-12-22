import { describe, it, expect } from 'vitest';
import { pvFlat, pvSlope, pvArea, MOD, type PvRun } from '../../src/core/pvlayout';
import { roofZones } from '../../src/core/tomzona';
import { normRoofUse } from '../../src/core/roof';
import { gcr, PV2 } from '../../src/core/quyosh';
import { area, type XY } from '../../src/core/geo';

/** 22.12 (egasi): tomdagi quyosh panellari — rasm emas, burchak ostidagi hajmli qatorlar */
const R: XY[] = [[0, 0], [60, 0], [60, 16], [0, 16]];
const rot = (r: XY[], d: number): XY[] => { const a = d * Math.PI / 180; return r.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]); };
const zone = (r: XY[], u: Parameters<typeof normRoofUse>[0]) => roofZones(r, normRoofUse(u, true)).pv;
const corners = (q: PvRun): XY[] => [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => [q.o[0] + q.e[0] * a * q.n * MOD.w + q.s[0] * b * MOD.l, q.o[1] + q.e[1] * a * q.n * MOD.w + q.s[1] * b * MOD.l]);
const tris = (q: number[][]) => [q[0], q[1], q[2], q[0], q[2], q[3]].flat();

describe('quyosh panellari joylashuvi', () => {
  it('tekis tom: janubga qaragan, hisobdagi qiyalikda, qatorlar soyasiz oraliqda', () => {
    const r = pvFlat(zone(R, { pv: 1 }), R, [], 1); expect(r.length).toBeGreaterThan(3);
    for (const q of r) { expect(Math.acos(q.nrm[2]) * 180 / Math.PI).toBeCloseTo(PV2.tilt, 5); expect(q.nrm[1]).toBeLessThan(0); }
    const ys = [...new Set(r.map(q => q.o[1]))].sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(MOD.l / gcr() - 1e-6);
  });
  it('tekis tom: maydon hisobdagidan oshmaydi va unga yaqin', () => {
    const z = zone(R, { pv: 1 }), a = pvArea(pvFlat(z, R, [], 1)), want = area(z[0]) * gcr();
    expect(a).toBeLessThan(want * 1.12); expect(a).toBeGreaterThan(want * 0.75);
  });
  it('burilgan va L tomda konturdan va chekka zonadan chiqmaydi', () => {
    const L: XY[] = [[0, 0], [60, 0], [60, 14], [14, 14], [14, 40], [0, 40]];
    for (const r0 of [R, L]) for (const d of [0, 23, 45, 80]) {
      const r = rot(r0, d), q = pvFlat(zone(r, { pv: 1 }), r, [], 1); expect(q.length).toBeGreaterThan(0);
      for (const p of q.flatMap(corners)) { const s = r.map((a, i) => { const b = r[(i + 1) % r.length]; return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]); }); if (r0 === R) expect(Math.min(...s)).toBeGreaterThan(0.9); }
    }
  });
  it('ustqurma ustiga panel qoʻyilmaydi', () => {
    const bx: XY[] = [[27, 5], [33, 5], [33, 11], [27, 11]], q = pvFlat(zone(R, { pv: 1 }), R, [bx], 1);
    for (const r of q) { const c = corners(r), x0 = c[0][0], x1 = c[1][0], y0 = c[0][1], y1 = c[2][1]; expect(x1 < 27 || x0 > 33 || y1 < 5 || y0 > 11).toBe(true); }
    expect(pvArea(q)).toBeLessThan(pvArea(pvFlat(zone(R, { pv: 1 }), R, [], 1)));
  });
  it('qiya tom: faqat janub qiyaligi, tomga parallel, ulush va toʻldirish chegarasida', () => {
    const S = tris([[0, 0, 0], [40, 0, 0], [40, 6, 3.46], [0, 6, 3.46]]), N = tris([[0, 6, 3.46], [40, 6, 3.46], [40, 12, 0], [0, 12, 0]]);
    expect(pvSlope(N, [], 1)).toHaveLength(0);
    const a = 40 * Math.hypot(6, 3.46), full = pvSlope([...S, ...N], [], 1), half = pvSlope([...S, ...N], [], 0.5);
    expect(full.length).toBeGreaterThan(0); for (const q of full) { expect(q.nrm[1]).toBeLessThan(0); expect(q.nrm[2]).toBeCloseTo(Math.cos(Math.atan(3.46 / 6)), 3); }
    expect(pvArea(full)).toBeLessThanOrEqual(a * PV2.fill + 2); expect(pvArea(half)).toBeLessThanOrEqual(a * 0.5 * PV2.fill + 2); expect(pvArea(half)).toBeLessThan(pvArea(full));
  });
});
