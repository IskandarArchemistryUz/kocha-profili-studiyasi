/** 23.12: qoʻlda tahrir va «Variantlar» dan tanlangan reja oʻz zina-lifti bilan saqlanadi — bino qavati, qoʻshnisi yoki reja qoidasi oʻzgarib, generator yadroni
 *  boshqa joyga qoʻysa ham kvartira zina-lift ustiga tushmaydi. Ilgari 48 variantdan 22 tasi saqlangach zina ustida qolardi (45 × 16 m, 12 qavat — 107 m²) */
import { beforeEach, describe, expect, it } from 'vitest';
import polygonClipping from 'polygon-clipping';
import { blankProject, migrate, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { clearAptCaches, planApartments, planEditOf, planKey, sectionVariants } from '../../src/core/apartments';
import { sharedAny, type RulePlan } from '../../src/core/sectionplan';

type Bld = Project['buildings'][number];
const rect = (a: number, b: number): XY[] => [[0, 0], [a, 0], [a, b], [0, b]];
const L = (a: number, w: number): XY[] => [[0, 0], [a, 0], [a, w], [w, w], [w, a], [0, a]];
const docOf = (r: XY[], floors: number): Project => { const d = blankProject('t'), fr = frame(d.origin); return { ...d, buildings: [{ id: 'b', footprint: r.map(fr.toGeo), floors, nonRes: 1, use: 'turar' } as Bld] }; };
const withB = (d: Project, p: Partial<Bld>): Project => ({ ...d, buildings: [{ ...d.buildings[0], ...p }] });
const cl = (r: XY[]) => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])];
const inA = (a: XY[], b: XY[]) => polygonClipping.intersection(cl(a), cl(b)).reduce((t, p) => t + area(p[0].slice(0, -1) as XY[]), 0);
/** kvartiralarning zina, lift va yoʻlak ustiga tushgan yuzasi, m² */
const ustida = (P: RulePlan) => P.apts.reduce((t, a) => t + [...P.stairs, ...P.lifts, ...P.mop].reduce((z, q) => z + inA(a.ring, q), 0), 0);
/** eski yozuv: 23.12 gacha saqlangan tahrirda zina-lift yoʻq */
const eski = (d: Project, P: RulePlan): Bld['planEdit'] => { const fr = frame(d.origin); return { key: planKey(d, d.buildings[0]), apts: P.apts.map(a => ({ ring: a.ring.map(fr.toGeo), rooms: a.rooms })), rooms: P.rooms.map(q => ({ ring: q.ring.map(fr.toGeo), kind: q.kind })) }; };
const bir = (a: RulePlan, b: RulePlan) => a.apts.length === b.apts.length && Math.abs(a.apts.reduce((t, x) => t + x.area, 0) - b.apts.reduce((t, x) => t + x.area, 0)) < 0.5;

beforeEach(() => clearAptCaches());

describe('eski tahrir (zina-lifti saqlanmagan)', () => {
  it('yadro boshqa joyga koʻchgan boʻlsa eskirgan hisoblanadi: generator rejasi koʻrsatiladi, tahrir hujjatda qoladi', () => {
    const d = docOf(rect(45, 16), 9), P = planApartments(d)[0].layout.plan!, planEdit = eski(d, P);
    expect(P.stairs).toHaveLength(1);
    const same = planApartments(withB(d, { planEdit }))[0]; expect(same.edited).toBe('ok');
    const d12 = withB(d, { planEdit, floors: 12 }), s = planApartments(d12)[0], Q = s.layout.plan!;   // 28 m dan baland — bitta seksiyaga ikkita kerak
    expect(Q.stairs).toHaveLength(2); expect(ustida(Q)).toBeLessThan(0.5);
    expect(s.edited).toBe('eskirgan'); expect(d12.buildings[0].planEdit!.apts).toHaveLength(P.apts.length);
  }, 20000);
});

