// 23.12 (egasi, «Qayerdan?» albomining qogʻoz nusxasidagi qalam chiziqlari): yoʻlak bino oʻqi boʻylab yuradi. Oʻtkir burchakda uchi balkon, burchak seksiyasining
// ikkinchi qanoti ichki burchakdan 6 m, liftlar ichki burchakda, zina chok yonida; qolgan boʻlak alohida seksiya
import { describe, it, expect } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { planApartments, clearAptCaches, tooSmall } from '../../src/core/apartments';
import { sectionChecks, sectionPlan } from '../../src/core/floorplan';
import { starOf } from '../../src/core/axisplan';
import { fitEnds } from '../../src/core/fitends';
import { RING } from '../../src/core/sectionplan';

const ORIGIN: [number, number] = [69.44106, 41.291];
/** oʻtkir (yoki oʻtmas) burchak: ichki burchagi deg °, tashqi fasadlari a va b m, eni w */
const vee = (a: number, b: number, w: number, deg: number, rot = 0): XY[] => {
  const t = deg * Math.PI / 180, U: XY = [Math.cos(t), Math.sin(t)], s = w / Math.tan(t / 2), c = Math.cos(rot * Math.PI / 180), q = Math.sin(rot * Math.PI / 180);
  const R: XY[] = [[0, 0], [a, 0], [a, w], [s, w], [b * U[0] + w * U[1], b * U[1] - w * U[0]], [b * U[0], b * U[1]]];
  return R.map(p => [p[0] * c - p[1] * q, p[0] * q + p[1] * c]);
};
function look(floors: number, ring: XY[]) {
  const doc: Project = blankProject('b'); doc.origin = ORIGIN; doc.settings.aptMix = [45, 35, 15, 5] as never; const fr = frame(doc.origin);
  doc.buildings = [{ id: 'B', footprint: ring.map(p => fr.toGeo(p as never)), floors, nonRes: 1, use: 'turar' }] as never;
  clearAptCaches();
  const p = planApartments(doc)[0], P = sectionPlan(p)!, balc = P.balc ?? [];
  const parts = [...P.apts.map(a => a.ring), ...P.sections.flatMap(s => [...s.mop, ...s.stairs, ...s.lifts]), ...P.rooms.map(r => r.ring), ...balc];
  return { P, balc, box: p.ring, n: P.apts.length, secs: P.sections.length, bad: sectionChecks(p, doc.settings.floorHeight ?? 3).filter(c => c.ok === false).map(c => c.id), full: parts.reduce((t, r) => t + area(r), 0) / (area(p.ring) + balc.reduce((t, r) => t + area(r), 0)), eff: P.apts.reduce((t, a) => t + area(a.ring), 0) / area(p.ring) };
}
/** halqaning eng kichik ichki burchagi, ° */
const minAng = (r: XY[]): number => Math.min(...r.map((p, i) => { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], x = Math.atan2(a[1] - p[1], a[0] - p[0]) - Math.atan2(b[1] - p[1], b[0] - p[0]), d = ((x * 180 / Math.PI) % 360 + 360) % 360; return d; }));

describe('oʻq boʻylab reja: shaklni oʻqish', () => {
  it('V: ikki qanot, markaz oʻqlar kesishgan joyda, burchak boʻshliqlari 50° va 310°', () => {
    for (const rot of [0, 33]) {
      const s = starOf(vee(54, 42, 15, 50, rot))!;
      expect(s.arms.length).toBe(2); expect(s.gaps.map(g => Math.round(g.al)).sort((a, b) => a - b)).toEqual([50, 310]);
      expect(s.arms.map(a => Math.round((a.L + 7.5 / Math.tan(25 * Math.PI / 180)) * 10) / 10).sort((a, b) => a - b)).toEqual([42, 54]);
    }
  });
  it('toʻgʻri toʻrtburchak va notoʻgʻri koʻpburchak — yulduz emas', () => {
    expect(starOf([[0, 0], [40, 0], [40, 15], [0, 15]])).toBeNull(); expect(starOf([[0, 0], [30, 0], [36, 18], [15, 30], [-6, 18]])).toBeNull();
  });
});

