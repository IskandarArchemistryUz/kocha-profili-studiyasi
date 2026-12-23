/**
 * Garaj rejasi (parkplan, parkyol) uchun umumiy geometriya: toʻrtburchaklar kesishuvi, kontur ichida boʻlish, katakli indeks, rampa shakllari.
 * Birlik — metr, mahalliy tekislik.
 */
import type { XY } from './geo';
import { ML } from './mlpark';

export const cen = (q: XY[]): XY => { let x = 0, y = 0; for (const p of q) { x += p[0]; y += p[1]; } return [x / q.length, y / q.length]; };
export const dist = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1]);
/** saralash kaliti: teng narxlar kasr xatosi tufayli emas, tartib boʻyicha tanlansin (bir xil garaj har brauzerda bir xil chiqadi) */
export const mm = (x: number) => Math.round(x * 1000);
export const inside = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
export function segD(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
export const ringD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, segD(p, r[i], r[(i + 1) % r.length])); return d; };
export const area = (r: XY[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
/** qavariq koʻpburchaklar kesishadimi (ajratuvchi oʻq); tol — tegish ruxsati, m (manfiy — shuncha masofada ham «tegadi») */
export function hitT(a: XY[], b: XY[], tol: number): boolean {
  for (let k = 0; k < 2; k++) {
    const P = k ? b : a;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], ex = q[1] - p[1], ey = p[0] - q[0], l = Math.hypot(ex, ey) || 1, nx = ex / l, ny = ey / l;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const x of a) { const v = x[0] * nx + x[1] * ny; if (v < a0) a0 = v; if (v > a1) a1 = v; }
      for (const x of b) { const v = x[0] * nx + x[1] * ny; if (v < b0) b0 = v; if (v > b1) b1 = v; }
      if (a1 <= b0 + tol || b1 <= a0 + tol) return false;
    }
  }
  return true;
}
/** o nuqtadan u yoʻnalishda len uzunlikdagi, eni w toʻrtburchak (oʻqi — u) */
export function rectAlong(o: XY, u: XY, len: number, w: number): XY[] {
  const nx = -u[1] * w / 2, ny = u[0] * w / 2, ex = o[0] + u[0] * len, ey = o[1] + u[1] * len;
  return [[o[0] + nx, o[1] + ny], [ex + nx, ey + ny], [ex - nx, ey - ny], [o[0] - nx, o[1] - ny]];
}
const cross = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const segX = (a: XY, b: XY, c: XY, d: XY) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
/** qavariq toʻrtburchak kontur ichidami: uchlari (markazga 2 sm surilib) ichkarida va qirralari konturni kesmaydi (ichki burchak ham) */
export function inRing(q: XY[], A: XY[]): boolean {
  const c = cen(q), s = q.map(p => { const l = dist(p, c) || 1; return [p[0] + (c[0] - p[0]) * 0.02 / l, p[1] + (c[1] - p[1]) * 0.02 / l] as XY; });
  for (const p of s) if (!inside(p, A)) return false;
  for (let i = 0; i < s.length; i++) for (let j = 0; j < A.length; j++) if (segX(s[i], s[(i + 1) % s.length], A[j], A[(j + 1) % A.length])) return false;
  return true;
}

