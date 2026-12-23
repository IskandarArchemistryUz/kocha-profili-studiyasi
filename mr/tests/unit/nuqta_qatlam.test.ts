/**
 * Nuqtali qatlam (egasi, 22.12.2026, DBN 2-toʻplam): pana, bekat, maktab roʻyxatlari odatda nuqta (Point) koʻrinishida keladi.
 * Avval bunday faylda «geometriya yoʻq» deb hamma obyekt tashlanardi. Endi ular nuqta boʻlib ochiladi, atrofida 500 yoki 300 m
 * radius chiziladi (КМУ № 138, п. 5: panagacha 500 m, koʻp qavatli uylarga 300 m).
 */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { bboxOf, parseGeoJSON, planImport, toWGS84, UL_NEAR, UL_RADII, zoneStats, type UserLayerMeta } from '../../src/core/userlayers';
import { blankProject, migrate } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { coverage, type Coverage } from '../../src/core/doiralar';
import { applyVisibility, buildUserLayer, geomKey, paintUserLayer } from '../../src/scene/userlayers3d';

const IRPIN: [number, number] = [30.25, 50.52];
const fc = (features: unknown[], more = {}) => JSON.stringify({ type: 'FeatureCollection', ...more, features });
const pt = (coordinates: number[], properties: Record<string, unknown> = {}) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates } });
/** Kiyev shahri va viloyatidagi panalar soni va hududi (data.gov.ua, 12.2026); joylari — sunʼiy toʻr */
const N = 4808, KV = [29.5, 49.37, 32.07, 50.71];
const kiyev = () => fc(Array.from({ length: N }, (_, i) => pt([KV[0] + (KV[2] - KV[0]) * (i % 64) / 63, KV[1] + (KV[3] - KV[1]) * Math.floor(i / 64) / 75], { nomi: i % 5 ? 'Oddiy pana' : 'Metro bekati', manzil: `${i}` })));
const layer = (m: ReturnType<typeof planImport>['meta'], patch: Partial<UserLayerMeta> = {}): UserLayerMeta => ({ ...m, id: 'ul_t', added: '2026-12-22', ...patch });
const label = () => new THREE.Sprite();
const at = { origin: IRPIN, empty: false };
const areaOf = (c: Coverage) => { let s = 0; for (let i = 0; i < c.tri.length; i += 3) { const [a, b, d] = [0, 1, 2].map(k => c.pts[c.tri[i + k]]); s += ((b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1])) / 2; } return s; };

