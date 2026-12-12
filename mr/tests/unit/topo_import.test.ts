import { describe, it, expect } from 'vitest';
import { parseTopo, parseTopoCsv, parseTopoDxf, planTopo, mergeTopo, cleanTopo, topoStep } from '../../src/core/topo';
import { utmToLngLat } from '../../src/core/userlayers';
import { terrainSampler, type TerrainGrid } from '../../src/context/tiles';
import type { LngLat } from '../../src/core/doc';

/** Toshkent atrofi, UTM 42N: s'yomka nuqtalari shu atrofda */
const E0 = 520_000, N0 = 4_573_000;
const origin = utmToLngLat(E0, N0, 42) as LngLat;
/** Sinov relyefi: qiya tekislik 2 % sharqqa, 1 % shimolga, + kichik tepalik */
const Zf = (e: number, n: number) => 450 + 0.02 * (e - E0) + 0.01 * (n - N0) + 3 * Math.exp(-((e - E0 - 40) ** 2 + (n - N0 - 20) ** 2) / 900);

/** Plitka relyefi: tekis 440 m (s'yomkadan 10 m past — balandlik tizimi farqi), 10 m qadam, radius 500 */
const flatBase = (h = 440): TerrainGrid => {
  const radius = 500, step = 10, n = Math.round(2 * radius / step) + 1;
  return { n, step, radius, h: new Float32Array(n * n).fill(h), center: origin, min: h, max: h };
};
/** 5 m to'rli s'yomka (200 × 200 m) — CSV matni */
function gridCsv(head: string, row: (i: number, e: number, n: number, z: number) => string): string {
  const L = [head]; let i = 0;
  for (let n = N0 - 100; n <= N0 + 100; n += 5) for (let e = E0 - 100; e <= E0 + 100; e += 5) L.push(row(++i, e, n, Zf(e, n)));
  return L.join('\n');
}
const at = (g: TerrainGrid, e: number, n: number) => { const s = terrainSampler(g), c = g.h[((g.n - 1) >> 1) * g.n + ((g.n - 1) >> 1)]; const p = utmToLngLat(e, n, 42); return s((p[0] - origin[0]) * 111_320 * Math.cos(origin[1] * Math.PI / 180), (p[1] - origin[1]) * 111_132) + c; };

describe('toposyomka: CSV', () => {
  it('PNEZ (nuqta raqami, shimol, sharq, Z) — UTM 42N avtomatik, ustunlar almashtirildi', () => {
    const raw = parseTopoCsv(gridCsv('Point,Northing,Easting,Elevation,Code', (i, e, n, z) => `${i},${n.toFixed(3)},${e.toFixed(3)},${z.toFixed(3)},GR`));
    expect(raw.order).toBe('ne');
    expect(raw.pts.length / 3).toBe(41 * 41);
    const p = planTopo(raw, origin);
    expect(p.crs).toBe('utm42');
    expect(p.swapped).toBe(true);
    expect(p.zmin).toBeGreaterThan(440); expect(p.zmax).toBeLessThan(460);
  });
  it('sarlavhasiz «X Y Z» boʻsh joy bilan, kasr vergul — tartib oʻzi aniqlanadi', () => {
    const raw = parseTopo('s.txt', gridCsv('', (_i, e, n, z) => `${e.toFixed(2).replace('.', ',')} ${n.toFixed(2).replace('.', ',')} ${z.toFixed(2).replace('.', ',')}`));
    const p = planTopo(raw, origin);
    expect(p.crs).toBe('utm42'); expect(p.swapped).toBe(false); expect(p.nPts).toBe(41 * 41);
  });
  it('mahalliy tizim (kichik sonlar) — uchastka markaziga, ogohlantirish bilan', () => {
    const raw = parseTopoCsv(gridCsv('', (i, e, n, z) => `${i};${(n - N0 + 5000).toFixed(2)};${(e - E0 + 3000).toFixed(2)};${z.toFixed(2)}`));
    const p = planTopo(raw, origin);
    expect(p.crs).toBe('mahalliy');
    expect(p.swapped).toBe(true);   // sarlavhasiz CSV — geodezik tartib (X shimol)
    expect(p.warn.join(' ')).toMatch(/mahalliy/);
    const cx = (p.bbox[0] + p.bbox[2]) / 2, cy = (p.bbox[1] + p.bbox[3]) / 2;
    expect(Math.abs(cx - origin[0]) * 84_000).toBeLessThan(1); expect(Math.abs(cy - origin[1]) * 111_000).toBeLessThan(1);
  });
  it('«N;X;Y;H» sarlavhasi, mahalliy — geodezik tartib (X shimol)', () => {
    const raw = parseTopoCsv(gridCsv('N;X;Y;H;Kod', (i, e, n, z) => `${i};${(n - N0 + 9000).toFixed(2)};${(e - E0 + 4000).toFixed(2)};${z.toFixed(2)};GR`));
    expect(raw.order).toBeNull();
    expect(planTopo(raw, origin).swapped).toBe(true);
  });
  it('keskin xato balandliklar (0, 9999) tashlanadi', () => {
    const txt = gridCsv('', (i, e, n, z) => `${i} ${n} ${e} ${i === 5 ? 0 : i === 9 ? 9999 : z}`);
    const p = planTopo(parseTopoCsv(txt), origin);
    expect(p.nPts).toBe(41 * 41 - 2); expect(p.warn.join(' ')).toMatch(/tashlandi/);
  });
  it('nuqta yoʻq — tushunarli xato', () => {
    expect(() => planTopo(parseTopoCsv('salom\ndunyo'), origin)).toThrow(/topilmadi/);
  });
});

