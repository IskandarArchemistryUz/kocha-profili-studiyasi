import { describe, it, expect } from 'vitest';
import { grade, volumes, triCutFill, lipschitzGraph, lipschitzGrid, drainFill, cartogram, sample, inPoly, type GGrid, type LEdge } from '../../src/core/grading';
import type { XY } from '../../src/core/geo';

/** toʻr: −20 … 120 m, qadam 5 m; uchastka 0 … 100 m kvadrat (tugunlarga toʻgʻri keladi) */
const G: GGrid = { x0: -20, y0: -20, step: 5, nx: 29, ny: 29 };
const SITE: XY[][] = [[[0, 0], [100, 0], [100, 100], [0, 100]]];
const field = (g: GGrid, f: (x: number, y: number) => number): Float32Array => { const a = new Float32Array(g.nx * g.ny); for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) a[j * g.nx + i] = f(g.x0 + i * g.step, g.y0 + j * g.step); return a; };
const inSite = (x: number, y: number) => inPoly(x, y, SITE);
const maxSlope = (g: GGrid, D: ArrayLike<number>, mask: (i: number, j: number) => boolean): number => {
  let m = 0;
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { if (!mask(i, j)) continue; for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= g.nx || b >= g.ny || !mask(a, b)) continue; m = Math.max(m, Math.abs(D[b * g.nx + a] - D[j * g.nx + i]) / (g.step * Math.hypot(di, dj))); } }
  return m;
};

describe('vertikal reja — uchburchakda qazish / toʻkish', () => {
  it('bir xil ishora: hajm = maydon × oʻrtacha', () => {
    expect(triCutFill(2, 1, 2, 3)).toEqual([4, 0]);
    expect(triCutFill(2, -1, -2, -3)).toEqual([0, 4]);
    expect(triCutFill(5, 0, 0, 0)[0]).toBe(0);
  });
  it('aralash ishora: aniq formula sonli integral bilan mos (xato < 0,2 %)', () => {
    const num = (a: number, b: number, c: number): [number, number] => {   // birlik uchburchak (maydon 0,5) da N² nuqta
      const N = 600; let f = 0, ct = 0;
      for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const u = (i + 1 / 3) / N, v = (j + 1 / 3) / N, h = a * (1 - u - v) + b * u + c * v; if (h > 0) f += h; else ct -= h; }
      const dA = 0.5 / (N * (N + 1) / 2); return [f * dA, ct * dA];
    };
    for (const [a, b, c] of [[1, -1, -1], [-1, 2, 0.5], [0.3, -0.1, 0.2], [-2, -0.5, 4], [1, 0, -1]]) {
      const [f, ct] = triCutFill(0.5, a, b, c), [nf, nc] = num(a, b, c);
      expect(Math.abs(f - nf)).toBeLessThan(0.002 * (nf + nc) + 1e-6);
      expect(Math.abs(ct - nc)).toBeLessThan(0.002 * (nf + nc) + 1e-6);
      expect(f - ct).toBeCloseTo(0.5 * (a + b + c) / 3, 9);   // sof hajm har doim aniq
    }
    expect(triCutFill(1, 1, -1, -1)[0]).toBeCloseTo(1 / 12, 12);
    expect(triCutFill(1, 1, -1, -1)[1]).toBeCloseTo(5 / 12, 12);
  });
});

describe('vertikal reja — ikki sirt orasidagi hajm', () => {
  it('tekis koʻtarish: 100 × 100 m × 0,5 m = 5 000 m³', () => {
    const v = volumes(G, field(G, () => 0), field(G, () => 0.5), inSite);
    expect(v.area).toBeCloseTo(10000, 6);
    expect(v.fill).toBeCloseTo(5000, 3); expect(v.cut).toBe(0); expect(v.maxFill).toBeCloseTo(0.5, 6);
  });
  it('qiya tekislik nol chizigʻi bilan: toʻkish = qazish = 1 250 m³ (nol chiziq katak ichidan oʻtadi)', () => {
    // nol chiziq x = 47,5 da — katak oʻrtasidan; analitik: toʻkish 100·(52,5²/200) = 1378,125; qazish 100·(47,5²/200) = 1128,125
    const v = volumes(G, field(G, () => 0), field(G, x => (x - 47.5) / 100), inSite);
    expect(v.fill).toBeCloseTo(1378.125, 2); expect(v.cut).toBeCloseTo(1128.125, 2);
    expect(v.net).toBeCloseTo(250, 2);
  });
  it('ikki chiziqli interpolyatsiya tugunda aniq', () => {
    const E = field(G, (x, y) => 0.01 * x + 0.02 * y);
    expect(sample(G, E, 35, 60)).toBeCloseTo(1.55, 5);
    expect(sample(G, E, 37.5, 61)).toBeCloseTo(0.375 + 1.22, 5);
  });
});