describe('oʻtkir burchak (K2, K4)', () => {
  for (const [deg, a, b, fl] of [[50, 54, 42, 5], [50, 54, 42, 9], [55, 54, 42, 9], [45, 54, 42, 9], [50, 54, 42, 12], [65, 45, 33, 12]] as const) it(`${deg}°, ${a}/${b} m, ${fl} qavat: uchi balkon, burchak seksiyasi va qolgani, hamma tekshiruvdan oʻtadi`, () => {
    const c = look(fl, vee(a, b, 15, deg));
    expect(c.bad).toEqual([]); expect(c.secs).toBe(2);
    expect(c.balc.length).toBe(1); expect(area(c.balc[0])).toBeGreaterThan(15); expect(area(c.balc[0])).toBeLessThan(40);
    expect(Math.min(...c.P.apts.map(x => minAng(x.ring)))).toBeGreaterThan(80);
    expect(c.full).toBeGreaterThan(0.97); expect(c.eff).toBeGreaterThan(0.64);
  }, 30000);
  it('koʻcha boʻylab 33° burilgan binoda reja aynan oʻsha', () => {
    const k = (c: ReturnType<typeof look>) => ({ bad: c.bad, secs: c.secs, areas: c.P.apts.map(a => Math.round(a.area)).sort((x, y) => x - y) });
    expect(k(look(9, vee(54, 42, 15, 50, 33)))).toEqual(k(look(9, vee(54, 42, 15, 50))));
  }, 30000);
  it('28 m dan baland binoda zina derazasiz (N2), ichki burchakdagi xolda; past binoda ichki fasadda, chok yonida', () => {
    const hi = look(12, vee(54, 42, 15, 50)), lo = look(9, vee(54, 42, 15, 50)); expect(hi.P.pressStairs?.length).toBe(1); expect(lo.P.pressStairs ?? []).toEqual([]);
    expect(lo.P.joints!.length).toBe(1); const [a, b] = lo.P.joints![0], L = Math.hypot(b[0] - a[0], b[1] - a[1]), far = (q: XY[]) => Math.max(...q.map(p => Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L));
    expect(Math.min(...lo.P.stairs.map(far))).toBeLessThan(3.1);     // zina eni 2,8 m, chok devoriga tutash
  }, 30000);
});

/** Y: uch qanot 120° da, markazdan uzunligi a, eni w */
const why = (a: number, w: number, rot = 0): XY[] => [0, 1, 2].flatMap(k => {
  const t = (90 + 120 * k + rot) * Math.PI / 180, u: XY = [Math.cos(t), Math.sin(t)], n: XY = [-u[1], u[0]], q = t + Math.PI / 3, c = w / 2 / Math.cos(Math.PI / 6);
  return [[u[0] * a - n[0] * w / 2, u[1] * a - n[1] * w / 2], [u[0] * a + n[0] * w / 2, u[1] * a + n[1] * w / 2], [Math.cos(q) * c, Math.sin(q) * c]] as XY[];
});
/** nuqta qaysi seksiyaning umumiy joylarida */
const pin = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

