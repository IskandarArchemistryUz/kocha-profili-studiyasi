/**
 * Qiya kesilgan (diagonal) hajm — 10.12 PROTOTIP (egasi: «diagonallik Planimetric'da ham bor, Kopengagenda koʻp»).
 * Binoning tepasi bir devordan (past tomon) qarama-qarshi tomonga qavatma-qavat koʻtariladi: 8 House, Nordhavn, Carlsberg Byen.
 *  - lo — past tomondagi qavatlar soni; floors — baland tomon (binoning oʻz qavatlari);
 *  - edge — past tomon devori (dogʻ qirrasi raqami); 'avto' — tashqi normali eng koʻp janubga qaragan qirra;
 *    'hovli' — guruh (kvartal) markaziga qaragan qirra: har qanot hovli tomonda past — janubiy qanot hovliga soya tashlamaydi,
 *    hovliga osmon koʻproq ochiladi (8 House mantigʻi). Guruh boʻlmasa — 'avto';
 *  - mode: 'qiya' — silliq qiya tekislik (tom yuzasi), 'pogona' — har qavatda terrasa (yashil yoki foydalaniladigan).
 * Hisob (TEP, kvartiralar, fasad narxi) — oddiy cheginishlar (tiers) orqali: har qavat past devordan d m ichkariga suriladi
 * (chain — oldingi pogʻonaning oʻsha devoridan). Qiya rejimda sahna pogʻonalar ustiga qiya qopqoq (pona) chizadi.
 */
import type { XY } from './geo';
import { signedArea } from './geo';
import type { Tier } from './tiers';

export type SlantMode = 'qiya' | 'pogona' | 'tizma';
export type SlantSide = number | 'avto' | 'hovli';
/** corner — ikki qoʻshni devordan pogʻona (Oslo: burchakka tushib boradi); tizma — qiya tizmali ikki nishabli tom (Krøyers Plads) */
export interface Slant { lo: number; edge: SlantSide; mode: SlantMode; corner?: boolean }
export const isSlant = (v: unknown): v is Slant => !!v && typeof v === 'object' && Number.isFinite((v as Slant).lo) && (v as Slant).lo >= 1 && ((v as Slant).edge === 'avto' || (v as Slant).edge === 'hovli' || Number.isInteger((v as Slant).edge)) && ((v as Slant).mode === 'qiya' || (v as Slant).mode === 'pogona' || (v as Slant).mode === 'tizma');

