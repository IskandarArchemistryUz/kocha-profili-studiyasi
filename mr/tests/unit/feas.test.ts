import { describe, it, expect } from 'vitest';
import { estimate, RATE0 } from '../../src/core/cost';
import { marketSale, marketCom, COM_RATIO } from '../../src/core/market';
import { feasibility, PARK_USD, PROFIT_TAX, SALES_PCT0, PARK_SOLD0, PARK_SHARE_WARN, VAT_SALE } from '../../src/core/feas';
import { feasSheet, feasFall, feasXlsxRows, parkNote } from '../../src/core/feassheet';

/** 4b (04.12.2026): tushum → yersiz foyda → yer toʻlovi → foyda; ikki marja, zararsizlik, yerga eng yuqori narx */
const id = (s: string) => s;
/** 06.12 (B1): namuna ustamalar oʻchirilgan — sinov smeta = asos bilan ishlaydi; namuna sotuv foizi alohida sinovda */
const OFF = { pct: { loyiha: { on: false }, nazorat: { on: false }, boshqaruv: { on: false } } };
const E = estimate([{ k: 'bino_monolit', q: 10_000 }], OFF, 12_000);   // 80–92 mlrd, komfort, sotuv 12,0–13,2 mln/m²
const Q = { res: 10_000, com: 0, park: 0 };