describe('Y shakl (egasi, «Qayerdan?» 7- va 8-bet)', () => {
  it('yulduz: uch qanot, uch ichki burchak 120°', () => { const s = starOf(why(36, 15))!; expect(s.arms.length).toBe(3); expect(s.gaps.map(g => Math.round(g.al))).toEqual([120, 120, 120]); });
  for (const [a, w, fl] of [[36, 15, 5], [36, 15, 9], [36, 15, 16], [27, 15, 5], [27, 15, 12], [21, 12.5, 9], [21, 12.5, 16]] as const) it(`qanoti ${a} m, eni ${w} m, ${fl} qavat: markaz bitta seksiya, uch qanotga yoʻlak, qolgani alohida; hamma tekshiruvdan oʻtadi`, () => {
    const c = look(fl, why(a, w)); expect(c.bad).toEqual([]);
    // markazdagi seksiya yoʻlagi uch qanotga ham kiradi: ichki burchakdan 1 m narida ham shu seksiya yoʻlagi
    const foot = w / 2 * Math.tan(Math.PI / 6), hub = c.P.sections.filter(s => s.mop.some(m => pin([0.05, 0.05], m))); expect(hub.length).toBe(1);
    for (const k of [0, 1, 2]) { const t = (90 + 120 * k) * Math.PI / 180, q: XY = [Math.cos(t) * (foot + 1), Math.sin(t) * (foot + 1)]; expect(hub[0].mop.some(m => pin([q[0] + 0.01, q[1] + 0.01], m)), `qanot ${k}`).toBe(true); }
    expect(c.full).toBeGreaterThan(0.97); expect(c.eff).toBeGreaterThan(0.62);
    // ikki qanotda chok ichki burchakdan 6 m gacha (QMQ 2.01.03-19, 3.1.1)
    for (const [p, q] of c.P.joints ?? []) { const m = Math.hypot((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); expect(m).toBeGreaterThan(foot + 5.9); }
    expect((c.P.joints ?? []).filter(([p, q]) => Math.hypot((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < foot + 6.1).length).toBeGreaterThanOrEqual(2);
  }, 60000);
  it('santimetrgacha yaxlitlangan konturda (chizilgan yoki import qilingan bino) oʻqlar toʻri har qanotga alohida, reja oʻsha', () => {
    const cm = (r: XY[]) => r.map(p => p.map(v => Math.round(v * 100) / 100) as XY), k = (c: ReturnType<typeof look>) => ({ bad: c.bad, secs: c.secs, n: c.P.apts.length });
    expect(k(look(5, cm(why(27, 15))))).toEqual(k(look(5, why(27, 15))));
  }, 60000);
  it('koʻcha boʻylab 17° burilgan binoda reja aynan oʻsha', () => {
    const k = (c: ReturnType<typeof look>) => ({ bad: c.bad, secs: c.secs, areas: c.P.apts.map(a => Math.round(a.area)).sort((x, y) => x - y) });
    expect(k(look(5, why(36, 15, 17)))).toEqual(k(look(5, why(36, 15))));
  }, 60000);
});

/** plyus: x boʻylab a, y boʻylab b m, qanotlar eni w */
const cross = (a: number, b: number, w: number, rot = 0): XY[] => {
  const g = a / 2, h = b / 2, k = w / 2, c = Math.cos(rot * Math.PI / 180), q = Math.sin(rot * Math.PI / 180), R: XY[] = [[-k, -h], [k, -h], [k, -k], [g, -k], [g, k], [k, k], [k, h], [-k, h], [-k, k], [-g, k], [-g, -k], [-k, -k]];
  return R.map(p => [p[0] * c - p[1] * q, p[0] * q + p[1] * c]);
};
const plus = (a: number, w: number, rot = 0): XY[] => cross(a, a, w, rot);
describe('plyus (egasi, «Qayerdan?» E5: «PLYUS SHAKL MUSTAHKAM, CHOK OʻRTADA KERAK MAS»)', () => {
  const far = (p: XY[]) => Math.max(...p.map(q => Math.hypot(q[0], q[1])));
  // egasi, 23.12 13:01: «qanotlar meʼyordagi 6 m dan bir tomonni oshirmaysan, shu bilan hal boladi»: chiqiq chegarasi (QMQ 2.01.03-19, 3.1.1) choksiz ham saqlanadi
  for (const [a, b, w, fl] of [[39, 39, 13, 5], [39, 39, 13, 9], [39, 39, 13, 12], [45, 45, 15, 5], [45, 45, 15, 9], [45, 45, 15, 12], [45, 33, 13, 5], [45, 33, 13, 12]] as const) it(`${a} × ${b} m, eni ${w} m, ${fl} qavat: bir oʻqdagi ikki qanot 6 m da tugaydi, ikkinchi oʻq toʻliq uzunlikda; bitta seksiya, chok ham, ogohlantirish ham yoʻq`, () => {
    const r = cross(a, b, w), c = look(fl, r), pts = c.P.apts.flatMap(x => x.ring), X = Math.max(...pts.map(p => Math.abs(p[0]))), Y = Math.max(...pts.map(p => Math.abs(p[1])));
    expect(c.bad).toEqual([]); expect(c.secs).toBe(1); expect(c.P.joints ?? []).toEqual([]); expect(c.P.chainExt ?? 0).toBe(0);
    expect(Math.max(X, Y)).toBeCloseTo(a / 2, 1); expect(Math.min(X, Y)).toBeCloseTo(w / 2 + 6, 1);
    const off = (c.P.unbuilt ?? []).reduce((t, q) => t + area(q), 0), built = area(r) - off; expect(off).toBeCloseTo((b - w - 12) * w, 0);
    expect(c.P.lifts.length).toBe(2); for (const l of c.P.lifts) expect(far(l)).toBeLessThan(w / 2);
    expect(Math.min(...c.P.apts.map(x => minAng(x.ring)))).toBeGreaterThan(89);       // kvartira devorlari fasadga tik yoki parallel
    expect(c.full * area(r) / built).toBeGreaterThan(0.98); expect(c.eff * area(r) / built).toBeGreaterThan(0.74);
  }, 60000);
  /** qanotlari har xil: chap, oʻng, tepa, past chiqiqlar (ichki burchakdan, m) */
  const uneven = (l: number, r: number, u: number, d: number, w: number): XY[] => { const k = w / 2; return [[-k, -k - d], [k, -k - d], [k, -k], [k + r, -k], [k + r, k], [k, k], [k, k + u], [-k, k + u], [-k, k], [-k - l, k], [-k - l, -k], [-k, -k]]; };
  for (const [l, r, u, d] of [[13, 13, 13, 5], [16, 10, 13, 8], [13, 13, 5, 5], [13, 5, 13, 5]] as const) for (const fl of [5, 12]) it(`qanotlari ${l}, ${r}, ${u} va ${d} m, ${fl} qavat: bitta seksiya, hamma tekshiruvdan oʻtadi`, () => {
    const c = look(fl, uneven(l, r, u, d, 13)), off = (c.P.unbuilt ?? []).reduce((t, q) => t + area(q), 0), all = area(uneven(l, r, u, d, 13));
    expect(c.bad).toEqual([]); expect(c.secs).toBe(1); expect(c.P.chainExt ?? 0).toBe(0); expect(c.n).toBeGreaterThanOrEqual(8); expect(c.full * all / (all - off)).toBeGreaterThan(0.98);
    // qisqargani — faqat bir oʻqning 6 m dan uzun qanotlari
    expect(off).toBeCloseTo(13 * Math.min(Math.max(0, l - 6) + Math.max(0, r - 6), Math.max(0, u - 6) + Math.max(0, d - 6)), 0);
  }, 60000);
  it('bitta zinaga kvartiralar 500 m² dan oshmaydi (188-band): 12 qavatda eni 15 m, uzuni 45 m — ikki zina, biri markazda derazasiz, ikkinchisi fasadda', () => {
    const c = look(12, plus(45, 15)), one = look(12, plus(39, 13)); expect(one.P.stairs.length).toBe(1); expect(c.P.stairs.length).toBe(2); expect(c.P.pressStairs!.length).toBe(1);
    expect(far(c.P.pressStairs![0])).toBeLessThan(7.5); expect(Math.max(...c.P.stairs.map(far))).toBeGreaterThan(9);
  }, 60000);
  it('toʻrt qanoti bir xil boʻlsa, shimoldan janubga yaqin oʻq uzun qoladi: uzun korpus kvartiralari sharq va gʻarbga qaraydi', () => {
    for (const rot of [0, 20, 60, 90, 130]) for (const cw of [false, true]) {
      const r = plus(39, 13, rot), c = look(5, cw ? [...r].reverse() : r), q = c.P.apts.flatMap(x => x.ring).reduce((m, p) => Math.hypot(...p) > Math.hypot(...m) ? p : m);
      expect(c.bad).toEqual([]); expect(Math.abs(q[1]), `${rot}°`).toBeGreaterThan(Math.abs(q[0]));      // markazdan eng uzoq burchak uzun oʻq uchida
    }
  }, 60000);
  it('«Bino uchlarini moslash»: hajm ham shu shaklga keladi (6 m li ikki qanot), reja oʻzgarmaydi', () => {
    const r = plus(39, 13, 17), doc: Project = blankProject('b'); doc.origin = ORIGIN; doc.settings.aptMix = [45, 35, 15, 5] as never; const fr = frame(doc.origin);
    doc.buildings = [{ id: 'B', footprint: r.map(p => fr.toGeo(p as never)), floors: 5, nonRes: 1, use: 'turar' }] as never; clearAptCaches();
    const f = fitEnds(doc); expect(f.moves.length).toBe(2); expect(area(f.buildings[0].footprint.map(p => fr.toLocal(p as never)))).toBeCloseTo(39 * 13 + 2 * 6 * 13, 0);
    const a = look(5, r), b = look(5, f.buildings[0].footprint.map(p => fr.toLocal(p as never)) as XY[]); expect(b.bad).toEqual([]); expect(b.P.unbuilt ?? []).toEqual([]);
    expect(b.P.apts.map(x => Math.round(x.area)).sort((x, y) => x - y)).toEqual(a.P.apts.map(x => Math.round(x.area)).sort((x, y) => x - y));
  }, 60000);
  it('57 × 57 m, eni 15 m, 12 qavat: markaz va toʻrt qanotning 6 m li boʻlagi — derazasiz bosimli zinali bitta seksiya, qanotlarning qolgani alohida', () => {
    const c = look(12, plus(57, 15)); expect(c.bad).toEqual([]); expect(c.secs).toBe(5);
    expect(c.P.pressStairs!.length).toBe(1); expect(far(c.P.pressStairs![0])).toBeLessThan(7.5);       // markazniki derazasiz (N2), qanotlarniki fasadda
    expect(c.P.joints!.length).toBe(4); for (const [p, q] of c.P.joints!) { const m = Math.hypot((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); expect(m).toBeGreaterThan(7.5 + 5.3); expect(m).toBeLessThan(7.5 + 6.05); }
    const hub = c.P.sections.filter(s => s.stairs.some(q => far(q) < 7.5)); expect(hub.length).toBe(1); expect(hub[0].lifts.every(l => far(l) < 7.5)).toBe(true);
    expect(c.full).toBeGreaterThan(0.97); expect(c.eff).toBeGreaterThan(0.68);
  }, 60000);
  it('koʻcha boʻylab 33° burilgan binoda reja aynan oʻsha', () => {
    const k = (c: ReturnType<typeof look>) => ({ bad: c.bad, secs: c.secs, areas: c.P.apts.map(a => Math.round(a.area)).sort((x, y) => x - y) });
    expect(k(look(5, plus(39, 13, 33)))).toEqual(k(look(5, plus(39, 13))));
  }, 60000);
});

/** T: tana L × w, ustun eni w, tanadan s m yuqoriga, x — ustunning chap cheti */
const tee = (L: number, s: number, w: number, x: number, rot = 0): XY[] => {
  const c = Math.cos(rot * Math.PI / 180), q = Math.sin(rot * Math.PI / 180), R: XY[] = [[0, 0], [L, 0], [L, w], [x + w, w], [x + w, w + s], [x, w + s], [x, w], [0, w]];
  return R.map(p => [p[0] * c - p[1] * q, p[0] * q + p[1] * c]);
};
describe('T shakl (egasi, «Qayerdan?» E2: ustunning «6» m li boʻlagi tana bilan bitta seksiya, yoʻlak tana boʻylab, yadro ustun boshida)', () => {
  for (const [L, s, x, rest] of [[39, 24, 13.25, true], [45, 21, 16.25, true], [45, 9, 16.25, false]] as const) it(`${L} + ${s} m, eni 12,5 m, 12 qavat: ${rest ? 'tana va chiqiq bitta seksiya, ustunning qolgani alohida' : 'bitta seksiya, ustunning 6 m dan ortigʻi qurilmaydi'}`, () => {
    const c = look(12, tee(L, s, 12.5, x)), mid = x + 6.25; expect(c.bad).toEqual([]); expect(c.secs).toBe(rest ? 2 : 1);
    // tana seksiyasi: yadro ustun boshidagi qorongʻi joyda, yoʻlak ikki tomonga
    const bar = c.P.sections.filter(q => q.mop.some(m => pin([mid + 0.03, 6.25], m))); expect(bar.length).toBe(1);
    for (const q of [...bar[0].stairs, ...bar[0].lifts]) for (const p of q) { expect(p[0]).toBeGreaterThan(x - 0.05); expect(p[0]).toBeLessThan(x + 12.55); expect(p[1]).toBeGreaterThan(6.9); }
    for (const d of [-7.2, 7.2]) expect(bar[0].mop.some(m => pin([mid + d, 6.25], m)), `yoʻlak ${d}`).toBe(true);   // ichki burchaklardan nariga; qancha — 12 m li yoʻl chegarasiga bogʻliq (175-band)
    // chok tutashuvdan 5,4–6 m narida (QMQ 2.01.03-19, 3.1.1)
    if (rest) { expect(c.P.joints!.length).toBe(1); const [p, q] = c.P.joints![0], y = (p[1] + q[1]) / 2 - 12.5; expect(y).toBeGreaterThan(5.3); expect(y).toBeLessThan(6.05); } else expect(c.P.joints ?? []).toEqual([]);
    expect(Math.min(...c.P.apts.map(a => minAng(a.ring)))).toBeGreaterThan(89); expect(c.full).toBeGreaterThan(0.93); expect(c.eff).toBeGreaterThan(0.72);
  }, 60000);
  for (const [L, s, x] of [[39, 24, 12], [45, 21, 15], [45, 9, 15]] as const) it(`${L} + ${s} m, ustuni chetroqda, 5 qavat: zina derazali — yoʻlakning narigi yonida, orqa fasadda (ShNQ 2.08.01-24, 168-band)`, () => {
    const c = look(5, tee(L, s, 12.5, x)); expect(c.bad).toEqual([]); expect(c.eff).toBeGreaterThan(0.77); expect(c.P.pressStairs ?? []).toEqual([]);
    const bar = c.P.sections.filter(q => q.mop.some(m => pin([x + 6.28, 6.5], m))); expect(bar.length).toBe(1); expect(Math.min(...bar[0].stairs[0].map(p => p[1]))).toBeLessThan(0.05);
    for (const q of bar[0].lifts) for (const p of q) { expect(p[0]).toBeGreaterThan(x - 0.05); expect(p[0]).toBeLessThan(x + 12.55); expect(p[1]).toBeGreaterThan(6.9); }
  }, 60000);
  it('koʻcha boʻylab 33° burilgan binoda reja aynan oʻsha', () => {
    const k = (c: ReturnType<typeof look>) => ({ bad: c.bad, secs: c.secs, areas: c.P.apts.map(a => Math.round(a.area)).sort((x, y) => x - y) });
    expect(k(look(12, tee(39, 24, 12.5, 13.25, 33)))).toEqual(k(look(12, tee(39, 24, 12.5, 13.25))));
  }, 60000);
});

/** taroq: tana L × w, bir tomonida [chap cheti, eni] tishlar, uzunligi s m */
const comb = (L: number, w: number, teeth: [number, number][], s: number, rot = 0): XY[] => {
  const c = Math.cos(rot * Math.PI / 180), q = Math.sin(rot * Math.PI / 180), R: XY[] = [[0, 0], [L, 0], [L, w], ...[...teeth].reverse().flatMap(([x, t]): XY[] => [[x + t, w], [x + t, w + s], [x, w + s], [x, w]]), [0, w]];
  return R.map(p => [p[0] * c - p[1] * q, p[0] * q + p[1] * c]);
};
describe('taroq (egasi, «Qayerdan?» E6: chok oʻrtada, yarmi — tana va tishning 6 m li boʻlagi bitta seksiya, ikkinchi yarmi «ZERKALNO»)', () => {
  for (const fl of [9, 12]) it(`75 m, tishlari 24 m, ${fl} qavat: toʻrt seksiya, ikki yarmi koʻzgu`, () => {
    const c = look(fl, comb(75, 15, [[10, 15], [50, 15]], 24)); expect(c.bad).toEqual([]); expect(c.secs).toBe(4); expect(c.P.joints!.length).toBe(3); expect(c.eff).toBeGreaterThan(0.72); expect(c.full).toBeGreaterThan(0.93);
    // choklar: tana oʻrtasida va har tishda tutashuvdan 5,4–6 m narida
    const js = c.P.joints!.map(([p, q]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]).sort((a, b) => a[0] - b[0]); expect(js[1][0]).toBeCloseTo(37.5, 1); for (const k of [0, 2]) { expect(js[k][1] - 15).toBeGreaterThan(5.3); expect(js[k][1] - 15).toBeLessThan(6.05); }
    // ikki yarmi koʻzgu, har birining liftlari oʻz tishi boshida
    const mid = (r: XY[]): XY => [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length], at = c.P.apts.map(a => ({ m: mid(a.ring), a: a.area }));
    for (const q of at) expect(at.some(z => Math.hypot(75 - q.m[0] - z.m[0], q.m[1] - z.m[1]) < 0.05 && Math.abs(q.a - z.a) < 0.3)).toBe(true);
    for (const x of [10, 50]) expect(c.P.lifts.filter(q => { const m = mid(q); return m[0] > x && m[0] < x + 15 && m[1] > 7.5 && m[1] < 15; }).length).toBeGreaterThan(1);
  }, 60000);
});

/** yonma-yon siljigan ikki korpus: pastkisi [0, a] × [0, w], ustkisi x dan boshlanadi, uzunligi b, s m yuqoriga surilgan */
const zed = (a: number, b: number, w: number, x: number, s: number, rot = 0): XY[] => {
  const c = Math.cos(rot * Math.PI / 180), q = Math.sin(rot * Math.PI / 180), R: XY[] = [[0, 0], [a, 0], [a, s], [x + b, s], [x + b, s + w], [x, s + w], [x, w], [0, w]];
  return R.map(p => [p[0] * c - p[1] * q, p[0] * q + p[1] * c]);
};
describe('Z: yonma-yon siljigan korpuslar (egasi, «Qayerdan?» E3: ikkinchi korpus chiqiq «6» m boʻlguncha suriladi, chok birinchisining uchida, liftlar xoll oʻrtasida, zina chok yonida)', () => {
  const mid = (r: XY[]): XY => [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  for (const fl of [5, 9, 12]) it(`30 + 30 m, siljish 9 m, ${fl} qavat`, () => {
    const c = look(fl, zed(30, 30, 15, 15, 9)); expect(c.bad).toEqual([]); expect(c.secs).toBe(2); expect(c.P.joints!.length).toBe(1); expect(c.full).toBeGreaterThan(0.93); expect(c.eff).toBeGreaterThan(0.72);
    const [p, q] = c.P.joints![0]; expect(Math.abs(p[0] - q[0])).toBeLessThan(0.02);
    // koʻrinish ikki tomondan ham bir xil: chok birinchi korpusning uchida, ikkinchisi undan 6 m chiqib turadi
    const R = c.P.extRing!, xs = R.map(v => v[0]), ys = R.map(v => v[1]), H = Math.max(...ys) - Math.min(...ys); expect(H).toBeCloseTo(21, 1); expect(c.P.slid).toBeCloseTo(3, 1); expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(52);
    // birinchi seksiya: liftlar chokdan 15 m gacha, zina ham
    const jx = (p[0] + q[0]) / 2, main = c.P.sections.reduce((a, b) => a.apts.length >= b.apts.length ? a : b); for (const l of main.lifts) expect(Math.abs(mid(l)[0] - jx)).toBeLessThan(15); for (const l of main.stairs) expect(Math.abs(mid(l)[0] - jx)).toBeLessThan(15);
  }, 60000);
  it('koʻcha boʻylab 33° burilgan binoda reja aynan oʻsha', () => {
    const k = (c: ReturnType<typeof look>) => ({ bad: c.bad, secs: c.secs, areas: c.P.apts.map(a => Math.round(a.area)).sort((x, y) => x - y) });
    expect(k(look(5, zed(30, 30, 15, 15, 9, 33)))).toEqual(k(look(5, zed(30, 30, 15, 15, 9))));
  }, 60000);
});

/** konturni markaz atrofida buradi, ° */
const turned = (r: XY[], deg: number): XY[] => { const c = Math.cos(deg * Math.PI / 180), q = Math.sin(deg * Math.PI / 180); return r.map(p => [p[0] * c - p[1] * q, p[0] * q + p[1] * c]); };
/** santimetrgacha yaxlitlangan (chizilgan yoki import qilingan bino) */
const cm = (r: XY[]): XY[] => r.map(p => p.map(v => Math.round(v * 100) / 100) as XY);
/** kvartiraning tor qismi, m²: 2,4 × 2,4 m li kvadrat sigʻmaydigan joylar (kvartira devorlari yoʻnalishida oʻlchanadi) */
const thin = (r: XY[]): number => {
  let L = 0, u: XY = [1, 0]; r.forEach((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; } });
  const R = r.map((p): XY => [p[0] * u[0] + p[1] * u[1], p[1] * u[0] - p[0] * u[1]]), xs = R.map(p => p[0]), ys = R.map(p => p[1]), s = 0.2, k = 12, x0 = Math.min(...xs), y0 = Math.min(...ys), nx = Math.ceil((Math.max(...xs) - x0) / s), ny = Math.ceil((Math.max(...ys) - y0) / s);
  const on = Array.from({ length: nx }, (_, i) => Array.from({ length: ny }, (_, j) => pin([x0 + (i + 0.5) * s, y0 + (j + 0.5) * s], R))), wide = on.map(c => c.map(() => false));
  for (let i = 0; i + k <= nx; i++) for (let j = 0; j + k <= ny; j++) { let ok = true; for (let a = 0; ok && a < k; a++) for (let b = 0; ok && b < k; b++) ok = on[i + a][j + b]; if (ok) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) wide[i + a][j + b] = true; }
  return on.reduce((t, c, i) => t + c.filter((v, j) => v && !wide[i][j]).length, 0) * s * s;
};
const same = (c: ReturnType<typeof look>) => ({ bad: c.bad, secs: c.secs, areas: c.P.apts.map(a => Math.round(a.area)).sort((x, y) => x - y) });
const box = (w: number, h: number): XY[] => [[0, 0], [w, 0], [w, h], [0, h]];

describe('kichik villa va minora (egasi, «Qayerdan?» J7: zina fasad boʻylab burchakda, liftlar yonida, kvartiralar kichik xoll atrofida)', () => {
  for (const [w, h, fl, n] of [[14, 14, 5, 3], [14, 14, 9, 3], [16, 16, 5, 4], [16.5, 16.5, 12, 4]] as const) it(`${w} × ${h} m, ${fl} qavat: kamida ${n} kvartira, yadroni oʻrab olgan tor tasma yoʻq, hamma tekshiruvdan oʻtadi`, () => {
    const c = look(fl, box(w, h)); expect(c.bad).toEqual([]); expect(c.secs).toBe(1); expect(c.n).toBeGreaterThanOrEqual(n); expect(c.full).toBeGreaterThan(0.97); expect(c.eff).toBeGreaterThan(0.68);
    for (const a of c.P.apts) expect(thin(a.ring), `kvartira ${a.area.toFixed(0)} m²`).toBeLessThan(3);
    // zina fasad boʻylab yotadi: uzun tomoni tashqi devorda
    const R = c.P.stairs[0], on = R.map((p, i) => [p, R[(i + 1) % R.length]] as const).filter(([p, q]) => [0, 1].some(k => Math.abs(p[k] - q[k]) < 0.02 && (Math.abs(p[k] - Math.min(...c.box.map(v => v[k]))) < 0.02 || Math.abs(p[k] - Math.max(...c.box.map(v => v[k]))) < 0.02)));
    expect(Math.max(...on.map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1])))).toBeGreaterThan(5);
  }, 60000);
  it('koʻcha boʻylab 33° burilgan va santimetrgacha yaxlitlangan binoda reja aynan oʻsha', () => {
    expect(same(look(12, turned(box(16.5, 16.5), 33)))).toEqual(same(look(12, box(16.5, 16.5)))); expect(same(look(5, cm(turned(box(14, 14), 33))))).toEqual(same(look(5, box(14, 14))));
  }, 60000);
});

