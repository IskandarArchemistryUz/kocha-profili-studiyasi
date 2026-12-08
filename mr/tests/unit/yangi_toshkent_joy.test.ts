import { describe, it, expect } from 'vitest';
import { inYangiToshkent, YT_RING } from '../../src/core/yangitoshkent';
import { autoPlace, marketSale, YT_CODE } from '../../src/core/market';

/** 08.12 (jonli sinov, 10-qadam): Yangi Toshkentdagi uchastka «Yuqorichirchiq» deb Angren narxini (7,1 mln) olardi — moliya −25,7 % */
describe('Yangi Toshkent — joydan avtomatik', () => {
  it('chegara: OSM 17389398, yopiq halqa, maydoni ≈ 19 624 ga', () => {
    expect(YT_RING[0]).toEqual(YT_RING[YT_RING.length - 1]);
    const R = 6371008.8, la0 = 41.24 * Math.PI / 180, xy = YT_RING.map(([x, y]) => [R * x * Math.PI / 180 * Math.cos(la0), R * y * Math.PI / 180]);
    let a = 0; for (let i = 1; i < xy.length; i++) a += xy[i - 1][0] * xy[i][1] - xy[i][0] * xy[i - 1][1];
    expect(Math.abs(a) / 2 / 1e4).toBeGreaterThan(19_400); expect(Math.abs(a) / 2 / 1e4).toBeLessThan(19_850);
  });
  it('nuqtalar: etalon-yt ichida; Toshkent markazi, Chirchiq, Yuqorichirchiq markazi tashqarida', () => {
    expect(inYangiToshkent(69.44106, 41.291)).toBe(true);
    expect(inYangiToshkent(69.24, 41.31)).toBe(false);
    expect(inYangiToshkent(69.56, 41.47)).toBe(false);
    expect(inYangiToshkent(69.58, 41.21)).toBe(false);
  });
  it('narx: YT ichida — Yangi Toshkent 10,9–13,9 (Yuqorichirchiq → Angren 7,1 emas)', () => {
    const p = autoPlace([69.44106, 41.291]); expect(p).toBe(YT_CODE);
    expect(autoPlace([69.24, 41.31])).toBeUndefined(); expect(autoPlace(undefined)).toBeUndefined();
    const m = marketSale('komfort', '1727233', p);
    expect(m).toMatchObject({ place: 'Yangi Toshkent', range: { lo: 10_900_000, hi: 13_900_000 } });
    expect(marketSale('komfort', '1727233').place).toBe('Angren shahri');
  });
});
