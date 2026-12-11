/**
 * Vertikal rejalashtirish — hisob yadrosi (01.12.2026). Sof hisob: DOM, sahna va hujjat modeliga bogʻliq emas.
 * Tadqiqot va qarorlar: loyiha hujjati claude/vertikal-reja-tadqiqot-01-12.md.
 *
 * Kirish: mavjud relyef toʻri (E), uchastka chegarasi, koʻcha oʻqlari, bino konturlari, nishab chegaralari.
 * Chiqish: loyiha sirti (D), qazish / toʻkish / balans (m³), ogohlantirishlar, kartogramma maʼlumoti.
 *
 * Usul (egasi tasdiqlagan tartib, 01.12):
 *  1. Koʻcha oʻqi otmetkalari — relyefga eng yaqin, boʻylama qiyaligi eng katta qiymatdan oshmaydigan profil
 *     (grafda Lipshits proyeksiyasi: yuqori va pastki oʻrovchining oʻrtachasi — eng katta ogʻish eng kichik).
 *  2. Daha sirti — relyefga eng yaqin, nishabi chegaradan oshmaydigan sirt (xuddi shu proyeksiya toʻrda),
 *     keyin berk pastliklar toʻldiriladi: har nuqtadan suv koʻchaga yoki uchastka chetiga eng kam nishab bilan oqadi
 *     (priority-flood + ε; Barnes va b., 2014). Suv eng past chiqish nuqtasiga oqadi — koʻcha koʻtarma ustida boʻlsa, daha
 *     undan past qolishi mumkin; koʻcha chetidagi balandlik farqi (qiyalik yoki tirgak devor) hisobotda `edge-drop`.
 *  3. Bino ostida tekis maydoncha — kontur ichidagi sirtning oʻrtachasi (maydonchaning oʻzida qazish = toʻkish).
 *  4. Balans (ShNQ 2.07.01-23, 601-band: «yer massalarining nolli balans muvozanati») — butun sirt bir tekis suriladi;
 *     uchastka chetidan `band` metr ichida surilish 0 dan toʻliq qiymatgacha oʻsadi (chet mavjud yerga ulanadi).
 *  5. Hajm — har katak 4 uchburchakka boʻlinadi; ishchi otmetka (D − E) uchburchakda chiziqli; nol chizigʻi kesgan
 *     uchburchakda qazish va toʻkish alohida, aniq formula bilan (prizma usuli).
 *
 * Cheklovlar (TALQIN — hisobotda yozilsin): eng kam qiyalik koʻcha profilida majburlanmaydi (tekis joyda arrasimon profil
 * va yomgʻir qabul qilgich kerak) — faqat ogohlantirish; uchastka chetidagi toʻliq boʻlmagan kataklar uchburchak markazi
 * boʻyicha olinadi (xato ≈ perimetr × qadam); zichlanish koeffitsiyenti hajmga faqat `compact` orqali kiradi.
 * Barcha nishablar — ulushda (0,010 = 10 ‰ = 1 %).
 */
import type { XY } from './geo';

/** Toʻr: tugun (i, j) → (x0 + i·step, y0 + j·step), indeks j·nx + i */
export interface GGrid { x0: number; y0: number; step: number; nx: number; ny: number }
export interface GStreet { axis: XY[]; half: number; smax: number; smin: number }
export interface GradeIn {
  grid: GGrid; E: ArrayLike<number>;
  /** uchastka: [tashqi halqa, teshiklar…] */
  site: XY[][];
  streets?: GStreet[];
  buildings?: { ring: XY[] }[];
  /** daha sirti nishabi chegaralari (ulush) */
  surfMin: number; surfMax: number;
  balance?: boolean;
  /** chetdagi oʻtish kengligi, m (sukut 30) */
  band?: number;
  /** toʻkiladigan grunt uchun zichlanishga tuzatish (1,00 — tuzatishsiz); balans shu bilan hisoblanadi */
  compact?: number;
  /** 10.12: relyef tahriri maydonchalari (terrasa + otkos) — loyiha otmetkasi qatʼiy: mask[q] = 1 boʻlgan tugunda D = Z,
   *  suv shu yerdan chiqadi, balans surilmaydi, bino ostida qayta oʻrtachalanmaydi. Hajm — mavjud yerga (E) nisbatan. */
  fixed?: { mask: Uint8Array; Z: ArrayLike<number> };
}
export type GWarnKind = 'street-flat' | 'street-cut' | 'surf-steep' | 'edge-drop';
export interface GWarn { kind: GWarnKind; at: XY; v: number }
export interface GVol { cut: number; fill: number; net: number; area: number; maxCut: number; maxFill: number }
export interface GradeOut extends GVol {
  D: Float32Array; inside: Uint8Array; street: Uint8Array;
  /** balans uchun surilish, m (0 — balans oʻchiq yoki kerak emas) */
  shift: number;
  /** koʻcha oʻqi boʻyicha loyiha otmetkalari: har koʻcha uchun [x, y, z, mavjud z] */
  profiles: [number, number, number, number][][];
  warns: GWarn[];
}