describe('qavatida uchta kvartira chiqmaydigan liftli minora (egasi, 23.12: «bitta seksiyada ikkita kvartira oʻzini oqlamaydi, bitta shaftada kamida ikkita lift»)', () => {
  const docOf = (fl: number, ...rings: XY[][]): Project => { const doc: Project = blankProject('b'); doc.origin = ORIGIN; doc.settings.aptMix = [45, 35, 15, 5] as never; const fr = frame(doc.origin); doc.buildings = rings.map((r, i) => ({ id: `B${i}`, footprint: r.map(p => fr.toGeo(p as never)), floors: fl, nonRes: 1, use: 'turar' })) as never; clearAptCaches(); return doc; };
  for (const [w, h, fl] of [[12, 12, 5], [12, 12, 12], [12, 12.5, 5], [12, 12.5, 12]] as const) it(`${w} × ${h} m, ${fl} qavat: kvartira joylanmaydi, bino ogohlantirish roʻyxatida`, () => {
    const doc = docOf(fl, box(w, h)); expect(planApartments(doc)).toEqual([]); expect(tooSmall(doc).map(b => b.id)).toEqual(['B0']);
  }, 60000);
  it('liftsiz past villada (3 qavat) ikki kvartira qoladi', () => { const doc = docOf(3, box(12, 12.5)); expect(planApartments(doc)[0].layout.apts.length).toBe(2); expect(tooSmall(doc)).toEqual([]); }, 60000);
  it('kattaroq minorada va qator ichidagi seksiyada qoida ishlamaydi', () => {
    const doc = docOf(9, box(14, 14), box(12, 12).map(([x, y]): XY => [x + 60, y]), box(30, 12).map(([x, y]): XY => [x + 72, y])); expect(planApartments(doc).map(p => p.bid)).toEqual(['B0', 'B1', 'B2']); expect(tooSmall(doc)).toEqual([]);
  }, 60000);
});

