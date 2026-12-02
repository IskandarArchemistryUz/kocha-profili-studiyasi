import { describe, it, expect } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { gradeProject, type Terrain } from '../../src/core/gradeplan';
import { sheetGrade, designStep, levelsOf, isIndex, gridContours, zeroLine, workRuns, hatchRuns, streetSlopes, cartoMode, cartoSide, cartoCells, vedomost, mark, workMark } from '../../src/core/gradesheet';
import { sheetSvg, SHEET_DEFAULT, SHEET_KINDS, type SheetCtx } from '../../src/core/sheet';

/** Vertikal rejalashtirish varaqlari (01.12.2026): geometriya, jadvallar va varaq SVG si */
const plane = (sx: number, sy: number, n = 81, step = 10): Terrain => { const r = (n - 1) / 2 * step, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = 400 + sx * (-r + i * step) + sy * (-r + j * step); return { n, step, radius: r, c0: [0, 0], h }; };
const proj = () => { let doc = blankProject('t'); const o = doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (x: number, y: number): [number, number] => [o[0] + x / mx, o[1] + y / 111132];
  doc = apply(doc, { type: 'setSite', rings: [[g(-100, -80), g(100, -80), g(100, 80), g(-100, 80)]] });
  doc = apply(doc, { type: 'addStreet', axis: [g(-100, 0), g(100, 0)], profile: 'mahalla-15' });
  doc = apply(doc, { type: 'addBuilding', footprint: [g(20, 20), g(60, 20), g(60, 40), g(20, 40)], floors: 5 });
  return doc; };
const res = () => { const doc = proj(), r = gradeProject(doc, plane(0.03, 0.01))!; return { doc, r, s: sheetGrade(r) }; };
const base: SheetCtx = { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [] };

