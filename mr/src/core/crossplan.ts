/**
 * Plyus shaklidagi bino (23.12.2026, egasi «Qayerdan?» albomining qogʻoz nusxasida, E5: «PLYUS SHAKL MUSTAHKAM, CHOK OʻRTADA KERAK MAS»).
 *
 * Avval choklar markazning ikki yonidan oʻtib kvartiralarni kesar, yon qanotlar zinasiz qolar edi. Egasining chizmasi:
 *  — yadro markaziy kvadratning oʻrtasida, atrofida aylanma xoll, undan toʻrt qanotga yoʻlak;
 *  — kvartiralar har qanotning ikki yonida va uchida; markazdan chok oʻtmaydi, sigʻsa butun bino bitta seksiya.
 *
 * Meʼyor qoʻshgan ikki oʻzgarish:
 *  — 28 m gacha bino zinasi tashqi devorda derazali boʻladi (ShNQ 2.08.01-24, 168-band), markazda esa fasad yoʻq: liftlar markazda qoladi, zina ichki burchak
 *    yonidagi fasadga chiqadi, oldidagi oynali boʻlak xollni yoritadi. 28–50 m da derazasiz bosimli (N2, 197-band) zina liftlar bilan markazda turadi;
 *  — boʻlma uzunligi (QMQ 2.01.03-19, 3.1.3) oshsa, markaz va qanotlarning 6 m gacha boʻlagi bitta seksiya, qolgani chokdan keyin oʻz seksiyasi.
 *
 * Markaziy kvadratning fasadga yaqin tasmasi (3 m gacha) qanot boshidagi kvartiralarga beriladi — ularning dahlizi va hoʻl xonalari. Bu modul faqat geometriya
 * va variantlar; tekshirish, baholash va qolgan boʻlaklar — sectionplan.starIn da.
 */
import { area, signedArea, type XY } from './geo';
import { mopUnion } from './chainplan';
import { diffK, type RuleApt, type RulePlan, type RuleSection } from './sectionplan';
import { starRing, flatCost, lines, NET, type AxisOpts, type Star } from './axisplan';
import { NONE, row, type Extra, type HubCore, type HubEnd, type HubPlan, type HubVar } from './hubplan';

const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]], sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]], mul = (a: XY, k: number): XY => [a[0] * k, a[1] * k];
const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1], cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0];
const meet = (p: XY, u: XY, q: XY, w: XY): XY => add(p, mul(u, cross(sub(q, p), w) / cross(u, w)));
const ccw = (r: XY[]): XY[] => signedArea(r) < 0 ? [...r].reverse() : r;
/** ustma-ust uchlar va bir chiziqdagi oraliq uchlarsiz */
const tidy = (r: XY[]): XY[] => { const q = r.filter((p, i) => { const n = r[(i + 1) % r.length]; return Math.hypot(p[0] - n[0], p[1] - n[1]) > 1e-3; }); return q.filter((p, i) => { const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length]; return Math.abs(cross(sub(p, a), sub(b, p))) > 1e-4; }); };

/** Toʻrt qanoti 90° da turgan yulduz */
export const isPlus = (st: Star): boolean => st.arms.length === 4 && st.gaps.every(g => Math.abs(g.al - 90) < 1.5);

/** Plyus varianti: d — markaziy kvadratdan qanot boshidagi kvartiralarga beriladigan tasma (m); turn — liftlar qatori shu qanot oʻqi boʻylab, eshiklari uning chap tomoniga */
export interface CrossVar extends HubVar { d: number; turn: number }

type Share = 'a' | 'b' | 'wrap';
interface Flat { g: number; s: number; x0: number; x1: number; root: boolean; share: Share | null; end: boolean; other?: number }
interface GapFill { cost: number; flats: Flat[] }

