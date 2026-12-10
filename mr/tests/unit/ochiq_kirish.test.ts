import { describe, it, expect } from 'vitest';
import { openLot } from '../../src/core/openlot';
import type { XY } from '../../src/core/geo';

/** 10.12 (egasi skrinshotda: burchakdagi va qiya chetdagi joylarga «mashina kira olmaydi»): har joy oldida yoʻlak boʻlishi shart */
const pip = (q: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > q[1]) !== (yj > q[1]) && q[0] < (xj - xi) * (q[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const shapes: [string, XY[]][] = [
  ['egasi (siniq koʻcha)', [[-50, -35], [0, -21], [50, -27], [50, 35], [-50, 35]]],
  ['60×40', [[0, 0], [60, 0], [60, 40], [0, 40]]],
  ['trapetsiya', [[0, 0], [90, 10], [80, 60], [5, 50]]],
];
describe('Ochiq avtoturargoh: har joyga kirish mumkin', () => {
  for (const [n, A] of shapes) it(n, () => {
    const L = openLot(A, { mod: 'p90', trees: 0, cover: 'asfalt' })!;
    const road = [...L.drive, ...L.aisles, L.entry, ...L.turns, ...L.fillets];
    const on = (q: XY) => road.some(r => pip(q, r)) && !L.corners.some(r => pip(q, r));
    for (const S of L.stalls) {
      const c: XY = [S.reduce((t, p) => t + p[0], 0) / S.length, S.reduce((t, p) => t + p[1], 0) / S.length];
      const open = S.some((a, i) => { const b = S[(i + 1) % S.length], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k = 2 / Math.hypot(m[0] - c[0], m[1] - c[1]); return on([m[0] + (m[0] - c[0]) * k * 0.4, m[1] + (m[1] - c[1]) * k * 0.4]) || on([m[0] + (m[0] - c[0]) * k, m[1] + (m[1] - c[1]) * k]); });
      expect(open, `${n}: joy ${c.map(v => v.toFixed(1))}`).toBe(true);
    }
    // burchak koʻkalamzori ostida joy qolmaydi (joy oʻrtasi; R 1 m bordyur joy burchagini kesishi mumkin — ANDOZA)
    for (const S of L.stalls) for (const K of L.corners) expect(pip([S.reduce((t, p) => t + p[0], 0) / S.length, S.reduce((t, p) => t + p[1], 0) / S.length], K)).toBe(false);
    expect(L.notes.some(x => x.includes('olib tashlandi'))).toBe(true);
  });
});
