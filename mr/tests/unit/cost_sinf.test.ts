import { describe, it, expect } from 'vitest';
import { estimate, classBook, CLASS0, HOUSING_CLASS, PRICE0 } from '../../src/core/cost';
import { costSheet, costXlsxRows } from '../../src/core/costsheet';

/** Uy-joy sinfi (04.12.2026): sinf temirbeton bino bandlari narxini almashtiradi; gʻisht va boshqa bandlar oʻzgarmaydi. Metodika — benchmark hujjati, 7a */
const QTY = [{ k: 'bino_monolit', q: 10_000 }, { k: 'bino_gisht', q: 1_000 }, { k: 'tarmoq', q: 11_000 }];
const id = (s: string) => s;
const line = (cls: Parameters<typeof classBook>[0], k: string) => estimate(QTY, { cls }, 12_000, classBook(cls)).lines.find(l => l.k === k)!;

describe('uy-joy sinfi', () => {
  it('komfort — narx kitobi oʻzgarmaydi (manbali baza, M)', () => {
    expect(classBook('komfort')).toBe(PRICE0);
    const l = line('komfort', 'bino_monolit'); expect(l.p).toEqual({ lo: 8_000_000, mid: 8_600_000, hi: 9_200_000 }); expect(l.t).toBe('M');
  });
  it('sinf oshgani sari qurilish narxi oʻsadi; ekonom pastki chegaradan (4,6 mln) yuqori; sinflar P', () => {
    const mids = HOUSING_CLASS.map(c => line(c, 'bino_monolit').p!.mid);
    for (let i = 1; i < mids.length; i++) expect(mids[i]).toBeGreaterThan(mids[i - 1]);
    expect(line('ekonom', 'bino_monolit').p!.lo).toBeGreaterThan(5_600_000);
    for (const c of ['ekonom', 'biznes', 'premium'] as const) expect(line(c, 'bino_monolit').t).toBe('P');
  });
  it('koeffitsiyent × komfort = sinf oraligʻi (yaxlitlash ±0,1 mln)', () => {
    for (const c of ['ekonom', 'biznes', 'premium'] as const) {
      const b = CLASS0[c].build!, [a, z] = CLASS0[c].k;
      expect(Math.abs(b.lo - 8_000_000 * a)).toBeLessThan(100_001); expect(Math.abs(b.hi - 9_200_000 * z)).toBeLessThan(100_001);
    }
  });
  it('gʻisht uy va boshqa bandlar sinfga bogʻliq emas', () => {
    expect(line('premium', 'bino_gisht').p).toEqual(line('komfort', 'bino_gisht').p);
    expect(line('premium', 'tarmoq').p).toEqual(line('komfort', 'tarmoq').p);
  });
  it('foydalanuvchi narxi sinf narxidan ustun', () => {
    const e = estimate(QTY, { cls: 'premium', prices: { bino_monolit: { mid: 11_000_000 } } }, 12_000, classBook('premium'));
    expect(e.lines.find(l => l.k === 'bino_monolit')!.p!.mid).toBe(11_000_000);
  });
  it('Estimate: sinf va sotuv narxi; notoʻgʻri sinf → komfort', () => {
    const e = estimate(QTY, { cls: 'biznes' }, 12_000, classBook('biznes'));
    expect(e.cls).toBe('biznes'); expect(e.sale).toEqual({ lo: 21_600_000, mid: 24_000_000, hi: 26_400_000 });
    expect(estimate(QTY, { cls: 'x' as never }).cls).toBe('komfort');
    for (const c of HOUSING_CLASS) { const s = CLASS0[c].sale!, b = CLASS0[c].build ?? { lo: 8_000_000, hi: 9_200_000 }; expect(s.lo).toBeGreaterThan(b.lo); }
  });
  it('varaq va Excel sinfni koʻrsatadi; komfort boʻlmasa — P izohi', () => {
    const e = estimate(QTY, { cls: 'premium' }, 12_000, classBook('premium'));
    const sh = costSheet(e, id), side = sh.side!(0, 0, 60, 200);
    expect(side).toContain('Uy-joy sinfi'); expect(side).toContain('Premium'); expect(side).toContain('33 700 000–39 700 000');
    expect(side).not.toContain('sinf nisbati');   // 11.12 (albom 9-A): «P» izohi — usul, albomda yoʻq
    const k = costSheet(estimate(QTY, {}, 12_000), id).side!(0, 0, 60, 200); expect(k).toContain('Komfort'); expect(k).not.toContain('sinf nisbati');
    const x = costXlsxRows(e, id).rows; expect(x.find(r => r[0] === 'Uy-joy sinfi')![1]).toBe('Premium');
    expect(x.find(r => r[0] === 'Sotuv narxi, yangi uy, 1 m²')![6]).toBe(36_700_000);
  });
});
