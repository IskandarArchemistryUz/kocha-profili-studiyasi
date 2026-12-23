/**
 * T shaklidagi binoning tana seksiyasi (23.12.2026, egasi «Qayerdan?» albomining qogʻoz nusxasida, E2: 39 + 24, 45 + 21 va 45 + 9 m).
 *
 * Avval chok ustunning tubidan oʻtar, ustun boshidagi qorongʻi joy bitta liftga ketar, 9 m li ustun esa umuman qurilmas edi. Egasining chizmasi:
 *  — butun tana va ustunning 6 m li boʻlagi bitta seksiya (QMQ 2.01.03-19, 3.1.1: chiqiq ≤ 6 m), ustunning qolgani oʻz seksiyasi;
 *  — yoʻlak tana boʻylab, yadro ustun boshida — tananing derazasiz joyida; fasadlar butunlay kvartiralarga;
 *  — kvartiralar yoʻlakning ikki yonida, uchlarda ikki kvartira yoki oʻtma kvartira.
 *
 * Yadro ikki xil: 28 m dan baland binoda bosimli zina (N2, ShNQ 2.08.01-24, 197-band) liftlar bilan birga ustun boshida — eng uzoq eshik ≤ 12 m (175-band)
 * boʻlishi uchun aynan shu yer kerak; past binoda zina derazali boʻladi (168-band): u yoʻlakning narigi yonida, liftlar roʻparasida, orqa fasadga chiqadi.
 * Yadrodan ortgan derazasiz tasmalar yondagi kvartiralarning dahlizi va hoʻl xonalariga beriladi.
 *
 * Bu modul faqat geometriya va variantlar; tekshirish, baholash va qolgan boʻlaklar — sectionplan.starIn da.
 */
import { area, signedArea, type XY } from './geo';
import { mopUnion } from './chainplan';
import { diffK, type PlanRoom, type RuleApt, type RulePlan, type RuleSection } from './sectionplan';
import { starRing, flatCost, lines, NET, STEP, type AxisOpts, type Star } from './axisplan';
import { NONE, row, type Extra, type HubEnd, type HubPlan, type HubVar } from './hubplan';

const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]], mul = (a: XY, k: number): XY => [a[0] * k, a[1] * k];
const ccw = (r: XY[]): XY[] => signedArea(r) < 0 ? [...r].reverse() : r;
/** nuqtadan kesmagacha masofa, m */
const off = (p: XY, [a, b]: [XY, XY]): number => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };

/**
 * T ning oʻz oʻqlari: x — tana boʻylab (ustun oʻqidan), y — tananing orqa fasadidan ustun tomonga; t — ustunning tanadan chiqqan uzunligi; L, R, S — qanotlar raqami.
 * shut — Z (yonma-yon siljigan korpuslar): chiqiq tananing k uchida, shu yon devorning y dan yuqorisi chok (ikkinchi korpus), pasti ochiq fasad
 */
