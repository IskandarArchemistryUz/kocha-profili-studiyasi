/**
 * Minora rejasi (egasi 09.12, chizmalarda belgilagan): kvadratga yaqin bino, tomonlari 21–25 m, 7 × 7 oraliq (3,0–3,6 m).
 * Uch oila — meʼyorni buzmaydiganlari variant sifatida (egasi: «meʼyorni buzmasa boʻldi, variant sifatida boʻlaveradi»):
 *  T1 — liftlar markaziy xollda, ularni 3 marshli zina oʻrab oladi (derazasiz → bosimli N2) + fasadda N1 zina (> 28 m) — 08.12 sxemasi;
 *  T2 — markaziy bosimli N2 zina, yonida liftlar ustuni va ombor, xoll atrofida 6 kvartira (28–50 m; ShNQ 2.08.01-24, 197-band);
 *  T3 — ≤ 28 m: fasadda lift shaxtasi + uni oʻrab olgan L1 zina (185-band: zina hajmida ≤ 2 lift), oʻrtada maydoncha.
 * Natija — finishPlan dan oldingi xom reja (sectionplan.planVariants ulaydi).
 */
import { isTall, onPN, pnUA } from './plannorm';
import { signedArea, type XY } from './geo';
import type { RulePlan, RuleApt, PlanRoom } from './sectionplan';

export interface TowerOpts {
  /** yuqori qavat poli sathi, m (berilmasa — balandlik nomaʼlum: geometriyaga sigʻadigan barcha oilalar) */ topZ?: number;
  /** liftlar yuk koʻtarishi (liftRule), sukut 630 + 630 */ kgs?: number[];
  /** zina katagi uzunligi, m (stairLen) */ stairL?: number;
  /** fasad nuqtasi berkmi (qoʻshni bino) */ blindAt?: (p: XY) => boolean;
}
export interface TowerPlan { id: 'T1' | 'T2' | 'T3'; plan: RulePlan; title: string }

const LD = (kg: number) => (kg >= 1000 ? { w: 3.0, d: 2.4 } : { w: 2.2, d: 2.2 });
const HALLW = (kg: number) => (kg >= 1000 ? 2.1 : 1.6);
let CORR = 1.4, FL1 = 1.25, FL3 = 1.05;                       // ShNQ 2.08.01-24, 176: umumiy yoʻlak eni ≥ 1,4 m
// 19.12: ДБН В.2.2-15:2019, 5.7 — yoʻlak sof ≥ 1,8 m; 5.8 — marsh ≥ 1,35 m (+ devor)
onPN(ua => { CORR = ua ? 2.0 : 1.4; FL1 = ua ? 1.45 : 1.25; FL3 = ua ? 1.45 : 1.05; });
const area = (q: XY[]) => Math.abs(signedArea(q));

/** Toʻrtburchak (4 burchak, ~90°) va tomonlari 21–25,2 m (7 oraliq × 3,0–3,6 m) boʻlsa — chap pastki burchakdan CCW */
function rect4(ring: XY[]): XY[] | null {
  const r = signedArea(ring) < 0 ? [...ring].reverse() : ring;
  const pts: XY[] = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (l1 < 0.05 || l2 < 0.05) continue;
    if (Math.abs(cr) / (l1 * l2) > 0.05) pts.push(b);
  }
  if (pts.length !== 4) return null;
  for (let i = 0; i < 4; i++) {
    const a = pts[i], b = pts[(i + 1) % 4], c = pts[(i + 2) % 4], d = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]);
    if (Math.abs(d) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1])) > 0.03) return null;
  }
  const L = [0, 1].map(i => Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
  if (L.some(l => l < 20.9 || l > 25.3) || Math.max(...L) / Math.min(...L) > 1.2) return null;
  return pts;
}