/** Shakl va uning ajratuvchi oʻqlari (nx, ny, eng kichik, eng katta proyeksiya); parallelogrammda ikki oʻq yetarli */
interface Shape { q: XY[]; ax: Float64Array }
function shape(q: XY[]): Shape {
  const n = q.length, two = n === 4 && Math.abs(q[0][0] + q[2][0] - q[1][0] - q[3][0]) < 1e-6 && Math.abs(q[0][1] + q[2][1] - q[1][1] - q[3][1]) < 1e-6, m = two ? 2 : n, ax = new Float64Array(m * 4);
  for (let i = 0; i < m; i++) {
    const p = q[i], r = q[(i + 1) % n], ex = r[1] - p[1], ey = p[0] - r[0], l = Math.hypot(ex, ey) || 1, nx = ex / l, ny = ey / l; let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < n; k++) { const v = q[k][0] * nx + q[k][1] * ny; if (v < lo) lo = v; if (v > hi) hi = v; }
    ax[i * 4] = nx; ax[i * 4 + 1] = ny; ax[i * 4 + 2] = lo; ax[i * 4 + 3] = hi;
  }
  return { q, ax };
}
/** s oʻqlaridan biri q ni ajratadimi */
function apart(s: Shape, q: XY[], tol: number): boolean {
  const ax = s.ax;
  for (let i = 0; i < ax.length; i += 4) {
    const nx = ax[i], ny = ax[i + 1]; let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < q.length; k++) { const v = q[k][0] * nx + q[k][1] * ny; if (v < lo) lo = v; if (v > hi) hi = v; }
    if (ax[i + 3] <= lo + tol || hi <= ax[i + 2] + tol) return true;
  }
  return false;
}
/** Kichik shakllar (joy, ustun) uchun katakli indeks: shakl markazi boʻyicha, soʻrov — toʻrtburchak bilan kesishadiganlar (hitT bilan bir xil shart) */
export class Bins {
  private g = new Map<number, number[]>(); private c: XY[]; private S: Shape[]; private r = 0;
  constructor(R: XY[][], private h = 6) {
    this.c = R.map(cen); this.S = R.map(shape);
    R.forEach((q, i) => { for (const p of q) this.r = Math.max(this.r, dist(p, this.c[i])); const k = this.key(Math.floor(this.c[i][0] / h), Math.floor(this.c[i][1] / h)), a = this.g.get(k); if (a) a.push(i); else this.g.set(k, [i]); });
  }
  private key(i: number, j: number) { return (i + 32768) * 65536 + j + 32768; }
  hits(q: XY[], tol: number): number[] {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of q) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    const m = this.r - Math.min(0, tol); x0 -= m; y0 -= m; x1 += m; y1 += m;
    const out: number[] = [], h = this.h, i1 = Math.floor(x1 / h), j0 = Math.floor(y0 / h), j1 = Math.floor(y1 / h); let Q: Shape | null = null;
    for (let i = Math.floor(x0 / h); i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const L = this.g.get(this.key(i, j)); if (!L) continue;
      for (const k of L) { const c = this.c[k]; if (c[0] < x0 || c[0] > x1 || c[1] < y0 || c[1] > y1) continue; const s = this.S[k]; if (!apart(Q ??= shape(q), s.q, tol) && !apart(s, q, tol)) out.push(k); }
    }
    return out;
  }
}

/** burilish: kuzov tashqi radiusi va ichki radius (TALQIN) */
export const TURN_R_OUT = 6.2 + 0.5, TURN_R_IN = 3.9;
/** egri rampa ichki radiusi (41-band: tashqi ≥ 7,4 m, tasma 3,5 m) */
export const RAMP_R_IN = 7.4 - 3.5;
/**
 * 90° burilish: boʻlak eni w1 dan eni w2 ga. Burilish markazi ichki burchakdan (a_x, a_y) ichkarida: tashqi devorlarga TURN_R_OUT sigʻishi
 * uchun a_x = max(0, R − w2), a_y = max(0, R − w1); ichki burchak ichki radius ichida qolishi kerak: √(a_x² + a_y²) ≤ TURN_R_IN.
 */
export function turnOk(w1: number, w2: number): boolean { const ax = Math.max(0, TURN_R_OUT - w2), ay = Math.max(0, TURN_R_OUT - w1); return Math.hypot(ax, ay) <= TURN_R_IN; }

/** Rampa geometriyasi: toʻrtburchaklar (egri qism — 6 boʻlak), oyogʻi va oxirgi yoʻnalishi */
export interface RampGeo { quads: XY[][]; foot: XY; head: XY; len: number }
/** toʻgʻri rampaning gorizontal uzunligi: H / 18 % + pastki oʻtish 3,6 m (ANDOZA) */
export const RAMP_LEN = ML.floorH / ML.slope + ML.trans;
export const rampW = (lanes: 1 | 2): number => lanes === 2 ? 2 * ML.lane + ML.sep : ML.lane;
/** toʻgʻri rampa: at dan d0 yoʻnalishda */
export function rampStraight(at: XY, d0: XY, rw: number): RampGeo {
  const L = RAMP_LEN;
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
