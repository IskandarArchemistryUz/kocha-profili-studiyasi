/** 19.12.2026 (egasi: «binolar DBN boʻyicha joylashsin»): generatorning UA natijasi DBN masofalariga mos — mustaqil oʻlchov bilan */
import { describe, it, expect } from 'vitest';
import { generate, DEFAULT_GEN, type GenParams, type GenSection } from '../../src/core/generator';
import { avoidObstacles } from '../../src/core/genfix';
import { boundaryNeed, edgeMain } from '../../src/core/setback';
import { dbnSep, dbnMaxH, facingMaxH } from '../../src/norms/sets';
import type { XY } from '../../src/core/geo';

const SHAPES: XY[][] = [
  [[0, 0], [120, 0], [120, 90], [0, 90]],
  [[0, 0], [160, 0], [0, 112]],
  [[0, 0], [180, 0], [180, 60], [90, 60], [90, 140], [0, 140]],
  [[0, 0], [150, 15], [140, 120], [-10, 100]],
];
const TYPES = ['perimetr', 'qatorlar', 'minora', 'blok_minora', 'pogona', 'taroq', 'ochiq', 'uklaster', 'siniq'] as const;
const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const dist = (A: XY[], B: XY[]) => { let d = Infinity; for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++) d = Math.min(d, segD(p, Q[i], Q[(i + 1) % Q.length])); return d; };
/** uzun (≥ 20 m) parallel va bir-biriga qaragan qirralar orasi: eng kichigi (yoʻq — Infinity) */
function facing(A: GenSection, B: GenSection): number {
  let best = Infinity; const E = (r: XY[]) => r.map((p, i) => [p, r[(i + 1) % r.length]] as [XY, XY]).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) >= 20);
  for (const [a, b] of E(A.ring)) for (const [c, d] of E(B.ring)) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], M = Math.hypot(d[0] - c[0], d[1] - c[1]);
    if (Math.abs(u[0] * (d[1] - c[1]) - u[1] * (d[0] - c[0])) / M > 0.05) continue;
    const t = (p: XY) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], ov = Math.min(L, Math.max(t(c), t(d))) - Math.max(0, Math.min(t(c), t(d))); if (ov < 3) continue;
    best = Math.min(best, Math.abs((c[0] - a[0]) * u[1] - (c[1] - a[1]) * u[0]));
  }
  return best;
}
const gen = (ring: XY[], o: Partial<GenParams>) => generate(ring, { ...DEFAULT_GEN, norms: 'UA', ...o } as GenParams, 3, { lat: 50.45, lng: 30.52 });

describe('DBN joylashuvi', () => {
  it('qiymatlar: 6.1.18 / 6.1.26 — 15 va 20 m, 15.2 — 6 m, 6.1.17 — 3 va 6 m', () => {
    expect([9, 11.1, 12, 48].map(h => dbnSep(h))).toEqual([15, 15, 20, 20]); expect(dbnSep(48, false)).toBe(6);
    expect(facingMaxH('UA', 19.9, true, 0)).toBeLessThan(12); expect(facingMaxH('UA', 20, true, 0)).toBe(Infinity); expect(facingMaxH('UA', 14.9, true, 0)).toBe(0);
    expect(dbnMaxH(30, true, 1)).toBe(30);
    expect([true, false].map(m => boundaryNeed('kocha', 30, true, 0, 'UA', m))).toEqual([6, 3]); expect(boundaryNeed('kocha', 30, true, 0, 'UA')).toBe(6);
    const ax: XY[] = [[0, 0], [100, 0]];
    expect(edgeMain([0, 10], [100, 10], [{ axis: ax, w: 20, main: false }])).toBe(false); expect(edgeMain([0, 90], [100, 90], [{ axis: ax, w: 20, main: true }])).toBeNull();
  });
  for (const t of TYPES) it(`${t}: har juft bino DBN masofasida, izohlarda Oʻzbekiston hujjati yoʻq`, () => {
    let built = 0; const bad: string[] = [];
    for (const [si, s] of SHAPES.entries()) for (const maxF of [3, 9, 16]) for (const variant of [0, 2]) {
      const r = gen(s, { typology: t, minF: Math.min(3, maxF), maxF, towerF: maxF, variant }), L = r.sections.filter(x => x.kind !== 'arka' && x.kind !== 'stilobat'); if (L.length) built++;
      expect(r.notes.join(' | ')).not.toMatch(/ShNQ|SanQvaN|QMQ|79-band|-izoh/);
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const f = facing(L[i], L[j]), need = dbnSep(Math.max(L[i].floors, L[j].floors) * 3), d = dist(L[i].ring, L[j].ring);
        if (d > 0.6 && f < need - 0.35) bad.push(`${si}/${maxF}/${variant}: fasad ${f.toFixed(1)} < ${need}`);
        if (d > 0.6 && d < 6 - 0.35) bad.push(`${si}/${maxF}/${variant}: oraliq ${d.toFixed(1)} < 6`);
      }
    }
    expect(bad).toEqual([]); expect(built).toBeGreaterThan(4);
  }, 300000);
  it('mavjud past uy yonida: balandlik masofadan oshmaydi (6.1.16.1), baland bino yonida 20 m', () => {
    const sec = (): GenSection => ({ ring: [[0, 0], [40, 0], [40, 15], [0, 15]], floors: 9, kind: 'oddiy', nonRes: 0, face: { p: [20, 0], n: [0, -1] } } as GenSection);
    const ob = (d: number, h: number) => [{ ring: [[0, -d - 10], [40, -d - 10], [40, -d], [0, -d]] as XY[], h }];
    const f = (d: number, h: number) => avoidObstacles([sec()], ob(d, h) as never, 3, 3, [], 6, 0, 'UA')[0]?.floors ?? 0;
    expect(f(21, 6)).toBe(7);    // 21 m → 7 qavat
    expect(f(16, 6)).toBe(3);    // < 20 m → ≤ 3 qavat
    expect(f(21, 27)).toBe(9); expect(f(16, 27)).toBe(0);
  });
});
