import { describe, it, expect } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { bLevels } from '../../src/core/levels';
import { facadeFire, fireOf } from '../../src/core/fasadfire';
import { RULES } from '../../src/norms/rules';

/** 07.12: ShNQ 2.01.02-04, 6.191-band (01/2-11, 18.03.2026) — fasad qoplamasining yonuvchanligi */
const fp: [number, number][] = [[69.2, 41.3], [69.2002, 41.3], [69.2002, 41.3001], [69.2, 41.3001]];
const B = (id: string, floors: number, o: Record<string, unknown> = {}) => ({ id, footprint: fp, floors, nonRes: 0, use: 'turar', ...o }) as any;
const rule = RULES.find(r => r.id === 'fasad-yongin-6191')!;

describe('fasad yonuvchanligi (6.191)', () => {
  it('material → taxminiy sinf; kompozit — yadroga koʻra', () => {
    expect(fireOf({})).toBe('NG');
    expect(fireOf({ mat: 'gisht' })).toBe('NG');
    expect(fireOf({ mat: 'yogoch' })).toBe('YO3');
    expect(fireOf({ mat: 'kompozit' })).toBe('YO1');              // sukut — FR
    expect(fireOf({ mat: 'kompozit', acp: 'pe' })).toBe('YO4');
    expect(fireOf({ mat: 'kompozit', acp: 'a2' })).toBe('NG');
  });
  it('28 m gacha: YO1 — sertifikat bilan; YO2–YO4 — taqiq. 28 m+ va maktab/MTM/poliklinika — faqat yonmaydigan', () => {
    const d0 = blankProject();
    expect(bLevels(d0.settings, B('x', 5)).top).toBeLessThan(28);
    expect(bLevels(d0.settings, B('x', 12)).top).toBeGreaterThanOrEqual(28);
    const doc = { ...d0, buildings: [
      B('past-fr', 5, { mat: 'kompozit' }), B('past-pe', 5, { mat: 'kompozit', acp: 'pe' }), B('past-yog', 5, { mat: 'yogoch' }), B('past-gisht', 5, { mat: 'gisht' }),
      B('baland-fr', 12, { mat: 'kompozit' }), B('baland-a2', 12, { mat: 'kompozit', acp: 'a2' }), B('baland-suvoq', 12),
      B('maktab-fr', 3, { mat: 'kompozit', use: 'maktab' }), B('mtm-suvoq', 2, { use: 'mtm' }),
    ] };
    const st = Object.fromEntries(facadeFire(doc).map(r => [r.id, r.status]));
    expect(st).toEqual({ 'past-fr': 'review', 'past-pe': 'fail', 'past-yog': 'fail', 'past-gisht': 'pass', 'baland-fr': 'fail', 'baland-a2': 'review', 'baland-suvoq': 'pass', 'maktab-fr': 'fail', 'mtm-suvoq': 'pass' });
    const r = rule.evaluate({} as any, doc);
    expect(r).toMatchObject({ status: 'fail', value: 4 });
    expect(r.where?.bids).toContain('maktab-fr');
    expect(rule.source).toMatchObject({ doc: 'ShNQ 2.01.02-04', clause: '6.191-band' });
  });
  it('hammasi yonmaydigan — mos; binosiz — tegishli emas', () => {
    const d0 = blankProject();
    expect(rule.evaluate({} as any, { ...d0, buildings: [B('a', 16, { mat: 'keramogranit' })] }).status).toBe('pass');
    expect(rule.evaluate({} as any, d0).status).toBe('na');
  });
});
