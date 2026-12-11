import { describe, it, expect } from 'vitest';
import { swot, swotItems, SWOT_RULES, type SwotFacts } from '../../src/core/swot';
import { swotSheet, swotXlsxRows, swotText } from '../../src/core/swotsheet';

/** SWOT (04.12.2026): Lab faktlaridan — chegaralar, kvadrant (ichki / tashqi), manba va pul oqibati; maʼlumot yoʻq omil chiqmaydi */
const id = (s: string) => s;
const F: SwotFacts = {
  siteHa: 10, seismic: 8,
  svc: [{ name: 'Maktab', share: 0.95 }, { name: 'Poliklinika', share: 0.5 }],
  social: [{ name: 'Maktab', need: 900, cap: 600 }, { name: 'MTM (bogʻcha)', need: 300, cap: 320 }],
  parking: { req: 1000, prov: 800 },
  limits: { hardHa: 0.5, softHa: 1, waterHa: 0.3 },
  demo: { households: 40, usd: 2_500_000 },
  grade: { cut: 30_000, fill: 25_000 },
  norms: { fail: 3, review: 2, pass: 40 },
  heat: { mean: 49, hot: 0.4 }, hand: { low: 0.15 },
  econ: { mRev: 0.22, priceBreak: 25, costBreak: 8, peak: 20e9, peakEscrow: 60e9, escrowOn: false, T: 200e9, cls: 'Komfort', clsId: 'komfort', complete: false },
};
const keys = (q: string, f = F) => swotItems(f).filter(x => x.q === q).map(x => x.k);

describe('swot', () => {
  it('kuchli: radius ≥ 90 %, sigʻim yetarli, marja ≥ 15 %, narx zaxirasi ≥ 20 %', () => {
    expect(keys('S')).toEqual(expect.arrayContaining(['svc:Maktab', 'soc:MTM (bogʻcha)', 'margin', 'pbreak']));
  });
  it('zaif: radius < 70 %, sigʻim yetishmaydi, turargoh, cheklov ≥ 10 %, koʻchirish, yer ishlari, meʼyor, toʻliq emas', () => {
    expect(keys('W')).toEqual(expect.arrayContaining(['svc:Poliklinika', 'soc:Maktab', 'park', 'limits', 'demo', 'grade', 'norms', 'incomplete']));
    for (const x of swotItems(F).filter(x => x.q === 'W' && x.k !== 'incomplete')) expect(x.money).toBeTruthy();
  });
  it('tahdid (tashqi): seysmiklik, qizish, HAND, suv muhofaza, qurilish zaxirasi < 10 %, eskrou; imkoniyat — bozor (manbali)', () => {
    expect(keys('T')).toEqual(expect.arrayContaining(['seis', 'heat', 'hand', 'water', 'cbreak', 'escrow']));
    expect(keys('O')).toEqual(['demand', 'growth']);
    for (const x of swotItems(F).filter(x => x.q === 'O')) expect(x.src).toMatch(/CMWP/);
  });
  it('maʼlumot yoʻq — band chiqmaydi; chegaradan oʻtmasa — chiqmaydi', () => {
    const m = swotItems({ siteHa: 5 });
    expect(m).toEqual([]);
    expect(keys('T', { ...F, seismic: SWOT_RULES.seisBad - 1 })).not.toContain('seis');
    expect(keys('S', { ...F, demo: { households: 0, usd: 0 } })).toContain('demo');
  });
  it('biznes / premium sinf — talab tahdid sifatida', () => {
    expect(keys('T', { ...F, econ: { ...F.econ!, clsId: 'premium' } })).toContain('demand');
  });
  it('kvadrantda koʻpi bilan 6; yashirish va oʻz bandi; masalalar — pul oqibatli W va T', () => {
    const s = swot(F, { off: ['seis'], add: [{ q: 'O', t: 'Metro liniyasi 2028' }] });
    for (const q of ['S', 'W', 'O', 'T'] as const) expect(s.q[q].filter(x => !x.user).length).toBeLessThanOrEqual(6);
    expect(s.q.T.map(x => x.k)).not.toContain('seis'); expect(s.hidden).toBe(1);
    expect(s.q.O.at(-1)).toMatchObject({ user: true, t: 'Metro liniyasi 2028' });
    expect(s.issues.length).toBeGreaterThan(0); expect(s.issues.every(x => x.money && (x.q === 'W' || x.q === 'T'))).toBe(true);
  });
  it('matn: qiymatlar joyiga qoʻyiladi; varaq va Excel', () => {
    const s = swot(F), it0 = s.q.W.find(x => x.k === 'park')!;
    expect(swotText(it0, id)).toBe('Avtoturargoh: talab 1000 joy, taʼminot 800 — 200 joy yetishmaydi');
    const b = swotSheet(s, id).body(0, 0, 280, 180);
    // 11.12 (albom 10): manba, bogʻlanish va usul albomda yoʻq
    expect(b).not.toContain('Lab faktlaridan'); expect(b).not.toContain('qaysi satrga taʼsir qiladi'); if (it0.money) expect(b).not.toContain(`→ ${it0.money}`); expect(swotSheet(s, id).side).toBeUndefined();
    const inc = { ...s, q: { ...s.q, W: [...s.q.W, { q: 'W' as const, k: 'incomplete', t: 'Hisob toʻliq emas: narxi yoki foizi kiritilmagan satrlar bor', src: 'Smeta', money: 'x', w: 9 }] } };
    expect(swotSheet(inc as typeof s, id).body(0, 0, 280, 180)).not.toContain('Hisob toʻliq emas');
    for (const k of ['Swot_sarlavha', 'Swot_S', 'Swot_W', 'Swot_O', 'Swot_T', 'Swot_masalalar']) expect(b).toContain(`id="${k}"`);
    expect(b).toContain('data-swot="park"');
    expect(swotXlsxRows(s).rows.some(r => r[1] === swotText(it0, id))).toBe(true);
  });
});