/** DXF: R12 sarlavhasiz, faqat ENTITIES */
const dxf = (ents: string[]) => ['0', 'SECTION', '2', 'ENTITIES', ...ents, '0', 'ENDSEC', '0', 'EOF'].join('\n');
const lw = (z: number, pts: [number, number][], closed = true) => ['0', 'LWPOLYLINE', '8', 'GORIZONTAL', '90', String(pts.length), '70', closed ? '1' : '0', '38', String(z), ...pts.flatMap(p => ['10', String(p[0]), '20', String(p[1])])];

describe('toposyomka: DXF', () => {
  // konus: markaz 460, har 1 m pastga radius 10 m kattalashadi; gorizontallar 451..459
  const cone = () => {
    const ents: string[] = [];
    for (let z = 451; z <= 459; z++) {
      const r = (460 - z) * 10, pts: [number, number][] = [];
      for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI; pts.push([E0 + r * Math.cos(a), N0 + r * Math.sin(a)]); }
      ents.push(...lw(z, pts));
    }
    ents.push('0', 'POINT', '8', 'OTM', '10', String(E0), '20', String(N0), '30', '460');
    // bino konturi Z = 0 — relyef emas
    ents.push(...lw(0, [[E0 + 5, N0 + 5], [E0 + 15, N0 + 5], [E0 + 15, N0 + 15]]));
    return dxf(ents);
  };
  it('3D gorizontallar (LWPOLYLINE 38) + POINT; Z = 0 obyektlar tashlanadi', () => {
    const raw = parseTopoDxf(cone());
    expect(raw.zFrom).toBe('geom');
    expect(raw.lines.length).toBe(9);
    expect(raw.pts.length / 3).toBe(1);
    const p = planTopo(raw, origin);
    expect(p.crs).toBe('utm42'); expect(p.nLines).toBe(9);
    expect(p.xyz.length / 3).toBeGreaterThan(9 * 48);   // zichlashtirilgan
  });
  it('TIN toʻri: konus qiyaligi 10 % (har 10 m da 1 m), tepasi 460', () => {
    const p = planTopo(parseTopoDxf(cone()), origin), g = mergeTopo(flatBase(), p.xyz, 'topo_t');
    expect(at(g, E0, N0)).toBeCloseTo(460, 0);
    expect(Math.abs(at(g, E0 + 45, N0) - 455.5)).toBeLessThan(0.35);
    expect(Math.abs(at(g, E0, N0 - 25) - 457.5)).toBeLessThan(0.35);
  });
  it('POLYLINE / VERTEX (3D) va otmetka yozuvlari (TEXT)', () => {
    const pl = ['0', 'POLYLINE', '8', 'G', '66', '1', '70', '8', ...[[0, 0, 451], [20, 0, 452], [40, 0, 453]].flatMap(v => ['0', 'VERTEX', '8', 'G', '10', String(E0 + v[0]), '20', String(N0 + v[1]), '30', String(v[2])]), '0', 'SEQEND'];
    const pts = Array.from({ length: 12 }, (_, i) => ['0', 'POINT', '8', 'P', '10', String(E0 + i * 7), '20', String(N0 + 30), '30', String(450 + i * 0.1)]).flat();
    const r = parseTopoDxf(dxf([...pl, ...pts]));
    expect(r.lines.length).toBe(1); expect(r.lines[0].length).toBe(9);
    // geometriyada Z yoʻq — yozuvlar
    const tx = Array.from({ length: 5 }, (_, i) => ['0', 'TEXT', '8', 'OTM', '10', String(E0 + i * 10), '20', String(N0 + i * 3), '40', '1.5', '1', `${452 + i}.${i}5`]).flat();
    const r2 = parseTopoDxf(dxf([...tx, '0', 'TEXT', '8', 'X', '10', '0', '20', '0', '1', 'Uy 12', '0', 'POINT', '8', 'P', '10', '1', '20', '1', '30', '0']));
    expect(r2.zFrom).toBe('text'); expect(r2.pts.length / 3).toBe(5); expect(r2.pts[2]).toBeCloseTo(452.05, 5);
  });
});

