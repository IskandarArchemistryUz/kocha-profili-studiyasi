import { describe, it, expect } from 'vitest';
import { marketSale, marketCom, PLACES, CITY_AVG, NEW_BUILD_UP, YT_CODE, COM_D, COM_CITY_AVG, COM_RATIO, COM_AT } from '../../src/core/market';
import { CLASS0, estimate } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { DEMO } from '../../src/core/demography';

/** 06.12 (B5, E5): sotuv narxi joyga qarab — Ommaviy baholash markazi tuman / shahar oʻrtachasi (M), yangi uy oraligʻi (P) */
describe('marketSale', () => {
  it('Toshkent shahri, tuman tanlanmagan — CMWP sinf narxi oʻzgarishsiz (etalon shu)', () => {
    for (const c of ['ekonom', 'komfort', 'biznes', 'premium'] as const) expect(marketSale(c, '1726')).toEqual({ range: CLASS0[c].sale, place: null, kind: 'city' });
    expect(marketSale('komfort', undefined).kind).toBe('city');
  });
  it('12 tuman kodi stat.uz bilan mos; shahar oʻrtachasi tumanlar oʻrtachasiga yaqin', () => {
    const t = PLACES.filter(p => p.code.startsWith('1726'));
    expect(t).toHaveLength(12);
    for (const p of PLACES) if (p.code !== YT_CODE) expect(DEMO.rows.some(r => r.code === p.code)).toBe(true);
    expect(Math.abs(t.reduce((s, p) => s + p.d, 0) / 12 - CITY_AVG)).toBeLessThan(0.2);
  });
  it('komfort = [d; 1,2 d] (M); Yangihayot 11,0–13,2 — Yangi Toshkent «Sharq bahori» 10,9–13,9 bilan mos', () => {
    const m = marketSale('komfort', '1726292');
    expect(m).toMatchObject({ place: 'Yangihayot tumani', kind: 'district' });
    expect(m.range).toMatchObject({ lo: 11_000_000, hi: 13_200_000, t: 'M' });
    expect(marketSale('komfort', '1726277').range!.lo).toBe(25_300_000);
    expect(NEW_BUILD_UP).toBe(0.2);
  });
  it('ekonom — sinf nisbati; biznes/premium Toshkentda — CMWP; boshqa shaharda — komfort × nisbat (P)', () => {
    const k = CLASS0.komfort.sale!, e = CLASS0.ekonom.sale!, r = ((e.lo + e.hi) / 2) / ((k.lo + k.hi) / 2);
    expect(marketSale('ekonom', '1726292').range!.lo).toBe(Math.round(11e6 * r / 1e4) * 1e4);
    expect(marketSale('ekonom', '1726292').range!.t).toBe('P');
    expect(marketSale('biznes', '1726292').range).toBe(CLASS0.biznes.sale);
    const sb = marketSale('biznes', '1718401').range!;
    expect(sb.lo).toBeGreaterThan(11.8e6); expect(sb.t).toBe('P');
  });
  it('maʼlumoti yoʻq tuman — viloyat markazi (P); viloyat ham yoʻq — narx yoʻq', () => {
    const q = marketSale('komfort', '1710999');
    expect(q).toMatchObject({ place: 'Qarshi shahri', kind: 'region' }); expect(q.range).toMatchObject({ lo: 6_400_000, t: 'P' });
    expect(q.range!.src).toContain('viloyat markazi');
    expect(marketSale('komfort', '1703201')).toEqual({ range: null, place: null, kind: 'none' });
  });
  it('estimate → feasibility: tushum tuman narxidan, belgi va manba bilan; narx yoʻq — «toʻliq emas»', () => {
    const E = estimate([{ k: 'bino_monolit', q: 10_000 }], {}, 12_000, undefined, marketSale('komfort', '1726292'));
    const f = feasibility(E, { res: 10_000, com: 0, park: 0 }, { salesPct: 0 }), r = f.rev[0];
    expect(r.p).toEqual({ lo: 11e6, mid: 12.1e6, hi: 13.2e6 }); expect(r.t).toBe('M'); expect(r.src).toContain('Yangihayot'); expect(f.salePlace).toBe('Yangihayot tumani');
    const N = estimate([{ k: 'bino_monolit', q: 10_000 }], {}, 12_000, undefined, marketSale('komfort', '1703201'));
    const g = feasibility(N, { res: 10_000, com: 0, park: 0 }, { salesPct: 0 });
    expect(g.rev[0].sum).toBeNull(); expect(g.complete).toBe(false);
    expect(feasibility(N, { res: 10_000, com: 0, park: 0 }, { salesPct: 0, saleRes: 9e6 }).rev[0].t).toBe('F');
  });
});

describe('10.12: Toshkent tumani (viloyat) — oʻz narxi, viloyat medianasi emas', () => {
  it('komfort 12,4–13,6 mln (OLX Keles, P); tijorat — × 0,97', () => {
    const m = marketSale('komfort', '1727265');
    expect(m).toMatchObject({ place: 'Toshkent tumani', kind: 'district' });
    expect(m.range).toMatchObject({ lo: 12_400_000, hi: 13_600_000, t: 'P', at: '2026-12' }); expect(m.range!.src).toContain('Keles');
    expect(marketCom('1727265').range!.lo).toBeCloseTo(12_400_000 * COM_RATIO, -4);
    expect(marketSale('komfort', '1727999')).toMatchObject({ place: 'Angren shahri', kind: 'region' });
  });
});