describe('SWOT: turargoh tushumi ulushi (06.12, B2)', () => {
  it('tushumning > 15 % i turargohdan — zaif tomon, pul oqibati bilan; kam boʻlsa — yoʻq', () => {
    const E = { mRev: 0.14, priceBreak: 21, costBreak: 17, peak: 1e11, peakEscrow: 1e11, escrowOn: false, T: 1e12, cls: 'Komfort', clsId: 'komfort' as const, complete: true };
    const w = swot({ siteHa: 9, econ: { ...E, park: { share: 0.34, sold: 50 } } }), ok = swot({ siteHa: 9, econ: { ...E, park: { share: 0.08, sold: 50 } } });
    const it0 = w.q.W.find(x => x.k === 'parkrev')!;
    expect(it0).toBeTruthy(); expect(swotText(it0, id)).toBe('Turargoh tushumi — tushumning 34 % i (sotiladi deb olingan 50 %): natija joylar sotilishiga bogʻliq');
    expect(w.issues.some(x => x.k === 'parkrev')).toBe(true);
    expect(ok.q.W.some(x => x.k === 'parkrev')).toBe(false);
  });
});

describe('SWOT: bozor maʼlumoti faqat Toshkent shahri uchun (04.12, sinov 44)', () => {
  it('viloyatda — Toshkent bozori imkoniyat sifatida berilmaydi, tahdid sifatida yoziladi', () => {
    const E = { mRev: 0.14, priceBreak: 21, costBreak: 17, peak: 1e11, peakEscrow: 1e11, escrowOn: false, T: 1e12, cls: 'Komfort', clsId: 'komfort' as const, complete: true };
    const city = swot({ siteHa: 9, econ: E, market: 'city' }), reg = swot({ siteHa: 9, econ: E, market: 'region', missing: ['Yuza qizishi'] });
    expect(city.q.O.some(x => x.k === 'demand')).toBe(true);
    expect(reg.q.O.some(x => x.k === 'demand' || x.k === 'growth')).toBe(false);
    expect(reg.q.T.some(x => x.k === 'market')).toBe(true);
    expect(reg.missing).toEqual(['Yuza qizishi']);
  });
});
