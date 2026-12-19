import { describe, it, expect } from 'vitest';
import { fillSlits } from '../../src/core/landscape';
import { innerTrack, joinNet, lowSides, netSplit, uBends } from '../../src/core/firenet';
import { generate, DEFAULT_GEN } from '../../src/core/generator';
import { landscape, yardHard } from '../../src/core/landscape';
import { fireLowAccess } from '../../src/core/fireaccess';
import { derive } from '../../src/core/derive';
import { RULES } from '../../src/norms/rules';
import { blankProject } from '../../src/core/doc';
import { frame } from '../../src/core/geo';
import {
  buildPlanarGraph,
  extractFacadeDemands,
  evaluateFacadeCoverage,
  selectFireSubgraph,
  measureFireGraphQuality,
  axisDeviationDeg,
  type FireBuilding,
  type Seg,
} from '../../src/core/firegraph';
import { fireSpace } from '../../src/core/fireroute';
import { carriageOf } from '../../src/core/firelink';
import { computePlan, corridor, offsetLine } from '../../src/core/plan';
import type { XY } from '../../src/core/geo';

const toMP = (m: [number, number][][][]): XY[][][] =>
  m.map(p => p.map(r => r.slice(0, -1).map(q => [q[0], q[1]] as XY)));

const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

const streetCarriage = (axes: XY[][]) =>
  carriageOf(
    axes.map(axis => ({ axis, parts: [{ k: 'qatnov', w: 7 }] })),
    (a, h) => toMP(corridor(a, h)),
    offsetLine,
  );

