import { describe, it, expect } from 'vitest';
import { blankProject, migrate } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { roofFence, fenceH, exploited } from '../../src/core/tomtosiq';
import { RULES } from '../../src/norms/rules';

/** 07.12 (egasi: «parapet 1,2 kam, unga yana qoʻshish kerak»): ShNQ 2.03.10-24, 65, 66, 68, 351–353; ShNQ 2.08.01-24, 180 */
const fp: [number, number][] = [[69.2, 41.3], [69.2002, 41.3], [69.2002, 41.3001], [69.2, 41.3001]];
const B = (id: string, floors: number, o: Record<string, unknown> = {}) => ({ id, footprint: fp, floors, nonRes: 0, use: 'turar', ...o }) as any;
const rule = RULES.find(r => r.id === 'tom-tosiq-65')!;

describe('tom toʻsigʻi', () => {
  it('jami balandlik = parapet + panjara; foydalaniladigan — terrasa yoki intensiv yashil', () => {
    expect(fenceH({ parapet: 0.6, rail: { t: 'metall', h: 0.6 } })).toBe(1.2);
    expect(fenceH({})).toBe(0);
    expect(exploited({ roofUse: { terr: 0.3 } })).toBe(true);
    expect(exploited({ roofUse: { green: 1 } })).toBe(false);
    expect(exploited({ roofUse: { green: 1, gt: 'intensiv' } })).toBe(true);
  });
  it('holatlar: foydalaniladigan < 1,2 — mos emas; 3+ qavat tom perimetri < 0,6 — anker bilan (koʻrib chiqish); past uy — talab yoʻq', () => {
    const doc = { ...blankProject(), buildings: [
      B('terr-06', 9, { roofUse: { terr: 0.5, pv: 0.5 }, parapet: 0.6 }), B('terr-12', 9, { roofUse: { terr: 0.5 }, parapet: 0.6, rail: { t: 'shisha', h: 0.6 } }),
      B('oddiy-0', 9), B('oddiy-06', 9, { parapet: 0.6 }), B('past', 2), B('qiya', 5, { roof: 'ikki' }), B('maktab-past', 2, { use: 'maktab' }),
    ] };
    const st = Object.fromEntries(roofFence(doc).map(r => [r.id, r.status]));
    expect(st).toEqual({ 'terr-06': 'fail', 'terr-12': 'pass', 'oddiy-0': 'review', 'oddiy-06': 'pass', past: 'na', qiya: 'review', 'maktab-past': 'na' });
    const r = rule.evaluate({} as any, doc);
    expect(r).toMatchObject({ status: 'fail', value: 3 });
    expect(r.fix?.id).toBe('parapet');
    expect(rule.evaluate({} as any, { ...blankProject(), buildings: [B('p', 2)] }).status).toBe('na');
  });
  it('buyruq va fayl: panjara saqlanadi, notoʻgʻrisi tashlanadi; 3 m gacha parapet', () => {
    let d = { ...blankProject(), buildings: [B('a', 9)] } as any;
    d = apply(d, { type: 'styleBuildings', ids: ['a'], parapet: 1.8, rail: { t: 'tor', h: 3 } });
    expect(d.buildings[0]).toMatchObject({ parapet: 1.8, rail: { t: 'tor', h: 3 } });
    d = apply(d, { type: 'styleBuildings', ids: ['a'], rail: null });
    expect(d.buildings[0].rail).toBeUndefined();
    const m = migrate({ ...d, buildings: [B('x', 9, { parapet: 2.4, rail: { t: 'metall', h: 0.6 } }), B('y', 9, { rail: { t: 'beton', h: 1 } }), B('z', 9, { rail: { t: 'tor', h: 9 } })] });
    expect(m.buildings.map(b => [b.parapet, b.rail?.t])).toEqual([[2.4, 'metall'], [undefined, undefined], [undefined, undefined]]);
  });
});
