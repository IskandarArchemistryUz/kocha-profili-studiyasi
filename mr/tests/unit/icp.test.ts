import { describe, it, expect } from 'vitest';
import { ICP_PLI, constructionK } from '../../src/core/icp';
import { placeOf } from '../../src/core/place';

describe('ICP 2021 qurilish narxi darajasi (X1)', () => {
  it('jadval: 173 iqtisodiyot, Oʻzbekiston va qoʻshnilar manbadagi qiymat bilan', () => {
    expect(Object.keys(ICP_PLI).length).toBe(173);
    expect(ICP_PLI.UZ).toBe(34.61); expect(ICP_PLI.KZ).toBe(47.45); expect(ICP_PLI.KG).toBe(26.84); expect(ICP_PLI.TJ).toBe(28.9);
    expect(ICP_PLI.US).toBe(307.84); expect(ICP_PLI.RU).toBe(46.41);
    expect(ICP_PLI.TM).toBeUndefined();   // Turkmaniston — ICP 2021 da qiymat yoʻq
  });
  it('k = PLI ÷ PLI(UZ): Oʻzbekiston 1, Qozogʻiston ≈ 1,37, Keniya ≈ 1,88; yoʻq — null', () => {
    expect(constructionK('UZ')!.k).toBe(1);
    expect(constructionK('KZ')!.k).toBeCloseTo(1.371, 3);
    expect(constructionK('ke')!.k).toBeCloseTo(1.875, 3);
    expect(constructionK('TM')).toBeNull(); expect(constructionK(null)).toBeNull();
  });
  it('joydan: Zanzibar → Tanzaniya, Olmaota → Qozogʻiston', () => {
    expect(constructionK(placeOf(39.19, -6.16).country)!.pli).toBe(71.54);
    expect(constructionK(placeOf(76.95, 43.24).country)!.pli).toBe(47.45);
  });
});
