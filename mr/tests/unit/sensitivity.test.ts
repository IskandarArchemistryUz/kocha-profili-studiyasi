import { describe, it, expect } from 'vitest';
import { estimate } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { sensitivity, SENS_STEPS } from '../../src/core/sensitivity';
import { sensSheet, sensXlsxRows, cellFill } from '../../src/core/senssheet';

/** 4d (04.12.2026): sezgirlik — chiziqli formula toʻliq qayta hisob bilan bir xil; chegaralar, jadval, tornado tartibi */
const Q = [{ k: 'bino_monolit', q: 10_000 }, { k: 'kocha_asfalt', q: 5_000 }];
const E = estimate(Q, {}, 12_000), q = { res: 10_000, com: 0, park: 0 };

describe('sensitivity', () => {
  it('asos = foyda (yer bilan); narx ±10 % — qayta hisob bilan bir xil', () => {
    const f = feasibility(E, q, { land: 5e9, salesPct: 3 }), S = sensitivity(E, f, []);
    expect(S.base).toBeCloseTo(f.F!.mid, 0);
    const p = S.bars.find(b => b.k === 'price')!, g = feasibility(E, q, { land: 5e9, salesPct: 3, saleRes: f.rev[0].p!.mid * 0.9 });
    expect(p.lo.v).toBeCloseTo(g.F!.mid, 0);
  });
  it('qurilish narxi +10 % — bino bandlari narxi 1,1 marta bilan qayta hisob bilan bir xil', () => {
    const f = feasibility(E, q), S = sensitivity(E, f, []), c = S.bars.find(b => b.k === 'cost')!;
    const E2 = estimate(Q, { prices: { bino_monolit: { mid: 8_600_000 * 1.1 } } }, 12_000);
    expect(c.lo.v).toBeCloseTo(feasibility(E2, q).F0.mid, 0);
  });
  it('chegaralar: shu pasayish / qimmatlashishda foyda nol', () => {
    const f = feasibility(E, q, { salesPct: 3 }), S = sensitivity(E, f, []);
    const g = feasibility(E, q, { salesPct: 3, saleRes: f.rev[0].p!.mid * (1 - S.priceBreak! / 100) });
    expect(Math.abs(g.F0.mid)).toBeLessThan(1);
    const E3 = estimate(Q, { prices: { bino_monolit: { mid: 8_600_000 * (1 + S.costBreak! / 100) } } }, 12_000);
    expect(Math.abs(feasibility(E3, q, { salesPct: 3 }).F0.mid)).toBeLessThan(1);
  });
  it('06.12 (B2): turargoh sotilishi — 0 % (tushumdan hozirgi turargoh tushumi ayriladi) … 100 % — qayta hisob bilan bir xil; turargoh yoʻq — omil yoʻq', () => {
    expect(sensitivity(E, feasibility(E, q), []).bars.some(b => b.k === 'park')).toBe(false);
    const qp = { res: 10_000, com: 0, park: 200 }, f = feasibility(E, qp, { salesPct: 3 }), S = sensitivity(E, f, []), b = S.bars.find(x => x.k === 'park')!;
    expect(b.lo.d).toBe('0 %'); expect(b.hi.d).toBe('100 %');
    expect(b.lo.v).toBeCloseTo(feasibility(E, qp, { salesPct: 3, parkSold: 0 }).F0.mid, 0);
    expect(b.hi.v).toBeCloseTo(feasibility(E, qp, { salesPct: 3, parkSold: 100 }).F0.mid, 0);
    expect(sensXlsxRows(S).some(r => r[0] === 'Turargoh sotilishi')).toBe(true);
  });
  it('jadval 5 × 5, markazi — asos marjasi; narx oshsa marja oshadi, qurilish oshsa kamayadi', () => {
    const f = feasibility(E, q), S = sensitivity(E, f, []);
    expect(S.grid.length).toBe(SENS_STEPS.length); expect(S.grid[2][2].m).toBeCloseTo(f.mRev!, 6);
    expect(S.grid[4][2].m!).toBeGreaterThan(S.grid[2][2].m!); expect(S.grid[2][4].m!).toBeLessThan(S.grid[2][2].m!);
  });
  it('yer boʻlsa — omil sifatida; sotuv muddati — faqat qarz va stavka boʻlsa; tornado taʼsir boʻyicha saralangan', () => {
    const f = feasibility(E, q, { land: 5e9 });
    expect(sensitivity(E, f, []).bars.map(b => b.k)).not.toContain('sell');
    const S = sensitivity(E, f, [], { debt: 60, rate: 20 });
    expect(S.bars.map(b => b.k)).toEqual(expect.arrayContaining(['price', 'cost', 'land', 'sell']));
    const w = S.bars.map(b => Math.abs(b.hi.v - b.lo.v)); for (let i = 1; i < w.length; i++) expect(w[i]).toBeLessThanOrEqual(w[i - 1]);
  });
  it('varaq va Excel; katak rangi: manfiy — toʻq sariq tomon, musbat — koʻk tomon', () => {
    const f = feasibility(E, q), S = sensitivity(E, f, []), b = sensSheet(S, s => s).body(0, 0, 280, 180);
    for (const id of ['Sezgir_sarlavha', 'Sezgir_tornado', 'Sezgir_jadval', 'Sezgir_chegara']) expect(b).toContain(`id="${id}"`);
    expect(b).toContain('data-sens="price"'); expect(b).toContain('data-cell="0:0"');
    expect(sensXlsxRows(S).find(r => r[0] === 'Asos')![2]).toBe(Math.round(S.base));
    expect(cellFill(-0.2)).not.toBe(cellFill(0.2)); expect(cellFill(0)).toBe('#efefef');
  });
});
