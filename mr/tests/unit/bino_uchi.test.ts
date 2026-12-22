// 22.12 (egasi, L7 varaqlari: «bino uchi rejasiz qolmasin»): yoʻlak bino uchigacha uzayadi, uchda fasaddan fasadgacha oʻtma kvartira
import { describe, it, expect } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { planApartments, clearAptCaches } from '../../src/core/apartments';
import { sectionChecks, sectionPlan } from '../../src/core/floorplan';

type Box = [number, number, number, number];
const ringOf = ([x0, y0, x1, y1]: Box): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** birinchi bino — tekshiriladigani, qolganlari — tutash qoʻshnilar */
function plan(floors: number, first: Box, ...nb: Box[]) {
  const doc: Project = blankProject('b'); doc.origin = [69.44106, 41.291]; doc.settings.aptMix = [45, 35, 15, 5] as never;
  const fr = frame(doc.origin);
  doc.buildings = [first, ...nb].map((r, k) => ({ id: k ? `n${k}` : 'B', footprint: ringOf(r).map(p => fr.toGeo(p as never)), floors, nonRes: 1, use: 'turar' })) as never;
  clearAptCaches();
  const p = planApartments(doc).find(q => q.bid === 'B')!, P = sectionPlan(p)!;
  const parts = [...P.apts.map(a => a.ring), ...P.sections.flatMap(s => [...s.mop, ...s.stairs, ...s.lifts]), ...P.rooms.map(r => r.ring)];
  return { P, n: P.apts.length, drop: P.chainDrop ?? 0, ext: P.chainExt ?? 0, full: parts.reduce((t, r) => t + Math.abs(area(r)), 0) / area(ringOf(first)), bad: sectionChecks(p, doc.settings.floorHeight ?? 3).filter(c => c.ok === false).map(c => c.id) };
}
describe('bino uchi rejasiz qolmaydi (egasi, L7)', () => {
  it('34,5 × 15 m, 12 qavat, ikki uchida qoʻshni (Olmaota): zina eshigi zina katagining istalgan joyida — butun seksiya rejalanadi', () => {
    const c = plan(12, [0, 0, 34.5, 15], [-24, 0, 0, 15], [34.5, 0, 58.5, 15]);
    expect(c.drop).toBe(0); expect(c.ext).toBe(0); expect(c.full).toBeGreaterThan(0.97); expect(c.bad).toEqual([]);
  });
});
