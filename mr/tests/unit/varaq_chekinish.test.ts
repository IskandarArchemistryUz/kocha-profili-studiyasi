import { describe, it, expect } from 'vitest';
import { estimate } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { sensitivity } from '../../src/core/sensitivity';
import { swot, type SwotFacts } from '../../src/core/swot';
import { costSheet, PAD } from '../../src/core/costsheet';
import { feasSheet } from '../../src/core/feassheet';
import { sensSheet } from '../../src/core/senssheet';
import { swotSheet } from '../../src/core/swotsheet';

/** 07.12.2026 (S5, jonli sinov `claude/sinov-toshkent-07-12.md`): ekonomika varaqlari mazmuni ramkadan PAD ichkarida.
 *  Oldin oʻng chetga tekislangan matn («Belgi», «toʻliq emas», «Summa, mln soʻm · oʻrta») aynan ramka chizigʻida turardi
 *  va `#vp` kesimi bilan qisman kesilardi; chapdagi matn ramkaga yopishardi.
 *  Bu yerda matn kengligini oʻlchab boʻlmaydi — tayanch nuqtalar tekshiriladi: boshidan tekislangan matn va chiziqlar
 *  chap chegaradan, oxiridan tekislangan matn va chiziqlar oʻng chegaradan chiqmaydi. Haqiqiy oʻlcham — e2e `smeta_varaq` S5. */
const id = (s: string) => s;
const VX = 10, VY = 10, VW = 300, VH = 220, L = VX + PAD.x, R = VX + VW - PAD.x, T = VY + PAD.y, B = VY + VH - PAD.y, EPS = 0.01;
const Q = [{ k: 'bino_monolit', q: 10_000 }, { k: 'bino_noturar', q: 500 }, { k: 'kocha_asfalt', q: 2_000 }, { k: 'tarmoq', q: 10_000 }];
const E = estimate(Q, {}, 14_000), q = { res: 10_000, com: 500, park: 0 }, f = feasibility(E, q);
const F: SwotFacts = {
  siteHa: 10, seismic: 8, svc: [{ name: 'Maktab', share: 0.95 }], social: [{ name: 'Maktab', need: 900, cap: 600 }],
  parking: { req: 1000, prov: 800 }, limits: { hardHa: 0.5, softHa: 1, waterHa: 0.3 }, demo: { households: 40, usd: 2_500_000 },
  grade: { cut: 30_000, fill: 25_000 }, norms: { fail: 3, review: 2, pass: 40 }, heat: { mean: 49, hot: 0.4 }, hand: { low: 0.15 },
  econ: { mRev: 0.22, priceBreak: 25, costBreak: 8, peak: 20e9, peakEscrow: 60e9, escrowOn: false, T: 200e9, cls: 'Komfort', clsId: 'komfort', complete: false },
};
const SHEETS: [string, string][] = [
  ['smeta', costSheet(E, id).body(VX, VY, VW, VH)],
  ['moliya', feasSheet(f, id).body(VX, VY, VW, VH)],
  ['sezgirlik', sensSheet(sensitivity(E, f, []), id).body(VX, VY, VW, VH)],
  ['swot', swotSheet(swot(F), id).body(VX, VY, VW, VH)],
];
const num = (tag: string, a: string) => { const m = tag.match(new RegExp(`\\s${a}="(-?[\\d.]+)"`)); return m ? +m[1] : null; };

describe('ekonomika varaqlari: mazmun ramkadan ichkarida (S5)', () => {
  for (const [k, svg] of SHEETS) it(k, () => {
    const bad: string[] = [];
    for (const m of svg.matchAll(/<text\b[^>]*>/g)) {
      const t = m[0], x = num(t, 'x'), y = num(t, 'y'), a = t.match(/text-anchor="(\w+)"/)?.[1] ?? 'start';
      if (x == null || y == null) continue;
      if (a === 'start' && x < L - EPS) bad.push(`chap ${x} ${t}`);
      if (a === 'end' && x > R + EPS) bad.push(`oʻng ${x} ${t}`);
      if (y < T - EPS || y > B + EPS) bad.push(`y ${y} ${t}`);
    }
    for (const m of svg.matchAll(/<line\b[^>]*>/g)) for (const a of ['x1', 'x2']) { const x = num(m[0], a); if (x != null && (x < L - EPS || x > R + EPS)) bad.push(`chiziq ${a}=${x}`); }
    for (const m of svg.matchAll(/<rect\b[^>]*>/g)) { const x = num(m[0], 'x'), w = num(m[0], 'width'); if (x != null && w != null && (x < L - EPS || x + w > R + EPS)) bad.push(`toʻrtburchak ${x}+${w}`); }
    expect(bad.slice(0, 5)).toEqual([]);
  });
  it('chekinish: chap/oʻng 4 mm, yuqori/past 3 mm', () => { expect(PAD).toEqual({ x: 4, y: 3 }); });
});
