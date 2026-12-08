/**
 * 08.12 (B3): yer toʻlovi sukuti — Toshkent shahri yer auksionlari oʻrtachasi × uchastka maydoni (P).
 * Manba: Toshkent shahar hokimligi (anhor.uz soʻroviga, 2026) — 2024 – 01.08.2026: 967 uchastka, 204,1 ga, 4,951 trln soʻm;
 * 1 sotix oʻrtacha boshlangʻich $15 737, yakuniy $20 215 (12 000 soʻm/$). Toshkent shahridan tashqarida — sukut yoʻq.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { projectEstimate, feasQuantities } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { marketLand, LAND_TASH, YT_CODE } from '../../src/core/market';

const mu = () => importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8'), () => 't');

describe('yer toʻlovi sukuti (B3)', () => {
  it('1 m² narxi: yakuniy 2 425 800, boshlangʻich 1 888 440 soʻm; auksion jami bilan mos (4,951 trln ÷ 204,1 ga)', () => {
    expect(LAND_TASH.v).toBe(2_425_800); expect(LAND_TASH.lo).toBe(1_888_440);
    expect(Math.abs(4.951e12 / 2.041e6 - LAND_TASH.v) / LAND_TASH.v).toBeLessThan(0.001);
  });

  it('joy: Toshkent shahri va tumanlari — bor; Yangi Toshkent, viloyat — yoʻq; tanlangan joy tumandan ustun', () => {
    for (const c of ['1726', '1726269', '1726287']) expect(marketLand(c)?.perM2).toBe(LAND_TASH.v);
    expect(marketLand(undefined)?.t).toBe('P');
    expect(marketLand('1703')).toBeNull(); expect(marketLand('1727')).toBeNull();
    expect(marketLand('1726', YT_CODE)).toBeNull();
    expect(marketLand('1703', '1726266')?.perM2).toBe(LAND_TASH.v);
    expect(marketLand('1726')!.src).toContain('967 uchastka');
  });

  it('Mirzo Ulugʻbek etaloni: yer = 2,43 mln × 5,78 ga; foyda yerdan keyin, oraliq — boshlangʻich narx bilan', () => {
    const doc = mu(), D = derive(doc), set = doc.settings.cost ?? {}, e = projectEstimate(doc, D, set, {}), q = feasQuantities(doc, D);
    expect(e.land).toBeTruthy();
    expect(e.land!.v).toBe(Math.round(LAND_TASH.v * D.siteHa * 1e4)); expect(e.land!.lo).toBe(Math.round(LAND_TASH.lo * D.siteHa * 1e4));
    const f = feasibility(e, q, {});
    expect(f.landSample).toBe(true); expect(f.land).toBe(e.land!.v);
    expect(f.F!.mid).toBeCloseTo(f.F0.mid - e.land!.v, 0); expect(f.F!.lo).toBeCloseTo(f.F0.lo - e.land!.v, 0); expect(f.F!.hi).toBeCloseTo(f.F0.hi - e.land!.lo, 0);
    expect(f.mRev!).toBeCloseTo(f.F!.mid / f.T.mid, 6);
    expect(f.trust.items.find(x => x.k === 'land')).toMatchObject({ ok: false, t: 'Yer toʻlovi — namuna: Toshkent auksionlari oʻrtachasi (P)' });
    // oʻz qiymati sukutdan ustun: 0 — toʻlov yoʻq (yer bor), boshqa son — kiritilgan
    const f0 = feasibility(e, q, { land: 0 });
    expect(f0.landSample).toBe(false); expect(f0.land).toBe(0); expect(f0.F!.mid).toBeCloseTo(f0.F0.mid, 0);
    expect(f0.trust.items.find(x => x.k === 'land')?.ok).toBe(true);
    const f5 = feasibility(e, q, { land: 5e10 });
    expect(f5.landSample).toBe(false); expect(f5.F!.hi).toBeCloseTo(f5.F0.hi - 5e10, 0);
  }, 120_000);

  it('Toshkent shahridan tashqarida — sukut yoʻq: natija yersiz foyda (oldingidek)', () => {
    const doc = mu(); doc.settings = { ...doc.settings, district: '1703' };
    const D = derive(doc), e = projectEstimate(doc, D, doc.settings.cost ?? {}, {}), f = feasibility(e, feasQuantities(doc, D), {});
    expect(e.land).toBeNull(); expect(f.land).toBeNull(); expect(f.F).toBeNull(); expect(f.landSample).toBe(false);
  }, 120_000);
});