describe('vertikal reja — eng katta qiyalik (Lipshits proyeksiyasi)', () => {
  it('yoʻl profili: 2 m pogʻona 5 % ga yoyiladi; qolgan joyda oʻzgarmaydi; ogʻish ± teng', () => {
    const f = Array.from({ length: 41 }, (_, i) => (i < 20 ? 0 : 2)), e: LEdge[] = f.slice(1).map((_, i) => ({ a: i, b: i + 1, d: 5, L: 0.05 }));
    const z = lipschitzGraph(f, e);
    for (let i = 0; i + 1 < z.length; i++) expect(Math.abs(z[i + 1] - z[i]) / 5).toBeLessThanOrEqual(0.05 + 1e-9);
    expect(z[0]).toBe(0); expect(z[40]).toBe(2);                       // pogʻonadan uzoqda — relyef
    const dev = f.map((v, i) => z[i] - v);
    expect(Math.max(...dev)).toBeCloseTo(-Math.min(...dev), 9);        // yuqoriga va pastga bir xil
    expect(Math.max(...dev)).toBeLessThanOrEqual(1 + 1e-9);            // pogʻonaning yarmidan oshmaydi
  });
  it('chegaradan oshmagan profil oʻzgarmaydi', () => {
    const f = Array.from({ length: 30 }, (_, i) => 0.04 * 5 * i + Math.sin(i) * 0.02), e: LEdge[] = f.slice(1).map((_, i) => ({ a: i, b: i + 1, d: 5, L: 0.06 }));
    const z = lipschitzGraph(f, e);
    f.forEach((v, i) => expect(z[i]).toBeCloseTo(v, 12));
  });
  it('toʻrda: 6 m li tepalik 3 % ga keltiriladi; tekis joy va tashqari oʻzgarmaydi', () => {
    const E = field(G, (x, y) => 6 * Math.exp(-((x - 50) ** 2 + (y - 50) ** 2) / 300)), mask = new Uint8Array(G.nx * G.ny).fill(1);
    const D = lipschitzGrid(G, E, mask, 0.03);
    expect(maxSlope(G, D, () => true)).toBeLessThanOrEqual(0.03 + 1e-6);
    expect(maxSlope(G, E, () => true)).toBeGreaterThan(0.2);
    const flat = lipschitzGrid(G, field(G, x => 0.02 * x), mask, 0.03);
    flat.forEach((v, k) => expect(v).toBeCloseTo(0.02 * (G.x0 + (k % G.nx) * G.step), 5));
    const none = new Uint8Array(G.nx * G.ny); expect(Array.from(lipschitzGrid(G, E, none, 0.03))).toEqual(Array.from(E));
  });
});

describe('vertikal reja — suv oqishi', () => {
  it('berk pastlik toʻldiriladi: har ichki nuqtadan pastroq qoʻshni bor (eng kam nishab bilan)', () => {
    const E = field(G, (x, y) => 0.004 * x - 3 * Math.exp(-((x - 50) ** 2 + (y - 50) ** 2) / 200));   // 3 m chuqurlik
    const mask = new Uint8Array(G.nx * G.ny), out = new Uint8Array(G.nx * G.ny);
    for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) { mask[j * G.nx + i] = 1; if (i === 0 || j === 0 || i === G.nx - 1 || j === G.ny - 1) out[j * G.nx + i] = 1; }
    const smin = 0.003, D = drainFill(G, E, mask, out, smin);
    let pits = 0, raised = 0;
    for (let j = 1; j < G.ny - 1; j++) for (let i = 1; i < G.nx - 1; i++) {
      const q = j * G.nx + i; if (D[q] > E[q] + 1e-6) raised++;
      expect(D[q]).toBeGreaterThanOrEqual(E[q] - 1e-6);   // faqat toʻldiradi, qazimaydi
      let ok = false;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (D[(j + dj) * G.nx + i + di] <= D[q] - smin * G.step * Math.hypot(di, dj) * 0.999) { ok = true; break; }
      if (!ok) pits++;
    }
    expect(pits).toBe(0);
    expect(raised).toBeGreaterThan(10);
    expect(D[14 * G.nx + 14]).toBeGreaterThan(E[14 * G.nx + 14] + 2);   // chuqurlik tubi koʻtarilgan
  });
});