describe('gradesheet · geometriya', () => {
  it('gorizontal kesimi: 0,1 → 0,2 → 0,5 … (≈ 40 chiziqdan oshmaydi); darajalar va qalin chiziqlar', () => {
    expect(designStep(1.5)).toBe(0.1); expect(designStep(6)).toBe(0.2); expect(designStep(15)).toBe(0.5); expect(designStep(60)).toBe(2);
    expect(levelsOf(400.05, 400.45, 0.1)).toEqual([400.1, 400.2, 400.3, 400.4]);
    expect(isIndex(400.5, 0.1)).toBe(true); expect(isIndex(400.3, 0.1)).toBe(false);
  });
  it('izochiziq: qiya tekislikda toʻgʻri chiziq, aniq joyida', () => {
    const g = { x0: 0, y0: 0, step: 10, nx: 5, ny: 4 }, H = (k: number) => (k % 5) * 1;   // z = x / 10
    const [c] = gridContours(g, H, [2.5]);
    expect(c.segs).toHaveLength(3); for (const [a, b] of c.segs) { expect(a[0]).toBeCloseTo(25); expect(b[0]).toBeCloseTo(25); }
    const mask = new Uint8Array(20).fill(1); mask[2] = 0;   // pastki qatorda bitta tugun tashqarida — ikki katak chiqib ketadi
    expect(gridContours(g, H, [2.5], mask)[0].segs).toHaveLength(2);
  });
  it('nol chizigʻi qazish va toʻkishni ajratadi; kataklar qatorlari uchastka ichida', () => {
    const { s } = res(), zl = zeroLine(s), runs = workRuns(s);
    expect(zl.length).toBeGreaterThan(5);
    expect(runs.some(r => r.sign < 0)).toBe(true); expect(runs.some(r => r.sign > 0)).toBe(true);
    for (const r of runs) { expect(r.x0).toBeGreaterThanOrEqual(-103); expect(r.x1).toBeLessThanOrEqual(103); expect(r.y1 - r.y0).toBeCloseTo(s.grid.step); }
  });
  it('45° shtrix: kesmalar toʻrtburchak ichida, qoʻshni qatorda davom etadi', () => {
    const h = hatchRuns([{ x0: 0, x1: 10, y0: 0, y1: 5 }, { x0: 0, x1: 10, y0: 5, y1: 10 }], 2);
    expect(h.length).toBeGreaterThan(8);
    for (const [a, b] of h) { expect(b[0] - a[0]).toBeCloseTo(b[1] - a[1]); for (const p of [a, b]) { expect(p[0]).toBeGreaterThanOrEqual(-1e-9); expect(p[0]).toBeLessThanOrEqual(10 + 1e-9); expect(p[1]).toBeGreaterThanOrEqual(-1e-9); expect(p[1]).toBeLessThanOrEqual(10 + 1e-9); } }
  });
  it('koʻcha nishabi: sinish nuqtasida boʻlinadi, strelka pastga, ‰ va uzunlik', () => {
    const pr: [number, number, number, number][] = [[0, 0, 10, 10], [50, 0, 9.5, 10], [100, 0, 9, 10], [150, 0, 9.8, 10], [200, 0, 10.6, 10]];
    const s = streetSlopes(pr);
    expect(s).toHaveLength(2);
    expect(s[0]).toMatchObject({ a: [0, 0], b: [100, 0], len: 100 }); expect(s[0].s).toBeCloseTo(10);
    expect(s[1]).toMatchObject({ a: [200, 0], b: [100, 0], len: 100 }); expect(s[1].s).toBeCloseTo(16);
    expect(streetSlopes([[0, 0, 1, 1]])).toEqual([]);
  });
  it('kartogramma zichligi va kvadrat tomoni masshtabga mos', () => {
    expect([cartoMode(20), cartoMode(12), cartoMode(8), cartoMode(5)]).toEqual(['full', 'work', 'vol', 'none']);
    expect(cartoSide(20, 1)).toBe(20); expect(cartoSide(20, 0.5)).toBe(40); expect(cartoSide(20, 0.2)).toBe(100); expect(cartoSide(40, 1)).toBe(40);
  });
  it('kartogramma kvadratlari va tugunlari; yigʻindi = umumiy hajm', () => {
    const { r, s } = res(), { cells, nodes } = cartoCells(s.carto);
    expect(cells.length).toBe(10 * 8); expect(nodes.length).toBe(11 * 9);
    expect(cells.reduce((a, c) => a + c.fill, 0)).toBeCloseTo(r.out.fill, 0); expect(cells.reduce((a, c) => a + c.cut, 0)).toBeCloseTo(r.out.cut, 0);
    for (const n of nodes) expect(n.w).toBeCloseTo(n.d - n.e, 4);
  });
  it('bino maydonchasi: burchaklarda loyiha bir xil, mavjud har xil', () => {
    const { s } = res(), pd = s.pads[0];
    expect(pd.corners).toHaveLength(4);
    for (const c of pd.corners) expect(c.d).toBeCloseTo(pd.z, 1);
    expect(Math.max(...pd.corners.map(c => c.e)) - Math.min(...pd.corners.map(c => c.e))).toBeGreaterThan(0.5);
  });
  it('vedomost: zichlanish, jami va ortiqcha / yetishmovchilik', () => {
    const v = vedomost({ fill: 1000, cut: 1200, compact: 1.1 });
    expect(v.rows.map(r => r[0][0])).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(v.rows[0].slice(1)).toEqual(['1 000', '1 200']); expect(v.rows[2][1]).toBe('100'); expect(v.rows[3].slice(1)).toEqual(['1 100', '1 200']);
    expect(v.rows[4]).toEqual(['5. Yaroqli grunt ortiqchasi', '100', '']);
    const d = vedomost({ fill: 1000, cut: 700, compact: 1 });
    expect(d.rows[2][1]).toBe('—'); expect(d.rows[4]).toEqual(['5. Yaroqli grunt yetishmovchiligi', '', '300']);
  });
  it('otmetka yozuvi', () => { expect(mark(420.346)).toBe('420,35'); expect(workMark(0.5)).toBe('+0,50'); expect(workMark(-1.234)).toBe('−1,23'); expect(workMark(0.001)).toBe('0,00'); });
});

