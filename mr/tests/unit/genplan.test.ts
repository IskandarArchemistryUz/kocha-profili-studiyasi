import { describe, it, expect } from 'vitest';
// @ts-expect-error — turlarsiz CommonJS (maplibre bogʻliqligi)
import vtpbf from 'vt-pbf';
import geojsonvt from 'geojson-vt';
import { gpInfo, gpLabel, isStreetFn, parseGenplanTile, mergeGenplan, fetchGenplan, gpAt, genplanUrl, genplanLayer, gpCat, isGenplanLayer, gpCovers, GENPLAN_Z, GENPLAN_SITE, GP_STREET_LABEL, GP_NONE_LABEL } from '../../src/context/genplan';
import { frame, area } from '../../src/core/geo';
import type { LngLat } from '../../src/core/doc';
import type { BBox } from '../../src/context/osm';

/** Bosh reja zonalari va qizil chiziqlar (ShaffofQurilish geoportali), 02.12.2026 */
const Z = GENPLAN_Z, n = 2 ** Z;
const tileOf = (lng: number, lat: number) => { const r = lat * Math.PI / 180; return { x: Math.floor((lng + 180) / 360 * n), y: Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n) }; };
const tileLng = (x: number) => x / n * 360 - 180;
const C: LngLat = [69.2797, 41.3111], T = tileOf(C[0], C[1]);
const feat = (id: string, color: string, props: Record<string, unknown>, ring: LngLat[]): GeoJSON.Feature => ({ type: 'Feature', properties: { id, color, props_json: JSON.stringify(props) }, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } });
/** GeoJSON → MVT plitkalari (qatlam `genplan`); `fail` — shu x li plitka 500 qaytaradi */
function fakeTiles(fc: GeoJSON.FeatureCollection, fail?: (x: number) => boolean) {
  const idx = geojsonvt(fc, { maxZoom: Z, indexMaxZoom: Z, buffer: 64, tolerance: 0 }), urls: string[] = [];
  const f = (async (u: string) => {
    urls.push(u); const q = new URL(u).searchParams, x = +q.get('x')!, y = +q.get('y')!;
    if (fail?.(x)) return new Response('', { status: 500 });
    const t = idx.getTile(+q.get('z')!, x, y);
    return new Response(vtpbf.fromGeojsonVt({ genplan: t ?? { features: [] } }, { version: 2 }));
  }) as unknown as typeof fetch;
  return { f, urls };
}
const m2 = (polys: LngLat[][][]) => { const fr = frame(C); return polys.reduce((t, p) => t + area(p[0].map(fr.toLocal)) - p.slice(1).reduce((u, h) => u + area(h.map(fr.toLocal)), 0), 0); };

describe('zona pasporti (gpInfo)', () => {
  it('Toshkent: funksiya, strategiya, qavat, zichlik, FAR, mahalla, sana', () => {
    const z = gpInfo({ funksiya: 'Aralash_foydalanish', strategiya: 'Rekonstruksiya', hudud: 'Shahar_markazi', qavatlilik: 8, qurilish_maydonining_yer_maydon: 30, umumiy_maydonning_yer_maydoniga: 2.5, maydoni: 2.48,
      strategiya_ishlari_turi: 'H2_Takomillashtirish_hududlari', seysmologik_zonasi: 9, mahalla_nomi: 'Shaxrisabz MFY', district: 'Yashnobod tumani', region_name: 'Toshkent shahar', last_edited_date: 1749619344, Ilova: null, uzgarish_turi: null });
    expect(z).toEqual({ fn: 'Aralash_foydalanish', street: false, strategy: 'Rekonstruksiya', work: 'H2_Takomillashtirish_hududlari', core: 'Shahar_markazi', floors: 8, cover: 30, far: 2.5, ha: 2.48,
      mahalla: 'Shaxrisabz MFY', district: 'Yashnobod tumani', region: 'Toshkent shahar', seismic: 9, edited: '2025-06-11' });
  });
  it('qizil chiziq koridori: Toshkent va Qamashi yozuvi; 0 qavat — «koʻrsatilmagan»', () => {
    const a = gpInfo({ funksiya: 'Qizil_chiziqlar', strategiya: 'Konservatsiya', qavatlilik: 0, qurilish_maydonining_yer_maydon: 0 });
    expect(a.street).toBe(true); expect(a.floors).toBeUndefined(); expect(a.cover).toBeUndefined();
    const b = gpInfo({ Holati: 'Amalda', muddati: '2040', funksiya: "Ko'cha va yo'llar", tuman_nomi: 'Qamashi tumani', qavatlilik: '', Index_code: 12 });
    expect(b).toEqual({ fn: "Ko'cha va yo'llar", street: true, district: 'Qamashi tumani', status: 'Amalda', term: '2040' });
    expect(isStreetFn('Aholi_yashash_joyi')).toBe(false); expect(isStreetFn('qizil chiziqlar')).toBe(true);
    expect(isStreetFn('Qizil_chiziq')).toBe(true); expect(isStreetFn('Yol_qizil_chiziq')).toBe(true); expect(isStreetFn('Yashil_hudud')).toBe(false);
  });
  it('Samarqand: «funksiya» ustunidagi strategiya strategiyaga oʻtadi; boʻsh manba — boʻsh pasport', () => {
    expect(gpInfo({ FID: 3, funksiya: 'konservatsiya', viloyat_no: 'Samarqand' })).toEqual({ fn: '', street: false, strategy: 'Konservatsiya' });
    expect(gpInfo({})).toEqual({ fn: '', street: false });
    expect(gpLabel('Universitet_institut_va_LITI_hududlari')).toBe('Universitet institut va LITI hududlari');
  });
});