export interface Tee { o: XY; u: XY; n: XY; b: [number, number]; w: number; s: [number, number]; t: number; L: number; R: number; S: number; shut?: { k: 0 | 1; y: number } }
/** Yulduz T boʻlsa: ikki qanot bir chiziqda (tana), uchinchisi tik (ustun) */
export function teeOf(st: Star): Tee | null {
  const k = st.arms.length === 3 ? st.gaps.findIndex(g => g.al === 180) : -1; if (k < 0) return null;
  const R = (k + 1) % 3, S = (k + 2) % 3, l = st.arms[k], r = st.arms[R], s = st.arms[S]; if ([R, S].some(i => Math.abs(st.gaps[i].al - 90) > 1.5)) return null;
  return { o: add(st.O, mul(r.n, -r.hr)), u: r.u, n: r.n, b: [-l.L, r.L], w: r.hl + r.hr, s: [-s.hl, s.hr], t: s.L - r.hl, L: k, R, S };
}
/** Taroq: toʻgʻri tananing bir tomonida, uchlaridan narida, ikki va undan koʻp parallel tish. o — tana burchagi (orqa fasadda), x — tana boʻylab, t — tish uzunligi */
export interface Comb { o: XY; u: XY; n: XY; L: number; w: number; teeth: { x0: number; x1: number; t: number }[] }
export function combOf(r0: XY[]): Comb | null {
  const r = ccw(r0), n = r.length, at = (k: number) => r[(k % n + n) % n], turn = (k: number) => { const a = at(k - 1), b = at(k), c = at(k + 1); return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); };
  if (n < 12 || (n - 4) % 4) return null; for (let k = 0; k < n; k++) { const a = at(k - 1), b = at(k), c = at(k + 1), p: XY = [a[0] - b[0], a[1] - b[1]], q: XY = [c[0] - b[0], c[1] - b[1]]; if (Math.abs(p[0] * q[0] + p[1] * q[1]) > 0.026 * Math.hypot(...p) * Math.hypot(...q)) return null; }
  // toʻrt ketma-ket qavariq burchak — tana: orqa fasad ikkinchi va uchinchisi orasida; qolgani [ichki, qavariq, qavariq, ichki] tishlar
  const i = r.findIndex((_, k) => [-1, 0, 1, 2].every(d => turn(k + d) > 0)); if (i < 0) return null;
  const o = at(i), e = at(i + 1), L = Math.hypot(e[0] - o[0], e[1] - o[1]), u: XY = [(e[0] - o[0]) / L, (e[1] - o[1]) / L], nr: XY = [-u[1], u[0]], X = (p: XY) => (p[0] - o[0]) * u[0] + (p[1] - o[1]) * u[1], Y = (p: XY) => (p[0] - o[0]) * nr[0] + (p[1] - o[1]) * nr[1], w = Y(at(i + 2)), teeth: Comb['teeth'] = [];
  if (Math.abs(Y(at(i - 1)) - w) > 0.05) return null;
  for (let k = i + 3; k < i + n - 1; k += 4) { const q = [k, k + 1, k + 2, k + 3].map(at); if (turn(k) > 0 || turn(k + 1) < 0 || turn(k + 2) < 0 || turn(k + 3) > 0 || Math.abs(Y(q[0]) - w) > 0.05 || Math.abs(Y(q[3]) - w) > 0.05) return null; teeth.unshift({ x0: X(q[3]), x1: X(q[0]), t: Y(q[1]) - w }); }
  return teeth.length > 1 ? { o, u, n: nr, L, w, teeth } : null;
}
/** koʻzgudagi T: chap va oʻng almashadi */
const flip = (T: Tee): Tee => ({ ...T, u: mul(T.u, -1), b: [-T.b[1], -T.b[0]], s: [-T.s[1], -T.s[0]], L: T.R, R: T.L, ...(T.shut ? { shut: { k: T.shut.k ? 0 : 1, y: T.shut.y } } : {}) });
/**
 * Yonma-yon siljigan ikki korpus (Z): birinchisi [0, L] × [0, w], ikkinchisi [x, X] × [s, s + w2], yon tomoni bilan birinchisiga kirib turadi (0 < s < w). o — birinchi
 * korpusning erkin uchidagi, ikkinchisidan uzoq burchagi. Shakl nuqtaga nisbatan simmetrik oʻqiladi: ikkinchi korpus ham birinchi boʻla oladi — ikki oʻqish
 */
export interface Zed { o: XY; u: XY; n: XY; L: number; w: number; x: number; X: number; s: number; w2: number }
export function zedOf(r0: XY[]): Zed[] {
  const id = (p: XY): XY => p, mir = (p: XY): XY => [-p[0], p[1]];
  return [id, mir].flatMap(f => {
    const r = ccw(ccw(r0).map(f)), m = r.length, at = (k: number) => r[(k % m + m) % m], side = (k: number): XY => [at(k + 1)[0] - at(k)[0], at(k + 1)[1] - at(k)[1]], len = (k: number) => Math.hypot(...side(k)), turn = (k: number) => { const a = side(k - 1), b = side(k); return a[0] * b[1] - a[1] * b[0]; };
    if (m !== 8 || r.some((_, k) => { const a = side(k - 1), b = side(k); return Math.abs(a[0] * b[0] + a[1] * b[1]) > 0.026 * len(k - 1) * len(k); })) return [];
    const rf = r.map((_, k) => k).filter(k => turn(k) < 0); if (rf.length !== 2 || rf[1] - rf[0] !== 4) return [];
    // k — ichki burchak; undan oldingi uch qavariq burchak birinchi korpusniki: uchi (k − 3 → k − 2), uzun fasad (k − 2 → k − 1), chok tomoni (k − 1 → k)
    return rf.flatMap((k): Zed[] => {
      const L = len(k - 2), w = len(k - 3), s = len(k - 1), x = len(k - 4), X = L + len(k), w2 = len(k + 1), d = side(k - 2), u: XY = [d[0] / L, d[1] / L];
      return s > 0.3 && s < w - 0.3 && x < L - 0.3 && L > 1.2 * w && X - x > 1.2 * w2 ? [{ o: f(at(k - 2)), u: f(u), n: f([-u[1], u[0]]), L, w, x, X, s, w2 }] : [];
    });
  });
}