describe('gradesheet · varaqlar', () => {
  it('ikki tur namunalar roʻyxatida', () => { for (const k of ['vertikal', 'kartogramma']) expect(SHEET_KINDS.some(s => s.id === k)).toBe(true); });
  it('relyefni tashkil etish rejasi: loyiha va mavjud gorizontallar, otmetkalar, nishab, nol chizigʻi', () => {
    const { doc, s } = res(), r = sheetSvg(doc, { ...base, grade: s }, { ...SHEET_DEFAULT, kind: 'vertikal', paper: 'A3', landscape: true, scale: 1000 });
    for (const id of ['Tokish_maydoni', 'Qazish_maydoni', 'Loyiha_gorizontallari', 'Mavjud_gorizontallar', 'Vertikal_reja_yozuvlari', 'Nol_chizigi']) expect(r.svg).toContain(`id="${id}"`);
    expect(r.svg).toMatch(/\d+ ‰<\/text>/); expect(r.svg).toMatch(/>4\d\d,\d\d<\/text>/);
    expect(r.legend.some(l => /Loyiha gorizontallari: har 0,\d m/.test(l.label))).toBe(true);
    expect(r.legend.some(l => l.label.includes('55-jadval'))).toBe(true); expect(r.legend.some(l => l.label.includes('taxminiy'))).toBe(true);
    expect(r.minText).toBeGreaterThanOrEqual(2.5); expect(r.fits).toBe(true);
  });
  it('kartogramma: toʻr, burchak otmetkalari, hajmlar, shtrix, ustun yigʻindilari va vedomost', () => {
    const { doc, r: gr, s } = res(), r = sheetSvg(doc, { ...base, grade: s }, { ...SHEET_DEFAULT, kind: 'kartogramma', paper: 'A2', landscape: true, scale: 1000 });
    for (const id of ['Qazish_shtrixi', 'Kartogramma', 'Kartogramma_jadvali', 'Hajmlar_vedomosti']) expect(r.svg).toContain(`id="${id}"`);
    const vol = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    expect(r.svg).toContain(`>+${vol(s.carto.totFill)}</text>`); expect(r.svg).toContain(`>−${vol(s.carto.totCut)}</text>`);
    expect(Math.round(s.carto.totFill)).toBe(Math.round(gr.out.fill));
    expect((r.svg.match(/font-weight="700" fill="#(a8521c|1f5c99)">[+−]?\d+,\d\d<\/text>/g) ?? []).length).toBe(11 * 9);   // har tugunda ishchi otmetka
    expect(r.legend.some(l => l.label.includes('Kvadrat tomoni 20 m'))).toBe(true);
    expect(r.minText).toBeGreaterThanOrEqual(2.5); expect(r.fits).toBe(true);
  });
  it('mayda masshtabda kvadrat yiriklashadi (1:2000 → 40 m), yigʻindi oʻzgarmaydi', () => {
    const { doc, s } = res(), r = sheetSvg(doc, { ...base, grade: s }, { ...SHEET_DEFAULT, kind: 'kartogramma', paper: 'A3', landscape: true, scale: 2000 });
    expect(r.legend.some(l => l.label.includes('Kvadrat tomoni 40 m'))).toBe(true);
    const tot = [...r.svg.matchAll(/font-weight="700" fill="#1f5c99">\+([\d ]+)<\/text>/g)].map(m => +m[1].replace(/ /g, ''));
    expect(Math.abs(tot[tot.length - 1] - s.carto.totFill)).toBeLessThan(2);
  });
  it('hisob yoʻq — varaqda sabab yoziladi; eskirgan natija belgilanadi', () => {
    const { doc, r: gr } = res();
    const a = sheetSvg(doc, base, { ...SHEET_DEFAULT, kind: 'vertikal' });
    expect(a.legend.some(l => l.label.includes('10-qadam'))).toBe(true); expect(a.svg).not.toContain('Loyiha_gorizontallari');
    const b = sheetSvg(doc, { ...base, grade: { err: 'Relyef yuklanmagan — 1-qadamda atrofni yuklang (relyef qatlami bilan)' } }, { ...SHEET_DEFAULT, kind: 'kartogramma' });
    expect(b.legend.some(l => l.label.startsWith('Relyef yuklanmagan'))).toBe(true);
    const c = sheetSvg(doc, { ...base, grade: sheetGrade(gr, true) }, { ...SHEET_DEFAULT, kind: 'vertikal' });
    expect(c.legend.some(l => l.label.includes('qayta hisoblang'))).toBe(true);
  });
});
