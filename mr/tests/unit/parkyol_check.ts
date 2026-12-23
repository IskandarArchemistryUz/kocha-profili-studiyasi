/**
 * Garaj rejasida mashina yoʻlini mustaqil tekshirish (parkovka_yol.test.ts): rejani tuzgan kod grafiga tayanmaydi, chizilgan shakllarni
 * toʻrga tushirib, 3 m li yoʻl, boshi berk yoʻlak va yoʻlak ustidagi toʻsiqlarni oʻzi topadi.
 */
import type { XY } from '../../src/core/geo';

export interface RampLike { kind: 'kocha' | 'ichki'; lanes: 1 | 2; quads: XY[][]; head: XY; foot: XY; headDir: XY; footDir: XY }
export interface PlanLike { stalls: XY[][]; aisles: XY[][]; ramps: XY[][]; cores: XY[][]; cols: XY[][]; turns?: XY[][]; rampList?: RampLike[]; mouth?: { at: XY; dir: number } | null }

export const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
export const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const inR = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
export const ringD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, segD(p, r[i], r[(i + 1) % r.length])); return d; };
/** qavariq koʻpburchaklar kesishadimi, tol — tegish ruxsati (m) */
export function hit(a: XY[], b: XY[], tol = 0.02): boolean {
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], l = dist(p, q) || 1, n: XY = [(q[1] - p[1]) / l, (p[0] - q[0]) / l], A = a.map(x => x[0] * n[0] + x[1] * n[1]), B = b.map(x => x[0] * n[0] + x[1] * n[1]);
    if (Math.max(...A) <= Math.min(...B) + tol || Math.max(...B) <= Math.min(...A) + tol) return false;
  }
  return true;
}
const mid = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], unit = (a: XY, b: XY): XY => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };

/** Rampalar: reja oʻzi bermasa (eski reja) — shakllardan: toʻgʻri rampa bitta toʻrtburchak (≈ 20,3 m), egri rampa 6 boʻlak va dum */
export function rampsOf(P: PlanLike): RampLike[] {
  if (P.rampList) return P.rampList;
  const out: RampLike[] = [];
  for (let i = 0; i < P.ramps.length;) {
    const q = P.ramps[i], L = dist(q[0], q[1]), W = dist(q[1], q[2]);
    if (Math.abs(L - 20.27) < 0.4) { const m = mid(q[0], q[3]), f = mid(q[1], q[2]), u = unit(m, f); out.push({ kind: 'kocha', lanes: W > 5 ? 2 : 1, quads: [q], head: m, foot: f, headDir: [-u[0], -u[1]], footDir: u }); i++; continue; }
    const c = P.ramps.slice(i, i + 7), t = c[c.length - 1], m = mid(c[0][0], c[0][1]), m2 = mid(c[0][3], c[0][2]), f = mid(t[1], t[2]), u0 = unit(m, m2), u1 = unit(mid(t[0], t[3]), f);
    out.push({ kind: 'kocha', lanes: dist(c[0][0], c[0][1]) > 5 ? 2 : 1, quads: c, head: m, foot: f, headDir: [-u0[0], -u0[1]], footDir: u1 }); i += 7;
  }
  return out;
}

