/**
 * Hovli kirish yoʻli (22.12.2026): koʻchadan avtoturargohgacha haqiqiy yoʻl — binolar orasidagi ochiq oʻtish yoki arka orqali.
 *
 * NORMA: kirish yoʻli 5,5 m (ShNQ 2.07.06-24, 106-band); chiqish chorrahadan ≥ 20 m (ShNQ 2.07.01-23, 414-band; daha burchagi — chorraha deb,
 * TAXMIN). ANDOZA: yoʻl oʻqi binodan ≥ 3,25 m (tor oʻtishda ≥ 2,85 m); joy boʻlsa ≥ 4,25 m — yoʻl cheti bilan devor orasida 1,5 m yoʻlka qoladi;
 * chekinish tasmasi boʻylab yurmagani afzal.
 */
import type { XY } from './geo';
import { dist, inside, ringD, segD } from './parkgeo';

export const ROAD_W = 5.5, EXIT_MIN = 20;
const HW = ROAD_W / 2, H = 1, FREE = 3.25, TIGHT = HW + 0.1, SEE = HW + 0.15, WALK = HW + 1.5, /** devorga 1 m yaqinlashish narxi, m yoʻlda */ HUG = 6, GATE_MAX = 45, OPEN = 4;

/** yoʻl boshlanishi mumkin boʻlgan joy: pre — shu nuqtagacha tayyor siniq chiziq (oxirgi uchi — boshlanish), cost — boshlangʻich narx, m */
export interface Src { pre: XY[]; cost: number; exit?: boolean; /** binolar orasidagi tor oʻtish */ tight?: boolean }
/** mavjud yoʻlning ochiq cheti — toʻgʻri yoʻl shu yerga tutashadi; lot — qaysi turargohniki (−1 — kirish yoʻli) */
export interface Side { a: XY; b: XY; lot: number }
export interface Field { D: Float64Array; par: Int32Array; src: Int32Array; from: Src[] }
interface Obs { ring: XY[]; b: [number, number, number, number] }

const boxOf = (r: XY[]): [number, number, number, number] => { const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of r) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; };
const unit = (a: XY, b: XY): XY => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
/** nuqtadan shakllargacha masofa (ichida — 0), lim dan uzoqlari — lim */
function clr(p: XY, O: Obs[], lim: number): number {
  let d = lim; for (const o of O) { const b = o.b; if (p[0] < b[0] - d || p[0] > b[2] + d || p[1] < b[1] - d || p[1] > b[3] + d) continue; if (inside(p, o.ring)) return 0; d = Math.min(d, ringD(p, o.ring)); }
  return d;
}

