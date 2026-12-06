import { describe, it, expect } from 'vitest';
import { marketSale, PLACES, CITY_AVG, NEW_BUILD_UP } from '../../src/core/market';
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
    for (const p of PLACES) expect(DEMO.rows.some(r => r.code === p.code)).toBe(true);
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
