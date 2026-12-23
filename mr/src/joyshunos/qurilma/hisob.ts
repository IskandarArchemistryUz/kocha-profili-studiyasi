/**
 * Joyshunos telefon va planshetda (23.12.2026): joy haqidagi sof hisoblar.
 * Birlik — metr, x sharqqa, y shimolga, markaz — tahlil nuqtasi. Halqa va chiziqlar tekis massivda: [x0, y0, x1, y1, …].
 * Piyoda tarmogʻi, yetish va shovqin kompyuterdagi Joyshunosning oʻz hisobidan (models.ts, core/services.ts), shuning uchun raqamlar bir xil.
 */
import { buildNet, snap, WALKABLE, type Net } from '../../core/services';
import type { XY } from '../../core/geo';
import type { LngLat } from '../../core/doc';
import { sunPosition, localToUtcAt } from '../../core/sun';
import { sssp, type Road } from '../models';
import type { Joy } from './manba';

export const RAD = Math.PI / 180;
export const chek = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const silliq = (t: number): number => { t = chek(t, 0, 1); return t * t * (3 - 2 * t); };
export type RGB = [number, number, number];
export const hx = (s: string): RGB => [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
export const mx = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c: RGB, a = 1): string => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, a).toFixed(3)})`);

/* ---------- tekis geometriya ---------- */
export type Tekis = number[];
interface Yozuvchi { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; quadraticCurveTo(a: number, b: number, c: number, d: number): void; closePath(): void }
export function yol<T extends Yozuvchi>(P: Tekis, yop: boolean, to: T): T { to.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) to.lineTo(P[i], P[i + 1]); if (yop) to.closePath(); return to; }
export function ichida(r: Tekis, x: number, y: number): boolean {
  let q = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) q = !q; return q;
}
export function yuz(r: Tekis): number { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; }
export function kesma(x: number, y: number, a: number, b: number, c: number, d: number): number { const u = c - a, v = d - b, t = chek(((x - a) * u + (y - b) * v) / (u * u + v * v || 1), 0, 1); return Math.hypot(a + u * t - x, b + v * t - y); }
export function uzunlik(p: Tekis): number { let s = 0; for (let i = 2; i < p.length; i += 2) s += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return s; }
export const markaz = (r: Tekis): XY => { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; } return [x / (r.length / 2), y / (r.length / 2)]; };

/* ---------- toʻrlar ---------- */
export interface Tor { nx: number; ny: number; x0: number; y0: number; dx: number; dy: number; v: Float32Array }
/** toʻrdagi qiymat (ikki yoʻnalishda oraliq) */
export function qiy(g: Tor, x: number, y: number, v: Float32Array = g.v): number {
  const u = chek((x - g.x0) / g.dx, 0, g.nx - 1.001), w = chek((y - g.y0) / g.dy, 0, g.ny - 1.001), i = u | 0, j = w | 0, a = u - i, b = w - j, n = g.nx, p = j * n + i;
  return (v[p] * (1 - a) + v[p + 1] * a) * (1 - b) + (v[p + n] * (1 - a) + v[p + n + 1] * a) * b;
}
/** toʻrni ikki baravar maydalash: chiziqlar silliq chiqadi */
export function mayda(g: Tor, v: Float32Array = g.v): Tor {
  const n = g.nx, m = g.ny, N = n * 2 - 1, M = m * 2 - 1, o = new Float32Array(N * M), q = (a: number, b: number, c: number, d: number): number => (b + c) * .5625 - (a + d) * .0625;
  for (let j = 0; j < m; j++) for (let i = 0; i < N; i++) { const k = i >> 1, p = j * n + k; o[j * 2 * N + i] = i & 1 ? q(v[k ? p - 1 : p], v[p], v[p + 1], v[k + 2 < n ? p + 2 : p + 1]) : v[p]; }
  for (let j = 1; j < M; j += 2) for (let i = 0; i < N; i++) { const a = (j - 1) * N + i, b = (j + 1) * N + i; o[j * N + i] = q(o[j > 2 ? a - 2 * N : a], o[a], o[b], o[j + 3 < M ? b + 2 * N : b]); }
  return { nx: N, ny: M, x0: g.x0, y0: g.y0, dx: g.dx / 2, dy: g.dy / 2, v: o };
}
/** har tomonga r katak oʻrtachasi, n marta */
export function silla(g: Tor, r: number, n: number): Float32Array {
  let a = g.v; const w = g.nx, m = g.ny;
  const yur = (st: number, len: number, sat: number, bos: number): void => { const o = new Float32Array(a.length); for (let j = 0; j < sat; j++) { let s = 0, k = 0; for (let i = -r; i < len; i++) { if (i + r < len) { s += a[j * bos + (i + r) * st]; k++; } if (i - r - 1 >= 0) { s -= a[j * bos + (i - r - 1) * st]; k--; } if (i >= 0) o[j * bos + i * st] = s / k; } } a = o; };
  for (let q = 0; q < n; q++) { yur(1, w, m, w); yur(w, m, w, 1); } return a;
}
/** v ≥ s boʻlgan joylar chegarasi: yopiq silliq halqalar (izochiziq) */
export function iso<T extends Yozuvchi>(g: Tor, s: number, to: T): T {
  const v = g.v, nx = g.nx, ny = g.ny, w = nx + 2, nb = new Int32Array(w * (ny + 2) * 2).fill(-1), q = (i: number, j: number): number => (i < 0 || j < 0 || i >= nx || j >= ny ? -1e9 : v[j * nx + i]);
  for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
    const m = (q(i, j) >= s ? 1 : 0) | (q(i + 1, j) >= s ? 2 : 0) | (q(i + 1, j + 1) >= s ? 4 : 0) | (q(i, j + 1) >= s ? 8 : 0); if (!m || m === 15) continue;
    const p = 2 * ((j + 1) * w + i + 1), l = p + 1, t = p + 2 * w, r = p + 3;
    switch (m) {
      case 1: case 5: nb[p] = l; if (m === 5) nb[t] = r; break; case 2: case 10: nb[r] = p; if (m === 10) nb[l] = t; break; case 4: nb[t] = r; break; case 8: nb[l] = t; break; case 3: nb[r] = l; break; case 6: nb[t] = p; break;
      case 12: nb[l] = r; break; case 9: nb[p] = t; break; case 7: nb[t] = l; break; case 11: nb[r] = t; break; case 13: nb[p] = r; break; case 14: nb[l] = p; break;
    }
  }
  let X = 0, Y = 0; const nuq = (e: number): void => { const b = e >> 1, jj = (b / w | 0) - 1, ii = b % w - 1, a = q(ii, jj), c = e & 1 ? q(ii, jj + 1) : q(ii + 1, jj); let t = chek((s - a) / (c - a), 0, 1); if (a < -1e8) t = 1; if (c < -1e8) t = 0; X = g.x0 + g.dx * (ii + (e & 1 ? 0 : t)); Y = g.y0 + g.dy * (jj + (e & 1 ? t : 0)); };
  for (let e = 0; e < nb.length; e++) if (nb[e] >= 0) {
    const R: number[] = []; let k = e; while (nb[k] >= 0) { nuq(k); R.push(X, Y); const z = nb[k]; nb[k] = -1; k = z; }
    const n = R.length; if (n < 6) continue; to.moveTo((R[n - 2] + R[0]) / 2, (R[n - 1] + R[1]) / 2);
    for (let i = 0; i < n; i += 2) { const u = (i + 2) % n; to.quadraticCurveTo(R[i], R[i + 1], (R[i] + R[u]) / 2, (R[i + 1] + R[u + 1]) / 2); } to.closePath();
  }
  return to;
}

/* ---------- bino, xizmat, tarmoq ---------- */
/** Tarmoqqa ulanish: qirra, undagi nuqta, uchlarigacha masofa */
export interface Ulan { i: number; g: [number, number]; q: XY; d: number; a: number; b: number }
export interface Bino { r: Tekis; h: number; x: number; y: number; a: number; o: number; s: Ulan | null; /** loyiha binosi */ L?: 1 }
export interface Xizmat { k: string; n: string; x: number; y: number; s: Ulan | null }
export interface Tarmoq { N: Net; seg: Map<number, number>; yangi: Tekis[]; asl: Net }
const kal = (a: number, b: number): number => a * 1e6 + b;
const qirralar = (N: Net): Map<number, number> => { const m = new Map<number, number>(); N.segs.forEach((s, i) => { m.set(kal(s[0], s[1]), i); m.set(kal(s[1], s[0]), i); }); return m; };
const juft = (q: Tekis): XY[] => { const p: XY[] = []; for (let i = 0; i < q.length; i += 2) p.push([q[i], q[i + 1]]); return p; };
/** Chizilgan yoʻlning ikki uchi 90 m ichidagi koʻchaga yetkaziladi (koʻchani 1,2 m kesib oʻtsa, tarmoq hisobi tugun qoʻyadi) */
function uchUla(N: Net, q: Tekis): Tekis {
  const p = q.slice(), n = p.length;
  ([[p[0], p[1], p[2], p[3]], [p[n - 2], p[n - 1], p[n - 4], p[n - 3]]] as const).forEach((e, i) => {
    const s = snap(N, [e[0], e[1]], 90); if (!s) return; let dx = s.q[0] - e[0], dy = s.q[1] - e[1], l = Math.hypot(dx, dy); if (l < .5) { dx = e[0] - e[2]; dy = e[1] - e[3]; l = Math.hypot(dx, dy) || 1; }
    const a = s.q[0] + dx / l * 1.2, b = s.q[1] + dy / l * 1.2; if (i) p.push(a, b); else p.unshift(a, b);
  }); return p;
}
export function tarmoqQur(yollar: Road[], yangi: Tekis[] = [], asl?: Net): Tarmoq {
  const L = yollar.filter(r => WALKABLE(r.cls) && !r.f?.includes('n')).map(r => r.pts), A = asl ?? buildNet(L); if (!yangi.length) return { N: A, seg: qirralar(A), yangi, asl: A };
  const N = buildNet(L, yangi.map(q => juft(uchUla(A, q)))); return { N, seg: qirralar(N), yangi, asl: A };
}
export function ulan(N: Net, x: number, y: number, m: number): Ulan | null {
  const s = snap(N, [x, y], m); if (!s) return null; const g = N.segs[s.seg], a = N.xy[g[0]], b = N.xy[g[1]];
  return { i: s.seg, g: [g[0], g[1]], q: s.q, d: s.d, a: Math.hypot(a[0] - s.q[0], a[1] - s.q[1]), b: Math.hypot(b[0] - s.q[0], b[1] - s.q[1]) };
}
/** Toʻlqin ikki joydan boshlanadi: yangi yoʻl chizilganda ham avvalgi chiqish yoʻqolmaydi (Dijkstra, ikki manba) */
function ikkiBosh(N: Net, s: Ulan, z: Ulan, chegara: number): { D: Float64Array; P: Int32Array } {
  const n = N.xy.length, M = new Float64Array(n).fill(Infinity), P = new Int32Array(n).fill(-1), H: [number, number][] = [];
  const qosh = (v: number, i: number): void => { let k = H.length; H.push([v, i]); while (k) { const o = (k - 1) >> 1; if (H[o][0] <= v) break; H[k] = H[o]; k = o; } H[k] = [v, i]; };
  const ol = (): [number, number] => { const t = H[0], e = H.pop()!; if (H.length) { let k = 0; const m = H.length; for (;;) { let b = 2 * k + 1; if (b >= m) break; if (b + 1 < m && H[b + 1][0] < H[b][0]) b++; if (H[b][0] >= e[0]) break; H[k] = H[b]; k = b; } H[k] = e; } return t; };
  const bos = (u: Ulan, b: number, p: number): void => { for (const [i, l] of [[u.g[0], u.a], [u.g[1], u.b]] as const) if (b + l < M[i]) { M[i] = b + l; P[i] = p; qosh(M[i], i); } };
  bos(s, 0, -1); bos(z, z.d - s.d, -2);
  while (H.length) { const [t, i] = ol(); if (t > M[i] || t > chegara) continue; for (const k of N.adj[i]) { const v = t + k.w; if (v < M[k.to] - 1e-9) { M[k.to] = v; P[k.to] = i; qosh(v, k.to); } } }
  return { D: M, P };
}
export interface Tolqin {
  x: number; y: number; q: XY; d0: number; si: number; q2?: XY; d2?: number; M: Float64Array | Float32Array; P: Int32Array;
  /** har qirradan oʻtadigan odam (0…4 qalinlik) */ K: Uint8Array; jami: number; uy: { b: Bino; d: number }[]; yig: number[]; xiz: { a: Xizmat; d: number }[]; top: { d0: number; d: number; U: { b: Bino; d: number }[]; p: Path2D | null }[];
}
/** Yurish toʻlqini: boshlangʻich nuqtadan har qirra, bino va xizmatgacha masofa (m) */
export function tolqin(T: Tarmoq, B: Bino[], A: Xizmat[], x: number, y: number, chegara = 4000): Tolqin | null {
  const N = T.N, s = ulan(N, x, y, 1500); if (!s) return null;
  let s2: Ulan | null = null; if (T.yangi.length) { const e = snap(T.asl, [x, y], 1500); if (e && e.d > s.d + 5) { s2 = ulan(N, e.q[0], e.q[1], 20); if (s2) { s2.d = e.d; s2.q = e.q; } } }
  const r = s2 ? ikkiBosh(N, s, s2, chegara) : sssp(N, [s.q], chegara), M = r.D, P = r.P, n = N.xy.length, sub = new Float32Array(n), F = new Float32Array(N.segs.length); let jami = 0;
  const uz = (u: Ulan | null): number => (!u ? Infinity : u.i === s.i ? u.d + s.d + Math.hypot(u.q[0] - s.q[0], u.q[1] - s.q[1]) : s.d + u.d + Math.min(M[u.g[0]] + u.a, M[u.g[1]] + u.b));
  const uy = B.map(b => { const d = uz(b.s); if (b.s && d < 1e8) { sub[M[b.s.g[0]] + b.s.a < M[b.s.g[1]] + b.s.b ? b.s.g[0] : b.s.g[1]] += b.o || .01; jami += b.o; } return { b, d }; }).filter(u => u.d < 1e8).sort((a, b) => a.d - b.d);
  const J: number[] = []; for (let i = 0; i < n; i++) if (M[i] < 1e8) J.push(i); J.sort((a, b) => M[b] - M[a]);
  for (const i of J) { const p = P[i]; if (p < 0) continue; const q = T.seg.get(kal(p, i)); if (q !== undefined) F[q] += sub[i]; sub[p] += sub[i]; } F[s.i] = jami;
  const K = new Uint8Array(N.segs.length); for (let i = 0; i < K.length; i++) { const f = Math.sqrt(F[i] / (jami || 1)); K[i] = i === s.i || f > .5 ? 4 : f > .28 ? 3 : f > .13 ? 2 : f > .04 ? 1 : 0; }
  const yig = [0]; uy.forEach((u, i) => yig.push(yig[i] + u.b.o)); const top: Tolqin['top'] = []; for (let i = 0; i < uy.length; i += 60) { const U = uy.slice(i, i + 60); top.push({ d0: U[0].d, d: U[U.length - 1].d, U, p: null }); }
  return { x, y, q: s.q, d0: s.d, si: s.i, ...(s2 ? { q2: s2.q, d2: s2.d } : {}), M, P, K, jami, uy, yig, top, xiz: A.map(a => ({ a, d: uz(a.s) })).filter(q => q.d < 1e8).sort((a, b) => a.d - b.d) };
}
/** d metrgacha: odam soni va har turdagi xizmat */
export function yetgan(T: Tolqin, d: number): { odam: number; xiz: Record<string, number> } {
  let lo = 0, hi = T.uy.length; while (lo < hi) { const m = (lo + hi) >> 1; if (T.uy[m].d <= d) lo = m + 1; else hi = m; } const xiz: Record<string, number> = {}; for (const q of T.xiz) if (q.d <= d) xiz[q.a.k] = (xiz[q.a.k] ?? 0) + 1; return { odam: T.yig[lo], xiz };
}
export const yaqin = (T: Tolqin | null, k: string): { a: Xizmat; d: number } | null => T?.xiz.find(q => q.a.k === k) ?? null;
/** Toʻlqin boshidan xizmatgacha yoʻl */
export function marsh(N: Net, T: Tolqin, a: Xizmat): { p: Tekis; u: number } {
  const u = a.s!, M = T.M, o: Tekis = [a.x, a.y, u.q[0], u.q[1]]; let i = -1; if (u.i !== T.si) { i = M[u.g[0]] + u.a < M[u.g[1]] + u.b ? u.g[0] : u.g[1]; let xav = 0; while (i >= 0 && xav++ < 9999) { o.push(N.xy[i][0], N.xy[i][1]); i = T.P[i]; } }
  const q = (i === -2 && T.q2) || T.q; o.push(q[0], q[1], T.x, T.y); const r: Tekis = []; for (let j = o.length - 2; j >= 0; j -= 2) r.push(o[j], o[j + 1]); return { p: r, u: uzunlik(r) };
}
/** Qirradagi nuqtadan ikki tomonga koʻcha boʻylab uz metr (eng toʻgʻri davomi); o — nuqtaning oʻrni */
export function kocha(N: Net, i: number, x: number, y: number, uz: number): { p: Tekis; o: number } {
  const g = N.segs[i], yur = (a: number, b: number, q: XY): Tekis => {
    const o: Tekis = []; let z = uz, A = q; for (;;) {
      const B = N.xy[b], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l >= z) { o.push(A[0] + (B[0] - A[0]) * z / l, A[1] + (B[1] - A[1]) * z / l); return o; } o.push(B[0], B[1]); z -= l; let e = -2, n = -1; const Q = N.xy[a], w = Math.hypot(B[0] - Q[0], B[1] - Q[1]) || 1;
      for (const k of N.adj[b]) { if (k.to === a) continue; const C = N.xy[k.to], m = Math.hypot(C[0] - B[0], C[1] - B[1]) || 1, s = ((C[0] - B[0]) * (B[0] - Q[0]) + (C[1] - B[1]) * (B[1] - Q[1])) / m / w; if (s > e) { e = s; n = k.to; } }
      if (n < 0 || e < -.2 || o.length > 60) return o; A = B; a = b; b = n;
    }
  }, C = yur(g[0], g[1], [x, y]), O = yur(g[1], g[0], [x, y]), r: Tekis = []; for (let k = O.length - 2; k >= 0; k -= 2) r.push(O[k], O[k + 1]); r.push(x, y); return { p: r.concat(C), o: r.length / 2 - 1 };
}

/* ---------- aholi ---------- */
/** v — katakdagi kishi; kataklar markazlari x0 + i·dx, y0 + j·dy da (dy manfiy boʻlishi mumkin) */
export interface AholiTor { nx: number; ny: number; x0: number; y0: number; dx: number; dy: number; v: Float32Array }
export function aholiSon(g: AholiTor, R: number, x = 0, y = 0): number { let s = 0; for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) if (Math.hypot(g.x0 + i * g.dx - x, g.y0 + j * g.dy - y) <= R) { const v = g.v[j * g.nx + i]; if (v > 0) s += v; } return s; }
/**
 * Katakdagi aholi binolarga hajmi boʻyicha boʻlinadi (taxminiy). Binolar yuklanmagan yoki binosiz katakda — katak markazidagi shartli nuqta (halqasiz «bino»).
 * nuq — xaritadagi nuqtalar: [x, y, markazgacha masofa], bitta nuqta — 5 kishi.
 */
export function odamlar(g: AholiTor, B: Bino[]): { nuq: [number, number, number][]; qosh: Bino[] } {
  const K = new Map<number, Bino[]>(), nuq: [number, number, number][] = [], qosh: Bino[] = []; for (const b of B) { b.o = 0; if (b.L) continue; const i = Math.round((b.x - g.x0) / g.dx), j = Math.round((b.y - g.y0) / g.dy); if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) continue; const k = j * g.nx + i, a = K.get(k); if (a) a.push(b); else K.set(k, [b]); }
  let s = 11, qol = 0; const r = (): number => { s = s * 16807 % 2147483647; return s / 2147483647; };
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const v = g.v[j * g.nx + i]; if (!(v > .4)) continue; const q = K.get(j * g.nx + i), x = g.x0 + i * g.dx, y = g.y0 + j * g.dy; let A = 0; if (q) { for (const b of q) A += b.a * b.h; for (const b of q) b.o = v * b.a * b.h / (A || 1); } else qosh.push({ r: [], h: 0, x, y, a: 0, o: v, s: null });
    qol += v / 5; while (qol >= 1) { qol--; if (q) { let u = r() * A, k = 0; while (k < q.length - 1 && u > q[k].a * q[k].h) { u -= q[k].a * q[k].h; k++; } nuq.push([q[k].x + (r() - .5) * 9, q[k].y + (r() - .5) * 9, 0]); } else nuq.push([x + (r() - .5) * g.dx, y + (r() - .5) * g.dy, 0]); }
  }
  for (const p of nuq) p[2] = Math.hypot(p[0], p[1]); return { nuq, qosh };
}

/* ---------- uchastka relyefi ---------- */
export function relyefSon(g: Tor, rx: number, ry: number, x0 = 0, y0 = 0): { z: number; a: number; b: number; nis: number; yon: number } {
  let sz = 0, sxx = 0, syy = 0, sxz = 0, syz = 0, n = 0, a = 1e9, b = -1e9; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = rx * i / 5, y = ry * j / 5, z = qiy(g, x0 + x, y0 + y); sz += z; sxx += x * x; syy += y * y; sxz += x * z; syz += y * z; n++; a = Math.min(a, z); b = Math.max(b, z); }
  const gx = sxz / (sxx || 1), gy = syz / (syy || 1); return { z: sz / n, a, b, nis: Math.hypot(gx, gy) * 100, yon: (Math.atan2(-gx, -gy) / RAD + 360) % 360 };
}
export const TOMON = ['shimol', 'shimoli-sharq', 'sharq', 'janubi-sharq', 'janub', 'janubi-gʻarb', 'gʻarb', 'shimoli-gʻarb'];
export const tomon = (a: number): string => TOMON[Math.round((((a % 360) + 360) % 360) / 45) % 8];

/* ---------- quyosh ---------- */
export const OY = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function oyKun(kun: number): [number, number] { let k = ((Math.round(kun) - 1) % 365 + 365) % 365 + 1, m = 0; while (k > OY[m]) { k -= OY[m]; m++; } return [m + 1, k]; }
export const soatM = (t: number): string => { const m = Math.round(t * 12) * 5; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
export interface QNuqta { az: number; bal: number; v: [number, number, number] }
export interface Quyosh { /** t — mahalliy soat, kun — yil kuni */ joy(t: number, kun: number): QNuqta; chiq(kun: number): [number, number]; peshin(kun: number): number; osmon(az: number, bal: number): { kun: number; soat: number } }
export function quyosh(c: LngLat, yil = new Date().getFullYear()): Quyosh {
  const asos = new Map<number, number>(), chq = new Map<number, [number, number]>(), [lng, lat] = c;
  const joy = (t: number, kun: number): QNuqta => { const k = Math.round(kun); let b = asos.get(k); if (b === undefined) { const [m, d] = oyKun(k); b = localToUtcAt(yil, m, d, 12, lat, lng).getTime() - 432e5; asos.set(k, b); } const q = sunPosition(new Date(b + t * 36e5), lat, lng), az = q.az * RAD, h = q.alt * RAD; return { az: q.az, bal: q.alt, v: [Math.sin(az) * Math.cos(h), Math.cos(az) * Math.cos(h), Math.sin(h)] }; };
  const peshin = (kun: number): number => { let e = -99, o = 12; for (let t = 10; t <= 15.5; t += .25) { const b = joy(t, kun).bal; if (b > e) { e = b; o = t; } } let a = o - .25, b = o + .25; for (let i = 0; i < 14; i++) { const m = (b - a) / 3; if (joy(a + m, kun).bal < joy(b - m, kun).bal) a += m; else b -= m; } return (a + b) / 2; };
  const chiq = (kun: number): [number, number] => { const k = Math.round(kun), q = chq.get(k); if (q) return q; const p = peshin(k), izla = (a: number, b: number): number => { for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (joy(m, k).bal > 0) a = m; else b = m; } return (a + b) / 2; }, r: [number, number] = [izla(p, p - 11.9), izla(p, p + 11.9)]; chq.set(k, r); return r; };
  /** osmondagi joydan kun va soat: yil 22-dekabrdan 22-iyungacha olinadi */
  const osmon = (az: number, bal: number): { kun: number; soat: number } => {
    const f = lat * RAD, hh = chek(bal, 0, 89) * RAD, A = (az - 180) * RAD, m = Math.sin(23.44 * RAD), sd = chek(Math.sin(f) * Math.sin(hh) - Math.cos(f) * Math.cos(hh) * Math.cos(A), -m, m), d = Math.asin(sd), H = Math.atan2(Math.sin(A) * Math.cos(hh) / Math.cos(d), (Math.sin(hh) - Math.sin(f) * sd) / (Math.cos(f) * Math.cos(d)));
    const kun = 81 + Math.asin(chek(d / RAD / 23.45, -1, 1)) / (2 * Math.PI) * 365; return { kun, soat: peshin(kun) + H / RAD / 15 };
  };
  return { joy, chiq, peshin, osmon };
}
/** Kuzatuvchidan ufq: janubdan −125…125° oraligʻida har gradusda toʻsiq balandligi (°) */
export function ufq(x: number, y: number, B: Bino[], z = 1.6): Float32Array {
  const o = new Float32Array(251); for (const b of B) {
    if (Math.abs(b.x - x) > 420 || Math.abs(b.y - y) > 420 || b.h <= z) continue; const r = b.r, n = r.length; if (n < 6 || ichida(r, x, y)) continue;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n, ax = r[i] - x, ay = r[i + 1] - y, bx = r[j] - x, by = r[j + 1] - y, a0 = Math.atan2(ax, ay) / RAD; let d = Math.atan2(bx, by) / RAD - a0; if (d > 180) d -= 360; if (d < -180) d += 360; const st = Math.max(1, Math.ceil(Math.abs(d)));
      for (let k = 0; k <= st; k++) { const g = a0 + d * k / st, u = g < 0 ? g + 360 : g, q = Math.round(u - 55); if (q < 0 || q > 250) continue; const sa = Math.sin(g * RAD), ca = Math.cos(g * RAD), ex = bx - ax, ey = by - ay, dt = sa * ey - ca * ex, R = Math.abs(dt) < 1e-6 ? Math.hypot(ax, ay) : (ax * ey - ay * ex) / dt; if (R > .3) o[q] = Math.max(o[q], Math.atan((b.h - z) / R) / RAD); }
    }
  } return o;
}
export interface KunYoli { /** [janubdan azimut, balandlik, ochiqmi, soat] */ P: [number, number, boolean, number][]; s: number; kun: [number, number] }
export function quyoshli(Q: Quyosh, U: Float32Array | null, kun: number): KunYoli {
  const k = Q.chiq(kun), P: KunYoli['P'] = []; let s = 0; for (let t = k[0]; t <= k[1]; t += 1 / 12) { const q = Q.joy(t, kun), i = Math.round(q.az - 55), o = q.bal > 0 && !(U && i >= 0 && i <= 250 && U[i] > q.bal); if (o) s += 1 / 12; P.push([q.az - 180, Math.max(0, q.bal), o, t]); } return { P, s, kun: k };
}

/* ---------- qalam: chiziq va maydon ---------- */
/** qalam izini soddalashtirish (Duglas–Peker) */
export function sodda(P: [number, number][], e: number): [number, number][] {
  if (P.length < 3) return P; const a = P[0], b = P[P.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let m = 0, k = 0;
  for (let i = 1; i < P.length - 1; i++) { const q = l < 1e-6 ? Math.hypot(P[i][0] - a[0], P[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - P[i][1]) - (a[0] - P[i][0]) * (b[1] - a[1])) / l; if (q > m) { m = q; k = i; } }
  return m > e ? [...sodda(P.slice(0, k + 1), e).slice(0, -1), ...sodda(P.slice(k), e)] : [a, b];
}
export interface MaydonSon { ga: number; bino: number; odam: number; ulush: number; kocha: number; issiq: number | null; farq: number | null; dB: number | null; dBeng: number | null; z0: number | null; z1: number | null }
/** qalam bilan aylantirilgan maydon ichidagi sonlar: faqat yuklangan maʼlumotdan, boʻlmasa null */
export function maydonSon(J: Joy, p: Tekis, yil: number): MaydonSon {
  const a = Math.abs(yuz(p)); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
  let pol = 0, od = 0, n = 0, km = 0; for (const b of J.B) if (b.x > x0 && b.x < x1 && b.y > y0 && b.y < y1 && ichida(p, b.x, b.y)) { pol += b.a; od += b.o; n++; } for (const b of J.qosh) if (ichida(p, b.x, b.y)) od += b.o;
  if (J.T) { const N = J.T.N; for (const g of N.segs) { const A = N.xy[g[0]], B = N.xy[g[1]]; if (ichida(p, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) km += Math.hypot(A[0] - B[0], A[1] - B[1]); } }
  const L = J.lst?.T.get(yil), st = Math.max(8, Math.sqrt(a) / 26); let k = 0, T = 0, sv = 0, s1 = 0, z0 = 1e9, z1 = -1e9; const nuq = (x: number, y: number): void => { k++; if (L) T += qiy(L, x, y); if (J.demS) { const z = qiy(J.demS, x, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } if (J.shv) { const v = qiy(J.shv, x, y); sv += v; s1 = Math.max(s1, v); } };
  for (let y = y0 + st / 2; y <= y1; y += st) for (let x = x0 + st / 2; x <= x1; x += st) if (ichida(p, x, y)) nuq(x, y); if (!k) nuq((x0 + x1) / 2, (y0 + y1) / 2);
  return { ga: a / 1e4, bino: n, odam: od, ulush: pol / a, kocha: km, issiq: L ? T / k : null, farq: L ? T / k - J.lst!.ort.get(yil)! : null, dB: J.shv ? sv / k : null, dBeng: J.shv ? s1 : null, z0: J.demS ? z0 : null, z1: J.demS ? z1 : null };
}
/** chiziq boʻylab nuqta, t: 0…1 */
export function boylab(p: Tekis): (t: number) => [number, number] { const u = uzunlik(p); return t => { let m = chek(t, 0, 1) * u, i = 2; for (; i < p.length - 2; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); if (m <= l) break; m -= l; } const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) || 1; return [p[i - 2] + (p[i] - p[i - 2]) * m / l, p[i - 1] + (p[i + 1] - p[i - 1]) * m / l]; }; }
