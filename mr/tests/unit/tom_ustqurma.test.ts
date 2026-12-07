import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { planApartments } from '../../src/core/apartments';
import { roofBoxes, roofBalance, ROOF_EDGE, ROOF_OTHER } from '../../src/core/tomust';
import { derive } from '../../src/core/derive';
import { frame, area } from '../../src/core/geo';
import { blankProject } from '../../src/core/doc';

/** 07.12 (T2, egasi: «tomda lift va zina shaxtasi chiqib turadi — joy egallaydi») */
const doc = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');

describe('tom ustqurmalari va balansi', () => {
  it('etalon-yt: har turar joy seksiyasida zina chiqishi va lift mashina xonasi — rejadagi koʻpburchaklardan', () => {
    const plans = planApartments(doc), bx = roofBoxes(doc, plans);
    const withPlan = plans.filter(p => p.layout.plan?.stairs.length).map(p => p.bid);
    expect(withPlan.length).toBeGreaterThan(10);
    for (const id of withPlan) expect(bx.some(x => x.bid === id && x.kind === 'zina'), id).toBe(true);
    expect(bx.every(x => x.h >= 2.5 && x.h <= 3 && area(x.ring) > 2)).toBe(true);
  }, 60_000);   // #884 dan keyin seksiya rejasi etalon-yt da ~8 s (birinchi chaqiruv; keyin — kesh)
  it('balans: boʻsh = tom − ustqurmalar − chekka − texnik; tutash seksiyalar orasidagi chet chekka zonaga kirmaydi', () => {
    const plans = planApartments(doc), bal = roofBalance(doc, plans);
    for (const r of bal) {
      expect(r.free).toBeCloseTo(Math.max(0, r.roof - r.boxes - r.edge - r.other), 6);
      if (r.boxes) { expect(r.free / r.roof).toBeGreaterThan(0.4); expect(r.free / r.roof).toBeLessThan(0.95); }
    }
    expect(bal.every(r => r.other <= r.roof * ROOF_OTHER + 1e-6)).toBe(true);
    expect(derive(doc).roofBal.length).toBe(doc.buildings.length);
  }, 60_000);
  it('alohida bino: chekka zona — butun perimetr × 1 m; yadro — 6 × 6 m (seksiya rejasi yoʻq)', () => {
    const p0 = blankProject(), fr = frame(p0.origin), r: [number, number][] = [[0, 0], [40, 0], [40, 20], [0, 20]];
    const d = { ...p0, buildings: [{ id: 'ofis', footprint: r.map(q => fr.toGeo(q)), floors: 6, nonRes: 6, use: 'ofis' as const }] };
    const bx = roofBoxes(d as any, []);
    expect(bx).toHaveLength(1); expect(area(bx[0].ring)).toBeCloseTo(36, 3); expect(bx[0].kind).toBe('yadro');
    const [b] = roofBalance(d as any, [], bx);
    expect(b.roof).toBeCloseTo(800, 0); expect(b.edge).toBeCloseTo(120 * ROOF_EDGE, 0); expect(b.free).toBeCloseTo(800 - 36 - 120 - 40, 0);
  });
});
