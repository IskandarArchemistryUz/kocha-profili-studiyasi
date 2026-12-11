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
import { offsetEdges, type Tier } from './tiers';

export type SlantMode = 'qiya' | 'pogona' | 'tizma' | 'siniq';
export type SlantSide = number | 'avto' | 'hovli';
/** corner — ikki qoʻshni devordan pogʻona (Oslo: burchakka tushib boradi); tizma — qiya tizmali ikki nishabli tom (Krøyers Plads) */
export interface Slant { lo: number; edge: SlantSide; mode: SlantMode; corner?: boolean }
export const isSlant = (v: unknown): v is Slant => !!v && typeof v === 'object' && Number.isFinite((v as Slant).lo) && (v as Slant).lo >= 1 && ((v as Slant).edge === 'avto' || (v as Slant).edge === 'hovli' || Number.isInteger((v as Slant).edge)) && ((v as Slant).mode === 'qiya' || (v as Slant).mode === 'pogona' || (v as Slant).mode === 'tizma' || (v as Slant).mode === 'siniq');

/** Past tomon devori: 'avto' — tashqi normali janubga (−y) eng koʻp qaragan, uzunligi bilan tortilgan qirra */
export function slantEdge(r: XY[], edge: SlantSide, c?: XY | null, short = false, skip?: Set<number>): number {
  const n = r.length; if (typeof edge === 'number') return Math.max(0, Math.min(n - 1, edge));
  const lens = r.map((a, k) => Math.hypot(r[(k + 1) % n][0] - a[0], r[(k + 1) % n][1] - a[1])), lmax = Math.max(...lens);
  const s = signedArea(r) >= 0 ? 1 : -1; let best = 0, bv = -Infinity;
  let gx = 0, gy = -1;   // qarash yoʻnalishi: janub
  if (edge === 'hovli' && c) { let mx = 0, my = 0; for (const p of r) { mx += p[0] / n; my += p[1] / n; } const L = Math.hypot(c[0] - mx, c[1] - my); if (L > 1) { gx = (c[0] - mx) / L; gy = (c[1] - my) / L; } }
  for (let k = 0; k < n; k++) {
    const a = r[k], b = r[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = s * (b[1] - a[1]) / L, ny = -s * (b[0] - a[0]) / L;   // tashqi normal
    if (short && lens[k] > 0.6 * lmax) continue;
    if (skip?.has(k)) continue;   // qoʻshni seksiyaga tutash devor — past tomon boʻla olmaydi   // tizma — qisqa (torets) devor past tomon
    const v = (nx * gx + ny * gy) * Math.sqrt(L); if (v > bv) { bv = v; best = k; }
  }
  if (bv > -Infinity) return best;
  return short ? slantEdge(r, edge, c, false, skip) : skip?.size ? slantEdge(r, edge, c) : 0;   // mos qirra yoʻq — avval qisqalik, keyin tutashlik shartisiz
}
/** Burchak rejimi: past devorga qoʻshni ikki qirradan qaysi biri qarash yoʻnalishiga koʻproq qaragan */
export function slantEdge2(r: XY[], k: number, edge: SlantSide, c?: XY | null): number {
  const n = r.length, s = signedArea(r) >= 0 ? 1 : -1; let gx = 0, gy = -1;
  if (edge === 'hovli' && c) { let mx = 0, my = 0; for (const p of r) { mx += p[0] / n; my += p[1] / n; } const L = Math.hypot(c[0] - mx, c[1] - my); if (L > 1) { gx = (c[0] - mx) / L; gy = (c[1] - my) / L; } }
  const sc = (j: number) => { const a = r[j], b = r[(j + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return (s * (b[1] - a[1]) / L) * gx + (-s * (b[0] - a[0]) / L) * gy; };
  const p = (k - 1 + n) % n, q = (k + 1) % n; return sc(p) >= sc(q) ? p : q;
}
/** tizma oilasi — qiya tizmali ikki nishabli tom (tizma: bir uchdan ikkinchisiga koʻtariladi; siniq: uchlarda baland, oʻrtada bukilib pasayadi) */
export const isRidge = (m: SlantMode) => m === 'tizma' || m === 'siniq';
const edgeOf = (r: XY[], sl: Slant, c?: XY | null, skip?: Set<number>) => slantEdge(r, sl.edge, c, isRidge(sl.mode), skip);
/** Guruh (kvartal) markazi: shu bino bilan bir gen.grp dagi binolar uchlari oʻrtachasi (≥ 3 bino), aks holda null */
export function slantCenter<B extends { id: string; footprint: [number, number][]; gen?: { grp: string } }>(all: B[], b: B, toLocal: (p: [number, number]) => XY): XY | null {
  if (!b.gen) return null; const g = all.filter(o => o.gen?.grp === b.gen!.grp); if (g.length < 3) return null;
  let x = 0, y = 0, n = 0; for (const o of g) for (const p of o.footprint) { const q = toLocal(p); x += q[0]; y += q[1]; n++; }
  return n ? [x / n, y / n] : null;
}
/** 11.12: qoʻshni binoga tutash qirralar (bir chiziqda, ≥ 1 m ustma-ust) — ular past tomon boʻlmaydi, aks holda pogʻona qoʻshni devoriga uriladi */
export function slantShared(r: XY[], others: XY[][], tol = 0.4): Set<number> {
  const out = new Set<number>(), n = r.length;
  for (let k = 0; k < n; k++) {
    const a = r[k], b = r[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    for (const o of others) { let hit = false; for (let j = 0; j < o.length && !hit; j++) {
      const p = o[j], q = o[(j + 1) % o.length], dp = Math.abs((p[0] - a[0]) * -uy + (p[1] - a[1]) * ux), dq = Math.abs((q[0] - a[0]) * -uy + (q[1] - a[1]) * ux);
      if (dp > tol || dq > tol) continue;
      const tp = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy, tq = (q[0] - a[0]) * ux + (q[1] - a[1]) * uy;
      if (Math.min(L, Math.max(tp, tq)) - Math.max(0, Math.min(tp, tq)) >= 1) hit = true; }
      if (hit) { out.add(k); break; } }
  }
  return out;
}
/** Shu binoning guruhdagi (gen.grp) qoʻshnilari bilan tutash qirralari */
export function slantSharedOf<B extends { id: string; footprint: [number, number][]; gen?: { grp: string } }>(all: B[], b: B, toLocal: (p: [number, number]) => XY): Set<number> {
  const r = b.footprint.map(toLocal), xs = r.map(p => p[0]), ys = r.map(p => p[1]), x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const oth = all.filter(o => o !== b && (!b.gen || o.gen?.grp === b.gen.grp)).map(o => o.footprint.map(toLocal)).filter(o => o.some(p => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1));
  return slantShared(r, oth);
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

/** Botiq (masalan, L — burchak seksiya) dogʻmi */
const reflex = (r: XY[], i: number) => { const m = r.length, s = signedArea(r) >= 0 ? 1 : -1, a = r[(i - 1 + m) % m], b = r[i], q = r[(i + 1) % m]; return s * ((b[0] - a[0]) * (q[1] - b[1]) - (b[1] - a[1]) * (q[0] - b[0])) < -1e-6; };
export function isConcave(r: XY[]): boolean {
  const m = r.length, s = signedArea(r) >= 0 ? 1 : -1;
  for (let i = 0; i < m; i++) { const a = r[(i - 1 + m) % m], b = r[i], q = r[(i + 1) % m]; if (s * ((b[0] - a[0]) * (q[1] - b[1]) - (b[1] - a[1]) * (q[0] - b[0])) < -1e-6) return true; }
  return false;
}
/**
 * 11.12: past devorlar toʻplami. Asosiy qirra (slantEdge) + qarash yoʻnalishiga (hovli/janub) qaragan boshqa qirralar:
 * botiq dogʻda (burchak L seksiya) — ikkala ichki devor (choki — burchak bissektrisasi boʻylab), qavariqda — faqat deyarli parallel
 * qirralar; «Burchak» — qoʻshni qirra ham. d — bitta qadam (hamma devorda bir xil — choklar toʻgʻri tutashsin).
 */
export function slantLow(r: XY[], floors: number, sl: Slant, c?: XY | null, skip?: Set<number>): { K: number[]; d: number; lo: number } | null {
  const lo = Math.max(1, Math.min(floors - 1, Math.round(sl.lo))), k = edgeOf(r, sl, c, skip), n = r.length;
  if (floors - lo < 1) return null;
  const cc = isConcave(r), K = [k];
  if (typeof sl.edge !== 'number' && !isRidge(sl.mode)) {
    const s = signedArea(r) >= 0 ? 1 : -1; let gx = 0, gy = -1; const cx = r.reduce((t, p) => t + p[0], 0) / n, cy = r.reduce((t, p) => t + p[1], 0) / n;
    if (sl.edge === 'hovli' && c) { let mx = 0, my = 0; for (const p of r) { mx += p[0] / n; my += p[1] / n; } const L = Math.hypot(c[0] - mx, c[1] - my); if (L > 1) { gx = (c[0] - mx) / L; gy = (c[1] - my) / L; } }
    for (let j = 0; j < n; j++) {
      if (j === k || skip?.has(j)) continue;
      const a = r[j], b = r[(j + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) continue;
      const v = (s * (b[1] - a[1]) / L) * gx + (-s * (b[0] - a[0]) / L) * gy;
      // botiq dogʻda — faqat ichki (botiq) burchakka tutash devorlar: qanot uchlari qoʻshni seksiyaga ulanadi
      const side = ((a[0] + b[0]) / 2 - cx) * gx + ((a[1] + b[1]) / 2 - cy) * gy;   // devor dogʻning qarash tomonidagi yarmida boʻlsin (koʻcha tomondagi oʻyiq emas)
      if (cc ? v >= 0.3 && side > 0 && (reflex(r, j) || reflex(r, (j + 1) % n)) : v >= 0.75) K.push(j);
    }
  }
  if (sl.corner && !isRidge(sl.mode) && !cc && n >= 4) { let k2 = slantEdge2(r, k, sl.edge, c); if (skip?.has(k2)) { const o = k2 === (k + 1) % n ? (k - 1 + n) % n : (k + 1) % n; k2 = skip.has(o) ? -1 : o; } if (k2 >= 0 && !K.includes(k2)) K.push(k2); }
  const cf = sl.corner && !cc ? 0.5 : 1, D = Math.min(...K.map(j => slantDepth(r, j).D)), d = Math.min(12, cf * slantStep(D, floors, lo));
  return d < 0.5 ? null : { K, d, lo };
}

/** Cheginishlar roʻyxati: lo+1 … floors qavatlarning har biri past devor(lar)dan yana d m ichkarida */
export function slantTiers(r: XY[], floors: number, sl: Slant, c?: XY | null, skip?: Set<number>): Tier[] {
  if (sl.mode === 'siniq' || (sl.mode === 'tizma' && isConcave(r))) return [];   // siniq — profili ikki tomonlama, cheginish bilan ifodalanmaydi (PROTOTIP: TEP toʻliq qavatlar)   // burchak seksiya tizmada — toʻliq balandlik, oʻz tomi (dominanta)
  const L = slantLow(r, floors, sl, c, skip); if (!L) return [];
  const out: Tier[] = [], d = Math.round(L.d * 100) / 100;
  for (let f = L.lo + 1; f <= floors; f++) out.push({ from: f, inset: d, edge: L.K[0], ...(L.K.length > 1 ? { ex: L.K.slice(1) } : {}), ...(f > L.lo + 1 ? { chain: true } : {}) });
  return out;
}

/**
 * Qiya rejim uchun pona (qopqoq): har pogʻona tasmasi ustida — past devor(lar) chizigʻidan keyingi pogʻona chizigʻigacha qiya tekislik.
 * Halqalar ketma-ket siljitiladi (uchlar soni saqlanadi), shuning uchun botiq dogʻda ham (burchak L) va ikki devorli burchakda
 * qiyaliklar chokda (bissektrisa) aniq tutashadi. Yon devorlar — faqat bitta qoʻshni qirrasi past boʻlgan uchlarda.
 * z — mutlaq (zAt(f) — f-qavat tepasi). Natija: tris — tom yuzasi, walls — yon uchburchaklar; [x, y, z] mahalliy koordinatada.
 */
export function slantWedge(r: XY[], floors: number, sl: Slant, zAt: (f: number) => number, c?: XY | null, skip?: Set<number>): { tris: number[]; walls: number[] } | null {
  if (isRidge(sl.mode)) return null;
  const L = slantLow(r, floors, sl, c, skip); if (!L) return null;
  const flip = signedArea(r) < 0, C = flip ? [...r].reverse() : r, n = C.length, mp = (k: number) => flip ? (n - 2 - k + n) % n : k;
  const E = new Set(L.K.map(mp)), off = C.map((_, k) => (E.has(k) ? L.d : 0)), steps = floors - L.lo;
  const rings: XY[][] = [C];
  for (let i = 0; i < steps; i++) { const nx = offsetEdges(rings[i], off); if (!nx || nx.length !== n) break; rings.push(nx); }
  if (rings.length < 2) return null;
  const tris: number[] = [], walls: number[] = [];
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i], B = rings[i + 1], za = zAt(L.lo + i), zb = zAt(L.lo + i + 1);
    for (const j of E) { const j1 = (j + 1) % n; tris.push(A[j][0], A[j][1], za, A[j1][0], A[j1][1], za, B[j1][0], B[j1][1], zb, A[j][0], A[j][1], za, B[j1][0], B[j1][1], zb, B[j][0], B[j][1], zb); }
    for (let j = 0; j < n; j++) {
      const pl = E.has((j - 1 + n) % n), nl = E.has(j); if (pl === nl) continue;
      if (Math.hypot(A[j][0] - B[j][0], A[j][1] - B[j][1]) < 1e-3) continue;
      walls.push(A[j][0], A[j][1], za, B[j][0], B[j][1], za, B[j][0], B[j][1], zb);
    }
  }
  return { tris, walls };
}

/**
 * Qiya tizma (Krøyers Plads): past torets devordan qarama-qarshi tomonga karniz chizigʻi lo-qavatdan top qavatgacha koʻtariladi,
 * ustida ikki nishabli tom — tizma ham qiya. Faqat qavariq dogʻ. z0 — lo qavat tepasi, z1 — top qavat tepasi (mutlaq).
 * Natija: roof — tom yuzasi (2 tekislik), walls — lo dan yuqoridagi devorlar (frontonlar bilan), ridge — tizma balandligi.
 */
export function slantRidge(r: XY[], floors: number, sl: Slant, zAt: (f: number) => number, c?: XY | null, deg = 40, skip?: Set<number>, modW = 3.3): { roof: number[]; walls: number[]; z0: number; bands: number[] } | null {
  const lo = Math.max(1, Math.min(floors - 1, Math.round(sl.lo))), k = edgeOf(r, sl, c, skip), dp = slantDepth(r, k), m = r.length;
  if (isConcave(r)) return null;
  const X = (p: XY) => (p[0] - dp.a[0]) * dp.nx + (p[1] - dp.a[1]) * dp.ny, V = (p: XY) => (p[0] - dp.a[0]) * dp.ny - (p[1] - dp.a[1]) * dp.nx;
  const vs = r.map(V), v0 = Math.min(...vs), v1 = Math.max(...vs), vm = (v0 + v1) / 2, hw = (v1 - v0) / 2, R = Math.min(6, hw * Math.tan(deg * Math.PI / 180));
  const z0 = zAt(lo), z1 = zAt(floors), D = dp.D || 1;
  // karniz profili (X boʻyicha siniq chiziq): tizma — past uchdan baland uchga; siniq — uchlarda baland, 45 % da bukilib past (Krøyers Plads)
  const prof: [number, number][] = sl.mode === 'siniq' ? [[0, z1], [0.45 * D, z0], [D, z1]] : [[0, z0], [D, z1]];
  const eave = (x: number) => { const t = Math.max(0, Math.min(D, x)); for (let i = 0; i + 1 < prof.length; i++) { const [xa, za] = prof[i], [xb, zb] = prof[i + 1]; if (t <= xb + 1e-9) return za + (zb - za) * (t - xa) / (xb - xa || 1); } return prof[prof.length - 1][1]; };
  const Z = (p: XY) => eave(X(p)) + R * (1 - Math.min(1, Math.abs(V(p) - vm) / (hw || 1)));
  const cut = (P: XY[], f: (p: XY) => number): XY[] => { const o: XY[] = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], fp = f(p), fq = f(q); if (fp >= 0) o.push(p); if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
  const bps = prof.slice(1, -1).map(q => q[0]), roof: number[] = [], walls: number[] = [];
  const xs = [-Infinity, ...bps, Infinity];
  for (let i = 0; i + 1 < xs.length; i++) {
    let S = r; if (xs[i] > -Infinity) S = cut(S, p => X(p) - xs[i]); if (xs[i + 1] < Infinity) S = cut(S, p => xs[i + 1] - X(p)); if (S.length < 3) continue;
    for (const P of [cut(S, p => V(p) - vm), cut(S, p => vm - V(p))]) for (let j = 1; j < P.length - 1; j++) for (const q of [P[0], P[j], P[j + 1]]) roof.push(q[0], q[1], Z(q));
  }
  // devorlar: tizma chizigʻi va bukilish chiziqlari kesishgan joylarda qoʻshimcha uch
  const ring: XY[] = [];
  for (let i = 0; i < m; i++) {
    const a = r[i], b = r[(i + 1) % m]; ring.push(a); const ts: number[] = [];
    const fa = V(a) - vm, fb = V(b) - vm; if ((fa > 0) !== (fb > 0) && Math.abs(fa - fb) > 1e-9) ts.push(fa / (fa - fb));
    for (const x of bps) { const ga = X(a) - x, gb = X(b) - x; if ((ga > 0) !== (gb > 0) && Math.abs(ga - gb) > 1e-9) ts.push(ga / (ga - gb)); }
    for (const t of ts.sort((u, w) => u - w)) ring.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  // 11.12 (egasi: «oynalarni kesib yuboryapti»): devorning lo dan yuqori qismida ham derazali qavat tasmalari — faqat karniz ostiga
  // toʻliq sigʻadigan qavat va butun deraza modullari (modW toʻri, fasad teksturasi bilan bir xil) — deraza qiyalik bilan kesilmaydi
  const bands: number[] = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], hp = Z(p), hq = Z(q); walls.push(p[0], p[1], z0, q[0], q[1], z0, q[0], q[1], hq, p[0], p[1], z0, q[0], q[1], hq, p[0], p[1], hp);
    const dx = q[0] - p[0], dy = q[1] - p[1]; if (Math.hypot(dx, dy) < 1) continue;
    const useX = Math.abs(dx) > Math.abs(dy), ua = useX ? p[0] : p[1], ub = useX ? q[0] : q[1];
    for (let f = lo; f < floors; f++) {
      const za = zAt(f), zb = zAt(f + 1); let t0 = 0, t1 = 1;
      if (hp < zb - 1e-3 && hq < zb - 1e-3) continue;
      if (hp < zb - 1e-3 || hq < zb - 1e-3) { const ts = (zb - hp) / (hq - hp); if (hq > hp) t0 = ts; else t1 = ts; }
      // kesilgan uchni butun modulgacha ichkariga
      const uOf = (t: number) => ua + (ub - ua) * t, tOf = (u: number) => (u - ua) / (ub - ua), sg = Math.sign(ub - ua) || 1;
      if (t0 > 0) { const u = uOf(t0); t0 = tOf(sg > 0 ? Math.ceil(u / modW - 1e-6) * modW : Math.floor(u / modW + 1e-6) * modW); }
      if (t1 < 1) { const u = uOf(t1); t1 = tOf(sg > 0 ? Math.floor(u / modW + 1e-6) * modW : Math.ceil(u / modW - 1e-6) * modW); }
      if (t1 - t0 < 1e-3) continue;
      bands.push(p[0] + dx * t0, p[1] + dy * t0, p[0] + dx * t1, p[1] + dy * t1, za, zb);
    }
  }
  return { roof, walls, z0, bands };
}

/**
 * 11.12: qiya tizma qatorda — tutash seksiyalar choklarda bir balandlikda uchrashsin (aks holda katta yalangʻoch fronton devorlari).
 * Burchak (botiq) seksiya — dominanta (toʻliq balandlik). Unga tutash seksiya burchak tomonda baland, narigi uchida past;
 * keyingisi shu past uchdan boshlab koʻtariladi va h.k. (Λ/V navbatma-navbat). Natija: bino id → past torets qirra raqami.
 */
export function tizmaPlan<B extends { id: string; footprint: [number, number][] }>(cand: B[], toLocal: (p: [number, number]) => XY): Map<string, number> {
  const R = new Map(cand.map(b => [b.id, b.footprint.map(toLocal)] as const)), ids = cand.map(b => b.id), out = new Map<string, number>();
  // tutashlik: (a, qirra a) — (b, qirra b)
  const adj = new Map<string, { o: string; ka: number; kb: number }[]>(ids.map(i => [i, []]));
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const ra = R.get(ids[i])!, rb = R.get(ids[j])!, sa = slantShared(ra, [rb]); if (!sa.size) continue;
    const sb = slantShared(rb, [ra]); if (!sb.size) continue;
    adj.get(ids[i])!.push({ o: ids[j], ka: [...sa][0], kb: [...sb][0] }); adj.get(ids[j])!.push({ o: ids[i], ka: [...sb][0], kb: [...sa][0] });
  }
  const mid = (r: XY[], k: number): XY => { const a = r[k], b = r[(k + 1) % r.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const opp = (r: XY[], k: number) => { const m = mid(r, k), n = r.length, lens = r.map((a, j) => Math.hypot(r[(j + 1) % n][0] - a[0], r[(j + 1) % n][1] - a[1])), lmax = Math.max(...lens); let best = (k + 2) % n, bd = -1; for (let j = 0; j < n; j++) { if (j === k || lens[j] > 0.6 * lmax) continue; const q = mid(r, j), dd = Math.hypot(q[0] - m[0], q[1] - m[1]); if (dd > bd) { bd = dd; best = j; } } return best; };
  const high = new Map<string, number>();   // baland uch qirrasi
  const queue: string[] = [];
  for (const id of ids) if (isConcave(R.get(id)!)) { out.set(id, -1); queue.push(id); }   // burchak — dominanta
  const visit = (start: string[]) => {
    while (start.length) {
      const id = start.shift()!, lowK = out.get(id)!, conc = lowK === -1;
      for (const e of adj.get(id)!) {
        if (out.has(e.o)) continue; const ro = R.get(e.o)!;
        if (isConcave(ro)) { out.set(e.o, -1); start.push(e.o); continue; }
        // bu chok: id tomonida baland (burchak yoki baland uch) — qoʻshni ham shu yerda baland; past chok — qoʻshni ham past
        const hiHere = conc || high.get(id) === e.ka;
        if (hiHere) { high.set(e.o, e.kb); out.set(e.o, opp(ro, e.kb)); } else { out.set(e.o, e.kb); high.set(e.o, opp(ro, e.kb)); }
        start.push(e.o);
      }
    }
  };
  visit(queue);
  for (const id of ids) if (!out.has(id)) { const r = R.get(id)!, k = slantEdge(r, 'avto', null, true); out.set(id, k); high.set(id, opp(r, k)); visit([id]); }
  for (const [id, k] of [...out]) if (k === -1) out.delete(id);
  return out;
}