/** Variantning oʻzgarmas qismi: yoʻlak, xoll, yadro oʻrni; kvartiralar qatorlari har ichki burchak uchun alohida hisoblanadi */
function frameOf(st: Star, v: Omit<CrossVar, 'end' | 'e'>, o: AxisOpts) {
  const n = 4, id = (k: number) => (k % n + n) % n, arm = (k: number) => st.arms[id(k)];
  const P = (k: number, p: number, q: number): XY => { const a = arm(k); return add(st.O, add(mul(a.u, p), mul(a.n, q))); };
  const qL = st.arms.map(a => (a.hl - a.hr + o.cw) / 2), qR = qL.map(q => q - o.cw);
  for (const c of v.cores) { const k = id(c.gap + c.side), lack = o.sl - (c.side ? arm(k).hr + qR[k] : arm(k).hl - qL[k]); if (lack > 1e-6) { const m = c.side ? lack : -lack; qL[k] += m; qR[k] += m; } }
  const foot = st.gaps.map((g, k) => [dot(sub(g.K, st.O), arm(k).u), dot(sub(g.K, st.O), arm(k + 1).u)]);
  const at = (g: number, s: number, x: number, d: number): XY => s ? P(g + 1, foot[id(g)][1] + x, d - arm(g + 1).hr) : P(g, foot[id(g)][0] + x, arm(g).hl - d);
  const depth = (g: number, s: number) => s ? arm(g + 1).hr + qR[id(g + 1)] : arm(g).hl - qL[id(g)], mid = (k: number) => (qL[id(k)] + qR[id(k)]) / 2, half = (g: number, s: number) => s ? arm(g + 1).hr + mid(g + 1) : arm(g).hl - mid(g);
  // ---- markaziy xoll: yadro qutisi atrofida yoʻlak eni, lift eshiklari oldida xoll eni ----
  const W = o.lifts.reduce((t, l) => t + l.w, 0), LD = Math.max(...o.lifts.map(l => l.d)), bx = o.n2 ? Math.max(o.sl, W) : W, by = o.n2 ? o.sw + LD : LD, f0 = st.arms.map((_, k) => Math.min(foot[k][0], foot[id(k - 1)][1]));
  const need = (k: number) => (id(k - v.turn) % 2) ? (by + o.lob + o.cw) / 2 : bx / 2 + o.cw, C = f0.map((f, k) => { const c = Math.max(need(k), f - v.d); return f - c < 1.2 ? f : c; });
  if (C.some((c, k) => c < need(k) - 1e-6)) return null;
  const H = st.gaps.map((_, g) => meet(P(g, C[g], 0), arm(g).n, P(g + 1, C[id(g + 1)], 0), arm(g + 1).n)), strip = (g: number, s: number) => foot[g][s] - C[id(g + s)];
  return { id, arm, P, qL, qR, foot, at, depth, mid, half, W, LD, bx, by, C, H, strip };
}
type Frame = NonNullable<ReturnType<typeof frameOf>>;