/** Yadro yonidagi derazasiz tasma kimniki: shu tomondagi qatorning birinchi kvartirasi, chiqiqdagi kvartira (yoʻlakdan kirish yoʻli), teng ikkiga yoki ombor (past binoda zina bu yerda emas — tasma katta) */
type Lane = 'qator' | 'chiqiq' | 'yarim' | 'ombor';
/**
 * Variant: h — chiqiq uzunligi; open — uning tepasi fasad (chok yoʻq); mid — ustun boshidagi modul chiziqlari; bay — zina turgan modul (past binoda, orqa
 * qatorda); a — yadrodan chapdagi tasma eni; cut — chiqiqdagi ikki kvartira orasidagi devor (null — bitta oʻtma kvartira); far — eng uzoq eshik zinadan
 * 12 m dan narida boʻlishi mumkinmi (past binoda; u holda yoʻlak uchlari derazali: 174 va 325-bandlar)
 */
interface TeeIn { h: number; open: boolean; mid: number[]; bay: number | null; a: number; cut: number | null; joint: [boolean, boolean]; far?: boolean }
export interface TeeVar extends HubVar { h: number; open: boolean; lane: [Lane, Lane]; cut: number | null }

interface Side { cost: number; /** qator kvartiralari: chegaralar ustun chetidan, m */ cuts: number[]; /** chiqiqdagi kvartira qatorning qancha qismini oʻrab oladi, m */ wrap: number }
interface Back { cost: number; /** orqa qator kvartiralari: chegaralar, m (past binoda zinaning ikki yonida alohida) */ cuts: number[][] }
type Rect = [x0: number, x1: number, y0: number, y1: number];
const ENDS: HubEnd[] = ['ikki', 'oyna', 5.4, 6.0, 6.6], DEEP = 10.4;   // DEEP — yorugʻlik: kvartira maydoni / fasadi, m
/** Qatorda hisobga olinadigan fasad: faqat toʻliq modullar (hubplan.row dagidek) */
const front = (x: number) => Math.min(x, 2.7 * Math.floor(x / STEP[0] + 0.01));