/** Past tomon devori: 'avto' — tashqi normali janubga (−y) eng koʻp qaragan, uzunligi bilan tortilgan qirra */
export function slantEdge(r: XY[], edge: SlantSide, c?: XY | null, short = false): number {
  const n = r.length; if (typeof edge === 'number') return Math.max(0, Math.min(n - 1, edge));
  const lens = r.map((a, k) => Math.hypot(r[(k + 1) % n][0] - a[0], r[(k + 1) % n][1] - a[1])), lmax = Math.max(...lens);
  const s = signedArea(r) >= 0 ? 1 : -1; let best = 0, bv = -Infinity;
  let gx = 0, gy = -1;   // qarash yoʻnalishi: janub
  if (edge === 'hovli' && c) { let mx = 0, my = 0; for (const p of r) { mx += p[0] / n; my += p[1] / n; } const L = Math.hypot(c[0] - mx, c[1] - my); if (L > 1) { gx = (c[0] - mx) / L; gy = (c[1] - my) / L; } }
  for (let k = 0; k < n; k++) {
    const a = r[k], b = r[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = s * (b[1] - a[1]) / L, ny = -s * (b[0] - a[0]) / L;   // tashqi normal
    if (short && lens[k] > 0.6 * lmax) continue;   // tizma — qisqa (torets) devor past tomon
    const v = (nx * gx + ny * gy) * Math.sqrt(L); if (v > bv) { bv = v; best = k; }
  }
  return bv === -Infinity ? slantEdge(r, edge, c) : best;
}
/** Burchak rejimi: past devorga qoʻshni ikki qirradan qaysi biri qarash yoʻnalishiga koʻproq qaragan */
export function slantEdge2(r: XY[], k: number, edge: SlantSide, c?: XY | null): number {
  const n = r.length, s = signedArea(r) >= 0 ? 1 : -1; let gx = 0, gy = -1;
  if (edge === 'hovli' && c) { let mx = 0, my = 0; for (const p of r) { mx += p[0] / n; my += p[1] / n; } const L = Math.hypot(c[0] - mx, c[1] - my); if (L > 1) { gx = (c[0] - mx) / L; gy = (c[1] - my) / L; } }
  const sc = (j: number) => { const a = r[j], b = r[(j + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return (s * (b[1] - a[1]) / L) * gx + (-s * (b[0] - a[0]) / L) * gy; };
  const p = (k - 1 + n) % n, q = (k + 1) % n; return sc(p) >= sc(q) ? p : q;
}
const edgeOf = (r: XY[], sl: Slant, c?: XY | null) => slantEdge(r, sl.edge, c, sl.mode === 'tizma');
/** Guruh (kvartal) markazi: shu bino bilan bir gen.grp dagi binolar uchlari oʻrtachasi (≥ 3 bino), aks holda null */
export function slantCenter<B extends { id: string; footprint: [number, number][]; gen?: { grp: string } }>(all: B[], b: B, toLocal: (p: [number, number]) => XY): XY | null {
  if (!b.gen) return null; const g = all.filter(o => o.gen?.grp === b.gen!.grp); if (g.length < 3) return null;
  let x = 0, y = 0, n = 0; for (const o of g) for (const p of o.footprint) { const q = toLocal(p); x += q[0]; y += q[1]; n++; }
  return n ? [x / n, y / n] : null;
}
/** Qirradan ichkariga masofa (har uch uchun) va eng kattasi — binoning past devordan chuqurligi */
export function slantDepth(r: XY[], k: number): { d: number[]; D: number; nx: number; ny: number; a: XY } {
  const n = r.length, s = signedArea(r) >= 0 ? 1 : -1, a = r[k], b = r[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = -s * -(b[1] - a[1]) / L, ny = -s * (b[0] - a[0]) / L;   // ichki normal
  const d = r.map(p => Math.max(0, (p[0] - a[0]) * -nx + (p[1] - a[1]) * -ny));
  return { d, D: Math.max(...d), nx: -nx, ny: -ny, a };
}
/** Pogʻonalar qadami, m: top qavat ham kamida bitta qadam enida qoladi */
export function slantStep(D: number, floors: number, lo: number): number { return D / (Math.max(1, floors - lo) + 1); }

/** Cheginishlar roʻyxati: lo+1 … floors qavatlarning har biri past devordan yana d m ichkarida */
export function slantTiers(r: XY[], floors: number, sl: Slant, c?: XY | null): Tier[] {
  const lo = Math.max(1, Math.min(floors - 1, Math.round(sl.lo))), k = edgeOf(r, sl, c), { D } = slantDepth(r, k);
  // burchak: ikki devordan teng qadam (har biri oʻz chuqurligiga moslangan)
  const k2 = sl.corner && sl.mode !== 'tizma' && r.length >= 4 ? slantEdge2(r, k, sl.edge, c) : -1, D2 = k2 >= 0 ? slantDepth(r, k2).D : 0;
  const cf = k2 >= 0 ? 0.5 : 1, d = Math.min(12, slantStep(D, floors, lo) * cf), d2 = k2 >= 0 ? Math.min(12, slantStep(D2, floors, lo) * cf) : 0;
  if (floors - lo < 1 || d < 0.5) return [];
  const out: Tier[] = [];
  for (let f = lo + 1; f <= floors; f++) out.push({ from: f, inset: Math.round(d * 100) / 100, edge: k, ...(k2 >= 0 ? { edge2: k2, inset2: Math.round(d2 * 100) / 100 } : {}), ...(f > lo + 1 ? { chain: true } : {}) });
  return out;
}

/**
 * Qiya rejim uchun pona (qopqoq): past devordagi lo-qavat tepasidan top qavat boshlanadigan chiziqqacha qiya tekislik
 * va yon devorlar. Faqat qavariq dogʻ (aks holda null — pogʻonalar qoladi). z — mutlaq balandlik (zAt(f) — f-qavat tepasi).
 * Natija: tris — tom yuzasi, walls — yon devorlar; [x, y, z] mahalliy koordinatada.
 */
export function slantWedge(r: XY[], floors: number, sl: Slant, zAt: (f: number) => number, c?: XY | null): { tris: number[]; walls: number[] } | null {
  const lo = Math.max(1, Math.min(floors - 1, Math.round(sl.lo))), k = edgeOf(r, sl, c), dp = slantDepth(r, k), n = floors - lo;
  if (n < 1 || sl.corner || sl.mode === 'tizma') return null;
  const d = Math.min(12, slantStep(dp.D, floors, lo)), xmax = n * d;
  // qavariqlik
  const m = r.length, s = signedArea(r) >= 0 ? 1 : -1;
  for (let i = 0; i < m; i++) { const a = r[(i - 1 + m) % m], b = r[i], c = r[(i + 1) % m]; if (s * ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < -1e-6) return null; }
  const X = (p: XY) => (p[0] - dp.a[0]) * dp.nx + (p[1] - dp.a[1]) * dp.ny;   // past devordan masofa (ichkariga +)
  const Hx = (x: number) => { const t = Math.max(0, Math.min(n, x / d)), i = Math.min(n - 1, Math.floor(t)), f = t - i; return zAt(lo + i) * (1 - f) + zAt(lo + i + 1) * f; };
  const z0 = zAt(lo), tris: number[] = [], walls: number[] = [];
  // yuza: past devordan xmax gacha boʻlgan qism, har qadam tasmasi alohida (tasma ichida tekis)
  const clip = (poly: XY[], x0: number, x1: number): XY[] => {
    const cut = (P: XY[], f: (p: XY) => number): XY[] => { const o: XY[] = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], fp = f(p), fq = f(q); if (fp >= 0) o.push(p); if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
    return cut(cut(poly, p => X(p) - x0), p => x1 - X(p));
  };
  for (let i = 0; i < n; i++) {
    const P = clip(r, i * d, (i + 1) * d); if (P.length < 3) continue;
    for (let j = 1; j < P.length - 1; j++) for (const q of [P[0], P[j], P[j + 1]]) tris.push(q[0], q[1], Hx(X(q)));
  }
  // yon devorlar: har qirra boʻylab, qadam chegaralarida boʻlinib (tasma ichida — tekis toʻrtburchak)
  for (let i = 0; i < m; i++) {
    const a = r[i], b = r[(i + 1) % m], xa = X(a), xb = X(b), pts: [XY, number][] = [[a, xa]];
    const lo2 = Math.min(xa, xb), hi2 = Math.max(xa, xb);
    for (let j = 1; j <= n; j++) { const x = j * d; if (x > lo2 + 1e-6 && x < hi2 - 1e-6) { const t = (x - xa) / (xb - xa); pts.push([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], x]); } }
    pts.push([b, xb]); pts.sort((u, v) => (xb >= xa ? u[1] - v[1] : v[1] - u[1]));
    for (let j = 0; j < pts.length - 1; j++) {
      const [p, xp] = pts[j], [q, xq] = pts[j + 1]; if (Math.min(xp, xq) >= xmax - 1e-6) continue;
      const hp = Hx(xp) - z0, hq = Hx(xq) - z0; if (hp < 0.01 && hq < 0.01) continue;
      walls.push(p[0], p[1], z0, q[0], q[1], z0, q[0], q[1], z0 + hq, p[0], p[1], z0, q[0], q[1], z0 + hq, p[0], p[1], z0 + hp);
    }
  }
  return { tris, walls };
}

/**
 * Qiya tizma (Krøyers Plads): past torets devordan qarama-qarshi tomonga karniz chizigʻi lo-qavatdan top qavatgacha koʻtariladi,
 * ustida ikki nishabli tom — tizma ham qiya. Faqat qavariq dogʻ. z0 — lo qavat tepasi, z1 — top qavat tepasi (mutlaq).
 * Natija: roof — tom yuzasi (2 tekislik), walls — lo dan yuqoridagi devorlar (frontonlar bilan), ridge — tizma balandligi.
 */
export function slantRidge(r: XY[], floors: number, sl: Slant, zAt: (f: number) => number, c?: XY | null, deg = 40): { roof: number[]; walls: number[]; z0: number } | null {
  const lo = Math.max(1, Math.min(floors - 1, Math.round(sl.lo))), k = edgeOf(r, sl, c), dp = slantDepth(r, k), m = r.length, s = signedArea(r) >= 0 ? 1 : -1;
  for (let i = 0; i < m; i++) { const a = r[(i - 1 + m) % m], b = r[i], q = r[(i + 1) % m]; if (s * ((b[0] - a[0]) * (q[1] - b[1]) - (b[1] - a[1]) * (q[0] - b[0])) < -1e-6) return null; }
  const X = (p: XY) => (p[0] - dp.a[0]) * dp.nx + (p[1] - dp.a[1]) * dp.ny, V = (p: XY) => (p[0] - dp.a[0]) * dp.ny - (p[1] - dp.a[1]) * dp.nx;
  const vs = r.map(V), v0 = Math.min(...vs), v1 = Math.max(...vs), vm = (v0 + v1) / 2, hw = (v1 - v0) / 2, R = Math.min(6, hw * Math.tan(deg * Math.PI / 180));
  const z0 = zAt(lo), z1 = zAt(floors), D = dp.D || 1;
  const Z = (p: XY) => z0 + (z1 - z0) * Math.max(0, Math.min(1, X(p) / D)) + R * (1 - Math.min(1, Math.abs(V(p) - vm) / (hw || 1)));
  // dogʻni tizma chizigʻida boʻlish (har yarmi — bitta tekislik)
  const cut = (P: XY[], f: (p: XY) => number): XY[] => { const o: XY[] = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], fp = f(p), fq = f(q); if (fp >= 0) o.push(p); if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
  const roof: number[] = [], walls: number[] = [];
  for (const P of [cut(r, p => V(p) - vm), cut(r, p => vm - V(p))]) for (let j = 1; j < P.length - 1; j++) for (const q of [P[0], P[j], P[j + 1]]) roof.push(q[0], q[1], Z(q));
  // devorlar: tizma kesishgan qirralarda qoʻshimcha nuqta (fronton choʻqqisi)
  const ring: XY[] = []; for (let i = 0; i < m; i++) { const a = r[i], b = r[(i + 1) % m], fa = V(a) - vm, fb = V(b) - vm; ring.push(a); if ((fa > 0) !== (fb > 0) && Math.abs(fa - fb) > 1e-9) { const t = fa / (fa - fb); ring.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], hp = Z(p), hq = Z(q); walls.push(p[0], p[1], z0, q[0], q[1], z0, q[0], q[1], hq, p[0], p[1], z0, q[0], q[1], hq, p[0], p[1], hp); }
  return { roof, walls, z0 };
}