/** Qanotning modul chiziqlari (ichki burchakdan, m): zina va oynali xoll devorlari ham shularda */
function armLines(F: Frame, v: Omit<CrossVar, 'end' | 'e'>, k: number, we: number, sw: number): number[] | null {
  const f = Math.max(F.foot[k][0], F.foot[F.id(k - 1)][1]), end = v.S[k] - we - f; if (end < 1) return null;
  const pins = [0, ...v.cores.filter(c => F.id(c.gap + c.side) === k).flatMap(c => [c.h, c.h + sw]), end].sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > 0.05); if (pins[pins.length - 1] > end + 0.05) return null;
  const ls = [0]; for (let i = 1; i < pins.length; i++) { const w = pins[i] - pins[i - 1], seg = w < 2.75 ? [pins[i - 1], pins[i]] : lines(pins[i - 1], pins[i]); if (!seg) return null; ls.push(...seg.slice(1)); }
  return ls;
}
/** g ichki burchakdagi ikki qator: eng arzon boʻlinish. m0, m1 — modul chiziqlari; e0, e1 — qator uchining qoʻshimchasi */
function gapFill(F: Frame, v: Omit<CrossVar, 'end' | 'e'>, o: AxisOpts, g: number, m0: number[], m1: number[], e0: Extra, e1: Extra): GapFill | null {
  const c = v.cores.find(q => q.gap === g), D = [F.depth(g, 0), F.depth(g, 1)], m = [m0, m1], e = [e0, e1], d = [F.strip(g, 0), F.strip(g, 1)];
  const put = (s: number, cuts: number[], root: boolean, share: Share | null): Flat[] => cuts.slice(1).map((x1, i) => ({ g, s, x0: cuts[i], x1, root: root && !i, share: root && !i ? share : null, end: i === cuts.length - 2 }));
  if (c) {
    const s = c.side, t = 1 - s, a = row(m[s].filter(x => x > c.h + o.sw - 0.05), D[s], o, NONE, e[s]), b = row(m[t], D[t], o, { a: d[t] * D[t], w: 0 }, e[t]); if (!a || !b) return null;
    return { cost: a.cost + b.cost, flats: [...put(s, a.cuts, false, null), ...put(t, b.cuts, true, t ? 'b' : 'a')] };
  }
  let best: GapFill | null = null; const take = (cost: number, flats: Flat[]) => { if (!best || cost < best.cost - 1e-9) best = { cost, flats }; };
  for (const share of ['a', 'b'] as const) {
    const a = row(m0, D[0], o, { a: d[0] * (share === 'a' ? D[0] : D[0] - d[1]), w: 0 }, e0), b = row(m1, D[1], o, { a: d[1] * (share === 'b' ? D[1] : D[1] - d[0]), w: 0 }, e1);
    if (a && b) take(a.cost + b.cost, [...put(0, a.cuts, true, share), ...put(1, b.cuts, true, share)]);
  }
  for (let i = 1; i < m0.length; i++) for (let j = 1; j < m1.length; j++) {
    const x0 = i === m0.length - 1 ? e0 : NONE, x1 = j === m1.length - 1 ? e1 : NONE, q = flatCost(m0[i] * D[0] + m1[j] * D[1] + d[0] * D[0] + d[1] * (D[1] - d[0]) + x0.a + x1.a, m0[i] + m1[j] + x0.w + x1.w, o); if (q == null) continue;
    const a = row(m0.slice(i), D[0], o, NONE, e0), b = row(m1.slice(j), D[1], o, NONE, e1);
    if (a && b) take(q + a.cost + b.cost, [{ g, s: 0, x0: 0, x1: m0[i], other: m1[j], root: true, share: 'wrap', end: i === m0.length - 1 }, ...put(0, a.cuts, false, null), ...put(1, b.cuts, false, null)]);
  }
  return best;
}

/** Qanot uchi turlari: ikki kvartira, yoʻlak oxirida deraza yoki fasaddan fasadgacha oʻtma kvartira (eni, m) */
const ENDS: HubEnd[] = ['ikki', 'oyna', 5.4, 6.0, 6.6];

