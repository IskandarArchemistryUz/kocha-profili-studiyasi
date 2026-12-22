import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { kernsiz, pdfFonts, pdfHalo } from '../../src/ui/pdf';
import { inRing, withProject, projBuildings } from '../../src/joyshunos/project';

describe('PDF shriftlari (20.11)', () => {
  it('atribut, style va ildiz — hammasi DejaVuSans, 600+ — bold', () => {
    const s = pdfFonts('<svg xmlns="http://www.w3.org/2000/svg"><g font-family="Archivo, Arial"><text font-weight="600">eʼtibor</text><text style="font-family: Georgia; font-weight: 500">x</text></g></svg>');
    expect(s).toContain('<svg xmlns="http://www.w3.org/2000/svg" font-family="DejaVuSans">');
    expect(s).not.toMatch(/Archivo|Georgia/);
    expect(s).toContain('font-weight="bold"');
    expect(s).toContain('font-weight:normal');
    expect(pdfFonts('<svg><text font-family="Archivo">a</text></svg>', 'DejaVuSansTor')).toBe('<svg font-family="DejaVuSansTor"><text font-family="DejaVuSansTor">a</text></svg>');
  });
});

describe('PDF: matn eni chizilgani kabi oʻlchanadi (22.12)', () => {
  // jsPDF harflarni juftlab siqmaydi (kerning) va ligatura qoʻymaydi, brauzer esa siqilgan enini oʻlchardi: «Yashil Yoʻl» 4 %, «Toshkent xalqaro
  // aeroporti» 2 % tor chiqib, undan keyingi izoh raqami oxirgi harf ustiga, oʻngga tekislangan yozuv esa chetdan tashqariga tushardi
  const tables = (b: ArrayBuffer) => { const v = new DataView(b), n = v.getUint16(4); return Array.from({ length: n }, (_, i) => { const o = 12 + 16 * i; return { tag: String.fromCharCode(...new Uint8Array(b, o, 4)), at: v.getUint32(o + 8), len: v.getUint32(o + 12) }; }); };
  for (const f of ['DejaVuSans', 'DejaVuSans-Bold', 'DejaVuSansCondensed', 'DejaVuSansCondensed-Bold']) it(`${f}: oʻlchov nusxasida kerning va ligatura jadvallari yoʻq, qolgani oʻzgarmagan`, () => {
    const u = fs.readFileSync(new URL(`../../node_modules/dejavu-fonts-ttf/ttf/${f}.ttf`, import.meta.url)), src = new Uint8Array(u).buffer, A = tables(src), k = kernsiz(src), B = tables(k), v = new DataView(k);
    expect(A.map(t => t.tag)).toEqual(expect.arrayContaining(['GPOS', 'GSUB', 'kern']));
    expect(B).toEqual(A.filter(t => !['GPOS', 'GSUB', 'kern'].includes(t.tag)));
    expect([...B].sort((a, b) => (a.tag < b.tag ? -1 : 1))).toEqual(B);
    const e = Math.floor(Math.log2(B.length)); expect([v.getUint16(6), v.getUint16(8), v.getUint16(10)]).toEqual([16 << e, e, 16 * B.length - (16 << e)]);
    expect(tables(src)).toEqual(A);   // PDF ga joylanadigan asl shrift oʻzgarmaydi
  });
});

describe('PDF: hoshiyali yozuvlar oʻqiladi (22.12)', () => {
  const T = '<text x="1" y="2" fill="#1d1d1b" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" paint-order="stroke">Uchastka</text>';
  it('matn ikki qavat: ostida hoshiya, ustida hoshiyasiz harf', () => {
    expect(pdfHalo(`<svg>${T}</svg>`)).toBe('<svg><text x="1" y="2" fill="#1d1d1b" stroke="#ffffff" stroke-width="3" stroke-linejoin="round">Uchastka</text><text x="1" y="2" fill="#1d1d1b" stroke="none">Uchastka</text></svg>');
  });
  it('guruhdagi hoshiya (parsel yozuvi) va atributlar tartibi boshqa boʻlganda ham', () => {
    const s = pdfHalo('<g id="a"><g transform="translate(1 2)" paint-order="stroke" stroke="#fff" stroke-width="0.6"><text y="1">A1</text><text y="4">9 qavat</text></g><path d="M0 0h1" stroke="#000"/></g>');
    expect(s).toBe('<g id="a"><g transform="translate(1 2)" stroke="#fff" stroke-width="0.6"><text y="1">A1</text><text y="4">9 qavat</text></g><g transform="translate(1 2)" stroke="none"><text y="1">A1</text><text y="4">9 qavat</text></g><path d="M0 0h1" stroke="#000"/></g>');
  });
  it('hoshiyasiz yozuv va chiziqlar oʻzgarmaydi; id takrorlanmaydi', () => {
    const s = '<text x="1" stroke="#fff">a</text><path d="M0 0h1" stroke="#000"/>'; expect(pdfHalo(s)).toBe(s);
    expect((pdfHalo('<text id="q" stroke="#fff" paint-order="stroke fill">b</text>').match(/id="q"/g) ?? []).length).toBe(1);
  });
});

describe('Joyshunos: loyiha binolari tahlilda (20.11)', () => {
  const site: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  it('uchastka ichidagi OSM binosi olib tashlanadi, loyiha binolari qoʻshiladi', () => {
    expect(inRing([0.5, 0.5], site)).toBe(true);
    const P = projBuildings({ id: 'p', name: 'p', site: { rings: [site] }, settings: { floorHeight: 3, groundH: 0 } as never, buildings: [{ footprint: [[0.1, 0.1], [0.2, 0.1], [0.2, 0.2]], floors: 5, nonRes: 0, use: 'turar' }] });
    const b = { osm: { buildings: [{ id: 1, rings: [[[0.4, 0.4], [0.6, 0.4], [0.6, 0.6]]], h: 6, hSrc: 'taxmin', kind: 'yes' }, { id: 2, rings: [[[2, 2], [2.1, 2], [2.1, 2.1]]], h: 6, hSrc: 'taxmin', kind: 'yes' }] } } as never;
    const r = withProject(b, P) as unknown as { osm: { buildings: { id: number; h: number }[] } };
    expect(r.osm.buildings.map(x => x.id)).toEqual([2, -1]);
    expect(r.osm.buildings[1].h).toBeGreaterThanOrEqual(15);
  });
});
