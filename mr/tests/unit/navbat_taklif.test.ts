import { describe, it, expect } from 'vitest';
import { proposeStages } from '../../src/core/phasing';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';

/** 12.11 (eski navbat, 6-band): navbatlarni taklif qilish — chegaradan ichkariga, ijtimoiy 1-navbatda, GFA teng */
const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function project(): Project {
  const p = blankProject('Sinov'); const fr = frame(p.origin);
  p.site = { rings: [rect(-300, -100, 300, 100).map(fr.toGeo)] };
  // 6 ta turar joy binosi chapdan oʻngga (chegaraga yaqinlik bir xil — tartib GFA boʻyicha) + chuqurroq ichkarida ikkitasi, markazda maktab
  p.buildings = [
    ...[-260, -160, 60, 160].map((x, i) => ({ id: 'e' + i, footprint: rect(x, 70, x + 60, 85).map(fr.toGeo), floors: 9, nonRes: 0, use: 'turar' as const })),
    ...[-120, 80].map((x, i) => ({ id: 'i' + i, footprint: rect(x, -10, x + 60, 5).map(fr.toGeo), floors: 9, nonRes: 0, use: 'turar' as const })),
    { id: 's', footprint: rect(-20, -40, 20, -20).map(fr.toGeo), floors: 3, nonRes: 0, use: 'maktab' as const },
  ];
  return p;
}
describe('navbatlarni taklif qilish', () => {
  it('chegaraga yaqin binolar oldin, ichkaridagilar keyin; maktab 1-navbatda; navbatlar soni ≤ n', () => {
    const P = proposeStages(project(), 3);
    expect(P.stage.get('s')).toBe(1);
    const st = (id: string) => P.stage.get(id)!;
    expect(Math.max(st('i0'), st('i1'))).toBeGreaterThanOrEqual(Math.max(st('e0'), st('e1'), st('e2'), st('e3')));
    expect(new Set(P.stage.values()).size).toBeLessThanOrEqual(3);
    expect([...P.stage.values()].every(v => v >= 1 && v <= 3)).toBe(true);
  });
  it('GFA navbatlar boʻyicha taxminan teng (2 navbat — 6 bir xil bino: 3 + 3)', () => {
    const P = proposeStages(project(), 2), res = [...P.stage].filter(([id]) => id !== 's').map(([, v]) => v);
    expect(res.filter(v => v === 1).length).toBe(3); expect(res.filter(v => v === 2).length).toBe(3);
  });
});

/** 06.12 (B4, E4): amaldagi navbatlar — qoʻlda belgilanmagan boʻlsa taklif oʻzi ishlaydi; soni yalpi maydondan; qoʻlda ustun; bitta manba (kesh) */
import { stagePlan, stageOfEff, autoStageCount, STAGE_GFA0 } from '../../src/core/phasing';
import { stageGfa } from '../../src/core/cost';
import { stageSums } from '../../src/core/stagesheet';
import { stageOf } from '../../src/core/sheet';
describe('amaldagi navbatlar (stagePlan)', () => {
  // 6 × 60×15×9 + 2 × 60×15×9 = 64 800 m² + maktab 2 400 → 67 200 → 2 navbat
  it('soni yalpi maydondan: 40 ming m² ga bitta navbat, 1–5', () => {
    expect(STAGE_GFA0.m2).toBe(40_000);
    expect([autoStageCount(0), autoStageCount(39_999), autoStageCount(40_001), autoStageCount(118_846), autoStageCount(1e6)]).toEqual([1, 1, 2, 3, 5]);
  });
  it('qoʻlda belgilanmagan — taklif: 2 navbat, maktab 1-navbatda; oqim, varaq va albom bir xil xaritadan', () => {
    const p = project(), E = stagePlan(p);
    expect(E.auto).toBe(true); expect(E.n).toBe(2); expect(E.map.get('s')).toBe(1);
    expect(E.list.map(x => x.st)).toEqual([1, 2]); expect(E.list.reduce((t, x) => t + x.n, 0)).toBe(7);
    expect(stageGfa(p)).toEqual(E.list.map(x => ({ st: x.st, gfa: x.gfa, auto: true })));
    expect(stageSums(p).map(x => [x.st, x.n, Math.round(x.gfa)])).toEqual(E.list.map(x => [x.st, x.n, Math.round(x.gfa)]));
    for (const b of p.buildings) expect(stageOf(b, p)).toBe(E.map.get(b.id));
    expect(stagePlan(p)).toBe(E);   // kesh — hujjat obyekti boʻyicha
  });
  it('qoʻlda belgilangan navbat ustun (taklif ishlamaydi); kichik loyiha — bitta navbat', () => {
    const p = project(); p.buildings = p.buildings.map(b => (b.id === 'i1' ? { ...b, stage: 3 } : b));
    const E = stagePlan(p);
    expect(E.auto).toBe(false); expect(E.n).toBe(2); expect(E.list.map(x => x.st)).toEqual([1, 3]); expect(stageOfEff(p, p.buildings[0])).toBe(1);
    const q = project(); q.buildings = q.buildings.slice(0, 2);   // 2 × 8 100 = 16 200 m²
    expect(stagePlan(q)).toMatchObject({ auto: true, n: 1 }); expect(stageGfa(q)).toEqual([{ st: 1, gfa: stagePlan(q).list[0].gfa, auto: true }]);
  });
});
describe('navbatlar soni tanlangan (flow.phases)', () => {
  it('1 — bitta navbat (taklif ishlamaydi); 3 — taklif 3 ga; binolardagi qoʻlda navbat baribir ustun', () => {
    const p = project(); p.settings = { ...p.settings, cost: { feas: { flow: { phases: 1 } } } } as typeof p.settings;
    expect(stagePlan(p)).toMatchObject({ auto: false, n: 1 });
    const q = project(); q.settings = { ...q.settings, cost: { feas: { flow: { phases: 3 } } } } as typeof q.settings;
    expect(stagePlan(q)).toMatchObject({ auto: false, n: 3 });
    const r = project(); r.settings = q.settings; r.buildings = r.buildings.map(b => (b.id === 'i1' ? { ...b, stage: 2 } : b));
    expect(stagePlan(r)).toMatchObject({ auto: false, n: 2 });
  });
});