describe('firegraph: yongʻin yoʻlagi planar grafi va tanlash', () => {
  it('1) planar graf: kesishmada boʻlish, <=1,5 m tugun birlashtirish, parallel yigʻish va <=5° snap', () => {
    const block = rect(0, 0, 120, 100);
    // 3° qiya kesma (<= 5° → 0° ga tekislanadi)
    const rad3 = (3 * Math.PI) / 180;
    const tilt3: Seg = [
      [20, 50 - 30 * Math.sin(rad3)],
      [80, 50 + 30 * Math.sin(rad3)],
    ];
    // Parallel 2,0 m yaqin dublikat (<= 2,5 m → bitta oʻqqa yigʻiladi)
    const parDup: Seg = [
      [20, 52],
      [80, 52],
    ];
    // Vertikal kesishuvchi kesma — uchi 1,1 m narida toʻxtagan (<= 1,5 m → bitta tugunga birlashadi)
    const crossVert: Seg = [
      [50, 10],
      [50, 49.9],
    ];
    const upperVert: Seg = [
      [50, 51.1],
      [50, 90],
    ];

    const G = buildPlanarGraph([tilt3, parDup, crossVert, upperVert], block);

    // Parallel juft bitta gorizontal oʻqqa yigʻilib, vertikal bilan markazda 4-darajali chorraha hosil qiladi
    expect(G.edges.length).toBe(4);
    expect(G.nodes.length).toBe(5);
    const center = G.nodes.find(n => Math.hypot(n.p[0] - 50, n.p[1] - 51) < 2);
    expect(center).toBeDefined();
    expect(center!.kind).toBe('junction');

    // 3° qiya kesma asosiy oʻqqa aniq tekislangan
    for (const e of G.edges) {
      const pu = G.nodes[e.u].p, pv = G.nodes[e.v].p;
      expect(axisDeviationDeg([pv[0] - pu[0], pv[1] - pu[1]], G.axis)).toBeLessThan(1.5);
    }

    // 25° qiya kesma (> 5°) tekislanmaydi va sifat oʻlchovida qiya ulush > 0 koʻrinadi
    const oblique: Seg = [
      [20, 20],
      [60, 20 + 40 * Math.tan((25 * Math.PI) / 180)],
    ];
    const Gob = buildPlanarGraph([oblique], block);
    const q = measureFireGraphQuality(Gob, [], 4.2);
    expect(q.obliqueShare).toBeCloseTo(1, 3);
  });

  it('2) qoplam talabi: H>=28 m uzun hovli fasadi, 8–10 m + w/2 (>=80 %) va bitta oʻrta yoʻlak', () => {
    const block = rect(0, 0, 120, 100);
    const w = 4.2; // o = 8..10 + 2.1 = 10.1..12.1 m
    // Ikkita qarama-qarshi 10-qavatli (33 m) bino, orasi G = 22 m (y=30 va y=52); bitta 7-qavatli (23 m) past bino
    const buildings: FireBuilding[] = [
      { id: 'tall_s', ring: rect(20, 16, 80, 30), height: 33 },
      { id: 'tall_n', ring: rect(20, 52, 80, 66), height: 33 },
      { id: 'low_e', ring: rect(90, 20, 104, 80), height: 23 },
    ];
    const demands = extractFacadeDemands(buildings, block, { w });

    // Past bino talabga kirmaydi; faqat baland binolarning uzun (60 m) fasadlari olinadi (14 m toretslar emas)
    expect(demands.every(d => d.bldId !== 'low_e')).toBe(true);
    expect(demands.every(d => d.len >= 50)).toBe(true);
    const innerDemands = demands.filter(
      d => (d.bldId === 'tall_s' && d.normal[1] > 0.9) || (d.bldId === 'tall_n' && d.normal[1] < -0.9),
    );
    expect(innerDemands.length).toBe(2);

    // Oʻrtadagi bitta yoʻlak (y = 41 → ikkala fasaddan ham 11,0 m = 8,9 + 2,1 m) ikkala fasadni 100 % qoplaydi
    const midG = buildPlanarGraph([[[15, 41], [85, 41]]], block, { w });
    const covOk = evaluateFacadeCoverage(midG, innerDemands, w);
    expect(covOk.every(c => c.covered && c.ratio >= 0.95)).toBe(true);

    // Meʼyordan uzoq yoʻlak (y = 47 → tall_s dan 17 m > 12,1 m, tall_n dan 5 m < 10,1 m) qoplamaydi
    const badG = buildPlanarGraph([[[15, 47], [85, 47]]], block, { w });
    const covBad = evaluateFacadeCoverage(badG, innerDemands, w);
    expect(covBad.every(c => !c.covered)).toBe(true);
  });

  it('3) perimetr hovli tanlash: 4 ta koʻcha, 2 qarama-qarshi ogʻiz, boshi berk dumlar kesiladi', () => {
    const block = rect(0, 0, 140, 120);
    const w = 4.2;
    const carr = streetCarriage([
      [[-20, -10], [160, -10]],   // janub
      [[-20, 130], [160, 130]],   // shimol
      [[-10, -20], [-10, 140]],   // gʻarb
      [[150, -20], [150, 140]],   // sharq
    ]);
    // Perimetr boʻylab 4 ta baland bino (ichki hovli: x∈[18..122], y∈[18..102])
    const buildings: FireBuilding[] = [
      { id: 'bS', ring: rect(24, 4, 116, 18), height: 33 },
      { id: 'bN', ring: rect(24, 102, 116, 116), height: 33 },
      { id: 'bW', ring: rect(4, 24, 18, 96), height: 33 },
      { id: 'bE', ring: rect(122, 24, 136, 96), height: 33 },
    ];
    const demands = extractFacadeDemands(buildings, block, { w, carriage: carr });
    expect(demands.length).toBe(4);

    // Ichki halqa (devordan 11,1 m = 9 + 2,1 m: x=29.1..110.9, y=29.1..90.9) + 4 tomonga chiqish + ortiqcha dum + parallel dublikat
    const segs: Seg[] = [
      [[29.1, 29.1], [110.9, 29.1]],   // janubiy qirra
      [[29.1, 30.8], [110.9, 30.8]],   // 1,7 m parallel dublikat (yigʻilishi kerak)
      [[29.1, 90.9], [110.9, 90.9]],   // shimoliy qirra
      [[29.1, 29.1], [29.1, 90.9]],    // gʻarbiy qirra
      [[110.9, 29.1], [110.9, 90.9]],  // sharqiy qirra
      [[70, 0], [70, 29.1]],           // janubiy ogʻiz
      [[70, 90.9], [70, 120]],         // shimoliy ogʻiz
      [[0, 60], [29.1, 60]],           // gʻarbiy ogʻiz
      [[110.9, 60], [140, 60]],        // sharqiy ogʻiz
      [[70, 29.1], [70, 52]],          // ichki boshi berk dum (kesilishi kerak)
    ];

    const G = buildPlanarGraph(segs, block, { carriage: carr, w });
    const sel = selectFireSubgraph(G, demands, block, w);
    const q = measureFireGraphQuality(sel, demands, w);

    expect(q.mouthCount).toBe(2);
    expect(q.neighborMouthCount).toBe(0);
    expect(q.deadEndCount).toBe(0);
    expect(q.connectedComponents).toBe(1);
    expect(q.uncoveredFacades).toBe(0);
    expect(q.narrowGreenStrips).toBe(0);
    expect(q.obliqueShare).toBe(0);

    // Qarama-qarshi 2 ogʻiz tanlangan
    const mouths = sel.nodes.filter(n => n.kind === 'mouth');
    expect(mouths.length).toBe(2);
    const n0 = mouths[0].mouthNormal!, n1 = mouths[1].mouthNormal!;
    expect(n0[0] * n1[0] + n0[1] * n1[1]).toBeLessThan(-0.5);
  });

  it('4) qatorlar + qoʻshni tomon (C6): qoʻshniga ogʻiz yoʻq, boʻylama yoʻl orqali yagona tarmoq', () => {
    const block = rect(0, 0, 120, 100);
    const w = 4.2;
    // Koʻcha faqat gʻarb (x = -10) va janub (y = -10) da; sharq va shimol — 'qoshni'
    const carr = streetCarriage([
      [[-20, -10], [140, -10]],   // janub
      [[-10, -20], [-10, 120]],   // gʻarb
    ]);
    // 3 ta parallel baland qator bino (orasi 22 m → bitta umumiy oʻrta yoʻlak har ikki tomonga xizmat qiladi)
    const buildings: FireBuilding[] = [
      { id: 'r1', ring: rect(15, 6, 95, 20), height: 33 },
      { id: 'r2', ring: rect(15, 42, 95, 56), height: 33 },
      { id: 'r3', ring: rect(15, 78, 95, 92), height: 33 },
    ];
    const demands = extractFacadeDemands(buildings, block, { w, carriage: carr });
    expect(demands.length).toBe(4); // 2 ta hovli oraligʻida 4 ta ichki uzun fasad

    // 2 ta qator yoʻlagi (y=31 va y=67), sharqda boʻylama kollektor (x=108 → janubiy koʻchaga),
    // gʻarbda 2 ta nomzod ogʻiz va sharq/shimolda taqiqlangan 'qoshni' ogʻiz nomzodlari
    const segs: Seg[] = [
      [[0, 31], [120, 31]],       // 1-yoʻlak (gʻarb koʻcha ↔ sharq qoʻshni)
      [[0, 67], [120, 67]],       // 2-yoʻlak (gʻarb koʻcha ↔ sharq qoʻshni)
      [[108, 0], [108, 100]],     // sharqiy boʻylama yoʻl (janub koʻcha ↔ shimol qoʻshni)
    ];

    const G = buildPlanarGraph(segs, block, { carriage: carr, site: block, siteEdges: 'qoshni', w });
    const sel = selectFireSubgraph(G, demands, block, w);
    const q = measureFireGraphQuality(sel, demands, w);

    expect(q.mouthCount).toBe(2);
    expect(q.neighborMouthCount).toBe(0);
    expect(q.connectedComponents).toBe(1);
    expect(q.uncoveredFacades).toBe(0);
    expect(q.narrowGreenStrips).toBe(0);

    // Barcha ogʻizlar faqat gʻarb (x≈0) yoki janub (y≈0) tomonlarda
    const mouths = sel.nodes.filter(n => n.kind === 'mouth');
    for (const m of mouths) {
      expect(m.streetClass).toBe('project');
      expect(m.p[0] < 2 || m.p[1] < 2).toBe(true);
    }
  });

  it('5) sifat oʻlchovi: uzilgan qismlar, berk uchlar, tor maysa (<6 m), qiya kesma va qoplanmagan fasadni aniqlaydi', () => {
    const block = rect(0, 0, 120, 100);
    const w = 4.2;
    const carr = streetCarriage([[[-20, -10], [140, -10]]]); // faqat janub
    const buildings: FireBuilding[] = [
      { id: 'b1', ring: rect(20, 70, 80, 84), height: 33 },
    ];
    const demands = extractFacadeDemands(buildings, block, { w, carriage: carr });
    expect(demands.length).toBeGreaterThanOrEqual(1);

    // Nuqsonli graf:
    // - 2 ta parallel yaqin yoʻlak (y=20 va y=28 → orasi 8 - 4.2 = 3.8 m < 6 m tor maysa)
    // - yuqorida uzilgan qiya kesma (2-komponent, b1 fasadini qoplamaydi)
    // - sharqiy qoʻshni tomonga chiqqan ogʻiz
    const badSegs: Seg[] = [
      [[20, 20], [80, 20]],
      [[20, 28], [80, 28]],
      [[50, 0], [50, 20]],
      [[80, 20], [120, 20]], // qoʻshni tomon ogʻzi
      [[20, 45], [50, 62]],  // uzilgan qiya kesma (~29.5°)
    ];
    const G = buildPlanarGraph(badSegs, block, { carriage: carr, site: block, siteEdges: 'qoshni', w });
    const q = measureFireGraphQuality(G, demands, w);

    expect(q.connectedComponents).toBe(3); // [pastki+ogʻizlar], [y=28], [qiya]
    expect(q.neighborMouthCount).toBe(1);
    expect(q.deadEndCount).toBeGreaterThanOrEqual(4);
    expect(q.narrowGreenStrips).toBe(1);
    expect(q.obliqueShare).toBeGreaterThan(0.1);
    expect(q.uncoveredFacades).toBe(demands.length);
  });
});

