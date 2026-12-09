import { describe, it, expect } from 'vitest';
import { aisleArrows } from '../../src/scene/scene';
import type { XY } from '../../src/core/geo';

// 09.12 (egasi): Oʻzbekistonda oʻng tomonlama harakat — boʻlakdagi ikki strelka: sharqqa yuruvchi janubiy tasmada, gʻarbga — shimoliyda
function lanes(q: XY[]) {
  const lp: number[] = []; aisleArrows(q, lp, () => 0);
  // har strelka 3 kesma (tana + 2 uchi); tana — birinchisi
  const out: { y: number; dx: number }[] = [];
  for (let i = 0; i < lp.length; i += 18) { const x0 = lp[i], y0 = -lp[i + 2], x1 = lp[i + 3], y1 = -lp[i + 5]; out.push({ y: (y0 + y1) / 2, dx: x1 - x0 }); }
  return out;
}
describe('boʻlak strelkalari — oʻng tomonlama harakat', () => {
  for (const [nm, q] of [['soat strelkasiga teskari', [[0, 0], [30, 0], [30, 6], [0, 6]]], ['soat strelkasi boʻyicha', [[0, 0], [0, 6], [30, 6], [30, 0]]]] as [string, XY[]][])
    it(nm, () => {
      const L = lanes(q); expect(L.length).toBe(2);
      for (const l of L) expect(l.y < 3 ? l.dx > 0 : l.dx < 0).toBe(true);
    });
});
