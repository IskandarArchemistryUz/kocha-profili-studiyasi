// Landshaft: rasmdan CAD ga (11.12.2026 prototip) — sintetik tepadan rasmda qatlamlar, daraxtlar, DXF va GeoJSON
import { describe, it, expect } from 'vitest';
import { analyze, llToUtm, lsXf, lsDxf, lsGeoJson, geoMpp, traceRings, ringArea, palShare, LS_DEF, LS_COLOR } from '../../src/render/landshaft';
import { utmToLngLat } from '../../src/core/userlayers';
import { parseTreesDxf, parseTreesGeoJSON } from '../../src/core/trees';
import { parseGeoJSON, guessKind } from '../../src/core/userlayers';

const W = 240, H = 140;
const TREES: [number, number][] = [[100, 20], [130, 22], [160, 18], [100, 110], [130, 115], [200, 30]];
function img(): Uint8ClampedArray {
  const d = new Uint8ClampedArray(W * H * 4);
  const put = (x: number, y: number, c: number[]) => { const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = [150, 185, 120];                                                  // maysa
    if (y >= 60 && y < 67) c = [236, 228, 206];                                // yoʻlka (7 px ≈ 3,5 m)
    if (x >= 160 && x < 210 && y >= 80 && y < 120) c = [230, 210, 172];        // maydoncha
    if (x >= 15 && x < 70 && y >= 10 && y < 50) c = [205, 125, 112];           // bino
    for (const [tx, ty] of TREES) if ((x - tx) ** 2 + (y - ty) ** 2 <= 25) c = [88, 112, 58];   // daraxt toji, r = 5 px
    put(x, y, c);
  }
  return d;
}
const GEO = { bbox: [69.4380, 41.2890, 69.4410, 41.2905] as [number, number, number, number] };
const ROI: [number, number, number, number] = [0, 0, 1, 1];
const SHOW = { maysa: true, yolka: true, maydon: true, suv: true, bino: true, daraxt: true };

