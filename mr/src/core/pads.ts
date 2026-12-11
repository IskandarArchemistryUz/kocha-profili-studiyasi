/**
 * Relyef tahriri — maydoncha (09.12.2026, egasi: Hektar namunasi; toposyomka importining 4-bosqichi).
 * Maydoncha — poligon + loyiha otmetkasi (m, mutlaq) + qiyalik (1:m). Poligon ichida yer tekis `z` ga keltiriladi,
 * tashqarida qiyalik bilan mavjud yerga ulanadi: qazishda yuqoriga 1:m, to'kishda pastga 1:m
 * (h' = h ≥ z ? min(h, z + d/m) : max(h, z − d/m), d — poligongacha masofa).
 * Natija — oddiy `TerrainGrid`: 3D, gorizontallar, nishab, vertikal reja hech o'zgarishsiz shu to'rdan o'qiydi.
 * Sof funksiyalar (DOM yo'q).
 */
import type { LngLat } from './doc';
import type { TerrainGrid } from '../context/tiles';

export interface Pad {
  id: string;
  /** poligon (WGS84), yopilmagan */
  ring: LngLat[];
  /** loyiha otmetkasi, m (mutlaq, relyef bilan bir tizimda) */
  z: number;
  /** qiyalik: 1 m balandlikka m gorizontal (1:m) */
  slope: number;
}
export interface PadStats { id: string; area: number; cut: number; fill: number; hMin: number; hMax: number }

/** Qiyalik variantlari (1:m) — tuproq turiga qarab: 1:1 qoya/zich, 1:1,5 loy, 1:2 lyoss, 1:3 qum/ko'kalamzor */
export const PAD_SLOPES = [1, 1.5, 2, 3] as const;
export const PAD_SLOPE_DEFAULT = 2;
/** Qiyalik ta'siri chegarasi (m) — undan uzoqda yer o'zgarmaydi */
const REACH_MAX = 200;

const latK = (lat: number) => 111_320 * Math.cos(lat * Math.PI / 180);
const KY = 111_132;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function cleanPads(v: unknown): Pad[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: Pad[] = [];
  for (const p of v.slice(0, 50)) {
    if (!p || typeof p !== 'object') continue;
    const o = p as Record<string, unknown>;
    if (typeof o.id !== 'string' || !/^pad_[\w-]{1,40}$/.test(o.id) || !num(o.z) || !Array.isArray(o.ring)) continue;
    const ring = (o.ring as unknown[]).filter((q): q is LngLat => Array.isArray(q) && num(q[0]) && num(q[1]) && Math.abs(q[0]) <= 180 && Math.abs(q[1]) <= 90).map(q => [q[0], q[1]] as LngLat).slice(0, 200);
    if (ring.length < 3) continue;
    const slope = num(o.slope) ? Math.min(10, Math.max(0.5, o.slope)) : PAD_SLOPE_DEFAULT;
    out.push({ id: o.id, ring, z: Math.round(Math.min(9000, Math.max(-500, o.z)) * 100) / 100, slope });
  }
  return out.length ? out : undefined;
}

type XY = [number, number];
function inRing(x: number, y: number, r: XY[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function segDist(x: number, y: number, a: XY, b: XY): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0;
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}
export function ringArea(r: XY[]): number {
  let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  return Math.abs(s) / 2;
}

/** Mavjud yer otmetkasi poligon ichida (min, o'rta, max) — yangi maydoncha uchun boshlang'ich otmetka */
export function padGround(t: TerrainGrid, ring: LngLat[]): { min: number; mean: number; max: number } | null {
  const c = t.center, kx = latK(c[1]), R = t.radius, s = t.step, n = t.n;
  const r = ring.map(p => [(p[0] - c[0]) * kx, (p[1] - c[1]) * KY] as XY);
  const xs = r.map(p => p[0]), ys = r.map(p => p[1]);
  const i0 = Math.max(0, Math.ceil((Math.min(...xs) + R) / s)), i1 = Math.min(n - 1, Math.floor((Math.max(...xs) + R) / s));
  const j0 = Math.max(0, Math.ceil((Math.min(...ys) + R) / s)), j1 = Math.min(n - 1, Math.floor((Math.max(...ys) + R) / s));
  let mn = Infinity, mx = -Infinity, sum = 0, k = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (!inRing(-R + i * s, -R + j * s, r)) continue;
    const v = t.h[j * n + i]; if (v < mn) mn = v; if (v > mx) mx = v; sum += v; k++;
  }
  return k ? { min: mn, mean: sum / k, max: mx } : null;
}

