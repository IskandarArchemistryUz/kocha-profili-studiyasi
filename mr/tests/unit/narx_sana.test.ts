import { describe, it, expect } from 'vitest';
import { estimate, monthsOld, isStale, PRICE_STALE_M } from '../../src/core/cost';
import { costSheet, costXlsxRows, VAT_OFF, VAT_ON } from '../../src/core/costsheet';
import { feasibility } from '../../src/core/feas';
import { feasSheet } from '../../src/core/feassheet';

/** 06.12 (B7, E7): narx sanasi 6 oydan eski — ogohlantirish; QQS qarori bitta matnda */
const id = (s: string) => s;
const NOW = new Date('2026-12-06');
describe('narx sanasi', () => {
  it('monthsOld: oy aniq yoki yil (oʻrtasi), sana yoʻq — null; 6 oydan oshsa — eskirgan', () => {
    expect(PRICE_STALE_M).toBe(6);
    expect(monthsOld('2026-12', NOW)).toBe(0); expect(monthsOld('2026-06', NOW)).toBe(6); expect(monthsOld('2024-07', NOW)).toBe(29);
    expect(monthsOld('2026', NOW)).toBe(6); expect(monthsOld('', NOW)).toBeNull();
    expect(isStale('2026-06', NOW)).toBe(false); expect(isStale('2026-05', NOW)).toBe(true); expect(isStale('', NOW)).toBe(false);
  });
  it('smeta: eskirgan bandlar soni, ulushi, eng eski sanasi; varaq va Excel yozadi; 2027-yil oʻrtasida Lab narxlari ham eskiradi', () => {
    const q = [{ k: 'bino_monolit', q: 10_000 }, { k: 'kocha_qurilma', q: 5_000 }, { k: 'kocha_asfalt', q: 5_000 }];
    const e = estimate(q, {}, 12_000, undefined, undefined, NOW);
    expect(e.lines.filter(l => l.stale).map(l => l.k).sort()).toEqual(['kocha_asfalt', 'kocha_qurilma']);
    expect(e.stale.n).toBe(2); expect(e.stale.oldest).toBe('2024-07'); expect(e.stale.share).toBeGreaterThan(0); expect(e.stale.share).toBeLessThan(0.1);
    const side = costSheet(e, id).side!(0, 0, 80, 400);
    // 11.12 (albom 9-A): narx sanasi ogohlantiruvi — ilova va Excel uchun; albom varagʻida yoʻq, QQS — boshlangʻich maʼlumotlarda
    expect(side).not.toContain('6 oydan eski'); expect(side).toContain('narxlar QQS bilan');
    expect(costXlsxRows(e, id).rows.some(r => r[0] === VAT_OFF)).toBe(true);
    const rows = costXlsxRows(e, id).rows;
    expect(rows.some(r => String(r[11] ?? '').includes('2024-07 (eskirgan)'))).toBe(true);
    expect(estimate(q, {}, 12_000, undefined, undefined, new Date('2027-08-01')).lines.find(l => l.k === 'bino_monolit')!.stale).toBe(true);
  });
  it('oʻz narxi kiritilsa — uning sanasi; sanasiz — eskirgan emas', () => {
    const e = estimate([{ k: 'kocha_qurilma', q: 1000 }], { prices: { kocha_qurilma: { mid: 900_000, at: '2026-11' } } }, 0, undefined, undefined, NOW);
    expect(e.lines[0].stale).toBe(false); expect(e.stale.n).toBe(0);
  });
  it('QQS: oʻchiq — VAT_OFF; yoqilsa — VAT_ON (ikki marta hisoblanmasin), Moliya varagʻida ham', () => {
    const off = estimate([{ k: 'bino_monolit', q: 10_000 }], {}, 0, undefined, undefined, NOW), on = estimate([{ k: 'bino_monolit', q: 10_000 }], { pct: { qqs: { on: true } } }, 0, undefined, undefined, NOW);
    expect(off.vatOn).toBe(false); expect(on.vatOn).toBe(true);
    expect(feasSheet(feasibility(on, { res: 10_000, com: 0, park: 0 }), id).side!(0, 0, 80, 400)).toContain('smetaga qoʻshilgan (12 %)'); expect(VAT_ON).toContain('ikki marta');
  });
});
