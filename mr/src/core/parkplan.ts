/**
 * Yer osti va stilobat avtoturargohining tipik sathi rejasi (08.12, egasi: «parkovkalarni boʻlinishi chiziqlar bilan koʻrsatish —
 * yer usti, yer osti, stilobat, koʻp qavatli»; 2-tur: «burilish radiuslari, bino ostidagi ustunlar, shaxtalar yoʻl ustiga tushmasin,
 * panduslar qoʻshni tomonga chiqmasin»). Avval sigʻim taxminiy edi: kvartalga sigʻadigan joylar × 0,8. Endi joylar, boʻlaklar,
 * koʻndalang ulovchi boʻlaklar, rampa, zina-lift tugunlari, shaxtalar va ustunlar joylashtiriladi, sigʻim chizilgan joylardan.
 *
 * NORMA (SHNQ 2.05.07-24, 01/2-32 tahriri):
 *  - 1-ilova 4-izoh — joy 5,5 × 2,5 m; 1-ilova 1-izoh — avtomobil yon tomonidan kolonnagacha ≥ 0,5 m; 1-ilova jadvali — «katta» sinf
 *    eni 1995 mm, minimal burilish radiusi 6200 mm (old gʻildirak izining tashqi chizigʻi boʻyicha, 3-izoh);
 *  - 37-band — rampalar soni (100 gacha — bir tasmali; 1000 gacha — 1–2 ikki tasmali; ortiq — 2–3 ikki tasmali);
 *  - 41-band — toʻgʻri rampa ≤ 18 %, egri ≤ 13 %, yurish qismi ≥ 3,5 m, egri qism tashqi radiusi ≥ 7,4 m;
 *  - 1081-band, 11-jadval — yer ostida eng uzoq joydan eng yaqin evakuatsiya chiqishigacha ≤ 40 m (chiqishlar orasida),
 *    ≤ 20 m (boshi berk qismda); yoʻl oʻtish yoʻllarining oʻrta chizigʻi boʻylab oʻlchanadi;
 *  - 125-band, 2-jadval — yongʻin boʻlmasi (otsek) qavat maydoni ≤ 3000 m²; 111-band — har boʻlmada ≥ 2 chiqish;
 *  - ShNQ 2.07.01-23, 411-band — nogironlar joylari ≥ 5 %; SHNQ 2.05.07-24, 255-band — kirish yoki lift yonida.
 * ANDOZA / TALQIN:
 *  - ustun 0,5 × 0,5 m; oraligʻi 0,7 m = 0,5 + 2 × (0,5 − (2,5 − 1,7) / 2) — 0,5 m oraliq talabidan, «oʻrtacha» sinf (TALQIN); hovlida 3 joy = 8,2 m;
 *  - burilish: kuzov boʻyicha tashqi radius 6,2 + 0,5 = 6,7 m, ichki (orqa gʻildirak) ≈ √(6,2² − 2,9²) − 1,6 ≈ 3,9 m (baza 2,9 m — TALQIN);
 *  - egri rampa: ichki radius 3,9 m (tashqi 7,4 m − tasma 3,5 m), ikki tasmali — tashqi 3,9 + 7,5 = 11,4 m;
 *  - tugunlar soni: kamida max(2, ⌈maydon / 3000⌉ + 1) (har boʻlmaga 2 chiqish, qoʻshni boʻlmalar bitta zinani boʻlishadi — TALQIN);
 *  - shamollatish shaxtasi (2 × 2 m) bitta joy oʻrnida, boʻlak ustiga tushmaydi; devor qalinligi 0,3 m.
 */
import type { XY } from './geo';
import { layoutStalls, COL_W, CUT_PEN, type ParkModule, type ColGrid } from './parking';
import { stepSet } from './axes';
import { ML, rampNeed, pct5 } from './mlpark';

export interface UgPlan {
  stalls: XY[][]; aisles: XY[][]; ramps: XY[][]; cores: XY[][]; cols: XY[][]; per: number; angle: number;
  /** shamollatish shaxtalari markazlari (joy oʻrniga koʻchirilgan) */ shafts: XY[];
  /** eng uzoq joydan eng yaqin zinagacha yoʻlak boʻylab, m */ evac: number; /** yongʻin boʻlmalari (≤ 3000 m²) */ otsek: number;
  /** rampalar soni */ nRamps: number; /** rampa kontur ichiga sigʻdimi */ rampFit: boolean; notes: string[];
  /** 09.12: lift-zina tugunidan boʻlakka piyoda oʻtish (joylar oʻrnida, eni 1,5 m) */ walks?: XY[][];
}
export const UG_WALL = 0.3, EVAC_MAX = 40, CORE_MAX = 40, OTSEK_M2 = 3000;
/** koʻndalang ulovchi boʻlaklar orasidagi eng katta masofa, m (ANDOZA) */
export const CONN_STEP = 90;
/** hisobiy avtomobil eni: «oʻrtacha» sinf 1700 mm (1-ilova; sinf topshiriqda beriladi — 2-izoh; TALQIN) */
export const CAR_W = 1.7;
/** ustun oraligʻi: ustun eni + ikki yonida avtomobilgacha 0,5 m (joy ichida (2,5 − CAR_W) / 2 bor) — 0,7 m, 3 joyli oraliq 8,2 m */
export const COL_GAP = Math.round((COL_W + 2 * Math.max(0, 0.5 - (2.5 - CAR_W) / 2)) * 100) / 100;
/** burilish: kuzov tashqi radiusi va ichki radius (TALQIN) */
export const TURN_R_OUT = 6.2 + 0.5, TURN_R_IN = 3.9;
/** egri rampa ichki radiusi (41-band: tashqi ≥ 7,4 m, tasma 3,5 m) */
export const RAMP_R_IN = 7.4 - 3.5;