/** To'r qadami: maydoncha qirralari aniq ko'rinsin (≤ 2,5 m), lekin to'r 600 katakdan oshmasin */
export const padStep = (radius: number, base: number): number => {
  for (const s of [2, 2.5, 4, 5]) if (s < base && 2 * radius / s <= 600) return s;
  return base;
};

/** Maydoncha uchun mayda to'r (padStep): s'yomka/plitka to'ri bilinear qayta namunalanadi */
function refined(base: TerrainGrid): { h: Float32Array; n: number; s: number } {
  const R = base.radius, s = padStep(R, base.step), n = Math.round(2 * R / s) + 1;
  let h: Float32Array;
  if (s === base.step && n === base.n) h = Float32Array.from(base.h);
  else {
    h = new Float32Array(n * n);
    const bn = base.n, bs = base.step, B = base.h;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const fx = Math.max(0, Math.min(bn - 1, i * s / bs)), fy = Math.max(0, Math.min(bn - 1, j * s / bs));
      const a = Math.min(bn - 2, Math.floor(fx)), b = Math.min(bn - 2, Math.floor(fy)), u = fx - a, v = fy - b;
      h[j * n + i] = B[b * bn + a] * (1 - u) * (1 - v) + B[b * bn + a + 1] * u * (1 - v) + B[(b + 1) * bn + a] * (1 - u) * v + B[(b + 1) * bn + a + 1] * u * v;
    }
  }
  return { h, n, s };
}

/**
 * Maydoncha ta'sir qiladigan tugunlar va ularning poligongacha masofasi (ichida 0).
 * 10.12: qiyalik yetadigan masofa butun to'rning balandlik oralig'idan emas, maydoncha atrofidagi yerdan baholanadi
 * (ikki marta kengaytirib) — katta atrofda hisob 5–10 baravar kam. Otmetka [zlo, zhi] oralig'ida bo'lsa ham yetadi (balans uchun).
 */
function padCells(h: Float32Array, n: number, s: number, R: number, r: XY[], slope: number, zlo: number, zhi: number): { k: Int32Array; d: Float32Array } {
  const xs = r.map(q => q[0]), ys = r.map(q => q[1]), bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
  const box = (m: number) => [Math.max(0, Math.floor((bx0 - m + R) / s)), Math.min(n - 1, Math.ceil((bx1 + m + R) / s)), Math.max(0, Math.floor((by0 - m + R) / s)), Math.min(n - 1, Math.ceil((by1 + m + R) / s))];
  let reach = 0;
  for (let it = 0; it < 8; it++) {
    const [i0, i1, j0, j1] = box(reach); let lo = Infinity, hi = -Infinity;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = h[j * n + i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const nr = Math.min(REACH_MAX, (Math.max(hi - zlo, zhi - lo, 0) + 0.5) * slope);
    if (nr <= reach + 1e-6) break; reach = nr;
  }
  const [i0, i1, j0, j1] = box(reach), K: number[] = [], D: number[] = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = -R + i * s, y = -R + j * s;
    if (inRing(x, y, r)) { K.push(j * n + i); D.push(0); continue; }
    // tez rad etish: to'rtburchak qutigacha masofa reach dan katta bo'lsa — hisoblanmaydi
    if (Math.hypot(Math.max(bx0 - x, 0, x - bx1), Math.max(by0 - y, 0, y - by1)) > reach) continue;
    let d = Infinity; for (let a = 0, b = r.length - 1; a < r.length; b = a++) d = Math.min(d, segDist(x, y, r[b], r[a]));
    if (d <= reach) { K.push(j * n + i); D.push(d); }
  }
  return { k: Int32Array.from(K), d: Float32Array.from(D) };
}

