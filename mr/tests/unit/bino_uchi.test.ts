// 22.12 (egasi, L7 varaqlari va roʻyxat ustidagi belgilari: «bino uchi rejasiz qolmasin»): yoʻlak bino uchigacha uzayadi, uchda fasaddan fasadgacha oʻtma kvartira;
// burchakdan keyingi ortiqcha uch — qoʻshni seksiyaga; oʻrta qanot — oʻz seksiyasi yoki qurilmaydi; qiya torets — oxirgi kvartiraga
import { describe, it, expect } from 'vitest';
// @ts-ignore — node turlari loyihada yoʻq (faqat sinov)
import * as fs from 'node:fs';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { computePlan } from '../../src/core/plan';
import { apply } from '../../src/core/commands';
import { generate, DEFAULT_GEN } from '../../src/core/generator';
import { repairGen } from '../../src/core/normfix';
import { faceLen } from '../../src/core/seysmik';
import { planApartments, clearAptCaches, layoutSection } from '../../src/core/apartments';
import { sectionChecks, sectionPlan } from '../../src/core/floorplan';
import { wingChain } from '../../src/core/chainplan';
import { rulePlan } from '../../src/core/sectionplan';
import { fitEnds } from '../../src/core/fitends';

const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** birinchi bino (B) — tekshiriladigani, qolganlari (n1, n2 …) — tutash qoʻshnilar */
function docOf(floors: number, ...rings: XY[][]): Project {
  const doc: Project = blankProject('b'); doc.origin = [69.44106, 41.291]; doc.settings.aptMix = [45, 35, 15, 5] as never; const fr = frame(doc.origin);
  doc.buildings = rings.map((r, k) => ({ id: k ? `n${k}` : 'B', footprint: r.map(p => fr.toGeo(p as never)), floors, nonRes: 1, use: 'turar' })) as never;
  return doc;
}
const ringIn = (doc: Project, id: string): XY[] => doc.buildings.find(b => b.id === id)!.footprint.map(frame(doc.origin).toLocal) as XY[];
function look(doc: Project, id = 'B') {
  const p = planApartments(doc).find(q => q.bid === id)!, P = sectionPlan(p)!, ch = sectionChecks(p, doc.settings.floorHeight ?? 3);
  const parts = [...P.apts.map(a => a.ring), ...P.sections.flatMap(s => [...s.mop, ...s.stairs, ...s.lifts]), ...P.rooms.map(r => r.ring)];
  return { P, n: P.apts.length, secs: P.sections.length, drop: P.chainDrop ?? 0, ext: P.chainExt ?? 0, full: parts.reduce((t, r) => t + Math.abs(area(r)), 0) / area(ringIn(doc, id)), net: P.apts.reduce((t, a) => t + a.area, 0), bad: ch.filter(c => c.ok === false).map(c => c.id), rev: ch.filter(c => c.ok === null).map(c => c.id) };
}
const plan = (floors: number, ...rings: XY[][]) => { clearAptCaches(); return look(docOf(floors, ...rings)); };
const inR = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