describe('bir xil uylar bir marta hisoblanadi', () => {
  it('joyi har xil 16,5 × 16,5 m li oltita uy: halqa bitta uydagidek bir marta izlanadi (aholi sonining oxirgi xonalari kesh kalitini buzmaydi)', () => {
    const fr = frame(ORIGIN), at = (dx: number, dy: number): XY[] => box(16.5, 16.5).map(([x, y]): XY => [x + dx, y + dy]), keep = RING.keep; let n = 0;
    const run = (fl: number, rings: XY[][]): number => { const doc: Project = blankProject('b'); doc.origin = ORIGIN; doc.settings.aptMix = [45, 35, 15, 5] as never; doc.buildings = rings.map((r, i) => ({ id: `B${i}`, footprint: r.map(p => fr.toGeo(p as never)), floors: fl, nonRes: 1, use: 'turar' })) as never; clearAptCaches(); n = 0; expect(planApartments(doc).length).toBe(rings.length); return n; };
    Object.defineProperty(RING, 'keep', { configurable: true, enumerable: true, get: () => { n++; return keep; } });
    try { const one = run(7, [at(0, 0)]); expect(one).toBeGreaterThan(0); expect(run(7, [at(61.3, 0), at(140.7, 20.1), at(0, 90.9), at(-120.2, 33.3), at(77.7, 155.5), at(-90.1, -140.4)])).toBe(0); }
    finally { Object.defineProperty(RING, 'keep', { configurable: true, enumerable: true, writable: true, value: keep }); }
  }, 120000);
});
