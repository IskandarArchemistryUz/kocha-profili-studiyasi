import { describe, it, expect } from 'vitest';
import { blankProject } from '../../src/core/doc';
import type { Derived } from '../../src/core/derive';
import { estimate, costQuantities, projectEstimate, PRICE0, PCT0, SEC_ORDER, RATE0 } from '../../src/core/cost';
import { costSheet, costXlsxRows } from '../../src/core/costsheet';

/** 4a (04.12.2026): toʻliq xarajat — koʻchirish (compensation.ts), buzish, tashqi ulanish, boshqaruv foizi, majburiyatlar taqsimoti */
const D0 = (o: Partial<Derived> = {}): Derived => ({ gfa: 12_000, resNet: 9_000, gfaByUse: {}, schoolCap: 0, mtmPlots: [], streetArea: 0, greenArea: 0, yardGreen: 0, playGot: 0, yardTrees: 0, zoneArea: {}, ...o } as unknown as Derived);
const id = (s: string) => s;

describe('4a: toʻliq xarajat', () => {
  it('yangi bandlar va boʻlim: narxi yoʻq — «—» (raqam oʻylab topilmaydi); boshqaruv foizi — namuna (06.12)', () => {
    for (const k of ['buzish', 'tarmoq_ulanish', 'kochirish_komp']) { const p = PRICE0.find(x => x.k === k)!; expect(p.lo).toBeNull(); expect(p.hi).toBeNull(); }
    expect(SEC_ORDER[0]).toBe('kochirish');
    const b = PCT0.find(p => p.k === 'boshqaruv')!; expect(b.pct).toBe(4); expect(b.on).toBe(true); expect(b.sample).toBe(true);   // 06.12 (B1): namuna foiz (P)
  });
  it('koʻchirish faqat buziladigan bino boʻlsa; tashqi ulanish — sotiladigan maydonga', () => {
    const doc = blankProject();
    let q = costQuantities(doc, D0());
    expect(q.find(x => x.k === 'kochirish_komp')).toBeUndefined(); expect(q.find(x => x.k === 'buzish')).toBeUndefined();
    expect(q.find(x => x.k === 'tarmoq_ulanish')!.q).toBeCloseTo(12_000 * doc.settings.netToGross, 6);
    q = costQuantities(doc, D0(), { comp: { usd: 500_000, area: 3_200 } });
    expect(q.find(x => x.k === 'kochirish_komp')!.q).toBe(1); expect(q.find(x => x.k === 'buzish')!.q).toBe(3_200);
  });
  it('kompensatsiya $ → soʻm kurs boʻyicha; hudud koeffitsiyenti unga taʼsir qilmaydi; narx kiritilmagan toifa boʻlsa — «—»', () => {
    const doc = blankProject();
    const e = projectEstimate(doc, D0(), { region: 1.2 }, { comp: { usd: 500_000, area: 3_200 } } as never);
    // projectEstimate CostIn ni D dan emas, toʻrtinchi argumentdan oladi
    const k = e.lines.find(l => l.k === 'kochirish_komp')!;
    expect(k.sum).toEqual({ lo: 500_000 * RATE0.v, mid: 500_000 * RATE0.v, hi: 500_000 * RATE0.v });
    expect(e.lines.find(l => l.k === 'buzish')!.sum).toBeNull();
    const e2 = projectEstimate(doc, D0(), {}, { comp: { usd: null, area: 3_200 } });
    expect(e2.lines.find(l => l.k === 'kochirish_komp')!.sum).toBeNull();
    expect(e2.secs.find(s => s.id === 'kochirish')!.un).toBe(2);
  });
  it('majburiyatlar: byudjet qiladigan ijtimoiy obyekt investor ulushidan chiqadi; sukutda hammasi investor', () => {
    const Q = [{ k: 'maktab', q: 1000 }, { k: 'bino_monolit', q: 10_000 }];
    const a = estimate(Q, {});
    expect(a.budget).toEqual({ lo: 0, mid: 0, hi: 0 }); expect(a.investor).toEqual(a.total);
    expect(a.lines.every(l => l.payer === 'investor')).toBe(true);
    const b = estimate(Q, { payer: { maktab: 'byudjet' } });
    expect(b.lines.find(l => l.k === 'maktab')!.payer).toBe('byudjet');
    expect(b.budget.mid).toBe(54.3e9); expect(b.investor.mid).toBeCloseTo(b.total.mid - 54.3e9, 0);
    expect(b.total).toEqual(a.total);   // jami oʻzgarmaydi — faqat taqsimlanadi
    const side = costSheet(b, id).side!(0, 0, 60, 300); expect(side).toContain('Majburiyatlar taqsimoti'); expect(side).toContain('Byudjet ulushi');
    expect(costSheet(a, id).side!(0, 0, 60, 300)).not.toContain('Majburiyatlar taqsimoti');
    expect(costXlsxRows(b, id).rows.find(r => r[0] === 'Byudjet ulushi')![6]).toBe(54.3e9);
  });
});
