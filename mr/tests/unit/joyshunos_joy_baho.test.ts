import { describe, it, expect } from 'vitest';
import { bahoParts, bahoMix, BAHO_W0, type BahoIn } from '../../src/joyshunos/joybaho';
import type { XY } from '../../src/joyshunos/windflow';

/** Joy bahosi (17.12): toʻrt mezon 0…1, bino va suv ichida, doiradan tashqarida — baholanmaydi */
const sq = (cx: number, cy: number, a: number): XY[] => [[cx - a, cy - a], [cx + a, cy - a], [cx + a, cy + a], [cx - a, cy + a]];
const R = 400, n = 81;
const base = (o: Partial<BahoIn> = {}): BahoIn => ({ R, n, blds: [], water: [], green: [], roads: [], svc: [], ...o });
const at = (a: Float32Array | Uint8Array, x: number, y: number) => { const st = 2 * R / (n - 1), i = Math.round((x + R) / st), j = Math.round((y + R) / st); return a[j * n + i]; };

describe('joy bahosi — mezonlar', () => {
  it('bino va suv ichida, doiradan tashqarida baholanmaydi', () => {
    const b = bahoParts(base({ blds: [sq(100, 100, 30)], water: [sq(-150, 0, 40)] }));
    expect(at(b.ok, 100, 100)).toBe(0); expect(at(b.ok, -150, 0)).toBe(0); expect(at(b.ok, 390, 390)).toBe(0); expect(at(b.ok, 0, 0)).toBe(1);
    expect(Number.isNaN(at(bahoMix(b, BAHO_W0), 100, 100))).toBe(true);
  });
  it('yashil: bogʻga yaqin joy yuqori, 400 m dan uzoq — 0', () => {
    const p = bahoParts(base({ green: [sq(0, 0, 40)] })).p.yashil;
    expect(at(p, 60, 0)).toBeGreaterThan(0.9); expect(at(p, 200, 0)).toBeGreaterThan(at(p, 300, 0)); expect(at(p, 380, -380)).toBe(0);   // bogʻ chetidan ≈ 480 m
  });
  it('koʻcha: 15 m gacha — 1, 200 m va undan uzoq — 0', () => {
    const p = bahoParts(base({ roads: [[[-400, 0], [400, 0]]] })).p.kocha;
    expect(at(p, 0, 10)).toBe(1); expect(at(p, 0, 100)).toBeGreaterThan(0.3); expect(at(p, 0, 250)).toBe(0);
  });
  it('xizmat: 500 m ichida 8 ta va koʻp — 1, hech biri — 0', () => {
    const svc: XY[] = Array.from({ length: 8 }, (_, k) => [Math.cos(k) * 100, Math.sin(k) * 100]);
    const p = bahoParts(base({ svc })).p.xizmat;
    expect(at(p, 0, 0)).toBe(1); expect(at(bahoParts(base()).p.xizmat, 0, 0)).toBe(0);
  });
  it('nishab: tekis joy — 1, 20 % qiyalik — 0', () => {
    expect(at(bahoParts(base({ H: () => 400 })).p.nishab, 0, 0)).toBe(1);
    expect(at(bahoParts(base({ H: x => x * 0.2 })).p.nishab, 0, 0)).toBe(0);
  });
});

describe('joy bahosi — ogʻirliklar', () => {
  const b = bahoParts(base({ green: [sq(0, 0, 40)], roads: [[[-400, -200], [400, -200]]] }));
  it('faqat bitta mezon ogʻirligi berilsa — natija shu mezonga teng', () => {
    const m = bahoMix(b, { xizmat: 0, yashil: 1, kocha: 0, nishab: 0 });
    expect(at(m, 120, 0)).toBeCloseTo(at(b.p.yashil, 120, 0), 6);
  });
  it('ogʻirliklar normallanadi; hammasi 0 boʻlsa — teng ogʻirlik', () => {
    const a = bahoMix(b, { xizmat: 2, yashil: 2, kocha: 2, nishab: 2 }), e = bahoMix(b, BAHO_W0), z = bahoMix(b, { xizmat: 0, yashil: 0, kocha: 0, nishab: 0 });
    expect(at(a, 120, -100)).toBeCloseTo(at(e, 120, -100), 6); expect(at(z, 120, -100)).toBeCloseTo(at(e, 120, -100), 6);
    expect(at(e, 120, -100)).toBeGreaterThanOrEqual(0); expect(at(e, 120, -100)).toBeLessThanOrEqual(1);
  });
});