/** Bitta chiqiq uzunligi va yadro oʻrni uchun eng arzon rejalar (koʻpi bilan top ta). joint — tana uchlarida chok bormi */
function teePlans(st: Star | null, T: Tee, o: AxisOpts, v: TeeIn, top: number): HubPlan[] {
  const { w } = T, { h, mid } = v, [s0, s1] = T.s, [b0, b1] = T.b, side = [0, 1] as const, W = o.lifts.reduce((t, l) => t + l.w, 0), LD = Math.max(...o.lifts.map(l => l.d)), H = w + h, n2 = v.bay == null;
  // ---- yoʻlak oʻrtada; past binoda orqa qatorga zina sigʻishi uchun nariga suriladi ----
  const c0 = n2 ? (w - o.cw) / 2 : Math.max((w - o.cw) / 2, o.sl), c1 = c0 + o.cw, d = w - c1;
  // ---- yadro: [zina | xoll | liftlar] yoki [xoll | liftlar] ----
  const x0 = s0 + v.a, xh = n2 ? x0 + o.sw : x0, xl = xh + o.lob, x1 = xl + LD, y2 = c1 + (n2 ? Math.max(o.sl, W) : W), gap: [number, number] = [v.a, s1 - x1], sx: [number, number] = n2 ? [x0, xh] : [mid[v.bay!], mid[v.bay! + 1]];
  if (gap.some(q => q < -1e-6 || q > 0.05 && q < 1.2 - 1e-6) || H - y2 < 4.5 || d < 4.8) return [];
  const yS = Math.min(w, y2), half = (c1 + yS) / 2, arm = [s0 - b0, b1 - s1], kinds = side.map((k): HubEnd[] => v.joint[k] || arm[k] < 0.05 ? ['ikki'] : v.far ? ['oyna'] : ENDS), wide = (q: HubEnd) => typeof q === 'number' ? q : 0, roof = v.open ? 1 : 0, ups = side.map(k => T.shut?.k === k ? 0 : H - Math.max(w, y2));   // ups — chiqiqning yon fasadlari
  /** zinadan yoʻlak boʻylab eng uzoq eshikkacha: 12 m (173 va 175-bandlar), derazali yoʻlakda 25 m (174-band) */
  const xa = sx[0] + 0.45, xb = sx[1] - 0.45, reach = v.far ? 24.5 : 11.9, lim = [reach - 0.7 + s0 - xa, reach - 0.7 - (s1 - xb)];
  // ---- tana qatorlari: modul chiziqlari ustun chetidan tashqariga ----
  const M = side.map(k => kinds[k].map(q => lines(0, arm[k] - wide(q)))), last = (m: number[]) => m[Math.max(0, m.length - 3)] + 1.3;
  /** qator uchidagi qoʻshimcha: ikki kvartirali uchda yoʻlak qoldigʻining yarmi va uch fasadi */
  const tail = (k: 0 | 1, q: HubEnd, m: number[], f: boolean): Extra => ({ a: q === 'ikki' ? Math.max(0, m[m.length - 1] - last(m)) * o.cw / 2 : 0, w: T.shut?.k === k ? (f ? 0 : Math.min(c0, T.shut.y)) : v.joint[k] || typeof q === 'number' ? 0 : (f ? d : c0) + (q === 'ikki' ? o.cw / 2 : 0) });
  /** yadro devori qator kvartirasining chegarasi boʻlsa, u ham konstruktiv oʻq: modul chizigʻida yoki undan kamida 0,6 m narida */
  const clear = (x: number) => mid.every(q => Math.abs(q - x) < 0.02 || Math.abs(q - x) > 0.6), xk = [x0, x1];
  // ---- chiqiqdagi kvartiralar: yuzasi va fasadi (tasma ulushisiz) ----
  const stub = v.cut == null ? [{ a: (s1 - s0) * (H - y2), w: ups[0] + ups[1] + (s1 - s0) * roof }] : side.map(k => { const b = k ? s1 - v.cut! : v.cut! - s0; return { a: b * (H - y2), w: ups[k] + b * roof }; });
  const laneOf = (k: 0 | 1, l: Lane): [number, number] => { if (l === 'ombor') return [0, 0]; const A = gap[k] * (yS - c1), q = l === 'qator' ? 1 : l === 'yarim' ? 0.5 : 0; return [A * q, A * (1 - q)]; }, cost = (a: number, b: number) => a / b > DEEP ? null : flatCost(a, b, o);
  /** ustunning bir yoni: qator va (boʻlsa) chiqiqdagi kvartira */
  const flank = (k: 0 | 1, l: Lane, q: HubEnd, m: number[]): Side | null => {
    const [ra, sa] = laneOf(k, l), e = tail(k, q, m, true), own = v.cut != null, ok = (i: number, j: number) => (j < m.length - 1 || typeof q === 'number' || m[i] <= lim[k] + 1e-6) && (i > 0 || (m[j] * d + ra) / m[j] <= DEEP); let best: Side | null = null;
    const base = m[m.length - 1] < 0.05 ? { cuts: [0], cost: ra > 0.05 ? Infinity : 0 } : row(m, d, o, { a: ra, w: 0 }, e, ok), one = own ? cost(stub[k].a + sa, stub[k].w) : 0, box = l === 'ombor' ? 0.03 * gap[k] * (y2 - c1) : 0;
    if (base && one != null && isFinite(base.cost)) best = { cost: base.cost + one + box, cuts: base.cuts, wrap: 0 };
    // chiqiqdagi kvartira burchakni oʻrab, qatorning birinchi modullarini ham oladi
    if (own && l === 'chiqiq' && gap[k] > 1) for (let i = 1; i < m.length; i++) {
      const z = i === m.length - 1, c = cost(stub[k].a + sa + m[i] * d + (z ? e.a : 0), stub[k].w + front(m[i]) + (z ? e.w : 0)), r = c == null ? null : row(m.slice(i), d, o, NONE, e, (p, j) => ok(p + i, j + i)); if (c == null || !r || z && !ok(0, i)) continue;
      if (!best || c + r.cost < best.cost - 1e-9) best = { cost: c + r.cost, cuts: r.cuts, wrap: m[i] };
    }
    return best;
  };
  // kvartira xoll oxiridan yoki oʻz tasmasidan kiradi: xollda har biriga kamida 0,95 m devor
  // tasma chiqiqdagi kvartiraning oʻzidan keng boʻlsa, yadro devori ham shu kvartiraning chekka devori — oʻqda turishi kerak
  const wideLane = (k: 0 | 1) => v.cut != null && (k ? x1 < v.cut - 0.02 : x0 > v.cut + 0.02);
  const LN: Lane[] = ['qator', 'chiqiq', 'yarim', 'ombor'], opts = side.map(k => gap[k] < 0.05 ? ['qator' as Lane] : LN.filter(l => l === 'ombor' ? !n2 && gap[k] > 1.5 : l === 'chiqiq' ? !wideLane(k) || clear(xk[k]) : clear(xk[k]) && !(l === 'yarim' && v.cut == null)));
  const viaLane = (k: 0 | 1, l: Lane) => l === 'chiqiq' && gap[k] > 1, doorOk = (l: [Lane, Lane]) => v.cut == null || side.every(k => viaLane(k, l[k]) || (k ? xl - v.cut! : v.cut! - xh) > 0.95);
  const F = side.map(k => opts[k].map(l => kinds[k].map((q, i) => { const m = M[k][i]; return m && flank(k, l, q, m); })));
  // ---- orqa qator: tananing butun uzunligi boʻylab (past binoda — zinaning ikki yonida) ----
  const near = (k: 0 | 1, x: number) => k ? x - s1 <= lim[1] + 1e-6 : s0 - x <= lim[0] + 1e-6;
  const B = kinds[0].map((q0, i) => kinds[1].map((q1, j): Back | null => {
    const m0 = M[0][i], m1 = M[1][j]; if (!m0 || !m1) return null; const L = m0.slice(1).reverse().map(q => s0 - q), R = m1.slice(1).map(q => s1 + q), t0 = tail(0, q0, m0, false), t1 = tail(1, q1, m1, false);
    const part = (xs: number[], z0: boolean, z1: boolean) => row(xs, c0, o, z0 ? t0 : NONE, z1 ? t1 : NONE, (p, r) => (!z0 || p > 0 || typeof q0 === 'number' || near(0, xs[r])) && (!z1 || r < xs.length - 1 || typeof q1 === 'number' || near(1, xs[p])));
    if (n2) { const r = part([...L, ...mid, ...R], true, true); return r && { cost: r.cost, cuts: [r.cuts] }; }
    const l = part([...L, ...mid.slice(0, v.bay! + 1)], true, false), r = part([...mid.slice(v.bay! + 1), ...R], false, true); return l && r && { cost: l.cost + r.cost, cuts: [l.cuts, r.cuts] };
  }));
  const ends = (k: 0 | 1, i: number): number => { const q = kinds[k][i], m = M[k][i]; if (typeof q === 'number') return (k ? b1 - q - xb : xa - b0 - q) > reach ? Infinity : (flatCost(q * w, 2 * q + w, o) ?? 5) - 0.025 * q * o.cw; return q === 'ikki' && m ? -0.05 * tail(k, q, m, true).a : 0; };
  const list: { l: [Lane, Lane]; f: [Side, Side]; b: Back; i: number; j: number; cost: number }[] = [];
  opts[0].forEach((l0, p) => opts[1].forEach((l1, q) => {
    if (!doorOk([l0, l1])) return; const one = v.cut == null ? cost(stub[0].a + laneOf(0, l0)[1] + laneOf(1, l1)[1], stub[0].w) : 0; if (one == null) return;
    kinds[0].forEach((_, i) => kinds[1].forEach((_, j) => { const a = F[0][p][i], c = F[1][q][j], b = B[i][j]; if (a && b && c) { const sum = a.cost + b.cost + c.cost + one + ends(0, i) + ends(1, j); if (isFinite(sum)) list.push({ l: [l0, l1], f: [a, c], b, i, j, cost: sum }); } }));
  }));
  const out: HubPlan[] = [];
  for (const q of list.sort((a, b) => a.cost - b.cost)) { if (out.length >= top) break; const p = build(q.l, [kinds[0][q.i], kinds[1][q.j]], q.f, q.b, [M[0][q.i]!, M[1][q.j]!]); if (p) out.push(p); }
  return out;

  function build(l: [Lane, Lane], end: [HubEnd, HubEnd], f: [Side, Side], back: Back, m: [number[], number[]]): HubPlan | null {
    const P = (x: number, y: number): XY => add(T.o, add(mul(T.u, x), mul(T.n, y))), R = ([p, q, r, s]: Rect): XY[] => ccw([P(p, r), P(q, r), P(q, s), P(p, s)]), we = end.map(wide), E = [b0 + we[0], b1 - we[1]], bk = back.cuts;
    // ---- yoʻlak uchlari: ikki qatorning oxirgi eshigigacha, zina va xoll oldi ochiq ----
    const door = (k: 0 | 1) => { const c = f[k].cuts, u = c.length > 1 ? c[c.length - 2] : 0, z = bk[k ? bk.length - 1 : 0], g = k ? z[z.length - 2] - s1 : s0 - z[1]; return Math.max(u, g, k ? xl - s1 : s0 - xh) + 1.3; };
    const Z = side.map(k => { const L = arm[k] - we[k], z = end[k] === 'ikki' ? Math.max(door(k), k ? sx[1] - s1 : s0 - sx[0]) : L, q = z > L - 1.2 ? L : z; return k ? s1 + q : s0 - q; });
    // yoʻlak derazasi pol yuzasining 1:16 dan kam boʻlmasin (325-band; deraza balandligi 1,5 m)
    if (v.far && side.filter(k => end[k] === 'oyna').length * 1.5 * 16 < Z[1] - Z[0] - 1e-6) return null;
    const flats: { rs: Rect[]; door: [number, number] | null; wing: number }[] = [], cm = (c0 + c1) / 2, xs = (sx[0] + sx[1]) / 2, inZ = (x: number) => Math.min(Math.max(x, Z[0] + 0.6), Z[1] - 0.6);
    /** uchdagi kvartiraga yoʻlak qoldigʻining yarmi */
    const rest = (k: 0 | 1, u: boolean): Rect[] => Math.abs(Z[k] - E[k]) < 0.05 ? [] : [k ? [Z[1], E[1], u ? cm : c0, u ? c1 : cm] : [E[0], Z[0], u ? cm : c0, u ? c1 : cm]];
    bk.forEach((c, z) => { for (let i = 1; i < c.length; i++) { const p = c[i - 1], q = c[i]; flats.push({ rs: [[p, q, 0, c0], ...(z === 0 && i === 1 ? rest(0, false) : []), ...(z === bk.length - 1 && i === c.length - 1 ? rest(1, false) : [])], door: [inZ(Math.min(q - 0.7, Math.max(p + 0.7, xs))), c0], wing: 0 }); } });
    const lane = side.map((k): Rect | null => gap[k] < 0.05 ? null : k ? [x1, s1, c1, yS] : [s0, x0, c1, yS]);
    for (const k of side) {
      const c = f[k].cuts, X = (t: number) => k ? s1 + t : s0 - t, box = (p: number, q: number, y: number, z: number): Rect => k ? [X(p), X(q), y, z] : [X(q), X(p), y, z], q = lane[k];
      for (let i = 1; i < c.length; i++) { const z = i === c.length - 1, own = i === 1 && q && (l[k] === 'qator' || l[k] === 'yarim'); flats.push({ rs: [box(c[i - 1], c[i], c1, w), ...(z ? rest(k, true) : []), ...(own ? [[q[0], q[1], c1, l[k] === 'yarim' ? half : yS] as Rect] : [])], door: [inZ(own ? (k ? q[0] + 0.7 : q[1] - 0.7) : X(c[i - 1] + 0.7)), c1], wing: 1 }); }
    }
    // ---- chiqiqdagi kvartiralar ----
    const strip = (k: 0 | 1): Rect[] => { const q = lane[k], y = l[k] === 'chiqiq' ? c1 : l[k] === 'yarim' ? half : yS; return q && l[k] !== 'ombor' && y2 - y > 0.01 ? [[q[0], q[1], y, y2]] : []; };
    const wrap = (k: 0 | 1): Rect[] => f[k].wrap ? [k ? [s1, s1 + f[k].wrap, c1, w] : [s0 - f[k].wrap, s0, c1, w], ...(f[k].cuts.length < 2 ? rest(k, true) : [])] : [], fromLane = (k: 0 | 1): [number, number] => [inZ(k ? x1 + 0.7 : x0 - 0.7), c1], cut = v.cut;
    if (cut == null) flats.push({ rs: [[s0, s1, y2, H], ...strip(0), ...strip(1)], door: viaLane(0, l[0]) ? fromLane(0) : viaLane(1, l[1]) ? fromLane(1) : [(xh + xl) / 2, y2], wing: 2 });
    else for (const k of side) flats.push({ rs: [k ? [cut, s1, y2, H] : [s0, cut, y2, H], ...strip(k), ...wrap(k)], door: viaLane(k, l[k]) ? fromLane(k) : [k ? (Math.max(cut, xh) + xl) / 2 : (xh + Math.min(cut, xl)) / 2, y2], wing: 2 });
    for (const k of side) if (we[k]) flats.push({ rs: [k ? [E[1], b1, 0, w] : [b0, E[0], 0, w]], door: null, wing: 3 });
    const roomsOf = (a: number) => { const x = a * NET; return x < 48 ? 1 : x < 64 ? 2 : x < 80 ? 3 : 4; }, apts: RuleApt[] = []; let fit = 0;
    // yorugʻ xonalar: tana boʻylab — toʻliq modullar, yon fasadda — har 2,7 m
    const arms = st?.arms ?? [], S = arms.map((q, k) => k === T.S ? q.L - T.t + h : q.L), joint = arms.map((_, k) => k === T.S ? !v.open : v.joint[k === T.L ? 0 : 1]);
    const ring = ccw(st ? starRing(st, S) : [P(b0, 0), P(b1, 0), ...(arm[1] > 0.05 ? [P(b1, w), P(s1, w)] : []), P(s1, H), P(s0, H), ...(arm[0] > 0.05 ? [P(s0, w), P(b0, w)] : [])]), xz = T.shut?.k ? s1 : s0;
    const shut = [...(v.open ? [] : [P(0, H)]), ...side.filter(k => v.joint[k] || T.shut?.k === k).map(k => P(k ? b1 : b0, w / 2))], open = [...ring.map((p, i): [XY, XY] => [p, ring[(i + 1) % ring.length]]).filter(q => !shut.some(p => off(p, q) < 0.05)), ...(T.shut && T.shut.y > 0.05 ? [[P(xz, 0), P(xz, T.shut.y)] as [XY, XY]] : [])];
    // kvartira devori fasad bilan qisman ustma-ust tushishi mumkin (ustun tubidan pastroqda boshlansa) — faqat ochiq qismi hisoblanadi
    const lit = (r: XY[]) => r.reduce((t, p, i) => {
      const q = r[(i + 1) % r.length], D = Math.hypot(q[0] - p[0], q[1] - p[1]); if (D < 1) return t; const e: XY = [(q[0] - p[0]) / D, (q[1] - p[1]) / D], at = (z: XY) => (z[0] - p[0]) * e[0] + (z[1] - p[1]) * e[1], far = (z: XY) => Math.abs((z[0] - p[0]) * e[1] - (z[1] - p[1]) * e[0]), along = Math.abs(e[0] * T.u[0] + e[1] * T.u[1]) > 0.9;
      return t + open.reduce((n, [a, b]) => { const L = far(a) < 0.05 && far(b) < 0.05 ? Math.min(D, Math.max(at(a), at(b))) - Math.max(0, Math.min(at(a), at(b))) : 0; return L < 1 ? n : n + (along ? Math.floor(L / STEP[0] + 0.01) : Math.floor((L + 0.05) / 2.7)); }, 0);
    }, 0);
    for (const q of flats) { const u = mopUnion(q.rs.filter(r => r[1] - r[0] > 0.01 && r[3] - r[2] > 0.01).map(R)); if (u.length !== 1) return null; const r = ccw(u[0]), a = area(r), n = lit(r), k = Math.min(q.door ? 4 : 3, Math.max(1, n - 1), roomsOf(a)), c = flatCost(a, 2.7 * n, o); if (c == null) return null; fit += c; apts.push({ rooms: k, ring: r, area: a, door: [0, 0] as XY, mods: [], wet: [], walls: [], wing: q.wing, sec: 0, kFix: true, k0: k, ...(q.door ? { hallDoor: P(...q.door) } : { endArm: true }) } as RuleApt); }
    if (apts.reduce((t, a) => t + a.area, 0) * NET > o.capNet) return null;
    // ---- yadro va umumiy joylar ----
    const lifts: XY[][] = [], liftDoors: [XY, XY][] = []; let y = c1; for (const q of o.lifts) { lifts.push(R([xl, xl + q.d, y, y + q.w])); liftDoors.push([P(xl, y), P(xl, y + q.w)]); y += q.w; }
    const stair = R(n2 ? [x0, xh, c1, c1 + o.sl] : [sx[0], sx[1], 0, o.sl]), hall = [...diffK([R([xh, x1, c1, y2])], lifts), ...(n2 && y2 - c1 - o.sl > 0.05 ? [R([x0, xh, c1 + o.sl, y2])] : []), ...(!n2 && c0 - o.sl > 0.05 ? [R([sx[0], sx[1], o.sl, c0])] : [])];
    const mop = mopUnion([R([Z[0], Z[1], c0, c1]), ...hall].filter(q => area(q) > 0.05).map(ccw)), xe = n2 ? mid[Math.floor(mid.length / 2)] - 1.4 : sx[1] + 2.8 < b1 - we[1] ? sx[1] : sx[0] - 2.8;
    // 1-qavat: ikki qarama-qarshi fasadga chiqish — orqa qatordan (zina yonidan) va ustun yonidagi modul oʻrnidan
    const entry = [R([xe, xe + 2.8, 0, c0]), arm[1] - we[1] > arm[0] - we[0] ? R([s1, s1 + 2.8, c1, w]) : R([s0 - 2.8, s0, c1, w])];
    const sec: RuleSection = { mop, stairs: [stair], lifts, apts: apts.map((_, i) => i), corridorLen: Z[1] - Z[0], corner: true, hall, entry };
    const inner = mid.slice(1, -1), core = side.flatMap(k => lane[k] && l[k] !== 'ombor' && (l[k] !== 'chiqiq' || wideLane(k)) && !mid.some(q => Math.abs(q - xk[k]) < 0.02) ? [xk[k]] : []), across = (q: number, p: number, r: number): [XY, XY] => [P(q, p), P(q, r)];
    const ax = [...[...m[0].map(q => s0 - q), ...inner, ...core, ...m[1].map(q => s1 + q)].filter(q => q > b0 + 0.3 && q < b1 - 0.3).map(q => across(q, 0, w)), ...inner.map(q => across(q, w, H))], total = o.mix.reduce((t, q) => t + q, 0) || 1;
    const mixGap = [1, 2, 3, 4].reduce((t, r) => t + Math.abs(apts.filter(a => a.rooms === r).length / apts.length - (o.mix[r - 1] ?? 0) / total), 0);
    const plan: RulePlan = { kind: 'ikki', stairs: [stair], lifts: [...lifts], liftDoors, mop: [...mop], apts, sections: [sec], fireWalls: [], rest: [], rooms: side.flatMap((k): PlanRoom[] => { const q = lane[k]; return q && l[k] === 'ombor' ? [{ ring: R([q[0], q[1], c1, y2]), kind: 'ombor', sec: 0, door: P((q[0] + q[1]) / 2, c1), doorFix: true }] : []; }), corridorLen: Z[1] - Z[0], corridorW: o.cw, gridCuts: [[P(s0, w), P(s1, w)]], armGrid: true, axisLines: ax, joints: [], ...(n2 ? { pressStairs: [stair] } : {}) } as RulePlan;
    const xj = xz + (T.shut?.k ? o.jw : -o.jw) / 2, cuts = T.shut ? [[P(xj, T.shut.y), P(xj, H)] as [XY, XY]] : arms.map((_, k): [XY, XY] | null => k === T.S && !v.open ? [P(s1, H + o.jw / 2), P(s0, H + o.jw / 2)] : null);
    return { plan, ring, v: { S, joint, cores: [], end: [end[0], end[1]], e: v.a, h, open: v.open, lane: l, cut: v.cut } as TeeVar, cuts, score: fit + 0.025 * (Z[1] - Z[0]) * o.cw + 2 * mixGap };
  }
}

