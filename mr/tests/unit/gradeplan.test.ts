import { describe, it, expect } from 'vitest';
import { blankProject, migrate } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { STEPS } from '../../src/ui/steps';
import { TABLE55, SOILS, STREET_SMAX, GRADE_DEFAULT, gradeSet, surfLimits, gradeInput, gradeProject, gradeColor, gradeCells, GRADE_BINS, type Terrain } from '../../src/core/gradeplan';

/** Vertikal rejalashtirish — loyiha hujjatidan hisobgacha (01.12.2026). Yadro sinovlari — grading.test.ts */
const plane = (sx: number, sy: number, n = 81, step = 10): Terrain => {
  const r = (n - 1) / 2 * step, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = 400 + sx * (-r + i * step) + sy * (-r + j * step);
  return { n, step, radius: r, c0: [0, 0], h };
};
const proj = () => {
  let doc = blankProject('t'); const o = doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (x: number, y: number): [number, number] => [o[0] + x / mx, o[1] + y / 111132];
  doc = apply(doc, { type: 'setSite', rings: [[g(-100, -80), g(100, -80), g(100, 80), g(-100, 80)]] });
  return { doc, g };
};

describe('gradeplan · meʼyor qiymatlari', () => {
  it('55-jadval: 4 tuproq × 4 yogʻin ustuni, eng kam ≤ eng koʻp', () => {
    for (const s of SOILS) { expect(TABLE55[s]).toHaveLength(4); for (const [a, b] of TABLE55[s]) expect(a).toBeLessThanOrEqual(b); }
    expect(TABLE55.lyoss[2]).toEqual([5, 10]); expect(TABLE55.loy[0]).toEqual([2, 50]); expect(TABLE55.qum[3]).toEqual([30, 30]);
  });
  it('koʻcha eng katta boʻylama qiyaligi, ‰ (20 va 24-jadval)', () => {
    expect(STREET_SMAX).toEqual({ 'shahar-magistral-3': 65, 'tuman-magistral': 65, mahalliy: 80, otish: 70, piyoda: 50 });
  });
  it('sukut: lyoss, 301–450 mm, ‰, balans yoqilgan, kartogramma 20 m', () => {
    const { doc } = proj(), s = gradeSet(doc);
    expect(s).toEqual(GRADE_DEFAULT);
    expect(surfLimits(s)).toMatchObject({ min: 0.005, max: 0.01 });
    expect(surfLimits({ ...s, unit: 'foiz' })).toMatchObject({ min: 0.05, max: 0.1 });
  });
  it('sozlama saqlanadi; notoʻgʻri qiymat migratsiyada tashlanadi', () => {
    let { doc } = proj();
    doc = apply(doc, { type: 'setSettings', patch: { grade: { soil: 'qum', rain: 3, q: 40 } } });
    expect(gradeSet(doc)).toMatchObject({ soil: 'qum', rain: 3, q: 40, unit: 'promille' });
    const bad = migrate(JSON.parse(JSON.stringify({ ...doc, settings: { ...doc.settings, grade: { soil: 'tosh', rain: 9, unit: 'x', q: 7, compact: 5, balance: 'ha' } } })));
    expect(gradeSet(bad)).toEqual(GRADE_DEFAULT);
  });
});

