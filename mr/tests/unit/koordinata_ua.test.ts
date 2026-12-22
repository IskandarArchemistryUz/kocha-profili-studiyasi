/**
 * Ukraina koordinata tizimlari (egasi, 22.12.2026: 8 ta qabul testining toʻrtinchisi): УСК-2000 zonalari va 27 ta mahalliy tizim (МСК).
 * Avval МСК-32 dagi chegara fayli UTM deb oʻqilib 22,7 km chetga, Pulini sʼyomkasi (EPSG:6383) esa UTM 42N deb 2 749 km sharqqa tushardi.
 * Tayanch qiymatlar: pyproj 3.8.0 (EPSG v12.029; УСК-2000 → WGS 84 — EPSG:5840, rasmiy aniqligi 1 m).
 */
import { describe, it, expect } from 'vitest';
import { crsLabel, crsChoices, guessCrs, toLngLat, type CRS } from '../../src/core/crs';
import { parseGeoJSON, planImport } from '../../src/core/userlayers';
import { parseBoundary } from '../../src/core/boundary';
import { planTopo, type TopoRaw } from '../../src/core/topo';

type LL = [number, number];
const m = (a: number[], b: number[]) => Math.hypot((a[0] - b[0]) * 111_320 * Math.cos(b[1] * Math.PI / 180), (a[1] - b[1]) * 111_200);
/** [EPSG, sharq, shimol, uzunlik, kenglik] — har tizimning oʻz hududidan bitta nuqta (viloyat markazlari) */
const REF: [number, number, number, number, number][] = [
  [5562, 4715688.437, 5344860.946, 23.900000013, 48.199999997], [5563, 5421151.888, 5351571.65, 25.935800007, 48.292100001], [5564, 6324225.804, 5593953.88, 30.523400006, 50.450100002],
  [5565, 7410795.593, 5320988.247, 37.802800007, 48.015900003], [5566, 595072.409, 5388385.741, 22.287900007, 48.620800002], [5567, 618408.553, 5570612.451, 28.658700002, 50.254699998],
  [5568, 651433.264, 5372230.791, 35.046200008, 48.464699998], [5569, 522822.903, 5382398.998, 39.307799999, 48.573999999], [6381, 395072.409, 5388385.741, 22.287900007, 48.620800002],
  [6382, 302256.748, 5523140.306, 24.029700006, 49.839699998], [6383, 378327.233, 5586036.824, 28.100000013, 50.400000005], [6384, 337290.892, 5591157.51, 30.5234, 50.450099999],
  [6385, 270779.792, 5166893.953, 32.616900007, 46.635399999], [6386, 229576.092, 5370642.848, 35.046200006, 48.464700002], [6387, 322822.903, 5382398.998, 39.307799999, 48.573999999],
  [9821, 274751.744, 5599541.075, 30.142300008, 50.526100004], [9831, 268571.881, 4979803.373, 34.100300008, 44.9521], [9832, 285663.351, 5455685.017, 28.468200003, 49.233100003],
  [9833, 334849.285, 5624200.047, 25.325400013, 50.747199999], [9834, 303529.509, 5370205.853, 35.046200003, 48.464699999], [9835, 322700.266, 5320341.1, 37.802799998, 48.015899997],
  [9836, 311435.727, 5569305.426, 28.658700003, 50.254700001], [9837, 210758.012, 5388290.281, 22.287900015, 48.620800005], [9838, 235704.626, 5300965.767, 35.1396, 47.838800002],
  [9839, 297269.128, 5421141.668, 24.711100004, 48.922600004], [9840, 319496.723, 5375046.374, 32.262299999, 48.507899997], [9841, 322822.903, 5382398.998, 39.307799999, 48.573999999],
  [9851, 302256.748, 5523140.306, 24.029700006, 49.839699998], [9852, 312386.522, 5204589.453, 31.994600007, 46.974999999], [9853, 355657.144, 5150084.509, 30.723300002, 46.482499998],
  [9854, 352034.452, 5495410.527, 34.551400004, 49.588300004], [9855, 247154.738, 5610187.25, 26.251600002, 50.619899997], [9856, 321235.519, 5641967.129, 34.800300007, 50.907699998],
  [9857, 306979.076, 5491309.56, 25.594800012, 49.553500004], [9858, 280779.721, 5540262.146, 36.230400005, 49.9935], [9859, 232493.483, 5167200.798, 32.616900012, 46.635400004],
  [9860, 299182.807, 5476788.775, 26.98710001, 49.422999997], [9861, 340711.67, 5479312.457, 32.059800003, 49.444400002], [9862, 295355.412, 5351027.677, 25.935800011, 48.292100005],
  [9863, 250762.119, 5707862.225, 31.2893, 51.498200004], [9864, 301778.411, 5591026.062, 30.523400012, 50.450099997], [9865, 341816.108, 4942589.723, 33.525400006, 44.6167],
];
/** Irpin markazidagi 60 × 40 m sunʼiy uchastka: МСК-32 da va uning joyi */
const M32: LL[] = [[282387, 5598831], [282447, 5598831], [282447, 5598871], [282387, 5598871]], IRPIN: LL = [30.25, 50.52];
const M32_WGS: LL[] = [[30.25000692, 50.51999776], [30.25085294, 50.51999957], [30.25085104, 50.52035915], [30.25000502, 50.52035734]];
const gj = (rings: number[][][], epsg?: string) => JSON.stringify({ type: 'FeatureCollection', ...(epsg ? { crs: { type: 'name', properties: { name: epsg } } } : {}), features: rings.map(r => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...r, r[0]]] } })) });
const dxf = (r: number[][]) => ['0', 'SECTION', '2', 'ENTITIES', '0', 'LWPOLYLINE', '90', String(r.length), '70', '1', ...r.flatMap(p => ['10', String(p[0]), '20', String(p[1])]), '0', 'ENDSEC', '0', 'EOF'].join('\n');
/** Pulini sʼyomkasi (Jitomir viloyati): ikki bino, data.gov.ua/dataset/b2afa42d-c0e5-4a88-a01b-b54e63b44615, fayl ichida EPSG:6383 */
const PULINI: LL[][] = [[[389530.59, 5594628.91], [389526.8, 5594617.56], [389507.7, 5594623.92], [389511.48, 5594635.27]], [[389497.92, 5594639.87], [389494.19, 5594628.57], [389474.28, 5594635.15], [389478.02, 5594646.45]]];
const PULINI_WGS: LL[][] = [[[28.2595849, 50.4756255], [28.2595288, 50.4755241], [28.2592613, 50.4755841], [28.2593172, 50.4756856]], [[28.2591274, 50.475729], [28.2590721, 50.475628], [28.2587933, 50.4756902], [28.2588487, 50.4757911]]];
const near = (got: number[][], want: number[][], tol = 1) => { expect(got).toHaveLength(want.length); got.forEach((p, i) => expect(m(p, want[i]), `nuqta ${i}: ${p}`).toBeLessThan(tol)); };