describe('plitkalar', () => {
  const b = tileLng(T.x + 1);   // ikki plitka orasidagi chegara
  const A: LngLat[] = [[b - 0.0012, 41.3104], [b + 0.0012, 41.3104], [b + 0.0012, 41.3116], [b - 0.0012, 41.3116]];   // chegarani kesib oʻtadi
  const S: LngLat[] = [[b - 0.0030, 41.3098], [b - 0.0016, 41.3098], [b - 0.0016, 41.3102], [b - 0.0030, 41.3102]];   // bitta plitkada
  const fc: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [
    feat('{A}', '#FD8A04', { funksiya: 'Aralash_foydalanish', qavatlilik: 9, strategiya: 'Renovatsiya' }, A),
    feat('{S}', '#e60000', { funksiya: 'Qizil_chiziqlar' }, S)] };
  const bb: BBox = [41.3096, b - 0.0032, 41.3118, b + 0.0014];

  it('manzil: z, x, y, country_id = 0', () => { expect(genplanUrl(16, 45380, 24497)).toBe('https://api-dshk.shaffofqurilish.uz/api/genplan?z=16&x=45380&y=24497&country_id=0'); });
  it('plitka chegarasidagi zona boʻlaklari bitta koʻpburchakka birlashadi; maydon saqlanadi', async () => {
    const { f, urls } = fakeTiles(fc), g = await fetchGenplan(bb, f);
    expect(g.z).toBe(16); expect(g.failed).toBe(0); expect(g.tiles).toBe(urls.length); expect(urls.length).toBeGreaterThanOrEqual(2);
    expect(g.at).toMatch(/^20\d\d-\d\d-\d\d$/);
    expect(g.zones.map(z => z.id).sort()).toEqual(['{A}', '{S}']);
    const a = g.zones.find(z => z.id === '{A}')!, s = g.zones.find(z => z.id === '{S}')!;
    expect(a.polys).toHaveLength(1); expect(a.polys[0][0][0]).not.toEqual(a.polys[0][0][a.polys[0][0].length - 1]);   // bitta koʻpburchak, halqa ochiq
    expect(m2(a.polys)).toBeCloseTo(m2([[A]]), -1);
    expect(a).toMatchObject({ color: '#FD8A04', fn: 'Aralash_foydalanish', floors: 9, strategy: 'Renovatsiya', street: false });
    expect(s).toMatchObject({ color: '#E60000', street: true });
  });
  it('nuqta boʻyicha zona; koʻcha koridori ustun', async () => {
    const g = await fetchGenplan(bb, fakeTiles(fc).f);
    expect(gpAt(g.zones, [b, 41.311])!.id).toBe('{A}'); expect(gpAt(g.zones, [b - 0.002, 41.31])!.street).toBe(true); expect(gpAt(g.zones, [b + 0.01, 41.32])).toBeNull();
    const over = [...g.zones, { ...g.zones.find(z => z.id === '{A}')!, id: 'q', street: true }];
    expect(gpAt(over, [b, 41.311])!.id).toBe('q');
  });
  it('bir plitka kelmasa — qolgani ishlaydi va sanaladi; hech biri kelmasa — xato', async () => {
    const g = await fetchGenplan(bb, fakeTiles(fc, x => x === T.x + 1).f);
    expect(g.failed).toBeGreaterThan(0); expect(g.zones.length).toBeGreaterThan(0);
    await expect(fetchGenplan(bb, fakeTiles(fc, () => true).f)).rejects.toThrow('yuklanmadi');
  });
  it('katta hudud: plitkalar soni chegarada qoladi (z kamayadi)', async () => {
    const { f, urls } = fakeTiles(fc), g = await fetchGenplan([41.27, 69.22, 41.35, 69.34], f);
    expect(g.z).toBeLessThan(16); expect(urls.length).toBeLessThanOrEqual(64);
  });
  it('buzuq props_json va rang — zona saqlanadi, pasport boʻsh', () => {
    const idx = geojsonvt({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { id: 7, color: 'red', props_json: '{oops' }, geometry: { type: 'Polygon', coordinates: [[...S, S[0]]] } }] }, { maxZoom: Z, indexMaxZoom: Z, buffer: 64, tolerance: 0 });
    const t = tileOf(S[0][0], S[0][1]), parts = parseGenplanTile(new Uint8Array(vtpbf.fromGeojsonVt({ genplan: idx.getTile(Z, t.x, t.y) }, { version: 2 })), Z, t.x, t.y);
    expect(parts).toHaveLength(1); expect(parts[0].color).toBe('#9A9A9A'); expect(parts[0].raw).toEqual({});
    expect(mergeGenplan(parts)[0]).toMatchObject({ id: '7', fn: '', street: false });
    expect(parseGenplanTile(new Uint8Array(vtpbf.fromGeojsonVt({ boshqa: idx.getTile(Z, t.x, t.y) }, { version: 2 })), Z, t.x, t.y)).toEqual([]);
  });
  it('qatlam sifatida: toifa — zona, rang manbadan, koʻcha koridori roʻyxat boshida; atributlar — faqat borlari', async () => {
    const g = await fetchGenplan(bb, fakeTiles(fc).f), L = genplanLayer(g, 'Shahar bosh rejasi')!;
    expect(L.meta).toMatchObject({ name: 'Shahar bosh rejasi', kind: 'yer', file: GENPLAN_SITE, count: 2, catField: 'zona', colorBy: 'toifa', opacity: 0.6, visible: true });
    expect(L.meta.cats.map(c => [c.v, c.color, c.n, c.on])).toEqual([[GP_STREET_LABEL, 0xE60000, 1, true], ['Aralash foydalanish', 0xFD8A04, 1, true]]);
    expect(L.features.find(f => f.p.zona === 'Aralash foydalanish')!.p).toEqual({ zona: 'Aralash foydalanish', strategiya: 'Renovatsiya', qavat: 9 });
    const [w, s, e, n] = L.meta.bbox; expect(w).toBeCloseTo(b - 0.0030, 4); expect(e).toBeCloseTo(b + 0.0012, 4); expect(s).toBeCloseTo(41.3098, 4); expect(n).toBeCloseTo(41.3116, 4);
    expect(isGenplanLayer(L.meta)).toBe(true); expect(isGenplanLayer({ file: 'mahallalar.geojson' })).toBe(false);
    expect(genplanLayer({ ...g, zones: [] }, 'x')).toBeNull();
  });
  it('toifa nomi: koʻcha → funksiya → strategiya → «koʻrsatilmagan»', () => {
    expect(gpCat({ fn: 'Qizil_chiziqlar', street: true })).toBe(GP_STREET_LABEL); expect(gpCat({ fn: 'Yashil_hudud', street: false })).toBe('Yashil hudud');
    expect(gpCat({ fn: '', street: false, strategy: 'Konservatsiya' })).toBe('Konservatsiya'); expect(gpCat({ fn: '', street: false })).toBe(GP_NONE_LABEL);
  });
});

describe('gpCovers — qatlam loyiha joyini qoplaydimi', () => {
  const m = { bbox: [69.27, 41.30, 69.29, 41.32] as [number, number, number, number] };
  it('markazi qatlam ichida — ha (hudud qatlamdan katta boʻlsa ham); markazi tashqarida — yoʻq', () => {
    expect(gpCovers(m, [41.305, 69.275, 41.315, 69.285])).toBe(true);
    expect(gpCovers(m, [41.25, 69.22, 41.37, 69.34])).toBe(true);
    expect(gpCovers(m, [41.305, 69.287, 41.315, 69.297])).toBe(false);
    expect(gpCovers(m, [41.35, 69.33, 41.36, 69.34])).toBe(false);
  });
});
