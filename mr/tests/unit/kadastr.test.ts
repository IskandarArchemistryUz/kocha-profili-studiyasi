import { describe, it, expect } from 'vitest';
// @ts-expect-error — vt-pbf da tur yoʻq (genplan.test.ts dagidek)
import vtpbf from 'vt-pbf';
import geojsonvt from 'geojson-vt';
import { kadastrTileUrl, fetchKadastr, kadastrLayer, kdModePatch, kdModeOf, kdTuri, kdToifa, kdRing, isKadastrLayer, kdDemo, kdIndex, KD_YER, KD_MAHALLA, KADASTR_SITE, KD_YAKKA, KD_KOP, KD_NOTURAR, KD_QX, KD_SUV, KD_ORMON, KD_MUHOFAZA, KD_ZAXIRA, KD_LINE, KD_TURI_COLORS, type Kadastr } from '../../src/context/kadastr';
import { tileRange } from '../../src/context/tiles';
import type { BBox } from '../../src/context/osm';
import { frame } from '../../src/core/geo';

/** 17.12.2026: eski manba (db.ngis.uz, UZKAD ArcGIS) «Token Required» qaytaradi. open.ngis.uz endi ochiq vektor plitkalar beradi:
 *  `land` (qatlam `arcgis.land_plots`: sync_scope, land_fund_class, district_soato, cadastre_code), `districts` (district_soato, label), `mahallas` (name).
 *  Namuna maydonlari — 17.12 dagi haqiqiy plitkadan (Toshkent, Shayxontohur); kadastr raqami ataylab sunʼiy. */
type F = { type: 'Feature'; properties: Record<string, unknown>; geometry: { type: 'Polygon'; coordinates: number[][][] } };
const sq = (w: number, s: number, e: number, n: number): number[][][] => [[[w, s], [e, s], [e, n], [w, n], [w, s]]];
const land = (objectid: number, sync_scope: string, land_fund_class: string, c: number[][][], district_soato = '1726277'): F =>
  ({ type: 'Feature', properties: { objectid, cadastre_code: `10:07:40:01:01:${objectid}`, sync_scope, region_soato: '1726', district_soato, land_fund_class }, geometry: { type: 'Polygon', coordinates: c } });
const C0: [number, number] = [69.2413, 41.3232];
const d = (dx: number, dy: number): [number, number] => [C0[0] + dx, C0[1] + dy];
const BB: BBox = [C0[1] - 0.004, C0[0] - 0.005, C0[1] + 0.004, C0[0] + 0.005];   // [janub, gʻarb, shimol, sharq] ≈ 840 × 890 m
const z16 = tileRange(BB, 16);
// z16 plitka chegarasi (gʻarbiy), bu nuqtada uchastka ikki plitkaga boʻlinadi
const XB = (z16.x0 + 1) / 2 ** 16 * 360 - 180;
const LAND = [
  land(1, 'IZHS', 'SETTLEMENTS', sq(...d(-0.0010, -0.0010), ...d(-0.0007, -0.0008))),
  land(2, 'MULTIFAMILY', 'SETTLEMENTS', sq(...d(0.0010, 0.0010), ...d(0.0014, 0.0013))),
  land(3, 'NON_RESIDENTIAL', 'INDUSTRY_TRANSPORT_DEFENSE', sq(XB - 0.0004, C0[1] + 0.0015, XB + 0.0004, C0[1] + 0.0018)),   // ikki plitkada
  land(4, 'LAND', 'RESERVE', sq(...d(0.0020, -0.0020), ...d(0.0024, -0.0017))),
  land(5, 'AGR_LANDS', 'AGRICULTURAL', sq(...d(-0.0030, 0.0020), ...d(-0.0026, 0.0024)), '1726280'),
];
const MAH: F[] = [{ type: 'Feature', properties: { objectid: 1726277013, name: 'Chaqar MFY', label: 'Chaqar MFY' }, geometry: { type: 'Polygon', coordinates: sq(...d(-0.004, -0.004), ...d(0.0005, 0.003)) } }];
const DIS: F[] = [
  { type: 'Feature', properties: { objectid: 1, district_soato: '1726277', label: 'Shayxontohur tumani' }, geometry: { type: 'Polygon', coordinates: sq(...d(-0.05, -0.05), ...d(0.05, 0.05)) } },
  { type: 'Feature', properties: { objectid: 2, district_soato: '1726280', label: 'Olmazor tumani' }, geometry: { type: 'Polygon', coordinates: sq(...d(-0.06, 0.05), ...d(0.05, 0.06)) } }];