/** Ustun boshidagi modul chiziqlari: baland binoda teng, past binoda bittasi — zina eni (qolgani teng) */
function mids(s0: number, s1: number, o: AxisOpts): { mid: number[]; bay: number | null }[] {
  const ws = s1 - s0, out: { mid: number[]; bay: number | null }[] = [], free = o.n2 ? ws : ws - o.sw;
  for (let n = Math.max(1, Math.ceil(free / STEP[2] - 1e-6)); free / n >= STEP[0] - 1e-6; n++) {
    if (o.n2) { if (n > 1) out.push({ mid: Array.from({ length: n + 1 }, (_, k) => s0 + ws * k / n), bay: null }); continue; }
    for (let b = 0; b <= n; b++) { const mid = [s0]; for (let k = 0; k <= n; k++) mid.push(mid[k] + (k === b ? o.sw : free / n)); out.push({ mid, bay: b }); }
  }
  return out;
}

/**
 * T variantlari, koʻzgudagilari bilan: h — chiqiq uzunligi (tepasida chok bilan yoki open — ochiq fasad). Har xil boʻlinishdan ikkitadan ortiq emas, arzoni
 * oldinda
 */
export function teeVars(st: Star | null, T0: Tee, o: AxisOpts, h: number, open: boolean, joint: [boolean, boolean] = [false, false]): HubPlan[] {
  const got: { p: HubPlan; id: string }[] = [], ws = T0.s[1] - T0.s[0], LD = Math.max(...o.lifts.map(l => l.d));
  for (const mir of [false, true]) {
    const T = mir ? flip(T0) : T0, jt: [boolean, boolean] = mir ? [joint[1], joint[0]] : joint, s0 = T.s[0];
    for (const { mid, bay } of mids(T.s[0], T.s[1], o)) {
      const cw = (o.n2 ? o.sw : 0) + o.lob + LD, free = ws - cw; if (free < -1e-6) continue;
      // yadro oʻrni: chetga taqalgan, devori modul chizigʻida yoki yonida kamida 1,2 m tasma qoladigan qadamlar
      const as = [0, free, ...mid.flatMap(q => [q - s0, q - s0 - cw])]; for (let a = 1.2; a <= free - 1.2 + 1e-6; a += 0.5) as.push(a);
      for (const a of [...new Set(as.filter(q => q > -1e-6 && q < free + 1e-6).map(q => Math.round(q * 1000) / 1000))]) for (const cut of [null, ...mid.slice(1, -1)]) for (const far of o.n2 ? [false] : [false, true])
        for (const p of teePlans(st, T, o, { h, open, mid, bay, a: Math.min(a, free), cut, joint: jt, far }, 2)) got.push({ p, id: `${mir}|${mid.length}|${bay}|${cut}|${p.v.end}|${(p.v as TeeVar).lane}` });
    }
  }
  const rank = (p: HubPlan) => p.score * 20 - p.plan.apts.reduce((t, a) => t + a.area, 0) * 0.5, seen = new Map<string, number>();
  return got.sort((a, b) => rank(a.p) - rank(b.p)).filter(q => { const n = seen.get(q.id) ?? 0; seen.set(q.id, n + 1); return n < 2; }).map(q => q.p);
}
