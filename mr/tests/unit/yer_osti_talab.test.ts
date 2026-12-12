import { describe, it, expect } from 'vitest';
import { generate, DEFAULT_GEN } from '../../src/core/generator';
import { area, type XY } from '../../src/core/geo';

/** 10.12 (egasi: «har kvartiraga 2 tadan oshiq joy chiqdi, iqtisodga qimmat tushdi»): yer osti avtoturargohi
 *  izi butun daha emas — talabni qoplaydigan qismgacha qisqaradi; joylar talabdan bir qatordan ortiq oshmaydi */
const sq = (w: number, h: number): XY[] => [[0, 0], [w, 0], [w, h], [0, h]];
const cases: [string, XY[], Partial<typeof DEFAULT_GEN>][] = [
  ['200×150 qatorlar 5q', sq(200, 150), { typology: 'qatorlar', maxF: 5, minF: 5 }],
  ['160×120 perimetr 12q', sq(160, 120), { typology: 'perimetr', maxF: 12, minF: 9 }],
  ['120×100 perimetr 9q', sq(120, 100), { typology: 'perimetr', maxF: 9, minF: 5 }],
];
describe('Yer osti avtoturargohi talabga mos', () => {
  for (const [n, B, g] of cases) it(n, () => {
    const r = generate(B, { ...DEFAULT_GEN, ...g, parking: 'yer_osti' }, 3, { tashkent: true });
    const p = r.parking!; expect(p).toBeTruthy();
    const need = p.need ?? 0; expect(need).toBeGreaterThan(0);
    expect(p.spaces).toBeGreaterThanOrEqual(need);
    // bitta sathda bir-ikki qator ortiqcha boʻlishi mumkin — lekin chorakdan (yoki 60 joydan) oshmaydi (avval 1,5–2,6 ×)
    expect(p.spaces).toBeLessThanOrEqual(Math.max(need * 1.25, need + 60));
    expect(area(p.ring)).toBeLessThan(area(B));
  }, 20_000);   // 11.12: 7-izoh (H + insolyatsiya) — seksiya koʻproq, yer osti rejasi uzoqroq
});