describe('keng yashil alleya: maysa hisobi (19.12)', () => {
  it('alleyGrass — tasmalar yuzasi toʻliq (yopilmagan halqa ham), aylanish maydonchasi ayiriladi, qattiq qism bilan jami yoʻlakka teng', () => {
    const R = (x0: number, y0: number, x1: number, y1: number) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]] as [number, number][][];
    const y = { fire: { lane: [R(0, 0, 100, 13)], turns: [R(88, 0.5, 100, 12.5)], alley: [{ band: [R(0, 0, 100, 4.4), R(0, 8.6, 100, 13)], axis: [[0, 6.5], [100, 6.5]] }] }, paving: [], paths: [] } as any;
    const h = yardHard(y);
    expect(h.fire).toBeCloseTo(1300, 3); expect(h.alley).toBeCloseTo(880 - 12 * (3.9 * 2), 3);
  });
});

describe('kichik yopiq kvartal: hovliga oʻtish (19.12)', () => {
  const sq = (n: number): [number, number][] => [[0, 0], [n, 0], [n, n], [0, n]];
  it('hamma qirra ≤ 70 m boʻlsa ham ikki qarama-qarshi tomonda 6 m oʻtish; 1-qavat ≥ 4,25 m — arka', () => {
    const p = { ...DEFAULT_GEN, typology: 'perimetr' as const, maxF: 12, minF: 9 };
    const closed = generate(sq(92), { ...p, passages: false }).sections.length, gaps = generate(sq(92), p).sections;
    expect(gaps.length).toBeGreaterThan(closed); expect(gaps.some(x => x.kind === 'arka')).toBe(false);
    const ar = generate(sq(92), { ...p, groundH: 4.5 }).sections.filter(x => x.kind === 'arka');
    expect(ar.length).toBe(2);
    const c = ar.map(x => x.ring.reduce((t, q) => [t[0] + q[0] / x.ring.length, t[1] + q[1] / x.ring.length], [0, 0]));
    expect(Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1])).toBeGreaterThan(50);   // qarama-qarshi
  });
});