export class YardRoads {
  readonly gates: Src[] = [];
  private nx: number; private ny: number; private x0: number; private y0: number; private base: Uint8Array; private mul: Float32Array; /** binogacha masofa (7 m gacha) */ private room: Float32Array; private hard: Obs[];
  constructor(private block: XY[], A: XY[], hard: XY[][], private street: boolean[]) {
    const b = boxOf(block); this.x0 = b[0]; this.y0 = b[1]; this.nx = Math.ceil((b[2] - b[0]) / H) + 1; this.ny = Math.ceil((b[3] - b[1]) / H) + 1; this.hard = hard.map(ring => ({ ring, b: boxOf(ring) }));
    this.base = new Uint8Array(this.nx * this.ny); this.mul = new Float32Array(this.nx * this.ny); this.room = new Float32Array(this.nx * this.ny);
    for (let k = 0; k < this.base.length; k++) {
      const p = this.at(k); if (!inside(p, block) || ringD(p, block) < 3) continue; const c = clr(p, this.hard, 7); if (c < FREE) continue;
      this.base[k] = 1; this.room[k] = c; this.mul[k] = (1 + 0.5 * (7 - c) / (7 - FREE)) * (inside(p, A) ? 1 : 1.6);
    }
    this.findGates();
  }
  private at(k: number): XY { return [this.x0 + (k % this.nx + 0.5) * H, this.y0 + (Math.floor(k / this.nx) + 0.5) * H]; }
  cell(p: XY): number { const i = Math.floor((p[0] - this.x0) / H), j = Math.floor((p[1] - this.y0) / H); return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? -1 : j * this.nx + i; }
  /** p dan u yoʻnalishda binogacha masofa (lim gacha, bino ichida — 0) */
  private wall(p: XY, u: XY, lim: number): number {
    let d = lim; for (const { ring: R, b } of this.hard) {
      if (p[0] < b[0] - d || p[0] > b[2] + d || p[1] < b[1] - d || p[1] > b[3] + d) continue; if (inside(p, R)) return 0;
      for (let i = 0; i < R.length; i++) { const a = R[i], q = R[(i + 1) % R.length], ex = q[0] - a[0], ey = q[1] - a[1], den = u[0] * ey - u[1] * ex; if (Math.abs(den) < 1e-9) continue; const x = a[0] - p[0], y = a[1] - p[1], t = (x * ey - y * ex) / den, k = (x * u[1] - y * u[0]) / den; if (t >= 0 && t < d && k >= 0 && k <= 1) d = t; }
    }
    return d;
  }
  /** koʻcha qirralaridan ichkariga tik kirishlar: tor oʻtishda (6 m) aynan oʻrtasidan */
  private findGates(): void {
    const B = this.block, n = B.length, c = B.reduce((s, p, i) => { const q = B[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) < 0 ? -1 : 1;
    const from = (i: number, strict: boolean): void => {
      const a = B[i], b = B[(i + 1) % n], L = dist(a, b), u = unit(a, b), v: XY = [-u[1] * c, u[0] * c], g = strict ? EXIT_MIN + 0.05 : L * 0.45; if (L < 2 * g) return;
      const pt = (t: number, s: number): XY => [a[0] + u[0] * t + v[0] * s, a[1] + u[1] * t + v[1] * s], seen = new Set<number>();
      const go = (t0: number): void => {
        // tor oʻtish: chap va oʻngdagi devorlar oʻrtasiga
        let t = t0, tight = false; for (let s = 1; s <= 24; s += 1) { const p = pt(t, s); if (clr(p, this.hard, 3) >= 3) continue; const l = this.wall(p, [-u[0], -u[1]], 6), r = this.wall(p, u, 6); if (l < 6 && r < 6 && l + r >= 2 * TIGHT) { t += (r - l) / 2; tight = true; break; } if (l + r < 2 * TIGHT) return; }
        if (t < g || t > L - g) return; const key = Math.round(t * 5); if (seen.has(key)) return; seen.add(key);
        let near = WALK; for (let s = 0.5; s <= GATE_MAX; s += 0.5) { const p = pt(t, s); if (!inside(p, B)) return; const d = clr(p, this.hard, WALK); if (d < TIGHT) return; near = Math.min(near, d); if (s >= 5 && d >= OPEN - 0.01 && this.base[this.cell(p)]) { this.gates.push({ pre: [pt(t, 0), p], cost: s + HUG * (WALK - near), exit: true, tight }); return; } }
      };
      for (let t = g; t <= L - g + 1e-6; t += 1) go(t);
    };
    for (let i = 0; i < n; i++) if (this.street[i] !== false) from(i, true);
    if (!this.gates.length) for (let i = 0; i < n; i++) if (this.street[i] !== false) from(i, false);
  }
  /** chegara nuqtasidagi koʻcha qirrasining yoʻnalishi */
  edgeDir(e: XY): XY { const B = this.block; let b = Infinity, w: XY = [1, 0]; for (let i = 0; i < B.length; i++) { const d = segD(e, B[i], B[(i + 1) % B.length]); if (d < b) { b = d; w = unit(B[i], B[(i + 1) % B.length]); } } return w; }
  /** narx maydoni: src lardan har katakkacha; lots — ustidan oʻtib boʻlmaydigan turargohlar */
  field(src: Src[], lots: XY[][]): Field {
    const N = this.base.length, D = new Float64Array(N).fill(Infinity), par = new Int32Array(N).fill(-1), sid = new Int32Array(N).fill(-1), { nx } = this, L = lots.map(ring => ({ ring, b: boxOf(ring) }));
    const bad = new Uint8Array(N); for (const l of L) { const b = l.b; for (let j = Math.max(0, Math.floor((b[1] - SEE - this.y0) / H)); j <= Math.min(this.ny - 1, Math.ceil((b[3] + SEE - this.y0) / H)); j++) for (let i = Math.max(0, Math.floor((b[0] - SEE - this.x0) / H)); i <= Math.min(nx - 1, Math.ceil((b[2] + SEE - this.x0) / H)); i++) { const k = j * nx + i; if (this.base[k] && clr(this.at(k), [l], SEE) < SEE) bad[k] = 1; } }
    const B: number[][] = [], push = (k: number, d: number) => { const b = Math.floor(d * 2); while (B.length <= b) B.push([]); B[b].push(k); };
    src.forEach((s, i) => { const k = this.cell(s.pre[s.pre.length - 1]); if (k >= 0 && this.base[k] && !bad[k] && s.cost < D[k]) { D[k] = s.cost; sid[k] = i; push(k, s.cost); } });
    const nb = [1, -1, nx, -nx, nx + 1, nx - 1, -nx + 1, -nx - 1];
    for (let b = 0; b < B.length; b++) for (let q = 0; q < B[b].length; q++) {
      const k = B[b][q], d0 = D[k]; if (Math.floor(d0 * 2) !== b) continue;
      for (let o = 0; o < 8; o++) { const j = k + nb[o]; if (j < 0 || j >= N || !this.base[j] || bad[j]) continue; const d = d0 + (o < 4 ? H : H * Math.SQRT2) * this.mul[j]; if (d < D[j] - 1e-9) { D[j] = d; par[j] = k; sid[j] = sid[k]; push(j, d); } }
    }
    return { D, par, src: sid, from: src };
  }
  cost(F: Field, p: XY): number { const k = this.cell(p); return k < 0 ? Infinity : F.D[k]; }
  /**
   * p dan u yoʻnalishda toʻgʻri yoʻl: koʻchagacha (60–90° burchakda, daha burchagidan ≥ 20 m) yoki mavjud yoʻl chetigacha (to).
   * max — undan uzuni kerak emas; exit — koʻchaga yangi chiqish mumkinmi.
   */
  ray(p: XY, u: XY, lots: XY[][], to: Side[], max = 60, exit = true): { e: XY; len: number; /** devorga yaqinlik uchun qoʻshimcha narx, m */ hug: number; street: boolean } | null {
    const B = this.block, n = B.length; let len = max, at: { a: XY; b: XY; i: number; lot: number } | null = null;
    const hitS = (a: XY, b: XY, i: number, lot: number) => { const ex = b[0] - a[0], ey = b[1] - a[1], den = u[0] * ey - u[1] * ex; if (Math.abs(den) < 1e-9) return; const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, s = ((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]) / den; if (t > 0.5 && t < len && s >= 0 && s <= 1) { len = t; at = { a, b, i, lot }; } };
    for (let i = 0; i < n; i++) hitS(B[i], B[(i + 1) % n], i, -1); for (const s of to) hitS(s.a, s.b, -1, s.lot);
    const h = at as { a: XY; b: XY; i: number; lot: number } | null; if (!h) return null; const street = h.i >= 0; if (street && (!exit || this.street[h.i] === false)) return null;
    const e: XY = [p[0] + u[0] * len, p[1] + u[1] * len], w = unit(h.a, h.b), g = street ? EXIT_MIN + 0.05 : 3; if (Math.abs(w[0] * u[0] + w[1] * u[1]) > 0.5 || dist(e, h.a) < g || dist(e, h.b) < g) return null;
    const L = lots.filter((_, i) => i !== h.lot).map(ring => ({ ring, b: boxOf(ring) })), T = lots[h.lot];   // T — tutashadigan turargoh: chetigacha tashqaridan keladi
    let near = WALK; for (let t = 0; t <= len; t += 0.5) { const q: XY = [p[0] + u[0] * t, p[1] + u[1] * t]; near = Math.min(near, clr(q, this.hard, near)); if (near < TIGHT || (L.length && clr(q, L, SEE) < SEE) || (T && t < len - 0.3 && inside(q, T))) return null; }
    return { e, len, hug: HUG * (WALK - near), street };
  }
  /** bitta burilishli yoʻl: koʻchadan tik kirib, p ga u oʻqi boʻylab keladi */
  ell(g: Src, p: XY, u: XY, lots: XY[][]): { pts: XY[]; len: number } | null {
    const e = g.pre[0], G = dist(e, g.pre[1]), v = unit(e, g.pre[1]), den = v[0] * u[1] - v[1] * u[0]; if (Math.abs(den) < 0.35) return null; const dx = p[0] - e[0], dy = p[1] - e[1], s = (dx * u[1] - dy * u[0]) / den, t = (dx * v[1] - dy * v[0]) / den; if (s < 4 || t < 2) return null;
    const x: XY = [e[0] + v[0] * s, e[1] + v[1] * s], pts = [e, x, p]; if (!smooth(pts)) return null; const L = lots.map(ring => ({ ring, b: boxOf(ring) }));
    for (const [a, d, l] of [[e, v, s], [p, u, t]] as [XY, XY, number][]) for (let k = 0; k <= l; k += 0.5) { const q: XY = [a[0] + d[0] * k, a[1] + d[1] * k], r = a === e && k <= G ? TIGHT : WALK; if (clr(q, this.hard, r) < r - 1e-6 || (!(a === p && k < SEE) && clr(q, L, SEE) < SEE - 1e-6)) return null; }
    return { pts, len: s + t };
  }
  /** a–b kesma boʻylab yoʻl sigʻadimi: oʻqi binodan kamida c m */
  private see(a: XY, b: XY, lots: Obs[], c = 3): boolean {
    const l = dist(a, b), k = Math.max(1, Math.ceil(l / 0.5));
    for (let i = 0; i <= k; i++) { const p: XY = [a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k]; if (clr(p, this.hard, c) < c - 1e-6 || clr(p, lots, SEE) < SEE - 1e-6 || !inside(p, this.block) || ringD(p, this.block) < HW) return false; }
    return true;
  }
  /** maydondan yoʻl: koʻchadan (yoki tarmoqdan) q orqali p gacha siniq chiziq */
  path(F: Field, q: XY, p: XY, lots: XY[][]): { pts: XY[]; src: Src } | null {
    let k = this.cell(q); if (k < 0 || !isFinite(F.D[k])) return null; const s = F.from[F.src[k]], mid: XY[] = [q], C = [this.room[k]]; while (F.par[k] >= 0) { k = F.par[k]; mid.push(this.at(k)); C.push(this.room[k]); } mid.pop(); mid.push(s.pre[s.pre.length - 1]); mid.reverse(); C.reverse();
    const L = lots.map(ring => ({ ring, b: boxOf(ring) })), out: XY[] = [mid[0]];
    // toʻgʻrilangan boʻlak binoga maydondagi yoʻldan yaqinroq kelmaydi (joy boʻlsa — WALK)
    for (let i = 0; i < mid.length - 1;) { let j = mid.length - 1; while (j > i + 1 && !this.see(mid[i], mid[j], L, Math.max(3, Math.min(WALK, ...C.slice(i, j + 1).map(x => x - 0.3))))) j--; out.push(mid[j]); i = j; }
    const all = [...s.pre.slice(0, -1), ...out, p], pts = all.filter((x, i) => !i || dist(x, all[i - 1]) > 0.05);
    // bir chiziqdagi va juda yaqin nuqtalar
    for (let i = 1; i < pts.length - 1;) { if (segD(pts[i], pts[i - 1], pts[i + 1]) < 0.15) pts.splice(i, 1); else i++; }
    // qisqa «kesik burchak» — ikki qoʻshni boʻlak kesishgan nuqtaga almashadi (yoʻl bitta burilish bilan)
    for (let k = 0; k < 6 && !smooth(pts); k++) {
      let ok = false; for (let i = 1; i + 2 < pts.length && !ok; i++) {
        const a = pts[i - 1], b = pts[i], c = pts[i + 1], d = pts[i + 2], v = unit(a, b), u = unit(d, c), den = v[0] * u[1] - v[1] * u[0]; if (Math.abs(den) < 0.2) continue;
        const dx = d[0] - a[0], dy = d[1] - a[1], x = (dx * u[1] - dy * u[0]) / den, y = (dx * v[1] - dy * v[0]) / den; if (x < 2 || y < 2) continue; const X: XY = [a[0] + v[0] * x, a[1] + v[1] * x];
        if (dist(X, b) > 25 || !(x <= dist(a, b) || this.see(b, X, L)) || !(y <= dist(d, c) || this.see(c, X, L))) continue; pts.splice(i, 2, X); ok = true;
      }
      if (!ok) break;
    }
    return smooth(pts) ? { pts, src: s } : null;
  }
}

/** burilishlar orasidagi boʻlak avtomobil burilishiga yetadimi (oʻq boʻylab radius ≥ 4 m) */
const smooth = (P: XY[]): boolean => { const t = P.map((p, i) => { if (!i || i === P.length - 1) return 0; const a = unit(P[i - 1], p), b = unit(p, P[i + 1]), c = a[0] * b[0] + a[1] * b[1]; return c < -0.3 ? 99 : Math.sqrt((1 - c) / (1 + c)); }); return P.every((p, i) => !i || dist(P[i - 1], p) >= 4 * (t[i - 1] + t[i]) - 0.01); };

/** Siniq chiziq boʻylab yoʻl: har boʻlak — toʻrtburchak, burilishda tutash qirra umumiy (miter); cut — boshlanishi shu yoʻnalishdagi chiziqda kesiladi (koʻcha cheti) */
export function roadBand(pts: XY[], cut?: XY, w = ROAD_W): XY[][] {
  const h = w / 2, n = pts.length, l: XY[] = [], r: XY[] = [], out: XY[][] = [];
  for (let i = 0; i < n; i++) {
    const d0 = i ? unit(pts[i - 1], pts[i]) : unit(pts[0], pts[1]), d1 = i < n - 1 ? unit(pts[i], pts[i + 1]) : d0, n0: XY = [-d0[1], d0[0]], n1: XY = [-d1[1], d1[0]], k = Math.max(0.35, 1 + n0[0] * n1[0] + n0[1] * n1[1]), m: XY = [(n0[0] + n1[0]) / k * h, (n0[1] + n1[1]) / k * h];
    if (!i && cut) { const c = d1[0] * cut[1] - d1[1] * cut[0]; if (Math.abs(c) > 0.5) { m[0] = cut[0] * h / c; m[1] = cut[1] * h / c; } }
    l.push([pts[i][0] + m[0], pts[i][1] + m[1]]); r.push([pts[i][0] - m[0], pts[i][1] - m[1]]);
  }
  for (let i = 0; i + 1 < n; i++) out.push([r[i], r[i + 1], l[i + 1], l[i]]);
  return out;
}