const idx = (g: GGrid, i: number, j: number) => j * g.nx + i;
const inRing = (x: number, y: number, r: XY[]): boolean => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
export const inPoly = (x: number, y: number, rings: XY[][]): boolean => rings.length > 0 && inRing(x, y, rings[0]) && !rings.slice(1).some(h => inRing(x, y, h));

/** Toʻrdan ikki chiziqli interpolyatsiya (chetdan tashqarida — chet qiymati) */
export function sample(g: GGrid, H: ArrayLike<number>, x: number, y: number): number {
  const fx = Math.max(0, Math.min(g.nx - 1, (x - g.x0) / g.step)), fy = Math.max(0, Math.min(g.ny - 1, (y - g.y0) / g.step));
  const i = Math.min(g.nx - 2, Math.floor(fx)), j = Math.min(g.ny - 2, Math.floor(fy)), u = fx - i, v = fy - j;
  return H[idx(g, i, j)] * (1 - u) * (1 - v) + H[idx(g, i + 1, j)] * u * (1 - v) + H[idx(g, i, j + 1)] * (1 - u) * v + H[idx(g, i + 1, j + 1)] * u * v;
}

/* ───── minimal uyum (priority queue) ───── */
class Heap {
  private k: number[] = []; private v: number[] = [];
  get size(): number { return this.k.length; }
  push(key: number, val: number): void {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop(): [number, number] {
    const k = this.k, v = this.v, top: [number, number] = [k[0], v[0]], lk = k.pop()!, lv = v.pop()!, n = k.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = lk; v[i] = lv; }
    return top;
  }
}

/* ───── 1. grafda Lipshits proyeksiyasi (koʻcha profillari) ───── */
export interface LEdge { a: number; b: number; d: number; L: number }
/**
 * f ga eng yaqin (eng katta ogʻish boʻyicha) funksiya, har qirrada |z_a − z_b| ≤ L·d.
 * u — f dan past eng katta shunday funksiya, l — f dan baland eng kichigi; natija (u + l) / 2.
 */
export function lipschitzGraph(f: ArrayLike<number>, edges: LEdge[]): Float64Array {
  const n = f.length, adj: [number, number][][] = Array.from({ length: n }, () => []);
  for (const e of edges) { const w = e.L * e.d; adj[e.a].push([e.b, w]); adj[e.b].push([e.a, w]); }
  const env = (sign: 1 | -1): Float64Array => {   // sign = 1: u (pastdan), −1: l (teskari ishora bilan xuddi shu)
    const z = new Float64Array(n), done = new Uint8Array(n), h = new Heap();
    for (let i = 0; i < n; i++) { z[i] = sign * f[i]; h.push(z[i], i); }
    while (h.size) { const [k, i] = h.pop(); if (done[i] || k > z[i]) continue; done[i] = 1; for (const [j, w] of adj[i]) if (z[i] + w < z[j]) { z[j] = z[i] + w; h.push(z[j], j); } }
    return z;
  };
  const u = env(1), l = env(-1), out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = (u[i] - l[i]) / 2;
  return out;
}

/* ───── 2a. toʻrda Lipshits proyeksiyasi (daha sirti) ───── */
const NB: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
export function lipschitzGrid(g: GGrid, E: ArrayLike<number>, mask: Uint8Array, L: number): Float32Array {
  const n = g.nx * g.ny;
  const env = (sign: 1 | -1): Float64Array => {
    const z = new Float64Array(n), done = new Uint8Array(n), h = new Heap();
    for (let i = 0; i < n; i++) if (mask[i]) { z[i] = sign * E[i]; h.push(z[i], i); }
    while (h.size) {
      const [k, c] = h.pop(); if (done[c] || k > z[c]) continue; done[c] = 1;
      const ci = c % g.nx, cj = (c - ci) / g.nx;
      for (const [di, dj, m] of NB) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) continue; const q = idx(g, i, j); if (!mask[q]) continue; const v = z[c] + L * g.step * m; if (v < z[q]) { z[q] = v; h.push(v, q); } }
    }
    return z;
  };
  const u = env(1), l = env(-1), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = mask[i] ? (u[i] - l[i]) / 2 : E[i];
  return out;
}

