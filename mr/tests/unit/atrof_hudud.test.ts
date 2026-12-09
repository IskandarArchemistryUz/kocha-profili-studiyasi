import { describe, it, expect } from 'vitest';
import { ctxAreaPrice } from '../../src/core/boundary';
import { caRing, caFromRing, caHa, caPrice, type CAState } from '../../src/ui/ctxarea';

/** 09.12 (egasi): atrof hududi — toʻrtburchak / doira, narx maydonga qarab */
describe('atrof hududi narxi', () => {
  it('400 ga gacha bepul, keyin har boshlangan 900 ga uchun +1', () => {
    expect(ctxAreaPrice(0)).toBe(0);
    expect(ctxAreaPrice(400)).toBe(0);
    expect(ctxAreaPrice(401)).toBe(1);
    expect(ctxAreaPrice(1300)).toBe(1);
    expect(ctxAreaPrice(1301)).toBe(2);
    expect(ctxAreaPrice(Math.PI * 900)).toBe(3);
    expect(ctxAreaPrice(11.8 * 11.8 * 100)).toBe(16);    // eng katta hudud
  });
});

describe('shakl ↔ halqa', () => {
  const c: [number, number] = [69.2797, 41.3112];
  it('toʻrtburchak: 4 nuqta, maydon va qayta tiklash', () => {
    const s: CAState = { shape: 'rect', c, hw: 950, hh: 700, r: 950 };
    const ring = caRing(s); expect(ring).toHaveLength(4);
    expect(caHa(s)).toBeCloseTo(266, 0); expect(caPrice(s)).toBe(0);
    const b = caFromRing(ring)!; expect(b.shape).toBe('rect'); expect(b.hw).toBeCloseTo(950, -1); expect(b.hh).toBeCloseTo(700, -1);
  });
  it('doira: 72 nuqta, maydon va qayta tiklash', () => {
    const s: CAState = { shape: 'circle', c, hw: 1200, hh: 1200, r: 1200 };
    const ring = caRing(s); expect(ring).toHaveLength(72);
    expect(caHa(s)).toBeCloseTo(452.4, 0); expect(caPrice(s)).toBe(1);
    const b = caFromRing(ring)!; expect(b.shape).toBe('circle'); expect(b.r).toBeCloseTo(1200, -1);
  });
  it('erkin chegara (fayldan) — shakl emas', () => {
    expect(caFromRing([c, [c[0] + 0.01, c[1]], [c[0] + 0.01, c[1] + 0.005], [c[0] + 0.003, c[1] + 0.012], [c[0] - 0.004, c[1] + 0.006]])).toBeNull();
  });
});
