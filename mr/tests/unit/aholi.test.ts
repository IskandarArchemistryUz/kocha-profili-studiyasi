import { describe, it, expect } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { derive } from '../../src/core/derive';
import { DEMO, demoRow, perThousand, mtmNeedPerThousand } from '../../src/core/demography';
import { AGE_GROUPS, ageSplit, ageKind, needs, needTable, ageChartSvg } from '../../src/core/aholi';
import { sheetSvg, SHEET_DEFAULT } from '../../src/core/sheet';

/** Aholi yosh tarkibi va ijtimoiy ehtiyoj (02.12.2026) */
const R = DEMO.rows.find(r => r.code.length > 4)!;

describe('aholi', () => {
  it('14 yosh guruhi; ulushlar tuman maʼlumotidan, yigʻindi = aholi', () => {
    expect(AGE_GROUPS).toHaveLength(14);
    for (const pop of [1, 997, 12_345]) { const s = ageSplit(pop, R); expect(s.reduce((t, g) => t + g.n, 0)).toBe(pop); expect(s.reduce((t, g) => t + g.share, 0)).toBeCloseTo(1, 6); }
    const s = ageSplit(10_000, R), tot = AGE_GROUPS.reduce((t, g) => t + (R[g.k] as number), 0);
    expect(s[0].n).toBeCloseTo(10_000 * R.a0_2 / tot, -1);
  });
  it('rang guruhlari: 0–5 maktabgacha, 6–17 maktab, 65+', () => {
    expect(AGE_GROUPS.map(g => ageKind(g.a, g.b))).toEqual(['mtm', 'mtm', 'maktab', 'maktab', 'maktab', '', '', '', '', '', '', '', '', 'keksa']);
  });
  it('ehtiyoj: maktab 548-band, MTM 542-band, poliklinika 26 / 1000; sigʻim derive dan', () => {
    const d = { population: 10_000, schoolCap: 1200, mtmCap: 500, gfaByUse: { poliklinika: 3000 } }, n = needs(d, R);
    expect(n.map(r => r.use)).toEqual(['maktab', 'mtm', 'poliklinika']);
    expect(n[1].need).toBe(Math.ceil(10_000 * mtmNeedPerThousand(R) / 1000));
    expect(n[0].need).toBeLessThan(Math.ceil(10_000 * perThousand(R).school / 1000) + 1);   // 10–11 sinf 75 %
    expect(n[2]).toMatchObject({ need: 260, cap: 200 });
    expect(n[0]).toMatchObject({ cap: 1200, lo: 1650, hi: 2800 });   // 11-qadam «Maktab oʻrinlari» bilan bir xil (suzuvchi nuqta qoldigʻisiz)
    const t = needTable(n);
    expect(t[0]).toEqual(['Obyekt', 'Meʼyor', 'Talab', 'Loyihada', 'Farq']);
    expect(t[3]).toEqual(['Poliklinika, qatnov/smena', 'ShNQ 2.07.01-23, 560-band, 45-jadval', '260', '200', '−60']);
    expect(needs(d, null)[1].need).toBe(700);   // tuman yoʻq — 70 / 1000
  });
  it('diagramma: 14 ustun, rang toifalari, manba va izoh', () => {
    const c = ageChartSvg(5000, R, 'Yunusobod tumani', DEMO.year);
    expect((c.svg.match(/<rect x="16" /g) ?? []).length).toBe(15);   // 14 ustun + legendaning birinchi belgisi
    expect(c.svg).toContain('#2a6fb0'); expect(c.svg).toContain('#d08a12'); expect(c.svg).toContain('stat.uz');
    expect(c.svg).toContain('5 000');
  });
  it('derive: poliklinika maydoni gfaByUse da', () => {
    let doc = blankProject('t'); const o = doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (x: number, y: number): [number, number] => [o[0] + x / mx, o[1] + y / 111132];
    doc = apply(doc, { type: 'addBuilding', footprint: [g(0, 0), g(30, 0), g(30, 20), g(0, 20)], floors: 4 });
    doc = apply(doc, { type: 'updateBuilding', id: doc.buildings[0].id, patch: { use: 'poliklinika' } });
    expect(derive(doc).gfaByUse.poliklinika).toBeGreaterThan(2000);
  });
  it('ijtimoiy infratuzilma varagʻida ehtiyoj jadvali', () => {
    let doc = blankProject('t'); const o = doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (x: number, y: number): [number, number] => [o[0] + x / mx, o[1] + y / 111132];
    doc = apply(doc, { type: 'setSite', rings: [[g(-100, -80), g(100, -80), g(100, 80), g(-100, 80)]] });
    doc = apply(doc, { type: 'addBuilding', footprint: [g(0, 0), g(60, 0), g(60, 16), g(0, 16)], floors: 9 });
    expect(derive(doc).population).toBeGreaterThan(0);
    const r = sheetSvg(doc, { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [] }, { ...SHEET_DEFAULT, kind: 'ijtimoiy' });
    expect(r.svg).toContain('id="Ijtimoiy_ehtiyoj"'); expect(r.svg).toContain('Poliklinika, qatnov/smena');
  });
  it('demoRow mavjud tuman uchun', () => { expect(demoRow(R.code)).toBe(R); });
});
