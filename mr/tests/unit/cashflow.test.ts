import { describe, it, expect } from 'vitest';
import { estimate } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { cashflow } from '../../src/core/cashflow';
import { feasSheet, feasXlsxRows } from '../../src/core/feassheet';

/** 4c (04.12.2026): navbatlar boʻyicha yillik oqim, eng katta mablagʻ ehtiyoji, qoplash yili, moliyalash formulasi */
const E = estimate([{ k: 'bino_monolit', q: 10_000 }, { k: 'kocha_asfalt', q: 5_000 }], { pct: { loyiha: { on: false }, nazorat: { on: false }, boshqaruv: { on: false } } }, 12_000);   // 06.12 (B1): namuna ustamalar oʻchiq — smeta = asos
const Q = { res: 10_000, com: 0, park: 0 };
const sum = (a: number[]) => a.reduce((t, v) => t + v, 0);

describe('cashflow', () => {
  it('oqim yigʻindisi = foyda (moliyalashsiz): tushum va xarajat toʻliq taqsimlanadi', () => {
    const f = feasibility(E, Q, { land: 5e9, salesPct: 3 }), fl = cashflow(E, f, [{ st: 1, gfa: 6000 }, { st: 2, gfa: 4000 }]);
    expect(sum(fl.years.map(r => r.rev))).toBeCloseTo(f.T.mid, 0);
    expect(sum(fl.years.map(r => r.cost))).toBeCloseTo(f.X.mid + f.vat!.sum.mid + 5e9, 0);   // 11.12: sotuvdagi QQS tushum bilan
    expect(fl.years[fl.years.length - 1].cum).toBeCloseTo(f.F!.mid, 0);
    expect(fl.profit).toBeCloseTo(f.F!.mid, 0); expect(fl.interest).toBe(0);
  });
  it('navbatlar: ulush yalpi maydondan, boshlanish — oraliq bilan; hudud xarajati va yer — 1-navbat boshida', () => {
    const f = feasibility(E, Q, { land: 5e9, salesPct: 0, vatSale: false }), fl = cashflow(E, f, [{ st: 1, gfa: 6000 }, { st: 2, gfa: 4000 }], { build: 2, step: 3, sell: 3 });   // sotuv foizi 0 — yillik xarajat faqat qurilish
    expect(fl.stages).toEqual([{ st: 1, share: 0.6, start: 0 }, { st: 2, share: 0.4, start: 3 }]);
    const site = E.lines.find(l => l.k === 'kocha_asfalt')!.sum!.mid;
    expect(fl.years[0].cost).toBeCloseTo(5e9 + site / 2 + (E.investor.mid - site) * 0.6 / 2, 0);
    expect(fl.years[2].cost).toBe(0);   // 3-yil: qurilish yoʻq, sotuv xarajati foizi yoʻq
    expect(fl.years[2].rev).toBeCloseTo(f.T.mid * 0.6 / 3, 0);
  });
  it('eskrou: tushum topshirish yilida → mablagʻ ehtiyoji oshadi', () => {
    const f = feasibility(E, Q), a = cashflow(E, f, [{ st: 1, gfa: 1 }]), b = cashflow(E, f, [{ st: 1, gfa: 1 }], { escrow: true });
    expect(b.years[0].rev).toBe(0); expect(b.years[1].rev).toBeCloseTo(f.T.mid, 0);
    expect(b.peak).toBeGreaterThan(a.peak); expect(b.peakYear).toBe(1); expect(b.payback).toBe(2);
  });
  it('moliyalash: foiz = yil boshidagi manfiy jamgʻarma × qarz ulushi × stavka; stavka yoʻq — belgi', () => {
    const f = feasibility(E, Q), fl = cashflow(E, f, [{ st: 1, gfa: 1 }], { escrow: true, debt: 50, rate: 20 });
    expect(fl.years[1].interest).toBeCloseTo(-fl.years[0].cum * 0.5 * 0.2, 0);
    expect(fl.years[0].interest).toBe(0); expect(fl.profit).toBeCloseTo(f.F0.mid - fl.interest, 0);
    expect(cashflow(E, f, [{ st: 1, gfa: 1 }], { debt: 50 }).rateMissing).toBe(true);
  });
  it('bino yoʻq — bitta navbat; qoplanmasa — null', () => {
    const f = feasibility(E, Q, { land: 1e12 }), fl = cashflow(E, f, []);
    expect(fl.stages.length).toBe(1); expect(fl.payback).toBeNull();
  });
  it('varaq va Excel: yillik oqim, ehtiyoj, qoplash', () => {
    const f = feasibility(E, Q), fl = cashflow(E, f, [{ st: 1, gfa: 1 }], { escrow: true });
    const b = feasSheet({ ...f, flow: fl }, s => s).body(0, 0, 280, 180);
    for (const id of ['Moliya_oqim', 'Moliya_ehtiyoj', 'Moliya_qoplash']) expect(b).toContain(`id="${id}"`);
    expect(b).toContain('data-flow="1"');
    const x = feasXlsxRows({ ...f, flow: fl } as never, 12_000).rows;
    expect(x.find(r => r[0] === 'Eng katta mablagʻ ehtiyoji')![6]).toBe(Math.round(fl.peak));
    expect(x.find(r => r[0] === 'Qoplash yili')![2]).toBe(2);
  });
});