const tiler = (fs: F[], layer: string) => { const idx = geojsonvt({ type: 'FeatureCollection', features: fs } as never, { maxZoom: 16, indexMaxZoom: 16, buffer: 64, tolerance: 0 });
  return (z: number, x: number, y: number) => { const t = idx.getTile(z, x, y); return new Uint8Array(vtpbf.fromGeojsonVt({ [layer]: t ?? { features: [] } }, { version: 2 })); }; };
const T = { land: tiler(LAND, 'arcgis.land_plots'), mahallas: tiler(MAH, 'arcgis.mahallas'), districts: tiler(DIS, 'arcgis.districts') };
type Opt = { fail?: (u: string) => boolean; seen?: string[] };
const fake = (o: Opt = {}) => (async (u: string) => {
  o.seen?.push(u);
  if (o.fail?.(u)) return new Response('', { status: 500 });
  const m = /\/tiles\/(land|mahallas|districts)\/(\d+)\/(\d+)\/(\d+)\.pbf$/.exec(u); if (!m) return new Response('', { status: 404 });
  return new Response(T[m[1] as keyof typeof T](+m[2], +m[3], +m[4]), { status: 200 });
}) as unknown as typeof fetch;

describe('manzil', () => {
  it('open.ngis.uz vektor plitkalari: qatlam/z/x/y.pbf', () => {
    expect(kadastrTileUrl('land', 16, 44843, 24291)).toBe('https://open.ngis.uz/api/geo/vector/tiles/land/16/44843/24291.pbf');
    expect(kadastrTileUrl('mahallas', 14, 1, 2)).toBe('https://open.ngis.uz/api/geo/vector/tiles/mahallas/14/1/2.pbf');
  });
});

describe('turi va toifa (portal afsonasi boʻyicha)', () => {
  it('yakka uy va koʻp kvartirali — sync_scope dan; qolgani — yer fondi toifasidan', () => {
    expect(kdTuri('IZHS', 'SETTLEMENTS')).toBe(KD_YAKKA);
    expect(kdTuri('IZHS', 'AGRICULTURAL')).toBe(KD_YAKKA);
    expect(kdTuri('MULTIFAMILY', 'SETTLEMENTS')).toBe(KD_KOP);
    for (const s of ['NON_RESIDENTIAL', 'YER_ELECTRON', 'AGR_LANDS', 'FORESTRY_LEASE', 'LAND']) {
      expect(kdTuri(s, 'AGRICULTURAL')).toBe(KD_QX); expect(kdTuri(s, 'RESERVE')).toBe(KD_ZAXIRA); expect(kdTuri(s, 'WATER')).toBe(KD_SUV);
      expect(kdTuri(s, 'FOREST')).toBe(KD_ORMON); expect(kdTuri(s, 'NATURE_RECREATION_HERITAGE')).toBe(KD_MUHOFAZA);
      for (const c of ['INDUSTRY_TRANSPORT_DEFENSE', 'SETTLEMENTS', 'OTHER', 'NULL', '']) expect(kdTuri(s, c)).toBe(KD_NOTURAR);
    }
    expect(kdTuri('', '')).toBe(KD_NOTURAR);
  });
  it('toifa — oʻqiladigan nom; notanish — «Koʻrsatilmagan»', () => {
    expect(kdToifa('SETTLEMENTS')).toBe('Aholi punktlarining yerlari');
    expect(kdToifa('INDUSTRY_TRANSPORT_DEFENSE')).toBe('Sanoat, transport, aloqa, mudofaa va boshqa maqsadlarga moʻljallangan yerlar');
    expect(kdToifa('RESERVE')).toBe('Zaxira yerlar');
    expect(kdToifa('OTHER')).toBe('Koʻrsatilmagan'); expect(kdToifa('')).toBe('Koʻrsatilmagan');
  });
  it('har turi uchun doimiy rang bor (zaxira ham)', () => { for (const t of [KD_YAKKA, KD_KOP, KD_NOTURAR, KD_QX, KD_SUV, KD_ORMON, KD_MUHOFAZA, KD_ZAXIRA]) expect(KD_TURI_COLORS[t]).toBeTypeOf('number'); });
});