/** Bitta variant uchun qanot uchlarining eng arzon birikmalari va ularning rejasi */
export function crossNodes(st: Star, v: Omit<CrossVar, 'end' | 'e'>, o: AxisOpts, top: number): HubPlan[] {
  const F = frameOf(st, v, o); if (!F) return [];
  const { id, arm, P, qL, qR, foot, at, depth, half } = F, coreOn = (k: number) => v.cores.some(c => id(c.gap + c.side) === k), kinds = st.arms.map((_, k): HubEnd[] => v.joint[k] ? ['ikki'] : ENDS), weOf = (q: HubEnd) => typeof q === 'number' ? q : 0;
  const M = st.arms.map((_, k) => kinds[k].map(q => armLines(F, v, k, weOf(q), o.sw)));
  const last = (g: number, s: number, q: HubEnd, m: number[]): Extra => {
    const k = id(g + s), open = !v.joint[k] && typeof q !== 'number', two = q === 'ikki', z = m.length > 2 || F.strip(g, s) < 0.05 ? m[Math.max(0, m.length - 3)] + (m.length > 2 ? 1.3 : 0) : -F.strip(g, s);
    return { a: two && !coreOn(k) ? Math.max(0, m[m.length - 1] - z) * o.cw / 2 : 0, w: open ? (two ? half(g, s) : depth(g, s)) : 0 };
  };
  const fill = st.gaps.map((_, g) => kinds[g].map((q0, i) => kinds[id(g + 1)].map((q1, j) => { const m0 = M[g][i], m1 = M[id(g + 1)][j]; return m0 && m1 ? gapFill(F, v, o, g, m0, m1, last(g, 0, q0, m0), last(g, 1, q1, m1)) : null; })));
  /** uch turining oʻz narxi: oʻtma kvartira va yoʻlakdan tejalgan yuza (1 m² — 0,025, umumiy baho bilan bir xil) */
  const thru = (k: number, i: number) => { const q = kinds[k][i], m = M[k][i]; return typeof q === 'number' ? (flatCost(q * (arm(k).hl + arm(k).hr), 2 * q + arm(k).hl + arm(k).hr, o) ?? 5) - 0.025 * q * o.cw : q === 'ikki' && m ? -0.025 * (last(k, 0, q, m).a + last(id(k - 1), 1, q, m).a) : 0; }, combos: { ix: number[]; cost: number }[] = [];
  kinds[0].forEach((_, a) => kinds[1].forEach((_, b) => { const f0 = fill[0][a][b]; if (f0) kinds[2].forEach((_, c) => { const f1 = fill[1][b][c]; if (f1) kinds[3].forEach((_, d) => { const f2 = fill[2][c][d], f3 = fill[3][d][a]; if (f2 && f3) combos.push({ ix: [a, b, c, d], cost: f0.cost + f1.cost + f2.cost + f3.cost + [a, b, c, d].reduce((t, i, k) => t + thru(k, i), 0) }); }); }); }));
  const out: HubPlan[] = [];
  for (const q of combos.sort((a, b) => a.cost - b.cost)) { if (out.length >= top) break; const p = build(q.ix.map((i, k) => kinds[k][i]), q.ix.map((_, g) => fill[g][q.ix[g]][q.ix[id(g + 1)]]!), q.cost); if (p) out.push(p); }
  return out;

  function build(end: HubEnd[], gaps: GapFill[], cost: number): HubPlan | null {
    const we = end.map(weOf), flats = gaps.flatMap(q => q.flats), ds = (g: number, s: number) => F!.strip(g, s);
    // ---- yoʻlak oxiri: oxirgi kvartiralar eshigigacha; qanotda faqat bosh kvartiralar boʻlsa, ularning eshigi xolldan — yoʻlak kerak emas ----
    const EA = st.arms.map((_, k) => {
      const f = Math.max(foot[k][0], foot[id(k - 1)][1]), L = v.S[k] - we[k], mine = flats.filter(q => q.share === 'wrap' ? id(q.g) === k || id(q.g + 1) === k : id(q.g + q.s) === k); if (end[k] !== 'ikki') return L;
      const starts = mine.filter(q => !q.root).map(q => q.x0 + 1.3), stairs = v.cores.filter(c => id(c.gap + c.side) === k).map(c => c.h + o.sw); if (!starts.length && !stairs.length) return F!.C[k];
      const x = f + Math.max(...starts, ...stairs); return x > L - 1.2 ? L : x;
    });
    const armEnd = (g: number, s: number) => v.S[id(g + s)] - we[id(g + s)] - foot[g][s];
    /** qator uchi: yoʻlak tugagan boʻlsa, uning yarmi ham shu kvartiraniki */
    const tip = (g: number, s: number, x: number): XY[] => { const D = depth(g, s), z = EA[id(g + s)] - foot[g][s]; return Math.abs(x - armEnd(g, s)) < 0.05 && z < x - 0.05 ? [at(g, s, x, 0), at(g, s, x, half(g, s)), at(g, s, z, half(g, s)), at(g, s, z, D)] : [at(g, s, x, 0), at(g, s, x, D)]; };
    const roomsOf = (a: number) => { const x = a * NET; return x < 48 ? 1 : x < 64 ? 2 : x < 80 ? 3 : 4; }, apts: RuleApt[] = [];
    const push = (r: XY[], wing: number, door: XY | null) => { const ring = ccw(tidy(r)), a = area(ring), k = door ? roomsOf(a) : Math.min(3, roomsOf(a)); apts.push({ rooms: k, ring, area: a, door: [0, 0] as XY, mods: [], wet: [], walls: [], wing, sec: 0, kFix: true, k0: k, ...(door ? { hallDoor: door } : { endArm: true }) } as unknown as RuleApt); };
    for (const q of flats) {
      const { g, s, x0, x1 } = q, D = depth(g, s), K = st.gaps[g].K, d0 = ds(g, 0), d1 = ds(g, 1), own = ds(g, s), z = EA[id(g + s)] - foot[g][s];
      if (q.share === 'wrap') { push([K, ...tip(g, 0, x1), at(g, 0, -d0, depth(g, 0)), F!.H[g], at(g, 1, -d1, depth(g, 1)), ...tip(g, 1, q.other!).reverse()], id(g), at(g, 0, -d0, depth(g, 0) - 0.7)); continue; }
      if (!q.root) { push([at(g, s, x0, D), at(g, s, x0, 0), ...tip(g, s, x1)], id(g + s), at(g, s, x0 + 0.7, D)); continue; }
      const whole = (q.share === 'a') === !s, inner: XY[] = whole ? [at(g, s, -own, D), at(g, s, -own, 0), K] : [at(g, s, -own, D), at(g, s, -own, ds(g, 1 - s)), at(g, s, 0, ds(g, 1 - s)), K];
      push([...inner, ...tip(g, s, x1)], id(g + s), z > -own + 0.9 ? at(g, s, -own + 0.7, D) : at(g, s, -own, D));
    }
    for (let k = 0; k < 4; k++) if (we[k]) push([P(k, v.S[k] - we[k], -arm(k).hr), P(k, v.S[k], -arm(k).hr), P(k, v.S[k], arm(k).hl), P(k, v.S[k] - we[k], arm(k).hl)], k, null);
    if (apts.reduce((t, a) => t + a.area, 0) * NET > Math.max(1, v.cores.length) * o.capNet) return null;
    // ---- yadro: liftlar (28 m dan baland binoda zina bilan birga) markazda, eshiklari ey tomonga ----
    const T = id(v.turn), ex = arm(T).u, ey = arm(T).n, B = (x: number, y: number): XY => add(st.O, add(mul(ex, x), mul(ey, y))), Cx = F!.C, cx = (Cx[T] - Cx[id(T + 2)]) / 2, spare = Cx[id(T + 1)] + Cx[id(T + 3)] - F!.by - o.lob - o.cw, y0 = -Cx[id(T + 3)] + o.cw + spare / 2;
    const box = (xa: number, xb: number, ya: number, yb: number): XY[] => [B(xa, ya), B(xb, ya), B(xb, yb), B(xa, yb)], lifts: XY[][] = [], liftDoors: [XY, XY][] = [], stairs: XY[][] = [], tambur: XY[][] = [], hall: XY[][] = [], glaze: XY[][] = [], entry: XY[][] = [];
    const yl = o.n2 ? y0 + o.sw : y0; if (o.n2) stairs.push(box(cx - o.sl / 2, cx + o.sl / 2, y0, yl));
    let x = cx - F!.W / 2; for (const l of o.lifts) { lifts.push(box(x, x + l.w, yl, yl + l.d)); liftDoors.push([B(x, yl + l.d), B(x + l.w, yl + l.d)]); x += l.w; }
    hall.push(...diffK([[F!.H[3], F!.H[0], F!.H[1], F!.H[2]]], [...lifts, ...stairs]));
    for (const c of v.cores) {
      const { gap: g, side: s, h } = c, D = depth(g, s), k = id(g + s), t = ds(g, 1 - s); if (D < o.sl - 1e-6) return null;
      if (ds(g, s) > 0.05) hall.push([at(g, s, -ds(g, s), t), at(g, s, 0, t), at(g, s, 0, D), at(g, s, -ds(g, s), D)]);
      if (h > 0) { const w = [at(g, s, 0, 0), at(g, s, h, 0), at(g, s, h, D), at(g, s, 0, D)]; hall.push(w); glaze.push(w); }
      stairs.push([at(g, s, h, 0), at(g, s, h + o.sw, 0), at(g, s, h + o.sw, o.sl), at(g, s, h, o.sl)]); if (D - o.sl > 0.05) tambur.push([at(g, s, h, o.sl), at(g, s, h + o.sw, o.sl), at(g, s, h + o.sw, D), at(g, s, h, D)]);
      const p = foot[g][s] + h, a = arm(k); entry.push(s ? [P(k, p, qL[k]), P(k, p + o.sw, qL[k]), P(k, p + o.sw, a.hl), P(k, p, a.hl)] : [P(k, p, qR[k]), P(k, p, -a.hr), P(k, p + o.sw, -a.hr), P(k, p + o.sw, qR[k])]);     // 1-qavat: ikkinchi kirish shu qanotning narigi fasadidan
    }
    // 1-qavat: zina markazda boʻlsa, xolldan ikki qarama-qarshi fasadga oʻtish yoʻli
    if (o.n2) for (const g of [0, 2]) { const D = depth(g, 0), w = 2.8; entry.push([at(g, 0, 0, 0), at(g, 0, w, 0), at(g, 0, w, D), at(g, 0, 0, D)]); if (ds(g, 0) > 0.05) entry.push([at(g, 0, -ds(g, 0), D - o.cw), at(g, 0, 0, D - o.cw), at(g, 0, 0, D), at(g, 0, -ds(g, 0), D)]); }
    const corr = st.arms.map((_, k): XY[] => [P(k, F!.C[k], qR[k]), P(k, EA[k], qR[k]), P(k, EA[k], qL[k]), P(k, F!.C[k], qL[k])]).filter(q => area(q) > 0.05), mop = mopUnion([...hall, ...corr, ...tambur].filter(q => area(q) > 0.05).map(ccw)), corridorLen = Math.max(EA[0] + EA[2], EA[1] + EA[3]);   // xoll orqali bir chiziqda
    const sec: RuleSection = { mop, stairs, lifts, apts: apts.map((_, i) => i), corridorLen, corner: true, hall, entry, ...(tambur.length ? { tambur } : {}), ...(glaze.length ? { glaze } : {}) };
    const across = (k: number, p: number): [XY, XY] => [P(k, p, -arm(k).hr), P(k, p, arm(k).hl)], ax: [XY, XY][] = [];
    st.arms.forEach((_, k) => { const f = Math.max(foot[k][0], foot[id(k - 1)][1]), m = M[k][kinds[k].indexOf(end[k])]!; for (const q of m) if (f + q < v.S[k] - 0.3) ax.push(across(k, f + q)); if (F!.C[k] < f - 0.3) ax.push(across(k, F!.C[k])); });
    // baho: kvartiralar narxi, ikkinchi zina va kvartira turlari ulushining miksdan farqi
    const sum = o.mix.reduce((t, m) => t + m, 0) || 1, gap = [1, 2, 3, 4].reduce((t, r) => t + Math.abs(apts.filter(a => a.rooms === r).length / apts.length - (o.mix[r - 1] ?? 0) / sum), 0);
    const cuts = st.arms.map((_, k) => v.joint[k] ? across(k, v.S[k] + o.jw / 2) : null), score = cost + 2 * Math.max(0, v.cores.length - 1) + 2 * gap;
    const plan: RulePlan = { kind: 'ikki', stairs: [...stairs], lifts: [...lifts], liftDoors, mop: [...mop], apts, sections: [sec], fireWalls: [], rest: [], rooms: [], corridorLen, corridorW: o.cw, gridCuts: [[st.gaps[0].K, st.gaps[2].K], [st.gaps[1].K, st.gaps[3].K]], armGrid: true, axisLines: ax, joints: [], ...(o.n2 ? { pressStairs: [...stairs] } : {}) };
    return { plan, ring: ccw(starRing(st, v.S)), v: { ...v, end, e: v.d }, cuts, score };
  }
}