/* ───── 2b. berk pastliklarni toʻldirish: suv chiqish nuqtalariga eng kam nishab bilan oqadi ───── */
export function drainFill(g: GGrid, S: ArrayLike<number>, mask: Uint8Array, outlet: Uint8Array, smin: number): Float32Array {
  const n = g.nx * g.ny, D = new Float32Array(n), done = new Uint8Array(n), h = new Heap();
  for (let i = 0; i < n; i++) { D[i] = S[i]; if (mask[i] && outlet[i]) { h.push(D[i], i); done[i] = 1; } }
  while (h.size) {
    const [, c] = h.pop(); const ci = c % g.nx, cj = (c - ci) / g.nx;
    for (const [di, dj, m] of NB) {
      const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) continue;
      const q = idx(g, i, j); if (!mask[q] || done[q]) continue;
      done[q] = 1; D[q] = Math.max(S[q], D[c] + smin * g.step * m); h.push(D[q], q);
    }
  }
  return D;
}

/* ───── 5. hajm: uchburchakda chiziqli ishchi otmetka ───── */
/** uchburchak (maydon A) ustida chiziqli h: [toʻkish hajmi (h > 0), qazish hajmi (h < 0, musbat son)] */
export function triCutFill(A: number, a: number, b: number, c: number): [number, number] {
  const tot = A * (a + b + c) / 3;
  if (a >= 0 && b >= 0 && c >= 0) return [tot, 0];
  if (a <= 0 && b <= 0 && c <= 0) return [0, -tot];
  // bitta uch boshqa ishorada: uning uchidagi kichik piramida hajmi A·p³ / (3·(p − q)(p − r))
  const tip = (p: number, q: number, r: number) => A * p * p * p / (3 * (p - q) * (p - r));
  const pos = (a > 0 ? 1 : 0) + (b > 0 ? 1 : 0) + (c > 0 ? 1 : 0);
  let t: number;
  if (pos === 1) { t = a > 0 ? tip(a, b, c) : b > 0 ? tip(b, a, c) : tip(c, a, b); return [t, t - tot]; }
  t = a < 0 ? tip(a, b, c) : b < 0 ? tip(b, a, c) : tip(c, a, b);   // manfiy
  return [tot - t, -t];
}
/** Ikki sirt orasidagi hajm; faqat markazi `inside(x, y)` ichida boʻlgan uchburchaklar */
export function volumes(g: GGrid, E: ArrayLike<number>, D: ArrayLike<number>, inside: (x: number, y: number) => boolean): GVol {
  let cut = 0, fill = 0, area = 0, maxCut = 0, maxFill = 0;
  const s = g.step, A = s * s / 4;
  for (let j = 0; j < g.ny - 1; j++) for (let i = 0; i < g.nx - 1; i++) {
    const q = [idx(g, i, j), idx(g, i + 1, j), idx(g, i + 1, j + 1), idx(g, i, j + 1)], h = q.map(k => D[k] - E[k]), hc = (h[0] + h[1] + h[2] + h[3]) / 4;
    const x = g.x0 + i * s, y = g.y0 + j * s, P: XY[] = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], cx = x + s / 2, cy = y + s / 2;
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4;
      if (!inside((P[k][0] + P[m][0] + cx) / 3, (P[k][1] + P[m][1] + cy) / 3)) continue;
      const [f, c] = triCutFill(A, h[k], h[m], hc); fill += f; cut += c; area += A;
      for (const v of [h[k], h[m]]) { if (v > maxFill) maxFill = v; if (-v > maxCut) maxCut = -v; }
    }
  }
  return { cut, fill, net: fill - cut, area, maxCut, maxFill };
}

/* ───── yordamchi: oʻq boʻylab nuqtalar, kesmagacha masofa ───── */
function resample(axis: XY[], ds: number): XY[] {
  const out: XY[] = [];
  for (let k = 0; k + 1 < axis.length; k++) {
    const [ax, ay] = axis[k], [bx, by] = axis[k + 1], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / ds));
    for (let t = 0; t < n; t++) out.push([ax + (bx - ax) * t / n, ay + (by - ay) * t / n]);
  }
  if (axis.length) out.push(axis[axis.length - 1]);
  return out;
}