describe('Ukraina koordinata tizimlari', () => {
  it('42 ta tizim (УСК-2000 ning 15 zonasi va 27 ta МСК): rasmiy hisobdan farq 1 sm dan kichik', () => {
    expect(REF.filter(([c, e, n, lon, lat]) => !(m(toLngLat(`epsg${c}`)([e, n]), [lon, lat]) < 0.01)).map(r => r[0])).toEqual([]);
  });

  it('Pulini sʼyomkasi: fayl ichidagi EPSG kodi oʻqiladi, binolar 1 m aniqlikda joyiga tushadi, ogohlantirish yoʻq', () => {
    for (const name of ['urn:ogc:def:crs:EPSG::6383', 'EPSG:6383', 'http://www.opengis.net/def/crs/EPSG/0/6383']) {
      const p = parseGeoJSON(gj(PULINI, name)); expect(p.crs).toBe('epsg6383');
      const plan = planImport('building.geojson', p, p.crs as CRS, 'bino', true, { origin: [28.2635, 50.4674], empty: false });
      expect(plan.warn).toEqual([]); plan.features.forEach((f, i) => near(f.polys![0][0], PULINI_WGS[i]));
    }
  });

  it('МСК-32 dagi chegara fayli: kod yozilgan boʻlsa ham, kodsiz DXF boʻlsa ham (loyiha Irpinda) 1 m aniqlikda', () => {
    const a = parseBoundary('chegara.geojson', gj([M32], 'urn:ogc:def:crs:EPSG::9821'), [69.28, 41.31]);   // loyiha hali boshqa joyda — kod yetarli
    near(a.rings[0], M32_WGS); expect(a.crs).toBe('epsg9821'); expect(crsLabel(a.crs)).toBe('МСК-32 (EPSG:9821)');
    const b = parseBoundary('chegara.dxf', dxf(M32), IRPIN); near(b.rings[0], M32_WGS); expect(b.crs).toBe('epsg9821');
  });

  it('kodsiz fayl hech bir tizimda loyihaga 5 km dan yaqin tushmasa — jim oʻtmaydi', () => {
    expect(() => parseBoundary('chegara.dxf', dxf(M32), [30.9, 50.2])).toThrow(/^Koordinata tizimi aniqlanmadi: faylda EPSG kodi yoʻq/);
  });

  it('Mening qatlamlarim: loyihadan 5 km dan uzoqqa tushgan fayl ogohlantiradi, toʻgʻrisi — yoʻq', () => {
    const p = parseGeoJSON(gj([M32], 'EPSG:9821')), warn = (origin: LL, empty = false) => planImport('x.geojson', p, 'epsg9821', undefined, true, { origin, empty }).warn;
    expect(warn(IRPIN)).toEqual([]);
    expect(warn([30.5234, 50.4501])).toEqual(['Fayl loyihadan 21 km uzoqqa tushdi — koordinata tizimini tekshiring']);
    expect(warn([69.28, 41.31], true)).toEqual([]);   // boʻsh loyiha fayl joyiga koʻchadi
    // loyihani qoplagan katta qatlam (viloyat hromadalari): markazi uzoqda boʻlsa ham xabarsiz
    const big = parseGeoJSON(gj([[[29.3, 49.2], [32.2, 49.2], [32.2, 51.5], [29.3, 51.5]]]));
    expect(planImport('hromadalar.geojson', big, 'wgs84', undefined, true, { origin: IRPIN, empty: false }).warn).toEqual([]);
  });

  it('kodsiz metrli fayl: tizim loyiha joyidan topiladi va xabar chiqmaydi; topilmasa yoki bir nechta tizim mos kelsa — aytiladi', () => {
    const KODSIZ = ['Faylda koordinata tizimi yozilmagan: roʻyxatdan toʻgʻri tizimni tanlang yoki avval loyiha joyini belgilang'];
    const p = parseGeoJSON(gj([M32])); expect(p.crs).toBe('metr');
    const g = guessCrs(p.box, IRPIN); expect(g.crs).toBe('epsg9821'); expect(g.km).toBeLessThan(0.1); expect(g.sure).toBe(true);
    for (const empty of [false, true]) expect(planImport('x.geojson', p, g.crs, undefined, true, { origin: IRPIN, empty }).warn).toEqual([]);
    expect(planImport('x.geojson', p, 'utm42', undefined, true, { origin: [69.28, 41.31], empty: true }).warn).toEqual(KODSIZ);   // yangi loyiha, joyi hali belgilanmagan
    // 60 × 60 km qatlam (tuman): bir nechta tizimda ham loyihani qoplaydi — taxmin markazi eng yaqini, lekin tekshirish soʻraladi
    const X = 282417, Y = 5598851, q = 30_000, big = parseGeoJSON(gj([[[X - q, Y - q], [X + q, Y - q], [X + q, Y + q], [X - q, Y + q]]])), b = guessCrs(big.box, IRPIN);
    expect(b).toMatchObject({ crs: 'epsg9821', km: 0, sure: false });
    expect(planImport('tuman.geojson', big, b.crs, undefined, true, { origin: IRPIN, empty: false }).warn).toEqual(KODSIZ);
    expect(planImport('tuman.geojson', { ...big, crs: 'epsg9821' }, 'epsg9821', undefined, true, { origin: IRPIN, empty: false }).warn).toEqual([]);   // kod yozilgan
  });

  it('tizimlar roʻyxati loyiha joyiga mos: Ukrainada УСК-2000, МСК va UTM 35–37; Oʻzbekistonda avvalgidek', () => {
    const ids = (o: LL) => crsChoices(o).map(c => c.id);
    expect(ids(IRPIN)).toEqual(expect.arrayContaining(['wgs84', 'utm35', 'utm36', 'utm37', 'epsg6384', 'epsg5564', 'epsg5568', 'epsg9821', 'epsg9864', 'epsg9853']));
    expect(ids(IRPIN)).toHaveLength(1 + 3 + 42); expect(ids(IRPIN)).not.toContain('utm42');
    expect(ids([69.28, 41.31])).toEqual(['wgs84', 'utm41', 'utm42']);
    expect(ids([2.35, 48.85])).toEqual(['wgs84', 'utm30', 'utm31', 'utm32']);
    expect(crsChoices(IRPIN).find(c => c.id === 'epsg9821')!.name).toBe('МСК-32 · Київська обл. (EPSG:9821)');
  });

  it('toposyomka: МСК-32 dagi nuqtalar UTM deb oʻqilib 22,7 km chetga tushmaydi', () => {
    const raw: TopoRaw = { format: 'csv', order: 'en', pts: M32.flatMap((p, i) => [p[0], p[1], 120 + i]), lines: [], warn: [] } as unknown as TopoRaw;
    const t = planTopo(raw, IRPIN); expect(t.crs).toBe('epsg9821'); expect(t.warn).toEqual([]);
    near([[t.xyz[0], t.xyz[1]]], [M32_WGS[0]]);
  });
});
