import { describe, it, expect } from 'vitest';
import { applyPads, cleanPads, padBalanceZ, padGround, padStep, type Pad } from '../../src/core/pads';
import type { TerrainGrid } from '../../src/context/tiles';
import { grade } from '../../src/core/grading';

// 200 m radiusli, 2 m qadamli to'r: sharqqa 10 % qiyalik (x = 0 da 500 m)
const C: [number, number] = [69.3, 41.3];
const kx = 111_320 * Math.cos(41.3 * Math.PI / 180), KY = 111_132;
function grid(step = 2, R = 200): TerrainGrid {
  const n = Math.round(2 * R / step) + 1, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = 500 + 0.1 * (-R + i * step);
  return { n, step, radius: R, h, center: C, min: 500 - 0.1 * R, max: 500 + 0.1 * R };
}
const geo = (x: number, y: number): [number, number] => [C[0] + x / kx, C[1] + y / KY];
const sq = (x0: number, y0: number, a: number) => [geo(x0, y0), geo(x0 + a, y0), geo(x0 + a, y0 + a), geo(x0, y0 + a)];
const at = (t: TerrainGrid, x: number, y: number) => t.h[Math.round((y + t.radius) / t.step) * t.n + Math.round((x + t.radius) / t.step)];

describe('relyef tahriri — maydoncha', () => {
  it('ichida tekis, tashqarida 1:m qiyalik bilan ulanadi', () => {
    const pad: Pad = { id: 'pad_a', ring: sq(-20, -20, 40), z: 500, slope: 2 };
    const t = applyPads(grid(), [pad]);
    // ichida — aynan 500
    for (const [x, y] of [[-18, 0], [0, 0], [18, 10], [0, -18]]) expect(at(t, x, y)).toBeCloseTo(500, 3);
    // sharqda (yer balandroq) — qazish: 500 + d/2, toki yerga yetguncha
    // yer: 503 (0,1·30) — qiyalik 505 dan yuqori bo'lgani uchun yer o'zgarmaydi
    expect(at(t, 30, 0)).toBeCloseTo(Math.min(503, 505), 1);
    // g'arbda (yer pastroq) — to'kish: x = −30 da yer 497, qiyalik 500 − 10/2 = 495 → yer 497 o'zgarmaydi
    expect(at(t, -30, 0)).toBeCloseTo(497, 1);
    // ichida sharq cheti: yer 502, endi 500 — qazish bor
    expect(t.pads[0].cut).toBeGreaterThan(0);
    expect(t.pads[0].fill).toBeGreaterThan(0);
    // simmetrik qiyalikda qazish ≈ to'kish
    expect(Math.abs(t.pads[0].cut - t.pads[0].fill) / t.pads[0].cut).toBeLessThan(0.1);
    expect(t.pads[0].area).toBeCloseTo(1600, -1);
  });

  it('baland maydoncha — atrofga 1:m to\'kma qiyalik, uzoqda yer o\'zgarmaydi', () => {
    const t0 = grid(), t = applyPads(t0, [{ id: 'pad_b', ring: sq(-20, -20, 40), z: 510, slope: 2 }]);
    expect(at(t, 0, 0)).toBeCloseTo(510, 3);
    // shimolda 10 m narida: 510 − 5 = 505 (yer 500)
    expect(at(t, 0, 30)).toBeCloseTo(505, 1);
    // 20 m dan keyin qiyalik yerga tushadi (d = 2·10 = 20 → 500)
    expect(at(t, 0, 44)).toBeCloseTo(500, 1);
    expect(at(t, 0, 80)).toBeCloseTo(at(t0, 0, 80), 3);
    expect(t.pads[0].cut).toBe(0);
    // hajm: ichida ~ 40·40·10 = 16 000 m³ + qiyalik
    expect(t.pads[0].fill).toBeGreaterThan(16_000);
    expect(t.max).toBeCloseTo(Math.max(510, t0.max), 3);
  });

  it('chuqur maydoncha — atrofda 1:m qazish qiyaligi', () => {
    const t = applyPads(grid(), [{ id: 'pad_k', ring: sq(-20, -20, 40), z: 490, slope: 2 }]);
    expect(at(t, 0, 0)).toBeCloseTo(490, 3);
    expect(at(t, 0, 30)).toBeCloseTo(495, 1);
    expect(at(t, 0, 50)).toBeCloseTo(500, 1);
    expect(t.pads[0].fill).toBe(0); expect(t.pads[0].cut).toBeGreaterThan(16_000);
  });

  it('qiyalik 1:3 — 1:1 dan kengroq, hajm kattaroq', () => {
    const r = sq(-20, -20, 40);
    const a = applyPads(grid(), [{ id: 'pad_c', ring: r, z: 506, slope: 1 }]).pads[0];
    const b = applyPads(grid(), [{ id: 'pad_c', ring: r, z: 506, slope: 3 }]).pads[0];
    expect(b.fill).toBeGreaterThan(a.fill);
  });

  it('to\'r maydalashadi (10 m → 2 m), boshqa maydonlar saqlanadi', () => {
    const t0 = grid(10, 300), t = applyPads(t0, [{ id: 'pad_d', ring: sq(-20, -20, 40), z: 500, slope: 2 }]);
    expect(padStep(300, 10)).toBe(2);
    expect(t.step).toBe(2); expect(t.n).toBe(301);
    expect(t.center).toEqual(C); expect(t.radius).toBe(300);
    // maydonchadan uzoqda — plitka qiymati (bilinear)
    expect(at(t, 150, 150)).toBeCloseTo(515, 2);
  });

  it('ketma-ket maydonchalar: keyingisi ustidan', () => {
    const t = applyPads(grid(), [
      { id: 'pad_e', ring: sq(-40, -40, 80), z: 500, slope: 2 },
      { id: 'pad_f', ring: sq(-10, -10, 20), z: 503, slope: 2 },
    ]);
    expect(at(t, 0, 0)).toBeCloseTo(503, 3);
    expect(at(t, -30, -30)).toBeCloseTo(500, 3);
    expect(t.pads.map(p => p.id)).toEqual(['pad_e', 'pad_f']);
  });

  it('padGround — poligon ichidagi mavjud yer', () => {
    const g = padGround(grid(), sq(-20, -20, 40))!;
    expect(g.min).toBeCloseTo(498, 0); expect(g.max).toBeCloseTo(502, 0); expect(g.mean).toBeCloseTo(500, 1);
  });

  it('cleanPads — noto\'g\'ri qiymatlar tashlanadi, chegaralar', () => {
    expect(cleanPads(undefined)).toBeUndefined();
    expect(cleanPads([{ id: 'x', ring: sq(0, 0, 10), z: 1 }])).toBeUndefined();
    expect(cleanPads([{ id: 'pad_1', ring: [[0, 0], [1, 1]], z: 1 }])).toBeUndefined();
    const p = cleanPads([{ id: 'pad_1', ring: sq(0, 0, 10), z: 500.123, slope: 99 }])![0];
    expect(p.z).toBe(500.12); expect(p.slope).toBe(10);
    expect(cleanPads([{ id: 'pad_2', ring: sq(0, 0, 10), z: 5 }])![0].slope).toBe(2);
  });
  it('balansga keltirish: qazish ≈ to\'kish, padDz ishorasi', () => {
    const pad: Pad = { id: 'pad_b', ring: sq(-20, -20, 40), z: 495, slope: 2 }, base = grid();
    const z = padBalanceZ(base, [pad], 0)!;
    expect(z).toBeGreaterThan(497); expect(z).toBeLessThan(503);
    const st = applyPads(base, [{ ...pad, z }]).pads[0];
    expect(Math.abs(st.fill - st.cut)).toBeLessThan(0.03 * (st.fill + st.cut));
    const t = applyPads(base, [{ ...pad, z: 500 }]);
    const k = (x: number, y: number) => Math.round((y + t.radius) / t.step) * t.n + Math.round((x + t.radius) / t.step);
    expect(t.padDz![k(18, 0)]).toBeLessThan(0);   // sharq — qazish
    expect(t.padDz![k(-18, 0)]).toBeGreaterThan(0);   // g'arb — to'kish
    expect(t.padDz![k(150, 150)]).toBe(0);
  });
  it('vertikal reja: maydoncha tugunlari qat\'iy, balans ularni surmaydi, hajm mavjud yerga nisbatan', () => {
    const nx = 41, ny = 41, g = { x0: -100, y0: -100, step: 5, nx, ny }, E = new Float32Array(nx * ny), Z = new Float32Array(nx * ny), mask = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i, x = -100 + i * 5; E[q] = 500 + 0.03 * x; Z[q] = E[q]; if (Math.abs(x) <= 20 && Math.abs(-100 + j * 5) <= 20) { Z[q] = 503; mask[q] = 1; } }
    const site = [[[-90, -90], [90, -90], [90, 90], [-90, 90]] as [number, number][]];
    const base = { grid: g, E, site, surfMin: 0.005, surfMax: 0.01, balance: true, band: 30 };
    const o = grade({ ...base, fixed: { mask, Z } }), o0 = grade(base);
    for (let q = 0; q < nx * ny; q++) if (mask[q]) expect(o.D[q]).toBeCloseTo(Z[q], 4);
    expect(Math.abs(o.fill - o.cut)).toBeLessThan(0.02 * (o.fill + o.cut));   // balans boshqa joy hisobiga
    expect(o.fill).toBeGreaterThan(o0.fill);   // terrasa to'kishi hajmga kirdi
  });
});