/* ───── asosiy hisob ───── */
export function grade(inp: GradeIn): GradeOut {
  const g = inp.grid, n = g.nx * g.ny, E = inp.E, streets = inp.streets ?? [], band = inp.band ?? 30, kc = inp.compact ?? 1;
  const warns: GWarn[] = [];
  const X = (i: number) => g.x0 + i * g.step, Y = (j: number) => g.y0 + j * g.step;
  const inside = new Uint8Array(n);
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) if (inPoly(X(i), Y(j), inp.site)) inside[idx(g, i, j)] = 1;

  /* 1. koʻcha profillari: barcha oʻqlar bitta grafda (1 m ichidagi nuqtalar — bitta tugun, chorrahada otmetka umumiy) */
  const pts: XY[] = [], z0: number[] = [], edges: LEdge[] = [], key = new Map<string, number>(), lines: number[][] = [];
  const node = (p: XY): number => { const k = `${Math.round(p[0])}_${Math.round(p[1])}`; let i = key.get(k); if (i == null) { i = pts.length; key.set(k, i); pts.push(p); z0.push(sample(g, E, p[0], p[1])); } return i; };
  for (const s of streets) {
    const rs = resample(s.axis, g.step), ids = rs.map(node); lines.push(ids);
    for (let k = 0; k + 1 < ids.length; k++) if (ids[k] !== ids[k + 1]) edges.push({ a: ids[k], b: ids[k + 1], d: Math.hypot(pts[ids[k + 1]][0] - pts[ids[k]][0], pts[ids[k + 1]][1] - pts[ids[k]][1]), L: s.smax });
  }
  const zs = pts.length ? lipschitzGraph(z0, edges) : new Float64Array(0);

  /* koʻcha yoʻlagi tugunlari: eng yaqin oʻq nuqtasining otmetkasi */
  const street = new Uint8Array(n), zStreet = new Float32Array(n), best = new Float32Array(n).fill(Infinity);
  streets.forEach((s, si) => {
    const ids = lines[si], r = Math.max(s.half, g.step * 0.71), k = Math.ceil(r / g.step);
    for (const id of ids) {
      const [px, py] = pts[id], ci = Math.round((px - g.x0) / g.step), cj = Math.round((py - g.y0) / g.step);
      for (let j = Math.max(0, cj - k); j <= Math.min(g.ny - 1, cj + k); j++) for (let i = Math.max(0, ci - k); i <= Math.min(g.nx - 1, ci + k); i++) {
        const q = idx(g, i, j); if (!inside[q]) continue;
        const d = Math.hypot(X(i) - px, Y(j) - py); if (d > r || d >= best[q]) continue;
        best[q] = d; street[q] = 1; zStreet[q] = zs[id];
      }
    }
  });

  /* 2. daha sirti */
  const fx = inp.fixed;
  const S = lipschitzGrid(g, E, inside, inp.surfMax);
  const outlet = new Uint8Array(n);
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const q = idx(g, i, j); if (!inside[q]) continue;
    if (street[q]) { S[q] = zStreet[q]; outlet[q] = 1; continue; }
    if (fx && fx.mask[q]) { S[q] = fx.Z[q]; outlet[q] = 1; continue; }
    // uchastka cheti: qoʻshnilaridan biri tashqarida — mavjud yerga ulanadi, suv shu yerdan chiqadi
    for (const [di, dj] of NB) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= g.nx || b >= g.ny || !inside[idx(g, a, b)]) { outlet[q] = 1; S[q] = E[q]; break; } }
  }
  const D = drainFill(g, S, inside, outlet, inp.surfMin);
  for (let i = 0; i < n; i++) if (!inside[i]) D[i] = E[i];
  if (fx) for (let i = 0; i < n; i++) if (inside[i] && fx.mask[i] && !street[i]) D[i] = fx.Z[i];

  /* 3. bino maydonchalari */
  const pad = new Uint8Array(n);
  for (const b of inp.buildings ?? []) {
    const xs = b.ring.map(p => p[0]), ys = b.ring.map(p => p[1]);
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - g.x0) / g.step)), i1 = Math.min(g.nx - 1, Math.ceil((Math.max(...xs) - g.x0) / g.step));
    const j0 = Math.max(0, Math.floor((Math.min(...ys) - g.y0) / g.step)), j1 = Math.min(g.ny - 1, Math.ceil((Math.max(...ys) - g.y0) / g.step));
    const cells: number[] = []; let sum = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = idx(g, i, j); if (inside[q] && !street[q] && !fx?.mask[q] && inRing(X(i), Y(j), b.ring)) { cells.push(q); sum += D[q]; } }
    if (cells.length) { const z = sum / cells.length; for (const q of cells) { D[q] = z; pad[q] = 1; } }
  }

  /* 4. balans: chetda 0, ichkarida toʻliq surilish; ikkiga boʻlish usuli (toʻkish·kc − qazish = 0) */
  const insideXY = (x: number, y: number) => inPoly(x, y, inp.site);
  let shift = 0;
  if (inp.balance) {
    const w = new Float32Array(n), dist = new Float32Array(n).fill(Infinity), h = new Heap();
    for (let i = 0; i < n; i++) if (inside[i] && outlet[i] && !street[i]) { dist[i] = 0; h.push(0, i); }   // maydonchalar ham outlet — ulardan ham oʻtish
    let any = h.size > 0;
    while (h.size) { const [k, c] = h.pop(); if (k > dist[c]) continue; const ci = c % g.nx, cj = (c - ci) / g.nx; for (const [di, dj, m] of NB) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) continue; const q = idx(g, i, j); if (!inside[q]) continue; const v = k + g.step * m; if (v < dist[q]) { dist[q] = v; h.push(v, q); } } }
    for (let i = 0; i < n; i++) w[i] = inside[i] && !fx?.mask[i] ? (any ? Math.min(1, dist[i] / Math.max(band, 1e-6)) : 1) : 0;
    const T = new Float32Array(n), res = (t: number) => { for (let i = 0; i < n; i++) T[i] = D[i] + t * w[i]; const v = volumes(g, E, T, insideXY); return v.fill * kc - v.cut; };
    const r0 = res(0);
    if (Math.abs(r0) > 1e-6) {
      let lo = 0, hi = 0, step = r0 > 0 ? -0.25 : 0.25, ok = false;
      for (let k = 0; k < 12; k++) { hi += step; if ((res(hi) > 0) !== (r0 > 0)) { ok = true; break; } lo = hi; step *= 2; }
      if (ok) { for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if ((res(m) > 0) === (r0 > 0)) lo = m; else hi = m; } shift = (lo + hi) / 2; for (let i = 0; i < n; i++) D[i] += shift * w[i]; }
    }
    for (let i = 0; i < pts.length; i++) zs[i] += shift * sample(g, w, pts[i][0], pts[i][1]);
  }

  /* 6. ogohlantirishlar */
  const profiles: [number, number, number, number][][] = [];
  streets.forEach((s, si) => {
    const ids = lines[si]; profiles.push(ids.map(i => [pts[i][0], pts[i][1], zs[i], z0[i]]));
    for (let k = 0; k + 1 < ids.length; k++) {
      const a = ids[k], b = ids[k + 1]; if (a === b) continue;
      const d = Math.hypot(pts[b][0] - pts[a][0], pts[b][1] - pts[a][1]), sl = Math.abs(zs[b] - zs[a]) / d, mid: XY = [(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2];
      if (sl < s.smin - 1e-9) warns.push({ kind: 'street-flat', at: mid, v: sl });
      const cut = Math.max(Math.abs(zs[a] - z0[a]), Math.abs(zs[b] - z0[b])); if (cut > 1) warns.push({ kind: 'street-cut', at: mid, v: cut });
    }
  });
  let drop = 0, dropAt: XY | null = null, steep = 0, steepAt: XY | null = null; const sls: number[] = [];
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const q = idx(g, i, j); if (!inside[q] || street[q] || fx?.mask[q]) continue;
    for (const [di, dj, m] of NB) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= g.nx || b >= g.ny) continue; const p = idx(g, a, b); if (!inside[p]) continue;
      if (street[p]) { const v = Math.abs(D[q] - D[p]); if (v > drop) { drop = v; dropAt = [X(i), Y(j)]; } }
      else if (!pad[q] && !pad[p] && !fx?.mask[p]) { const sl = Math.abs(D[q] - D[p]) / (g.step * m); sls.push(sl); if (sl > steep) { steep = sl; steepAt = [X(i), Y(j)]; } }
    }
  }
  if (dropAt && drop > 0.5) warns.push({ kind: 'edge-drop', at: dropAt, v: drop });
  // 05.12 (qayta sinov 37: tekis dalada «603 ‰»): relyef — ochiq DSM (daraxt, bino tomi kiradi), yakka katak sakrashi — artefakt. Eng katta qiymat emas,
  // 99-persentil olinadi; ogohlantirish faqat nishab chegaradan oshgan juftlar ≥ 1 % boʻlsa
  if (steepAt && sls.length) {
    sls.sort((a, b) => a - b);
    const p99 = sls[Math.min(sls.length - 1, Math.floor(sls.length * 0.99))], k = sls.findIndex(v => v > inp.surfMax * 1.05 + 1e-6), over = k < 0 ? 0 : sls.length - k;
    if (p99 > inp.surfMax * 1.05 + 1e-6 && over / sls.length >= 0.01) warns.push({ kind: 'surf-steep', at: steepAt, v: p99 });
  }

  return { D, inside, street, shift, profiles, warns, ...volumes(g, E, D, insideXY) };
}

