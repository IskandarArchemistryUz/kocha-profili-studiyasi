/**
 * Joy bahosi (17.12, egasi: «shaharni qatlamlarga ajratamiz — oxirgi qatlam joy bahosi»).
 * Tahlil doirasidagi har katak uchun toʻrt mezon (0…1) va ularning ogʻirlikli oʻrtachasi:
 *  - xizmat — 500 m ichidagi xizmatlar soni (8 ta va koʻp — 1);
 *  - yashil — yashil hudud yoki suvgacha masofa (ichida va yonida — 1, 400 m va uzoq — 0);
 *  - koʻcha — transport koʻchasigacha masofa (15 m gacha — 1, 200 m va uzoq — 0);
 *  - nishab — relyef qiyaligi (tekis — 1, 15 % va tik — 0).
 * Bino va suv ichida, doiradan tashqarida — baholanmaydi. Masofalar toʻrda (chamfer), aniqlik — bitta katak.
 * Taxminiy koʻrsatkich: meʼyor emas, ogʻirliklar foydalanuvchi qoʻlida.
 */
import type { XY } from './windflow';

export type BahoKey = 'xizmat' | 'yashil' | 'kocha' | 'nishab';
export const BAHO_KEYS: BahoKey[] = ['xizmat', 'yashil', 'kocha', 'nishab'];
export const BAHO_W0: Record<BahoKey, number> = { xizmat: 1, yashil: 1, kocha: 1, nishab: 1 };
export interface BahoIn { R: number; n: number; blds: XY[][]; water: XY[][]; green: XY[][]; roads: XY[][]; svc: XY[]; H?: (x: number, y: number) => number }
export interface BahoParts { R: number; n: number; ok: Uint8Array; p: Record<BahoKey, Float32Array> }

const inPoly = (x: number, y: number, P: XY[]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [e, f] = P[j]; if ((b > y) !== (f > y) && x < (e - a) * (y - b) / (f - b) + a) c = !c; } return c; };
const cl01 = (v: number) => Math.max(0, Math.min(1, v));

/** Poligonlarni toʻrga: kataklar markazi poligon ichida boʻlsa 1 */
function fill(mask: Uint8Array, polys: XY[][], R: number, n: number): void {
  const st = 2 * R / (n - 1);
  for (const P of polys) {
    if (P.length < 3) continue;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let j = Math.max(0, Math.floor((y0 + R) / st)); j <= Math.min(n - 1, Math.ceil((y1 + R) / st)); j++)
      for (let i = Math.max(0, Math.floor((x0 + R) / st)); i <= Math.min(n - 1, Math.ceil((x1 + R) / st)); i++) if (inPoly(-R + i * st, -R + j * st, P)) mask[j * n + i] = 1;
  }
}
/** Chiziqlarni toʻrga: yarim katak qadam bilan nuqtalab, eng yaqin katak */
function draw(mask: Uint8Array, lines: XY[][], R: number, n: number): void {
  const st = 2 * R / (n - 1);
  for (const L of lines) for (let k = 1; k < L.length; k++) {
    const [ax, ay] = L[k - 1], [bx, by] = L[k], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (st / 2)));
    for (let s = 0; s <= m; s++) { const i = Math.round((ax + (bx - ax) * s / m + R) / st), j = Math.round((ay + (by - ay) * s / m + R) / st); if (i >= 0 && j >= 0 && i < n && j < n) mask[j * n + i] = 1; }
  }
}
/** Ikki oʻtishli chamfer masofa (m) — mask = 1 kataklargacha */
function dist(mask: Uint8Array, n: number, st: number): Float32Array {
  const D = new Float32Array(n * n).fill(1e9), d2 = st * Math.SQRT2;
  for (let q = 0; q < n * n; q++) if (mask[q]) D[q] = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i; let v = D[q];
    if (i > 0) v = Math.min(v, D[q - 1] + st); if (j > 0) { v = Math.min(v, D[q - n] + st); if (i > 0) v = Math.min(v, D[q - n - 1] + d2); if (i < n - 1) v = Math.min(v, D[q - n + 1] + d2); } D[q] = v; }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const q = j * n + i; let v = D[q];
    if (i < n - 1) v = Math.min(v, D[q + 1] + st); if (j < n - 1) { v = Math.min(v, D[q + n] + st); if (i < n - 1) v = Math.min(v, D[q + n + 1] + d2); if (i > 0) v = Math.min(v, D[q + n - 1] + d2); } D[q] = v; }
  return D;
}

/** Toʻrt mezon va baholanadigan kataklar (n×n, qator — janubdan shimolga) */
export function bahoParts(a: BahoIn): BahoParts {
  const { R, n } = a, st = 2 * R / (n - 1), N = n * n;
  const bld = new Uint8Array(N), wat = new Uint8Array(N), grn = new Uint8Array(N), rd = new Uint8Array(N);
  fill(bld, a.blds, R, n); fill(wat, a.water, R, n); fill(grn, a.green, R, n); fill(grn, a.water, R, n); draw(rd, a.roads, R, n);
  const dG = dist(grn, n, st), dR = dist(rd, n, st);
  const ok = new Uint8Array(N), p = Object.fromEntries(BAHO_KEYS.map(k => [k, new Float32Array(N)])) as Record<BahoKey, Float32Array>;
  const e = Math.max(2, st / 2);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = j * n + i, x = -R + i * st, y = -R + j * st;
    ok[q] = x * x + y * y <= R * R && !bld[q] && !wat[q] ? 1 : 0;
    let c = 0; for (const [sx, sy] of a.svc) if ((sx - x) ** 2 + (sy - y) ** 2 <= 250_000) c++;
    p.xizmat[q] = cl01(c / 8);
    p.yashil[q] = 1 - cl01(dG[q] / 400);
    p.kocha[q] = 1 - cl01((dR[q] - 15) / 185);
    const H = a.H; if (H) { const gx = (H(x + e, y) - H(x - e, y)) / (2 * e), gy = (H(x, y + e) - H(x, y - e)) / (2 * e); p.nishab[q] = 1 - cl01(Math.hypot(gx, gy) * 100 / 15); } else p.nishab[q] = 1;
  }
  return { R, n, ok, p };
}

/** Ogʻirlikli oʻrtacha (ogʻirliklar normallanadi; hammasi 0 boʻlsa — teng). Baholanmaydigan katakda NaN */
export function bahoMix(b: BahoParts, w: Record<BahoKey, number>): Float32Array {
  let W = BAHO_KEYS.map(k => Math.max(0, w[k] || 0)), t = W.reduce((s, v) => s + v, 0);
  if (!(t > 0)) { W = BAHO_KEYS.map(() => 1); t = W.length; }
  const out = new Float32Array(b.n * b.n);
  for (let q = 0; q < out.length; q++) { if (!b.ok[q]) { out[q] = NaN; continue; } let s = 0; BAHO_KEYS.forEach((k, i) => { s += W[i] * b.p[k][q]; }); out[q] = s / t; }
  return out;
}