export class Grid {
  nx: number; ny: number; x0: number; y0: number;
  constructor(A: XY[], public h: number) { const xs = A.map(p => p[0]), ys = A.map(p => p[1]); this.x0 = Math.min(...xs) - 2 * h; this.y0 = Math.min(...ys) - 2 * h; this.nx = Math.ceil((Math.max(...xs) - this.x0) / h) + 3; this.ny = Math.ceil((Math.max(...ys) - this.y0) / h) + 3; }
  at(p: XY): number { const i = Math.floor((p[0] - this.x0) / this.h), j = Math.floor((p[1] - this.y0) / this.h); return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? -1 : j * this.nx + i; }
  c(k: number): XY { return [this.x0 + (k % this.nx + 0.5) * this.h, this.y0 + (Math.floor(k / this.nx) + 0.5) * this.h]; }
  fill(M: Uint8Array, q: XY[], v: number, grow = 0): void {
    const xs = q.map(p => p[0]), ys = q.map(p => p[1]), i0 = Math.max(0, Math.floor((Math.min(...xs) - grow - this.x0) / this.h)), i1 = Math.min(this.nx - 1, Math.floor((Math.max(...xs) + grow - this.x0) / this.h)), j0 = Math.max(0, Math.floor((Math.min(...ys) - grow - this.y0) / this.h)), j1 = Math.min(this.ny - 1, Math.floor((Math.max(...ys) + grow - this.y0) / this.h));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const p: XY = [this.x0 + (i + 0.5) * this.h, this.y0 + (j + 0.5) * this.h]; if (inR(p, q) || (grow > 0 && ringD(p, q) <= grow)) M[j * this.nx + i] = v; }
  }
}
/** har katakdan eng yaqin band katakkacha masofa (katak birligida, Felzenszwalb–Huttenlocher) */
export function edt(M: Uint8Array, nx: number, ny: number): Float32Array {
  const INF = 1e12, f = new Float64Array(nx * ny), n = Math.max(nx, ny), d = new Float64Array(n), g = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let k = 0; k < f.length; k++) f[k] = M[k] ? 0 : INF;
  const one = (m: number) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); while (s <= z[k]) { k--; s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + g[v[k]]; } };
  for (let i = 0; i < nx; i++) { for (let j = 0; j < ny; j++) g[j] = f[j * nx + i]; one(ny); for (let j = 0; j < ny; j++) f[j * nx + i] = d[j]; }
  for (let j = 0; j < ny; j++) { for (let i = 0; i < nx; i++) g[i] = f[j * nx + i]; one(nx); for (let i = 0; i < nx; i++) f[j * nx + i] = d[i]; }
  return Float32Array.from(f, x => Math.sqrt(x));
}
export const N8 = (nx: number) => [1, -1, nx, -nx, nx + 1, nx - 1, -nx + 1, -nx - 1];

/** joyning boʻlakka qaragan qirrasi: oʻrtasi va tashqariga yoʻnalish */
export function frontOf(q: XY[], aisles: XY[][]): { m: XY; n: XY } | null {
  const c = cen(q);
  for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if (dist(a, b) > 3) continue; const m = mid(a, b), n = unit(c, m); if (aisles.some(r => inR([m[0] + n[0] * 0.5, m[1] + n[1] * 0.5], r))) return { m, n }; }
  return null;
}

export interface Reach { stalls: boolean[]; ends: { ramp: number; end: 'head' | 'foot'; ok: boolean }[] }
/** 3 m eni li yoʻl: koʻcha rampasi oyogʻidan (stilobatda — darvozadan) har joy oldiga va ichki rampaning ikki uchiga */
export function reach(A: XY[], P: PlanLike, atGrade: boolean, W = 3): Reach {
  const g = new Grid(A, 0.25), M = new Uint8Array(g.nx * g.ny).fill(1), R = rampsOf(P);
  g.fill(M, A, 0);
  for (const q of [...P.stalls, ...P.cores, ...P.cols]) g.fill(M, q, 1);
  for (const r of R) for (const q of r.quads) g.fill(M, q, 1);
  // ochiq uchlar: rampaning uchidagi 4 m qismi boʻsh, ikki yonida devor
  const open = (e: XY, dir: XY, w: number) => {
    const n: XY = [-dir[1], dir[0]], P4 = (s: number, t: number): XY => [e[0] + dir[0] * s + n[0] * t, e[1] + dir[1] * s + n[1] * t];
    g.fill(M, [P4(-4, -w / 2), P4(0.3, -w / 2), P4(0.3, w / 2), P4(-4, w / 2)], 0);
    for (const t of [-w / 2, w / 2]) g.fill(M, [P4(-4, t - 0.13), P4(-0.05, t - 0.13), P4(-0.05, t + 0.13), P4(-4, t + 0.13)], 1);
  };
  const wOf = (r: RampLike) => r.lanes === 2 ? 7.5 : 3.5;
  for (const r of R) { open(r.foot, r.footDir, wOf(r)); if (r.kind === 'ichki') open(r.head, r.headDir, wOf(r)); }
  const D = edt(M, g.nx, g.ny), need = (W / 2 - 0.13) / g.h, ok = (k: number) => k >= 0 && !M[k] && D[k] >= need;
  const inner = (e: XY, dir: XY, s: number, w: number): number[] => { const n: XY = [-dir[1], dir[0]], out: number[] = []; for (const t of w > 5 ? [-1.9, -1, 0, 1, 1.9] : [-0.1, 0, 0.1]) out.push(g.at([e[0] + dir[0] * s + n[0] * t, e[1] + dir[1] * s + n[1] * t])); return out.filter(ok); };
  const st0: number[] = [], street = R.filter(r => r.kind === 'kocha');
  if (atGrade && P.mouth) { const u: XY = [-Math.cos(P.mouth.dir), -Math.sin(P.mouth.dir)]; for (let s = 1.4; s <= 2.6; s += 0.2) st0.push(...inner(P.mouth.at, u, s, 6)); }
  else if (street[0]) st0.push(...inner(street[0].foot, street[0].footDir, -1.7, wOf(street[0])));
  const S = new Uint8Array(M.length), q: number[] = []; for (const k of st0) if (!S[k]) { S[k] = 1; q.push(k); }
  const nb = N8(g.nx); while (q.length) { const k = q.pop()!; for (const o of nb) { const j = k + o; if (!S[j] && ok(j)) { S[j] = 1; q.push(j); } } }
  const near = (p: XY, r: number) => { const m = Math.ceil(r / g.h), k0 = g.at(p); if (k0 < 0) return false; for (let dj = -m; dj <= m; dj++) for (let di = -m; di <= m; di++) { const j = k0 + dj * g.nx + di; if (di * di + dj * dj <= m * m && S[j]) return true; } return false; };
  const stalls = P.stalls.map(s => { const f = frontOf(s, P.aisles); return !!f && near([f.m[0] + f.n[0] * 1.8, f.m[1] + f.n[1] * 1.8], 0.6); });
  const ends: Reach['ends'] = [];
  R.forEach((r, i) => { if (r.kind === 'ichki') for (const e of ['head', 'foot'] as const) ends.push({ ramp: i, end: e, ok: inner(r[e], e === 'head' ? r.headDir : r.footDir, -1.7, wOf(r)).some(k => S[k]) }); else if (i > 0) ends.push({ ramp: i, end: 'foot', ok: inner(r.foot, r.footDir, -1.7, wOf(r)).some(k => S[k]) }); });
  return { stalls, ends };
}

