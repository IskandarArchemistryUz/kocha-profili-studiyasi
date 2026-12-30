import { describe, it, expect } from 'vitest';
import { qizilFarq, eskiOqlar } from '../../src/core/qizilfarq';
import { sheetSvg, SHEET_DEFAULT, SHEET_KINDS, type SheetCtx, type SheetOpts } from '../../src/core/sheet';
import { needOf, offReason, HAS_ALL } from '../../src/core/albumpick';
import { blankProject, type Project } from '../../src/core/doc';
import { profileById, profileWidth } from '../../src/core/profiles';
import { frame, type XY } from '../../src/core/geo';

/** 30.12: «Qizil chiziqlarni solishtirish» — hozirgi (bosh reja) va loyihadagi koʻcha chegarasi, uchastka maydonlari farqi */
const R = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const site = [R(-100, -100, 100, 100)];

describe('qizilFarq', () => {
  it('chiziq 4 m surildi, uchastka eni 18 m: 72 m² olinadi, narigi tomonda 72 m² qaytadi', () => {
    const f = qizilFarq({ site, koridor: [[R(-100, -10, 100, 10)]], kocha: [[R(-100, -6, 100, 14)]], oqlar: [{ axis: [[-100, 4], [100, 4]], half: 10 }],
      uchastkalar: [[[R(0, 10, 18, 40)]], [[R(0, -40, 18, -6)]]], parsellar: [] });
    const [a, b] = [f.plots.find(p => p.at[1] > 0)!, f.plots.find(p => p.at[1] < 0)!];
    expect(a.hozir).toBeCloseTo(540, 1); expect(a.surilgan).toBeCloseTo(-72, 1); expect(a.yangi).toBeCloseTo(0, 1); expect(a.loyihada).toBeCloseTo(468, 1);
    expect(b.hozir).toBeCloseTo(540, 1); expect(b.surilgan).toBeCloseTo(72, 1); expect(b.loyihada).toBeCloseTo(612, 1);
    expect(f.jami.farq).toBeCloseTo(0, 1);
  });
  it('bosh rejada yoʻq koʻcha «yangi koʻcha» ustuniga tushadi, chiziq surilgani boʻlib emas', () => {
    const f = qizilFarq({ site, koridor: [[R(-100, -10, 100, 10)]], kocha: [[R(-100, -10, 100, 10)], [R(20, 10, 30, 100)]],
      oqlar: [{ axis: [[-100, 0], [100, 0]], half: 10 }, { axis: [[25, 0], [25, 100]], half: 5 }], uchastkalar: [[[R(0, 10, 60, 60)]]], parsellar: [] });
    expect(f.plots[0].yangi).toBeCloseTo(-500, 0); expect(f.plots[0].surilgan).toBeCloseTo(0, 0);
  });
  it('bosh rejadagi koʻcha ustidagi loyiha parseli roʻyxatda; tegib turgani — yoʻq; koʻchirma va koʻcha boʻlmasa farq 0', () => {
    const p = [{ kod: 'D-1', rings: [R(0, 0, 40, 40)] }, { kod: 'D-2', rings: [R(-60, 10, -20, 40)] }];
    const f = qizilFarq({ site, koridor: [[R(-100, -10, 100, 10)]], kocha: [], oqlar: [], uchastkalar: [], parsellar: p });
    expect(f.ustida.map(x => x.kod)).toEqual(['D-1']); expect(f.ustida[0].m2).toBeCloseTo(400, 1); expect(f.ustida[0].ulush).toBeCloseTo(0.25, 2);
    expect(qizilFarq({ site, koridor: [], kocha: [], oqlar: [], uchastkalar: [[site]], parsellar: p }).jami.farq).toBe(0);
  });
  it('oʻqning faqat bosh reja koʻchasi ichidagi boʻlagi «mavjud»', () => {
    const e = eskiOqlar([[-50, 0], [50, 0]], [[R(-100, -10, 0, 10)]]);
    expect(e).toHaveLength(1); expect(e[0][0]).toEqual([-50, 0]); expect(e[0].at(-1)![0]).toBeCloseTo(0, 5);
  });
});