describe('notekis uchastka va tor burilishlar (19.12)', () => {
  it('tor tirqish (≤ 6 m) yoʻlak hisobida yopiladi, keng oʻyiq va tirqishsiz kontur — oʻzgarishsiz', () => {
    const A = (r: [number, number][]) => Math.abs(r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
    const notch = (w: number): [number, number][] => [[0, 0], [50, 0], [50, 60], [50 + w, 60], [50 + w, 0], [120, 0], [120, 100], [0, 100]];
    const slit = fillSlits([notch(4)]); expect(A(slit[0] as [number, number][])).toBeGreaterThan(12000 - 15);
    const wide = [notch(12)]; expect(fillSlits(wide)).toBe(wide);
    const sq: [number, number][][] = [[[0, 0], [100, 0], [100, 100], [0, 100]]]; expect(fillSlits(sq)).toBe(sq);
  });
  it('uzuq guruhlar toʻgʻri burchakli ulanadi, yaxlit tarmoq oʻzgarmaydi', () => {
    const box: [number, number][] = [[-100, -100], [200, -100], [200, 200], [-100, 200]];
    const two: [[number, number], [number, number]][] = [[[0, 0], [60, 0]], [[0, 30], [60, 30]]];
    expect(netSplit(two)).toBe(true); const j = joinNet(two, [], box, [], 4.2);
    expect(netSplit(j)).toBe(false);
    for (const [a, b] of j) expect(Math.min(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))).toBeLessThan(0.01);
    expect(j.length).toBe(4);   // ikki uch juftlanib halqa boʻladi
  });
  it('180° burilish: mashina izi sigʻmasa ichki kengaytma, keng burilishda — yoʻq', () => {
    const U = (L: number): [[number, number], [number, number]][] => [[[0, 0], [60, 0]], [[0, 0], [0, L]], [[0, L], [60, L]]];
    expect(uBends(U(17.4), 4.2).length).toBe(1); expect(uBends(U(30), 4.2).length).toBe(0);
    const Ro = 17.4 / 2 + 2.1; expect(Ro - innerTrack(Ro)).toBeGreaterThan(4.2);
  });
});