const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
const inside = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
function segD(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const ringD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, segD(p, r[i], r[(i + 1) % r.length])); return d; };
const dist = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const area = (r: XY[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
/** qavariq toʻrtburchaklar kesishadimi (ajratuvchi oʻq) */
function hit(a: XY[], b: XY[]): boolean {
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], n: XY = [q[1] - p[1], p[0] - q[0]], pr = (R: XY[]) => R.map(x => x[0] * n[0] + x[1] * n[1]), A = pr(a), B = pr(b);
    if (Math.max(...A) <= Math.min(...B) + 1e-6 || Math.max(...B) <= Math.min(...A) + 1e-6) return false;
  }
  return true;
}
/** joyning qisqa tomoni (≤ 3 m) oʻrtasidan 0,5 m tashqarida boʻlak bormi — joy boʻlakka ochiladimi */
function opens(q: XY[], set: XY[][]): boolean {
  const c = cen(q);
  for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if (dist(a, b) > 3) continue; const mm: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = dist(mm, c) || 1, p: XY = [mm[0] + (mm[0] - c[0]) / l * 0.5, mm[1] + (mm[1] - c[1]) / l * 0.5]; if (set.some(r => inside(p, r))) return true; }
  return false;
}
/** zona chegarasi: bino OBB dan tashqariga, m (yarim modul: joy 5,5 + boʻlak yarmi 3) */
const ZONE_M = 5;
/** koʻpburchakning oʻz yoʻnalishidagi (eng uzun qirra) oʻrab turuvchi toʻrtburchagi, har tomondan m kengaytirilgan */
function obb(r: XY[], m: number): XY[] {
  const a = angOf(r), U: XY = [Math.cos(a), Math.sin(a)], V: XY = [-U[1], U[0]], t = r.map(p => p[0] * U[0] + p[1] * U[1]), v = r.map(p => p[0] * V[0] + p[1] * V[1]);
  const t0 = Math.min(...t) - m, t1 = Math.max(...t) + m, v0 = Math.min(...v) - m, v1 = Math.max(...v) + m, G = (x: number, y: number): XY => [U[0] * x + V[0] * y, U[1] * x + V[1] * y];
  return [G(t0, v0), G(t1, v0), G(t1, v1), G(t0, v1)];
}
/** Sutherland–Hodgman: koʻpburchak S ni qavariq C bilan kesish */
function clipConvex(S: XY[], C: XY[]): XY[] {
  const ccw = (() => { let s = 0; for (let i = 0; i < C.length; i++) { const a = C[i], b = C[(i + 1) % C.length]; s += a[0] * b[1] - b[0] * a[1]; } return s > 0; })();
  let out = S.slice();
  for (let i = 0; i < C.length && out.length; i++) {
    const a = C[i], b = C[(i + 1) % C.length], side = (p: XY) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * (ccw ? 1 : -1) >= 0;
    const X = (p: XY, q: XY): XY => { const d1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), d2 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]), t = d1 / (d1 - d2); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    const inp = out; out = [];
    for (let j = 0; j < inp.length; j++) { const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q); if (sp) out.push(p); if (sp !== sq) out.push(X(p, q)); }
  }
  return out;
}
/** takroriy, bir chiziqdagi va «tikan» (orqaga qaytuvchi) uchlarni olib tashlash */
function clean(P: XY[]): XY[] {
  let r = P.slice(), ch = true;
  while (ch && r.length > 3) {
    ch = false;
    for (let i = 0; i < r.length; i++) {
      const p = r[(i + r.length - 1) % r.length], c = r[i], q = r[(i + 1) % r.length], a: XY = [c[0] - p[0], c[1] - p[1]], b: XY = [q[0] - c[0], q[1] - c[1]];
      if (dist(p, c) < 1e-6 || Math.abs(a[0] * b[1] - a[1] * b[0]) < 1e-6 * (Math.hypot(...a) * Math.hypot(...b) + 1e-9)) { r.splice(i, 1); ch = true; break; }
    }
  }
  return r;
}
/** L shakl: bitta ichki (>180°) burchakdan qirralar davomi boʻyicha kesish — ikki boʻlakdan kichigi (qanot), qatorlar yoʻnalishi bilan */
export function wingZone(A: XY[]): { Z: XY[]; ang: number } | null {
  const n = A.length, sg = (() => { let s = 0; for (let i = 0; i < n; i++) { const a = A[i], b = A[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return Math.sign(s); })();
  const refl: number[] = [];
  for (let i = 0; i < n; i++) { const p = A[(i + n - 1) % n], c = A[i], q = A[(i + 1) % n], cr = (c[0] - p[0]) * (q[1] - c[1]) - (c[1] - p[1]) * (q[0] - c[0]); if (cr * sg < -1e-6 && dist(p, c) > 8 && dist(c, q) > 8) refl.push(i); }
  if (refl.length !== 1) return null;
  const i = refl[0], c = A[i], R = 1e4;
  let best: { Z: XY[]; ang: number; big: number } | null = null;
  for (const e of [A[(i + n - 1) % n], A[(i + 1) % n]]) {
    const l = dist(e, c), u: XY = [(c[0] - e[0]) / l, (c[1] - e[1]) / l], nn: XY = [-u[1], u[0]];
    // yarim tekislik: c dan u yoʻnalishidagi chiziqning ikki tomoni
    const half = (s: number): XY[] => [[c[0] - u[0] * R, c[1] - u[1] * R], [c[0] + u[0] * R, c[1] + u[1] * R], [c[0] + u[0] * R + nn[0] * s * R, c[1] + u[1] * R + nn[1] * s * R], [c[0] - u[0] * R + nn[0] * s * R, c[1] - u[1] * R + nn[1] * s * R]];
    const P1 = clean(clipConvex(A, half(1))), P2 = clean(clipConvex(A, half(-1)));
    if (P1.length < 3 || P2.length < 3) continue;
    const [sm, bg] = area(P1) < area(P2) ? [P1, P2] : [P2, P1];
    if (area(sm) < 600) continue;
    if (!best || area(bg) > best.big) best = { Z: sm, ang: angOf(sm), big: area(bg) };
  }
  return best ? { Z: best.Z, ang: best.ang } : null;
}
/** hit, tol — tegish ruxsati (m, chiziqli) */
function hitT(a: XY[], b: XY[], tol: number): boolean {
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], l = dist(p, q) || 1, n: XY = [(q[1] - p[1]) / l, (p[0] - q[0]) / l], pr = (R: XY[]) => R.map(x => x[0] * n[0] + x[1] * n[1]), A = pr(a), B = pr(b);
    if (Math.max(...A) <= Math.min(...B) + tol || Math.max(...B) <= Math.min(...A) + tol) return false;
  }
  return true;
}
/** o nuqtadan u yoʻnalishda len uzunlikdagi, eni w toʻrtburchak (oʻqi — u) */
function rectAlong(o: XY, u: XY, len: number, w: number): XY[] {
  const n: XY = [-u[1] * w / 2, u[0] * w / 2], e: XY = [o[0] + u[0] * len, o[1] + u[1] * len];
  return [[o[0] + n[0], o[1] + n[1]], [e[0] + n[0], e[1] + n[1]], [e[0] - n[0], e[1] - n[1]], [o[0] - n[0], o[1] - n[1]]];
}
/** toʻrtburchakning uzun oʻqi: uchlari va eni */
function axisOf(q: XY[]): { a: XY; b: XY; w: number } {
  const e1 = dist(q[0], q[1]), e2 = dist(q[1], q[2]);
  return e1 >= e2 ? { a: [(q[0][0] + q[3][0]) / 2, (q[0][1] + q[3][1]) / 2], b: [(q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2], w: e2 }
    : { a: [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], b: [(q[3][0] + q[2][0]) / 2, (q[3][1] + q[2][1]) / 2], w: e1 };
}
/** toʻrtburchak kontur ichidami (chetga tegishi mumkin: uchlar markazga 2 sm surilib tekshiriladi), chetdan ≥ m */
const within = (q: XY[], A: XY[], m = 0.05) => { const c = cen(q); return q.every(p => { const l = dist(p, c) || 1, r: XY = [p[0] + (c[0] - p[0]) * 0.02 / l, p[1] + (c[1] - p[1]) * 0.02 / l]; return inside(r, A) && (m <= 0 || ringD(p, A) >= m - 1e-6); }); };

/**
 * 90° burilish: boʻlak eni w1 dan eni w2 ga. Burilish markazi ichki burchakdan (a_x, a_y) ichkarida: tashqi devorlarga TURN_R_OUT sigʻishi
 * uchun a_x = max(0, R − w2), a_y = max(0, R − w1); ichki burchak ichki radius ichida qolishi kerak: √(a_x² + a_y²) ≤ TURN_R_IN.
 */
export function turnOk(w1: number, w2: number): boolean { const ax = Math.max(0, TURN_R_OUT - w2), ay = Math.max(0, TURN_R_OUT - w1); return Math.hypot(ax, ay) <= TURN_R_IN; }

/** Rampa geometriyasi: toʻrtburchaklar (egri qism — 6 boʻlak), oyogʻi va oxirgi yoʻnalishi */
export interface RampGeo { quads: XY[][]; foot: XY; head: XY; len: number }
/** toʻgʻri rampa: at dan d0 yoʻnalishda; uzunlik — H / 18 % + pastki oʻtish 3,6 m (ANDOZA) */
export function rampStraight(at: XY, d0: XY, rw: number): RampGeo {
  const L = ML.floorH / ML.slope + ML.trans;
  return { quads: [rectAlong(at, d0, L, rw)], foot: [at[0] + d0[0] * L, at[1] + d0[1] * L], head: d0, len: L };
}
/** egri boshlanadigan rampa: at dan d0 yoʻnalishda kirib, ichki radius 3,9 m bilan t tomonga 90° buriladi (≤ 13 %), keyin toʻgʻri (≤ 18 %) */
export function rampCurved(at: XY, d0: XY, t: XY, rw: number): RampGeo {
  const Rm = RAMP_R_IN + rw / 2, C: XY = [at[0] + t[0] * Rm, at[1] + t[1] * Rm], n = 6, quads: XY[][] = [];
  const P = (th: number, r: number): XY => [C[0] + r * (-t[0] * Math.cos(th) + d0[0] * Math.sin(th)), C[1] + r * (-t[1] * Math.cos(th) + d0[1] * Math.sin(th))];
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI / 2, b = (k + 1) / n * Math.PI / 2; quads.push([P(a, Rm - rw / 2), P(a, Rm + rw / 2), P(b, Rm + rw / 2), P(b, Rm - rw / 2)]); }
  const Lc = Math.PI / 2 * Rm, hc = Math.min(ML.floorH, Lc * ML.slopeCurve), Ls = Math.max(0, ML.floorH - hc) / ML.slope + ML.trans;
  const s0 = P(Math.PI / 2, Rm); quads.push(rectAlong(s0, t, Ls, rw));
  return { quads, foot: [s0[0] + t[0] * Ls, s0[1] + t[1] * Ls], head: t, len: Lc + Ls };
}

