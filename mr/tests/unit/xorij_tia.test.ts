/**
 * 09.12 (X1): xorijiy loyiha — Lab narx kitobi × k (Jahon banki ICP 2021 qurilish narxi darajasi, mamlakat ÷ Oʻzbekiston, P).
 * Egasi 08.12: «xorijda hech boʻlmaganda feasibility darajasida»; birinchi xorijiy etalon — Olmaota (X6).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { projectEstimate, intlBook, classBook } from '../../src/core/cost';
import { tia } from '../../src/core/tia';
import { feasibility } from '../../src/core/feas';
import { feasQuantities } from '../../src/core/cost';

const mu = () => importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8'), () => 't');
const at = (lng: number, lat: number) => { const d = mu(); return { ...d, origin: [lng, lat] as [number, number] }; };

describe('xorijda TIA — narx kitobi × ICP (X1)', () => {
  it('kitob: Qozogʻiston k ≈ 1,37 — har narx × k, belgi P, manba ICP bilan; koʻchirish kompensatsiyasi oʻzgarmaydi', () => {
    const b0 = classBook('komfort'), { book, intl } = intlBook(b0, 'KZ');
    expect(intl.k!).toBeCloseTo(47.45 / 34.61, 6); expect(intl.at).toBe('2021');
    const i0 = b0.findIndex(p => p.lo != null && p.k !== 'kochirish_komp');
    expect(book[i0].lo!).toBeCloseTo(b0[i0].lo! * intl.k!, 3); expect(book[i0].t).toBe('P'); expect(book[i0].src).toContain('ICP 2021');
    const kk = book.find(p => p.k === 'kochirish_komp'); if (kk) expect(kk).toEqual(b0.find(p => p.k === 'kochirish_komp'));
  });
  it('ICP da yoʻq mamlakat (Turkmaniston) — narxlar «—», oʻylab topilmaydi', () => {
    const { book, intl } = intlBook(classBook('komfort'), 'TM');
    expect(intl.k).toBeNull(); expect(book.filter(p => p.k !== 'kochirish_komp').every(p => p.lo == null && p.hi == null)).toBe(true);
  });
  it('loyiha: Olmaotaga koʻchirilgan etalon — xarajat ≈ Toshkentniki × 1,37; sotuv, tijorat, yer sukuti yoʻq', () => {
    const t0 = mu(), D0 = derive(t0), e0 = projectEstimate(t0, D0, t0.settings.cost ?? {}, {});
    const a = at(76.95, 43.24), D = derive(a), e = projectEstimate(a, D, a.settings.cost ?? {}, {});
    expect(e0.intl).toBeUndefined();
    expect(e.intl).toMatchObject({ country: 'KZ' });
    expect(e.sale).toBeNull(); expect(e.saleCom).toBeNull(); expect(e.land).toBeNull();
    expect(e.base.mid / e0.base.mid).toBeGreaterThan(1.3); expect(e.base.mid / e0.base.mid).toBeLessThan(1.45);
    const f = feasibility(e, feasQuantities(a, D), {});
    expect(f.T.mid).toBe(0);
    const t = tia(e, f); expect(t.lines.length).toBeGreaterThan(0); expect(t.X.mid).toBeCloseTo(f.X.mid, 0); expect(t.T.mid).toBe(0);
  }, 120_000);
  it('Zanzibar (sinov loyihasi) → Tanzaniya, k ≈ 2,07', () => {
    const z = at(39.19, -6.16), e = projectEstimate(z, derive(z), z.settings.cost ?? {}, {});
    expect(e.intl!.country).toBe('TZ'); expect(e.intl!.k!).toBeCloseTo(71.54 / 34.61, 6);
  }, 120_000);
});