describe('tahrir oʻz zina-lifti bilan', () => {
  /** joriy rejanikidan boshqa yadroli variant */
  const boshqa = (d: Project, mix: number[]) => { const pl = planApartments(d)[0], P = pl.layout.plan!; return { P, v: sectionVariants(d, pl, mix, 'M').find(x => [...P.stairs, ...P.lifts].some(q => x.plan.apts.some(a => inA(a.ring, q) > 1)))!.plan }; };
  it('yadrosi joriy rejanikidan boshqa variant ham saqlangach butun qoladi: kvartiralar oʻz zina-lifti bilan, «Asl reja» — generatorniki', () => {
    for (const [r, floors, mix] of [[rect(45, 16), 9, [10, 20, 50, 20]], [rect(45, 15), 12, [60, 35, 5, 0]], [L(45, 15), 9, [60, 35, 5, 0]]] as [XY[], number, number[]][]) {
      const d = docOf(r, floors), { P, v } = boshqa(d, mix), q = migrate(JSON.parse(JSON.stringify(withB(d, { planEdit: planEditOf(d, d.buildings[0], v) }))));   // sxema orqali
      const s = planApartments(q)[0], Q = s.layout.plan!;
      expect(s.edited).toBe('ok'); expect(Q.apts).toHaveLength(v.apts.length); expect(ustida(Q)).toBeLessThan(0.5);
      expect(Q.stairs.map(x => area(x).toFixed(2))).toEqual(v.stairs.map(x => area(x).toFixed(2))); expect(Q.lifts).toHaveLength(v.lifts.length);
      expect(bir(s.genPlan!, P)).toBe(true);
    }
  }, 30000);
  it('qavat soni oʻzgarsa saqlangan yadro ishlatilmaydi (lift soni va seksiya uzunligi boshqa), qaytarilsa tahrir ham qaytadi', () => {
    const d = docOf(rect(45, 16), 9), { v } = boshqa(d, [10, 20, 50, 20]), t = withB(d, { planEdit: planEditOf(d, d.buildings[0], v) });
    const s12 = planApartments(withB(t, { floors: 12 }))[0]; expect(s12.edited).toBe('eskirgan'); expect(s12.layout.plan!.stairs).toHaveLength(2); expect(ustida(s12.layout.plan!)).toBeLessThan(0.5);
    expect(planApartments(t)[0].edited).toBe('ok');
  }, 20000);
  it('loyiha markazi koʻchsa (uchastka kengaysa) ham tahrir oʻz yadrosi bilan joyida qoladi', () => {
    const d = docOf(rect(45, 16), 9), { v } = boshqa(d, [10, 20, 50, 20]), t = withB(d, { planEdit: planEditOf(d, d.buildings[0], v) });
    const s = planApartments({ ...t, origin: [d.origin[0] + 0.003, d.origin[1] - 0.002] })[0], Q = s.layout.plan!;
    expect(s.edited).toBe('ok'); expect(Q.apts).toHaveLength(v.apts.length); expect(ustida(Q)).toBeLessThan(0.5);
    expect(Math.min(...Q.apts.map(a => sharedAny(a.ring, Q.mop).len))).toBeGreaterThan(0.9);   // har kvartira yoʻlakka tegib turibdi
  }, 20000);
  it('oʻzgartirilmay saqlangan rejaning konstruktiv toʻri ham aynan oʻsha qoladi', () => {
    const T: XY[] = [[0, 0], [60, 0], [60, 16], [38, 16], [38, 34], [22, 34], [22, 16], [0, 16]], d = docOf(T, 9), p = planApartments(d)[0];
    expect(JSON.stringify(planApartments(withB(d, { planEdit: planEditOf(d, d.buildings[0], p.layout.plan!) }))[0].grid)).toBe(JSON.stringify(p.grid));
  }, 20000);
  it('buzuq yadro yozuvi tashlanadi, tahrirning oʻzi qoladi; matnlarda belgilash yoʻq', () => {
    const d = docOf(rect(30, 15), 9), P = planApartments(d)[0].layout.plan!, e = planEditOf(d, d.buildings[0], P)!;
    const orq = (core: unknown) => migrate(JSON.parse(JSON.stringify(withB(d, { planEdit: { ...e, core } as never })))).buildings[0].planEdit!;
    for (const bad of [null, 5, {}, { ...e.core!, k: 1 }, { ...e.core!, o: null }, { ...e.core!, plan: { stairs: 'yoʻq' } }, { ...e.core!, plan: { ...e.core!.plan, stairs: [[['a', 1]]] } }]) { const x = orq(bad); expect(x.core).toBeUndefined(); expect(x.apts).toHaveLength(e.apts.length); }
    const x = orq({ ...e.core!, plan: { ...e.core!.plan, tower: '<img src=x onerror=alert(1)>', __proto__x: { constructor: 1 } } });
    expect(JSON.stringify(x.core)).not.toMatch(/[<>]/); expect(orq(e.core).core).toEqual(JSON.parse(JSON.stringify(e.core)));
  });
});

describe('«Variantlar» roʻyxati', () => {
  it('variant binoning oʻz qavati, konturi va derazalari boʻyicha tuziladi: loyiha miksida roʻyxatda joriy reja ham bor', () => {
    for (const [r, floors] of [[rect(45, 16), 12], [rect(45, 15), 12], [rect(24, 18), 12], [L(45, 15), 12], [L(36, 16), 9]] as [XY[], number][]) {
      const d = docOf(r, floors), pl = planApartments(d)[0], P = pl.layout.plan!, vs = sectionVariants(d, pl, d.settings.aptMix, 'M');
      expect(vs.some(v => bir(v.plan, P) && v.plan.stairs.length === P.stairs.length)).toBe(true);
    }
  }, 30000);
  it('28 m dan baland uzun blokda bitta zinali variant taklif qilinmaydi (175-band)', () => {
    const d = docOf(rect(45, 16), 12), pl = planApartments(d)[0];
    for (const mix of [[20, 40, 30, 10], [60, 35, 5, 0], [10, 20, 50, 20]]) for (const v of sectionVariants(d, pl, mix, 'M')) expect(v.plan.stairs.length).toBeGreaterThanOrEqual(2);
  }, 20000);
});