/* ───── kartogramma maʼlumoti (GOST 21.508 shaklidagi «yer massalari rejasi»: kvadratlar toʻri) ───── */
export interface Carto {
  q: number; x0: number; y0: number; cols: number; rows: number;
  /** tugunlar (cols + 1) × (rows + 1): loyiha, mavjud, ishchi otmetka */
  design: Float32Array; exist: Float32Array; work: Float32Array;
  /** kvadratlar cols × rows: toʻkish (+) va qazish (−, musbat son), m³; uchastkaga tegmagan kvadrat — NaN */
  fill: Float32Array; cut: Float32Array;
  colFill: number[]; colCut: number[]; totFill: number; totCut: number;
}
/** q — kvadrat tomoni, m (sukut 20). Hajm asosiy toʻrdagi uchburchaklardan yigʻiladi — umumiy yigʻindi `volumes` bilan teng. */
export function cartogram(g: GGrid, E: ArrayLike<number>, D: ArrayLike<number>, site: XY[][], q = 20): Carto {
  const xs = site[0].map(p => p[0]), ys = site[0].map(p => p[1]);
  const x0 = Math.floor(Math.min(...xs) / q) * q, y0 = Math.floor(Math.min(...ys) / q) * q;
  const cols = Math.max(1, Math.ceil((Math.max(...xs) - x0) / q)), rows = Math.max(1, Math.ceil((Math.max(...ys) - y0) / q));
  const N = (cols + 1) * (rows + 1), design = new Float32Array(N), exist = new Float32Array(N), work = new Float32Array(N);
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const k = r * (cols + 1) + c, x = x0 + c * q, y = y0 + r * q; design[k] = sample(g, D, x, y); exist[k] = sample(g, E, x, y); work[k] = design[k] - exist[k]; }
  const fill = new Float32Array(cols * rows), cut = new Float32Array(cols * rows), hit = new Uint8Array(cols * rows);
  const s = g.step, A = s * s / 4;
  for (let j = 0; j < g.ny - 1; j++) for (let i = 0; i < g.nx - 1; i++) {
    const k4 = [idx(g, i, j), idx(g, i + 1, j), idx(g, i + 1, j + 1), idx(g, i, j + 1)], h = k4.map(k => D[k] - E[k]), hc = (h[0] + h[1] + h[2] + h[3]) / 4;
    const x = g.x0 + i * s, y = g.y0 + j * s, P: XY[] = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], cx = x + s / 2, cy = y + s / 2;
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4, tx = (P[k][0] + P[m][0] + cx) / 3, ty = (P[k][1] + P[m][1] + cy) / 3;
      if (!inPoly(tx, ty, site)) continue;
      const c = Math.floor((tx - x0) / q), r = Math.floor((ty - y0) / q); if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const [f, ct] = triCutFill(A, h[k], h[m], hc); fill[r * cols + c] += f; cut[r * cols + c] += ct; hit[r * cols + c] = 1;
    }
  }
  const colFill = new Array<number>(cols).fill(0), colCut = new Array<number>(cols).fill(0); let totFill = 0, totCut = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const k = r * cols + c; if (!hit[k]) { fill[k] = NaN; cut[k] = NaN; continue; } colFill[c] += fill[k]; colCut[c] += cut[k]; totFill += fill[k]; totCut += cut[k]; }
  return { q, x0, y0, cols, rows, design, exist, work, fill, cut, colFill, colCut, totFill, totCut };
}