describe('feasibility', () => {
  it('tushum: turar joy — sinf sotuv narxi; oraliq ehtiyotkor (past = past tushum − yuqori xarajat); sotuv 0 % — xarajat = smeta', () => {
    const f = feasibility(E, Q, { salesPct: 0, vatSale: false });   // 11.12: QQS alohida sinovda
    expect(f.T).toEqual({ lo: 120e9, mid: 126e9, hi: 132e9 });
    expect(f.sales).toBeNull(); expect(f.salesSample).toBe(false);
    expect(f.F0.lo).toBeCloseTo(120e9 - 92e9, 0); expect(f.F0.mid).toBeCloseTo(126e9 - 86e9, 0); expect(f.F0.hi).toBeCloseTo(132e9 - 80e9, 0);
    expect(f.F).toBeNull(); expect(f.land).toBeNull();
    expect(f.mRev).toBeCloseTo(40 / 126, 6); expect(f.mCost).toBeCloseTo(40 / 86, 6);
    expect(f.unpriced).toBe(0); expect(f.complete).toBe(E.complete);
  });
  it('11.12: sotuvdagi QQS — (tushum − xarajat) × 12/112, yersiz foydadan; oʻchirilsa — yoʻq; zararsizlikda foyda nol', () => {
    const k = VAT_SALE / (100 + VAT_SALE), f = feasibility(E, Q, { salesPct: 3, land: 10e9 }), T = 126e9, X = 86e9 + T * 0.03;
    expect(f.vat!.on).toBe(true); expect(f.vat!.rate).toBe(12);
    expect(f.vat!.out).toBeCloseTo(T * k, 0); expect(f.vat!.inp).toBeCloseTo(X * k, 0); expect(f.vat!.sum.mid).toBeCloseTo((T - X) * k, 0);
    expect(f.F0.mid).toBeCloseTo((T - X) * (1 - k), 0); expect(f.F!.mid).toBeCloseTo((T - X) * (1 - k) - 10e9, 0);
    // oraliq ehtiyotkor: past foyda — past tushum, yuqori xarajat, shu holatdagi QQS
    expect(f.F0.lo).toBeCloseTo((f.T.lo - f.X.hi) * (1 - k), 0);
    expect(f.maxLand!.mid).toBeCloseTo(f.F0.mid - T * 0.15, 0);
    const off = feasibility(E, Q, { salesPct: 3, land: 10e9, vatSale: false });
    expect(off.vat!.on).toBe(false); expect(off.vat!.sum.mid).toBe(0); expect(off.F0.mid).toBeCloseTo(T - X, 0);
    // zararsizlik: shu narxda QQS bilan foyda nol
    const be = f.breakEven!.mid, z = feasibility(E, Q, { salesPct: 3, land: 10e9, saleRes: be });
    expect(Math.abs(z.F!.mid)).toBeLessThan(1);
  });
  it('06.12 (B1): sotuv foizi kiritilmasa — namuna (P) tushumdan; kiritilsa — oʻzi', () => {
    const f = feasibility(E, Q);
    expect(f.salesSample).toBe(true); expect(f.salesPct).toBe(SALES_PCT0.v);
    expect(f.sales!.mid).toBeCloseTo(126e9 * SALES_PCT0.v / 100, 0); expect(f.X.mid).toBeCloseTo(86e9 + 126e9 * SALES_PCT0.v / 100, 0);
    expect(feasFall(f).find(x => x.k === 'sales')!.n).toContain('namuna');
    const g = feasibility(E, Q, { salesPct: 3 }); expect(g.salesSample).toBe(false); expect(g.salesPct).toBe(3);
    expect(feasFall(g).find(x => x.k === 'sales')!.n).not.toContain('namuna');
  });
  it('yer toʻlovi ikkinchi qatlam: F = F₀ − Y; marja yer bilan; soliq faqat musbat foydaga', () => {
    const f = feasibility(E, Q, { land: 10e9, salesPct: 3, vatSale: false });
    const T = 126e9, X = 86e9 + T * 0.03;
    expect(f.X.mid).toBeCloseTo(X, 0); expect(f.F!.mid).toBeCloseTo(T - X - 10e9, 0);
    expect(f.mRev).toBeCloseTo((T - X - 10e9) / T, 6); expect(f.mCost).toBeCloseTo((T - X - 10e9) / (X + 10e9), 6);
    expect(f.net!.mid).toBeCloseTo((T - X - 10e9) * (1 - PROFIT_TAX / 100), 0);
    const g = feasibility(E, Q, { land: 100e9, vatSale: false }); expect(g.F!.mid).toBeLessThan(0); expect(g.net!.mid).toBe(g.F!.mid);
  });
  it('zararsizlik narxi: shu narxda yerdan keyingi foyda nol (oʻrta)', () => {
    const f = feasibility(E, { res: 10_000, com: 500, park: 40 }, { land: 5e9, salesPct: 4, saleCom: 10_000_000 });
    const be = f.breakEven!.mid, g = feasibility(E, { res: 10_000, com: 500, park: 40 }, { land: 5e9, salesPct: 4, saleCom: 10_000_000, saleRes: be });
    expect(Math.abs(g.F!.mid)).toBeLessThan(1);
  });
  it('yerga eng yuqori narx — qoldiq usuli; 11.12: maqsad marja boʻlmasa — 15 % namuna', () => {
    const d = feasibility(E, Q); expect(d.targetSample).toBe(true); expect(d.target).toBe(15);
    expect(d.maxLand!.mid).toBeCloseTo(d.F0.mid - 0.15 * d.T.mid, 0);
    expect(feasibility(E, Q, { target: 20 }).targetSample).toBe(false);
    const f = feasibility(E, Q, { target: 15 });
    expect(f.maxLand!.mid).toBeCloseTo(f.F0.mid - 0.15 * f.T.mid, 0);
    const g = feasibility(E, Q, { target: 15, land: f.maxLand!.mid }); expect(g.mRev).toBeCloseTo(0.15, 6);
  });
  it('07.12 (S4): tijorat narxi — sukutda joy boʻyicha (Toshkent shahri: komfort × 0,97, P); maʼlumot yoʻq hudud — «—» va toʻliq emas; turargoh — $ eʼlon narxi kurs boʻyicha (P); oʻz narxi — F', () => {
    const f = feasibility(E, { res: 10_000, com: 800, park: 50 }, { salesPct: 3 });
    const c = f.rev.find(r => r.k === 'com')!, p = f.rev.find(r => r.k === 'park')!;
    expect(c.t).toBe('P'); expect(c.p!.lo).toBe(Math.round(12e6 * COM_RATIO / 1e4) * 1e4); expect(c.sum!.mid).toBeCloseTo(c.p!.mid * 800, 3); expect(f.unpriced).toBe(0);
    // maʼlumot yoʻq hudud (stat.uz kodi topilmaydi) — turar joy ham, tijorat ham «—»
    const N = estimate([{ k: 'bino_monolit', q: 10_000 }], OFF, 12_000, undefined, marketSale('komfort', '1703201'), new Date(), marketCom('1703201').range);
    const fn = feasibility(N, { res: 10_000, com: 800, park: 0 }, { salesPct: 3 });
    expect(fn.rev.find(r => r.k === 'com')!.sum).toBeNull(); expect(fn.unpriced).toBe(2);
    expect(p.p!.lo).toBeCloseTo(PARK_USD.lo * RATE0.v, 3); expect(p.t).toBe('P');
    const g = feasibility(E, { res: 10_000, com: 800, park: 50 }, { salesPct: 3, saleCom: 9e6 });
    expect(g.rev.find(r => r.k === 'com')!.t).toBe('F'); expect(g.unpriced).toBe(0);
  });
  it('06.12 (B2): turargoh — sukutda joylarning yarmi sotiladi (namuna, P); oʻz ulushi; 0 — tushumga kirmaydi; tushumdagi ulushi > 15 % — ogohlantirish', () => {
    const f = feasibility(E, { res: 10_000, com: 0, park: 101 }, { salesPct: 0 }), p = f.rev.find(r => r.k === 'park')!;
    expect(PARK_SOLD0.v).toBe(50); expect(f.park).toMatchObject({ n: 101, sold: 50, sample: true, warn: false });
    expect(p.q).toBe(51); expect(p.sum!.mid).toBeCloseTo(51 * 14_000 * RATE0.v, 0);   // 8–20 ming $ oʻrtasi × kurs
    expect(f.park.full!.mid).toBeCloseTo(101 * 14_000 * RATE0.v, 0); expect(f.park.share).toBeCloseTo(p.sum!.mid / f.T.mid, 9);
    expect(parkNote(f, id)).toBe('101 joydan 50 % sotiladi (namuna)');
    const all = feasibility(E, { res: 10_000, com: 0, park: 101 }, { salesPct: 0, parkSold: 100 });
    expect(all.park.sample).toBe(false); expect(all.rev.find(r => r.k === 'park')!.q).toBe(101); expect(all.T.mid).toBeCloseTo(f.T.mid + 50 * 14_000 * RATE0.v, 0);
    const none = feasibility(E, { res: 10_000, com: 0, park: 101 }, { salesPct: 0, parkSold: 0 });
    expect(none.rev.some(r => r.k === 'park')).toBe(false); expect(none.park.share).toBeNull(); expect(none.T.mid).toBe(126e9); expect(none.park.full!.mid).toBeGreaterThan(0);
    // 2 000 joy × 14 ming $ ÷ 2 ≈ 168 mlrd — tushumning 57 % i → ogohlantirish; varaq va Excel ham yozadi
    const big = feasibility(E, { res: 10_000, com: 0, park: 2_000 }, { salesPct: 0 });
    expect(big.park.share!).toBeGreaterThan(PARK_SHARE_WARN); expect(big.park.warn).toBe(true);
    expect(feasSheet(big, id).body(0, 0, 420, 297)).toContain('id="Moliya_turargoh"');
    expect(feasXlsxRows(big, RATE0.v).rows.some(r => String(r[0]).startsWith('Turargoh tushumi — tushumning'))).toBe(true);
    expect(feasXlsxRows(big, RATE0.v).rows.find(r => r[0] === 'Turargoh joylari')![10]).toContain('2 000 joydan 50 % sotiladi (namuna)');
  });
  it('byudjet qiladigan ijtimoiy obyekt investor xarajatiga kirmaydi', () => {
    const e2 = estimate([{ k: 'bino_monolit', q: 10_000 }, { k: 'maktab', q: 500 }], { ...OFF, payer: { maktab: 'byudjet' } }, 12_000);
    expect(feasibility(e2, Q).cost).toEqual(e2.investor);
    expect(feasibility(e2, Q).cost.mid).toBeCloseTo(86e9, 0);
  });
});

