import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { facadeAreas, facadeCosts, FAS0, FAS_BASE } from '../../src/core/fasadnarx';
import { MATS } from '../../src/core/roof';
import { blankProject } from '../../src/core/doc';
import { frame } from '../../src/core/geo';

const load = (nm: string) => importJSON(fs.readFileSync(new URL(`../fixtures/etalon/${nm}.archemistry.json`, import.meta.url), 'utf8'), () => nm);

describe('fasad maydoni va narxi (08.12)', () => {
  it('narx kitobi: faqat roʻyxatdagi materiallar; pastki ≤ yuqori; manba va sana bor', () => {
    for (const [m, p] of Object.entries(FAS0)) {
      expect(MATS.some(x => x.id === m)).toBe(true);
      expect(p!.lo).toBeGreaterThan(0); if (p!.hi != null) expect(p!.hi).toBeGreaterThanOrEqual(p!.lo);
      expect(p!.src.length).toBeGreaterThan(5); expect(p!.date).toMatch(/^\d{4}-\d{2}$/);
    }
    expect(FAS0[FAS_BASE]?.mark).toBe('M');
    expect(FAS0.metall).toBeUndefined(); expect(FAS0.tosh).toBeUndefined();   // manba topilmagan — raqam oʻylab topilmaydi
  });

  it('toʻgʻri burchakli bino: yalpi yuza = perimetr × balandlik; parapet qoʻshiladi; derazalar ayiriladi', () => {
    const d = blankProject('t') as any;
    const fr = frame(d.origin), ring = [[0, 0], [30, 0], [30, 12], [0, 12]].map(p => fr.toGeo(p as [number, number]));
    d.buildings = [{ id: 'b1', footprint: ring, floors: 9, nonRes: 0, use: 'turar' }];
    const [a] = facadeAreas(d), h = 9 * d.settings.floorHeight;
    expect(a.gross).toBeCloseTo(84 * h, -1);
    expect(a.glass).toBeGreaterThan(0.1 * a.gross); expect(a.glass).toBeLessThan(0.4 * a.gross);
    d.buildings[0].parapet = 1.2;
    expect(facadeAreas(d)[0].gross).toBeCloseTo(84 * (h + 1.2), -1);
  });

  it('tutash devor (qoʻshni bino) yalpi yuzaga kirmaydi', () => {
    const d = blankProject('t') as any;
    const fr = frame(d.origin), R = (x0: number) => [[x0, 0], [x0 + 20, 0], [x0 + 20, 12], [x0, 12]].map(p => fr.toGeo(p as [number, number]));
    d.buildings = [{ id: 'a', footprint: R(0), floors: 5, nonRes: 0, use: 'turar' }];
    const g1 = facadeAreas(d)[0].gross;
    d.buildings.push({ id: 'b', footprint: R(20), floors: 5, nonRes: 0, use: 'turar' });
    const g2 = facadeAreas(d)[0].gross, h = 5 * d.settings.floorHeight;
    expect(g1 - g2).toBeCloseTo(12 * h, -1);
  });

  it('etalon-yt: fasad / yalpi maydon — mantiqiy oraliqda; asos materialida farq 0; tanlanmagan bino — farqsiz', () => {
    const doc = load('etalon-yt'), A = facadeAreas(doc);
    const g = A.reduce((t, a) => t + a.gross, 0), gl = A.reduce((t, a) => t + a.glass, 0);
    expect(g).toBeGreaterThan(40_000); expect(g).toBeLessThan(90_000);
    expect(gl / g).toBeGreaterThan(0.15); expect(gl / g).toBeLessThan(0.45);
    expect(facadeCosts(doc).every(c => c.dLo === 0 && c.dHi === 0 && !c.chosen)).toBe(true);   // etalon binolarida material tanlanmagan
    const ker = facadeCosts({ ...doc, buildings: doc.buildings.map(b => ({ ...b, mat: 'keramogranit' as const })) });
    expect(ker.every(c => Math.abs(c.dLo!) < 1 && Math.abs(c.dHi!) < 1)).toBe(true);
    const sv = facadeCosts({ ...doc, buildings: doc.buildings.map(b => ({ ...b, mat: 'suvoq' as const })) });
    expect(sv.every(c => c.dLo! <= c.dHi! && c.dHi! < 0)).toBe(true);
    const mt = facadeCosts({ ...doc, buildings: doc.buildings.map(b => ({ ...b, mat: 'metall' as const })) });
    expect(mt.every(c => c.lo === null && c.dLo === null)).toBe(true);
    const own = facadeCosts({ ...doc, buildings: doc.buildings.map(b => ({ ...b, mat: 'metall' as const })) }, { metall: 1_000_000 });
    expect(own.every(c => c.lo! > 0 && c.mark === 'M')).toBe(true);
  });

  it('vitraj: butun yuza, oddiy derazalar narxi ayiriladi', () => {
    const doc = load('sintetik-4bino');
    const [c] = facadeCosts({ ...doc, buildings: doc.buildings.map(b => ({ ...b, mat: 'shisha' as const })) });
    expect(c.lo).toBeCloseTo(c.area.gross * FAS0.shisha!.lo, -3);
    expect(c.dLo!).toBeLessThan(c.lo!);
  });
});

import { derive } from '../../src/core/derive';
import { projectEstimate } from '../../src/core/cost';
import { sourcedShare } from '../../src/core/costsheet';
import { facadeDelta } from '../../src/core/fasadnarx';

describe('smetada fasad farqi (08.12, A varianti)', () => {
  const doc0 = load('sintetik-4bino');
  const est = (d: typeof doc0) => projectEstimate(d, derive(d), (d.settings as any).cost ?? {});
  it('material tanlanmagan — band yoʻq, smeta oʻzgarmaydi', () => {
    expect(est(doc0).lines.some(l => l.k === 'fasad_farq')).toBe(false);
    expect(facadeDelta(doc0)).toBeNull();
  });
  it('suvoq — manfiy farq, keramogranit — 0, smeta jami shuncha kamayadi; manbali ulush ≤ 1', () => {
    const E0 = est(doc0);
    const sv = { ...doc0, buildings: doc0.buildings.map(b => ({ ...b, mat: 'suvoq' as const })) }, E1 = est(sv), L = E1.lines.find(l => l.k === 'fasad_farq')!;
    expect(L).toBeTruthy(); expect(L.sum!.hi).toBeLessThan(0); expect(L.t).toBe('P');
    expect(E1.base.mid).toBeCloseTo(E0.base.mid + L.sum!.mid, -3);
    expect(sourcedShare(E1)).toBeLessThanOrEqual(1);
    const kg = { ...doc0, buildings: doc0.buildings.map(b => ({ ...b, mat: 'keramogranit' as const })) }, L2 = est(kg).lines.find(l => l.k === 'fasad_farq')!;
    expect(Math.abs(L2.sum!.mid)).toBeLessThan(1); expect(L2.t).toBe('M');
  }, 60_000);
  it('narxi topilmagan material — band narxsiz, smeta «toʻliq emas»', () => {
    const mt = { ...doc0, buildings: doc0.buildings.map((b, i) => (i ? b : { ...b, mat: 'metall' as const })) }, E = est(mt), L = E.lines.find(l => l.k === 'fasad_farq')!;
    expect(L.sum).toBeNull(); expect(E.complete).toBe(false);
  }, 60_000);
});
