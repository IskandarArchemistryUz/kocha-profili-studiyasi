import { describe, it, expect } from 'vitest';
import { tani } from '../../src/ui/planshet/siyoh';
import type { XY } from '../../src/core/geo';

/* Planshet: qalam chizigʻi nimaligini tanish — koʻcha oʻqi yoki joyni aylantirish */
const oraliq = (a: XY, b: XY, n = 20): XY[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n + Math.sin(i * 2) * 0.6, a[1] + (b[1] - a[1]) * i / n + Math.cos(i * 3) * 0.6]);
describe('qalam chizigʻi', () => {
  it('qoʻl titrashi bilan tortilgan toʻgʻri chiziq — ikki nuqtali koʻcha oʻqi', () => { const s = tani(oraliq([0, 0], [160, 12])); expect(s?.tur).toBe('chiziq'); expect(s?.tur === 'chiziq' && s.o.length).toBe(2); });
  it('burilgan chiziqning burchagi saqlanadi', () => { const s = tani([...oraliq([0, 0], [100, 0]), ...oraliq([100, 0], [100, 80])]); if (s?.tur !== 'chiziq') throw new Error('chiziq emas'); expect(s.o.length).toBe(3); expect(Math.hypot(s.o[1][0] - 100, s.o[1][1])).toBeLessThan(3); });
  it('toʻrtburchak halqa — toʻrt burchak, markazi oʻrtada', () => { const s = tani([...oraliq([0, 0], [120, 0]), ...oraliq([120, 0], [120, 80]), ...oraliq([120, 80], [0, 80]), ...oraliq([0, 80], [1, 4])]); if (s?.tur !== 'halqa') throw new Error('halqa emas'); expect(s.r.length).toBe(4); expect(s.m[0]).toBeCloseTo(60, -1); expect(s.m[1]).toBeCloseTo(40, -1); });
  it('nuqta va kalta chiziq — hech narsa', () => { expect(tani([[0, 0], [1, 0], [2, 1], [3, 1]])).toBeNull(); });
});