describe('nuqtali qatlam', () => {
  it('4 808 ta nuqta ochiladi: turi «Nuqtalar», hech biri tashlanmaydi, ogohlantirish yoʻq', () => {
    const p = parseGeoJSON(kiyev()), pl = planImport('panalar.geojson', p, 'wgs84', undefined, true, at);
    expect([p.features.length, p.skipped]).toEqual([N, 0]);
    expect(pl.meta).toMatchObject({ kind: 'nuqta', count: N, radius: 500, visible: true });
    expect(pl.meta.bbox).toEqual([29.5, 49.37, 32.07, 50.71]);
    expect(pl.warn).toEqual([]);
  });
  const sq = (x: number) => [[x, 50.5], [x + .001, 50.5], [x + .001, 50.501], [x, 50.501], [x, 50.5]];
  const tash = (n: number) => `${n} ta obyektda geometriya yoʻq yoki yaroqsiz — tashlab ketildi`;
  it('MultiPoint — bitta obyektda bir nechta nuqta; buzuq nuqta tashlanadi', () => {
    const mp = parseGeoJSON(fc([{ type: 'Feature', properties: {}, geometry: { type: 'MultiPoint', coordinates: [[30.1, 50.5], [30.2, 50.6]] } }, pt([30.3, 50.4]), pt([30.3]), pt(['a' as never, 1])]));
    expect(mp.features.map(f => f.pts?.length)).toEqual([2, 1]); expect(mp.skipped).toBe(2);
    expect(bboxOf(mp.features)).toEqual([30.1, 50.4, 30.3, 50.6]);
  });
  it('aralash fayl avvalgidek ochiladi: nuqtasi koʻp boʻlsa ham turi koʻpburchak yoki chiziqdan (Render landshaft fayli: 3 sinf va daraxtlar)', () => {
    const f = (type: string, coordinates: unknown, properties: Record<string, unknown>) => ({ type: 'Feature', properties, geometry: { type, coordinates } });
    const daraxt = Array.from({ length: 40 }, (_, i) => pt([30.1 + i / 1e4, 50.5], { toifa: 'Daraxt' }));
    const ls = parseGeoJSON(fc([...['Maysa', 'Yoʻlka', 'Suv'].map((toifa, i) => f('MultiPolygon', [[sq(30.1 + i / 100)], [sq(30.103 + i / 100)]], { toifa })), ...daraxt])), pl = planImport('landshaft.geojson', ls, 'wgs84');
    expect(pl.meta).toMatchObject({ kind: 'yer', count: 3 }); expect(pl.meta.cats.map(c => c.v).sort()).toEqual(['Maysa', 'Suv', 'Yoʻlka']); expect(pl.warn).toEqual([tash(40)]);
    const n = planImport('landshaft.geojson', ls, 'wgs84', 'nuqta'); expect(n.meta).toMatchObject({ kind: 'nuqta', count: 40 }); expect(n.warn).toEqual([tash(3)]);
    const kind = (...x: unknown[]) => planImport('a.geojson', parseGeoJSON(fc([...x, ...daraxt])), 'wgs84').meta.kind;
    expect([kind(f('LineString', [[30.1, 50.5], [30.2, 50.5]], {})), kind(f('Polygon', [sq(30.1)], { floors: 2 })), kind()]).toEqual(['chiziq', 'bino', 'nuqta']);
    const birga = parseGeoJSON(fc([{ type: 'Feature', properties: {}, geometry: { type: 'GeometryCollection', geometries: [{ type: 'Polygon', coordinates: [sq(30.1)] }, { type: 'Point', coordinates: [30.1, 50.5] }] } }, pt([30.2, 50.5])]));
    expect(['yer', 'nuqta'].map(k => planImport('b.geojson', birga, 'wgs84', k as never).meta.count)).toEqual([1, 2]);
  });
  it('metrdagi nuqtalar ham oʻz joyiga tushadi (МСК-32, kod yozilmagan fayl ham)', () => {
    const src = fc([pt([282387, 5598831]), pt([282447, 5598871])], { crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:EPSG::9821' } } });
    const p = parseGeoJSON(src), f = toWGS84(p.features, p.crs as never);
    expect(p.crs).toBe('epsg9821');
    [30.25000502, 50.51999776].forEach((v, i) => expect(Math.abs(f[0].pts![0][i] - v)).toBeLessThan(1e-5));
  });
  it('aralash fayl: har tur faqat oʻz obyektlarini oladi, qolgani soni bilan aytiladi (avvalgidek), mahalla jadvali ishlaydi', () => {
    const kv = (x: number) => ({ type: 'Feature', properties: { nomi: `M${x}` }, geometry: { type: 'Polygon', coordinates: [[[x, 50], [x + 0.01, 50], [x + 0.01, 50.01], [x, 50.01], [x, 50]]] } });
    const p = parseGeoJSON(fc([pt([30.2, 50], { nomi: 'a' }), kv(30), kv(30.1), pt([30.3, 50], { nomi: 'b' }), kv(30.2)]));
    const a = planImport('aralash.geojson', p, 'wgs84'); expect(a.meta.kind).not.toBe('nuqta');
    for (const pl of [a, planImport('aralash.geojson', p, 'wgs84', 'chegara')]) {
      expect(pl.meta.count).toBe(3); expect(pl.features.every(f => f.polys?.length)).toBe(true); expect(pl.warn).toEqual([tash(2)]);
      expect(zoneStats(pl.features, 'nomi', []).map(z => z.name)).toEqual(['M30', 'M30.1', 'M30.2']);
    }
    const n = planImport('aralash.geojson', p, 'wgs84', 'nuqta'); expect(n.features.map(f => f.p.nomi)).toEqual(['a', 'b']); expect(n.warn).toEqual([tash(3)]);
  });
  it('qamrov: yakka nuqta — toʻliq doira, yaqin nuqtalar — birlashgan maydon (ustma-ust ikki marta emas)', () => {
    for (const R of [500, 300]) {
      const one = coverage([[10, -20]], R), S = Math.PI * R * R;
      expect(Math.abs(areaOf(one) / S - 1)).toBeLessThan(0.004);
      expect(areaOf(coverage([[10, -20], [10, -20], [11, -20]], R)) / S).toBeLessThan(1.01);
      // ikki doira: maydoni formula boʻyicha
      const d = R * 1.2, two = coverage([[0, 0], [d, 0]], R), lens = 2 * R * R * Math.acos(d / 2 / R) - d / 2 * Math.sqrt(4 * R * R - d * d);
      expect(Math.abs(areaOf(two) / (2 * S - lens) - 1)).toBeLessThan(0.005);
      // konturning har uchi eng yaqin nuqtadan aynan R: yakka doira, kesishgan burchaklar, bir-biriga deyarli tegib turgan doiralar, zich joy
      const zich = Array.from({ length: 60 }, (_, i): XY => [(i * 7919) % 3000, (i * 104729) % 2600]);
      for (const P of [[[10, -20]], [[0, 0], [d, 0]], [[0, 0], [2 * R - 6, 3]], [[0, 0], [2 * R + 6, 3]], [[0, 0], [R, 9], [R / 2, R]], zich] as XY[][]) {
        const e = coverage(P, R).edge; expect(e.length).toBeGreaterThan(50);
        for (const [x, y] of e) expect(Math.abs(Math.min(...P.map(q => Math.hypot(x - q[0], y - q[1]))) - R)).toBeLessThan(0.01);
      }
    }
    expect(coverage([], 500).tri).toHaveLength(0); expect(coverage([[0, 0]], 0).tri).toHaveLength(0);
  });
  it('sahnada: nuqtalar hammasi, qamrov faqat loyihadan 5 km gacha boʻlganlari va yoqilgan toifalar boʻyicha', () => {
    const fr = frame(IRPIN), ll = (x: number, y: number) => fr.toGeo([x, y]) as number[];
    const p = parseGeoJSON(fc([pt(ll(0, 0), { type: 'a' }), pt(ll(3000, 0), { type: 'b' }), pt(ll(UL_NEAR + 200, 0), { type: 'a' })])), m = planImport('p.geojson', p, 'wgs84').meta;
    expect(UL_RADII).toEqual([0, 300, 500]);
    const quri = (patch: Partial<UserLayerMeta>) => { const u = buildUserLayer(layer(m, patch), p.features, fr, () => 7, 3, label), c = u.group.children;
      const pos = (o: THREE.Object3D) => (o as THREE.Mesh).geometry.getAttribute('position'), ln = c.find(o => o instanceof THREE.LineSegments), at: XY[] = ln ? Array.from({ length: pos(ln).count }, (_, i) => [pos(ln).getX(i), -pos(ln).getZ(i)] as XY) : [];
      return { nuqta: c.filter(o => o instanceof THREE.Points).reduce((n, o) => n + pos(o).count, 0), at, y: ln ? pos(ln).getY(0) : NaN }; };
    for (const R of [500, 300]) {
      const q = quri({ radius: R }); expect(q.nuqta).toBe(3); expect(q.y).toBeCloseTo(7.3, 5);
      const near = q.at.map(([x, y]) => [Math.hypot(x, y), Math.hypot(x - 3000, y)]);
      expect(near.every(([a, b]) => Math.abs(Math.min(a, b) - R) < 0.7)).toBe(true);   // uchinchisi (5,2 km) atrofida kontur yoʻq
      expect(near.some(([a]) => a < R + 1) && near.some(([, b]) => b < R + 1)).toBe(true);
    }
    expect(quri({ radius: 0 }).at).toEqual([]);
    const off = quri({ radius: 500, cats: m.cats.map(c => ({ ...c, on: c.v === 'a' })) });
    expect(off.at.every(([x, y]) => Math.hypot(x, y) < 501)).toBe(true);
  });
  it('toʻldirish shaffofligi qamrovga tegishli: 0 da maydon koʻrinmaydi, konturi va nuqtalar qoladi', () => {
    const p = parseGeoJSON(fc([pt([30.25, 50.52], { type: 'a' })])), m = layer(planImport('p.geojson', p, 'wgs84').meta), u = buildUserLayer(m, p.features, frame(IRPIN), () => 0, 3, label);
    const maydon = u.group.children.find(o => o instanceof THREE.Mesh) as THREE.Mesh, op = () => (maydon.material as THREE.MeshBasicMaterial).opacity;
    applyVisibility(u, m); expect(op()).toBe(m.opacity); expect(m.opacity).toBeGreaterThan(0.05);
    applyVisibility(u, { ...m, opacity: 0 }); expect(op()).toBe(0);
    expect(u.group.children.filter(o => o !== maydon).map(o => [o.type, o.visible])).toEqual([['Points', true], ['LineSegments', true]]);
  });
  it('radius yoki yoqilgan toifalar oʻzgarsa qatlam qayta quriladi, rang oʻzgarsa faqat qayta boʻyaladi', () => {
    const p = parseGeoJSON(fc([pt([30.25, 50.52], { type: 'a' }), pt([30.251, 50.52], { type: 'b' })])), m = layer(planImport('p.geojson', p, 'wgs84').meta);
    expect(geomKey({ ...m, radius: 300 })).not.toBe(geomKey({ ...m, radius: 500 }));
    expect(geomKey({ ...m, cats: m.cats.map((c, i) => ({ ...c, on: !!i })) })).not.toBe(geomKey(m));
    const red = { ...m, cats: m.cats.map(c => ({ ...c, color: c.v === 'a' ? 0xff0000 : 0x0000ff })) };
    expect(geomKey(red)).toBe(geomKey(m));
    const u = buildUserLayer(m, p.features, frame(IRPIN), () => 0, 3, label); paintUserLayer(u, red, p.features, null);
    for (const o of u.group.children.filter(o => o instanceof THREE.Points) as THREE.Points[]) { const c = o.geometry.getAttribute('color'), id = o.geometry.getAttribute('fid'); for (let i = 0; i < c.count; i++) expect([c.getX(i), c.getZ(i)]).toEqual(id.getX(i) ? [0, 1] : [1, 0]); }
  });
  it('tanlangan radius loyiha faylida saqlanadi, notoʻgʻrisi tashlanadi; boshqa qatlamlarda maydon paydo boʻlmaydi', () => {
    const m = layer(planImport('p.geojson', parseGeoJSON(kiyev()), 'wgs84').meta), back = (x: unknown) => migrate({ ...blankProject('t'), userLayers: [x] }).userLayers![0];
    expect(back({ ...m, radius: 300 }).radius).toBe(300); expect(back({ ...m, radius: 0 }).radius).toBe(0);
    expect(back({ ...m, radius: 'x' }).radius).toBeUndefined(); expect(back({ ...m, radius: 9e9 }).radius).toBeUndefined();
    expect('radius' in back({ ...m, kind: 'chiziq', radius: undefined })).toBe(false);
  });
});
