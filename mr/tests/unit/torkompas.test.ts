/** Toʻr burilishi kompasi (ui/torkompas.ts): burchak −90…90 oraligʻida, aylantirib oʻtilsa ham sakramaydi */
import { describe, expect, it } from 'vitest';
import { burama } from '../../src/ui/torkompas';

describe('kompas burchagi', () => {
  it('−90…90 oraligʻida; toʻr 180° dan keyin oʻzini takrorlaydi', () => {
    expect([0, 45, 90, -90, 95, -95, 180, 270, 360, -200].map(burama)).toEqual([0, 45, 90, 90, -85, 85, 0, 90, 0, -20]);
  });
  it('har qanday son uchun ayni toʻr', () => { for (let v = -400; v <= 400; v += 7) { const q = burama(v); expect(q).toBeGreaterThan(-90); expect(q).toBeLessThanOrEqual(90); expect(Math.abs((v - q) % 180)).toBe(0); } });
});