describe('gradeplan · hisob kirishi va natija', () => {
  it('uchastka yoʻq — null', () => { expect(gradeInput(blankProject('t'), plane(0, 0))).toBeNull(); expect(gradeProject(blankProject('t'), plane(0, 0))).toBeNull(); });
  it('toʻr uchastkani 3 qadam zaxira bilan qoplaydi, relyef toʻgʻri olinadi', () => {
    const { doc } = proj(), inp = gradeInput(doc, plane(0.02, 0))!, g = inp.grid;
    expect(g.step).toBe(5);
    expect(g.x0).toBeLessThanOrEqual(-100 - 10); expect(g.x0 + (g.nx - 1) * g.step).toBeGreaterThanOrEqual(100 + 10);
    const i = Math.round((50 - g.x0) / g.step), j = Math.round((0 - g.y0) / g.step);
    expect(inp.E[j * g.nx + i]).toBeCloseTo(400 + 0.02 * 50, 3);
    expect(inp.surfMin).toBe(0.005); expect(inp.surfMax).toBe(0.01);
  });
  it('koʻcha: kenglik profil boʻyicha, qiyalik toifa boʻyicha; bino — maydoncha', () => {
    let { doc, g } = proj();
    doc = apply(doc, { type: 'addStreet', axis: [g(-100, 0), g(100, 0)], profile: 'piyoda-12' });
    doc = apply(doc, { type: 'addStreet', axis: [g(0, -80), g(0, 80)], profile: 'mahalla-15' });
    doc = apply(doc, { type: 'addBuilding', footprint: [g(20, 20), g(60, 20), g(60, 40), g(20, 40)], floors: 5 });
    const inp = gradeInput(doc, plane(0.01, 0))!;
    expect(inp.streets!.map(s => [s.half, s.smax, s.smin])).toEqual([[6, 0.05, 0.004], [7.5, 0.08, 0.004]]);
    expect(inp.buildings).toHaveLength(1);
  });
  it('qiya yerda: nolli balans (≤ 5 %), sirt nishabi chegarada, bino osti tekis', () => {
    let { doc, g } = proj();
    doc = apply(doc, { type: 'addBuilding', footprint: [g(20, 20), g(60, 20), g(60, 40), g(20, 40)], floors: 5 });
    const r = gradeProject(doc, plane(0.03, 0.01))!, o = r.out, G = r.inp.grid;
    expect(o.cut).toBeGreaterThan(100); expect(o.fill).toBeGreaterThan(100);
    expect(Math.abs(o.fill - o.cut) / (o.cut + o.fill)).toBeLessThan(0.05);
    const at = (x: number, y: number) => o.D[Math.round((y - G.y0) / G.step) * G.nx + Math.round((x - G.x0) / G.step)];
    expect(at(30, 30)).toBeCloseTo(at(50, 30), 3);
    expect(o.area).toBeGreaterThan(200 * 160 * 0.97); expect(o.area).toBeLessThan(200 * 160 * 1.03);
    expect(r.carto.q).toBe(20); expect(r.carto.cols * r.carto.rows).toBeGreaterThanOrEqual(80); expect(r.carto.work.length).toBe((r.carto.cols + 1) * (r.carto.rows + 1));
  });
  it('balans oʻchirilsa surilish yoʻq; zichlanish koeffitsiyenti balansga kiradi', () => {
    let { doc } = proj();
    doc = apply(doc, { type: 'setSettings', patch: { grade: { balance: false } } });
    expect(gradeProject(doc, plane(0.03, 0))!.out.shift).toBe(0);
    doc = apply(doc, { type: 'setSettings', patch: { grade: { balance: true, compact: 1.1 } } });
    const o = gradeProject(doc, plane(0.03, 0))!.out;
    expect(Math.abs(o.fill * 1.1 - o.cut) / (o.cut + o.fill)).toBeLessThan(0.05);
  });
  it('rang oraliqlari: ±5 sm — boʻyalmaydi; qazish issiq, toʻkish sovuq; kataklar faqat uchastka ichida', () => {
    expect(gradeColor(0.02)).toBeNull(); expect(gradeColor(-0.04)).toBeNull();
    expect(gradeColor(-3)).toBe(GRADE_BINS[0][1]); expect(gradeColor(-0.5)).toBe(GRADE_BINS[2][1]);
    expect(gradeColor(0.2)).toBe(GRADE_BINS[4][1]); expect(gradeColor(2.5)).toBe(GRADE_BINS[7][1]);
    const { doc } = proj(), r = gradeProject(doc, plane(0.03, 0))!, c = gradeCells(r);
    expect(c.cell).toBe(5); expect(c.pts.length).toBe(c.cols.length); expect(c.pts.length).toBeGreaterThan(100);
    for (const p of c.pts) { expect(Math.abs(p[0])).toBeLessThanOrEqual(100); expect(Math.abs(p[1])).toBeLessThanOrEqual(80); }
  });
});

describe('qadamlar', () => {
  it('13 qadam; «Muhandislik tayyorlash» — 10, keyin «Iqtisodiyot» — 11', () => {
    expect(STEPS.map(s => s.n)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
    const i = STEPS.findIndex(s => s.id === 'muhandis');
    // 08.12 (egasi «a»): 10-qadamdan keyin «Iqtisodiyot» (11), keyin tekshiruv (12) va eksport (13)
    expect(STEPS[i].n).toBe(10); expect(STEPS[i - 1].id).toBe('xizmat'); expect(STEPS[i + 1].id).toBe('iqtisod'); expect(STEPS[i + 2].id).toBe('tekshiruv'); expect(STEPS[12].id).toBe('eksport');
  });
});