describe('vertikal reja — toʻliq hisob', () => {
  const base = { grid: G, site: SITE, surfMin: 0.002, surfMax: 0.05 };
  it('meʼyorga sigʻadigan tekis qiyalik: sirt oʻzgarmaydi, hajm ≈ 0', () => {
    const E = field(G, (x, y) => 0.01 * x + 0.005 * y), r = grade({ ...base, E, balance: true });
    expect(r.cut + r.fill).toBeLessThan(1);
    expect(Math.abs(r.shift)).toBeLessThan(1e-3);
    expect(r.warns).toEqual([]);
    expect(r.area).toBeCloseTo(10000, 3);
  });
  it('tepalik + chuqurlik: balans yoqilsa qazish ≈ toʻkish (farq < 1 %), oʻchirilsa surilmaydi', () => {
    const E = field(G, (x, y) => 0.005 * x + 4 * Math.exp(-((x - 30) ** 2 + (y - 40) ** 2) / 250) - 1.5 * Math.exp(-((x - 75) ** 2 + (y - 70) ** 2) / 150));
    const off = grade({ ...base, E, balance: false }), on = grade({ ...base, E, balance: true });
    expect(off.shift).toBe(0);
    expect(off.cut).toBeGreaterThan(50); expect(off.fill).toBeGreaterThan(5);
    expect(Math.abs(on.fill - on.cut) / (on.fill + on.cut)).toBeLessThan(0.01);
    // chet mavjud yerga ulanadi: uchastka chetidagi tugunlar surilmagan
    for (let i = 4; i <= 24; i++) for (const j of [4, 24]) expect(on.D[j * G.nx + i]).toBeCloseTo(E[j * G.nx + i], 5);
    // tashqarida sirt = relyef
    expect(on.D[0]).toBe(E[0]); expect(on.inside[0]).toBe(0); expect(on.inside[10 * G.nx + 10]).toBe(1);
  });
  it('zichlanish koeffitsiyenti: toʻkish × k = qazish', () => {
    const E = field(G, (x, y) => 3 * Math.exp(-((x - 50) ** 2 + (y - 50) ** 2) / 300)), r = grade({ ...base, E, balance: true, compact: 1.1 });
    expect(Math.abs(r.fill * 1.1 - r.cut) / r.cut).toBeLessThan(0.01);
  });
  it('koʻcha: tik yonbagʻirda profil eng katta qiyalikdan oshmaydi; chetdagi farq va tekis koʻcha — ogohlantirish', () => {
    const E = field(G, x => (x < 50 ? 0 : (x - 50) * 0.2)), axis: XY[] = [[0, 50], [100, 50]];   // 20 % yonbagʻir
    const r = grade({ ...base, E, streets: [{ axis, half: 6, smax: 0.06, smin: 0.004 }] });
    const p = r.profiles[0];
    for (let k = 0; k + 1 < p.length; k++) expect(Math.abs(p[k + 1][2] - p[k][2]) / Math.hypot(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1])).toBeLessThanOrEqual(0.06 + 1e-6);
    expect(r.street.reduce((a, b) => a + b, 0)).toBeGreaterThan(30);
    expect(r.warns.some(w => w.kind === 'street-cut')).toBe(true);       // relyefdan 1 m dan koʻp chetlashgan joy bor
    // tekis yerda koʻcha: eng kam qiyalik majburlanmaydi — ogohlantirish chiqadi
    const flat = grade({ ...base, E: field(G, () => 0), streets: [{ axis, half: 6, smax: 0.06, smin: 0.004 }] });
    expect(flat.warns.some(w => w.kind === 'street-flat')).toBe(true);
    // tekis yer suv oqishi uchun koʻtariladi (eng kam nishab 2 ‰ × ≤ 50 m ≈ 0,1 m) — faqat toʻkish
    expect(flat.cut).toBeLessThan(1e-6); expect(flat.fill).toBeGreaterThan(10); expect(flat.maxFill).toBeLessThan(0.15);
    // koʻcha koʻtarma ustida (past tomonda relyefdan baland) — chetdagi farq hisobotda
    expect(r.warns.find(w => w.kind === 'edge-drop')!.v).toBeGreaterThan(0.5);
  });
  it('chorraha: ikki koʻcha kesishgan nuqtada otmetka bitta', () => {
    const E = field(G, (x, y) => 0.03 * x + 0.1 * Math.max(0, y - 50));
    const r = grade({ ...base, E, streets: [{ axis: [[0, 50], [100, 50]], half: 5, smax: 0.05, smin: 0 }, { axis: [[50, 0], [50, 100]], half: 5, smax: 0.05, smin: 0 }] });
    const at = (p: [number, number, number, number][]) => p.find(q => q[0] === 50 && q[1] === 50)![2];
    expect(at(r.profiles[0])).toBe(at(r.profiles[1]));
  });
  it('bino ostida tekis maydoncha', () => {
    const E = field(G, x => 0.03 * x), ring: XY[] = [[30, 30], [62, 30], [62, 52], [30, 52]];
    const r = grade({ ...base, E, buildings: [{ ring }] });
    const zs: number[] = [];
    for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) { const x = G.x0 + i * G.step, y = G.y0 + j * G.step; if (x > 30 && x < 62 && y > 30 && y < 52) zs.push(r.D[j * G.nx + i]); }
    expect(zs.length).toBeGreaterThan(15);
    expect(Math.max(...zs) - Math.min(...zs)).toBeLessThan(1e-5);
    expect(zs[0]).toBeGreaterThan(0.03 * 30); expect(zs[0]).toBeLessThan(0.03 * 62);
    expect(r.cut).toBeGreaterThan(1); expect(r.fill).toBeGreaterThan(1);
  });
});