/** Yoʻlak tarmogʻi: boʻlak oʻqlari boʻylab ≤ 2 m qadamli tugunlar; boshqa boʻlak tuguni ≤ 3,5 m da — bogʻlangan */
function network(aisles: XY[][]): { pts: XY[]; nb: number[][] } {
  const pts: XY[] = [], nb: number[][] = [], own: number[] = [];
  aisles.forEach((q, ai) => {
    const { a, b } = axisOf(q), L = dist(a, b), n = Math.max(1, Math.ceil(L / 2)), base = pts.length;
    for (let k = 0; k <= n; k++) { pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); nb.push([]); own.push(ai); if (k) { nb[base + k].push(base + k - 1); nb[base + k - 1].push(base + k); } }
  });
  const cell = 4, grid = new Map<string, number[]>();
  pts.forEach((p, i) => { const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`; const a = grid.get(k); if (a) a.push(i); else grid.set(k, [i]); });
  pts.forEach((p, i) => {
    const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of grid.get(`${gx + dx},${gy + dy}`) ?? []) if (j > i && own[j] !== own[i] && dist(p, pts[j]) <= 3.5) { nb[i].push(j); nb[j].push(i); }
  });
  return { pts, nb };
}
function dijkstra(pts: XY[], nb: number[][], src: { i: number; d: number }[]): Float64Array {
  const D = new Float64Array(pts.length).fill(Infinity), H: [number, number][] = [];
  const push = (d: number, i: number) => { H.push([d, i]); let k = H.length - 1; while (k) { const p = (k - 1) >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } };
  const pop = (): [number, number] => { const t = H[0], l = H.pop()!; if (H.length) { H[0] = l; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < H.length && H[a][0] < H[m][0]) m = a; if (b < H.length && H[b][0] < H[m][0]) m = b; if (m === k) break; [H[m], H[k]] = [H[k], H[m]]; k = m; } } return t; };
  for (const s of src) if (s.d < D[s.i]) { D[s.i] = s.d; push(s.d, s.i); }
  while (H.length) { const [d, i] = pop(); if (d > D[i]) continue; for (const j of nb[i]) { const nd = d + dist(pts[i], pts[j]); if (nd < D[j]) { D[j] = nd; push(nd, j); } } }
  return D;
}
function nearestIdx(pts: XY[], p: XY): number { let bi = 0, bd = Infinity; pts.forEach((q, i) => { const d = dist(p, q); if (d < bd) { bd = d; bi = i; } }); return bi; }

export interface PlanOpts {
  /** pandus kirishi (parkentry): rampa undan ichkariga */ entry?: { at: XY; dir: number };
  /** shamollatish shaxtalari (parkentry.autoShafts) — eng yaqin joy oʻrniga koʻchiriladi */ shafts?: XY[];
  /** shaxta nuqtasi 415-band masofalariga mosmi (parkentry.entryChecks) — koʻchirilgan joy ham mos boʻlsin */ shaftOk?: (p: XY) => boolean;
  /** bino izlari — shaxta ularning ostiga tushmaydi */ avoid?: XY[][];
  /** 2-tur: garaj ustidagi binolar izlari — ustun toʻri ularning oʻqlariga moslanadi */ blds?: XY[][];
  /** seysmiklik, ball (karkas qadami chegarasi) */ seismic?: number;
  /** 09.12 (egasi: «bu yerda liftlar kolonnalar boʻladi»): garaj ustidagi binolar seksiyalarining lift-zina tugunlari (liftCores) —
   *  garajgacha tushadi, konstruktiv element (ustun oʻrnida); joylar, boʻlaklar, rampa ularni chetlab oʻtadi, tugun boʻlakka chiqadi */
  bldCores?: XY[][];
  /** ichki (ugPlan): faqat tugun boʻlakni kesmaydigan joylashuvlar */ noCut?: boolean;
  /** 09.12 (egasi: «mavjud binolar kolonna prolyotlarini ham inobatga ol»): binolar konstruktiv toʻri (axes.structGrid bloklari, bldAxes) —
   *  ustun qatorlari bino oʻqlarida, oʻqlar kesishmasidagi ustunlar (pilonlar) garajga tushadi */
  bldAxes?: BldAxes[];
  /** devorli (monolit) binoda har oʻq emas — oraliq ≥ 5,4 m boʻladigan oʻqlar (qolganlari ostida transfer toʻsin — TALQIN) */ transfer?: boolean;
}
/** bino toʻri bloki: ring — blok izi; U — koʻndalang oʻqlar normali (xs = p·U), V = (−U₁, U₀) (ys = p·V); mutlaq, mahalliy metr */
export interface BldAxes { ring: XY[]; U: XY; xs: number[]; ys: number[] }
/** devorli tizimda transfer: oʻqlarni oraliq ≥ min boʻlguncha siyraklash (chetki oʻqlar qoladi) */
export function thinAxes(xs: number[], min = 5.4): number[] {
  const s = xs.slice().sort((a, b) => a - b), out = [s[0]];
  for (let i = 1; i < s.length; i++) { const last = s.length - 1; if (s[i] - out[out.length - 1] >= min - 1e-6 && (i === last || s[last] - s[i] >= min - 1e-6 || s[last] - s[i] < 0.6)) out.push(s[i]); else if (i === last) { if (s[i] - out[out.length - 1] < min && out.length > 1) out.pop(); out.push(s[i]); } }
  return out;
}
/** bloklar oʻqlari kesishmasidagi ustunlar (0,5 × 0,5 m, blok yoʻnalishida), blok izi ichida (chegara 0,3 m bilan) */
export function axisPosts(ax: BldAxes[], transfer = false): XY[][] {
  const out: XY[][] = [];
  for (const b of ax) {
    const U = b.U, V: XY = [-U[1], U[0]], h = COL_W / 2, xs = transfer ? thinAxes(b.xs) : b.xs, ys = transfer ? thinAxes(b.ys) : b.ys;
    for (const x of xs) for (const y of ys) {
      const c: XY = [U[0] * x + V[0] * y, U[1] * x + V[1] * y];
      if (!inside(c, b.ring) && ringD(c, b.ring) > 0.3) continue;
      out.push([[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, d]) => [c[0] + U[0] * a + V[0] * d, c[1] + U[1] * a + V[1] * d] as XY));
    }
  }
  return out;
}
/**
 * Seksiya lift-zina tugunlari izi (garaj sathida): har seksiya zina va liftlari — bino yoʻnalishidagi toʻrtburchak (+ devor 0,25 m).
 * TALQIN: lift garajgacha tushadi, tambur-shlyuz tugun izi ichida; zina katagi garajda alohida chiqish bilan (yer usti qismidan ajratilgan).
 */
export function liftCores(secs: { stairs: XY[][]; lifts: XY[][] }[], bld: XY[]): XY[][] {
  const a = angOf(bld), U: XY = [Math.cos(a), Math.sin(a)], V: XY = [-U[1], U[0]], w = 0.25, out: XY[][] = [];
  for (const sc of secs) {
    const pts = [...sc.stairs, ...sc.lifts].flat(); if (pts.length < 3) continue;
    const us = pts.map(p => p[0] * U[0] + p[1] * U[1]), vs = pts.map(p => p[0] * V[0] + p[1] * V[1]);
    const u0 = Math.min(...us) - w, u1 = Math.max(...us) + w, v0 = Math.min(...vs) - w, v1 = Math.max(...vs) + w;
    out.push([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [U[0] * u + V[0] * v, U[1] * u + V[1] * v] as XY));
  }
  return out;
}
/** hovli ostidagi ustun qadami: 3 joy + ustun oraligʻi */
export const YARD_STEP = 3 * 2.5 + COL_GAP;
/** bino ostidagi karkas qadami: seysmiklik toʻplamidan (QMQ 2.01.03-19, 3.1-jadval; axes.stepSet) eng koʻp joy/m beradigani */
export function bldStep(seismic = 8): number {
  const set = stepSet('frame', seismic).set, n = (s: number) => Math.floor((s - COL_GAP) / 2.5 + 1e-9);
  return set.slice().sort((a, b) => n(b) / b - n(a) / a || a - b)[0];
}
const angOf = (r: XY[]) => { let bl = 0, ba = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = dist(a, b); if (l > bl) { bl = l; ba = Math.atan2(b[1] - a[1], b[0] - a[0]); } } return ((ba % Math.PI) + Math.PI) % Math.PI; };
/**
 * Ustun oʻqlari (ShNQ 2.01.06-25, 34-band: yuqori qavat devorlari / ustunlari pastda uzilmaydi — TALQIN: bino ostida parkovka ustunlari
 * bino karkasi oʻqlarida). Yoʻnalish — eng katta bino (garaj ustidagi) uzun tomoni; shu yoʻnalishga parallel yoki tik binolar ostida oʻqlar
 * bino torets fasadidan bldStep qadam bilan (oxirgi oraliq — qoldiq), hovli ostida — YARD_STEP. Bino yoʻq — null (har 3 joyda ustun).
 */
export function colGrid(A: XY[], blds: XY[][], seismic = 8, lead?: XY[], bax?: BldAxes[], transfer = false): (ColGrid & { step: number; aligned: number; skew: number; skewB: XY[][] }) | null {
  const on = blds.filter(b => b.some(p => inside(p, A)) || inside(cen(b), A));
  if (!on.length) return null;
  // aniqlik (08.12): asosiy yoʻnalish — eng katta bino, agar u uchastka qirralaridan biriga parallel / tik boʻlsa; aks holda (masalan, burilgan
  // minora) — uchastkaning eng uzun qirrasi: butun garaj burilgan binoga moslansa tor uchastkada joylar yoʻqoladi. Burilgan binolar ostida —
  // alohida zona oʻz oʻqlari bilan (planOnce)
  const par = (a: number, b: number) => { const d = Math.abs(((a - b) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2)); return Math.min(d, Math.PI / 2 - d) < 0.05; };
  const edges: { a: number; l: number }[] = []; for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length], l = dist(p, q); if (l >= 8) edges.push({ a: ((Math.atan2(q[1] - p[1], q[0] - p[0]) % Math.PI) + Math.PI) % Math.PI, l }); }
  const ranked = on.slice().sort((a, b) => area(b) - area(a)), dom = lead ?? ranked.find(b => edges.some(e => par(angOf(b), e.a)));
  const ang = dom ? angOf(dom) : edges.length ? edges.sort((a, b) => b.l - a.l)[0].a : angOf(ranked[0]), U: XY = [Math.cos(ang), Math.sin(ang)], T = (p: XY) => p[0] * U[0] + p[1] * U[1];
  const al = on.filter(b => par(angOf(b), ang)), skewB = on.filter(b => !par(angOf(b), ang));
  if (!al.length) return { ang, lines: [], step: bldStep(seismic), aligned: 0, skew: skewB.length, skewB };
  const sb = bldStep(seismic), minBay = COL_GAP + 2.5, V: XY = [-U[1], U[0]], Vv = (p: XY) => p[0] * V[0] + p[1] * V[1];
  const uA = A.map(T), u0 = Math.min(...uA) - YARD_STEP, u1 = Math.max(...uA) + YARD_STEP;
  const linesFor = (bs: XY[][]): number[] => {
    // har bino (seksiya) oʻz toretsidan: qoʻshni seksiyalar chok bilan — har birining oʻqlari oʻzidan (aniqlik, 08.12)
    const rs = bs.map(b => [Math.min(...b.map(T)), Math.max(...b.map(T)), b] as [number, number, XY[]]).sort((a, b) => a[0] - b[0]);
    const mg: [number, number][] = []; for (const r of rs) { const l = mg[mg.length - 1]; if (l && r[0] <= l[1] + minBay) l[1] = Math.max(l[1], r[1]); else mg.push([r[0], r[1]]); }
    const lines: number[] = [];
    const yard = (a: number, b: number) => { for (let u = a + YARD_STEP; u < b - minBay + 1e-6; u += YARD_STEP) lines.push(u); };
    for (let u = mg[0][0] - YARD_STEP; u > u0; u -= YARD_STEP) lines.push(u);
    for (const r of rs) {
      // 09.12: bino toʻri berilgan boʻlsa — haqiqiy oʻqlar (blok U garaj U ga parallel — xs, tik — ys), aks holda torets + bldStep
      const real = (bax ?? []).filter(x => inside(cen(x.ring), r[2])).flatMap(x => { const pU = Math.abs(x.U[0] * U[0] + x.U[1] * U[1]) > 0.7, V2: XY = [-x.U[1], x.U[0]], vs = pU ? (transfer ? thinAxes(x.xs) : x.xs) : (transfer ? thinAxes(x.ys) : x.ys), mid = pU ? (x.ys[0] + x.ys[x.ys.length - 1]) / 2 : (x.xs[0] + x.xs[x.xs.length - 1]) / 2; return vs.map(w => T(pU ? [x.U[0] * w + V2[0] * mid, x.U[1] * w + V2[1] * mid] : [x.U[0] * mid + V2[0] * w, x.U[1] * mid + V2[1] * w])); });
      if (real.length >= 2) { lines.push(...real); continue; }
      let u = r[0]; for (; u <= r[1] + 1e-6; u += sb) lines.push(u); if (u - sb < r[1] - 0.5) lines.push(r[1]);
    }
    mg.forEach((r, k) => yard(r[1], k + 1 < mg.length ? mg[k + 1][0] : u1));
    lines.sort((a, b) => a - b);
    // chokdagi juft oʻqlar (< 0,6 m) — bitta ustun qatori
    return lines.filter((u, i) => i === 0 || u - lines[i - 1] >= 0.6);
  };
  const lines = linesFor(al);
  // aniqlik (08.12): qarama-qarshi tomondagi binolar toretslari bir chiziqda emas — har bino (v boʻyicha guruh) ostidagi qatorlar oʻz
  // binosining oʻqlari bilan (bands), qolgan qatorlar — umumiy chiziqlar bilan
  const vr = al.map(b => ({ b, v0: Math.min(...b.map(Vv)), v1: Math.max(...b.map(Vv)) })).sort((a, b) => a.v0 - b.v0);
  const cl: { v0: number; v1: number; bs: XY[][] }[] = [];
  for (const x of vr) { const l = cl[cl.length - 1]; if (l && x.v0 <= l.v1 + 0.5) { l.v1 = Math.max(l.v1, x.v1); l.bs.push(x.b); } else cl.push({ v0: x.v0, v1: x.v1, bs: [x.b] }); }
  const bands = cl.length > 1 ? cl.map(c => ({ v0: c.v0, v1: c.v1, lines: linesFor(c.bs) })) : undefined;
  return { ang, lines, ...(bands ? { bands } : {}), step: sb, aligned: al.length, skew: skewB.length, skewB };
}

export function planOnce(A: XY[], mod: ParkModule, lanes: 1 | 2, o: PlanOpts, nRamps = 1, ang?: number, combo = 0): (UgPlan & { combos: number }) | null {
  // burilgan binolar zonalari: bino OBB + ZONE_M, kontur bilan kesishgani; asosiy reja ularni toʻsiq sifatida chetlab oʻtadi.
  // Asosiy toʻr nomzodlari: odatiy (colGrid) va har burilgan bino yoʻnalishi — eng koʻp joy bergani (ikkalasida ham ustunlar bino oʻqlarida)
  const sm = o.seismic ?? 8, cgB = o.blds?.length ? colGrid(A, o.blds, sm, undefined, o.bldAxes, o.transfer) : null, cg0 = cgB ?? (ang != null ? { ang, lines: [], step: YARD_STEP, aligned: 0, skew: 0, skewB: [] } : null);
  type Zone = { b?: XY[]; Z: XY[]; ang?: number };
  const zonesOf = (g: typeof cg0): Zone[] => (g?.skewB ?? []).map(b => { const Z = clipConvex(A, obb(b, ZONE_M)); return Z.length >= 3 && area(Z) > 150 ? { b, Z } : null; }).filter((z): z is { b: XY[]; Z: XY[] } => !!z);
  // 09.12: bino lift-zina tugunlari (konstruktiv) — garaj ichidagilari; qattiq toʻsiq
  const posts = axisPosts(o.bldAxes ?? [], !!o.transfer).filter(q => inside(cen(q), A) && !(o.bldCores ?? []).some(k => inside(cen(q), k)));
  const bc = (o.bldCores ?? []).filter(q => inside(cen(q), A)), hardR = [...bc, ...posts], hardIn = (Z: XY[]) => hardR.filter(q => inside(cen(q), Z) || hit(q, Z)).map(q => ({ ring: q, buf: 0, hard: true }));
  const zLay = (zs: Zone[]) => zs.map(z => {
    if (z.b) { const g = colGrid(z.Z, [z.b], sm, undefined, o.bldAxes, o.transfer); return g ? layoutStalls(z.Z, hardIn(z.Z), mod, COL_GAP, g, !!o.noCut) : null; }
    // qanot zonasi: qatorlar qanot boʻylab; ostidagi binolar boʻlsa — ularning oʻqlari
    const inZ = (o.blds ?? []).filter(b => inside(cen(b), z.Z)), g = inZ.length ? colGrid(z.Z, inZ, sm, undefined, o.bldAxes, o.transfer) : null;
    return layoutStalls(z.Z, hardIn(z.Z), mod, COL_GAP, g && g.skew === 0 ? g : { ang: z.ang!, lines: [] }, !!o.noCut);
  });
  const grids = [cg0, ...(cg0?.skewB ?? []).map(b => colGrid(A, o.blds!, sm, b, o.bldAxes, o.transfer))];
  // aniqlik (08.12): L shakl (bitta ichki burchak) — kichik qanot alohida zona, qatorlar uning uzunligi boʻylab
  const wing = wingZone(A);
  // nomzodlar (toʻr × qanot) xom joylar soni boʻyicha; ugPlan eng yaxshi bir nechtasini toʻliq reja bilan solishtiradi (combo)
  const combos: { cg: typeof cg0; zones: Zone[]; L: ReturnType<typeof layoutStalls>; Lz: (ReturnType<typeof layoutStalls> | null)[]; n: number }[] = [];
  for (const g of grids) for (const w of wing ? [null, wing] : [null]) {
    const zs = [...zonesOf(g), ...(w ? [w] : [])], L1 = layoutStalls(A, [...zs.map(z => ({ ring: z.Z, buf: 0 })), ...hardR.filter(q => !zs.some(z => inside(cen(q), z.Z))).map(q => ({ ring: q, buf: 0, hard: true }))], mod, COL_GAP, g ?? undefined, !!o.noCut), Lz1 = zLay(zs), n = L1.n + Lz1.reduce((t, x) => t + (x?.n ?? 0), 0) - CUT_PEN * ((L1.cut ?? 0) + Lz1.reduce((t, x) => t + (x?.cut ?? 0), 0));
    combos.push({ cg: g, zones: zs, L: L1, Lz: Lz1, n });
  }
  combos.sort((a, b) => b.n - a.n);
  const best = combos[Math.min(combo, combos.length - 1)];
  const cg = best!.cg, zones = best!.zones, L = best!.L, Lzs = best!.Lz;
  if (!L.n) return null;
  const notes: string[] = [];
  if (cg && cgB) notes.push(`Ustunlar: bino ostida karkas qadami ${String(cg.step).replace('.', ',')} m (${o.seismic ?? 8} ball, QMQ 2.01.03-19, 3.1-jadval), hovli ostida ${String(YARD_STEP).replace('.', ',')} m; oʻqlar bino torets fasadidan (ShNQ 2.01.06-25, 34-band — TALQIN)` + (cg.skew - zones.filter(z => z.b).length > 0 ? `; ${cg.skew - zones.filter(z => z.b).length} ta bino toʻrga burchak ostida va zona sigʻmadi — uning ustunlari alohida tekshirilsin` : ''));
  let stalls = L.stalls.slice();
  const aisles = L.aisles.slice(), cols = (L.cols ?? []).slice(), U: XY = [Math.cos(L.angle), Math.sin(L.angle)], V: XY = [-U[1], U[0]];
  const T = (p: XY) => p[0] * U[0] + p[1] * U[1], Vv = (p: XY) => p[0] * V[0] + p[1] * V[1], G = (t: number, s: number): XY => [U[0] * t + V[0] * s, U[1] * t + V[1] * s];
  // 1) koʻndalang ulovchi boʻlaklar: v boʻyicha qoʻshni boʻlaklar orasida, ikkala uchida (ikkalasining ichida), eni — boʻlak eni
  const ais = aisles.map(q => { const ts = q.map(T), vs = q.map(Vv); return { t0: Math.min(...ts), t1: Math.max(...ts), v0: Math.min(...vs), v1: Math.max(...vs) }; }).sort((a, b) => a.v0 - b.v0);
  const aw = ais.length ? Math.round((ais[0].v1 - ais[0].v0) * 10) / 10 : 6, conns: XY[][] = [];
  for (let i = 0; i + 1 < ais.length; i++) {
    const a = ais[i], b = ais[i + 1];
    if (Math.min(a.t1, b.t1) - Math.max(a.t0, b.t0) < 3 * aw) continue;   // boʻylama ustma-ust emas — alohida guruh
    // ikkala uchida va oraliqda (≤ CONN_STEP m da) — evakuatsiya yoʻli boʻlak boʻylab qisqarsin (1081-band)
    const lo = Math.max(a.t0, b.t0) + aw / 2, hi = Math.min(a.t1, b.t1) - aw / 2, nm = Math.max(1, Math.ceil((hi - lo) / CONN_STEP));
    for (let e = 0; e <= nm; e++) {
      const t0 = lo + (hi - lo) * e / nm, va = (a.v0 + a.v1) / 2, vb = (b.v0 + b.v1) / 2;
      // joy chegaralariga moslash: ±1,5 m siljishlar ichida eng kam joy oladigani
      let bq: XY[] | null = null, bn = Infinity;
      for (let dlt = -1.5; dlt <= 1.5 + 1e-9; dlt += 0.25) {
        const tc = Math.max(lo, Math.min(hi, t0 + dlt)), q = [G(tc - aw / 2, va), G(tc + aw / 2, va), G(tc + aw / 2, vb), G(tc - aw / 2, vb)];
        if (!within(q, A, 0) || hardR.some(k => hit(q, k))) continue;
        const n = stalls.filter(s => hit(s, q)).length; if (n < bn) { bn = n; bq = q; }
      }
      if (bq) conns.push(bq);
    }
  }
  stalls = stalls.filter(s => !conns.some(c => hit(s, c)));
  aisles.push(...conns);
  // burilgan bino zonasi: oʻz oʻqlari (bino toretsidan karkas qadami) bilan alohida joylashtirish; tarmoqqa ulanish — 2b koʻprik
  for (const Lz of Lzs) {
    if (!Lz?.n) continue;
    const clear = (q: XY[]) => !aisles.some(a => hitT(q, a, 0.01)) && !stalls.some(s => hitT(q, s, 0.01));
    const ok = Lz.stalls.filter(clear), okA = Lz.aisles.filter(q => !stalls.some(s => hitT(q, s, 0.05)));
    stalls.push(...ok); aisles.push(...okA); cols.push(...(Lz.cols ?? []).filter(clear));
  }
  if (zones.some(z => z.b)) notes.push(`Burchak ostidagi ${zones.filter(z => z.b).length} ta bino ostida — alohida zona, joylar va ustunlar bino oʻqlari boʻyicha (ShNQ 2.01.06-25, 34-band — TALQIN)`);
  if (!turnOk(aw, aw)) notes.push(`Burilish: ${aw} m boʻlakdan ${aw} m ulovchiga 6,2 m radius sigʻmaydi (1-ilova)`);
  // 2) rampalar: pandus kirishidan (toʻgʻri; sigʻmasa — R ≥ 7,4 m egri bilan chegara boʻylab), qolgani chegaraga yaqin boʻlak uchidan
  const rw = lanes === 2 ? 2 * ML.lane + ML.sep : ML.lane, ramps: XY[][] = [], leads: XY[][] = [];
  let rampFit = true, nR = 0;
  const axes = () => aisles.map(x => axisOf(x)).flatMap(x => [x.a, x.b]);
  const lost = (g: RampGeo) => stalls.filter(s => g.quads.some(q => hit(s, q))).length;
  const rampFeet: XY[] = [];
  // oyogʻidan boʻlakkacha oʻtish yoʻli: avval davomida, topilmasa — eng yaqin boʻlak uchiga
  const leadOf = (g: RampGeo): XY[] | null => {
    for (let s = 0; s <= 25; s += 0.5) {
      const p: XY = [g.foot[0] + g.head[0] * s, g.foot[1] + g.head[1] * s];
      if (aisles.some(q => inside(p, q))) return s > 0.5 ? rectAlong(g.foot, g.head, s + aw / 2, Math.max(rw, ML.lane)) : null;
      if (!inside(p, A)) break;
    }
    const pts = axes(), e = pts[nearestIdx(pts, g.foot)], l = e ? dist(g.foot, e) : Infinity;
    if (e && l > 0.5 && l < 30) return rectAlong(g.foot, [(e[0] - g.foot[0]) / l, (e[1] - g.foot[1]) / l], l, ML.lane);
    // 23.12: uchlari uzoq boʻlsa — boʻlak oʻqining eng yaqin nuqtasiga (uzun boʻlak oʻrtasi yonidagi rampa tarmoqqa ulanmay qolardi)
    const near = aisles.map(q => { const { a, b } = axisOf(q), dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((g.foot[0] - a[0]) * dx + (g.foot[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return [a[0] + dx * k, a[1] + dy * k] as XY; });
    const q = near[nearestIdx(near, g.foot)], d = q ? dist(g.foot, q) : Infinity;
    return d > 0.5 && d < 30 ? rectAlong(g.foot, [(q[0] - g.foot[0]) / d, (q[1] - g.foot[1]) / d], d, ML.lane) : null;
  };
  // 22.12: oʻtish yoʻli ham lift-zina tuguni ustidan oʻtmaydi — bunday rampa faqat boshqasi topilmaganda olinadi
  const leadHit = (g: RampGeo) => { const q = leadOf(g); return !!q && hardR.some(k => hit(q, k)); };
  const addRamp = (g: RampGeo) => { ramps.push(...g.quads); nR++; rampFeet.push(g.foot); const q = leadOf(g); if (q) leads.push(q); };
  // rampa nomzodlari: nuqta p dan d yoʻnalishda — toʻgʻri, chapga / oʻngga egri; sigʻishi — kontur ichida
  const candAt = (p: XY, d: XY) => { const l: XY = [-d[1], d[0]], r: XY = [d[1], -d[0]]; return [rampStraight(p, d, rw), rampCurved(p, d, l, rw), rampCurved(p, d, r, rw)]; };
  const fits = (g: RampGeo) => g.quads.every(q => within(q, A, 0)) && !ramps.some(r => g.quads.some(q => hit(q, r))) && !hardR.some(k => g.quads.some(q => hit(q, k)));
  // aniqlik (08.12): kontur boʻylab (har 2 m, ichkariga normal) at dan maxD gacha eng yaqin sigʻadigani; rampa hech qachon konturdan chiqmaydi
  const alongEdge = (at: XY, maxD: number): RampGeo | null => {
    let best: RampGeo | null = null, bd = Infinity, bestH: RampGeo | null = null, bh = Infinity;   // bestH — oʻtish yoʻli tugunga tegadigani
    for (let i = 0; i < A.length; i++) {
      const a = A[i], b = A[(i + 1) % A.length], L = dist(a, b); if (L < 4) continue;
      const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nIn: XY = inside([(a[0] + b[0]) / 2 - u[1] * 0.5, (a[1] + b[1]) / 2 + u[0] * 0.5], A) ? [-u[1], u[0]] : [u[1], -u[0]];
      for (let s0 = 0; s0 <= L; s0 += 2) {
        const p: XY = [a[0] + u[0] * s0 + nIn[0] * 0.1, a[1] + u[1] * s0 + nIn[1] * 0.1], dd = dist(p, at); if (dd > maxD) continue;
        for (const c of candAt(p, nIn)) { if (!fits(c)) continue; const sc = dd + lost(c) * 0.5; if (sc >= bd) continue; if (!leadHit(c)) { bd = sc; best = c; } else if (sc < bh) { bh = sc; bestH = c; } }
      }
    }
    return best ?? bestH;
  };
  if (o.entry) {
    const d0: XY = [-Math.cos(o.entry.dir), -Math.sin(o.entry.dir)];
    // kirish nuqtasi garaj chetida (devor ichki yuzasidan tashqarida boʻlishi mumkin) — ichkariga devordan 0,1 m gacha suriladi
    let at = o.entry.at; for (let s = 0; s <= 6; s += 0.1) { const p: XY = [o.entry.at[0] + d0[0] * s, o.entry.at[1] + d0[1] * s]; if (inside(p, A) && ringD(p, A) >= 0.1) { at = p; break; } }
    const cand = candAt(at, d0);
    const fit = cand.filter(fits), free0 = fit.filter(c => !leadHit(c)), pick = (cs: RampGeo[]) => !cs.length ? null : cs[0] === cand[0] ? cand[0] : cs.sort((x, y) => lost(x) - lost(y))[0];
    let g = pick(free0);
    if (!g) { const e = alongEdge(at, 40); g = e && (!fit.length || !leadHit(e)) ? e : pick(fit); if (g && g === e) notes.push(`Rampa kirish joyiga sigʻmadi — kontur boʻylab ${Math.round(dist(e.quads[0][0], at))} m nariga koʻchirildi (41-band)`); }
    if (!g) { rampFit = false; g = cand[0]; notes.push('Rampa kontur ichiga sigʻmadi (toʻgʻri ham, R 7,4 m egri ham) — kirish joyini koʻchiring'); }
    addRamp(g);
  }
  const cands: { o: XY; u: XY; d: number }[] = [];
  for (const a of L.aisles) {
    const { a: m0, b: m1 } = axisOf(a), len = dist(m0, m1);
    if (len < ML.floorH / ML.slope + ML.trans + 2 * ML.stallW) continue;
    for (const [p, e] of [[m0, m1], [m1, m0]] as const) cands.push({ o: p, u: [(e[0] - p[0]) / len, (e[1] - p[1]) / len], d: ringD(p, A) });
  }
  cands.sort((a, b) => a.d - b.d);
  for (const c of cands) {
    if (nR >= nRamps) break;
    if (ramps.some(r => dist(cen(r), c.o) < 40)) continue;
    const g = rampStraight(c.o, c.u, rw); if (!fits(g) || leadHit(g)) continue;
    addRamp(g);
  }
  // boʻlak uchidan sigʻmadi — kontur boʻylab istalgan joyda (markazga eng yaqin chet)
  for (let k = 0; nR < Math.max(1, nRamps) && k < 3; k++) { const c0 = cen(A), g = alongEdge(c0, Infinity); if (!g) break; addRamp(g); }
  const free = (q: XY[]) => !ramps.some(r => hit(q, r)) && !leads.some(r => hit(q, r));
  stalls = stalls.filter(free);
  aisles.push(...leads);
  // 2b) ulanish (aniqlik sinovi, 08.12): rampaga tutash boʻlaklar tarmogʻidan ajralgan boʻlaklar — eng yaqin joyidan koʻprik
  //     (eni boʻlak eni, kontur ichida, rampa / tugunga tegmasdan); koʻprik qurilmasa — boʻlak va faqat unga ochiladigan joylar olib tashlanadi
  {
    const touch = (a: XY[], b: XY[]) => hitT(a, b, -0.3);
    const comps = (): number[] => { const c = aisles.map(() => -1); let k = 0; for (let i = 0; i < aisles.length; i++) { if (c[i] >= 0) continue; const st = [i]; c[i] = k; while (st.length) { const x = st.pop()!; for (let j = 0; j < aisles.length; j++) if (c[j] < 0 && touch(aisles[x], aisles[j])) { c[j] = k; st.push(j); } } k++; } return c; };
    let cmp = comps();
    const mainOf = () => { const r = ramps.length ? aisles.findIndex(a => ramps.some(q => touch(q, a))) : -1; if (r >= 0) return cmp[r]; const cnt = new Map<number, number>(); cmp.forEach(c => cnt.set(c, (cnt.get(c) ?? 0) + 1)); return [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0; };
    for (let guard = 0; guard < 12; guard++) {
      const m = mainOf(), rest = [...new Set(cmp.filter(c => c !== m))]; if (!rest.length) break;
      let built = false;
      for (const c of rest) {
        // komponent boʻlaklari oʻqlari uchlari → asosiy tarmoq boʻlaklari oʻqlarining eng yaqin nuqtasi
        const ends = aisles.filter((_, i) => cmp[i] === c).flatMap(a => { const x = axisOf(a); return [x.a, x.b, [(x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2] as XY]; });
        const tgt = aisles.filter((_, i) => cmp[i] === m);
        let best: XY[] | null = null, bl = Infinity;
        for (const e of ends) for (const t of tgt) {
          const x = axisOf(t), dx = x.b[0] - x.a[0], dy = x.b[1] - x.a[1], L2 = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((e[0] - x.a[0]) * dx + (e[1] - x.a[1]) * dy) / L2)), q: XY = [x.a[0] + dx * k, x.a[1] + dy * k], l = dist(e, q);
          if (l < 0.5 || l > 40 || l >= bl) continue;
          const br = rectAlong(e, [(q[0] - e[0]) / l, (q[1] - e[1]) / l], l, aw);
          if (!within(br, A, 0) || ramps.some(r => hit(br, r)) || hardR.some(k => hit(br, k))) continue;
          best = br; bl = l;
        }
        if (best) { aisles.push(best); const b = best; stalls = stalls.filter(q => !hit(q, b)); built = true; }
      }
      cmp = comps();
      if (!built) break;
    }
    const m = mainOf(), drop = aisles.map((_, i) => cmp[i] !== m);
    if (drop.some(Boolean)) {
      const keep = aisles.filter((_, i) => !drop[i]), gone = aisles.filter((_, i) => drop[i]);
      const n0 = stalls.length; stalls = stalls.filter(q => opens(q, keep) || !opens(q, gone));
      aisles.length = 0; aisles.push(...keep);
      if (n0 - stalls.length) notes.push(`Ulanish: rampa tarmogʻiga ulanmagan ${gone.length} boʻlak va ${n0 - stalls.length} joy olib tashlandi`);
    }
    // boʻlakka ochilmaydigan joy (masalan, zona boʻlagi tushib qolgan) — kirib boʻlmaydi
    stalls = stalls.filter(q => opens(q, aisles));
  }
  // 3) shamollatish shaxtalari — eng yaqin joy oʻrniga (boʻlakka tushmaydi), bino ostida emas
  const shafts: XY[] = [];
  for (const sp of o.shafts ?? []) {
    // sinov (08.12): koʻchirilgan shaxta derazagacha 15 m ni buzmasin — asl nuqta mos boʻlsa, faqat mos joylar orasidan
    let bi = -1, bd = Infinity;
    const need = !!o.shaftOk && o.shaftOk(sp);
    stalls.forEach((s, i) => { const c = cen(s); if ((o.avoid ?? []).some(b => inside(c, b) || ringD(c, b) < 1)) return; const d = dist(c, sp); if (d < bd && (!need || o.shaftOk!(c))) { bd = d; bi = i; } });
    if (bi < 0) { shafts.push(sp); continue; }
    shafts.push(cen(stalls[bi])); stalls.splice(bi, 1);
  }
  // 4) zina-lift tugunlari: yoʻlak tarmogʻi boʻylab eng uzoq joy ≤ 40 m boʻlguncha; kamida max(2, ⌈S / 3000⌉ + 1)
  const net = network(aisles), otsek = Math.max(1, Math.ceil(area(A) / OTSEK_M2)), kMin = Math.max(2, otsek + 1);
  // tugunga bogʻlash: 4 m katakli indeks bilan eng yaqin tarmoq tuguni
  const cell = 4, gi = new Map<string, number[]>();
  net.pts.forEach((p, i) => { const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`; const a = gi.get(k); if (a) a.push(i); else gi.set(k, [i]); });
  const att = (p: XY) => {
    const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
    for (let r = 1; r <= 12; r++) { let bi = -1, bd = Infinity; for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (const j of gi.get(`${gx + dx},${gy + dy}`) ?? []) { const d = dist(p, net.pts[j]); if (d < bd) { bd = d; bi = j; } } if (bi >= 0 && bd <= r * cell) return { i: bi, d: bd }; }
    const i = nearestIdx(net.pts, p); return { i, d: dist(p, net.pts[i]) };
  };
  // tugun izi: 2 joy eni (5 m); orqama-orqa qatorlar orasida boʻlsa — ikkala qator chuqurligida (5 × 11 m: zina katagi ≥ 1 m marsh (39-band),
  // lift va tambur-shlyuz — ANDOZA; ikki boʻlakka chiqadi), aks holda bitta qator. 08.12 aniqlik: 3 joy (7,5 m) ortiqcha edi
  const coreAt = (q: XY[]): XY[] => {
    const lu = q.map(T), lv = q.map(Vv), w = Math.max(...lu) - Math.min(...lu), uc = Math.min(...lu) + w, v0 = Math.min(...lv), v1 = Math.max(...lv), d = v1 - v0;
    const r1 = [G(uc - w, v0), G(uc + w, v0), G(uc + w, v1), G(uc - w, v1)];
    const vc = (v0 + v1) / 2, nearA = aisles.some(a => inside(G(uc, v1 + 0.5), a)) ? 1 : aisles.some(a => inside(G(uc, v0 - 0.5), a)) ? -1 : 0;
    if (!nearA) return r1;
    const b0 = nearA > 0 ? v0 - d : v0, b1 = nearA > 0 ? v1 : v1 + d, r2 = [G(uc - w, b0), G(uc + w, b0), G(uc + w, b1), G(uc - w, b1)];
    void vc;
    return within(r2, A, 0) && !aisles.some(a => hit(r2, a)) ? r2 : r1;
  };
  const cores: XY[][] = [], ctr: XY[] = [], took: number[][] = [], coreSrc = new Map<XY, { i: number; d: number }[]>();
  const sc = stalls.map(cen), sa = sc.map(att);
  // 110-band: bitta evakuatsiya chiqishi rampada boʻlishi mumkin (trotuar bilan) — rampa oyogʻi doimiy chiqish (TALQIN)
  const base = rampFeet.length ? [att(rampFeet[0])] : [];
  const evacFor = (cs: XY[], al: number[]): { far: number[]; max: number } => {
    const src = [...base, ...cs.flatMap(c => coreSrc.get(c) ?? [att(c)])];
    if (!src.length) return { far: al.map(() => Infinity), max: Infinity };
    const D = dijkstra(net.pts, net.nb, src), far = al.map(i => D[sa[i].i] + sa[i].d);
    return { far, max: far.length ? Math.max(...far) : 0 };
  };
  let alive = stalls.map((_, i) => i), evac = 0;
  const exits = () => base.length + ctr.length;
  // 09.12: bino lift-zina tugunlari — birinchi chiqishlar (boʻlakka ≤ 3 m da chiqsa); olib tashlanmaydi. Ostidagi joylar olinadi
  const near = (k: XY[]) => aisles.some(a => hitT(k, a, -3));
  let fixed = 0, bcFar = 0;
  const walks: XY[][] = [];
  // boʻlak qirrasidagi eng yaqin nuqta
  const closest = (p: XY, r: XY[]): XY => { let bq: XY = r[0], bd = Infinity; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), q: XY = [a[0] + dx * t, a[1] + dy * t], d = dist(p, q); if (d < bd) { bd = d; bq = q; } } return bq; };
  for (const k of bc) {
    let wk: XY[] | null = null;
    if (!near(k)) {
      // boʻlakdan uzoq (qator orqasida) — eng yaqin boʻlakkacha 1,5 m piyoda oʻtish, ostidagi joylar olinadi
      const c0 = cen(k); let bw: XY[] | null = null, bl = Infinity;
      for (const a of aisles) { const q = closest(c0, a), l = dist(c0, q); if (l > 14 || l >= bl || l < 0.5) continue; const w = rectAlong(c0, [(q[0] - c0[0]) / l, (q[1] - c0[1]) / l], l + 0.3, 1.5); if (!within(w, A, 0) || ramps.some(r => hit(w, r))) continue; bw = w; bl = l; }
      if (!bw) { bcFar++; continue; }
      wk = bw; walks.push(bw);
    }
    cores.push(k); const cc = cen(k); ctr.push(cc); fixed++;
    coreSrc.set(cc, k.map((p, j) => { const n = k[(j + 1) % k.length], mid: XY = [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2]; return att(mid); }));
    const ovl = (i: number) => inside(sc[i], k) || hitT(stalls[i], k, 0.05) || (!!wk && hitT(stalls[i], wk, 0.05));
    took.push(alive.filter(ovl)); alive = alive.filter(i => !ovl(i));
  }
  if (bc.length) notes.push(`Liftlar: binolarning ${bc.length} ta lift-zina tuguni garajgacha tushadi — konstruktiv element (ustun oʻrnida), joylar va boʻlaklar ularni chetlab oʻtadi` + (fixed ? `; ${fixed} tasi evakuatsiya chiqishi` : '') + (bcFar ? `; ${bcFar} tasi boʻlakdan > 3 m — liftga yoʻl yoʻq, tekshirilsin` : '') + ' (TALQIN)');
  for (let k = 0; k < CORE_MAX && alive.length > 6; k++) {
    const E = evacFor(ctr, alive), far = E.far; evac = E.max;
    if (ctr.length >= kMin - (base.length ? 1 : 0) && ctr.length >= 1 && evac <= EVAC_MAX) break;
    // eng uzoq joy f; nomzodlar — f dan yoʻlak boʻylab ≤ 34 m dagilar (~16 ta, tarqoq); hozir qamralmagan joylardan eng koʻpini qamragani
    let f = 0; for (let j = 1; j < far.length; j++) if (far[j] > far[f]) f = j;
    const Df = dijkstra(net.pts, net.nb, [sa[alive[f]]]);
    const pool = alive.map((i, j) => ({ i, j, df: Df[sa[i].i] + sa[i].d })).filter(x => x.df <= EVAC_MAX - 6).sort((a, b) => b.df - a.df);
    const step = Math.max(1, Math.floor(pool.length / 16)), cand = pool.filter((_, q) => q % step === 0).slice(0, 16);
    const unc = far.map(x => x > EVAC_MAX - 2);
    let m = f, best = -1;
    for (const c of cand) {
      const Dc = dijkstra(net.pts, net.nb, [sa[c.i]]);
      let n = 0; alive.forEach((i, j) => { if (unc[j] && Dc[sa[i].i] + sa[i].d <= EVAC_MAX - 2) n++; });
      if (n > best) { best = n; m = c.j; }
    }
    const core = coreAt(stalls[alive[m]]);
    cores.push(core); const cc = cen(core); ctr.push(cc);
    coreSrc.set(cc, core.map((p, j) => { const n = core[(j + 1) % 4], mid: XY = [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2]; return att(mid); }));
    const ovl = (i: number) => inside(sc[i], core) || hitT(stalls[i], core, 0.05);   // tugun chekkasi qisman tegadigan joy ham olinadi
    took.push(alive.filter(ovl)); alive = alive.filter(i => !ovl(i));
  }
  // ortiqcha tugunlarni olib tashlash: olib tashlansa ham ≤ 40 m va chiqishlar soni yetarli boʻlsa — joylar qaytadi
  for (let k = cores.length - 1; k >= fixed && exits() > kMin; k--) {
    const cs = ctr.filter((_, j) => j !== k), al = [...alive, ...took[k]];
    if (evacFor(cs, al).max <= EVAC_MAX) { cores.splice(k, 1); ctr.splice(k, 1); took.splice(k, 1); alive = al; }
  }
  evac = evacFor(ctr, alive).max;
  if (!Number.isFinite(evac)) evac = 0;
  const S = alive.map(i => stalls[i]).filter(q => !cores.some(k => hitT(q, k, 0.05)) && !walks.some(w => hitT(q, w, 0.05)));
  if (evac > EVAC_MAX) notes.push(`Evakuatsiya: eng uzoq joydan zinagacha ${Math.round(evac)} m > 40 m (1081-band) — tugunlar yetmadi`);
  // 09.12: bino toʻri ostida — faqat haqiqiy oʻq ustunlari (posts); hosil qilingan ustunlar bino bloklari ichida olib tashlanadi
  const inBlk = (c: XY[]) => (o.bldAxes ?? []).some(b => inside(cen(c), b.ring) || ringD(cen(c), b.ring) < 0.3);
  const keepCol = [...cols.filter(c => !inBlk(c)), ...posts].filter(c => free(c) && !conns.some(k => hit(c, k)) && !cores.some(k => inside(cen(c), k)) && !bc.some(k => hitT(c, k, -0.3)));
  return { ...(walks.length ? { walks } : {}), stalls: S, aisles, ramps, cores, cols: keepCol, per: S.length, angle: L.angle, shafts, evac: Math.round(evac * 10) / 10, otsek, nRamps: nR, rampFit, notes, combos: combos.length };
}