describe('landshaft', () => {
  const mpp = 0.5, R = analyze(img(), W, H, { ...LS_DEF, mpp, pal: false });   // sintetik rasm juda tekis — rang qoidalari yoʻli majburan

  it('qatlamlar: maysa, yoʻlka, maydoncha, bino; suv yoʻq', () => {
    const cls = new Set(R.polys.map(p => p.cls));
    expect([...cls].sort()).toEqual(['bino', 'maydon', 'maysa', 'yolka']);
    expect(R.areas.bino).toBeCloseTo(55 * 40 * mpp * mpp, -1);
    expect(R.areas.maydon).toBeGreaterThan(50 * 40 * mpp * mpp * 0.85);
    expect(R.areas.yolka).toBeGreaterThan(W * 7 * mpp * mpp * 0.8);
    expect(R.areas.suv).toBe(0);
  });

  it('daraxtlar: har biri bitta, markazi ≤ 1,5 px, toj radiusi ≈ 2,5 m', () => {
    expect(R.trees.length).toBe(TREES.length);
    for (const [tx, ty] of TREES) {
      const t = R.trees.find(q => Math.hypot(q.x - tx - 0.5, q.y - ty - 0.5) <= 1.5);
      expect(t, `${tx},${ty}`).toBeTruthy();
      expect(t!.r * mpp).toBeGreaterThan(1.5); expect(t!.r * mpp).toBeLessThan(3.6);
    }
  });

  it('chegara: tashqi halqa musbat, teshik manfiy', () => {
    const m = new Uint8Array(9 * 9); for (let y = 1; y < 8; y++) for (let x = 1; x < 8; x++) m[y * 9 + x] = x === 4 && y === 4 ? 0 : 1;
    const rs = traceRings(m, 9, 9).map(ringArea).sort((a, b) => a - b);
    expect(rs).toEqual([-1, 49]);
  });

  it('UTM 42N: llToUtm ↔ utmToLngLat < 1 sm', () => {
    const [E, N] = llToUtm(69.4411, 41.291, 42), [lo, la] = utmToLngLat(E, N, 42);
    expect(Math.abs(lo - 69.4411) * 84000).toBeLessThan(0.01);
    expect(Math.abs(la - 41.291) * 111000).toBeLessThan(0.01);
  });

  it('DXF: Master rejaning daraxt importi barcha daraxtni oʻqiydi (UTM 42N)', async () => {
    const m2 = geoMpp(GEO, ROI, W), G = analyze(img(), W, H, { ...LS_DEF, mpp: m2, pal: false });
    const dxf = await lsDxf(G, lsXf(W, H, m2, ROI, GEO), SHOW, "AI taklifi - tasdiqlang");
    for (const L of ['L-MAYSA', 'L-YOLKA', 'L-MAYDONCHA', 'L-DARAXT', 'L-BINO-TEKSHIRUV', 'L-HUDUD']) expect(dxf).toContain(L);
    const r = parseTreesDxf(dxf);
    expect(r.trees.length).toBe(TREES.length);
    for (const t of r.trees) { expect(t.at[0]).toBeGreaterThan(69.438); expect(t.at[0]).toBeLessThan(69.441); expect(t.at[1]).toBeGreaterThan(41.289); expect(t.at[1]).toBeLessThan(41.2905); }
  });

  it('GeoJSON: sinf — bitta MultiPolygon («yer» qatlami), daraxt — nuqta; bino chiqmaydi', () => {
    const m2 = geoMpp(GEO, ROI, W), G = analyze(img(), W, H, { ...LS_DEF, mpp: m2, pal: false });
    const txt = JSON.stringify(lsGeoJson(G, lsXf(W, H, m2, ROI, GEO), SHOW, 'AI taklifi'));
    const p = parseGeoJSON(txt);
    expect(p.features.length).toBe(3);
    expect(p.crs).toBe('wgs84');
    expect(guessKind(p.features, p.fields)).toBe('yer');
    expect(parseTreesGeoJSON(txt).trees.length).toBe(TREES.length);
  });

  it('joylashuvsiz — mahalliy metr, chap-pastki burchak 0, 0', () => {
    const xf = lsXf(W, H, mpp, ROI, null);
    expect(xf.crs).toBe('mahalliy');
    expect(xf.toM([0, H])).toEqual([0, 0]);
    expect(xf.toM([W, 0])).toEqual([W * mpp, H * mpp]);
  });

  it('12.12 tekis chizma (palitra): oʻzi aniqlanadi, yoʻlka va maydoncha rangdan, daraxt — doiralar', () => {
    const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
    const d = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c = LS_COLOR.maysa;
      if (y >= 60 && y < 67) c = LS_COLOR.yolka;
      if (x >= 160 && x < 210 && y >= 80 && y < 120) c = LS_COLOR.maydon;
      if (x >= 15 && x < 70 && y >= 10 && y < 50) c = LS_COLOR.bino;
      if (x >= 90 && x < 150 && y >= 80 && y < 86) c = LS_COLOR.maydon;     // ingichka maydoncha: qoidada yoʻlka boʻlardi, palitrada — maydoncha
      for (const [tx, ty] of TREES) if ((x - tx) ** 2 + (y - ty) ** 2 <= 25) c = LS_COLOR.daraxt;
      const [r, g, b] = rgb(c), i = (y * W + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
    }
    expect(palShare(d, W, H)).toBeGreaterThan(0.9);
    const P = analyze(d, W, H, { ...LS_DEF, mpp });
    expect(P.mode).toBe('palitra');
    expect(P.trees.length).toBe(TREES.length);
    expect(P.areas.maydon).toBeCloseTo((50 * 40 + 60 * 6) * mpp * mpp, -1);
    expect(P.areas.bino).toBeCloseTo(55 * 40 * mpp * mpp, -1);
  });
});