/**
 * Maydonchalarni relyef to'riga qo'llash. Tartib muhim: keyingisi oldingisi ustidan (Hektar kabi — ustma-ust qo'yilsa oxirgisi).
 * Yer ishlari har maydoncha uchun alohida (o'zidan oldingi holatga nisbatan), m³.
 */
export function applyPads(base: TerrainGrid, pads: Pad[]): TerrainGrid & { pads: PadStats[] } {
  if (!pads.length) return { ...base, pads: [], padDz: undefined };
  const c = base.center, kx = latK(c[1]), R = base.radius;
  const { h, n, s } = refined(base);
  const stats: PadStats[] = [], cell = s * s, h0 = Float32Array.from(h);
  for (const p of pads) {
    const r = p.ring.map(q => [(q[0] - c[0]) * kx, (q[1] - c[1]) * KY] as XY);
    const G = padCells(h, n, s, R, r, p.slope, p.z, p.z);
    const st: PadStats = { id: p.id, area: ringArea(r), cut: 0, fill: 0, hMin: Infinity, hMax: -Infinity };
    for (let q = 0; q < G.k.length; q++) {
      const k = G.k[q], d = G.d[q], h0 = h[k];
      if (d === 0) { if (h0 < st.hMin) st.hMin = h0; if (h0 > st.hMax) st.hMax = h0; }
      const v = h0 >= p.z ? Math.min(h0, p.z + d / p.slope) : Math.max(h0, p.z - d / p.slope);
      if (v < h0) st.cut += (h0 - v) * cell; else st.fill += (v - h0) * cell;
      h[k] = v;
    }
    if (!Number.isFinite(st.hMin)) { st.hMin = p.z; st.hMax = p.z; }
    st.cut = Math.round(st.cut); st.fill = Math.round(st.fill);
    stats.push(st);
  }
  let min = Infinity, max = -Infinity; for (let k = 0; k < h.length; k++) { const v = h[k]; if (v < min) min = v; if (v > max) max = v; }
  // 09.12 (10-qadam): har tugunda loyiha − mavjud (m): manfiy — qazish, musbat — to'kish (3D rangi uchun)
  const padDz = new Float32Array(h.length); for (let k = 0; k < h.length; k++) padDz[k] = h[k] - h0[k];
  return { ...base, n, step: s, h, min, max, pads: stats, padDz };
}

/**
 * «Balansga keltirish»: i-maydoncha otmetkasi qazish ≈ to'kish bo'ladigan qilib tanlanadi (o'zidan oldingi maydonchalar hisobga olinadi,
 * keyingilari ta'sir qilmaydi). To'kish otmetka bilan monoton o'sadi — ikkiga bo'lish usuli, 0,01 m gacha.
 */
export function padBalanceZ(base: TerrainGrid, pads: Pad[], i: number): number | null {
  const p = pads[i]; if (!p) return null;
  const prev = pads.slice(0, i), t = prev.length ? applyPads(base, prev) : null, g = padGround(t ?? base, p.ring);
  if (!g) return null;
  if (g.max - g.min < 0.01) return Math.round(g.mean * 100) / 100;
  // tugunlar va masofalar bir marta (otmetka oralig'i bo'yicha), keyin har sinov — oddiy yig'indi
  const { h, n, s } = t ? { h: t.h, n: t.n, s: t.step } : refined(base), R = base.radius, c = base.center, kx = latK(c[1]);
  const r = p.ring.map(q => [(q[0] - c[0]) * kx, (q[1] - c[1]) * KY] as XY), G = padCells(h, n, s, R, r, p.slope, g.min, g.max);
  const net = (z: number) => { let f = 0; for (let q = 0; q < G.k.length; q++) { const h0 = h[G.k[q]], d = G.d[q], v = h0 >= z ? Math.min(h0, z + d / p.slope) : Math.max(h0, z - d / p.slope); f += v - h0; } return f; };
  let lo = g.min, hi = g.max;
  for (let k = 0; k < 30 && hi - lo > 0.002; k++) { const m = (lo + hi) / 2; if (net(m) > 0) hi = m; else lo = m; }
  return Math.round((lo + hi) / 2 * 100) / 100;
}