export interface Dead { /** boshi berk qismda, halqadan > 10 m */ far: number; /** shundan aylanib olish joyi yoʻq */ noTurn: number; max: number; /** noTurn joylarining raqamlari */ who: number[] }
/**
 * Boshi berk yoʻlak: joy oldidagi yoʻl 6,7 m radiusda kesilsa, rampaga ikki tomondan chiqib boʻladimi (halqa). Boʻlmasa va orqasida ham
 * halqa boʻlmasa (ikki halqa orasidagi oʻtuvchi yoʻl emas) — boshi berk qism; halqa yoki oʻtuvchi yoʻldan 10 m dan uzoq joylar sanaladi,
 * shu qismda aylanib olish joyi (turns) bor-yoʻqligi bilan.
 */
export function deadEnds(A: XY[], P: PlanLike, atGrade: boolean): Dead {
  const g = new Grid(A, 1), M = new Uint8Array(g.nx * g.ny), RB = 6.7, nb = N8(g.nx), R = rampsOf(P);
  for (const q of P.aisles) g.fill(M, q, 1, 0.06);
  for (const q of [...P.cores, ...R.flatMap(r => r.quads)]) g.fill(M, q, 0);
  const cells: number[] = []; for (let k = 0; k < M.length; k++) if (M[k]) cells.push(k);
  if (!cells.length) return { far: 0, noTurn: 0, max: 0, who: [] };
  const lab = new Int32Array(M.length).fill(-1), size: number[] = [];
  for (const k0 of cells) { if (lab[k0] >= 0) continue; const id = size.length, st = [k0]; lab[k0] = id; let n = 0; while (st.length) { const k = st.pop()!; n++; for (const o of nb) { const j = k + o; if (M[j] && lab[j] < 0) { lab[j] = id; st.push(j); } } } size.push(n); }
  const big = size.indexOf(Math.max(...size)), B = cells.filter(k => lab[k] === big), pt = new Map(B.map(k => [k, g.c(k)]));
  const nearest = (p: XY) => { let bk = B[0], bd = Infinity; for (const k of B) { const d = dist(pt.get(k)!, p); if (d < bd) { bd = d; bk = k; } } return bk; };
  const feet = atGrade && P.mouth ? [P.mouth.at] : R.filter(r => r.kind === 'kocha').map(r => r.foot), tgt = feet.map(nearest);
  const seen = new Int32Array(M.length); let stamp = 0;
  /** k atrofidagi doira olib tashlanganda rampadan yetiladigan kataklar (seen = stamp) */
  const flood = (k: number) => { const c = pt.get(k)!; stamp++; const st: number[] = []; for (const t of tgt) if (dist(pt.get(t)!, c) > RB && seen[t] !== stamp) { seen[t] = stamp; st.push(t); } while (st.length) { const a = st.pop()!; for (const o of nb) { const j = a + o; if (lab[j] !== big || seen[j] === stamp) continue; if (dist(pt.get(j)!, c) <= RB) continue; seen[j] = stamp; st.push(j); } } };
  const loop = (k: number) => {
    const c = pt.get(k)!; if (tgt.some(t => dist(pt.get(t)!, c) <= RB)) return true;
    flood(k); const m = Math.ceil(RB + 2), ring: number[] = []; for (let dj = -m; dj <= m; dj++) for (let di = -m; di <= m; di++) { const j = k + dj * g.nx + di; if (j >= 0 && j < M.length && seen[j] === stamp) { const d = Math.hypot(di, dj); if (d > RB && d <= RB + 1.6) ring.push(j); } }
    const left = new Set(ring); let arcs = 0; for (const r0 of ring) { if (!left.delete(r0)) continue; let n = 1; const st = [r0]; while (st.length) { const a = st.pop()!; for (const o of nb) if (left.delete(a + o)) { n++; st.push(a + o); } } if (n >= 4) arcs++; }
    return arcs >= 2;
  };
  const SM = B.filter(k => k % g.nx % 2 === 0 && Math.floor(k / g.nx) % 2 === 0), L0 = SM.filter(loop), isL = new Set(L0);
  // oʻtuvchi yoʻl: kesilsa narigi halqa rampadan uziladi — u ikki tomonga ochiq, boshi berk emas
  const thru = L0.length ? SM.filter(k => { if (isL.has(k)) return false; flood(k); const c = pt.get(k)!; return L0.some(l => seen[l] !== stamp && dist(pt.get(l)!, c) > RB); }) : [];
  const LP = [...L0, ...thru], src = LP.length ? LP : tgt;
  const DL = new Float64Array(M.length).fill(Infinity), H: [number, number][] = src.map(k => [0, k]); for (const k of src) DL[k] = 0;
  // eng yaqin halqadan yoʻl masofasi (Dijkstra, kichik toʻr — saralangan navbat oʻrniga chelaklar)
  { const bk: number[][] = [H.map(x => x[1])]; for (let b = 0; b < bk.length; b++) for (let q = 0; q < (bk[b]?.length ?? 0); q++) { const k = bk[b][q]; if (Math.floor(DL[k] * 2) !== b) continue; for (let o = 0; o < 8; o++) { const j = k + nb[o], d = DL[k] + (o < 4 ? 1 : Math.SQRT2); if (lab[j] === big && d < DL[j] - 1e-9) { DL[j] = d; const t = Math.floor(d * 2); while (bk.length <= t) bk.push([]); bk[t].push(j); } } } }
  const euc = (k: number) => { const c = pt.get(k)!; let d = Infinity; for (const l of LP) d = Math.min(d, dist(pt.get(l)!, c)); return d; };
  const eu = new Map<number, number>(), E = (k: number) => { let v = eu.get(k); if (v == null) { v = euc(k); eu.set(k, v); } return v; };
  // boshi berk qismlar (halqadan > 4 m kataklar) va ulardagi aylanib olish joylari
  const reg = new Int32Array(M.length).fill(-1); let nr = 0; for (const k0 of B) { if (reg[k0] >= 0 || E(k0) <= 4) continue; const st = [k0]; reg[k0] = nr; while (st.length) { const a = st.pop()!; for (const o of nb) { const j = a + o; if (lab[j] === big && reg[j] < 0 && E(j) > 4) { reg[j] = nr; st.push(j); } } } nr++; }
  const has = new Set((P.turns ?? []).map(q => reg[nearest(cen(q))]));
  let far = 0, max = 0; const who: number[] = [];
  for (const [i, s] of P.stalls.entries()) {
    const f = frontOf(s, P.aisles); if (!f) continue; const k = nearest([f.m[0] + f.n[0] * 2.5, f.m[1] + f.n[1] * 2.5]); if (E(k) <= 4 || DL[k] <= 10) continue;
    far++; max = Math.max(max, DL[k]); if (!has.has(reg[k])) who.push(i);
  }
  return { far, noTurn: who.length, max: Math.round(max * 10) / 10, who };
}