describe('07.12: Yangi Toshkent (alohida shahar, stat.uz kodi yoʻq) va qoʻlda tanlangan joy', () => {
  it('Yangi Toshkent: komfort 10,9–13,9 mln (bitta loyiha eʼloni, P); biznes — komfort × sinf nisbati (Toshkent CMWP emas)', () => {
    const m = marketSale('komfort', '1726', YT_CODE);
    expect(m).toMatchObject({ place: 'Yangi Toshkent', kind: 'district' });
    expect(m.range).toMatchObject({ lo: 10_900_000, hi: 13_900_000, t: 'P', at: '2026-11' }); expect(m.range!.src).toContain('Sharq bahori');
    const b = marketSale('biznes', '1726', YT_CODE).range!;
    expect(b.t).toBe('P'); expect(b).not.toBe(CLASS0.biznes.sale); expect(b.lo).toBeGreaterThan(10_900_000);
  });
  it('qoʻlda tanlangan joy loyiha tumanidan ustun; nomaʼlum kod — eʼtiborsiz (tumandan)', () => {
    expect(marketSale('komfort', '1726292', '1726277').place).toBe('Shayxontohur tumani');
    expect(marketSale('komfort', '1726292', 'yoq-joy').place).toBe('Yangihayot tumani');
  });
});

/** 07.12 (S4): tijorat (noturar) sotuv narxi — Ommaviy baholash markazi, noturar obyektlar, 01.07.2026 (spot.uz, 04.07.2026) */
describe('marketCom', () => {
  const r4 = (v: number) => Math.round(v / 1e4) * 1e4;
  it('manba raqamlari: shahar 16,0 mln; 8 tuman; nisbat 16 ÷ 16,5', () => {
    expect(COM_CITY_AVG).toBe(16); expect(COM_RATIO).toBeCloseTo(16 / 16.5, 9); expect(COM_AT).toBe('2026-07');
    expect(COM_D).toEqual({ '1726269': 24.4, '1726273': 23.0, '1726287': 18.6, '1726277': 18.6, '1726266': 18.6, '1726283': 9.9, '1726292': 9.8, '1726264': 8.3 });
    for (const c of Object.keys(COM_D)) expect(PLACES.some(p => p.code === c)).toBe(true);   // kodlar turar joy jadvali bilan bir xil
  });
  it('tumanning oʻz noturar narxi (M): [d; 1,2 d] — Yangihayot 9,8 → 9,8–11,76', () => {
    const m = marketCom('1726292');
    expect(m.place).toBe('Yangihayot tumani'); expect(m.range).toMatchObject({ lo: 9_800_000, hi: r4(9.8 * 1.2 * 1e6), t: 'M', at: '2026-07' });
    expect(m.range!.src).toContain('noturar oʻrtacha 9,8 mln');
  });
  it('noturar eʼlon qilinmagan tuman (Chilonzor) — turar joy oraligʻi × 0,97 (P)', () => {
    const m = marketCom('1726294');
    expect(m.range).toMatchObject({ lo: r4(16.7 * COM_RATIO * 1e6), hi: r4(16.7 * (1 + NEW_BUILD_UP) * COM_RATIO * 1e6), t: 'P' });
    expect(m.range!.src).toContain('noturar narxi eʼlon qilinmagan');
  });
  it('tuman tanlanmagan Toshkent shahri — komfort yangi uy narxi × 0,97 (P, ehtiyotkor; shahar noturar oʻrtachasi emas)', () => {
    const k = CLASS0.komfort.sale!, m = marketCom(undefined);
    expect(m).toMatchObject({ place: null, range: { lo: r4(k.lo * COM_RATIO), hi: r4(k.hi * COM_RATIO), t: 'P' } });
    expect(marketCom('1726')).toEqual(m);
  });
  it('Yangi Toshkent — «Sharq bahori» oraligʻi × 0,97 (P); qoʻlda tanlangan joy ustun', () => {
    const m = marketCom('1726', YT_CODE);
    expect(m).toMatchObject({ place: 'Yangi Toshkent', range: { lo: r4(10.9 * COM_RATIO * 1e6), hi: r4(13.9 * COM_RATIO * 1e6), t: 'P' } });
    expect(marketCom('1726292', '1726269').range!.lo).toBe(24_400_000);
  });
  it('viloyat: shahar — turar joy × 0,97 (P); tuman maʼlumoti yoʻq — viloyat markazi; viloyat ham yoʻq — null', () => {
    expect(marketCom('1718401').range).toMatchObject({ lo: r4(11.8 * COM_RATIO * 1e6), t: 'P' });
    expect(marketCom('1710999')).toMatchObject({ place: 'Qarshi shahri' });
    expect(marketCom('1703201')).toEqual({ range: null, place: null });
  });
  it('sinfga bogʻliq emas; estimate → feasibility tijorat qatori shu narxda', () => {
    const E = estimate([{ k: 'bino_monolit', q: 10_000 }], { cls: 'biznes' }, 12_000, undefined, marketSale('biznes', '1726292'), new Date(), marketCom('1726292').range);
    expect(E.saleCom!.lo).toBe(9_800_000); expect(E.saleComT).toBe('M');
    const c = feasibility(E, { res: 10_000, com: 500, park: 0 }).rev.find(r => r.k === 'com')!;
    expect(c.sum!.lo).toBe(9_800_000 * 500); expect(c.src).toContain('Yangihayot');
  });
});
