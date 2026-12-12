/**
 * 09.12 (X2; egasi: sotuv narxi — rasmiy statistika, foyda soligʻi — OECD): xorijda sotuv narxi va soliq sukuti.
 * Raqamlar manbadagi bilan tekshiriladi (`core/intlmarket.ts`): Olmaota 746 673 ₸/m² (birlamchi, 10.2026) ÷ 456,93 ₸/$;
 * Bishkek 113 502,3 som/m² (09.2026) ÷ 87,45; Dushanbe 8 207 TJS/m² (2025) ÷ 9,3274. OECD CIT_C 2026: KZ 20, DE 30,13, UZ 15.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { projectEstimate, RATE0, CLASS0 } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { feasQuantities } from '../../src/core/cost';
import { intlSale, intlTax, CIT, FX, NEAR_KM } from '../../src/core/intlmarket';

const R = RATE0.v;
const mu = () => importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8'), () => 't');
const at = (lng: number, lat: number) => { const d = mu(); return { ...d, origin: [lng, lat] as [number, number] }; };

describe('xorijda sotuv narxi — rasmiy statistika (X2)', () => {
  it('Olmaota: birlamchi bozor oʻrtachasi ±10 %, dollar orqali soʻmga; komfort — M', () => {
    const s = intlSale('komfort', 'KZ', [76.95, 43.24], R), d = 746_673 / 456.93;
    expect(FX.KZT.v).toBe(456.93);
    expect(s.place).toBe('Olmaota'); expect(s.kind).toBe('city'); expect(s.range!.t).toBe('M');
    expect(s.usd![0]).toBeCloseTo(d * 0.9, 6); expect(s.usd![1]).toBeCloseTo(d * 1.1, 6);
    expect(Math.abs(s.range!.lo - d * 0.9 * R)).toBeLessThanOrEqual(5e3); expect(Math.abs(s.range!.hi - d * 1.1 * R)).toBeLessThanOrEqual(5e3);
    expect(s.range!.src).toContain('746 673'); expect(s.range!.src).toContain('Milliy statistika');
  });
  it('Bishkek va Dushanbe: umumiy oʻrtacha → [d; 1,2 d]; biznes — sinf nisbati, P', () => {
    const b = intlSale('komfort', 'KG', [74.6, 42.87], R), dB = 113_502.3 / 87.45;
    expect(b.place).toBe('Bishkek'); expect(b.usd![0]).toBeCloseTo(dB, 6); expect(b.usd![1]).toBeCloseTo(dB * 1.2, 6);
    const t = intlSale('komfort', 'TJ', [68.78, 38.56], R), dT = 8_207 / 9.3274;
    expect(t.place).toBe('Dushanbe'); expect(t.usd![0]).toBeCloseTo(dT, 6);
    const z = intlSale('biznes', 'TJ', [68.78, 38.56], R), mid = (r: { lo: number; hi: number; mid?: number }) => r.mid ?? (r.lo + r.hi) / 2;
    expect(z.usd![0] / t.usd![0]).toBeCloseTo(mid(CLASS0.biznes.sale!) / mid(CLASS0.komfort.sale!), 6); expect(z.range!.t).toBe('P');
  });
  it(`shahardan uzoq (> ${NEAR_KM} km): Qozogʻiston — respublika oʻrtachasi (P); Qirgʻiziston (Norin) va Tanzaniya — sukut yoʻq`, () => {
    const k = intlSale('komfort', 'KZ', [67.7, 47.8], R);
    expect(k.kind).toBe('region'); expect(k.range!.t).toBe('P'); expect(k.usd![0]).toBeCloseTo(629_463 / 456.93 * 0.9, 6);
    expect(intlSale('komfort', 'KG', [75.99, 41.43], R).range).toBeNull();
    expect(intlSale('komfort', 'TZ', [39.19, -6.16], R).range).toBeNull();
  });
  it('kurs oʻzgarsa — dollar qiymati oʻzgarmaydi, soʻm qiymati kurs bilan', () => {
    const a = intlSale('komfort', 'KZ', [76.95, 43.24], R), b = intlSale('komfort', 'KZ', [76.95, 43.24], R * 1.1);
    expect(b.usd).toEqual(a.usd); expect(b.range!.lo / a.range!.lo).toBeCloseTo(1.1, 2);
  });
});

describe('xorijda foyda soligʻi — OECD (X2)', () => {
  it('jadval: 146 yurisdiksiya; KZ 20, UZ 15, DE 30,13, US 25,53; TR — 2025; KG, TJ — yoʻq', () => {
    expect(Object.keys(CIT).length).toBe(146);
    expect(intlTax('KZ')!.v).toBe(20); expect(intlTax('UZ')!.v).toBe(15); expect(intlTax('DE')!.v).toBe(30.13); expect(intlTax('US')!.v).toBe(25.53);
    expect(intlTax('TR')!.at).toBe('2025'); expect(intlTax('KZ')!.src).toContain('OECD');
    expect(intlTax('KG')).toBeNull(); expect(intlTax('TJ')).toBeNull();
  });
  it('loyiha: Olmaotada — sotuv narxi bor, soliq 20 %, tushum > 0; oʻz stavkasi ustun; Tanzaniyada — 15 % sukut va izoh; Toshkentda — oʻzgarishsiz', () => {
    const a = at(76.95, 43.24), D = derive(a), e = projectEstimate(a, D, a.settings.cost ?? {}, {});
    expect(e.salePlace).toBe('Olmaota'); expect(e.sale).not.toBeNull(); expect(e.saleCom).toBeNull(); expect(e.land).toBeNull();
    expect(e.intl!.tax).toBe(20); expect(e.intl!.saleUsd![0]).toBeCloseTo(746_673 / 456.93 * 0.9, 6);
    const f = feasibility(e, feasQuantities(a, D), {}); expect(f.tax).toBe(20); expect(f.T.mid).toBeGreaterThan(0);
    expect(feasibility(e, feasQuantities(a, D), { tax: 10 }).tax).toBe(10);
    const z = at(39.19, -6.16), ez = projectEstimate(z, derive(z), z.settings.cost ?? {}, {});
    expect(ez.sale).toBeNull(); expect(ez.intl!.tax).toBeNull(); expect(ez.intl!.taxSrc).toContain('OECD foyda soligʻi jadvalida yoʻq');
    expect(feasibility(ez, feasQuantities(z, derive(z)), {}).tax).toBe(15);
    const t = mu(), et = projectEstimate(t, derive(t), t.settings.cost ?? {}, {});
    expect(et.intl).toBeUndefined(); expect(feasibility(et, feasQuantities(t, derive(t)), {}).tax).toBe(15);
  }, 120_000);
});