describe('yuklash', () => {
  it('plitkalardan uchastkalar: turi, toifa, maydon, tuman (SOATO), mahalla (nuqta boʻyicha); kadastr raqami saqlanmaydi', async () => {
    const seen: string[] = [], k = await fetchKadastr(BB, fake({ seen }));
    expect(seen.filter(u => u.includes('/land/16/')).length).toBe((z16.x1 - z16.x0 + 1) * (z16.y1 - z16.y0 + 1));
    expect(k.parcels).toHaveLength(5);
    expect(k).toMatchObject({ cut: false, failed: 0, failedSrc: [] });
    const by = (t: string) => k.parcels.find(p => p.turi === t)!;
    expect(by(KD_YAKKA)).toMatchObject({ maqsad: 'Aholi punktlarining yerlari', tuman: 'Shayxontohur tumani', mahalla: 'Chaqar MFY' });
    expect(by(KD_KOP).mahalla).toBeUndefined();   // mahalla chegarasidan tashqarida
    expect(by(KD_QX)).toMatchObject({ tuman: 'Olmazor tumani', maqsad: 'Qishloq xoʻjaligiga moʻljallangan yerlar' });
    expect(by(KD_ZAXIRA).maqsad).toBe('Zaxira yerlar');
    // 25 × 22 m ≈ 560 m²
    expect(by(KD_YAKKA).m2).toBeGreaterThan(500); expect(by(KD_YAKKA).m2).toBeLessThan(620);
    expect(JSON.stringify(k)).not.toMatch(/10:07:40|cadastre/);
  });
  it('ikki plitkaga boʻlingan uchastka — bitta (objectid boʻyicha birlashtiriladi), maydoni toʻliq', async () => {
    const k = await fetchKadastr(BB, fake()), p = k.parcels.find(q => q.turi === KD_NOTURAR)!;
    expect(k.parcels.filter(q => q.turi === KD_NOTURAR)).toHaveLength(1);
    expect(p.polys).toHaveLength(1);
    // 0,0008° × 0,0003° ≈ 67 × 33 m ≈ 2 230 m²
    expect(p.m2).toBeGreaterThan(2100); expect(p.m2).toBeLessThan(2350);
  });
  it('katta hudud — 15-daraja; juda katta — markazdagi 64 plitka va «toʻliq emas»', async () => {
    const big: BBox = [C0[1] - 0.02, C0[0] - 0.025, C0[1] + 0.02, C0[0] + 0.025], seen: string[] = [];
    expect((await fetchKadastr(big, fake({ seen }))).cut).toBe(false);
    expect(seen.some(u => u.includes('/land/15/'))).toBe(true); expect(seen.some(u => u.includes('/land/16/'))).toBe(false);
    const huge: BBox = [C0[1] - 0.05, C0[0] - 0.06, C0[1] + 0.05, C0[0] + 0.06], s2: string[] = [], k = await fetchKadastr(huge, fake({ seen: s2 }));
    expect(s2.filter(u => u.includes('/land/')).length).toBe(64); expect(k.cut).toBe(true); expect(k.parcels.length).toBeGreaterThan(0);
  });
  it('ayrim plitka kelmasa — «toʻliq emas»; hammasi kelmasa — istisno; tuman va mahalla kelmasa ham uchastkalar chiqadi', async () => {
    let n = 0; const k = await fetchKadastr(BB, fake({ fail: u => u.includes('/land/') && n++ === 0 }));
    expect(k.cut).toBe(true); expect(k.failed).toBe(1);
    await expect(fetchKadastr(BB, fake({ fail: u => u.includes('/land/') }))).rejects.toThrow();
    const k2 = await fetchKadastr(BB, fake({ fail: u => !u.includes('/land/') }));
    expect(k2.parcels).toHaveLength(5); expect(k2.parcels.every(p => p.tuman === undefined && p.mahalla === undefined)).toBe(true); expect(k2.cut).toBe(false);
  });
  it('osilgan plitkalar — butun yuklash muddatdan oshmaydi, kelganlari chiqadi', async () => {
    const ok = fake(), first = kadastrTileUrl('land', 16, z16.x0, z16.y0);
    const hang = (async (u: string, o?: RequestInit) => (u.includes('/land/') && u !== first ? new Promise<Response>(() => { void o; }) : ok(u))) as unknown as typeof fetch;
    const t0 = Date.now(), k = await fetchKadastr(BB, hang, 80);
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(k.cut).toBe(true); expect(k.failed).toBe((z16.x1 - z16.x0 + 1) * (z16.y1 - z16.y0 + 1) - 1);
  });
});