type R4 = [number, number, number, number];
export function towerPlans(ring: XY[], o: TowerOpts = {}): TowerPlan[] | null {
  const pts = rect4(ring); if (!pts) return null;
  // «yuqori» fasad (yadro / zina tomoni): shimolga eng yaqin, berk boʻlmagan
  let best: { k: number; sc: number } | null = null;
  for (let k = 0; k < 4; k++) {
    const p0 = pts[k], p3 = pts[(k + 3) % 4], p2 = pts[(k + 2) % 4], Lv = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]), v: XY = [(p3[0] - p0[0]) / Lv, (p3[1] - p0[1]) / Lv];
    const mid: XY = [(p2[0] + p3[0]) / 2, (p2[1] + p3[1]) / 2], blind = o.blindAt ? [0.25, 0.5, 0.75].filter(t => o.blindAt!([p2[0] + (p3[0] - p2[0]) * t, p2[1] + (p3[1] - p2[1]) * t])).length : 0;
    const sc = v[1] - (blind >= 2 ? 10 : 0) + 1e-6 * mid[1];
    if (!best || sc > best.sc) best = { k, sc };
  }
  const k = best!.k, o0 = pts[k], p1 = pts[(k + 1) % 4], p3 = pts[(k + 3) % 4];
  const Lx = Math.hypot(p1[0] - o0[0], p1[1] - o0[1]), Ly = Math.hypot(p3[0] - o0[0], p3[1] - o0[1]);
  const u: XY = [(p1[0] - o0[0]) / Lx, (p1[1] - o0[1]) / Lx], v: XY = [(p3[0] - o0[0]) / Ly, (p3[1] - o0[1]) / Ly];
  const bx = Lx / 7, by = Ly / 7;
  const W = (x: number, y: number): XY => [o0[0] + u[0] * x + v[0] * y, o0[1] + u[1] * x + v[1] * y];
  const R = ([x0, y0, x1, y1]: R4): XY[] => [W(x0, y0), W(x1, y0), W(x1, y1), W(x0, y1)];
  const B = ([i0, j0, i1, j1]: R4): R4 => [i0 * bx, j0 * by, i1 * bx, j1 * by];
  const kgs = o.kgs?.length ? o.kgs.slice(0, 2) : [630, 630]; while (kgs.length < 2) kgs.push(630);
  const dims = kgs.map(LD), dmax = Math.max(...dims.map(d => d.d)), wsum = dims.reduce((t, d) => t + d.w, 0), lobW = Math.max(...kgs.map(HALLW));
  const sl = (o.stairL ?? 5.7) + 0.3;
  const H = o.topZ, tall = H == null || isTall(H), low = H == null || !isTall(H), n2ok = !pnUA() && (H == null || (H >= 28 - 1e-6 && H <= 50 + 1e-6));   // UA: > 26,5 m da bitta zina faqat Н1 (8.13) — markaziy N2 yolgʻiz yaramaydi
  const out: TowerPlan[] = [];

  const build = (id: TowerPlan['id'], title: string, flats: [R4, number][], mop: R4[], stairs: { q: XY[]; press?: boolean }[], lifts: { r: R4; door: [XY, XY]; kg: number }[], omb: R4[], extraJ: number[] = [], glaze: R4[] = []): void => {
    const hall = mop.map(R).filter(q => area(q) > 0.05);
    const apts: RuleApt[] = flats.map(([rb, k]) => {
      const q = R(B(rb));
      // eshik: xoll bilan umumiy qirrada, zinaga eng yaqin joyda (qirra uchidan 0,6 m) — evakuatsiya yoʻli qisqa
      const goal: XY = stairs.length ? (() => { const z = stairs[0].q; return [z.reduce((t, p) => t + p[0], 0) / z.length, z.reduce((t, p) => t + p[1], 0) / z.length]; })() : W(3.5 * bx, 3.5 * by);
      const loc = (pt: XY): XY => [(pt[0] - o0[0]) * u[0] + (pt[1] - o0[1]) * u[1], (pt[0] - o0[0]) * v[0] + (pt[1] - o0[1]) * v[1]];
      const gl = loc(goal), clamp = (t: number, a: number, b: number) => Math.max(a + Math.min(0.6, (b - a) / 2), Math.min(b - Math.min(0.6, (b - a) / 2), t));
      let door: XY = W((rb[0] + rb[2]) / 2 * bx, (rb[1] + rb[3]) / 2 * by), dl = 0, dd = Infinity;
      for (const m of mop) {
        const [x0, y0, x1, y1] = B(rb), [a0, b0, a1, b1] = m;
        const ox = Math.min(x1, a1) - Math.max(x0, a0), oy = Math.min(y1, b1) - Math.max(y0, b0);
        const cands: [XY, number][] = [];
        if (oy > 0.9 && (Math.abs(x1 - a0) < 0.02 || Math.abs(x0 - a1) < 0.02)) cands.push([[Math.abs(x1 - a0) < 0.02 ? x1 : x0, clamp(gl[1], Math.max(y0, b0), Math.min(y1, b1))], oy]);
        if (ox > 0.9 && (Math.abs(y1 - b0) < 0.02 || Math.abs(y0 - b1) < 0.02)) cands.push([[clamp(gl[0], Math.max(x0, a0), Math.min(x1, a1)), Math.abs(y1 - b0) < 0.02 ? y1 : y0], ox]);
        for (const [c, l] of cands) { const d = Math.hypot(c[0] - gl[0], c[1] - gl[1]); if (d < dd - 1e-6) { dd = d; dl = l; door = W(c[0], c[1]); } }
      }
      return { rooms: k, ring: q, area: area(q), door, doorLen: dl, mods: [], wet: [], walls: [], wing: 0, sec: 0, kFix: true, ...(k === 1 && area(q) < 40 ? { inner: { studio: true } } : {}) } as RuleApt;
    });
    const st = stairs.map(s => s.q), lf = lifts.map(l => R(l.r));
    const rooms: PlanRoom[] = omb.map(R).filter(q => area(q) > 0.3).map(q => ({ ring: q, kind: 'ombor', sec: 0, door: q[0] }));
    // 1-qavat kirishi ikki tomondan (koʻcha va hovli): janub va gʻarb fasadiga
    const entry = [R([3 * bx, 0, 4 * bx, 2 * by]), R([0, 3 * by, (id === 'T3' ? 3 : 2) * bx, 4 * by])];
    const axisLines: [XY, XY][] = [];
    for (let i = 0; i <= 7; i++) axisLines.push([W(i * bx, 0), W(i * bx, Ly)]);
    for (const j of [0, 1, 2, 3, 4, 5, 6, 7, ...extraJ]) axisLines.push([W(0, j * by), W(Lx, j * by)]);
    const plan: RulePlan = {
      kind: 'ikki', stairs: st, lifts: lf, liftDoors: lifts.map(l => l.door), mop: hall, apts,
      sections: [{ mop: hall, stairs: st, lifts: lf, apts: apts.map((_, i) => i), corridorLen: 0, corner: false, entry, ...(glaze.length ? { glaze: glaze.map(R) } : {}) }],
      fireWalls: [], rest: [], rooms, corridorLen: 0, corridorW: Math.max(pnUA() ? CORR : 1.6, lobW), axisLines,
      ...(stairs.some(s => s.press) ? { pressStairs: stairs.filter(s => s.press).map(s => s.q) } : {}),
      tower: id,
    };
    out.push({ id, plan, title });
  };

  // T1 — 08.12 sxemasi + egasining 09.12 belgisi: markazda liftlar va ularni oʻrab olgan zina (bosimli N2), fasadda N1
  if (tall) {
    const HW = 3 * bx, HH = 3 * by, Wb = wsum + 2 * FL1, Db = Math.max(5.3, dmax + 2.9);
    let bx0: number | null = null;
    if ((HW - Wb) / 2 >= CORR) bx0 = 2 * bx + (HW - Wb) / 2; else if (HW - Wb >= CORR + 0.2) bx0 = 5 * bx - Wb;
    const tg = HH - Db - lobW >= 1.5 ? 1.5 : CORR, lob = HH - Db - tg;
    const js = Ly - sl;
    if (bx0 != null && lob >= lobW - 1e-6 && js >= 5 * by - 1e-6) {
      const bx1 = bx0 + Wb, by0 = 2 * by + lob, by1 = by0 + Db, lx0 = bx0 + (Wb - wsum) / 2;
      const ush: XY[] = [W(bx0, by0), W(lx0, by0), W(lx0, by0 + dmax), W(lx0 + wsum, by0 + dmax), W(lx0 + wsum, by0), W(bx1, by0), W(bx1, by1), W(bx0, by1)];
      let lx = lx0; const lifts = dims.map((d, i) => { const r: R4 = [lx, by0, lx + d.w, by0 + d.d], door: [XY, XY] = [W(lx, by0), W(lx + d.w, by0)]; lx += d.w; return { r, door, kg: kgs[i] }; });
      const mop = ([[2 * bx, 2 * by, bx0, 5 * by], [bx1, 2 * by, 5 * bx, 5 * by], [bx0, 2 * by, bx1, by0], [bx0, by1, bx1, 5 * by], [3 * bx, 5 * by, 4 * bx, js]] as R4[]).filter(m => m[2] - m[0] > 0.05 && m[3] - m[1] > 0.05);
      build('T1', 'Liftlar markazda, ularni zina oʻrab oladi; fasadda N1 zina',
        [[[0, 5, 3, 7], 2], [[4, 5, 7, 7], 2], [[0, 2, 2, 5], 2], [[5, 2, 7, 5], 2], [[0, 0, 3, 2], 2], [[3, 0, 7, 2], 3]],
        mop, [{ q: R([3 * bx, js, 4 * bx, Ly]) }, { q: ush, press: true }], lifts, []);
    }
  }
  // T2 — markaziy N2 zina, liftlar ustuni (eshiklari sharqqa), ostida ombor; egasi: sharq va janubdagi juftlar 3x ga birlashadi
  if (n2ok) {
    const HW = 3 * bx, HH = 3 * by, sw = 3.1, sl2 = sl + 0.3, Wi = sw + dmax, Hi = Math.max(sl2, wsum + 1.0);
    const gx = (HW - Wi) / 2, gy = (HH - Hi) / 2;
    if (gx >= Math.max(CORR, lobW) && gy >= CORR) {
      const ix0 = 2 * bx + gx, iy0 = 2 * by + gy, ix1 = ix0 + Wi, iy1 = iy0 + Hi, sx1 = ix0 + sw;
      let ly = iy1; const lifts = dims.map((d, i) => { const r: R4 = [sx1, ly - d.w, sx1 + d.d, ly], door: [XY, XY] = [W(sx1 + d.d, ly - d.w), W(sx1 + d.d, ly)]; ly -= d.w; return { r, door, kg: kgs[i] }; });
      const omb: R4[] = ly - iy0 > 0.5 ? [[sx1, iy0, ix1, ly]] : [];
      const mop: R4[] = [[2 * bx, 2 * by, ix0, 5 * by], [ix1, 2 * by, 5 * bx, 5 * by], [ix0, 2 * by, ix1, iy0], [ix0, iy1, ix1, 5 * by]];
      build('T2', 'Markaziy bosimli N2 zina, liftlar yonida (197-band)',
        [[[0, 5, 3, 7], 2], [[3, 5, 5, 7], 1], [[5, 2, 7, 7], 3], [[0, 3, 2, 5], 1], [[0, 0, 2, 3], 2], [[2, 0, 7, 2], 3]],
        mop, [{ q: R([ix0, iy0 + (Hi - sl2) / 2, sx1, iy0 + (Hi - sl2) / 2 + sl2]), press: true }], lifts, omb);
    }
  }
  // T3 — ≤ 28 m: fasadda lift + aylanma L1 zina (zina.py B bloki 6,8 × 5,3), oʻrtada maydoncha; egasi: gʻarbda 3x / 2x / 3x
  if (low) {
    const Wc = 2 * bx, Dc = 5.3, wl = wsum;
    if (Wc >= 6.8 - 1e-6 && Wc - wl >= 2 * FL3 && Ly - Dc - 2 * by >= 2 * CORR) {
      const cx0 = 3 * bx, cx1 = 5 * bx, cy0 = Ly - Dc, lx0 = cx0 + (Wc - wl) / 2;
      const ush: XY[] = [W(cx0, cy0), W(lx0, cy0), W(lx0, cy0 + dmax), W(lx0 + wl, cy0 + dmax), W(lx0 + wl, cy0), W(cx1, cy0), W(cx1, Ly), W(cx0, Ly)];
      let lx = lx0; const lifts = dims.map((d, i) => { const r: R4 = [lx, cy0, lx + d.w, cy0 + d.d], door: [XY, XY] = [W(lx, cy0), W(lx + d.w, cy0)]; lx += d.w; return { r, door, kg: kgs[i] }; });
      // maydoncha 11–12 m uzun — janub fasadiga bir oraliqli yoʻlak (poldan shiftgacha oyna): 174-band (25 m) va yoʻlak yorugʻligi 1:16
      build('T3', 'Fasadda lift + aylanma L1 zina (≤ 28 m)',
        [[[0, 4.5, 3, 7], 3], [[0, 3, 3, 4.5], 2], [[0, 0, 3, 3], 3], [[4, 0, 7, 2], 2], [[5, 2, 7, 4.5], 1], [[5, 4.5, 7, 7], 1]],
        [[3 * bx, 2 * by, 5 * bx, cy0], [3 * bx, 0, 4 * bx, 2 * by]], [{ q: ush }], lifts, [], [4.5], [[3 * bx, 0, 4 * bx, 2 * by]]);
    }
  }
  return out.length ? out : null;
}