describe('Moliyaviy natija varagʻi va Excel', () => {
  it('sharshara: tushum − smeta − sotuv = yersiz foyda; yer bilan — foyda; soliq — sof foyda', () => {
    const f = feasibility(E, Q, { land: 10e9, salesPct: 3 }), s = feasFall(f);
    expect(s.map(x => x.k)).toEqual(['T', 'cost', 'sales', 'vat', 'F0', 'land', 'F', 'tax', 'net']);   // 11.12: sotuvdagi QQS
    expect(s[0].v - s[1].v - s[2].v - s[3].v).toBeCloseTo(s[4].v, 0);
    expect(feasFall(feasibility(E, Q, { land: 10e9, salesPct: 3, vatSale: false })).map(x => x.k)).not.toContain('vat');
  });
  it('varaq: koʻrsatkichlar, sharshara, jadval va izohlar; yer kiritilmasa — belgi', () => {
    const f = feasibility(E, Q), sh = feasSheet(f, id), b = sh.body(0, 0, 280, 180), side = sh.side!(0, 0, 60, 200);
    for (const k of ['Moliya_korsatkichlar', 'Moliya_sharshara', 'Moliya_jadvali', 'Moliya_zararsizlik']) expect(b).toContain(`id="${k}"`);
    expect(b).toContain('yer toʻlovi kiritilmagan'); expect(b).toContain('data-rev="res"');
    // 11.12 (albom 9-A): yon ustunda usul emas — boshlangʻich maʼlumotlar
    expect(side).toContain('Hisob uchun boshlangʻich maʼlumotlar'); expect(side).toContain('Yer toʻlovi'); expect(side).not.toContain('Yersiz foyda = tushum'); expect(side).not.toContain('NPV, IRR');
    expect(b).not.toContain('(namuna)'); expect(b).not.toMatch(/ · [MP]</);
    expect(feasSheet({ err: 'X' }, id).body(0, 0, 100, 100)).toContain('X');
  });
  it('Excel: tushum, yersiz foyda, marjalar, zararsizlik', () => {
    const f = feasibility(E, Q, { land: 10e9, salesPct: 3 }), x = feasXlsxRows(f, RATE0.v);
    const row = (n: string) => x.rows.find(r => r[0] === n)!;
    expect(row('Tushum')[6]).toBe(126e9); expect(row('Yersiz foyda')[6]).toBe(Math.round(f.F0.mid));
    expect(row('Foyda ÷ tushum, %')[2]).toBe(Math.round(f.mRev! * 1000) / 10);
    expect(row('Zararsizlik narxi')[6]).toBe(Math.round(f.breakEven!.mid));
  });
});