const W = profileWidth(profileById('turar-20')) / 2;
function project(): Project {
  const p = blankProject('Sinov'), fr = frame(p.origin);
  p.site = { rings: [R(-150, -120, 150, 120).map(fr.toGeo)] };
  p.streets = [{ id: 's1', axis: ([[-150, 4], [150, 4]] as XY[]).map(fr.toGeo), profile: 'turar-20' }, { id: 's2', axis: ([[60, 4], [60, 120]] as XY[]).map(fr.toGeo), profile: 'turar-20' }];
  return p;
}
const base: SheetCtx = { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [] };
const ctx: SheetCtx = { ...base,
  genplan: { src: 'dshk.shaffofqurilish.uz', date: '30.12.2026', zones: [{ polys: [[R(-400, -W, 400, W)]], color: '#e60000', cat: 'Qizil chiziq — koʻcha koridori', street: true, p: {} }] },
  kadastr: { src: 'dshk.shaffofqurilish.uz', date: '30.12.2026', parcels: [{ polys: [[R(-40, W, -22, 60)]], turi: 'x', color: '#aaaaaa', m2: 900 }, { polys: [[R(30, W, 90, 80)]], turi: 'x', color: '#aaaaaa', m2: 4000 }] } };
const opts: SheetOpts = { ...SHEET_DEFAULT, kind: 'qizil' };

describe('«Qizil chiziqlarni solishtirish» varagʻi', () => {
  it('ikki chiziq, raqamlar, jadval, manba; «tasdiqlangan» soʻzi yoʻq', () => {
    const r = sheetSvg(project(), ctx, opts), L = r.legend.map(l => l.label);
    for (const id of ['Qizil_chiziqlar', 'Loyiha_qizil_chiziqlari', 'Kadastr_uchastkalari', 'Olingan_yer', 'Uchastka_raqamlari', 'Qizil_chiziq_farqi']) expect(r.svg, id).toContain(`id="${id}"`);
    expect(L).toContain('Hozirgi qizil chiziq (shahar bosh rejasi)'); expect(L).toContain('Loyihada taklif etilgan qizil chiziq');
    expect(L).toContain('Manba: dshk.shaffofqurilish.uz, 30.12.2026'); expect(L).toContain('Maʼlumot uchun: bu rasmiy koʻchirma emas.');
    expect(r.svg).toContain('−72'); expect(r.svg.toLowerCase()).not.toContain('tasdiqlangan'); expect(r.svg).not.toContain('NaN');
  });
  it('qatlam yuklanmagan — nima yetishmasligi yoziladi', () => {
    expect(sheetSvg(project(), { ...base, kadastr: ctx.kadastr }, opts).legend.some(l => /bosh rejasi yuklanmagan/.test(l.label))).toBe(true);
    expect(sheetSvg(project(), { ...base, genplan: ctx.genplan }, opts).legend.some(l => /Kadastr uchastkalari yuklanmagan/.test(l.label))).toBe(true);
    expect(sheetSvg(project(), null, opts).svg).not.toContain('Qizil_chiziq_farqi');
  });
  it('katalogda bor, ikkala qatlam kerak; boshqa varaqlar oʻzgarmaydi', () => {
    expect(SHEET_KINDS.some(k => k.id === 'qizil')).toBe(true); expect(needOf({ kind: 'qizil' })).toBe('layers');
    expect(offReason({ kind: 'qizil' }, HAS_ALL)).toBeNull();
    for (const k of ['genplan', 'kadastr'] as const) expect(offReason({ kind: 'qizil' }, { ...HAS_ALL, [k]: false })).toMatch(/yuklanmagan/);
    expect(sheetSvg(project(), ctx, { ...opts, kind: 'kadastr' }).svg).not.toContain('Loyiha_qizil_chiziqlari');
  });
});