/**
 * Plyus variantlari. ends — har qanotning chokkacha boʻlagi qayerda tugashi mumkin (markazdan, m; boʻsh roʻyxat — qanot kalta, butun qoladi); fits — shu oʻlchamdagi
 * seksiya bitta boʻlmaga sigʻadimi (QMQ 2.01.03-19, 3.1-jadval); arms — zina qoʻyiladigan qanotlar (simmetrik shaklda bittasi yetadi). Natija har shakl
 * uchun alohida roʻyxat (whole — choksiz, butun bino), arzoni oldinda
 */
export function crossVars(st: Star, o: AxisOpts, fits: (ring: XY[]) => boolean, arms: { k: number; both: boolean }[], ends: number[][]): { whole: boolean; vars: HubPlan[] }[] {
  const id = (k: number) => (k % 4 + 4) % 4, foot = st.arms.map((a, k) => Math.max(dot(sub(st.gaps[k].K, st.O), a.u), dot(sub(st.gaps[id(k - 1)].K, st.O), a.u))), L = st.arms.map(a => a.L), out: { whole: boolean; vars: HubPlan[] }[] = [], pats: number[][] = [L];
  for (const pick of [0, 1, 2].flatMap(j => [(_: number) => j, (k: number) => k % 2 ? j : -1, (k: number) => k % 2 ? -1 : j])) { const S = L.map((l, k) => { const j = pick(k); return j < 0 || !ends[k].length ? l : ends[k][Math.min(j, ends[k].length - 1)]; }); if (!pats.some(p => p.every((x, k) => Math.abs(x - S[k]) < 1e-6))) pats.push(S); }
  for (const S of pats) {
    if (!fits(starRing(st, S))) continue; const joint = S.map((x, k) => x < L[k] - 1e-6), got: HubPlan[] = [];
    const sets: HubCore[][] = o.n2 ? [[]] : arms.flatMap(({ k, both }) => ([[k, 0], ...(both ? [[id(k - 1), 1]] : [])] as [number, 0 | 1][]).flatMap(([gap, side]) => {
      const r = S[k] - foot[k] - o.sw, hs = (joint[k] ? [r] : [1.5, 1.8, 2.1, 2.4]).filter(h => h >= 1.2 && h <= r + 1e-6), far = id(k + 2), fr = S[far] - foot[far] - o.sw;
      return hs.flatMap((h): HubCore[][] => [[{ gap, side, h }], ...[0, h].filter(q => q <= fr + 1e-6).map((q): HubCore[] => [{ gap, side, h }, { gap: id(gap + 2), side, h: q }])]);
    }));
    // lift eshiklari zina oldidagi oynali xoll tomonga; har yadro va tasma eni uchun uchtadan koʻp emas — toʻliq tekshiruvga xilma-xil variantlar boradi
    const rank = (p: HubPlan) => p.score * 20 - p.plan.apts.reduce((t, a) => t + a.area, 0) * 0.5, seen = new Map<string, number>();
    for (const cores of sets) for (const d of [3.05, 2.7, 2.4, 2.1, 1.8, 1.5, 0]) got.push(...crossNodes(st, { S, joint, cores, d, turn: cores[0] ? cores[0].side ? cores[0].gap + 3 : cores[0].gap : 0 }, o, 3));
    const vars = got.sort((a, b) => rank(a) - rank(b)).filter(p => { const k = `${p.v.cores.length}|${p.v.e}`, c = seen.get(k) ?? 0; seen.set(k, c + 1); return c < 3; });
    if (vars.length) out.push({ whole: !joint.some(Boolean), vars });
  }
  return out;
}