/**
 * Tipik sath rejasi. A — garaj konturi (mahalliy m), levels — sathlar soni (37-band: yer ostida barcha sathlar joylari).
 */
export function ugPlan(A0: XY[], mod: ParkModule = 'p90', levels = 1, o: PlanOpts = {}, inset?: (r: XY[], d: number) => XY[] | null): UgPlan | null {
  const A = (inset ? inset(A0, UG_WALL) : null) ?? A0;
  // aniqlik (08.12): yoʻnalish — xom joylar soni boʻyicha emas, toʻliq reja (ulovchilar, rampa, tugunlar) boʻyicha: tor uchastkada
  // koʻndalang qatorlar xomda koʻp, lekin ulovchi boʻlaklar ularni yeydi. Bino toʻri bor boʻlsa — yoʻnalishni bino belgilaydi
  const angs: (number | undefined)[] = [undefined];
  if (!o.blds?.some(b => b.some(p => inside(p, A)) || inside(cen(b), A))) {
    const es: number[] = []; for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length]; if (dist(p, q) < 8) continue; const t = ((Math.atan2(q[1] - p[1], q[0] - p[0]) % Math.PI) + Math.PI) % Math.PI; for (const x of [t, (t + Math.PI / 2) % Math.PI]) if (!es.some(y => Math.abs(y - x) < 0.03 || Math.abs(Math.abs(y - x) - Math.PI) < 0.03)) es.push(x); }
    const raw = es.map(a => ({ a, n: layoutStalls(A, [], mod, COL_GAP, { ang: a, lines: [] }).n })).sort((x, y) => y.n - x.n).slice(0, 3);
    angs.length = 0; angs.push(...raw.map(r => r.a));
  }
  const run = (lanes: 1 | 2, nr = 1) => {
    let b: UgPlan | null = null;
    // 09.12: lift-zina tugunlari boʻlsa — tugun boʻlakni kesishiga yoʻl qoʻyadigan va qoʻymaydigan (modul suriladi) joylashuvlar solishtiriladi
    // 12.12: rampa boʻlaklar tarmogʻiga tutash reja afzal (bino yadrolari surilganda rampa egri boʻlib tarmoqdan uzilib qolardi — L120×100)
    const rampOk = (P: UgPlan) => !P.ramps.length || P.ramps.some(r => P.aisles.some(q => hitT(r, q, -0.3)));
    // 12.12: ustun avtomobil kuzovi yonidan ≥ 0,5 m (SHNQ 2.05.07-24, 1-ilova 1-izoh) buzilmagan reja afzal
    const colBad = (P: UgPlan) => { const side = (2.5 - CAR_W) / 2; let n = 0;
      for (const k of P.cols) { const ck = cen(k); for (const q of P.stalls) { if (dist(cen(q), ck) > 5) continue;
        const e01 = dist(q[0], q[1]), e12 = dist(q[1], q[2]), [pa, pb] = e01 > e12 ? [q[0], q[1]] : [q[1], q[2]], Lm = Math.max(e01, e12) || 1, Lx: XY = [(pb[0] - pa[0]) / Lm, (pb[1] - pa[1]) / Lm], Wx: XY = [-Lx[1], Lx[0]];
        const pr = (R: XY[], ax: XY) => { const v = R.map(p => p[0] * ax[0] + p[1] * ax[1]); return [Math.min(...v), Math.max(...v)]; };
        const [ql0, ql1] = pr(q, Lx), [kl0, kl1] = pr(k, Lx), [qw0, qw1] = pr(q, Wx), [kw0, kw1] = pr(k, Wx);
        if (Math.min(ql1, kl1) - Math.max(ql0, kl0) > 0.02 && Math.max(kw0 - (qw1 - side), (qw0 + side) - kw1) < 0.5 - 0.02) n++; } }
      return n; };
    const key = (P: UgPlan) => [rampOk(P) ? 0 : 1, colBad(P) ? 1 : 0];
    const better = (P: UgPlan, B: UgPlan | null) => { if (!B) return true; const kp = key(P), kb = key(B); return kp[0] !== kb[0] ? kp[0] < kb[0] : kp[1] !== kb[1] ? kp[1] < kb[1] : P.per > B.per; };
    for (const oo of o.bldCores?.length ? [o, { ...o, noCut: true }] : [o]) for (const a of angs) { const P0 = planOnce(A, mod, lanes, oo, nr, a); if (!P0) continue; if (better(P0, b)) b = P0; for (let k = 1; k < Math.min(3, P0.combos); k++) { const P = planOnce(A, mod, lanes, oo, nr, a, k); if (P && better(P, b)) b = P; } }
    if (b) delete (b as Partial<UgPlan & { combos: number }>).combos;
    return b;
  };
  let two = run(2);
  if (!two) return null;
  const nr = Math.max(1, rampNeed(two.per * Math.max(1, levels)).two);
  if (nr > 1) two = run(2, nr) ?? two;
  // 37-band: 100 gacha joy — bitta bir tasmali rampa yetadi
  if (rampNeed(two.per * Math.max(1, levels)).two === 0) { const one = run(1); if (one && one.per >= two.per) return one; }
  return two;
}