describe('vertikal reja — kartogramma maʼlumoti', () => {
  it('20 m kvadratlar: tugun otmetkalari, ustun yigʻindilari, jami = umumiy hajm', () => {
    const E = field(G, (x, y) => 0.005 * x + 4 * Math.exp(-((x - 30) ** 2 + (y - 40) ** 2) / 250));
    const r = grade({ grid: G, site: SITE, surfMin: 0.002, surfMax: 0.04, E, balance: true }), c = cartogram(G, E, r.D, SITE, 20);
    expect([c.cols, c.rows, c.x0, c.y0]).toEqual([5, 5, 0, 0]);
    expect(c.totFill).toBeCloseTo(r.fill, 1); expect(c.totCut).toBeCloseTo(r.cut, 1);
    expect(c.colFill.reduce((a, b) => a + b, 0)).toBeCloseTo(c.totFill, 3);
    expect(c.colCut.reduce((a, b) => a + b, 0)).toBeCloseTo(c.totCut, 3);
    const k = 2 * 6 + 1;   // tugun (20, 40)
    expect(c.exist[k]).toBeCloseTo(sample(G, E, 20, 40), 5);
    expect(c.work[k]).toBeCloseTo(c.design[k] - c.exist[k], 6);
    expect(Array.from(c.fill).every(v => !Number.isNaN(v))).toBe(true);
  });
  it('uchastkaga tegmagan kvadrat boʻsh (NaN); 40 m kvadrat', () => {
    const tri: XY[][] = [[[0, 0], [100, 0], [0, 100]]], E = field(G, () => 0), D = field(G, () => 1);
    const c = cartogram(G, E, D, tri, 20);
    expect(Number.isNaN(c.fill[4 * 5 + 4])).toBe(true);          // uchburchakdan tashqaridagi burchak
    expect(c.totFill).toBeCloseTo(5000, -1);                      // 100·100/2 × 1 m; chet kataklari — taxminiy
    expect(cartogram(G, E, D, SITE, 40).cols).toBe(3);
  });
});
