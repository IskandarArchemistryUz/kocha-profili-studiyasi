import { describe, it, expect } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { planApartments } from '../../src/core/apartments';
import { sectionChecks } from '../../src/core/floorplan';

// oʻtkir L: birinchi qanot x boʻylab (a), ikkinchisi oʻtkir burchak bilan (b), eni w
const acuteL = (a: number, b: number, w: number, ang: number): XY[] => {
  const t = ang * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t);
  const e: XY = [b * ux, b * uy], ein: XY = [e[0] + w * uy, e[1] - w * ux], s = (w + w * ux) / uy, ic: XY = [w * uy + s * ux, w];
  return ([[0, 0], [a, 0], [a, w], ic, ein, e] as XY[]).map(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100] as XY);
};

describe('13.12 kichik oʻtkir L (egasi, 30–41-rasmlar)', () => {
  it('60° 27/27, 9 qavat: qanotlar uzaytiriladi, yangi generator, qoidalar buzilmaydi', () => {
    const doc = blankProject('otkir L'); doc.origin = [69.44106, 41.291]; doc.settings.aptMix = [20, 40, 30, 10] as never;
    const fr = frame(doc.origin), ring = acuteL(27, 27, 15, 60);
    doc.buildings = [{ id: 'B0', footprint: ring.map(p => fr.toGeo(p as never)), floors: 9, nonRes: 1, use: 'turar' }] as never;
    const plans = planApartments(doc); expect(plans.length).toBe(1);
    const P = plans[0].layout.plan!;
    expect(P.gridCuts).toBeTruthy();                                  // zanjir generatori (eski generatorga tushmaydi)
    expect(P.chainExt ?? 0).toBeGreaterThan(0);                       // bino uchi uzaytirildi (chainext — koʻrib chiqish)
    expect(Math.abs(area(P.extRing!))).toBeGreaterThan(Math.abs(area(ring)) + 100);
    expect(P.sections.length).toBe(1);
    expect(plans[0].layout.apts.length).toBeGreaterThanOrEqual(5);
    const bad = sectionChecks(plans[0], doc.settings.floorHeight ?? 3).filter(c => c.ok === false).map(c => c.id);
    expect(bad).toEqual([]);
  }, 60_000);
});