describe('bino uchi rejasiz qolmaydi (egasi, L7)', () => {
  it('34,5 × 15 m, 12 qavat, ikki uchida qoʻshni (Olmaota): zina eshigi zina katagining istalgan joyida — butun seksiya rejalanadi', () => {
    const c = plan(12, box(0, 0, 34.5, 15), box(-24, 0, 0, 15), box(34.5, 0, 58.5, 15));
    expect(c.drop).toBe(0); expect(c.ext).toBe(0); expect(c.full).toBeGreaterThan(0.97); expect(c.bad).toEqual([]);
  });
  for (const [L, x0, x1, fl] of [[36, 0, 15, 5], [45, 15, 30, 5], [54, 20, 35, 12]] as const) it(`${L} × 15 m, orqasining ${x0}–${x1} m qismi qoʻshni bilan berk, ${fl} qavat: lift qorongʻi tomonda, uchlari toʻla`, () => {
    const c = plan(fl, box(0, 0, L, 15), box(x0, 15, x1, 40));
    expect(c.drop).toBe(0); expect(c.full).toBeGreaterThan(0.96); expect(c.bad).toEqual([]);
  });
  // zanjir bunday blokda 20–55 m uchni tashlab ketardi (4 kvartira, 885 m² boʻsh joy); endi seksiyaga yetadigan (≥ 275 m²) joy qolsa eski usul bilan solishtiriladi
  for (const [nm, n, nbs] of [['oʻrtasida 48 m', 12, [[15, 63]]], ['ikki chetida 15 m dan', 14, [[0, 15], [63, 78]]]] as [string, number, number[][]][]) it(`78 × 16 m, orqasining ${nm} qismi berk, 9 qavat: yarmi boʻsh qolmaydi`, () => {
    const c = plan(9, box(0, 0, 78, 16), ...nbs.map(([a, b]) => box(a, 16, b, 41)));
    expect(c.drop).toBe(0); expect(c.full).toBeGreaterThan(0.96); expect(c.n).toBeGreaterThanOrEqual(n); expect(c.secs).toBe(2);
  }, 60000);
  it('orqasi berk uzun binoda zina yonidagi yorugʻ choʻntak ikkinchi yadroni ortiqcha qiladi: 42 × 15 m (Yangi Toshkent) — bitta, 78 × 15 m — ikkita', () => {
    // 42 m: orqasida 15 m tutash qoʻshni, bir uchi 6 m naridagi uyga qaragan (oynasiz torets), bir burchagi kesik
    const P = plan(8, [[0, 0], [15, 0], [15, 42], [4, 42], [0, 36.86]], box(15, 27, 42, 42), box(0, -48, 15, -6)), Q = plan(9, box(0, 0, 78, 15), box(0, 15, 19.5, 39), box(58.5, 15, 78, 39));
    expect([P.secs, P.bad, Q.secs, Q.bad]).toEqual([1, [], 2, []]); expect(P.full).toBeGreaterThan(0.99); expect(Q.full).toBeGreaterThan(0.99);
  }, 60000);
  it('T shakl (45 × 15 m, oʻrtasida 15 × 24 m tana): uch seksiya, tana oʻz zinasi bilan', () => {
    const c = plan(9, [[0, 0], [45, 0], [45, 15], [30, 15], [30, 39], [15, 39], [15, 15], [0, 15]]);
    expect(c.bad).toEqual([]); expect(c.secs).toBeGreaterThanOrEqual(3); expect(c.full).toBeGreaterThan(0.95); expect(Math.max(...c.P.apts.map(a => a.area))).toBeLessThan(140);
  }, 20000);
  it('E shakl (66 m, uch qanot): oʻrta qanot rejaga kirmaydi va bu aytiladi, qolgani uch seksiyali U', () => {
    const c = plan(9, [[0, 0], [66, 0], [66, 39], [51, 39], [51, 15], [40.5, 15], [40.5, 39], [25.5, 39], [25.5, 15], [15, 15], [15, 39], [0, 39]]);
    expect(c.bad).toEqual([]); expect(c.secs).toBe(3); expect(c.rev).toContain('tana'); expect(c.n).toBeGreaterThanOrEqual(20);
  });
});
describe('qiya torets (egasi, L7.66–69)', () => {
  const R: XY[] = [[0, 0], [42, 0], [50.66, 15], [8.66, 15]];
  it('boʻlma uzunligi qiya uchli blokda fasad boʻylab: 42 m, chekka nuqtalar orasi (50,7 m) emas; toʻgʻri blok va L oʻzgarmaydi', () => {
    expect(faceLen(R)).toBeCloseTo(42, 1); expect(faceLen([[0, 0], [42, 0], [50.66, 15], [0, 15]])).toBeCloseTo(50.66, 1);
    expect(faceLen(box(0, 0, 42, 15))).toBeCloseTo(42, 3); expect(faceLen([[0, 0], [30, 0], [30, 15], [15, 15], [15, 24], [0, 24]])).toBeGreaterThan(29);
  });
  it('42 × 15 m, ikki uchi 30° qiya, 5 qavat: bitta seksiya, qiya uchlar oxirgi kvartiralarda', () => {
    const c = plan(5, R); expect(c.drop).toBe(0); expect(c.secs).toBe(1); expect(c.full).toBeGreaterThan(0.97); expect(c.bad).toEqual([]);
    for (const tip of [R[0], R[2]]) expect(c.P.apts.some(a => a.ring.some(q => Math.hypot(q[0] - tip[0], q[1] - tip[1]) < 0.3))).toBe(true);
  });
});
describe('kesik burchak (faska): kvartira bino konturidan chiqmaydi', () => {
  // kontur 2 % gacha farq qilsa, zanjir uni toʻgʻri burchakli deb oladi — 42 × 15 m da 4 × 5 m kesik boʻlsa, kvartiraning 10 m² qismi tashqarida qolardi
  const cases: [string, number, XY[], [XY, XY]][] = [
    ['42 × 15 m, bitta burchagi kesik', 8, [[0, 0], [15, 0], [15, 42], [4, 42], [0, 36.86]], [[4, 42], [0, 36.86]]],
    ['L 30 × 21 m, tashqi burchagi kesik', 12, [[3, 0], [21, 0], [21, 15], [15, 15], [15, 30], [0, 30], [0, 3]], [[0, 3], [3, 0]]]];
  for (const [nm, fl, r, [p, q]] of cases) it(nm, () => {
    const c = plan(fl, r), L = Math.hypot(q[0] - p[0], q[1] - p[1]), side = (x: XY) => ((q[0] - p[0]) * (x[1] - p[1]) - (q[1] - p[1]) * (x[0] - p[0])) / L;   // ≥ 0: bino ichida
    expect(c.bad).toEqual([]); for (const a of c.P.apts) for (const x of a.ring) expect(side(x)).toBeGreaterThan(-0.05);
  });
});
describe('kvartira eshigi va xona soni', () => {
  for (const [nm, fl, r] of [['45 × 15 m', 12, box(0, 0, 45, 15)], ['30 × 15 m', 9, box(0, 0, 30, 15)], ['L 21 × 21 m', 9, [[0, 0], [21, 0], [21, 15], [15, 15], [15, 21], [0, 21]]]] as [string, number, XY[]][]) it(`${nm}, ${fl} qavat: eshik oldida ≥ 1,1 m yoʻlak (zina yonidagi tasma emas)`, () => {
    const { P } = plan(fl, r), M = P.sections.flatMap(s => s.mop), S = [...P.stairs, ...P.lifts], on = (x: XY) => M.some(q => inR(x, q)) && !S.some(q => inR(x, q));
    for (const a of P.apts) {
      const dirs: XY[] = Array.from({ length: 72 }, (_, k) => [Math.cos(k * Math.PI / 36), Math.sin(k * Math.PI / 36)]);
      // yoʻlak tomonga kamida bitta yoʻnalishda 1,1 m ochiq (eshik nuqtasi devorda turadi)
      expect(dirs.some(d => [0.3, 0.7, 1.05].every(t => [-0.35, 0, 0.35].every(w => on([a.door[0] + d[0] * t - d[1] * w, a.door[1] + d[1] * t + d[0] * w])))), `${a.rooms}x ${a.area.toFixed(0)} m²`).toBe(true);
    }
  });
  it('66 × 15 m, orqasi ikki chetda berk: burchakdagi kvartirada faqat torets derazasi (6,5 m) — xona soni fasadga qarab (har yorugʻ xonaga 3 m, 10 % gacha kam)', () => {
    clearAptCaches(); const p = planApartments(docOf(9, box(0, 0, 66, 15), box(0, 15, 16.5, 39), box(49.5, 15, 66, 39))).find(q => q.bid === 'B')!, P = sectionPlan(p)!;
    const lit = (a: typeof P.apts[0]) => a.mods.reduce((t, i) => t + Math.hypot(p.layout.mods[i].b[0] - p.layout.mods[i].a[0], p.layout.mods[i].b[1] - p.layout.mods[i].a[1]), 0);
    expect(P.chainDrop ?? 0).toBe(0); expect(P.apts.length).toBeGreaterThanOrEqual(12);
    for (const a of P.apts) if ((a.rooms || 1) > 1) expect(lit(a)).toBeGreaterThanOrEqual(2.7 * (a.rooms + 1) - 1e-6);
  }, 60000);
  it('36, 45, 46,5 m li blok, 12 qavat: 90 m² dan katta oʻtma kvartira kamida 3 xonali (oraliq hisobda deraza toʻri mos kelmay 2 xonali boʻlib qolardi)', () => {
    for (const [L, D] of [[36, 15], [45, 16], [46.5, 15]]) {
      const c = plan(12, box(0, 0, L, D)), big = c.P.apts.filter(a => a.area > 90); expect(c.bad, `${L}×${D}`).toEqual([]);
      expect(big.length, `${L}×${D}`).toBeGreaterThan(0); for (const a of big) expect(a.rooms, `${L}×${D}: ${a.area.toFixed(0)} m²`).toBeGreaterThanOrEqual(3);
    }
  }, 60000);
});
describe('bino uchlarini moslash (fitEnds): ortiqcha uch qoʻshni seksiyaga (egasi, 7- va 13-belgilar)', () => {
  const L = (a: number, b: number, D: number): XY[] => [[0, 0], [a, 0], [a, D], [D, D], [D, b], [0, b]];
  const run = (doc: Project) => { clearAptCaches(); const f = fitEnds(doc); return { f, d2: { ...doc, buildings: f.buildings } as Project }; };
  it('L 33 × 33 m, 5 qavat, ikki tomonda qoʻshni: 12 m li boʻsh uch qoʻshniga oʻtadi, umumiy maydon oʻzgarmaydi', () => {
    const doc = docOf(5, L(33, 33, 15), box(33, 0, 53, 15), box(0, 33, 15, 53)), S = (d: Project) => d.buildings.reduce((t, b) => t + area(ringIn(d, b.id)), 0);
    expect(look(doc).drop).toBeGreaterThan(10);
    const { f, d2 } = run(doc); expect(f.moves.length).toBe(1); expect(f.moves[0].to).toMatch(/^n[12]$/); expect(f.left).toEqual([]);
    expect(Math.abs(S(d2) - S(doc))).toBeLessThan(0.5);
    for (const b of d2.buildings) { const c = look(d2, b.id); expect(c.drop, b.id).toBe(0); expect(c.bad, b.id).toEqual([]); }
  });
  it('8 m li qanotli burchak seksiyasi (Olmaota): kalta tomoni 6 m ga tushadi, tekshiruvlar oʻtadi', () => {
    const doc = docOf(9, L(23, 23, 15), box(23, 0, 53, 15), box(0, 23, 15, 53)), o = look(doc); expect(o.bad.length > 0 || o.drop > 0.3).toBe(true);   // 8 m li tomon: yo tekshiruvdan oʻtmaydi, yo 2 m i boʻsh qoladi
    const { f, d2 } = run(doc); expect(f.moves.length).toBeGreaterThan(0); for (const b of d2.buildings) expect(look(d2, b.id).bad, b.id).toEqual([]);
    const r = ringIn(d2, 'B'), e = (k: 0 | 1) => Math.max(...r.map(p => p[k])) - 15; expect(Math.min(e(0), e(1))).toBeLessThan(6.05); expect(Math.min(e(0), e(1))).toBeGreaterThan(5.5);
  });
  it('qoʻshnisi yoʻq uch — massiv reja tugagan joygacha qisqaradi; shorten: false — tegilmaydi', () => {
    const doc = docOf(12, L(24, 24, 12.5)); expect(look(doc).drop).toBeGreaterThan(3);
    const { d2 } = run(doc), c = look(d2); expect(c.drop).toBe(0); expect(c.bad).toEqual([]); expect(area(ringIn(d2, 'B'))).toBeLessThan(area(ringIn(doc, 'B')) - 40);
    clearAptCaches(); expect(fitEnds(doc, { shorten: false }).moves).toEqual([]);
  });
  it('boʻsh uchi yoʻq bino va qoʻlda tahrirlangan reja oʻzgarmaydi', () => {
    const a = docOf(9, box(0, 0, 36, 15)); clearAptCaches(); expect(fitEnds(a).moves).toEqual([]);
    const b = docOf(5, L(33, 33, 15), box(33, 0, 53, 15), box(0, 33, 15, 53)); (b.buildings[0] as any).planEdit = { apts: [], rooms: [] }; clearAptCaches(); expect(fitEnds(b).moves.filter(m => m.bid === 'B')).toEqual([]);
  });
});
describe('kvartal generatori: burilish va oʻrta qanotlarda boʻsh joy qolmaydi (egasi, 8-, 14- va 15-belgilar)', () => {
  function quarter(typology: string, plot: XY[], depth: number, maxF: number): Project {
    let d = docOf(9) as Project; const fr = frame(d.origin), S = d.settings; d.site = { rings: [plot.map(p => fr.toGeo(p as never))] } as never;
    const r = generate(computePlan(d).blocks[0].rings[0], { ...DEFAULT_GEN, typology, depth, maxF, minF: 5, variant: 0, secLen: Math.min(DEFAULT_GEN.secLen, 45), maxLen: 45, maxProj: 6, seismic: S.seismic, norms: 'UZ' } as never, S.floorHeight, { use: 'turar', aptNet: S.aptNet, netToGross: S.netToGross } as never);
    d = apply(d, { type: 'replaceGroup', grp: 'g', sections: r.sections.map(x => ({ footprint: x.ring.map(fr.toGeo), floors: x.floors, nonRes: x.nonRes, use: x.use ?? 'turar', kind: x.kind, z0: x.z0, blind: x.blind })) } as never);
    return repairGen(d, { norms: 'UZ' }).doc;
  }
  for (const [t, plot, D, f] of [['uklaster', box(-60, -50, 60, 50), 15, 9], ['taroq', box(-60, -50, 60, 50), 15, 9]] as [string, XY[], number, number][]) it(`${t}, 120 × 100 m, ${f} qavat: har bino toʻla rejalangan, nuqson yoʻq`, () => {
    const d = quarter(t, plot, D, f); clearAptCaches(); expect(d.buildings.length).toBeGreaterThan(5);
    for (const b of d.buildings) { const c = look(d, b.id); expect(c.drop, b.id).toBeLessThan(0.31); expect(c.full, b.id).toBeGreaterThan(0.93); expect(c.bad, b.id).toEqual([]); }
  });
});
describe('qanotlar zanjiri: oʻtmas burchakda kalta qanot', () => {
  it('130° burchak, bir qanoti ichki burchakdan 6 m: zanjir tanib olinadi (avval qanot tomoni teskari olinardi)', () => {
    const c = wingChain([[0, 0], [12.89, 0], [12.89, 15], [6.99, 15], [-7.79, 32.62], [-19.28, 22.98]]); expect(c?.nodes.length).toBe(1); expect(c!.nodes[0].th).toBeCloseTo(130, 0);
  });
});
describe('teng seksiyalar bir xil reja oladi (egasi, L7.11: «yarmini yech, ikkinchisiga koʻchir»)', () => {
  const types = (floors: number, r: XY[], ...nb: XY[][]) => plan(floors, r, ...nb).P.apts.map(a => `${a.rooms}x ${a.area.toFixed(0)}`).sort();
  const mirror = (r: XY[]) => r.map(p => [60 - p[0], p[1]] as XY).reverse(), start = (r: XY[], k: number) => [...r.slice(k), ...r.slice(0, k)];
  const corner: XY[] = [[0, 0], [27, 0], [27, 15], [15, 15], [15, 21], [0, 21]], row = box(0, 0, 33, 15), wall = box(33, 0, 57, 15);
  it('koʻzgu kabi teng burchak seksiyasi (U kvartalning ikki yarmi) va boshqa uchdan boshlangan kontur', () => {
    const a = types(9, corner); expect(a.length).toBeGreaterThanOrEqual(5);
    for (const r of [mirror(corner), start(corner, 3), start(mirror(corner), 2)]) expect(types(9, r)).toEqual(a);
  });
  it('bir uchi qoʻshniga tutash toʻgʻri seksiya va uning koʻzgusi', () => {
    expect(types(12, mirror(row), mirror(wall))).toEqual(types(12, row, wall));
  });
  it('koʻzgudan qaytgan rejada har kvartira oʻz derazalari va eshigi bilan', () => {
    for (const r of [corner, mirror(corner)]) { const c = plan(9, r); expect(c.bad).toEqual([]); for (const a of c.P.apts) { expect(a.mods.length).toBeGreaterThan(0); expect(area(a.ring)).toBeGreaterThan(0); expect(a.ring.some((p, k) => { const q = a.ring[(k + 1) % a.ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return Math.abs((a.door[0] - p[0]) * (q[1] - p[1]) - (a.door[1] - p[1]) * (q[0] - p[0])) / L < 0.05; })).toBe(true); } }
  });
  it('butun E bino (78 m, 12 qavat): ikki yon qanot bir xil, lift kvartiraga tegib turmaydi', () => {
    const E: XY[] = [[0, 0], [78, 0], [78, 39], [63, 39], [63, 15], [46.5, 15], [46.5, 39], [31.5, 39], [31.5, 15], [15, 15], [15, 39], [0, 39]], c = plan(12, E);
    expect(c.bad).toEqual([]); const on = (a: { ring: XY[] }, lo: number, hi: number) => a.ring.every(p => p[0] > lo - 0.1 && p[0] < hi + 0.1 && p[1] > 14.9);
    const wing = (lo: number, hi: number) => c.P.apts.filter(a => on(a, lo, hi)).map(a => `${a.rooms}x ${a.area.toFixed(0)}`).sort();
    expect(wing(0, 15).length).toBeGreaterThan(1); expect(wing(63, 78)).toEqual(wing(0, 15));
  }, 30000);
});
describe('yadro: tomoni, lift soni va yoʻlak (23.12)', () => {
  const mid = (qs: XY[][]): XY => { const c = qs.map(q => [q.reduce((t, p) => t + p[0], 0) / q.length, q.reduce((t, p) => t + p[1], 0) / q.length]); return [c.reduce((t, p) => t + p[0], 0) / c.length, c.reduce((t, p) => t + p[1], 0) / c.length]; };
  it('toʻgʻri blok: yadro tomoni deraza modullari soniga bogʻliq emas, yoʻlak bitta boʻlak — kontur qaysi burchakdan boshlansa ham, koʻcha boʻylab burilganda ham', () => {
    for (const [L, D] of [[33, 15], [45, 15], [60, 16]]) for (const deg of [0, 26]) for (const k of [0, 1, 2, 3]) {
      const a = deg * Math.PI / 180, R = (p: XY): XY => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)], B = (p: XY): XY => [p[0] * Math.cos(a) + p[1] * Math.sin(a), -p[0] * Math.sin(a) + p[1] * Math.cos(a)];
      const r = box(0, 0, L, D).map(R), ring = [...r.slice(k), ...r.slice(0, k)], id = `${L}×${D} ${deg}° k=${k}`;
      const side = (mods: Parameters<typeof rulePlan>[1]) => { const pl = rulePlan(ring, mods, [45, 35, 15, 5], 'M', null, [], undefined, { floors: 9, topZ: 26.4 }); for (const s of pl.sections) expect(s.mop.length, `${id}: yoʻlak`).toBe(1); return Math.sign(B(mid(pl.stairs))[1] - D / 2); };
      expect(side(layoutSection(ring, () => false).mods), id).toBe(side([]));
    }
  }, 30000);
  it('jonli namunadagi 13 bino (koordinatalari yaxlitlangan, tomonlari 1–2 sm ga farq qiladi): yadro tomoni almashmaydi, yer osti avtoturargohi shunga bogʻliq', () => {
    const nm = JSON.parse(fs.readFileSync(new URL('../fixtures/parkovka/namuna.json', import.meta.url), 'utf8')) as { A: XY[]; blds: XY[][] }, c = mid([nm.A]);
    // h — hovli (uchastka markazi), k — koʻcha tomonda
    const s = nm.blds.map(b => {
      const L = b.map((p, i) => Math.hypot(b[(i + 1) % b.length][0] - p[0], b[(i + 1) % b.length][1] - p[1])), i = L[0] >= L[1] ? 0 : 1, n: XY = [-(b[i + 1][1] - b[i][1]), b[i + 1][0] - b[i][0]], m = mid([b]), v = (p: XY) => (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1];
      return rulePlan(b, [], [0.3, 0.4, 0.2, 0.1]).stairs.map(q => v(mid([q])) * v(c) > 0 ? 'h' : 'k').join('');
    });
    expect(s.join(' ')).toBe('hh h k k k h k k h k k h h');
  }, 30000);
  it('orqasining (shimolining) 15–30 m qismi berk blok 45 × 15: ikki yadroning liftlari oʻsha berk devorda', () => {
    const c = plan(9, box(0, 0, 45, 15), box(15, 15, 30, 30)); expect(c.bad).toEqual([]); expect(c.P.sections.length).toBe(2);
    for (const s of c.P.sections) { const q = mid(s.lifts); expect(q[1]).toBeGreaterThan(7.5); expect(q[0]).toBeGreaterThan(15); expect(q[0]).toBeLessThan(30); }
  }, 30000);
  it('lift soni har seksiyaning oʻz maydonidan, lift bino konturidan chiqmaydi: L 60 × 60 m va U 60 m, 16 qavat', () => {
    const L: XY[] = [[0, 0], [60, 0], [60, 15], [15, 15], [15, 60], [0, 60]], U: XY[] = [[0, 0], [60, 0], [60, 36], [45, 36], [45, 15], [15, 15], [15, 36], [0, 36]];
    for (const r of [L, U]) { const c = plan(16, r); for (const s of c.P.sections) { expect(s.lifts.length).toBeGreaterThanOrEqual(2); for (const q of s.lifts) for (const p of q) { const g: XY = mid([q]); expect(inR([p[0] + (g[0] - p[0]) * 0.02, p[1] + (g[1] - p[1]) * 0.02], c.P.extRing ?? r), `lift ${p}`).toBe(true); } } }
  }, 30000);
});