describe('qatlam', () => {
  let k: Kadastr;
  const ready = async () => (k ??= await fetchKadastr(BB, fake()));
  it('sukut — kontur: bitta kulrang, toʻldirishsiz; manba; pasport maydonlari (toifa sarlavhada, takrorlanmaydi)', async () => {
    const pl = kadastrLayer(await ready(), 'Yer uchastkalari')!;
    expect(pl.meta).toMatchObject({ kind: 'yer', file: KADASTR_SITE, count: 5, colorBy: 'bir', color: KD_LINE, opacity: 0, catField: 'turi' });
    expect(isKadastrLayer(pl.meta)).toBe(true); expect(kdModeOf(pl.meta)).toBe('kontur');
    const y = pl.features.find(f => f.p.turi === KD_YAKKA)!;
    expect(y.p).toEqual({ turi: KD_YAKKA, turar: 'turar', maqsad: 'Aholi punktlarining yerlari', maydon_m2: expect.any(Number), tuman: 'Shayxontohur tumani', mahalla: 'Chaqar MFY' });
    expect(kadastrLayer({ ...k, parcels: [] }, 'x')).toBeNull();
  });
  it('rang rejimlari: turar/noturar (doimiy ranglar, zaxira ham), yer toifasi; oʻchirilgan toifa saqlanadi', async () => {
    const pl = kadastrLayer(await ready(), 'Y')!, fs = pl.features;
    const t = kdModePatch(pl.meta, fs, 'turi');
    expect(t).toMatchObject({ colorBy: 'toifa', catField: 'turi' }); expect(t.opacity).toBeGreaterThan(0);
    expect(t.cats!.map(c => c.v)).toEqual([KD_YAKKA, KD_KOP, KD_NOTURAR, KD_QX, KD_ZAXIRA]);
    const off = { catField: 'turi', cats: t.cats!.map(c => ({ ...c, on: c.v !== KD_NOTURAR })) };
    expect(kdModePatch(off, fs, 'kontur').cats!.find(c => c.v === KD_NOTURAR)!.on).toBe(false);
    const m = kdModePatch(off, fs, 'maqsad');
    expect(m.catField).toBe('maqsad'); expect(m.cats!.map(c => c.v).sort()).toEqual(['Aholi punktlarining yerlari', 'Qishloq xoʻjaligiga moʻljallangan yerlar', 'Sanoat, transport, aloqa, mudofaa va boshqa maqsadlarga moʻljallangan yerlar', 'Zaxira yerlar']);
  });
  it('12.12 dagi eski qatlam (UZKAD) maʼlumoti ham oʻqiladi: turi va maqsad oʻz holicha', () => {
    const old = [{ p: { turi: KD_YAKKA, maqsad: "Shahar va poselkadagi Yakka tartibdagi uylar bilan band bo'lgan yerlar", qatlam: 'TURAR' }, polys: [[[[69.23, 41.39], [69.2301, 41.39], [69.2301, 41.3901]]]] as [number, number][][][] }];
    const t = kdModePatch({ catField: 'turi', cats: [] }, old, 'turi');
    expect(t.cats!.map(c => c.v)).toEqual([KD_YAKKA]);
  });
  it('loyiha chegarasi: eng katta uchastkaning tashqi halqasi', async () => {
    const fs = kadastrLayer(await ready(), 'Y')!.features, big = fs.find(f => f.p.turi === KD_NOTURAR)!, small = fs.find(f => f.p.turi === KD_YAKKA)!;
    expect(kdRing([small, big])).toBe(big.polys![0][0]);
    expect(kdRing([])).toBeNull();
  });
});

describe('Uchastka turi «Koʻchirish» hisobiga (23.12)', () => {
  it('turi: yakka uy, koʻp kvartirali, noturar; maʼlumot bermaydigan turlar — yoʻq', () => {
    expect([KD_YAKKA, KD_KOP, KD_NOTURAR, KD_QX, KD_ZAXIRA].map(kdDemo)).toEqual(['yakka', 'kop', 'noturar', 'noturar', 'noturar']);
    expect([KD_YER, KD_MAHALLA, 'boshqa narsa', undefined].map(kdDemo)).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('nuqta tushgan eng kichik uchastka olinadi; teshik va tashqari — yoʻq', () => {
    const fr = frame(C0), f = (turi: string, ...rings: number[][][]) => ({ polys: [rings as [number, number][][]], p: { turi } });
    const katta = sq(...d(0, 0), ...d(0.004, 0.004))[0], teshik = sq(...d(0.0025, 0.0025), ...d(0.0035, 0.0035))[0], kichik = sq(...d(0.001, 0.001), ...d(0.002, 0.002))[0];
    const at = kdIndex([f(KD_NOTURAR, katta, teshik), f(KD_YAKKA, kichik)], fr.toLocal);
    expect(at(fr.toLocal(d(0.0015, 0.0015)))).toBe(KD_YAKKA);
    expect(at(fr.toLocal(d(0.0005, 0.0005)))).toBe(KD_NOTURAR);
    expect(at(fr.toLocal(d(0.003, 0.003)))).toBeUndefined();
    expect(at(fr.toLocal(d(0.01, 0.01)))).toBeUndefined();
  });
});
