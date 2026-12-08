import { describe, it, expect } from 'vitest';
import { blankProject, migrate } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { baseFloors, isMatBase } from '../../src/core/roof';
import { facadeFire } from '../../src/core/fasadfire';
import { facadeAreas, facadeCosts, facadeDelta, FAS0 } from '../../src/core/fasadnarx';
import { frame } from '../../src/core/geo';

/** 08.12 (egasi: «bir binoda ikki material»): pastki qavatlar (podium) — oʻz materiali */
const mk = (floors: number, o: Record<string, unknown> = {}) => {
  const d = blankProject('t') as any, fr = frame(d.origin);
  d.buildings = [{ id: 'b1', footprint: [[0, 0], [30, 0], [30, 12], [0, 12]].map(p => fr.toGeo(p as [number, number])), floors, nonRes: 0, use: 'turar', ...o }];
  return d;
};

describe('pastki qavatlar materiali (asos)', () => {
  it('qavatlar soni: sukut — noturar qavatlar yoki 1; qoʻlda — 1 … qavatlar − 1; 1 qavatli binoda yoʻq', () => {
    expect(baseFloors({ floors: 9 })).toBe(0);
    expect(baseFloors({ floors: 9, base: { mat: 'tosh' } })).toBe(1);
    expect(baseFloors({ floors: 9, nonRes: 2, base: { mat: 'tosh' } })).toBe(2);
    expect(baseFloors({ floors: 9, base: { mat: 'tosh', f: 3 } })).toBe(3);
    expect(baseFloors({ floors: 3, base: { mat: 'tosh', f: 6 } })).toBe(2);
    expect(baseFloors({ floors: 1, base: { mat: 'tosh' } })).toBe(0);
    expect(isMatBase({ mat: 'ganch' })).toBe(false); expect(isMatBase({ mat: 'tosh', f: 9 })).toBe(false);
  });

  it('saqlash (migrate) va buyruq: oʻrnatish, qavatlar, olib tashlash', () => {
    const d = mk(9);
    const d1 = apply(d, { type: 'styleBuildings', ids: ['b1'], base: { mat: 'tosh', f: 2 } });
    expect(d1.buildings[0].base).toEqual({ mat: 'tosh', f: 2 });
    expect(migrate(JSON.parse(JSON.stringify(d1))).buildings[0].base).toEqual({ mat: 'tosh', f: 2 });
    expect(migrate({ ...JSON.parse(JSON.stringify(d1)), buildings: [{ ...d1.buildings[0], base: { mat: 'ganch' } }] }).buildings[0].base).toBeUndefined();
    const d2 = apply(d1, { type: 'styleBuildings', ids: ['b1'], base: null });
    expect(d2.buildings[0].base).toBeUndefined();
    expect(apply(d1, { type: 'styleBuildings', ids: ['b1'], mat: 'kompozit' }).buildings[0].base).toEqual({ mat: 'tosh', f: 2 });   // tana almashsa asos qoladi
  });

  it('yongʻin (6.191): ikkala qismdan yomonrogʻi', () => {
    const tall = 12;
    expect(facadeFire(mk(tall)).map(r => r.status)).toEqual(['pass']);
    expect(facadeFire(mk(tall, { base: { mat: 'yogoch' } })).map(r => r.status)).toEqual(['fail']);
    expect(facadeFire(mk(tall, { mat: 'gisht', base: { mat: 'kompozit' } })).map(r => r.status)).toEqual(['fail']);   // 28 m+: FR (YO1) ham taqiq
    expect(facadeFire(mk(5, { base: { mat: 'kompozit' } })).map(r => r.status)).toEqual(['review']);
  });

  it('fasad yuzasi: asos qismi — pastki qavatlar balandligi × perimetr; smetada faqat tanlangan qism farqi', () => {
    const d = mk(9, { base: { mat: 'gisht', f: 2 } }), [a] = facadeAreas(d), fh = d.settings.floorHeight;
    expect(a.baseGross).toBeCloseTo(84 * 2 * fh, -1);
    expect(a.baseOpaque).toBeLessThan(a.baseGross); expect(a.baseOpaque).toBeGreaterThan(0.5 * a.baseGross);
    const [c] = facadeCosts(d);
    expect(c.zones.map(z => z.z)).toEqual(['tana', 'asos']);
    expect(c.zones[0].dLo).toBe(0);                                   // tana tanlanmagan — farqsiz
    expect(c.dLo).toBeCloseTo(a.baseOpaque * (FAS0.gisht!.lo - FAS0.keramogranit!.hi!), -3);   // oraliq: pastki chegara — asosning yuqori narxidan
    const fd = facadeDelta(d)!;
    expect(fd.src).toContain('pastki qavatlar'); expect(fd.t).toBe('M');
    expect(facadeDelta(mk(9))).toBeNull();
    expect(facadeDelta(mk(9, { base: { mat: 'metall' } }))!.lo).toBeNull();   // narxsiz — «toʻliq emas»
  });
});
