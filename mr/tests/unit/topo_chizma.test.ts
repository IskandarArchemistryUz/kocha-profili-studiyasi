// 11.12: toposyomka DXF dagi chizma chiziqlari (bloklar ichi, masshtabli qoʻyilish) — «Joyiga qoʻyish» oynasida koʻrish uchun
import { describe, it, expect } from 'vitest';
import { parseTopo, planTopo } from '../../src/core/topo';

const g = (pairs: [number, string | number][]) => pairs.map(([c, v]) => `${c}\n${v}`).join('\n');
/** s'yomka nuqtalari (model fazosida, metr) + loyiha bloki ichida bino konturi (bloki ×1000 masshtab bilan boshqa joyga qoʻyilgan, Andijon chizmasidagidek) */
function dxf(opts: { blockScale: number; ox: number; oy: number }): string {
  const E0 = 7_813_900, N0 = -5_533_000, out: string[] = [];
  out.push(g([[0, 'SECTION'], [2, 'BLOCKS'], [0, 'BLOCK'], [2, 'Topo'], [10, 0], [20, 0],
    // bino: 20×10 m toʻrtburchak (yopiq LWPOLYLINE)
    [0, 'LWPOLYLINE'], [8, '(007) Здания'], [90, 4], [70, 1], [10, E0], [20, N0], [10, E0 + 20], [20, N0], [10, E0 + 20], [20, N0 + 10], [10, E0], [20, N0 + 10],
    // yoʻl: yarim aylana (bulge 1) — 2 nuqta, oraliq 10 m
    [0, 'LWPOLYLINE'], [8, '(025) Дорога'], [90, 2], [70, 0], [10, E0 + 40], [20, N0], [42, 1], [10, E0 + 50], [20, N0],
    [0, 'CIRCLE'], [8, '(011) Колодцы'], [10, E0 + 30], [20, N0 + 30], [40, 1],
    [0, 'ENDBLK'], [0, 'ENDSEC']]));
  const ents: [number, string | number][] = [[0, 'SECTION'], [2, 'ENTITIES']];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) ents.push([0, 'POINT'], [8, '0'], [10, E0 - 20 + i * 15], [20, N0 - 20 + j * 15], [30, 500 + i * .5 + j * .2]);
  ents.push([0, 'INSERT'], [8, 'Yashil'], [2, 'Topo'], [10, opts.ox], [20, opts.oy], [41, opts.blockScale], [42, opts.blockScale]);
  // model fazosidagi uzoq ramka (varaq) — s'yomkadan juda uzoq, tashlanishi kerak
  ents.push([0, 'LINE'], [8, 'ramka'], [10, 0], [20, 0], [11, 1000], [21, 0]);
  ents.push([0, 'ENDSEC'], [0, 'EOF']);
  out.push(g(ents));
  return out.join('\n');
}

describe('toposyomka: chizma chiziqlari', () => {
  it('blok ×1000 bilan boshqa joyga qoʻyilgan boʻlsa ham — s\'yomka nuqtalari tizimiga qaytariladi', () => {
    const raw = parseTopo('a.dxf', dxf({ blockScale: 1000, ox: -7_807_802_646, oy: 5_527_813_381 }));
    expect(raw.pts.length / 3).toBe(36);
    const pl = raw.plan!;
    expect(pl.map(p => p.l).sort()).toEqual(['Topo / (007) Здания', 'Topo / (011) Колодцы', 'Topo / (025) Дорога']);
    const b = pl.find(p => p.l.endsWith('Здания'))!.v;
    expect(b.length).toBe(10);   // 4 burchak + yopilish
    expect(b[0]).toBeCloseTo(7_813_900, 3); expect(b[1]).toBeCloseTo(-5_533_000, 3);
    expect(b[4]).toBeCloseTo(7_813_920, 3); expect(b[5]).toBeCloseTo(-5_532_990, 3);
    // yarim aylana: oʻrtasi 5 m pastda yoki tepada, uchlari joyida
    const r = pl.find(p => p.l.endsWith('Дорога'))!.v, ys = r.filter((_, k) => k % 2 === 1);
    expect(r[0]).toBeCloseTo(7_813_940, 3); expect(r[r.length - 2]).toBeCloseTo(7_813_950, 3);
    expect(Math.max(...ys.map(y => Math.abs(y + 5_533_000)))).toBeGreaterThan(4.9);
  });
  it('blok model fazosida oʻz joyida boʻlsa — oʻzgarishsiz; uzoq ramka tashlanadi', () => {
    const raw = parseTopo('a.dxf', dxf({ blockScale: 1, ox: 0, oy: 0 }));
    expect(raw.plan!.some(p => p.l === 'ramka')).toBe(false);
    expect(raw.plan!.find(p => p.l.endsWith('Здания'))!.v[0]).toBeCloseTo(7_813_900, 3);
  });
  it('planTopo chiziqlarni nuqtalar bilan bir xil WGS84 ga oʻtkazadi', () => {
    const p = planTopo(parseTopo('a.dxf', dxf({ blockScale: 1000, ox: -7_807_802_646, oy: 5_527_813_381 })), [72.369572, 40.765057]);
    expect(p.crs).toBe('mahalliy');
    const b = p.plan!.find(x => x.l.endsWith('Здания'))!.v;
    // bino 20 m sharqqa choʻzilgan: lng farqi ≈ 20 / (111 320·cos φ)
    const dLng = b[2] - b[0], kx = 111_320 * Math.cos(40.765057 * Math.PI / 180);
    expect(dLng * kx).toBeCloseTo(20, 1);
    expect(Math.abs(b[1] - b[3])).toBeLessThan(1e-7);
  });
  it('CSV — chizma yoʻq', () => {
    const raw = parseTopo('a.csv', '1;100;200;500\n2;110;200;501\n3;100;210;502\n4;110;210;503');
    expect(raw.plan).toBeUndefined();
  });
});
