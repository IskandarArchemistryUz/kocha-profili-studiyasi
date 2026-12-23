/** Qabul testi (23.12, egasi): «tomni bunaqa burchakda hamma joyi ham foydali boʻlmaydi … eng burchagida odam yasholmaydi, chunki boʻyi juda past … buni hisoblash kerak» */
import { describe, it, expect } from 'vitest';
import { blankProject, type Building, type Project } from '../../src/core/doc';
import { area, frame, type XY } from '../../src/core/geo';
import { aptSummary, floorParts, planApartments } from '../../src/core/apartments';
import { derive } from '../../src/core/derive';
import { TOM_CHEGARA, tomQavatlar, TOM_QALIN } from '../../src/core/tomqavat';
import { bLevels } from '../../src/core/levels';
import { tomBalandJoy, tomYuza } from '../../src/core/tomkesim';
import { floorPlanSvg } from '../../src/core/floorplan';
import { tierParts } from '../../src/core/tiers';

const rect = (a: number, b: number): XY[] => [[0, 0], [a, 0], [a, b], [0, b]], L: XY[] = [[0, 0], [45, 0], [45, 15], [15, 15], [15, 45], [0, 45]];
const mk = (r: XY[], b: Partial<Building>): Project => { const d = { ...blankProject('t'), origin: [69.28, 41.31] } as Project, fr = frame(d.origin as never); d.settings = { ...d.settings, floorHeight: 3, groundH: undefined } as never; return { ...d, buildings: [{ id: 'b', footprint: r.map(fr.toGeo), floors: 9, nonRes: 0, use: 'turar', ...b } as Building] }; };
const tq = (r: XY[], b: Partial<Building>) => { const d = mk(r, b); return tomQavatlar(d, d.buildings[0], tierParts(r, 9, b.tiers)); };
const maydon = (d: Project) => planApartments(d).flatMap(floorParts).reduce((t, p) => t + p.layout.plan!.apts.reduce((s, a) => s + area(a.ring), 0) * (p.f1 - p.f0), 0);

describe('tom ichidagi qavat: yashab boʻladigan joy', () => {
  it('chegara balandlik 1,6 m (ShNQ 2.08.01-24, 1-ilova, 7-band)', () => { expect(TOM_CHEGARA).toBe(1.6); });
  it('ikki nishabli tom, 2 qavat ichida: qoʻlda hisoblangan en', () => {
    // tizma 7,8 m, yarim en 7,5 m → chegara 1,6 + 0,3 m; bir tomonda past yoʻlak eni = (1,9 + qavat balandligi) · 7,5 / 7,8
    const q = tq(rect(45, 15), { roof: 'ikki', roofF: 2 }); expect(q.map(x => x.f0)).toEqual([7, 8]);
    const en = (h: number) => 15 - 2 * (TOM_CHEGARA + TOM_QALIN + h) * 7.5 / 7.8;
    expect(area(q[0].ring!)).toBeCloseTo(45 * en(0), 0); expect(area(q[1].ring!)).toBeCloseTo(45 * en(3), 0);
    for (const x of q) expect(x.past.reduce((t, r) => t + area(r), 0)).toBeCloseTo(x.m2, 0);
  });
  it('turli oʻlcham va qavat balandligida ham bironta boʻlak yoʻqolmaydi (birlashtirishda umumiy nuqtalar)', () => {
    for (const roof of ['ikki', 'tort'] as const) for (const w of [30, 37.3, 45, 52.7, 60]) for (const h of [12, 13.4, 15, 16.8, 18]) for (const fh of [2.8, 3, 3.3]) {
      const d = mk(rect(w, h), { roof, roofF: 1 }); d.settings.floorHeight = fh;
      const q = tomQavatlar(d, d.buildings[0], tierParts(rect(w, h), 9, undefined))[0], z = bLevels(d.settings, d.buildings[0]), tom = tomYuza(d, d.buildings[0], f => (f >= 9 ? z.top : z.at(f)), new Map())!;
      const kut = tomBalandJoy(tom, z.at(8) + TOM_QALIN + TOM_CHEGARA).reduce((t, r) => t + area(r), 0);
      expect(Math.abs((q.ring ? area(q.ring) : 0) - kut), `${roof} ${w}×${h} ${fh}`).toBeLessThan(1);
    }
  });
  it('tekis tom, tom ichida qavati yoʻq qiya tom: hech narsa oʻzgarmaydi', () => {
    for (const b of [{}, { roof: 'ikki' }, { roof: 'tort' }, { roof: 'bir' }] as Partial<Building>[]) { expect(tq(rect(45, 15), b)).toEqual([]); expect(planApartments(mk(rect(45, 15), b))[0].up).toBeUndefined(); }
  });
  for (const [nom, r, b] of [['ikki nishabli, 1 qavat', rect(45, 15), { roof: 'ikki', roofF: 1 }], ['ikki nishabli, 2 qavat', rect(45, 15), { roof: 'ikki', roofF: 2 }], ['toʻrt nishabli', rect(45, 15), { roof: 'tort', roofF: 1 }],
    ['mansarda', rect(45, 15), { roof: 'mansard' }], ['zamonaviy mansarda', rect(45, 15), { roof: 'mansard', mStyle: 'zamonaviy' }], ['L, ikki nishabli', L, { roof: 'ikki', roofF: 1 }],
    ['tizma', rect(45, 15), { slant: { lo: 5, edge: 0, mode: 'tizma' } }], ['siniq', rect(45, 15), { slant: { lo: 5, edge: 0, mode: 'siniq' } }]] as [string, XY[], Partial<Building>][]) it(`${nom}: kvartira past burchakka kirmaydi, maydon kamayadi, sanoq bitta`, () => {
    const d = mk(r, b), pl = planApartments(d), Q = tq(r, b); expect(Q.length).toBeGreaterThan(0);
    for (const q of Q) {
      const u = pl[0].up!.find(x => x.f0 === q.f0)!; expect(u.past!.m2).toBeCloseTo(q.m2, 1); expect(u.terr).toBeUndefined();
      const A = u.layout.plan!.apts.reduce((t, a) => t + area(a.ring), 0); expect(A).toBeLessThanOrEqual((q.ring ? area(q.ring) : 0) + 0.5);
    }
    const tekis = mk(r, {}); expect(maydon(d)).toBeLessThan(maydon(tekis) - 10);
    expect(derive(d).apartments).toBe(aptSummary(pl).total);
    expect(derive(d).resNet).toBeLessThan(derive(tekis).resNet); expect(derive(d).gfa).toBeCloseTo(derive(tekis).gfa, 3);
  }, 60_000);
  it('qavat rejasida past joy terrasa emas, «past joy» deb belgilanadi', () => {
    const pl = planApartments(mk(rect(45, 15), { roof: 'ikki', roofF: 1 }))[0], at = (floor: number) => floorPlanSvg(pl, { scale: 200, dims: false, title: '', floor }).svg;
    expect(at(8)).not.toContain('data-past'); expect(at(9)).toContain('data-past'); expect(at(9)).toContain('past joy'); expect(at(9)).not.toContain('data-terrasa');
  });
});