describe('H < 28 m bino: bitta uzun tomondan yoʻlak (666-band, 19.12)', () => {
  // 170 × 170 m kvartal, toʻrt tomoni koʻcha, 5 qavatli binolar
  const S = 170, o = 10, L = 30, doc = (rects: number[][], floors = 5) => {
    const d = blankProject('t') as any, fr = frame(d.origin), G = (p: any) => fr.toGeo(p);
    d.site = { rings: [[[0, 0], [S, 0], [S, S], [0, S]].map(G)] };
    d.streets = [[[-L, -o], [S + L, -o]], [[-L, S + o], [S + L, S + o]], [[-o, -L], [-o, S + L]], [[S + o, -L], [S + o, S + L]]].map((a, i) => ({ id: 's' + i, axis: a.map(G), profile: 'turar-20' }));
    d.buildings = rects.map(([a, b, c, e], i) => ({ id: 'b' + i, footprint: [[a, b], [c, b], [c, e], [a, e]].map(G), floors, nonRes: 0, use: 'turar' }));
    return d;
  };
  it('hovli ichidagi qatorlar: hammasiga yetiladi, yoʻlak bitta boʻlak va koʻchaga chiqadi', () => {
    const d = doc([30, 62, 94, 126].map(y => [30, y, 140, y + 14])), ys = landscape(d).filter((y: any) => y.fire) as any[];
    expect(ys.length).toBe(1); expect(ys[0].fire.lane.length).toBe(1); expect(ys[0].fire.mouths.length).toBeGreaterThan(0);
    const F = fireLowAccess(d); expect(F.ids.length).toBe(4); expect(F.bad).toEqual([]);
  });
  it('koʻcha yetib boradigan binolarda yoʻlak chizilmaydi', () => {
    const d = doc([[20, 4, 150, 18], [20, 152, 150, 166]]);
    expect(landscape(d).some((y: any) => y.fire?.lane.length)).toBe(false);
  });
  it('lowSides: ikki qator orasidagi bitta chiziq ikkalasiga xizmat qiladi; koʻcha yoʻq boʻlsa — null', () => {
    const r = (x0: number, y0: number, x1: number, y1: number) => rect(x0, y0, x1, y1), B = [r(30, 60, 130, 74), r(30, 90, 130, 104)], box = r(0, 0, 160, 164);
    const yes = () => true, no = () => false;
    const a = lowSides(B, B, box, 4.2, [5.5, 5.05], yes, fireSpace(B, box, [], 4.2, yes)); expect(a?.lines.length).toBe(1);
    expect(a!.lines[0][0][1]).toBeGreaterThan(74); expect(a!.lines[0][0][1]).toBeLessThan(90);
    expect(lowSides(B, B, box, 4.2, [5.5, 5.05], no, fireSpace(B, box, [], 4.2, no))).toBeNull();
  });
});