describe('toposyomka: plitka relyefi bilan birlashtirish', () => {
  const plan = () => planTopo(parseTopoCsv(gridCsv('E N Z', (_i, e, n, z) => `${e} ${n} ${z}`)), origin);
  it('ichida — s\'yomka (sm aniqlik), uzoqda — plitka, chetda — silliq oʻtish', () => {
    const g = mergeTopo(flatBase(), plan().xyz, 'topo_a');
    expect(g.step).toBe(2);   // radius 500 → 2 m qadam
    expect(g.topo.ha).toBeCloseTo(4, 1);   // 200 × 200 m
    expect(g.topo.dz).toBeCloseTo(10, 0);   // s'yomka plitkadan ~10 m baland
    for (const [e, n] of [[E0, N0], [E0 + 40, N0 + 20], [E0 - 73, N0 + 61], [E0 + 97, N0 - 88]]) expect(Math.abs(at(g, e, n) - Zf(e, n))).toBeLessThan(0.05);
    expect(at(g, E0 + 400, N0)).toBeCloseTo(440, 3);   // chetdan 300 m — plitka
    // oʻtish monoton: chetdan 10 / 30 / 60 m
    const z1 = at(g, E0 + 110, N0), z2 = at(g, E0 + 130, N0), z3 = at(g, E0 + 160, N0);
    expect(z1).toBeGreaterThan(z2); expect(z2).toBeGreaterThan(z3); expect(z3).toBeCloseTo(440, 3);
  });
  it('botiq (L shakl) s\'yomka: boʻsh burchak koʻprik bilan toʻldirilmaydi', () => {
    const txt = gridCsv('E N Z', (_i, e, n, z) => (e > E0 + 20 && n > N0 + 20 ? '' : `${e} ${n} ${z}`));
    const g = mergeTopo(flatBase(), planTopo(parseTopoCsv(txt), origin).xyz, 'topo_l');
    // boʻsh chorak markazi (E0+60, N0+60) — kesilgan qism; chetdan 40 m ichkarida, oʻtish zonasida, lekin TIN qiymati emas
    expect(Math.abs(at(g, E0 + 70, N0 + 70) - Zf(E0 + 70, N0 + 70))).toBeGreaterThan(1);
    expect(g.topo.ha).toBeLessThan(3.6);   // toʻliq kvadrat 4 ga, L — 3 ga; burchakda qisman qoladi
  });
  it('qadam: katta hududda plitka qadami saqlanadi', () => {
    expect(topoStep(500, 10)).toBe(2); expect(topoStep(1000, 10)).toBe(4); expect(topoStep(1500, 10)).toBe(5); expect(topoStep(3000, 15)).toBe(15);
  });
  it('tavsif tozalanadi (hujjat)', () => {
    expect(cleanTopo({ id: 'yomon' })).toBeNull();
    const m = cleanTopo({ id: 'topo_x1', name: 'a.dxf', crs: 'utm42', nPts: 5, bbox: [1, 2, 3, 4], swapped: true, zmin: 1, zmax: 2, nLines: 0, added: '2026-12-08' });
    expect(m).toMatchObject({ id: 'topo_x1', crs: 'utm42', swapped: true, bbox: [1, 2, 3, 4] });
    expect(cleanTopo({ id: 'topo_x', crs: 'boshqa' })!.crs).toBe('mahalliy');
  });
});
