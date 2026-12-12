/**
 * 09.12 (jonli sinov Q1): Toshkent shahri chegarasi — Master rejaning oʻz nusxasi (OSM 2216724). uz-geo.json shahar poligoni qoʻpol edi:
 * Sergeli uchastkasi (41,239; 69,218) «Toshkent viloyati» → sotuv narxi Angren (7,1 mln), yer toʻlovi yoʻq, moliya −28 %.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { projectEstimate } from '../../src/core/cost';
import { TS_RINGS, TS_OSM, inToshkentShahar } from '../../src/core/toshkentshahar';
import { placeCode, cityCode } from '../../src/core/district';
import { LAND_TASH } from '../../src/core/market';

const ha = (R: number[][]) => {
  const E = 6371008.8, la0 = 41.3 * Math.PI / 180, xy = R.map(([x, y]) => [E * x * Math.PI / 180 * Math.cos(la0), E * y * Math.PI / 180]);
  let a = 0; for (let i = 1; i < xy.length; i++) a += xy[i - 1][0] * xy[i][1] - xy[i][0] * xy[i - 1][1];
  return Math.abs(a) / 2 / 1e4;
};

describe('Toshkent shahri chegarasi (Q1)', () => {
  it('OSM 2216724: ikki yopiq halqa, jami ≈ 62 900 ga (Yangi Toshkent bilan)', () => {
    for (const R of TS_RINGS) expect(R[0]).toEqual(R[R.length - 1]);
    const s = TS_RINGS.reduce((a, R) => a + ha(R), 0);
    expect(Math.abs(s - TS_OSM.ha) / TS_OSM.ha).toBeLessThan(0.005);
  });
  it('ichida: Sergeli (Q1 loti), Bektemir, Yangihayot, Chilonzor, Mirzo Ulugʻbek (etalon-mu), Chorsu, Yangi Toshkent (etalon-yt)', () => {
    for (const [x, y] of [[69.218, 41.239], [69.335, 41.21], [69.2, 41.2], [69.2, 41.275], [69.335, 41.34], [69.235, 41.326], [69.44106, 41.291]])
      expect(inToshkentShahar(x, y), `${x}, ${y}`).toBe(true);
  });
  it('tashqarida: Nurafshon, Chirchiq, Olmaliq, Yangiyoʻl, Samarqand', () => {
    for (const [x, y] of [[69.35, 41.04], [69.58, 41.47], [69.6, 40.85], [69.05, 41.11], [66.96, 39.65]])
      expect(inToshkentShahar(x, y), `${x}, ${y}`).toBe(false);
  });
  it('kod: shahar ichida — 1726 (uz-geo viloyat yoki «Yakkasaroy» desa ham); uz-geo shahar, aniq chegaradan tashqari — 1727', () => {
    expect(placeCode('Tashkent Region', 'Yakkasaray', 69.218, 41.239)).toBe('1726');
    expect(placeCode('Tashkent Region', 'Kibray', 69.335, 41.34)).toBe('1726');
    expect(placeCode('Tashkent', 'Yakkasaray', 69.58, 41.47)).toBe('1727');
    expect(placeCode('Andijan Region', null, 72.34, 40.78)).toBe('1703');
    expect(cityCode('1727233', [69.218, 41.239])).toBe('1726');
    expect(cityCode('1726283', [69.218, 41.239])).toBe('1726283');   // shahar tumani tanlangan — oʻzgarmaydi
    expect(cityCode('1727233', [69.58, 41.47])).toBe('1727233');
    expect(cityCode('1703', [69.218, 41.239])).toBe('1703');   // boshqa viloyat — ataylab tanlangan boʻlishi mumkin
    expect(cityCode('1726', undefined)).toBe('1726');
  });
  it('narx: Sergeli loti, saqlangan kod viloyat (1727) — sotuv shahar narxi, yer toʻlovi sukuti bor (Angren va «yer yoʻq» emas)', () => {
    const doc = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8'), () => 't');
    const q1 = { ...doc, origin: [69.218, 41.239] as [number, number], settings: { ...doc.settings, district: '1727' } };
    const D = derive(q1), e = projectEstimate(q1, D, q1.settings.cost ?? {}, {});
    expect(e.salePlace).not.toBe('Angren shahri');
    expect(e.land?.v).toBe(Math.round(LAND_TASH.v * D.siteHa * 1e4));
    const far = { ...q1, origin: [69.58, 41.47] as [number, number] }, e2 = projectEstimate(far, derive(far), far.settings.cost ?? {}, {});
    expect(e2.land).toBeFalsy();
  }, 120_000);
});