describe('yoʻlak sigʻmasa — seksiya qisqaradi, oraliq ochiladi (19.12)', () => {
  // kvartal generatordan, toʻrt tomoni koʻcha; hamma past binoga mashina yetib borishi kerak
  const gen = (typology: string, maxF: number, S: number | XY[] = 170) => {
    const o = 10, L = 30, d = blankProject('t') as any, fr = frame(d.origin), G = (p: any) => fr.toGeo(p), P = typeof S === 'number' ? rect(0, 0, S, S) : S;
    d.site = { rings: [P.map(G)] };
    d.streets = P.map((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { id: 's' + i, axis: [[a[0] + u[1] * o - u[0] * L, a[1] - u[0] * o - u[1] * L], [b[0] + u[1] * o + u[0] * L, b[1] - u[0] * o + u[1] * L]].map(G), profile: 'turar-20' }; });
    const blk: any = computePlan(d).blocks.reduce((a: any, b: any) => (b.area > (a?.area ?? 0) ? b : a), null);
    const r = generate(blk.rings[0], { ...DEFAULT_GEN, typology: typology as any, maxF, minF: Math.min(maxF, 5), towerF: Math.max(maxF, 12) });
    d.buildings = r.sections.map((x: any, i: number) => ({ id: 'b' + i, footprint: x.ring.map(G), floors: x.floors, nonRes: 0, use: 'turar', gen: { grp: 'g', kind: x.kind } }));
    return d;
  };
  it.each([['perimetr', 5, 170], ['taroq', 9, 170], ['ochiq', 5, 170], ['uklaster', 5, 140]] as [string, number, number][])('%s, %i qavat, %i m: yetib borilmagan past bino yoʻq', (t, f, s) => {
    const F = fireLowAccess(gen(t, f, s)); expect(F.ids.length).toBeGreaterThan(4); expect(F.bad).toEqual([]);
  });
  it.each([['uklaster', 7], ['taroq', 5], ['taroq', 7], ['perimetr', 5], ['ochiq', 9]] as [string, number][])('qiyshiq kvartal — %s, %i qavat: yetib borilmagan past bino yoʻq', (t, f) => {
    const F = fireLowAccess(gen(t, f, [[0, 0], [190, 12], [175, 168], [-8, 150]])); expect(F.ids.length).toBeGreaterThan(4); expect(F.bad).toEqual([]);
  });
  it('uchastka chegarasidagi mavjud koʻcha: sukut — tasdiqlash kerak, «Koʻcha» — bajarildi, «Qoʻshni hudud» — koʻcha deb olinmaydi', () => {
    const d = blankProject('t') as any, fr = frame(d.origin), G = (p: any) => fr.toGeo(p), rule = RULES.find(r => r.id === 'fire-666-low')!;
    d.site = { rings: [rect(0, 0, 100, 30).map(G)] }; d.buildings = [{ id: 'b', footprint: rect(20, 6, 80, 20).map(G), floors: 5, nonRes: 0, use: 'turar' }];
    expect(fireLowAccess(d)).toMatchObject({ bad: [], assumed: ['b'] }); expect(rule.evaluate(derive(d), d).status).toBe('review');
    const k = { ...d, siteEdges: 'kocha' }; expect(fireLowAccess(k)).toMatchObject({ bad: [], assumed: [] }); expect(rule.evaluate(derive(k), k).status).toBe('pass');
    expect(fireLowAccess({ ...d, siteEdges: 'qoshni' }).assumed).toEqual([]);
  });
  it('fireSpace: burchak ortidagi joyga yetadi va toʻgʻri burchakli yoʻl topadi; oʻtish yopiq boʻlsa — yoʻq', () => {
    const yes = () => true, box = rect(0, 0, 100, 100), ring = (gap: number) => [rect(4, 4, 18, 96), rect(18, 82, 96, 96), rect(82, 4, 96, 82), rect(18, 4, 50 - gap / 2, 18), rect(50 + gap / 2, 4, 82, 18)];
    const open = fireSpace(ring(8), box, [], 4.2, yes), shut = fireSpace(ring(3), box, [], 4.2, yes);
    expect(open.reach([28, 70])).toBe(true); expect(shut.reach([28, 70])).toBe(false);
    const R = open.route([[[26, 70], [30, 70]]], [], true); expect(R?.length).toBeGreaterThan(1);
    for (const [a, b] of R!) expect(Math.min(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))).toBeLessThan(0.05);
    expect(shut.route([[[26, 70], [30, 70]]], [], true)).toBeNull();
  });
});