/**
 * Razmetka chiziqlari: har joyning boʻlakka qaragan tomoni ochiq (yopiq toʻrtburchak emas). Boʻlak tomoni — qirra oʻrtasi biror
 * boʻlakka eng yaqin qirra (≤ 0,6 m); boʻlak topilmasa — toʻrtala qirra. Takroriy (qoʻshni joylar umumiy) chiziqlar bir marta.
 */
export function markLines(stalls: XY[][], aisles: XY[][]): [XY, XY][] {
  const out: [XY, XY][] = [], seen = new Set<string>();
  const key = (a: XY, b: XY) => { const k1 = `${a[0].toFixed(1)},${a[1].toFixed(1)}`, k2 = `${b[0].toFixed(1)},${b[1].toFixed(1)}`; return k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1; };
  for (const q of stalls) {
    let open = -1, od = 0.6;
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const r of aisles) { const d = inside(m, r) ? 0 : ringD(m, r); if (d < od) { od = d; open = i; } }
    }
    for (let i = 0; i < q.length; i++) { if (i === open) continue; const a = q[i], b = q[(i + 1) % q.length], k = key(a, b); if (seen.has(k)) continue; seen.add(k); out.push([a, b]); }
  }
  return out;
}

/** Nogironlar joylari (411-band, ≥ 5 %, kamida 1): maqsad nuqtalariga (tugun, kirish, bino) eng yaqin joylar indekslari */
export function accStalls(stalls: XY[][], targets: XY[], total = stalls.length): number[] {
  const n = Math.min(stalls.length, pct5(total)); if (!n || !targets.length) return [];
  const d = stalls.map((q, i) => { const c = cen(q); return { i, d: Math.min(...targets.map(t => Math.hypot(c[0] - t[0], c[1] - t[1]))) }; });
  return d.sort((a, b) => a.d - b.d).slice(0, n).map(x => x.i);
}
