import { describe, it, expect } from 'vitest';
import { normRoofUse, roofUseOf, packRoofUse, shapeOf } from '../../src/core/roof';
import { blankProject, migrate } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { roofCover, COVER_PRESETS } from '../../src/ui/facadeui';

/** 07.12 (egasi, T3): tom shakli va qoplamasi alohida; qoplama — boʻsh qismdagi ulushlar */
const fp: [number, number][] = [[69.2, 41.3], [69.2002, 41.3], [69.2002, 41.3001], [69.2, 41.3001]];
describe('tom qoplamasi ulushlari', () => {
  it('ulushlar 0–1, yigʻindi ≤ 1; qiya tomda yashil va terrasa yoʻq (268-band)', () => {
    expect(normRoofUse({ pv: 0.8, green: 0.8 }, true)).toMatchObject({ pv: 0.5, green: 0.5, terr: 0 });
    expect(normRoofUse({ pv: 0.6, green: 0.4, terr: 0.3 }, false)).toMatchObject({ pv: 0.6, green: 0, terr: 0 });
    expect(normRoofUse({ pv: -1, green: 2 }, true)).toMatchObject({ pv: 0, green: 1 });
    expect(packRoofUse(normRoofUse({}, true))).toBeUndefined();
  });
  it('eski «quyosh» / «yashil» qiymatlari oʻqiladi va faylda shaklga koʻchadi', () => {
    expect(roofUseOf({ roof: 'quyosh' })).toMatchObject({ pv: 1, green: 0 });
    expect(roofUseOf({ roof: 'yashil' })).toMatchObject({ pv: 0, green: 1 });
    expect(shapeOf('quyosh')).toBe('tekis');
    const d = migrate({ ...blankProject(), buildings: [
      { id: 'a', footprint: fp, floors: 9, nonRes: 0, use: 'turar', roof: 'yashil' },
      { id: 'b', footprint: fp, floors: 9, nonRes: 0, use: 'turar', roof: 'ikki', roofUse: { pv: 0.7, green: 0.3 } },
      { id: 'c', footprint: fp, floors: 9, nonRes: 0, use: 'turar' },
    ] });
    expect(d.buildings[0]).toMatchObject({ roof: 'tekis', roofUse: { green: 1 } });
    expect(d.buildings[1]).toMatchObject({ roof: 'ikki', roofUse: { pv: 0.7 } });
    expect(d.buildings[1].roofUse?.green).toBeUndefined();
    expect(d.buildings[2].roof).toBeUndefined();
  });
  it('buyruq: shakl almashsa qoplama qoladi (qiya — faqat quyosh); andozalar', () => {
    let d = { ...blankProject(), buildings: [{ id: 'a', footprint: fp, floors: 9, nonRes: 0, use: 'turar' as const }] } as any;
    d = apply(d, { type: 'styleBuildings', ids: ['a'], roofUse: { pv: 0.5, green: 0.5 } });
    expect(roofCover(d.buildings[0])).toBe('biosolar');
    d = apply(d, { type: 'styleBuildings', ids: ['a'], roof: 'ikki' });
    expect(d.buildings[0]).toMatchObject({ roof: 'ikki', roofUse: { pv: 0.5 } });
    expect(roofCover(d.buildings[0])).toBe('boshqa');
    d = apply(d, { type: 'styleBuildings', ids: ['a'], roof: 'tekis', roofUse: COVER_PRESETS.find(c => c.id === 'terrasa')!.use });
    expect(roofCover(d.buildings[0])).toBe('terrasa');
    d = apply(d, { type: 'styleBuildings', ids: ['a'], roofUse: null });
    expect(d.buildings[0].roofUse).toBeUndefined();
    expect(roofCover(d.buildings[0])).toBe('oddiy');
  });
});
