/**
 * Kvartira ichki rejasi (31.10): kvartira konturi xonalarga boʻlinadi — prixojaya, umumiy xona (oshxona-mehmonxona), xoll,
 * yotoqlar, master-blok (yotoq + oʻz sanuzeli + garderob), hoʻl xonalar tasmasi. Qoidalar — loyiha hujjati
 * «kvartira-reja-qoidalari» (Strelka katalogi 21–28-boblar; SP 54.13330.2022 5.6, 5.11, 7.20; egasi qarorlari 30.10).
 *
 * Mahalliy koordinatalar: u — fasad boʻylab (0…W), v — fasaddan ichkariga (0 — derazalar, D — koridor devori, kirish eshigi).
 * Shablonlar: bitta fasadli toʻrtburchak; orqa burchagi kemtik (L shakl, zina / koridor burchagi); eshik umumiy xonadan
 * uzoqda (dahliz eshik yonida, yoʻlak orqali); yon devordan kiriladigan 1 xonali; ikki fasadli (skvoznoy).
 * Kirish eshigi doim koridor bilan umumiy kesmada (doorLen), ichki eshiklar qoʻshni devordan ≥ 0,15 m (DOOR_GAP).
 * Mos kelmasa — null (eski sxema chiziladi): masalan, eshigi kemtik qirrasidagi katta burchak kvartirasi.
 */
import { onPN, pnUA, withPN } from './plannorm';
import { repairLocal } from './aptrepair';
import { area, signedArea, obb2, type XY } from './geo';
import polygonClipping, { type Polygon } from 'polygon-clipping';
import { splitAtReflex } from './roof';
import type { RuleApt, FacadeMod, InnerOv } from './sectionplan';

export type InKind = 'umumiy' | 'xona' | 'oshxona' | 'yotoq' | 'master' | 'prixojaya' | 'xoll' | 'sanuzel' | 'vanna' | 'hx' | 'garderob' | 'kir';
export interface InRoom { ring: XY[]; kind: InKind; area: number; wet: boolean; /** mahalliy reja tartibi (tur tahriri uchun) */ li?: number }
/** eshik: h — ilgak, a — yopiq tabaqa uchi (devor boʻylab), n — ochilish yoʻnalishi (birlik), w — eni; slide — surma */
export interface InDoor { kind: 'swing' | 'slide' | 'entry'; h: XY; a: XY; n: XY; w: number }
export interface AptInterior {
  rooms: InRoom[];
  /** ichki devor boʻlaklari (0,1 m) — uchlari yopiq burchak uchun uzaytirilgan */
  walls: [XY, XY][];
  doors: InDoor[];
  /** kirish eshigi oʻrtasi (koridor devorida) */
  entry: XY;
  /** oshxona qatori (umumiy xonada punktir) */
  kitchen?: [XY, XY];
  master: boolean;
  /** 01.11: kvartira xonalar soniga reja sigʻmadi — shuncha xonali reja (k − 1 …) chizildi */
  kFit?: number;
  /** 01.11: oddiy «ustunli» zaxira reja (asosiy shablonlar mos kelmadi) */
  simple?: boolean;
  /** 3.11: meʼyoriy tekshiruv buzilishlari (normViol) — boʻsh / yoʻq boʻlsa mos */
  norm?: string[];
  /** mebel (31.10): halqa — orqa qirrasi devorga tegadi (0→1), k — turi */
  furn?: Furn[];
  /** 31.10: sudraladigan ichki devorlar (albom muharriri) */
  handles?: WallHandle[];
  /** 31.10: suriladigan eshiklar */
  doorHandles?: DoorHandle[];
}
/** Eshik tutqichi: key — [devor, kesma]; o — devor boshi (dunyo), t — devor yoʻnalishi; s — joriy boshi, w — eni, len — devor uzunligi */
export interface DoorHandle { key: [number, number]; o: XY; t: XY; s: number; w: number; len: number; side: number; hinge: number }
/** Sudraladigan devor: key — mv yozuvi (asl koordinata bilan), p–q — dunyoda, n — +d yoʻnalishi; min/max — ruxsat etilgan siljish (joriy holatdan), snap — tortiladigan qiymatlar (joriy holatdan siljish), bad — deraza ichiga tushadigan oraliqlar */
export interface WallHandle { key: [number, number, number, number]; d0: number; p: XY; q: XY; n: XY; min: number; max: number; snap: number[]; bad: [number, number][]; gapA: number; gapB: number }
export type FurnKind = 'bed' | 'bed1' | 'sofa' | 'table' | 'tub' | 'shower' | 'wc' | 'sink' | 'washer' | 'shelf' | 'counter' | 'wardrobe';
export interface Furn { k: FurnKind; ring: XY[] }

export const IN_LABEL: Record<InKind, string> = { umumiy: 'oshxona-mehmonxona', xona: 'xona', oshxona: 'oshxona', yotoq: 'yotoqxona', master: 'asosiy yotoqxona', prixojaya: 'dahliz', xoll: 'yoʻlak', sanuzel: 'sanitariya xonasi', vanna: 'vannaxona', hx: 'h/x', garderob: 'kiyimxona', kir: 'kir yuvish xonasi' };
const WET: InKind[] = ['sanuzel', 'vanna', 'hx', 'kir'];
const T = 0.1;   // ichki devor qalinligi

type Cut = { k: 'door' | 'open' | 'slide'; s: number; w: number; side?: 1 | -1; hinge?: 0 | 1 };
/** orqa burchakdagi kemtik (zina / koridor burchagi): u boʻyicha [W − w, W] (R) yoki [0, w] (L), v boʻyicha [Dn, D] */
export interface Notch { side: 'L' | 'R'; w: number; Dn: number }
interface Local { rooms: { r: [number, number, number, number]; kind: InKind; poly?: XY[] }[]; walls: { a: XY; b: XY; cuts: Cut[] }[]; entry: [number, number]; kitchen?: [XY, XY]; master: boolean }

/** Kvartiraning fasad tizimi: U — fasad yoʻnalishi, N — ichkariga; O — (0,0) nuqta; W, D */
function frameOf(a: RuleApt, mods: FacadeMod[]): { O: XY; U: XY; N: XY; W: number; D: number; ring: XY[]; notch?: Notch; clip?: boolean; deep?: number } | null {
  const ms = a.mods.map(i => mods[i]).filter(Boolean);
  if (!ms.length) return null;
  // eng uzun bir yoʻnalishli fasad guruhi
  const groups: { U: XY; len: number; m: FacadeMod[] }[] = [];
  for (const m of ms) {
    const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy); if (l < 0.3) continue;
    const U: XY = [dx / l, dy / l], g = groups.find(q => q.U[0] * U[0] + q.U[1] * U[1] > 0.995);
    if (g) { g.len += l; g.m.push(m); } else groups.push({ U, len: l, m: [m] });
  }
  if (!groups.length) return null;
  // asosiy fasad: kirish eshigi qarshi tomonda (koridor devorida) boʻlgan eng uzun fasad guruhi; qolganlari — qoʻshimcha derazalar
  const c = a.ring.reduce((s, p) => [s[0] + p[0] / a.ring.length, s[1] + p[1] / a.ring.length], [0, 0] as XY);
  for (const g of groups.sort((p, q) => q.len - p.len)) {
    let N: XY = [-g.U[1], g.U[0]];
    const m0 = g.m[0];
    if ((c[0] - m0.a[0]) * N[0] + (c[1] - m0.a[1]) * N[1] < 0) N = [-N[0], -N[1]];
    const loc = (p: XY): XY => [(p[0] - m0.a[0]) * g.U[0] + (p[1] - m0.a[1]) * g.U[1], (p[0] - m0.a[0]) * N[0] + (p[1] - m0.a[1]) * N[1]];
    const L = a.ring.map(loc);
    const u0 = Math.min(...L.map(p => p[0])), u1 = Math.max(...L.map(p => p[0])), v0 = Math.min(...L.map(p => p[1])), v1 = Math.max(...L.map(p => p[1]));
    if (Math.abs(v0) > 0.35) continue;
    const W = u1 - u0, D = v1 - v0;
    const dv = loc(a.door)[1] - v0, du = loc(a.door)[0] - u0;
    let notch: Notch | undefined, clip = false, Dc = D;
    if (area(a.ring) / (W * D) < 0.985) {
      // L shakl (burchak): orqa burchakda bitta toʻgʻri burchakli kemtik — zina yoki koridor burchagi
      notch = notchOf(L.map(p => [p[0] - u0, p[1] - v0] as XY), W, D, area(a.ring)) ?? undefined;
      // audit 31.10: qiya fasad / trapetsiya / kichik kemtik — toʻgʻri toʻrtburchak (chuqurligi — eshikkacha) rejasi kontur bilan kesiladi,
      // ortgan boʻlaklar qoʻshni xonaga qoʻshiladi (oldin bunday kvartiralar xonalarga boʻlinmas edi — 9 % gacha)
      if (!notch) { if (area(a.ring) / (W * D) < 0.8 || dv < 4.8 || du < 0.4 || du > W - 0.4) continue; clip = true; Dc = dv; }
    }
    if (notch) {
      const nu0 = notch.side === 'R' ? W - notch.w : 0, nu1 = notch.side === 'R' ? W : notch.w;
      if (du > nu0 - 0.4 && du < nu1 + 0.4) continue;   // eshik kemtik qirrasida — bu shablon emas
    }
    if (!clip && (dv < D - 0.45 || du < 0.4 || du > W - 0.4)) continue;
    // eshik turgan qirra koridor devori boʻlishi kerak (fasadga parallel)
    const onPar = a.ring.some((p, i) => { const q = a.ring[(i + 1) % a.ring.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l < 0.5) return false; const t = ((a.door[0] - p[0]) * dx + (a.door[1] - p[1]) * dy) / (l * l), d = Math.hypot(p[0] + dx * t - a.door[0], p[1] + dy * t - a.door[1]); return t > -0.01 && t < 1.01 && d < 0.08 && Math.abs((dx * g.U[0] + dy * g.U[1]) / l) > 0.9; });
    if (!onPar && !clip) continue;
    const O: XY = [m0.a[0] + g.U[0] * u0 + N[0] * v0, m0.a[1] + g.U[1] * u0 + N[1] * v0];
    // 31.10: chuqur kvartira (> 11,5 m): xonalar fasaddan 10,5 m gacha, orqa tasma (koridor tomoni) — xoll va kiyimxonalar
    if (!notch && Dc > 11.5 && Dc <= 18) return { O, U: g.U, N, W, D: 10.5, ring: a.ring, deep: Dc, ...(clip ? { clip: true } : {}) };
    return { O, U: g.U, N, W, D: Dc, ring: a.ring, notch, ...(clip ? { clip: true } : {}) };
  }
  return null;
}

/** nuqta koʻpburchak ichidami */
/** 19.12.2026: Ukraina — DBN oʻlchamidan kichik xonaning devori suriladi (aptrepair.ts); faqat aptInteriorK yoqadi, boshqa meʼyorlarda hech qachon */
let REPAIR = false, CLIPR: XY[] | null = null;
function rep(L: Local, a: RuleApt, mods: FacadeMod[], toW: (p: XY) => XY): Local {
  if (!REPAIR) return L;
  const W = a.mods.map(i => mods[i]).filter(m => m && !m.blind).map(m => { const l = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1, h = Math.min(1.6, l * 0.5) / 2 + 0.15, t: XY = [(m.b[0] - m.a[0]) / l, (m.b[1] - m.a[1]) / l]; return { c: [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2] as XY, t, h }; });
  // kesiladigan kontur: xona oʻlchami kesilgandan keyin baholanadi
  const ring = CLIPR ?? a.ring, o = obb2(ring), cl = area(ring) / Math.max(1e-6, o.L * o.S) < 0.985, memo = new Map<string, { w: number; A: number }>();
  const P = (r: XY[]): Polygon => [[...r, r[0]].map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000] as [number, number])], R = P(ring);
  const eff = (poly: XY[]) => {
    const key = poly.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' '), m = memo.get(key); if (m) return m;
    let v = { w: 0, A: 0 };
    try { for (const g of polygonClipping.intersection(P(poly.map(toW)), R)) { const r = g[0].slice(0, -1) as XY[], A = area(r); if (A < 0.05) continue; const w = roomWidth(r), n = { w: w - T, A: Math.max(0, A - T * (A / Math.max(0.3, w) + w)) }; if (n.A > v.A) v = n; } } catch { /* boʻsh */ }
    memo.set(key, v); return v;
  };
  return repairLocal(L, Math.max(1, a.rooms || 1), p => { const q = toW(p); return W.some(w => { const x = q[0] - w.c[0], y = q[1] - w.c[1]; return Math.abs(x * w.t[1] - y * w.t[0]) < 0.4 && Math.abs(x * w.t[0] + y * w.t[1]) < w.h; }); }, cl ? eff : undefined);
}
const inPoly = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi || 1e-12) + xi) c = !c; } return c; };
/** Orqa burchakdagi kemtik: mahalliy kontur (0…W × 0…D), fasad v = 0 da. Faqat bitta burchak, chuqurligi ≥ 1,2 m, old qism ≥ 3,0 m */
function notchOf(R: XY[], W: number, D: number, A: number): Notch | null {
  const e = 0.06, inR = inPoly([W - e, D - e], R), inL = inPoly([e, D - e], R);
  if (inR === inL || !inPoly([W / 2, e], R)) return null;
  const side: 'L' | 'R' = inR ? 'L' : 'R';
  const midV = R.map(p => p[1]).filter(v => v > 0.2 && v < D - 0.2), midU = R.map(p => p[0]).filter(u => u > 0.2 && u < W - 0.2);
  if (!midV.length || !midU.length) return null;
  const Dn = Math.min(...midV), cu = side === 'R' ? Math.min(...midU) : Math.max(...midU), w = side === 'R' ? W - cu : cu;
  if (Math.abs(W * D - w * (D - Dn) - A) > 0.6 || Dn < 3.0 || D - Dn < 1.2 || w < 0.8 || w > W * 0.6) return null;
  return { side, w: Math.round(w * 100) / 100, Dn: Math.round(Dn * 100) / 100 };
}

/** fasad modullari chegaralari va derazalar (mahalliy u) */
function facadeOf(a: RuleApt, mods: FacadeMod[], O: XY, U: XY, W: number): { bounds: number[]; wins: [number, number][] } {
  const lu = (p: XY) => (p[0] - O[0]) * U[0] + (p[1] - O[1]) * U[1];
  const bounds = new Set<number>([0, W]), wins: [number, number][] = [];
  for (const i of a.mods) {
    const m = mods[i]; if (!m) continue;
    const x0 = lu(m.a), x1 = lu(m.b), lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    if (lo > -0.2 && lo < W + 0.2) bounds.add(Math.max(0, Math.min(W, Math.round(lo * 100) / 100)));
    if (hi > -0.2 && hi < W + 0.2) bounds.add(Math.max(0, Math.min(W, Math.round(hi * 100) / 100)));
    if (m.blind) continue;
    // modul kvartiradan chiqib ketsa (qoʻshni bilan boʻlingan) — deraza kvartira ichidagi qismida, ≥ 0,6 m boʻlsa
    const c0 = (lo + hi) / 2, hw0 = Math.min(1.6, (hi - lo) * 0.5) / 2, a0 = Math.max(0, c0 - hw0), b0 = Math.min(W, c0 + hw0);
    if (b0 - a0 >= 0.6) wins.push([a0, b0]);
    else { const p0 = Math.max(0, lo), p1 = Math.min(W, hi); if (p1 - p0 >= 1.2) { const c = (p0 + p1) / 2, hw = Math.min(1.6, (p1 - p0) * 0.5) / 2; wins.push([c - hw, c + hw]); } }
  }
  return { bounds: [...bounds].sort((p, q) => p - q), wins };
}

/** Devor u nuqtada derazani kesmasin (±0,15 m) */
const freeAt = (u: number, wins: [number, number][]) => wins.every(([a, b]) => u < a - 0.15 || u > b + 0.15);
/** Oraliq [a, b] da deraza bormi */
const hasWin = (a: number, b: number, wins: [number, number][]) => wins.some(([p, q]) => (p + q) / 2 > a + 0.2 && (p + q) / 2 < b - 0.2);

/** Kesish nuqtasini tanlash: modul chegarasi (± tol) yoki derazasiz eng yaqin joy */
/** 05.11 (toʻr birinchi): fasad modullari konstruktiv oʻqlar oraligʻida (FacadeMod.grid) — xona devorlari faqat modul chegarasida (= oʻqda) */
let GRID = false;
function pickCut(target: number, lo: number, hi: number, bounds: number[], wins: [number, number][]): number | null {
  const cand = bounds.filter(b => b >= lo && b <= hi).sort((p, q) => Math.abs(p - target) - Math.abs(q - target));
  if (GRID && cand.length) return cand[0];
  if (cand.length && Math.abs(cand[0] - target) <= 0.9) return cand[0];
  for (let d = 0; d <= 1.6; d += 0.05) for (const s of [1, -1]) { const u = Math.round((target + s * d) * 100) / 100; if (u >= lo && u <= hi && freeAt(u, wins)) return u; }
  return cand.length ? cand[0] : null;
}

/** Xonalar dasturi mahalliy koordinatalarda (umumiy xona chapda, u = 0 tomonda) */
function layoutLocal(W: number, D: number, k: number, net: number, bounds: number[], wins: [number, number][], studio = false, ov: InnerOv = {}, nt?: Notch, cr?: [number, number]): Local | string {
  // 11.11 (c79): avval keng yoʻlak (1,4 / 1,3 m oʻqlarda) — yotoqlar meʼyoriy minimumdan katta qolsa; aks holda oldingi qoida
  for (const hdP of k >= 3 && !studio ? [CORR_H, H_MID, 0] : [0]) {
    const L0 = layoutCore(W, D, k, net, bounds, wins, studio, ov, nt, cr, hdP);
    if (hdP > 0 && (typeof L0 === 'string' || !bedsOk(L0) || !no97Worse(L0, () => layoutCore(W, D, k, net, bounds, wins, studio, ov, nt, cr, 0)))) continue;
    return typeof L0 === 'string' || !nt ? L0 : cutNotch(L0, W, nt);
  }
  return 'tor';
}
/**
 * c79: yotoqlar chuqurligi yoʻlak hisobiga kamaygandan keyin ham meʼyorda: ShNQ 2.08.01-24, 35-band — yotoqxona ≥ 8 m²
 * (asosiy / ikki kishilik ≥ 12 m²); 36-band — eni ≥ 2,4 m (ikkala oʻlchami ham). Sof oʻlcham — oʻq − T.
 */
/**
 * c79: SanQvaN 0102-25, 97-band — xona kengligi chuqurligining ikki baravaridan oshmasin. Sayozroq yotoq bu buzilishni koʻpaytirmasin:
 * keng yoʻlakli variantda buzilgan yotoqlar soni oldingi (tor yoʻlakli) variantdagidan koʻp boʻlmasin.
 */
function no97Worse(L: Local, base: () => Local | string): boolean {
  const n = (X: Local) => X.rooms.filter(q => (q.kind === 'yotoq' || q.kind === 'master') && q.r[2] - q.r[0] > 2 * (q.r[3] - q.r[1]) + 0.05).length;
  const m = n(L); if (!m) return true;
  const B = base(); return typeof B !== 'string' && m <= n(B);
}
function bedsOk(L: Local): boolean {
  return L.rooms.every(q => {
    if (q.kind !== 'yotoq' && q.kind !== 'master') return true;
    const w = q.r[2] - q.r[0], d = q.r[3] - q.r[1], A = (w - T) * (d - T);
    return Math.min(w, d) - T >= NORM.bedW - 1e-6 && A >= (q.kind === 'master' ? 12 : NORM.bedA) - 0.05;
  });
}

function layoutCore(W: number, D: number, k: number, net: number, bounds: number[], wins: [number, number][], studio: boolean, ov: InnerOv, nt?: Notch, cr?: [number, number], hdP = 0): Local | string {
  // cr — kirish eshigi markazi turishi mumkin boʻlgan oraliq (koridor bilan umumiy kesma, chetlaridan 0,6 m ichkarida)
  const s0 = D <= 5.6 ? 2.0 : D <= 6.4 ? 2.2 : D <= 7.2 ? 2.4 : D <= 9 ? 2.6 : 2.8;
  const L: Local = { rooms: [], walls: [], entry: [0, D], master: false };
  const room = (u0: number, v0: number, u1: number, v1: number, kind: InKind) => L.rooms.push({ r: [u0, v0, u1, v1], kind });
  const wall = (u0: number, v0: number, u1: number, v1: number, cuts: Cut[] = []) => L.walls.push({ a: [u0, v0], b: [u1, v1], cuts });
  // studiya: tor yoki kichik 1 xonali
  // kemtik: oʻng (R) — xizmat tasmasi We gacha; chap (L) — umumiy xona kemtiladi
  const We = nt?.side === 'R' ? W - nt.w : W;
  if (k <= 1 && (W < 5.2 || net < 30 || studio)) {
    if (W < NORM.liveW + T || nt?.side === 'L') return nt ? 'kemtik' : 'tor';
    // 3.11: SanQvaN 0102-25, 97-band — bir tomonlama yoritilgan xona chuqurligi ≤ 6 m: ortiqcha chuqurlik xizmat tasmasiga
    const s = Math.max(s0, D - NORM.depth1), f = D - s;
    // 3.11 (egasi: 3,66 m torets kvartirasida 1,6 m enli «xona»): ShNQ 2.08.01-24, 36-band — umumiy xona eni ≥ 3 m.
    // Studiyada xona fasad boʻylab butun en, fasadga tik chuqurligi f — u ham ≥ 3 m boʻlmasa, studiya emas
    if (f < NORM.liveW + T) return 'sayoz';
    let ws = Math.min(W_SAN, We - 1.5);   // 43-band: birlashtirilgan sanuzel eni ≥ 2,2 m (sigʻsa)
    if (cr) { const e = ws + Math.min(2.0, We - ws) / 2; if (e < cr[0] || e > cr[1]) ws = Math.round(((cr[0] + cr[1]) / 2 - Math.min(2.0, We - ws) / 2) * 100) / 100; }
    if (ws < 1.5) return 'tor';
    if (nt && nt.Dn > f + 0.05) return 'kemtik';
    // Strelka (studiya): kirish tasmada — bir tomonda sanuzel, ikkinchisida garderob; prixojaya ≤ 2,0 m (kemtik boʻlsa tasma We gacha)
    const wpS = Math.min(2.0, We - ws), g0 = ws + wpS, hasG = We - g0 >= 0.9;
    // 3.11: eshik uzoq boʻlsa sanuzel choʻzilib ketmasin (ANDOZA ≤ 7 m²) — sanuzel eshik yonida 2,2 m, qolgani xonadan kiriladigan kiyimxona
    const sw0 = ws - W_SAN >= 1.0 && ws * s > CAP.sanuzel ? ws - W_SAN : 0;
    room(0, 0, W, f, 'xona'); room(sw0, f, ws, D, 'sanuzel'); room(ws, f, hasG ? g0 : We, D, 'prixojaya');
    if (sw0) { room(0, f, sw0, D, 'garderob'); wall(sw0, f, sw0, D); }
    if (hasG) { room(g0, f, We, D, 'garderob'); wall(g0, f, g0, D, [{ k: 'open', s: 0.15, w: Math.min(0.9, s - 0.3) }]); }
    wall(0, f, ws, f, sw0 ? [{ k: 'slide', s: Math.max(0.15, (sw0 - 0.8) / 2), w: Math.min(0.8, sw0 - 0.3), side: 1, hinge: 0 }] : []); wall(ws, f, hasG ? g0 : We, f, [{ k: 'open', s: 0.15, w: (hasG ? g0 : We) - ws - 0.3 }]); if (hasG) wall(g0, f, We, f);
    wall(ws, f, ws, D, [{ k: 'door', s: 0.2, w: 0.7, side: -1, hinge: 0 }]);
    L.entry = [ws + wpS / 2, D];
    if (cr && (L.entry[0] < cr[0] || L.entry[0] > cr[1] || ws < 1.5)) return 'eshik';
    L.kitchen = [[0.15, f - 0.65], [Math.min(W - 0.15, ws + 0.6), f - 0.65]];   // oshxona qatori sanuzel devori boʻylab (hoʻl zona yonida)
    return L;
  }
  const bed = Math.max(1, k - 1);
  const master = k >= 2 && (ov.master ?? (k >= 4 || (k === 3 && net >= 62) || (k === 2 && net >= 52)));
  const needHall = k >= 3;
  // 3.11: SanQvaN 0102-25, 97-band — bir tomonlama yoritilgan xona chuqurligi ≤ 6 m. Umumiy xona (oldin butun chuqurlik D)
  // fasaddan Du gacha; orqasidagi boʻlak (≥ 0,6 m, D − 6 m) — kiyimxona / devor shkafi. Umumiy xona prixojayaga ≥ 1,0 m
  // (1 xonalida eshik — 1,25 m) tegishi uchun xizmat tasmasi chuqurlashadi: s ≥ D − Du + 1,0, yotoqlar chuqurligi f ≤ Du − 1,0
  const Du = D > NORM.depth1 + 0.05 ? D - Math.max(0.6, D - NORM.depth1) : D, zB = D - Du;
  // 07.11: xollli (3+ xonali) kvartirada yoʻlak 1,4 m (CORR_H) — xizmat tasmasi 0,2 m chuqurroq (yotoqlar ≥ 3,2 m qolsa)
  const s1 = Math.max(needHall ? Math.max(s0, D < 6 ? 2.3 : 2.5) : s0, zB > 0 ? zB + (k <= 1 ? 1.25 : 1.0) : 0);
  // 11.11 (c79, egasi: «koridor eni juda tor»): hdP > 0 — yoʻlak shu enida (oʻqlarda), joy yotoqlar chuqurligidan olinadi
  // (≥ 2,8 m; maydon / eni layoutLocal da tekshiriladi); hdP = 0 — oldingi qoida (yotoqlar ≥ 3,2 m qolsa 1,4 m, aks holda 1,2 m)
  const wd = hdP === H_MID ? 1.25 : D_WET;   // DBN: hoʻl qator 1,6 m chuqur (vanna ≥ 3,3 m²); sigʻmasa — oldingi 1,25
  const s = needHall && (hdP > 0 ? s1 < hdP + wd : s1 < CORR_H + wd && D - (CORR_H + wd) >= 3.2) ? (hdP || CORR_H) + wd : s1, f = D - s;
  // c79: keng yoʻlak varianti (hdP > 0) — yotoq chuqurligi ANDOZA 2,8 m emas, 36-band minimumigacha (sof 2,4 m; maydon bedsOk da)
  if (f < (hdP > 0 ? NORM.bedW + T : 2.8) - 1e-6) return 'sayoz';
  // umumiy xona eni: maqsad maydon / chuqurlik (Strelka 28-bob: 70–100 m² da 23–28 m²)
  // umumiy xona maqsadi; chap kemtik uning maydonidan yeydi — oʻrnini toʻldirish uchun kengroq
  const aK = (k <= 1 ? 17 : k === 2 ? 22 : k === 3 ? 25 : 27) + (nt?.side === 'L' ? nt.w * (D - nt.Dn) : 0);
  // 3.11: ShNQ 2.08.01-24, 36-band — umumiy xona sof eni ≥ 3 m: devor oʻqlari orasida ≥ 3,1 m (oldin 2,9)
  const loK = NORM.liveW + T;
  const wMinBed = k <= 1 ? 2.3 : 2.6;
  // yotoqlar ≤ 4,4 m (master ≤ 4,8): ortiqcha en umumiy xonaga
  // yotoq ≤ 4,4 m va ≤ 17 m² (bolalar 10–14, Strelka): ortiqcha en umumiy xonaga
  const bwMax = Math.min(4.4, 17 / f);
  const mwMax = Math.max(4.0, Math.min(4.8, 19 / f));   // asosiy yotoqxona 14–19 m² (Strelka)
  // 07.12 (egasi, burchak ustuni 15 × 6,7 m — «3x»; avval «3x → 2x», 47 m² yotoq): xonalar soni rejada belgilangan (kFix) kvartirada yotoqlar eng keng
  // boʻlganda ham fasad toʻlmasa — umumiy xona kengroq (≤ 6,6 m; ikki fasadli burchak oshxona-mehmonxonasi), xonalar soni kamaytirilmaydi
  const kNeed = W - (master && bed >= 2 ? (bed - 1) * bwMax + mwMax : bed * bwMax), kCap = nt?.side === 'L' ? 6.4 : WIDEK ? Math.max(5.2, Math.min(6.6, kNeed)) : 5.2;
  const wantK = Math.max(3.0, Math.min(kCap, (aK + 6) / Du, Math.max(aK / Du, kNeed)));
  // 1 xonali: oshxona uyasi ~ 9–11 m² (ostida prixojaya + sanuzel ≥ 3,0 m), qolgani — xona
  const wKit = k <= 1 ? Math.max(3.0, Math.min(3.6, 10 / f)) : 0;
  const hiK = k <= 1 ? W - 3.5 :   // 3.11: 1 xonalida tasmada prixojaya 1,5 + sanuzel ≥ 2,0 m (oldin 3,0 — 1,5 m li sanuzelga jihoz sigʻmasdi)
     Math.min(nt?.side === 'L' ? 6.6 : WIDEK ? Math.max(5.4, Math.min(6.6, kNeed + 0.1)) : 5.4, W - bed * wMinBed);
  if (hiK < loK) return 'tor';
  const wK0 = pickCut(k <= 1 ? Math.max(loK, Math.min(hiK, W - wKit)) : Math.min(wantK, hiK), loK, hiK, bounds, wins);
  if (wK0 === null || !hasWin(0, wK0, wins)) return 'deraza';
  // V2: umumiy xona devori qoʻlda siljitilgan (derazani kesmasa va chegaralar ichida boʻlsa)
  const wK1 = ov.dK ? Math.round((wK0 + ov.dK) * 100) / 100 : wK0;
  let wK = wK1 !== wK0 && wK1 >= loK && wK1 <= hiK && freeAt(wK1, wins) && hasWin(0, wK1, wins) ? wK1 : wK0;
  let wpFix: number | null = null;   // 3.11: eshik oʻrniga moslash uchun prixojaya torroq (1,6 / 1,5 m; 40-band: sof eni ≥ 1,4 m)
  const wpOf = (x: number) => wpFix ?? (needHall ? 1.8 : k <= 1 ? Math.min(2.0, Math.max(NORM.hallW + T, W - x - 2.0)) : 2.0);   // 3.11: 1 xonalida sanuzelga ≥ 2,0 m (oldin 1,4)
  // kirish eshigi koridor bilan umumiy kesmada boʻlishi shart (qoʻshni kvartira yoki zina devoriga koʻchmasin)
  const eOf = (x: number) => x + wpOf(x) / 2 + 0.1, inC = (e: number) => !cr || (e >= cr[0] && e <= cr[1]);
  if (cr && !inC(eOf(wK))) {
    let c: number | undefined;
    for (const wv of pnUA() ? [null, 1.7] : [null, 1.6, 1.5]) {
      wpFix = wv;
      const t = (cr[0] + cr[1]) / 2;
      if (GRID) { c = bounds.filter(x => x >= loK && x <= hiK && hasWin(0, x, wins) && inC(eOf(x))).sort((p, q) => Math.abs(p - t) - Math.abs(q - t))[0]; if (c != null) break; }
      c = [t - wpOf(t) / 2 - 0.1, cr[0] - wpOf(cr[0]) / 2 - 0.1, cr[1] - wpOf(cr[1]) / 2 - 0.1].map(x => Math.round(x * 100) / 100).find(x => x >= loK && x <= hiK && freeAt(x, wins) && hasWin(0, x, wins) && inC(eOf(x)));
      if (c != null) break;
    }
    if (c == null) return 'eshik';
    wK = c;
  }
  // yotoq (yoki oshxona) uyalari
  const cuts: number[] = [wK];
  const R = W - wK;
  // master uyasi ≥ 4,0 m (ostida xoll uchi 1,05 + garderob ≥ 1,1 + sanuzel ≥ 1,8), qolgan yotoqlar ≥ 2,7 m
  const mW = master && bed >= 2 ? Math.min(R - (bed - 1) * 2.7, mwMax, Math.max(R / bed + 0.5, 4.0)) : R / bed;
  for (let i = 1; i < bed; i++) {
    const base = master && bed >= 2 ? (R - mW) / (bed - 1) : R / bed, prev = cuts[cuts.length - 1], target = prev + base;
    const c = pickCut(target, prev + wMinBed, W - (bed - i) * wMinBed - (master && i === bed - 1 ? Math.max(0, mW - wMinBed) : 0), bounds, wins);
    if (c === null) return 'tor';
    cuts.push(c);
  }
  cuts.push(W);
  for (let i = 0; i + 1 < cuts.length; i++) if (cuts[i + 1] - cuts[i] < wMinBed - 0.05 || !hasWin(cuts[i], cuts[i + 1], wins)) return 'deraza';
  // umumiy xona — fasaddan Du gacha (D ≤ 6 m boʻlsa — butun chuqurlik)
  room(0, 0, wK, Du, k <= 1 ? 'xona' : 'umumiy');
  if (k >= 2) { const kv = Du - Math.min(2.4, Du * 0.33); L.kitchen = [[0.15, kv], [wK - 0.15, kv]]; }
  // orqa boʻlak [0, wK] × [Du, D]: kiyimxonalar (har biri ≤ 5,5 m², ANDOZA); prixojaya yonidagisi — prixojayadan (zB ≥ 1 m), qolganlari — umumiy xonadan
  // (surma eshik); kemtik chap tomonda boʻlsa — kemtikdan tashqaridagi qismi
  let backDoor: Cut | null = null;
  if (zB > 0.01) {
    const bu0 = nt?.side === 'L' && nt.Dn <= Du + 0.05 ? nt.w : 0, bw = wK - bu0;
    if (bw < 0.9) return 'kemtik';
    const n = Math.max(1, Math.min(Math.floor(bw / 0.9), Math.ceil(bw * zB / 5.5))), pw = bw / n, bc: Cut[] = [];
    for (let i = 0; i < n; i++) {
      const x0 = bu0 + i * pw, x1 = i === n - 1 ? wK : bu0 + (i + 1) * pw;
      room(x0, Du, x1, D, 'garderob');
      if (i > 0) wall(x0, Du, x0, D);
      if (i === n - 1 && zB >= 1.0) backDoor = { k: 'slide', s: Du + 0.15, w: Math.min(0.8, zB - 0.3), side: 1, hinge: 0 };
      else bc.push({ k: 'slide', s: x0 + Math.max(0.1, (x1 - x0 - Math.min(0.9, x1 - x0 - 0.3)) / 2), w: Math.min(0.9, x1 - x0 - 0.3), side: -1, hinge: 0 });
    }
    if (bu0 > 0.01) wall(bu0, Du, bu0, D);
    wall(0, Du, wK, Du, bc);
  }
  // prixojaya
  const wp0 = wpOf(wK);
  // 3.11: sanuzel ≤ 6,5 m² (ANDOZA, CAP.sanuzel = 7) — eni tasma chuqurligiga qarab (2,2…3,2 m); master-bloksiz tasmada ortgan
  // < 1,2 m boʻlak (kir yuvishga yetmaydi) — prixojayaga (oldin sanuzelga qoʻshilib, 8 m² li sanuzel chiqardi)
  const sMax = Math.max(W_SAN, Math.min(3.2, 6.5 / s));
  let wp = wp0;
  if (!needHall && !(master && We - wK - wp0 >= 3.0)) { const rest = We - wK - wp0 - sMax; if (rest > 0.05 && rest < 1.2) wp += rest; }
  const p0 = wK, p1 = wK + wp;
  if (p1 > We - 1.2 + 1e-6) return 'tor';
  if (nt?.side === 'R' && nt.Dn > f + 0.05) return 'kemtik';
  if (nt?.side === 'L' && nt.w > wK - 1.0) return 'kemtik';
  room(p0, f, p1, D, 'prixojaya');
  L.entry = [p0 + wp0 / 2 + 0.1, D];
  // umumiy xonaga ochiq oʻtish (k = 1 — eshik); orqa kiyimxona eshigi — shu devorda, Du dan keyin
  wall(wK, 0, wK, D, [k <= 1 ? { k: 'door', s: f + 0.2, w: Math.min(0.8, Du - f - 0.4), side: 1, hinge: 1 } : { k: 'open', s: f + 0.15, w: Du - f - 0.3 }, ...(backDoor ? [backDoor] : [])]);
  // uyalar (yotoqlar / oshxona)
  const slotKind = (i: number): InKind => k <= 1 ? 'oshxona' : master && i === bed - 1 ? 'master' : 'yotoq';
  for (let i = 0; i < bed; i++) { room(cuts[i], 0, cuts[i + 1], f, slotKind(i)); if (i > 0) wall(cuts[i], 0, cuts[i], f); }
  const doorsF: Cut[] = [];   // v = f devoridagi eshiklar (u boʻylab, s — wK dan emas, 0 dan)
  if (!needHall) {
    // 1 uya: prixojayadan kiriladi; tasma: prixojaya | sanuzel (| garderob)
    doorsF.push({ k: 'door', s: p0 + 0.15, w: 0.8, side: -1, hinge: 0 });
    if (master && We - p1 >= 3.0) {
      L.master = true;
      // sanuzel ≤ sMax, kiyimxona ≤ 1,5 m; ortgani — kiyimxonaga (≤ 5,5 m²), undan ortgani — kir yuvish (eshigi sanuzeldan)
      let gw = Math.min(1.5, (We - p1) * 0.42); const sw = Math.min(We - p1 - gw, sMax); gw = Math.min(We - p1 - sw, Math.max(gw, 5.5 / s));
      const kw = We - p1 - sw - gw, g0 = We - gw, s1 = p1 + sw;
      room(p1, f, s1, D, 'sanuzel'); room(g0, f, We, D, 'garderob');
      wall(p1, f, p1, D); wall(g0, f, g0, D);
      if (kw > 0.01) { room(s1, f, g0, D, 'kir'); wall(s1, f, s1, D, [{ k: 'door', s: Math.max(0.2, (D - f - 0.7) / 2), w: Math.min(0.7, D - f - 0.4), side: 1, hinge: 0 }]); }
      doorsF.push({ k: 'door', s: p1 + 0.15, w: 0.7, side: -1, hinge: 0 }, { k: 'door', s: We - 0.85, w: 0.7, side: 1, hinge: 1 });
    } else if (We - p1 - sMax >= 1.2) {
      // 1.11 (egasi: «choʻzilib ketgan sanuzel»): tasma keng — sanuzel sMax, ortgani kir yuvish xonasi (eshigi sanuzeldan)
      const g0 = p1 + sMax;
      room(p1, f, g0, D, 'sanuzel'); room(g0, f, We, D, 'kir');
      wall(p1, f, p1, D, [{ k: 'door', s: 0.2, w: 0.7, side: 1, hinge: 0 }]);
      wall(g0, f, g0, D, [{ k: 'door', s: Math.max(0.2, (D - f - 0.7) / 2), w: Math.min(0.7, D - f - 0.4), side: 1, hinge: 0 }]);
    } else {
      room(p1, f, We, D, 'sanuzel');
      wall(p1, f, p1, D, [{ k: 'door', s: 0.2, w: 0.7, side: 1, hinge: 0 }]);
    }
    if (doorsF.some(c => c.s + c.w > We - 0.1)) return 'kemtik';
    wall(wK, f, We, f, doorsF.map(c => ({ ...c, s: c.s - wK })));
    return L;
  }
  // xoll + hoʻl xonalar tasmasi; master — oxirgi uya, tasmasi ostida garderob va sanuzel
  const hd = hdP > 0 ? (s - hdP >= 1.24 ? hdP : H_MIN) : s - CORR_H >= 1.24 ? CORR_H : H_MIN, fh = f + hd;   // 3.11: ShNQ 2.08.01-24, 40-band — yoʻlak sof eni ≥ 1,1 m (devor oʻqlari orasida 1,2 m; oldin s < 2,5 da 1,1)
  let hallEnd = We;
  if (master) {
    // xoll master eshigigacha; garderob ≤ 1,5 + sanuzel ≤ 2,7 m — ortigʻi xollga (sanuzel haddan katta boʻlmasin)
    const um0 = cuts[bed - 1], he = Math.max(um0 + 1.05, We - 4.2);
    if (We - he >= 2.9) {
      L.master = true; hallEnd = he;
      // 3.11: chuqur tasmada (s > 2,9 m) sanuzel ≤ 6,5 m² (ANDOZA) — orqasida sanuzeldan kiriladigan kir yuvish xonasi
      const gw = Math.min(1.5, (We - he) - 1.8), g1 = he + gw, sw = We - g1;
      const sd = s > 2.9 ? Math.max(2.2, Math.min(s - 1.0, 6.5 / sw)) : s;
      room(he, f, g1, D, 'garderob'); room(g1, f, We, f + sd, 'sanuzel');
      if (sd < s - 0.01) { room(g1, f + sd, We, D, 'kir'); wall(g1, f + sd, We, f + sd, [{ k: 'door', s: Math.max(0.15, (sw - 0.7) / 2), w: Math.min(0.7, sw - 0.3), side: 1, hinge: 0 }]); }
      wall(he, f, he, D); wall(g1, f, g1, D);
      doorsF.push({ k: 'door', s: he + 0.1, w: Math.min(0.7, gw - 0.2), side: 1, hinge: 0 }, { k: 'door', s: We - 0.85, w: 0.7, side: -1, hinge: 1 });
    } else if (We - he >= 1.7) {
      // tor master: faqat oʻz sanuzeli (garderob — yotoq ichidagi shkaf)
      L.master = true; hallEnd = he;
      // 3.11: chuqur tasmada sanuzel ≤ 6,5 m² (ANDOZA) — orqasida sanuzeldan kiriladigan kir yuvish xonasi
      const sw = We - he, sd = s > 2.9 ? Math.max(2.2, Math.min(s - 1.0, 6.5 / sw)) : s;
      room(he, f, We, f + sd, 'sanuzel'); wall(he, f, he, D);
      if (sd < s - 0.01) { room(he, f + sd, We, D, 'kir'); wall(he, f + sd, We, f + sd, [{ k: 'door', s: Math.max(0.15, (sw - 0.7) / 2), w: Math.min(0.7, sw - 0.3), side: 1, hinge: 0 }]); }
      doorsF.push({ k: 'door', s: We - 0.85, w: 0.7, side: -1, hinge: 1 });
    } else { const i = L.rooms.findIndex(q => q.kind === 'master'); if (i >= 0) L.rooms[i].kind = 'yotoq'; }
  }
  room(p1, f, hallEnd, fh, 'xoll');
  wall(p1, f, p1, D, [{ k: 'open', s: 0.05, w: hd - 0.1 }]);
  // yotoq eshiklari — har uyaning chap burchagida (xoll yoki prixojayadan)
  for (let i = 0; i < bed; i++) {
    const u0 = cuts[i], u1 = cuts[i + 1];
    const s1 = Math.max(u0 + 0.12, Math.min(u1 - 0.92, i === 0 ? p0 + 0.15 : u0 + 0.12));
    if (s1 + 0.8 > hallEnd + 0.01 && !(i === 0)) return 'xoll';
    doorsF.push({ k: 'door', s: s1, w: 0.8, side: -1, hinge: 0 });
  }
  // hoʻl xonalar: vanna, h/x, kir yuvish — xoll ostida
  const Lw = hallEnd - p1, wetCuts: Cut[] = [];
  // 3.11: hoʻl xonalar qatori wetRow orqali — chuqurlikka qarab vanna ≤ 7,5 m², kir ≤ 2 m, ortgani kiyimxona (oldin kir = Lw − 3,2 cheklanmagan)
  // master sanuzeli bor va qator tor (< 2,6 m) — umumiy hoʻl xona mehmon hojatxonasi (unitaz + qoʻl yuvgich; dush ham sigʻmaydi)
  const parts: [number, InKind][] = wetRow(Lw, L.master && Lw < 2.6 ? 'hx' : 'sanuzel', D - fh);
  let u = p1;
  parts.forEach(([w, kind], i) => {
    const u1 = i === parts.length - 1 ? hallEnd : u + w;
    room(u, fh, u1, D, kind);
    if (u > p1) wall(u, fh, u, D);
    const dw = Math.min(kind === 'hx' ? 0.6 : 0.7, u1 - u - 0.25);
    wetCuts.push({ k: 'door', s: u - p1 + 0.12, w: dw, side: -1, hinge: 0 });
    u = u1;
  });
  wall(p1, fh, hallEnd, fh, wetCuts);
  if (hallEnd < We) wall(hallEnd, f, hallEnd, D);
  if (doorsF.some(c => c.s + c.w > We - 0.1)) return 'kemtik';
  wall(wK, f, We, f, doorsF.map(c => ({ ...c, s: c.s - wK })));
  return L;
}

/** 1.11: hoʻl xonalar qatori eni Lw boʻyicha — vanna ≤ 2,4 m, h/x 1,2 m, ortgani kir yuvish (≤ 2,2 m) va garderob; katta «vanna» chiqmasin */
function wetRow(Lw: number, small: InKind = 'sanuzel', dep = 1.6): [number, InKind][] {
  if (Lw < 3.4) return [[Lw, small]];
  // 3.11: ShNQ 2.08.01-24, 43-band — hojatxona eni ≥ 1,6 m (qator sigʻsa; aks holda 1,2 m — oldingi andoza);
  // vannaxona ≤ 7,5 m² (ANDOZA, CAP.vanna = 8) — eni chuqurlikka qarab; < 1,2 m ortiq kir yuvishga emas, h/x yoki vannaga
  const hxW = Lw >= 3.8 ? 1.6 : 1.2, vM = Math.max(2.0, Math.min(4.6, 7.5 / Math.max(0.5, dep))), vb = Math.min(3.4, vM);
  const v = Lw - hxW; if (v <= vM) return [[v, 'vanna'], [hxW, 'hx']];
  let rest = v - vb;
  if (rest < 1.2) return hxW + rest <= 2.4 ? [[vb, 'vanna'], [hxW + rest, 'hx']] : [[v, 'vanna'], [hxW, 'hx']];
  const kir = Math.min(2.0, rest); rest -= kir;
  return rest >= 1.2 ? [[vb, 'vanna'], [hxW, 'hx'], [kir, 'kir'], [rest, 'garderob']] : [[vb, 'vanna'], [hxW, 'hx'], [kir + rest, 'kir']];
}
/**
 * Kirish eshigi umumiy xonadan uzoq uchida (burchak kvartiralari, 31.10): umumiy xona burchakda (u = 0), yotoqlar oʻrtada,
 * dahliz eshik yonida (u = W tomonda), undan umumiy xonagacha yoʻlak, yoʻlak ostida hoʻl xonalar. 2–4 xonali (master-bloksiz).
 */
function layoutEnd(W: number, D: number, k: number, bounds: number[], wins: [number, number][], cr: [number, number]): Local | string {
  // 11.11 (c79): layoutLocal dagi kabi — avval keng yoʻlak (yotoqlar meʼyorda qolsa), keyin oldingi qoida
  let why: string = 'tor';
  for (const hdP of k >= 2 ? [CORR_H, H_MID, 0] : [0]) {
    const L0 = layoutEnd0(W, D, k, bounds, wins, cr, hdP);
    if (hdP > 0 && (typeof L0 === 'string' || !bedsOk(L0) || !no97Worse(L0, () => layoutEnd0(W, D, k, bounds, wins, cr, 0)))) { if (typeof L0 === 'string') why = L0; continue; }
    return L0;
  }
  return why;
}
function layoutEnd0(W: number, D: number, k: number, bounds: number[], wins: [number, number][], cr: [number, number], hdP: number): Local | string {
  if (k < 2) return 'uch';
  // 3.11: SanQvaN 97-band — umumiy xona chuqurligi ≤ 6 m (layoutCore dagi kabi): orqa boʻlak — umumiy xonadan kiriladigan kiyimxonalar
  const Du = D > NORM.depth1 + 0.05 ? D - Math.max(0.6, D - NORM.depth1) : D, zB = D - Du;
  const bed = k - 1, sE = Math.max(D <= 6.4 ? 2.45 : 2.6, zB > 0 ? zB + 1.3 : 0), hw = hdP || CORR_H, wd = hdP === H_MID ? 1.25 : D_WET, s = hdP > 0 ? Math.max(sE, hw + wd, zB > 0 ? zB + hw + 0.1 : 0) : sE < CORR_H + wd && D - (CORR_H + wd) >= 3.2 ? CORR_H + wd : sE, hd = s - hw >= 1.24 && (zB <= 0 || s >= zB + hw + 0.1) ? hw : H_MIN, f = D - s;
  if (f < (hdP > 0 ? NORM.bedW + T : 2.75) - 1e-6 || s - hd < 1.24) return 'sayoz';   // 3.11: yoʻlak 1,2 m (sof 1,1 — 40-band) — hoʻl xonalar 1,25 m
  const aK = k === 2 ? 22 : k === 3 ? 25 : 27, loK = NORM.liveW + T, hiK = Math.min(5.4, W - bed * 2.6);
  if (hiK < loK) return 'tor';
  const wK = pickCut(Math.min(hiK, Math.max(loK, aK / D)), loK, hiK, bounds, wins);
  if (wK === null || !hasWin(0, wK, wins)) return 'deraza';
  // dahliz 1,8 m: markazi eshik oraligʻida; chetidagi < 1,2 m boʻlak dahlizga qoʻshiladi
  const c = Math.max(cr[0], Math.min(cr[1], Math.max(wK + 0.9, Math.min(W - 0.9, (cr[0] + cr[1]) / 2))));
  if (c < cr[0] - 0.01 || c > cr[1] + 0.01) return 'eshik';
  if (c < wK + 0.9 - 0.01) return 'eshik';   // 3.11: eshik umumiy xona ustunida — dahliz teskari (d0 > d1) chiqardi
  let d0 = c - 0.9, d1 = c + 0.9;
  if (d0 < wK + 1.2) d0 = wK; if (d1 > W - 1.2) d1 = W;
  const cuts = [wK];
  for (let i = 1; i < bed; i++) { const t = pickCut(wK + (W - wK) * i / bed, cuts[i - 1] + 2.6, W - (bed - i) * 2.6, bounds, wins); if (t === null) return 'tor'; cuts.push(t); }
  cuts.push(W);
  for (let i = 0; i < bed; i++) if (cuts[i + 1] - cuts[i] < 2.55 || !hasWin(cuts[i], cuts[i + 1], wins)) return 'deraza';
  const L: Local = { rooms: [], walls: [], entry: [c, D], master: false };
  const room = (u0: number, v0: number, u1: number, v1: number, kind: InKind) => L.rooms.push({ r: [u0, v0, u1, v1], kind });
  const wall = (u0: number, v0: number, u1: number, v1: number, cuts2: Cut[] = []) => L.walls.push({ a: [u0, v0], b: [u1, v1], cuts: cuts2 });
  room(0, 0, wK, Du, 'umumiy');
  { const kv = Du - Math.min(2.4, Du * 0.33); L.kitchen = [[0.15, kv], [wK - 0.15, kv]]; }
  if (zB > 0.01) {
    const n = Math.max(1, Math.min(Math.floor(wK / 0.9), Math.ceil(wK * zB / 5.5))), pw = wK / n, bc: Cut[] = [];
    for (let i = 0; i < n; i++) { const x0 = i * pw, x1 = i === n - 1 ? wK : (i + 1) * pw; room(x0, Du, x1, D, 'garderob'); if (i > 0) wall(x0, Du, x0, D); bc.push({ k: 'slide', s: x0 + Math.max(0.1, (x1 - x0 - Math.min(0.9, x1 - x0 - 0.3)) / 2), w: Math.min(0.9, x1 - x0 - 0.3), side: -1, hinge: 0 }); }
    wall(0, Du, wK, Du, bc);
  }
  for (let i = 0; i < bed; i++) { room(cuts[i], 0, cuts[i + 1], f, 'yotoq'); if (i > 0) wall(cuts[i], 0, cuts[i], f); }
  room(d0, f, d1, D, 'prixojaya');
  // yoʻlak + hoʻl xonalar dahlizning ikki tomonida
  let wet = 0;
  for (const [a0, a1] of [[wK, d0], [d1, W]] as [number, number][]) {
    if (a1 - a0 < 1.15) continue;
    room(a0, f, a1, f + hd, 'xoll');
    const Lw = a1 - a0, parts: [number, InKind][] = wetRow(Lw, wet ? 'hx' : 'sanuzel', D - f - hd);   // 1.11 / 3.11: vanna katta boʻlsa — kir yuvish ajratiladi (wetRow, ≤ 7,5 m²)
    let u = a0; const wc: Cut[] = [];
    parts.forEach(([w, kind], i) => { const u1 = i === parts.length - 1 ? a1 : u + w; room(u, f + hd, u1, D, kind); wet++; if (u > a0) wall(u, f + hd, u, D); wc.push({ k: 'door', s: u - a0 + 0.15, w: Math.min(kind === 'hx' ? 0.6 : 0.7, u1 - u - 0.4), side: -1, hinge: 0 }); u = u1; });
    if (wc.some(d => d.w < 0.55)) return 'tor';
    wall(a0, f + hd, a1, f + hd, wc);
  }
  if (!wet) return 'tor';
  if (d0 > wK + 0.01) wall(d0, f + hd, d0, D);
  if (d1 < W - 0.01) wall(d1, f + hd, d1, D);
  wall(wK, 0, wK, D, [d0 <= wK + 0.01 ? { k: 'open', s: f + 0.15, w: Du - f - 0.3 } : { k: 'open', s: f + 0.05, w: hd - 0.1 }]);
  // yotoq eshiklari — yoʻlak yoki dahlizdan (uyaning chap burchagida)
  const df: Cut[] = cuts.slice(0, bed).map(u0 => ({ k: 'door' as const, s: u0 + 0.15 - wK, w: 0.8, side: -1 as const, hinge: 0 as const }));
  wall(wK, f, W, f, df);
  return L;
}

/** Kemtik qismini xonalar va devorlardan olib tashlash (xona L shaklga keladi); oshxona qatori kemtikdan chiqariladi */
function cutNotch(L: Local, W: number, nt: Notch): Local | string {
  const nu0 = nt.side === 'R' ? W - nt.w : 0, nu1 = nt.side === 'R' ? W : nt.w, Dn = nt.Dn, e = 0.01;
  for (const q of L.rooms) {
    const [x0, y0, x1, y1] = q.r;
    if (x1 <= nu0 + e || x0 >= nu1 - e || y1 <= Dn + e) continue;
    if (x0 >= nu0 - e && x1 <= nu1 + e) { if (y0 >= Dn - e) return 'kemtik'; q.r = [x0, y0, x1, Dn]; continue; }   // butunlay kemtik ostida — qisqaradi
    const a = Math.max(x0, nu0), b = Math.min(x1, nu1), c = Math.max(y0, Dn);
    // toʻgʻri burchakdan burchak kesiladi (kemtik xona chetiga tegadi)
    q.poly = nt.side === 'R'
      ? [[x0, y0], [x1, y0], [x1, c], [a, c], [a, y1], [x0, y1]]
      : [[x0, y0], [x1, y0], [x1, y1], [b, y1], [b, c], [x0, c]];
  }
  for (const w of L.walls) {
    const vert = Math.abs(w.a[0] - w.b[0]) < e, hor = Math.abs(w.a[1] - w.b[1]) < e;
    if (vert && w.a[0] > nu0 + e && w.a[0] < nu1 - e) { w.a = [w.a[0], Math.min(w.a[1], Dn)]; w.b = [w.b[0], Math.min(w.b[1], Dn)]; }
    if (hor && w.a[1] > Dn + e) { const cl = (u: number) => nt.side === 'R' ? Math.min(u, nu0) : Math.max(u, nu1); w.a = [cl(w.a[0]), w.a[1]]; w.b = [cl(w.b[0]), w.b[1]]; }
  }
  L.walls = L.walls.filter(w => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) > 0.05);
  if (L.kitchen && L.kitchen[0][1] > Dn) {
    // oshxona qatori: kemtik yonida qolgan qismda yoki kemtik devori (v = Dn) boʻylab — qaysi biri uzun boʻlsa
    const k0 = Math.max(L.kitchen[0][0], nu1 + 0.15), lA = L.kitchen[1][0] - k0, lB = nt.side === 'L' ? nu1 - 0.3 : 0;
    if (Math.max(lA, lB) < 1.8) return 'kemtik';
    L.kitchen = lA >= lB ? [[k0, L.kitchen[0][1]], L.kitchen[1]] : [[0.15, Dn - 0.65], [nu1 - 0.15, Dn - 0.65]];
  }
  if (L.entry[0] > nu0 - 0.6 && L.entry[0] < nu1 + 0.6) return 'kemtik';
  return L;
}

/** Eshik tirqishi qoʻshni (perpendikulyar) devor yuzasidan kamida shuncha qochadi (egasi, 31.10) */
export const DOOR_GAP = 0.15;
/**
 * Eshiklarni devorlardan qochirish: har eshik tirqishi oʻz devoridagi ikki «toʻsiq» (devor uchi yoki unga tegib turgan
 * boshqa devor) orasida, har biridan T/2 + 0,15 m uzoqda boʻladi. Sigʻmasa — eni 0,6 m gacha toraytiriladi.
 */
function fixDoors(L: Local): void {
  for (const wl of L.walls) {
    const dx = wl.b[0] - wl.a[0], dy = wl.b[1] - wl.a[1], len = Math.hypot(dx, dy); if (len < 1e-6 || !wl.cuts.some(c => c.k !== 'open')) continue;
    const ux = dx / len, uy = dy / len, stops = [0, len];
    for (const o of L.walls) {
      if (o === wl) continue;
      const ox = o.b[0] - o.a[0], oy = o.b[1] - o.a[1], ol = Math.hypot(ox, oy); if (ol < 1e-6 || Math.abs((ox * ux + oy * uy) / ol) > 0.1) continue;
      // o — perpendikulyar; wl chizigʻiga tegadimi (uchi yoki kesib oʻtadi)
      const va = (o.a[0] - wl.a[0]) * -uy + (o.a[1] - wl.a[1]) * ux, vb = (o.b[0] - wl.a[0]) * -uy + (o.b[1] - wl.a[1]) * ux;
      if (Math.min(va, vb) > T || Math.max(va, vb) < -T) continue;
      const t = (o.a[0] - wl.a[0]) * ux + (o.a[1] - wl.a[1]) * uy;
      if (t > -T && t < len + T) stops.push(Math.max(0, Math.min(len, t)));
    }
    stops.sort((p, q) => p - q);
    const m = T / 2 + DOOR_GAP;
    for (const c of wl.cuts) {
      if (c.k === 'open') continue;
      const mid = c.s + c.w / 2;
      let lo = 0, hi = len; for (const t of stops) { if (t <= mid) lo = t; else { hi = t; break; } }
      const a0 = lo + m, b0 = hi - m;
      if (b0 - a0 < 0.6) continue;
      if (c.w > b0 - a0) c.w = Math.round((b0 - a0) * 100) / 100;
      c.s = Math.max(a0, Math.min(b0 - c.w, c.s));
    }
  }
}

/** Devorlarni kesib boʻlaklarga ajratish va eshiklarni yaratish (mahalliy) */
function build(L: Local): { walls: [XY, XY][]; doors: InDoor[] } {
  fixDoors(L);
  const walls: [XY, XY][] = [], doors: InDoor[] = [];
  for (const wl of L.walls) {
    const dx = wl.b[0] - wl.a[0], dy = wl.b[1] - wl.a[1], len = Math.hypot(dx, dy); if (len < 1e-6) continue;
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux, P = (d: number): XY => [wl.a[0] + ux * d, wl.a[1] + uy * d];
    let pos = 0;
    const piece = (d0: number, d1: number, e0: boolean, e1: boolean) => { if (d1 - d0 < 1e-3) return; walls.push([P(d0 - (e0 ? T / 2 : 0)), P(d1 + (e1 ? T / 2 : 0))]); };
    for (const c of [...wl.cuts].sort((p, q) => p.s - q.s)) {
      piece(pos, c.s, pos === 0, false);
      if (c.k === 'door' || c.k === 'slide') {
        const hinge = c.hinge ?? 0, side = c.side ?? 1, h = P(hinge === 0 ? c.s : c.s + c.w), a = P(hinge === 0 ? c.s + c.w : c.s);
        doors.push({ kind: c.k === 'slide' ? 'slide' : 'swing', h, a, n: [nx * side, ny * side], w: c.w });
      }
      pos = c.s + c.w;
    }
    piece(pos, len, pos === 0, true);
  }
  return { walls, doors };
}

/**
 * Mebel (31.10, Strelka katalogi oʻlchamlari: ikki kishilik karavot 1,6–1,8 × 2,0; bir kishilik 0,9 × 2,0; divan 2,2 × 0,9;
 * stol 1,4 × 0,8; vanna 1,7 × 0,75; dush 0,9 × 0,9; unitaz 0,4 × 0,65; rakovina 0,5 × 0,45; kir mashinasi 0,6 × 0,6; shkaf 0,6 chuqur).
 * Har buyum xona devoriga taqaladi, eshik tabaqasi aylanasiga va boshqa buyumga tegmaydi, oʻtish uchun joy qoladi. Mahalliy koordinatalarda.
 */
const FRONT: Partial<Record<FurnKind, number>> = { wc: 0.45, sink: 0.45, washer: 0.5, counter: 0.6, bed: 0.5, bed1: 0.5, sofa: 0.5 };
/** 07.12: tekshiruv uchun ichki reja (sof maydon, xonalar soni) — mebelsiz (mebel joylash va yoʻl tekshiruvi eng qimmat qism) */
let NO_FURN = false;
export function noFurniture<T>(f: () => T): T { const o = NO_FURN; NO_FURN = true; try { return f(); } finally { NO_FURN = o; } }
/** mebelsiz hisob natijasi mebelli bilan bitta keshga tushmasin */
export const furnKey = (): string => NO_FURN ? 'F' : '';
/**
 * 22.12 (tezlik): reja TANLASH uchun ichki reja. Mebel qoʻyiladi, lekin yoʻl tekshiruvi (`prune`) oʻtkazilmaydi: u faqat javon, stol, shkaf,
 * kir mashinasi va xonadagi divanni olib tashlaydi, tanlov esa unitaz va oshxona qatori sigʻganiga qaraydi (`normViol`, zaxira reja).
 * Shuning uchun tanlov natijasi bir xil, hisob esa bir necha baravar tez (katta T, U shaklda vaqtning 4/5 qismi shu tekshiruvga ketardi).
 */
let CHOOSING = false;
const FIXED_FURN: FurnKind[] = ['bed', 'bed1', 'wc', 'tub', 'shower', 'sink', 'counter'];   // `prune` hech qachon olib tashlamaydi
function choosing<T>(f: () => T): T { const o = CHOOSING; CHOOSING = true; try { return f(); } finally { CHOOSING = o; } }
/** `aptInterior` / `aptInteriorK` — faqat xonalar, eshiklar va meʼyor kerak boʻlganda (mebel chizilmaydi) */
export const pickInterior = (a: RuleApt, mods: FacadeMod[]): AptInterior | null => choosing(() => aptInterior(a, mods));
export const pickInteriorK = (a: RuleApt, mods: FacadeMod[]): AptInterior | null => choosing(() => aptInteriorK(a, mods));
/**
 * 23.12: ichki reja kvartiraning oʻz oʻqlarida hisoblanadi (eng uzun devori boʻylab, 5 mm gacha yaxlitlab). Shablonlar teng natijalardan birini sonlarning
 * eng mayda qismiga qarab tanlaydi: koʻcha boʻylab burilgan aynan oʻsha binoda yashash xonasi liftga tegib qolar edi (T 39 + 24 m, 33°)
 */
export function ownInterior(a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  const r = a.ring, d = r.map((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), mx = Math.max(...d), k = d.findIndex(v => v > mx - 0.02), o = r[k], e = r[(k + 1) % r.length], u: XY = [(e[0] - o[0]) / d[k], (e[1] - o[1]) / d[k]], snap = (v: number) => Math.round(v * 200) / 200;
  const to = (p: XY): XY => { const x = p[0] - o[0], y = p[1] - o[1]; return [snap(x * u[0] + y * u[1]), snap(y * u[0] - x * u[1])]; }, turn = (p: XY): XY => [p[0] * u[0] - p[1] * u[1], p[0] * u[1] + p[1] * u[0]], back = (p: XY): XY => { const q = turn(p); return [o[0] + q[0], o[1] + q[1]]; };
  const ms = [...mods]; for (const i of a.mods) if (mods[i]) ms[i] = { ...mods[i], a: to(mods[i].a), b: to(mods[i].b) };
  const I = pickInterior({ ...a, ring: r.map(to), door: to(a.door) }, ms); return I && moved(I, back, turn);
}
function furnish(L: Local, doors: InDoor[], walls: [XY, XY][] = [], aring?: XY[]): Furn[] {
  if (NO_FURN) return [];
  const out: Furn[] = [], boxes: [number, number, number, number][] = [], fboxes: [number, number, number, number][] = [];
  // eshik tabaqasi egallaydigan kvadrat (ochilish tomonida) va kirish eshigi oldidagi 1 × 1 m maydoncha
  // 01.11 (mebel tekshiruvi): eshikning ikkala tomonida ham oʻtish maydonchasi — ochilish tomonida max(eni, 0,9 m), qarshi tomonda 0,9 m
  // (avval faqat tabaqa aylanasi band qilinardi — dahliz javoni eshik yoniga tushib, xonaga yoʻlni toʻsardi)
  const CLR = 0.9, soft = new Set<number>(); let relax = false;
  const live = () => relax ? boxes.filter((_, i) => !soft.has(i)) : boxes;
  for (const d of doors) for (const sg of [1, -1]) {
    // hoʻl xona / kiyimxona tomonida 0,6 m yetarli (kichik h/x da unitaz eshik qarshisiga sigʻishi uchun)
    const mid: XY = [(d.h[0] + d.a[0]) / 2 + d.n[0] * sg * 0.3, (d.h[1] + d.a[1]) / 2 + d.n[1] * sg * 0.3];
    const rm = L.rooms.find(q => mid[0] > q.r[0] && mid[0] < q.r[2] && mid[1] > q.r[1] && mid[1] < q.r[3]);
    const c0 = rm && (WET.includes(rm.kind) || rm.kind === 'garderob') ? 0.6 : CLR;
    // 01.11 (egasi: «kirganda eshikdan keyin karavot turishi ergonomik emas»): yashash tomonida 1,0 m chuqurlik va yon tomonlarga 0,4 m;
    // hoʻl xonada 0,6 m (yon tomonga kengaymaydi — 1,3 m eni vannaxonada dush sigʻishi uchun)
    const dep = sg > 0 && d.kind === 'swing' ? Math.max(d.w, c0 === CLR ? 1.0 : c0) : c0 === CLR ? 1.0 : c0, nn: XY = [d.n[0] * sg * dep, d.n[1] * sg * dep];
    const lat = c0 === CLR ? 0.4 : 0, uu: XY = [(d.a[0] - d.h[0]) / (d.w || 1), (d.a[1] - d.h[1]) / (d.w || 1)], h0: XY = [d.h[0] - uu[0] * lat, d.h[1] - uu[1] * lat], a0: XY = [d.a[0] + uu[0] * lat, d.a[1] + uu[1] * lat];
    if (c0 < CLR && !(sg > 0 && d.kind === 'swing')) soft.add(boxes.length);   // hoʻl xona ichidagi maydoncha — unitaz sigʻmasa boʻshatiladi
    const xs = [h0[0], a0[0], h0[0] + nn[0], a0[0] + nn[0]], ys = [h0[1], a0[1], h0[1] + nn[1], a0[1] + nn[1]];
    // 3.11: maydoncha eshik ochiladigan xona ichida — yon tomonga 0,4 m kengayishi devor ortidagi qoʻshni xonaga oʻtmaydi
    // (tor 2,6 m yotoqxonada qoʻshni xona eshigi maydonchasi karavotni toʻsib qoʻyardi)
    const bx: [number, number, number, number] = [Math.min(...xs) - 0.05, Math.min(...ys) - 0.05, Math.max(...xs) + 0.05, Math.max(...ys) + 0.05];
    if (rm && !rm.poly) { bx[0] = Math.max(bx[0], rm.r[0] - 0.05); bx[1] = Math.max(bx[1], rm.r[1] - 0.05); bx[2] = Math.min(bx[2], rm.r[2] + 0.05); bx[3] = Math.min(bx[3], rm.r[3] + 0.05); }
    boxes.push(bx);
  }
  // eshiksiz oʻtish (dahliz → yoʻlak va h.k.): oʻrtadagi ≤ 1 m qismining ikkala tomonida 0,9 m
  for (const wl of L.walls) {
    const dx = wl.b[0] - wl.a[0], dy = wl.b[1] - wl.a[1], len = Math.hypot(dx, dy); if (len < 1e-6) continue;
    const ux = dx / len, uy = dy / len;
    for (const c of wl.cuts) {
      if (c.k !== 'open') continue;
      const m = c.s + c.w / 2, hw = Math.min(c.w, 1.0) / 2, p: XY = [wl.a[0] + ux * (m - hw), wl.a[1] + uy * (m - hw)], q: XY = [wl.a[0] + ux * (m + hw), wl.a[1] + uy * (m + hw)];
      const xs = [p[0], q[0], p[0] - uy * CLR, q[0] - uy * CLR, p[0] + uy * CLR, q[0] + uy * CLR], ys = [p[1], q[1], p[1] + ux * CLR, q[1] + ux * CLR, p[1] - ux * CLR, q[1] - ux * CLR];
      boxes.push([Math.min(...xs) - 0.05, Math.min(...ys) - 0.05, Math.max(...xs) + 0.05, Math.max(...ys) + 0.05]);
    }
  }
  boxes.push([L.entry[0] - 0.6, L.entry[1] - 1.1, L.entry[0] + 0.6, L.entry[1]]);
  // 01.11 (egasi: «mebel orqasidagi devor mebeldan kalta»): buyumning orqa qirrasi butun uzunligi boʻylab devorga tayanishi shart —
  // ichki devor boʻlaklari (eshik va oʻtish kesiklarisiz) yoki kvartiraning tashqi devori (kirish eshigidan tashqari)
  const RB = L.rooms.length ? [Math.min(...L.rooms.map(q => q.r[0])), Math.min(...L.rooms.map(q => q.r[1])), Math.max(...L.rooms.map(q => q.r[2])), Math.max(...L.rooms.map(q => q.r[3]))] : [0, 0, 0, 0];
  const backed = (p: XY, q: XY): boolean => {
    const Lb = Math.hypot(q[0] - p[0], q[1] - p[1]); if (Lb < 1e-6) return true;
    const u: XY = [(q[0] - p[0]) / Lb, (q[1] - p[1]) / Lb], tol = T / 2 + 0.1, iv: [number, number][] = [];
    const off = (a: XY) => Math.abs((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]), tt = (a: XY) => (a[0] - p[0]) * u[0] + (a[1] - p[1]) * u[1];
    for (const [a, b] of walls) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; if (Math.abs(((b[0] - a[0]) * u[1] - (b[1] - a[1]) * u[0]) / l) > 0.02 || off(a) > tol) continue; iv.push([Math.min(tt(a), tt(b)), Math.max(tt(a), tt(b))]); }
    // tashqi devor: xonalar chegaralovchi toʻrtburchagi qirrasida
    const ext = Math.abs(u[1]) < 0.02 ? Math.min(Math.abs(p[1] - RB[1]), Math.abs(p[1] - RB[3])) < tol : Math.abs(u[0]) < 0.02 ? Math.min(Math.abs(p[0] - RB[0]), Math.abs(p[0] - RB[2])) < tol : false;
    if (ext) { if (off(L.entry) < tol + 0.1) { const te = tt(L.entry); if (te > -0.55 && te < Lb + 0.55) { iv.push([-1e3, te - 0.55], [te + 0.55, 1e3]); } else iv.push([-1e3, 1e3]); } else iv.push([-1e3, 1e3]); }
    iv.sort((x, y) => x[0] - y[0]); let c = 0.03;
    for (const [x0, x1] of iv) { if (x0 > c) break; c = Math.max(c, x1); if (c >= Lb - 0.03) return true; }
    return c >= Lb - 0.03;
  };
  const hit = (b: [number, number, number, number]) => live().some(x => b[0] < x[2] - 1e-3 && b[2] > x[0] + 1e-3 && b[1] < x[3] - 1e-3 && b[3] > x[1] + 1e-3);
  const T2 = T / 2 + 0.03;
  /** xona r ichida, side devoriga taqalgan w (devor boʻylab) × d (chuqurlik) buyum; at — devor boʻylab nisbiy joy (0…1) yoki roʻyxat */
  const put = (r: [number, number, number, number], poly: XY[] | undefined, side: 'v0' | 'v1' | 'u0' | 'u1', w: number, d: number, k: FurnKind, ats: number[] = [0.5, 0.15, 0.85, 0.3, 0.7, 0.02, 0.98]): boolean => {
    const [u0, v0, u1, v1] = [r[0] + T2, r[1] + T2, r[2] - T2, r[3] - T2], along = side[0] === 'v' ? u1 - u0 : v1 - v0, deep = side[0] === 'v' ? v1 - v0 : u1 - u0;
    if (w > along || d > deep - (['wc', 'sink', 'washer', 'shower', 'tub', 'shelf'].includes(k) ? 0.35 : 0.6)) return false;
    for (const at of ats) {
      const s0 = (side[0] === 'v' ? u0 : v0) + (along - w) * at;
      let b: [number, number, number, number], ring: XY[];
      if (side === 'v0') { b = [s0, v0, s0 + w, v0 + d]; ring = [[s0 + w, v0], [s0, v0], [s0, v0 + d], [s0 + w, v0 + d]]; }
      else if (side === 'v1') { b = [s0, v1 - d, s0 + w, v1]; ring = [[s0, v1], [s0 + w, v1], [s0 + w, v1 - d], [s0, v1 - d]]; }
      else if (side === 'u0') { b = [u0, s0, u0 + d, s0 + w]; ring = [[u0, s0], [u0, s0 + w], [u0 + d, s0 + w], [u0 + d, s0]]; }
      else { b = [u1 - d, s0, u1, s0 + w]; ring = [[u1, s0 + w], [u1, s0], [u1 - d, s0], [u1 - d, s0 + w]]; }
      if (hit(b) || live().some(x => b[0] < x[2] && b[2] > x[0] && b[1] < x[3] && b[3] > x[1])) continue;
      if (poly && !ring.every(p => inPoly(p, poly))) continue;
      // 01.11: qiya (ponasimon) kvartira — buyum haqiqiy kontur ichida (xona toʻrtburchagi qiya devordan tashqariga chiqadi)
      if (aring && !ring.every(p => { const c: XY = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], dx = c[0] - p[0], dy = c[1] - p[1], l = Math.hypot(dx, dy) || 1; return inPoly([p[0] + dx / l * 0.12, p[1] + dy / l * 0.12], aring); })) continue;
      if (k !== 'table' && !backed(ring[0], ring[1])) continue;
      // 01.11: oldida foydalanish maydoni (unitaz, rakovina — 0,45 m; kir mashinasi, karavot, divan — 0,5 m; oshxona qatori — 0,6 m)
      // xona ichida boʻlishi va boshqa buyumga tegmasligi shart; keyin u band qilinadi — keyingi buyum unga qoʻyilmaydi
      // tor xonada (1,2 × 1,2 m h/x) maydon qisqaradi, lekin 0,3 m dan kam emas
      const dd = Math.min(FRONT[k] ?? 0, deep - d);
      if ((FRONT[k] ?? 0) > 0 && dd < 0.3) continue;
      if (dd > 0) {
        const fc: [number, number, number, number] = side === 'v0' ? [b[0], b[3], b[2], b[3] + dd] : side === 'v1' ? [b[0], b[1] - dd, b[2], b[1]] : side === 'u0' ? [b[2], b[1], b[2] + dd, b[3]] : [b[0] - dd, b[1], b[0], b[3]];
        if (fc[0] < u0 - 1e-3 || fc[2] > u1 + 1e-3 || fc[1] < v0 - 1e-3 || fc[3] > v1 + 1e-3) continue;
        if (fboxes.some(x => fc[0] < x[2] - 1e-3 && fc[2] > x[0] + 1e-3 && fc[1] < x[3] - 1e-3 && fc[3] > x[1] + 1e-3)) continue;
        boxes.push(b, fc); fboxes.push(b); out.push({ k, ring }); return true;
      }
      boxes.push(b); fboxes.push(b); out.push({ k, ring }); return true;
    }
    return false;
  };
  const tryAll = (r: [number, number, number, number], poly: XY[] | undefined, sides: ('v0' | 'v1' | 'u0' | 'u1')[], w: number, d: number, k: FurnKind) => sides.some(sd => put(r, poly, sd, w, d, k));
  // unitaz shart: sigʻmasa — eshik ichkarisidagi maydoncha boʻshatilib qayta urinadi
  const wc = (r: [number, number, number, number], poly: XY[] | undefined) => { if (tryAll(r, poly, ['v0', 'u1', 'u0', 'v1'], 0.4, 0.65, 'wc')) return; relax = true; tryAll(r, poly, ['v0', 'u1', 'u0', 'v1'], 0.4, 0.65, 'wc'); relax = false; };
  // oshxona qatori (umumiy xonada) — 01.11: birinchi qoʻyiladi, divan va karavot unga moslashadi (studiyada ustma-ust tushardi)
  // 07.12: halqa tartibi put() bilan bir xil — orqa (devor) qirrasi birinchi (ring[0]–ring[1]); mebel sinovi va ko'rsatish shu qirrani tekshiradi
  const fixed = (ring: XY[]) => { if (!backed(ring[0], ring[1])) { const c: XY = [(ring[0][0] + ring[2][0]) / 2, (ring[0][1] + ring[2][1]) / 2], q = L.rooms.find(x => c[0] > x.r[0] - 0.1 && c[0] < x.r[2] + 0.1 && c[1] > x.r[1] - 0.1 && c[1] < x.r[3] + 0.1); if (q) [3.0, 2.4, 1.8].some(w => tryAll(q.r, q.poly, ['v1', 'u0', 'u1', 'v0'], w, 0.6, 'counter')); return; } const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]); const bx: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; boxes.push(bx); fboxes.push(bx); out.push({ k: 'counter', ring }); };
  if (L.kitchen) {
    const [[x0, y0], [x1, y1]] = L.kitchen;
    if (Math.abs(y1 - y0) < 0.01) {
      // gorizontal chiziq: studiyada — sanitariya devori boʻylab qator; umumiy xonada — oshxona zonasi chegarasi, qator ichki devorda
      const um = L.rooms.find(q => q.kind === 'umumiy');
      // 01.11: qator sigʻmasa — qisqaroq (≥ 1,8 m: plita, moyka, ish yuzasi) va boshqa devorlar
      if (um) { const W0 = um.r[2] - um.r[0] - 0.4; [3.6, 3.0, 2.4, 1.8].some(w => w <= W0 + 1e-6 && put(um.r, um.poly, 'v1', Math.min(W0, w), 0.6, 'counter', [0.02, 0.5, 0.98])) || [2.4, 1.8].some(w => tryAll(um.r, um.poly, ['u0', 'u1'], w, 0.6, 'counter')); }
      else fixed([[x1, y0], [x0, y0], [x0, y0 + 0.6], [x1, y0 + 0.6]]);
    } else fixed([[x0, y0], [x0, y1], [x0 + 0.6, y1], [x0 + 0.6, y0]]);
  }
  const small = L.rooms.filter(q => ['master', 'yotoq', 'xona'].includes(q.kind)).length <= 1 && L.rooms.reduce((s, q) => s + (q.r[2] - q.r[0]) * (q.r[3] - q.r[1]), 0) < 45;
  for (const q of L.rooms) {
    const r = q.r, W = r[2] - r[0], H = r[3] - r[1], P = q.poly;
    switch (q.kind) {
      case 'master': case 'yotoq': case 'xona': {
        const dbl = q.kind === 'master' ? 1.8 : W >= 2.9 && H >= 2.9 ? 1.6 : 0.9;
        // karavot boshi ichki devorga (deraza qarshisi) yoki yon devorga
        if (!tryAll(r, P, ['v1', 'u0', 'u1'], dbl, 2.0, dbl < 1 ? 'bed1' : 'bed')) tryAll(r, P, ['v1', 'u0', 'u1'], 0.9, 2.0, 'bed1');
        tryAll(r, P, ['u1', 'u0', 'v1'], Math.min(1.8, Math.max(1.0, H - 2.4)), 0.6, 'shelf');
        if (q.kind === 'xona') tryAll(r, P, ['u0', 'u1'], 2.0, 0.9, 'sofa');
        break;
      }
      case 'umumiy': {
        tryAll(r, P, ['u0', 'u1'], 2.2, 0.9, 'sofa') || tryAll(r, P, ['v1', 'v0'], 2.2, 0.9, 'sofa') || tryAll(r, P, ['u0', 'u1', 'v1', 'v0'], 1.8, 0.85, 'sofa');   // 01.11: qiya (ponasimon) kvartirada qiya devor tomonida divan sigʻmaydi — boshqa devorlar, kichikroq divan
        // stol: oshxona qatori va divan orasida, xona oʻrtasida
        // 13.11 (egasi): studiya va kichik (< 45 m²) bir xonali kvartirada — dumaloq stol 4 stul bilan (#416, 1,0 × 1,0 m), aks holda 1,4 × 0,8 m (#422)
        const cx = (r[0] + r[2]) / 2, cy = r[1] + H * 0.68, hw = small ? 0.5 : 0.7, hd = small ? 0.5 : 0.4, b: [number, number, number, number] = [cx - hw, cy - hd, cx + hw, cy + hd];
        if (W >= (small ? 2.8 : 3.2) && !hit(b) && !boxes.some(x => b[0] < x[2] && b[2] > x[0] && b[1] < x[3] && b[3] > x[1])) { boxes.push(b); fboxes.push(b); out.push({ k: 'table', ring: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]] }); }
        break;
      }
      case 'oshxona': tryAll(r, P, ['v1', 'u0', 'u1'], Math.min(3.0, Math.max(W, H) - 0.6), 0.6, 'counter'); if (small) tryAll(r, P, ['v0', 'u0', 'u1'], 1.8, 1.8, 'table'); else tryAll(r, P, ['v0'], 1.2, 0.8, 'table'); break;
      case 'vanna': if (!tryAll(r, P, ['u0', 'u1', 'v0', 'v1'], 1.7, 0.75, 'tub')) tryAll(r, P, ['u0', 'u1', 'v0', 'v1'], 0.9, 0.9, 'shower'); tryAll(r, P, ['v0', 'u1', 'u0', 'v1'], 0.5, 0.45, 'sink'); break;
      case 'sanuzel': {
        // kichik (< 4 m²) — dush, kattasi — vanna; keyin unitaz va rakovina sigʻishi shart
        const bath = (sh: number) => { if (W * H < 4 || !tryAll(r, P, ['u0', 'u1', 'v0', 'v1'], 1.7, 0.75, 'tub')) tryAll(r, P, ['u0', 'u1', 'v0', 'v1'], sh, sh, 'shower'); };
        const n0 = out.length, b0 = boxes.length, f0 = fboxes.length;
        bath(0.9); wc(r, P);
        // 06.12 (2,2 × 1,7 m sanuzel, eshik tor tomonda): 0,9 m dush qoʻyilgach unitazga joy qolmadi — kichikroq dush (0,8 m) bilan qayta;
        // ikkalasi ham sigʻmasa — avvalgi natija (dush bor, unitaz yoʻq — tekshiruvda «unitaz sigʻmaydi»), xulq oʻzgarmaydi
        if (!out.slice(n0).some(f => f.k === 'wc')) {
          const keep = { out: out.slice(n0), boxes: boxes.slice(b0), fboxes: fboxes.slice(f0) };
          out.length = n0; boxes.length = b0; fboxes.length = f0; bath(0.8); wc(r, P);
          if (!(out.slice(n0).some(f => f.k === 'wc') && out.slice(n0).some(f => f.k === 'shower' || f.k === 'tub'))) { out.length = n0; boxes.length = b0; fboxes.length = f0; out.push(...keep.out); boxes.push(...keep.boxes); fboxes.push(...keep.fboxes); }
        }
        tryAll(r, P, ['u1', 'v0', 'u0', 'v1'], 0.5, 0.45, 'sink'); break; }
      case 'hx': wc(r, P); break;
      case 'kir': tryAll(r, P, ['v0', 'u1', 'u0', 'v1'], 0.6, 0.6, 'washer'); tryAll(r, P, ['v0', 'u1', 'u0', 'v1'], 0.6, 0.6, 'washer'); break;
      // 13.11 (egasi): garderob xonasida — garderob shkafi (#562, 0,6 m chuqur); sigʻmasa — eski 0,5 m javon
      case 'garderob': tryAll(r, P, ['u0', 'u1', 'v0', 'v1'], Math.max(W, H) - 0.4, 0.6, 'wardrobe') || tryAll(r, P, ['u0', 'u1', 'v0', 'v1'], Math.max(W, H) - 0.4, 0.5, 'shelf'); break;
      case 'prixojaya': tryAll(r, P, ['u0', 'u1', 'v0'], 1.0, 0.35, 'shelf'); break;
    }
  }
  return CHOOSING && out.some(f => FIXED_FURN.includes(f.k)) ? out : prune(L, walls, out);
}

/**
 * 01.11 (egasi: «mebel barcha rejalarda toʻgʻri tushadimi»): oʻtish tekshiruvi — 5 sm panjara, 0,28 m radiusli «odam» markazi
 * kirishdan har xonaga va asosiy jihozlar (karavot, divan, unitaz, vanna/dush, rakovina, oshxona qatori) yoniga yeta oladimi.
 * Yetolmasa — ikkinchi darajali buyumlar (javon, stol, kir mashinasi, xonadagi divan) birma-bir olib tashlanadi, agar yoʻl ochilsa.
 */
const KEY_FURN: FurnKind[] = ['bed', 'bed1', 'sofa', 'wc', 'tub', 'shower', 'sink', 'counter'];
/** 07.12: tezlik — xonalar, devorlar va chet (mebeldan tashqari) toʻsiqlari bir marta, faqat har birining chegara qutisi ichida rasterlanadi
 *  (avval har katakda barcha devorlar tekshirilardi); natija avvalgisi bilan bir xil. prune() bitta asosni har mebel varianti uchun qayta ishlatadi */
type FBase = { x0: number; y0: number; nx: number; ny: number; N: number; base: Uint8Array };
const FB_C = 0.05;
function fbBase(L: { rooms: { r: [number, number, number, number]; poly?: XY[] }[]; entry: XY }, walls: [XY, XY][]): FBase {
  const C = FB_C;
  const x0 = Math.min(...L.rooms.map(q => q.r[0])), y0 = Math.min(...L.rooms.map(q => q.r[1])), x1 = Math.max(...L.rooms.map(q => q.r[2])), y1 = Math.max(...L.rooms.map(q => q.r[3]));
  const nx = Math.ceil((x1 - x0) / C) + 1, ny = Math.ceil((y1 - y0) / C) + 1, N = nx * ny;
  const inR = new Uint8Array(N), base = new Uint8Array(N);
  const I0 = (x: number) => Math.max(0, Math.floor((x - x0) / C) - 1), I1 = (x: number) => Math.min(nx - 1, Math.ceil((x - x0) / C) + 1);
  const J0 = (y: number) => Math.max(0, Math.floor((y - y0) / C) - 1), J1 = (y: number) => Math.min(ny - 1, Math.ceil((y - y0) / C) + 1);
  for (const r of L.rooms) for (let j = J0(r.r[1]); j <= J1(r.r[3]); j++) for (let i = I0(r.r[0]); i <= I1(r.r[2]); i++) {
    const c = j * nx + i; if (inR[c]) continue; const p: XY = [x0 + i * C, y0 + j * C];
    if (p[0] > r.r[0] - 1e-6 && p[0] < r.r[2] + 1e-6 && p[1] > r.r[1] - 1e-6 && p[1] < r.r[3] + 1e-6 && (!r.poly || inPoly(p, r.poly))) inR[c] = 1;
  }
  for (let c = 0; c < N; c++) { const px = x0 + (c % nx) * C, py = y0 + ((c / nx) | 0) * C; if (!inR[c] || px < x0 + 0.05 || px > x1 - 0.05 || py < y0 + 0.05 || py > y1 - 0.05) base[c] = 1; }
  const rad = T / 2 + 0.005;
  for (const [a, b] of walls) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
    for (let j = J0(Math.min(a[1], b[1]) - rad); j <= J1(Math.max(a[1], b[1]) + rad); j++) for (let i = I0(Math.min(a[0], b[0]) - rad); i <= I1(Math.max(a[0], b[0]) + rad); i++) {
      const c = j * nx + i; if (base[c]) continue; const px = x0 + i * C, py = y0 + j * C, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2));
      if (Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t) < rad) base[c] = 1;
    }
  }
  return { x0, y0, nx, ny, N, base };
}
export function furnBlocked(L: { rooms: { r: [number, number, number, number]; poly?: XY[] }[]; entry: XY }, walls: [XY, XY][], F: Furn[], B0?: FBase): number {
  const C = FB_C, R = 0.28;
  if (!L.rooms.length) return 0;
  const B = B0 ?? fbBase(L, walls), { x0, y0, nx, ny, N } = B, P = (c: number): XY => [x0 + (c % nx) * C, y0 + ((c / nx) | 0) * C];
  const bb = F.map(f => { const xs = f.ring.map(p => p[0]), ys = f.ring.map(p => p[1]); return [Math.min(...xs) + 0.02, Math.min(...ys) + 0.02, Math.max(...xs) - 0.02, Math.max(...ys) - 0.02]; });
  const blk = B.base.slice();
  for (const b of bb) for (let j = Math.max(0, Math.floor((b[1] - y0) / C) - 1); j <= Math.min(ny - 1, Math.ceil((b[3] - y0) / C) + 1); j++) for (let i = Math.max(0, Math.floor((b[0] - x0) / C) - 1); i <= Math.min(nx - 1, Math.ceil((b[2] - x0) / C) + 1); i++) {
    const px = x0 + i * C, py = y0 + j * C; if (px > b[0] && px < b[2] && py > b[1] && py < b[3]) blk[j * nx + i] = 1;
  }
  // toʻsiqdan masofa — 3×3 chamfer (C, 1,414·C) ikki oʻtishda (avvalgi navbatli boʻshatish bilan bir xil masofa)
  const dist = new Float32Array(N), d1 = C, d2 = 1.414 * C;
  for (let c = 0; c < N; c++) dist[c] = blk[c] ? 0 : 1e9;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i; let v = dist[c]; if (v === 0) continue;
    if (i > 0) v = Math.min(v, dist[c - 1] + d1);
    if (j > 0) { v = Math.min(v, dist[c - nx] + d1); if (i > 0) v = Math.min(v, dist[c - nx - 1] + d2); if (i < nx - 1) v = Math.min(v, dist[c - nx + 1] + d2); }
    dist[c] = v; }
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const c = j * nx + i; let v = dist[c]; if (v === 0) continue;
    if (i < nx - 1) v = Math.min(v, dist[c + 1] + d1);
    if (j < ny - 1) { v = Math.min(v, dist[c + nx] + d1); if (i < nx - 1) v = Math.min(v, dist[c + nx + 1] + d2); if (i > 0) v = Math.min(v, dist[c + nx - 1] + d2); }
    dist[c] = v; }
  let s = -1, best = 1.2;
  for (let c = 0; c < N; c++) if (dist[c] >= R) { const p = P(c), d = Math.hypot(p[0] - L.entry[0], p[1] - L.entry[1]); if (d < best) { best = d; s = c; } }
  if (s < 0) return 99;
  const seen = new Uint8Array(N), st = [s]; seen[s] = 1;
  while (st.length) { const c = st.pop()!, i = c % nx, j = (c / nx) | 0; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { if (a < 0 || b < 0 || a >= nx || b >= ny) continue; const e = b * nx + a; if (!seen[e] && dist[e] >= R) { seen[e] = 1; st.push(e); } } }
  // 07.12 (tezlik): yetib boriladigan kataklar boʻyicha tekshiruv — faqat xona / mebel atrofidagi kataklarda (natija avvalgi bilan bir xil)
  const anyIn = (x0b: number, y0b: number, x1b: number, y1b: number, pred: (px: number, py: number) => boolean) => {
    for (let j = Math.max(0, Math.floor((y0b - y0) / C) - 1); j <= Math.min(ny - 1, Math.ceil((y1b - y0) / C) + 1); j++)
      for (let i = Math.max(0, Math.floor((x0b - x0) / C) - 1); i <= Math.min(nx - 1, Math.ceil((x1b - x0) / C) + 1); i++) { const c = j * nx + i; if (seen[c] && pred(x0 + i * C, y0 + j * C)) return true; }
    return false;
  };
  let bad = 0;
  for (const r of L.rooms) if ((r.r[2] - r.r[0]) * (r.r[3] - r.r[1]) > 1.2 && !anyIn(r.r[0], r.r[1], r.r[2], r.r[3], (px, py) => px > r.r[0] && px < r.r[2] && py > r.r[1] && py < r.r[3])) bad++;
  F.forEach((f, i) => { if (!KEY_FURN.includes(f.k)) return; const b = bb[i], e = R + 0.25; if (!anyIn(b[0] - e, b[1] - e, b[2] + e, b[3] + e, (px, py) => Math.hypot(Math.max(b[0] - px, 0, px - b[2]), Math.max(b[1] - py, 0, py - b[3])) < e)) bad++; });
  return bad;
}

function prune(L: Local, walls: [XY, XY][], F: Furn[]): Furn[] {
  const LL = { rooms: L.rooms, entry: L.entry as XY };
  const B = LL.rooms.length ? fbBase(LL, walls) : undefined;
  let cur = F, b0 = furnBlocked(LL, walls, cur, B);
  if (!b0) return cur;
  const roomOf = (f: Furn) => { const c: XY = [f.ring.reduce((t, p) => t + p[0], 0) / f.ring.length, f.ring.reduce((t, p) => t + p[1], 0) / f.ring.length]; return L.rooms.find(q => c[0] > q.r[0] && c[0] < q.r[2] && c[1] > q.r[1] && c[1] < q.r[3])?.kind; };
  const rank = (f: Furn) => f.k === 'shelf' && ['prixojaya', 'xoll'].includes(roomOf(f) ?? '') ? 0 : f.k === 'shelf' || f.k === 'wardrobe' ? 1 : f.k === 'table' ? 2 : f.k === 'washer' ? 3 : f.k === 'sofa' && roomOf(f) === 'xona' ? 4 : 9;
  for (const f of [...F].filter(f => rank(f) < 9).sort((a, b) => rank(a) - rank(b))) {
    const next = cur.filter(x => x !== f), b1 = furnBlocked(LL, walls, next, B);
    if (b1 < b0) { cur = next; b0 = b1; if (!b0) break; }
  }
  return cur;
}

/** Devorlar (kesiklar bilan) → devor boʻlaklari va eshiklar; past qavatli uy rejalari (lowplan) ham shundan foydalanadi */
export type WallCut = Cut;
export function buildWalls(walls: { a: XY; b: XY; cuts: Cut[] }[]): { walls: [XY, XY][]; doors: InDoor[] } { return build({ rooms: [], walls, entry: [0, 0], master: false }); }

/** Eshik yoylari toʻqnashuvi: boshqa yoyga yoki devorga (V10d dagi tekshiruv) — toʻqnashgan hoʻl xona eshigi surmaga aylanadi */
export function doorClashes(doors: InDoor[], walls: [XY, XY][], ring?: XY[]): number[] {
  const pts = (d: InDoor) => { const out: XY[] = []; const u: XY = [(d.a[0] - d.h[0]) / d.w, (d.a[1] - d.h[1]) / d.w]; for (let i = 1; i < 9; i++) for (let j = 1; j < 9; j++) { const r = d.w * i / 9, th = Math.PI / 2 * j / 9.5; out.push([d.h[0] + r * (Math.cos(th) * u[0] + Math.sin(th) * d.n[0]), d.h[1] + r * (Math.cos(th) * u[1] + Math.sin(th) * d.n[1])]); } return out.filter(p => (p[0] - d.h[0]) * d.n[0] + (p[1] - d.h[1]) * d.n[1] > 0.08); };
  const inside = (p: XY, d: InDoor) => { const vx = p[0] - d.h[0], vy = p[1] - d.h[1], u: XY = [(d.a[0] - d.h[0]) / d.w, (d.a[1] - d.h[1]) / d.w], a = vx * u[0] + vy * u[1], b = vx * d.n[0] + vy * d.n[1]; return a > 0.02 && b > 0.02 && a * a + b * b < d.w * d.w; };
  const segs: [XY, XY, number][] = walls.map(([a, b]) => [a, b, T]);
  if (ring) for (let i = 0; i < ring.length; i++) segs.push([ring[i], ring[(i + 1) % ring.length], 0.1]);
  const inWall = (p: XY) => segs.some(([a, b, t]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, vx = p[0] - a[0], vy = p[1] - a[1], s = (vx * dx + vy * dy) / L, q = (-vx * dy + vy * dx) / L; return s > 0.001 && s < L - 0.001 && Math.abs(q) < t / 2 - 0.001; });
  const bad = new Set<number>();
  doors.forEach((d, i) => {
    if (d.kind === 'slide') return;
    const P = pts(d);
    if (d.kind === 'swing' && P.some(inWall)) bad.add(i);
    doors.forEach((e, j) => { if (j > i && e.kind !== 'slide' && P.some(p => inside(p, e))) { bad.add(i); bad.add(j); } });
  });
  return [...bad];
}

/** oxirgi rad etish sababi (testlar va tahlil uchun) */
export let lastWhy = '';
/** Kvartira ichki rejasi; mos kelmasa (burchak, L shakl, juda tor) — null */
/**
 * Ikki fasadli (skvoznoy) kvartira (31.10, V10d 8-reja): bir fasadda umumiy xona butun eni boʻylab, ikkinchisida yotoqlar;
 * oʻrtada kirish (yon devordan) — prixojaya, hoʻl xonalar va xoll. Mahalliy: u — fasad boʻylab, v — A fasaddan B fasadgacha.
 */
function throughInterior(a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  const ms = a.mods.map(i => mods[i]).filter(Boolean);
  const dirs: { U: XY; m: FacadeMod[] }[] = [];
  for (const m of ms) { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy); if (l < 0.3) continue; const U: XY = [dx / l, dy / l], g = dirs.find(q => Math.abs(q.U[0] * U[0] + q.U[1] * U[1]) > 0.995); if (g) g.m.push(m); else dirs.push({ U, m: [m] }); }
  const g = dirs.find(q => q.m.length >= 2); if (!g) return null;
  const U = g.U, N0: XY = [-U[1], U[0]], m0 = g.m[0];
  const lu0 = (p: XY) => (p[0] - m0.a[0]) * U[0] + (p[1] - m0.a[1]) * U[1], lv0 = (p: XY) => (p[0] - m0.a[0]) * N0[0] + (p[1] - m0.a[1]) * N0[1];
  const L = a.ring.map(p => [lu0(p), lv0(p)] as XY), u0 = Math.min(...L.map(p => p[0])), u1 = Math.max(...L.map(p => p[0])), v0 = Math.min(...L.map(p => p[1])), v1 = Math.max(...L.map(p => p[1]));
  const W = u1 - u0, D = v1 - v0;
  // 3.11: tor (3,0–4,2 m) ikki fasadli kvartira ham (torets kvartirasi): xona fasadda butun eni boʻylab — ShNQ 2.08.01-24, 36-band: eni ≥ 3 m
  if (area(a.ring) / (W * D) < 0.9 || D < 9 || D > 18 || W < NORM.liveW + T || W > 12) return null;
  // ikki qarama-qarshi fasad: modullar v0 va v1 chiziqlarida
  const onA = g.m.filter(m => Math.abs(lv0(m.a) - v0) < 0.35), onB = g.m.filter(m => Math.abs(lv0(m.a) - v1) < 0.35);
  if (!onA.length || !onB.length) return null;
  // kirish — yon devorda (u0 yoki u1), oʻrta qismda
  const du = lu0(a.door) - u0, dv = lv0(a.door) - v0;
  const side = du < 0.35 ? 0 : du > W - 0.35 ? 1 : -1; if (side < 0) return null;
  const k = Math.max(1, Math.min(4, a.rooms || 1)), bed = Math.max(1, k - 1), net = a.area * 0.85;
  const winsOf = (list: FacadeMod[]) => list.filter(m => !m.blind).map(m => { const x0 = lu0(m.a) - u0, x1 = lu0(m.b) - u0, lo = Math.max(0, Math.min(x0, x1)), hi = Math.min(W, Math.max(x0, x1)), c = (lo + hi) / 2, hw = Math.min(1.6, (hi - lo) * 0.5) / 2; return [c - hw, c + hw] as [number, number]; }).filter(([p, q]) => q - p > 0.5);
  // umumiy xona qaysi fasadda: kirish oʻrta qismga tushadigan tomon (A — v kichik)
  const aK = k <= 1 ? 18 : k === 2 ? 22 : k === 3 ? 25 : 27;
  let dK = Math.max(3.6, Math.min(5.5, aK / W)), dB = Math.max(3.3, Math.min(4.4, D - dK - 2.8));
  const midOk = (vd: number) => vd > dK + 0.6 && vd < D - dB - 0.6;
  let flipV = false;
  if (!midOk(dv)) { if (midOk(D - dv)) flipV = true; else return null; }
  const vd = flipV ? D - dv : dv, winsK = winsOf(flipV ? onB : onA), winsBd = winsOf(flipV ? onA : onB);
  // 1.11 (egasi: «choʻzilib ketgan sanuzel»): chuqur (14–18 m) kvartirada oʻrta hoʻl zona ≤ 2,8 m — ortgani avval yotoqlarga
  // (≤ 5,2 m), keyin umumiy xonaga (≤ 7 m); kirish eshigi prixojayada qolsin (dK ≤ eshik − 0,9, yotoqlar ≥ eshik + 0,9);
  // qolgani — prixojayadan kiriladigan garderob tasmasi
  const hallW = (Math.max(1, k - 1) >= 2 || W - Math.min(2.2, W * 0.32) > 3.4) ? (D - dK - dB - CORR_H - 2.8 >= 0.6 ? CORR_H : H_MIN) : 0;   // 07.11: yoʻlak 1,4 m (joy yetsa — hoʻl zona ≥ 3,4 m qoladi)
  let gard = 0;
  { let sur = D - dK - dB - hallW - 2.8;
    if (sur > 0) { const b2 = Math.min(sur, Math.max(0, Math.min(5.2, D - vd - 0.9 - hallW) - dB)); dB += b2; sur -= b2;
      const k2 = Math.min(sur, Math.max(0, Math.min(NORM.depth1, vd - 0.9, 30.5 / Math.max(1, W - T) + T) - dK)); dK += k2; sur -= k2; if (sur > 0.05) gard = sur; } }   // 07.12: umumiy xona ≤ 31 m² (sof)   // 3.11: SanQvaN 97-band — umumiy xona chuqurligi ≤ 6 m (oldin 7)
  if (!winsK.length || !winsBd.length) return null;
  const m1 = D - dB, wp0 = Math.max(NORM.hallW + T, Math.min(2.2, W * 0.32));   // 3.11: 40-band — dahliz sof eni ≥ 1,4 m
  // 3.11: xollsiz (tor) variantda sanuzel ≤ 6,5 m² (ANDOZA): oʻrta zona sayoz boʻlsa ortgan en prixojayaga
  const hz0 = m1 - dK - (gard >= 1.2 ? gard : 0);
  const wp = !(bed >= 2 || W - wp0 > 3.4) && (W - wp0) * hz0 > CAP.sanuzel && hz0 - 6.5 / (W - wp0) < 1.0 ? Math.min(W - 2.2, Math.max(wp0, W - 6.5 / hz0)) : wp0;
  let Lc: Local = { rooms: [], walls: [], entry: [0, vd], master: false };
  const room = (x0: number, y0: number, x1: number, y1: number, kind: InKind) => Lc.rooms.push({ r: [x0, y0, x1, y1], kind });
  const wall = (x0: number, y0: number, x1: number, y1: number, cuts: Cut[] = []) => Lc.walls.push({ a: [x0, y0], b: [x1, y1], cuts });
  room(0, 0, W, dK, k <= 1 ? 'xona' : 'umumiy');
  Lc.kitchen = [[W - 0.6, 0.6], [W - 0.6, dK - 0.2]];
  room(0, dK, wp, m1, 'prixojaya');
  wall(0, dK, W, dK, [{ k: 'open', s: 0.2, w: wp - 0.4 }]);
  // garderob tasmasi (chuqur kvartira): umumiy xona devori ortida, eshigi prixojayadan; hoʻl xonalar undan keyin
  const wTop = dK + (gard >= 1.2 ? gard : 0);
  if (gard >= 1.2) { room(wp, dK, W, wTop, 'garderob'); wall(wp, wTop, W, wTop); }
  // yotoqlar (B fasad)
  const cuts = [0]; for (let i = 1; i < bed; i++) { const t = pickCut(W * i / bed, cuts[i - 1] + 2.6, W - (bed - i) * 2.6, [], winsBd); if (t === null) return null; cuts.push(t); } cuts.push(W);
  for (let i = 0; i < bed; i++) { if (cuts[i + 1] - cuts[i] < 2.55 || !hasWin(cuts[i], cuts[i + 1], winsBd)) return null; room(cuts[i], m1, cuts[i + 1], D, k <= 1 ? 'oshxona' : 'yotoq'); if (i > 0) wall(cuts[i], m1, cuts[i], D); }
  const doorsM: Cut[] = [];
  if (bed >= 2 || W - wp > 3.4) {
    // xoll — yotoqlar oldida, hoʻl xonalar umumiy xona tomonida
    const hd = hallW || H_MIN, h0 = m1 - hd;
    if (h0 - wTop < 1.4) return null;
    room(wp, h0, W, m1, 'xoll');
    wall(wp, dK, wp, m1, [...(wTop > dK ? [{ k: 'door' as const, s: 0.25, w: Math.min(0.7, wTop - dK - 0.5), side: 1 as const, hinge: 0 as const }] : []), { k: 'open', s: h0 - dK + 0.05, w: hd - 0.1 }]);
    // 07.12 (burchak seksiyasi qisqa qoʻli 6 × 15 m: «sanuzel 10,7 > 7 m²» — 3x rad etilib 2x boʻlardi): hoʻl qator ≥ 3,8 m dan vanna + h/x;
    // torrogʻida sanuzel ≤ 7 m² (ANDOZA), qolgani — kiyimxona (≥ 0,9 m)
    const Lw = W - wp, hz = h0 - wTop, swN = Math.max(2.2, CAP.sanuzel / Math.max(0.5, hz));
    const parts: [number, InKind][] = Lw >= 3.8 ? wetRow(Lw, 'sanuzel', hz) : Lw * hz > CAP.sanuzel && Lw - swN >= 0.9 ? [[swN, 'sanuzel'], [Lw - swN, 'garderob']] : [[Lw, 'sanuzel']];
    let x = wp; const wc: Cut[] = [];
    parts.forEach(([w, kind], i) => { const x1 = i === parts.length - 1 ? W : x + w; room(x, wTop, x1, h0, kind); if (x > wp) wall(x, wTop, x, h0); wc.push({ k: 'door', s: x - wp + 0.12, w: Math.min(kind === 'hx' ? 0.6 : 0.7, x1 - x - 0.25), side: 1, hinge: 0 }); x = x1; });
    wall(wp, h0, W, h0, wc);
    for (let i = 0; i < bed; i++) { const s1 = Math.max(cuts[i] + 0.12, i === 0 ? wp + 0.12 : cuts[i] + 0.12); if (s1 + 0.8 > (i + 1 < bed ? cuts[i + 1] : W) - 0.05) return null; doorsM.push({ k: 'door', s: s1, w: 0.8, side: -1, hinge: 0 }); }
  } else {
    // 3.11: sanuzel ≤ 6,5 m² (ANDOZA) — ortgan chuqurlik prixojayadan kiriladigan kiyimxonaga
    const hz = m1 - wTop, sd0 = 6.5 / Math.max(0.5, W - wp), sd = (W - wp) * hz > CAP.sanuzel && hz - sd0 >= 1.0 ? sd0 : hz;
    room(wp, wTop, W, wTop + sd, 'sanuzel');
    if (sd < hz) { room(wp, wTop + sd, W, m1, 'garderob'); wall(wp, wTop + sd, W, wTop + sd); }
    wall(wp, dK, wp, m1, [...(wTop > dK ? [{ k: 'door' as const, s: 0.25, w: Math.min(0.7, wTop - dK - 0.5), side: 1 as const, hinge: 0 as const }] : []), { k: 'door', s: wTop - dK + 0.25, w: Math.min(0.7, sd - 0.4), side: 1, hinge: 0 },
      ...(sd < hz ? [{ k: 'slide' as const, s: wTop + sd - dK + 0.15, w: Math.min(0.7, hz - sd - 0.3), side: 1 as const, hinge: 0 as const }] : [])]);   // sanuzel eshigi prixojayaga
    doorsM.push({ k: 'door', s: 0.15, w: 0.8, side: -1, hinge: 0 });
  }
  // v = m1 devori: yotoq eshiklari (yo‘nalish +v → side −1 bilan u boʻylab chizilgan devor: n = (0, 1)·(−1)? — devor W → 0 yoʻnalishida)
  wall(W, m1, 0, m1, doorsM.map(c => ({ ...c, s: W - c.s - c.w, hinge: (1 - (c.hinge ?? 0)) as 0 | 1 })));
  // dunyo: side = 1 boʻlsa u teskari (kirish u = 0 da boʻlsin); flipV — v teskari
  const toW = (p: XY): XY => { const u = side === 1 ? W - p[0] : p[0], v = flipV ? D - p[1] : p[1]; const uu = u + u0, vv = v + v0; return [m0.a[0] + U[0] * uu + N0[0] * vv, m0.a[1] + U[1] * uu + N0[1] * vv]; };
  Lc = rep(Lc, a, mods, toW); const b = build(Lc);
  const dirW = (n: XY): XY => { const u = side === 1 ? -n[0] : n[0], v = flipV ? -n[1] : n[1]; return [U[0] * u + N0[0] * v, U[1] * u + N0[1] * v]; };
  const walls = b.walls.map(([p, q]) => [toW(p), toW(q)] as [XY, XY]);
  const doors: InDoor[] = b.doors.map(d => ({ ...d, h: toW(d.h), a: toW(d.a), n: dirW(d.n) }));
  if (a.inner?.slide) doors.forEach((d, i) => { if (d.kind === 'swing' && d.w <= 0.71) doors[i] = { ...d, kind: 'slide' }; });
  for (const i of doorClashes(doors, walls, a.ring)) doors[i] = { ...doors[i], kind: 'slide' };
  const furn = furnish(Lc, b.doors, b.walls).map(f => ({ k: f.k, ring: f.ring.map(toW) }));
  const rooms: InRoom[] = Lc.rooms.map(q => { const [x0, y0, x1, y1] = q.r, ring = [toW([x0, y0]), toW([x1, y0]), toW([x1, y1]), toW([x0, y1])]; return { ring, kind: q.kind, area: Math.max(0, (x1 - x0 - T) * (y1 - y0 - T)), wet: WET.includes(q.kind) }; });
  void net;
  return { rooms, walls, doors, entry: toW([0, vd]), kitchen: Lc.kitchen ? [toW(Lc.kitchen[0]), toW(Lc.kitchen[1])] : undefined, master: false, furn };
}

/**
 * Yon devordan kiriladigan bir xonali kvartira (31.10): fasad — torets yoki qisqa tomon, kirish eshigi fasadga perpendikulyar
 * devorda. Eshik tomonida dahliz (orqa devorgacha), orqada sanitariya xonasi, qolgani — xona (L shakl), oshxona qatori sanitariya devori boʻylab.
 */
function sideInterior(a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  if ((a.rooms || 1) > 1) return null;
  const ms = a.mods.map(i => mods[i]).filter(Boolean);
  const dirs: { U: XY; len: number; m: FacadeMod[] }[] = [];
  for (const m of ms) { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy); if (l < 0.3) continue; const U: XY = [dx / l, dy / l], g = dirs.find(q => q.U[0] * U[0] + q.U[1] * U[1] > 0.995); if (g) { g.len += l; g.m.push(m); } else dirs.push({ U, len: l, m: [m] }); }
  const c = a.ring.reduce((t, p) => [t[0] + p[0] / a.ring.length, t[1] + p[1] / a.ring.length], [0, 0] as XY);
  for (const g of dirs.sort((p, q) => q.len - p.len)) {
    let N: XY = [-g.U[1], g.U[0]]; const m0 = g.m[0];
    if ((c[0] - m0.a[0]) * N[0] + (c[1] - m0.a[1]) * N[1] < 0) N = [-N[0], -N[1]];
    const lu0 = (p: XY) => (p[0] - m0.a[0]) * g.U[0] + (p[1] - m0.a[1]) * g.U[1], lv0 = (p: XY) => (p[0] - m0.a[0]) * N[0] + (p[1] - m0.a[1]) * N[1];
    const u0 = Math.min(...a.ring.map(lu0)), u1 = Math.max(...a.ring.map(lu0)), v0 = Math.min(...a.ring.map(lv0)), v1 = Math.max(...a.ring.map(lv0));
    const W = u1 - u0, D = v1 - v0;
    // 1.11: keng (> 7,5 m) kvartira bir xonali yon-kirish rejasiga tushmasin (70 m² «xona» + 28 m² sanuzel chiqardi)
    if (Math.abs(v0) > 0.35 || area(a.ring) / (W * D) < 0.95 || W < 3.7 || W > 7.5 || D < 5.0 || D > 9) continue;
    const du = lu0(a.door) - u0, vd = lv0(a.door) - v0, at = du < 0.15 ? 0 : du > W - 0.15 ? 1 : -1;
    if (at < 0) continue;
    const s = 2.0, b = D - s, wp = Math.min(1.6, W * 0.35), aa = vd - 0.75;
    if (b < 2.8 || aa < 1.2 || vd + 0.45 > D - 0.2 || W - wp < 2.1) continue;
    // mahalliy: eshik u = W tomonda (at = 0 boʻlsa u teskari)
    let Lc: Local = { rooms: [], walls: [], entry: [W, vd], master: false };
    Lc.rooms.push({ r: [0, 0, W, Math.max(aa, b)], kind: 'xona', poly: [[0, 0], [W, 0], [W, aa], [W - wp, aa], [W - wp, b], [0, b]] });
    // sanuzel eni ≤ 3,0 m; ortgan qism — xonadan kiriladigan kiyimxona
    const sx = Math.max(0, W - wp - 3.0), gx = sx >= 1.0 ? sx : 0;
    Lc.rooms.push({ r: [W - wp, aa, W, D], kind: 'prixojaya' }, { r: [gx, b, W - wp, D], kind: 'sanuzel' });
    if (gx) Lc.rooms.push({ r: [0, b, gx, D], kind: 'garderob' });
    Lc.walls.push({ a: [0, b], b: [W - wp, b], cuts: gx ? [{ k: 'door', s: Math.max(0.1, (gx - 0.7) / 2), w: Math.min(0.7, gx - 0.2), side: 1, hinge: 0 }] : [] }, { a: [W - wp, b], b: [W - wp, D], cuts: [{ k: 'door', s: 0.2, w: Math.min(0.7, s - 0.5), side: -1, hinge: 0 }] });
    if (gx) Lc.walls.push({ a: [gx, b], b: [gx, D], cuts: [] });
    Lc.kitchen = [[0.15, b - 0.65], [W - wp - 0.15, b - 0.65]];
    const toW = (p: XY): XY => { const u = (at === 0 ? W - p[0] : p[0]) + u0, v = p[1] + v0; return [m0.a[0] + g.U[0] * u + N[0] * v, m0.a[1] + g.U[1] * u + N[1] * v]; };
    Lc = rep(Lc, a, mods, toW); const bl = build(Lc);
    const dirW = (n: XY): XY => { const u = at === 0 ? -n[0] : n[0]; return [g.U[0] * u + N[0] * n[1], g.U[1] * u + N[1] * n[1]]; };
    const walls = bl.walls.map(([p, q]) => [toW(p), toW(q)] as [XY, XY]);
    const doors: InDoor[] = bl.doors.map(d => ({ ...d, h: toW(d.h), a: toW(d.a), n: dirW(d.n) }));
    if (a.inner?.slide) doors.forEach((d, i) => { if (d.kind === 'swing' && d.w <= 0.71) doors[i] = { ...d, kind: 'slide' }; });
    for (const i of doorClashes(doors, walls, a.ring)) doors[i] = { ...doors[i], kind: 'slide' };
    const rooms: InRoom[] = Lc.rooms.map(q => { const [x0, y0, x1, y1] = q.r, pr: XY[] = q.poly ?? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return { ring: pr.map(toW), kind: q.kind, area: Math.max(0, area(pr) * (x1 - x0 - T) * (y1 - y0 - T) / ((x1 - x0) * (y1 - y0))), wet: WET.includes(q.kind) }; });
    return { rooms, walls, doors, entry: toW(Lc.entry), kitchen: [toW(Lc.kitchen![0]), toW(Lc.kitchen![1])], master: false, furn: furnish(Lc, bl.doors, bl.walls).map(f => ({ k: f.k, ring: f.ring.map(toW) })) };
  }
  return null;
}

/** Sudraladigan ichki devorlar: asl (L0) va joriy (L) rejadan; har devor — asl koordinatasi bilan kalit */
function wallHandles(L0: Local, L: Local, W: number, D: number, wins: [number, number][], bounds: number[], mv: [number, number, number, number, number][], toW: (p: XY) => XY, dirW: (n: XY) => XY): WallHandle[] {
  const out: WallHandle[] = [];
  L0.walls.forEach((w0, i) => {
    const w = L.walls[i]; if (!w) return;
    const ax0 = Math.abs(w0.a[0] - w0.b[0]) < 1e-6 ? 0 : Math.abs(w0.a[1] - w0.b[1]) < 1e-6 ? 1 : -1; if (ax0 < 0) return; const ax = ax0 as 0 | 1;
    const o = (1 - ax) as 0 | 1, at0 = w0.a[ax], lo = Math.min(w0.a[o], w0.b[o]), hi = Math.max(w0.a[o], w0.b[o]); if (hi - lo < 0.6) return;
    const cur = w.a[ax], d0 = cur - at0, ext = ax === 0 ? W : D;
    // qoʻshni parallel chiziqlar (shu oraliqda): devorlar va kontur
    const par = [0, ext, ...L.walls.filter((x, k) => k !== i && Math.abs(x.a[ax] - x.b[ax]) < 1e-6 && Math.min(Math.max(x.a[o], x.b[o]), hi) - Math.max(Math.min(x.a[o], x.b[o]), lo) > 0.05).map(x => x.a[ax])];
    const below = Math.max(...par.filter(x => x < cur - 0.05)), above = Math.min(...par.filter(x => x > cur + 0.05));
    if (!Number.isFinite(below) || !Number.isFinite(above)) return;
    const min = below + 1.1 - cur, max = above - 1.1 - cur; if (max - min < 0.05) return;
    // fasadga perpendikulyar devor (ax 0) derazani kesmasin — modul chegaralariga tortiladi
    const bad: [number, number][] = ax === 0 && lo < 0.3 ? wins.map(([p, q]) => [p + 0.05 - cur, q - 0.05 - cur] as [number, number]) : [];
    const snap = ax === 0 ? bounds.map(b => b - cur).filter(x => x >= min && x <= max) : [];
    const p = toW(ax === 0 ? [cur, lo] : [lo, cur]), q = toW(ax === 0 ? [cur, hi] : [hi, cur]), n = dirW(ax === 0 ? [1, 0] : [0, 1]);
    out.push({ key: [ax, at0, lo, hi], d0, p, q, n, min, max, snap, bad, gapA: cur - below, gapB: above - cur });
  });
  void mv;
  return out;
}

/** Qoʻlda surilgan devorlarni mahalliy rejaga qoʻllash (asl koordinatalar boʻyicha, bir vaqtda); boʻlmaydigan holat — false */
const EPS = 0.06;
function applyMoves(L: Local, mv: [number, number, number, number, number][]): boolean {
  for (const [ax, at, lo, hi, d] of mv) {
    if (Math.abs(d) < 1e-4) continue;
    const o = 1 - ax, ov = (a: number, b: number) => Math.min(Math.max(a, b), hi + EPS) - Math.max(Math.min(a, b), lo - EPS) > 0.02;
    for (const q of L.rooms) {
      if (q.poly) continue;
      if (Math.abs(q.r[ax] - at) < EPS && ov(q.r[o], q.r[o + 2])) q.r[ax] = at + d;
      if (Math.abs(q.r[ax + 2] - at) < EPS && ov(q.r[o], q.r[o + 2])) q.r[ax + 2] = at + d;
    }
    for (const w of L.walls) {
      const along = Math.abs(w.a[ax] - w.b[ax]) < 1e-6;   // devor shu oʻqqa perpendikulyar (u = const, ax = 0)
      if (along) { if (Math.abs(w.a[ax] - at) < EPS && ov(w.a[o], w.b[o])) { w.a = (ax ? [w.a[0], at + d] : [at + d, w.a[1]]) as [number, number]; w.b = (ax ? [w.b[0], at + d] : [at + d, w.b[1]]) as [number, number]; } continue; }
      // perpendikulyar devor uchi shu chiziqda — uzayadi / qisqaradi
      if (!(Math.abs(w.a[o] - w.b[o]) < 1e-6 && w.a[o] >= lo - EPS && w.a[o] <= hi + EPS)) continue;
      if (Math.abs(w.a[ax] - at) < EPS) { const s0 = w.b[ax] > w.a[ax] ? 1 : -1, delta = d * s0; w.a = (ax ? [w.a[0], at + d] : [at + d, w.a[1]]) as [number, number]; for (const c of w.cuts) c.s -= delta; }
      else if (Math.abs(w.b[ax] - at) < EPS) w.b = (ax ? [w.b[0], at + d] : [at + d, w.b[1]]) as [number, number];
    }
  }
  // eshik oʻrni devor ichida qoladi (devor qisqarsa — eshik suriladi)
  for (const w of L.walls) { const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); for (const c of w.cuts) { if (c.w > len - 0.2) return false; c.s = Math.max(0.1, Math.min(len - c.w - 0.1, c.s)); } }
  return L.rooms.every(q => q.poly || Math.min(q.r[2] - q.r[0], q.r[3] - q.r[1]) >= (WET.includes(q.kind) ? 0.85 : 1.1));
}

/**
 * 31.10 (egasi): L shakl / burchak kvartira — ichki burchakdan ikki toʻgʻri toʻrtburchak; kirish eshigi turgan asosiy qismga oddiy reja,
 * ikkinchi qism — xona (fasadda derazasi boʻlsa yotoqxona, aks holda kiyimxona); orasidagi devorda eshik — hoʻl boʻlmagan xonadan.
 */
let lDepth = 0;
function lInterior(a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  if (lDepth > 0 || a.ring.length < 5) return null;
  const parts = splitAtReflex(signedArea(a.ring) < 0 ? [...a.ring].reverse() : a.ring); if (!parts || parts.length !== 2) return null;
  const dSeg = (p: XY, u: XY, v: XY) => { const dx = v[0] - u[0], dy = v[1] - u[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L2)); return Math.hypot(u[0] + dx * t - p[0], u[1] + dy * t - p[1]); };
  const onB = (p: XY, r: XY[]) => r.some((u, i) => dSeg(p, u, r[(i + 1) % r.length]) < 0.3);
  const mainI = parts.findIndex(r => onB(a.door, r)); if (mainI < 0) return null;
  const M = parts[mainI], B = parts[1 - mainI];
  const mm = a.mods.filter(i => mods[i] && onB([(mods[i].a[0] + mods[i].b[0]) / 2, (mods[i].a[1] + mods[i].b[1]) / 2], M));
  const bWin = a.mods.some(i => mods[i] && onB([(mods[i].a[0] + mods[i].b[0]) / 2, (mods[i].a[1] + mods[i].b[1]) / 2], B) && !onB([(mods[i].a[0] + mods[i].b[0]) / 2, (mods[i].a[1] + mods[i].b[1]) / 2], M));
  if (!mm.length || area(B) < 3) return null;
  const roomsB = Math.max(1, (a.rooms || 1) - (bWin ? 1 : 0));
  lDepth++; let I: AptInterior | null = null;
  try { I = aptInterior({ ...a, ring: M, area: a.area * area(M) / Math.max(1, area(a.ring)), mods: mm, rooms: roomsB }, mods); } finally { lDepth--; }
  if (!I) return null;
  // umumiy qirra: B ning M chegarasida yotgan qirralari
  type BestT = { p: XY; q: XY; room: number; len: number }; let best0: BestT | null = null;
  for (let i = 0; i < B.length; i++) {
    const p = B[i], q = B[(i + 1) % B.length]; if (!(onB(p, M) && onB(q, M))) continue;
    // shu qirra boʻylab qaysi xonaga tegadi (hoʻl emas, eng uzun)
    I.rooms.forEach((rm, k) => { if (rm.wet) return; let len = 0, s0 = -1, s1 = -1; for (let j = 0; j <= 20; j++) { const t = j / 20, x: XY = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; if (rm.ring.some((u, ii) => dSeg(x, u, rm.ring[(ii + 1) % rm.ring.length]) < 0.15)) { if (s0 < 0) s0 = t; s1 = t; } } if (s0 >= 0) len = (s1 - s0) * Math.hypot(q[0] - p[0], q[1] - p[1]); if (len >= 0.9 && (!best0 || len > best0.len)) best0 = { p: [p[0] + (q[0] - p[0]) * s0, p[1] + (q[1] - p[1]) * s0], q: [p[0] + (q[0] - p[0]) * s1, p[1] + (q[1] - p[1]) * s1], room: k, len }; });
  }
  const best = best0 as BestT | null;
  const kind: InKind = bWin ? (a.rooms >= 2 ? 'yotoq' : 'xona') : 'garderob';
  const rooms = [...I.rooms], walls = [...I.walls], doors = [...I.doors];
  if (!best) {
    // eshik qoʻyib boʻlmaydi — B qoʻshni xonaga qoʻshiladi (devorsiz)
    const c = clipToRing(rooms, walls, a.ring); return c ? { ...I, rooms: c.rooms, walls: c.walls } : null;
  }
  rooms.push({ ring: B, kind, area: Math.max(0, area(B) * 0.9), wet: false });
  // B chegarasidagi devor: eshikdan tashqari qismi
  const P0 = B.find(p => onB(p, M)) ?? best.p;
  void P0;
  const L = Math.hypot(best.q[0] - best.p[0], best.q[1] - best.p[1]), t: XY = [(best.q[0] - best.p[0]) / L, (best.q[1] - best.p[1]) / L], dw = Math.min(0.8, L - 0.3), c: XY = [(best.p[0] + best.q[0]) / 2, (best.p[1] + best.q[1]) / 2];
  const h: XY = [c[0] - t[0] * dw / 2, c[1] - t[1] * dw / 2], e: XY = [c[0] + t[0] * dw / 2, c[1] + t[1] * dw / 2];
  for (let i = 0; i < B.length; i++) { const p = B[i], q = B[(i + 1) % B.length]; if (!(onB(p, M) && onB(q, M))) continue; const onD = dSeg(c, p, q) < 0.05; if (!onD) { walls.push([p, q]); continue; } const s = (x: XY) => (x[0] - p[0]) * t[0] + (x[1] - p[1]) * t[1], dir = Math.sign(s(q)) || 1, [hA, hB] = s(h) * dir < s(e) * dir ? [h, e] : [e, h]; walls.push([p, hA], [hB, q]); }
  const cB = B.reduce((m, x) => [m[0] + x[0] / B.length, m[1] + x[1] / B.length], [0, 0] as XY), n0: XY = [-t[1], t[0]], n: XY = (cB[0] - c[0]) * n0[0] + (cB[1] - c[1]) * n0[1] > 0 ? n0 : [-n0[0], -n0[1]];
  doors.push({ kind: 'swing', h, a: e, n, w: dw });
  return { ...I, rooms, walls, doors };
}

/** Toʻgʻri toʻrtburchak reja → haqiqiy kontur: xonalar kesiladi, ortgan boʻlaklar eng koʻp umumiy chegarali xonaga qoʻshiladi, devorlar kontur ichida qoladi */
function clipToRing(rooms: InRoom[], walls: [XY, XY][], ring0: XY[]): { rooms: InRoom[]; walls: [XY, XY][] } | null {
  const ring = signedArea(ring0) < 0 ? [...ring0].reverse() : ring0, R: Polygon = [[...ring, ring[0]].map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000] as [number, number])];
  const P = (r: XY[]): Polygon => [[...r, r[0]].map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000] as [number, number])];
  const big = (mp: [number, number][][][]): XY[] | null => { let b: XY[] | null = null, ba = 0.05; for (const q of mp) { const o = q[0].slice(0, -1).map(x => [x[0], x[1]] as XY), aa = Math.abs(signedArea(o)); if (aa > ba) { ba = aa; b = o; } } return b; };
  try {
    const out = rooms.map(q => { const r = big(polygonClipping.intersection(P(q.ring), R)); return r ? { ...q, ring: r, area: q.area * Math.abs(signedArea(r)) / Math.max(0.01, Math.abs(signedArea(q.ring))) } : null; }).filter(Boolean) as InRoom[];
    if (!out.length) return null;
    const rest = polygonClipping.difference(R, ...out.map(q => P(q.ring)));
    for (const poly of rest) {
      const o = poly[0].slice(0, -1).map(x => [x[0], x[1]] as XY), aa = Math.abs(signedArea(o)); if (aa < 0.05) continue;
      // umumiy chegara uzunligi: boʻlak qirralari boʻylab nuqtalar xonaga ≤ 3 sm yaqin
      const near = (p: XY, r: XY[]) => r.some((u, i) => { const v = r[(i + 1) % r.length], dx = v[0] - u[0], dy = v[1] - u[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L2)); return Math.hypot(u[0] + dx * t - p[0], u[1] + dy * t - p[1]) < 0.03; });
      const score = out.map(q => { let n = 0; for (let i = 0; i < o.length; i++) { const u = o[i], v = o[(i + 1) % o.length]; for (let k = 1; k < 10; k++) { const p: XY = [u[0] + (v[0] - u[0]) * k / 10, u[1] + (v[1] - u[1]) * k / 10]; if (near(p, q.ring)) n += Math.hypot(v[0] - u[0], v[1] - u[1]) / 10; } } return n * (q.wet ? 0.5 : 1); });
      const bi = score.indexOf(Math.max(...score)); if (score[bi] <= 0) continue;
      const m = big(polygonClipping.union(P(out[bi].ring), P(o))); if (m) out[bi] = { ...out[bi], ring: m, area: out[bi].area + aa * 0.85 };
    }
    const inR = (p: XY) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > p[1]) !== (ring[j][1] > p[1]) && p[0] < (ring[j][0] - ring[i][0]) * (p[1] - ring[i][1]) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; };
    // devorlar: kontur ichidagi qismi (20 boʻlakda namunaviy)
    const ws: [XY, XY][] = [];
    for (const [a, b] of walls) { const at = (t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; const ts = Array.from({ length: 21 }, (_, i) => i / 20).filter(t => inR(at(t))); if (ts.length >= 2) ws.push([at(ts[0]), at(ts[ts.length - 1])]); }
    return { rooms: out, walls: ws };
  } catch { return null; }
}
/**
 * 01.11 (egasi: «baʼzi kvartiralar plansiz qolyapti»): reja sigʻmasa — xonalar soni kamaytirilib qayta urinadi (k − 1, k − 2),
 * natijada kFit belgilanadi (rejada «4x → 3x sigʻdi» deb koʻrsatiladi). Shunda kvartira plansiz qolmaydi, nomuvofiqlik koʻrinadi.
 */
/** 01.11: kvartira konturidan chiqqan mebel (qiya / kemtik uchli kvartiralar) olib tashlanadi */
function furnInRing(I: AptInterior | null, ring: XY[]): AptInterior | null {
  if (!I?.furn) return I;
  const furn = I.furn.filter(f => { const c: XY = [f.ring.reduce((t, p) => t + p[0], 0) / f.ring.length, f.ring.reduce((t, p) => t + p[1], 0) / f.ring.length]; return f.ring.every(p => { const dx = c[0] - p[0], dy = c[1] - p[1], l = Math.hypot(dx, dy) || 1; return inPoly([p[0] + dx / l * 0.03, p[1] + dy / l * 0.03], ring); }); });
  return furn.length === I.furn.length ? I : { ...I, furn };
}
/** 07.11 (egasi, «?» belgilari): kontur boʻyicha kesilgan rejalarda devori kesilib ketgan eshiklar kvartiradan tashqarida «osilib» qolardi */
function doorsInRing(I: AptInterior | null, ring: XY[]): AptInterior | null {
  if (!I) return I;
  const on = (p: XY) => ring.some((e0, i) => { const e1 = ring[(i + 1) % ring.length], dx = e1[0] - e0[0], dy = e1[1] - e0[1], L2 = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - e0[0]) * dx + (p[1] - e0[1]) * dy) / L2)); return Math.hypot(p[0] - e0[0] - t * dx, p[1] - e0[1] - t * dy) < 0.1; });
  const doors = I.doors.filter(d => { const m: XY = [(d.h[0] + d.a[0]) / 2, (d.h[1] + d.a[1]) / 2]; return inPoly(m, ring) || on(m); });
  return doors.length === I.doors.length ? I : { ...I, doors };
}
/** 07.12 (mebel devorga tayanadi): konturga kesilgan rejada orqa qirrasi devorda qolmagan javon (shelf) olib tashlanadi —
 *  devori kesilib ketgan boʻlsa havoda turadi (orqa qirra 5 nuqtasi devor yoki kontur oʻqidan ≤ 0,2 m, mebel sinovi bilan bir xil) */
function shelvesOnWalls(I: AptInterior | null, ring: XY[]): AptInterior | null {
  if (!I?.furn?.length) return I;
  const segs: [XY, XY][] = [...I.walls, ...ring.map((p, i) => [p, ring[(i + 1) % ring.length]] as [XY, XY])];
  const near = (m: XY) => segs.some(([u, v]) => { const dx = v[0] - u[0], dy = v[1] - u[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((m[0] - u[0]) * dx + (m[1] - u[1]) * dy) / L2)); return Math.hypot(m[0] - u[0] - dx * t, m[1] - u[1] - dy * t) < 0.2; });
  const furn = I.furn.filter(f => { if (f.k !== 'shelf') return true; const [p, q] = [f.ring[0], f.ring[1]]; return [0.05, 0.25, 0.5, 0.75, 0.95].every(t => near([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])); });
  return furn.length === I.furn.length ? I : { ...I, furn };
}
/** 07.12: kontur ichidagi asosiy toʻgʻri toʻrtburchak (bitta botiq uchdan oʻtgan kesim boʻyicha) va qolgan boʻlaklar (≤ 20 %) */
function rectCore(ring0: XY[]): { core: XY[]; bits: XY[][] } | null {
  const r = signedArea(ring0) < 0 ? [...ring0].reverse() : ring0, n = r.length, A = area(r); if (n < 5) return null;
  const P = (q: XY[]): Polygon => [[...q, q[0]].map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000] as [number, number])];
  const rings = (mp: [number, number][][][]) => mp.map(q => q[0].slice(0, -1).map(x => [x[0], x[1]] as XY)).filter(o => Math.abs(signedArea(o)) > 0.01);
  let best: { core: XY[]; bits: XY[][] } | null = null;
  for (let i = 0; i < n; i++) {
    const a = r[(i - 1 + n) % n], b = r[i], c = r[(i + 1) % n];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) >= -1e-6) continue;   // qavariq uch
    for (const [dx, dy] of [[b[0] - a[0], b[1] - a[1]], [b[0] - c[0], b[1] - c[1]]]) {
      const l = Math.hypot(dx, dy); if (l < 1e-6) continue; const u: XY = [dx / l, dy / l], nn: XY = [-u[1], u[0]], B = 1e3;
      for (const sg of [1, -1]) {
        const hp: XY[] = [[b[0] - u[0] * B, b[1] - u[1] * B], [b[0] + u[0] * B, b[1] + u[1] * B], [b[0] + u[0] * B + nn[0] * B * sg, b[1] + u[1] * B + nn[1] * B * sg], [b[0] - u[0] * B + nn[0] * B * sg, b[1] - u[1] * B + nn[1] * B * sg]];
        let core: XY[][], rest: XY[][];
        try { core = rings(polygonClipping.intersection(P(r), P(hp))); rest = rings(polygonClipping.difference(P(r), P(hp))); } catch { continue; }
        if (core.length !== 1) continue; const q = core[0], aq = Math.abs(signedArea(q)), o = obb2(q);
        if (aq < 0.8 * A || aq / Math.max(1e-6, o.L * o.S) < 0.985) continue;
        if (!best || aq > Math.abs(signedArea(best.core))) best = { core: q, bits: rest };
      }
    }
  }
  return best;
}
function attachBits(I: AptInterior, bits: XY[][]): AptInterior {
  const P = (q: XY[]): Polygon => [[...q, q[0]].map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000] as [number, number])];
  const rooms = I.rooms.map(q => ({ ...q }));
  for (const bit of bits) {
    const cand = rooms.map((q, i) => ({ q, i })).filter(({ q }) => !q.wet).sort((x, y) => area(y.q.ring) - area(x.q.ring));
    for (const { q, i } of cand) { let u: [number, number][][][]; try { u = polygonClipping.union(P(q.ring), P(bit)); } catch { continue; }
      if (u.length === 1 && u[0].length === 1) { const ring = u[0][0].slice(0, -1).map(x => [x[0], x[1]] as XY); rooms[i] = { ...q, ring, area: q.area + area(bit) * 0.85 }; break; } }
  }
  return { ...I, rooms };
}
/**
 * 23.12 (egasi, taroq: «ZERKALNO»): koʻzgudagi seksiya kvartirasi (inner.mir). Shablonlar chap-oʻngga befarq emas (kemtik, burchak va eshik tomoni tartib bilan
 * sinaladi), shuning uchun koʻzgudagi kvartira boshqacha reja olib, liftga tegib qolishi mumkin edi. Reja asl tomonda tuziladi va qaytariladi
 */
function mirrored(make: (a: RuleApt, mods: FacadeMod[]) => AptInterior | null, a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  const f = (p: XY): XY => [-p[0], p[1]], r = (q: XY[]) => q.map(f).reverse(), { mir: _, ...ov } = a.inner ?? {};
  const I = make({ ...a, ring: r(a.ring), door: f(a.door), wet: r(a.wet), walls: a.walls.map(([p, q]): [XY, XY] => [f(p), f(q)]), inner: Object.keys(ov).length ? ov : undefined }, mods.map(m => ({ ...m, a: f(m.b), b: f(m.a) })));
  return I && moved(I, f, f, true);
}
/** Ichki rejani boshqa oʻqlarga koʻchirish: P — nuqta, V — yoʻnalish; flip — koʻzgu (halqalar aylanish yoʻnalishini saqlaydi, mebelning orqa qirrasi birinchi qoladi) */
function moved(I: AptInterior, P: (p: XY) => XY, V: (p: XY) => XY, flip = false): AptInterior {
  const r = (q: XY[]) => flip ? q.map(P).reverse() : q.map(P), two = ([p, q]: [XY, XY]): [XY, XY] => [P(p), P(q)], back = (q: XY[]) => flip && q.length > 2 ? [q[1], q[0], ...q.slice(2).reverse()].map(P) : r(q);
  return { ...I, rooms: I.rooms.map(q => ({ ...q, ring: r(q.ring) })), walls: I.walls.map(two), doors: I.doors.map(d => ({ ...d, h: P(d.h), a: P(d.a), n: V(d.n) })), entry: P(I.entry), ...(I.kitchen ? { kitchen: two(I.kitchen) } : {}), ...(I.furn ? { furn: I.furn.map(q => ({ ...q, ring: back(q.ring) })) } : {}),
    ...(I.handles ? { handles: I.handles.map(h => ({ ...h, p: P(h.p), q: P(h.q), n: V(h.n) })) } : {}), ...(I.doorHandles ? { doorHandles: I.doorHandles.map(h => ({ ...h, o: P(h.o), t: V(h.t) })) } : {}) };
}
export function aptInterior(a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  if (a.bare) return null;
  if (a.inner?.mir) return mirrored(aptInterior, a, mods);
  if (a.ns === 'UA' && !pnUA()) return withPN('UA', () => aptInterior(a, mods));
  // 07.12: xonalar kontur tashqarisiga chiqqan boʻlsa (kemtikli kvartira — yorugʻlik choʻntagi) — haqiqiy konturga kesiladi
  const A0 = area(a.ring), over = (I: AptInterior) => I.rooms.reduce((t, q) => t + area(q.ring), 0) > A0 * 1.01;
  const clip = (I: AptInterior | null): AptInterior | null => { if (!I || !over(I)) return I; const c = clipToRing(I.rooms, I.walls, a.ring); return c && c.rooms.length ? { ...I, rooms: c.rooms, walls: c.walls } : I; };
  // kesilgan reja yaroqli: maydalanmagan (< 0,9 m² boʻlak yoʻq) va yoʻlaklar 40-band enidan kam emas (P/C shabloni L konturga tushmasa —
  // oddiy (torets boʻlmagan) shablon sinanadi: oʻrab turgan toʻgʻri toʻrtburchak, kesish)
  const fine = (I: AptInterior | null) => !!I && !over(I) && I.rooms.every(q => area(q.ring) >= 0.9) && passWidths(I).every(p => p.kind === 'dahliz' || p.w >= (p.kind === 'live' ? NORM.corrW : NORM.auxW) - 0.015);
  const J0 = aptInteriorK(a, mods);
  let J = clip(J0);
  if (J0 && over(J0) && !fine(J) && a.torets) { const J2 = clip(aptInteriorK({ ...a, torets: false }, mods)); if (fine(J2)) J = J2; }
  // 07.12: reja chiqmasa va kontur «toʻgʻri toʻrtburchak + kichik boʻrtma/tikan» boʻlsa (qoʻshni kesimdan qolgan ≤ 20 %) — reja asosiy
  // toʻrtburchakda tuziladi, boʻrtma unga tegib turgan (hoʻl boʻlmagan, eng katta) xonaga qoʻshiladi
  // 07.12: torets kvartirasi yon devordagi eshik bilan shablonga tushmasa — eshik shu devor boʻylab burchakka yaqin (0,27 m) olinadi
  // (TALQIN: eshik oʻsha MOP devorida qoladi; chizmada eshik ichki reja kirishidan olinadi)
  if (!J && a.torets) { const n = a.ring.length; for (let k = 0; k < n && !J; k++) { const p = a.ring[k], q = a.ring[(k + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1.2) continue; const ex = (q[0] - p[0]) / L, ey = (q[1] - p[1]) / L, t0 = (a.door[0] - p[0]) * ex + (a.door[1] - p[1]) * ey; if (t0 < -0.05 || t0 > L + 0.05 || Math.hypot(p[0] + ex * t0 - a.door[0], p[1] + ey * t0 - a.door[1]) > 0.05) continue;
    for (const t of [L - 0.27, 0.27]) { if (Math.abs(t - t0) < 0.05) continue; const K = aptInteriorK({ ...a, door: [p[0] + ex * t, p[1] + ey * t] }, mods); if (K) { J = K; break; } } } }
  if (!J) { const L = rectCore(a.ring); if (L) { const K = aptInteriorK({ ...a, ring: L.core }, mods) ?? (a.torets ? aptInteriorK({ ...a, ring: L.core, torets: false }, mods) : null); if (K) J = attachBits(K, L.bits); } }
  return shelvesOnWalls(doorsInRing(furnInRing(J, a.ring), a.ring), a.ring);
}
/**
 * 1.11 (egasi: «choʻzilib ketgan sanuzel, mantiq qani?»): reja oʻlchovlari aqlga sigʻadimi — hoʻl xona ≤ 12 m², dahliz ≤ 16 m²,
 * kiyimxona ≤ 14 m², bitta yashash xonasi ≤ 55 m². Aks holda keyingi variant (kamroq xona, oʻrab turgan toʻrtburchak, zaxira) sinanadi.
 */
function sane(I: AptInterior): boolean {
  // 07.12: hoʻl xonasiz reja (kesik burchakli kvartirada «xona + dahliz») — yaroqsiz, boshqa shablon izlanadi
  if (!I.rooms.some(q => WET.includes(q.kind))) return false;
  return I.rooms.every(q => { const A = area(q.ring); return WET.includes(q.kind) ? A <= 12 : q.kind === 'prixojaya' ? A <= 16 : q.kind === 'garderob' ? A <= 14 : q.kind === 'xoll' ? A <= 16.5 : A <= 55; });
}

/**
 * 3.11 (egasi: «odatda yashash xonalarida bunday boʻlishi kerak emas» — 3,66 m li torets kvartirada 1,6 m enli, 11 m uzun «xona»,
 * 10 m² kiyimxona, 9 m² sanuzel): reja meʼyorlarga tekshiriladi. Asl matnlar (normalar papkasi):
 *   ShNQ 2.08.01-24, 35-band: «bir xonali kvartiralardagi xona — 14 m2; ikki va undan ortiq xonali kvartiralardagi umumiy xona
 *     (mehmonxona) — 16 m2; yotoqxonalar — 8 m2 (ikki kishi uchun — 12 m2); oshxona — 6 m2, ikki va undan ortiq xonali — 8 m2;
 *     dahliz, yoʻlak — 4 m2; sanitariya-xonasi (vannaxona va hojatxona) — 4.» … «Bir xonali kvartiralar uchun oshxonalar yoki
 *     taxmonsimon oshxonalarni kamida 5 m2 … loyihalashga yoʻl qoʻyiladi.»
 *   36-band: «Yotoqxonaning eni 2,4 m dan, umumiy xonaning eni esa 3 m dan kam boʻlmasligi kerak.»
 *   39-band: «Oshxonaning eni jihozlar bir tomonda joylashganda 1,7 m dan … kam boʻlmasligi lozim.»
 *   40-band: «Dahlizning eni 1,4 m dan, kvartiraning yashash xonalariga olib boradigan ichki yoʻlaklari — 1,1 m dan …»
 *   43-band: «Hojatxonalar qoʻl yuvish anjomlari bilan loyihalanishi, ularning eni 1,6 m dan, birlashtirilgan sanuzellarning eni
 *     esa 2,2 m dan kam boʻlmasligi kerak.»
 *   SanQvaN 0102-25, 97-band: «Bir tomonlama yoritilgan turar joy obyekti xonalarining chuqurligi 6 m dan, kengligi esa
 *     chuqurligining ikki baravaridan oshmasligi zarur.»
 * TALQIN:
 *   - xona eni — xona konturining eng kichik oʻrab turgan toʻrtburchagi qisqa tomoni; notekis (L) xonada — ichiga sigʻadigan eng katta
 *     toʻgʻri toʻrtburchakning qisqa tomoni (xonaning asosiy qismi);
 *   - 1 xonali kvartiraning «xona»si — kvartiraning umumiy xonasi (36-band: eni ≥ 3,0 m); asosiy (master) yotoqxona — ikki kishilik (≥ 12 m²);
 *   - yoritilganlik: xona qirrasi derazali fasad moduli bilan ≥ 0,6 m ustma-ust tushsa — shu tomondan yoritilgan. Bitta tomondan
 *     yoritilgan xona: fasadga tik chuqurlik ≤ 6,0 m, fasad boʻylab kengligi ≤ 2 × chuqurlik (97-band). Ikki qarama-qarshi fasaddan
 *     (skvoznoy) — har tomonga ≤ 6 m, yaʼni chuqurlik ≤ 12 m; burchak (qoʻshni ikki tomondan) xona bir tomonlama emas — 97-band
 *     qoʻllanmaydi, lekin hech boʻlmasa bitta derazali tomondan chuqurligi ≤ 6 m boʻlsin;
 *   - 35-banddagi «dahliz, yoʻlak — 4 m2» — kirish zonasi (dahliz + yoʻlaklar) jami;
 *   - 40-band yoʻlak eni 1,1 m — shablonlardagi barcha yoʻlaklar yotoqxonalarga olib boradi.
 * ANDOZA (meʼyorda yoʻq, «aqlga sigʻadigan» chegaralar; loyiha hujjati «kvartira-reja-qoidalari»: sanuzel 2,5–5,6 m²):
 *   sanuzel ≤ 7 m², vannaxona ≤ 8 m², h/x ≤ 4 m², kir yuvish ≤ 6 m², kiyimxona ≤ 6 m² (1–2 xonali) / ≤ 8 m² (3+), dahliz ≤ 12 m².
 * Qaytaradi: buzilishlar roʻyxati (boʻsh — mos). Har yozuv: [ogʻirlik, matn]; ogʻirlik — variantlarni solishtirish uchun.
 */
/**
 * 07.11 (egasi, 06.11: «kvartira ichidagi yoʻlaklar juda tor»): ichki yoʻlak (xoll) devor oʻqlari orasida 1,4 m (sof 1,3 m) — ANDOZA;
 * ShNQ 2.08.01-24, 40-band — yashash xonalariga olib boradigan yoʻlak sof eni ≥ 1,1 m (eng kami 1,2 m oʻqlarda, joy yetmasa).
 */
export let CORR_H = 1.4;
/** yoʻlak oʻqlarda: oraliq va eng kichik variant */ let H_MID = 1.3, H_MIN = 1.2;
/** sanuzel eni va hoʻl xonalar qatori chuqurligi, oʻqlarda (UA: 5.20 — 4,9 va 3,3 m² chiqishi uchun) */ let W_SAN = 2.2, D_WET = 1.25;
export const NORM = { liveW: 3.0, bedW: 2.4, liveA1: 14, liveA: 16, bedA: 8, bedA2: 12, kitA1: 5, kitA: 8, kitW: 1.7, hallW: 1.4, corrW: 1.1, auxW: 0.9, entryA: 4, wcW: 1.6, bathW: 2.2, bathA: 4, depth1: 6.0 };
/**
 * 11.11 (c79, egasi: «koridor eni juda tor»): ShNQ 2.08.01-24, 40-band boʻyicha oʻtish joylari sof eni (devor oʻqi eni − T).
 * dahliz — prixojaya; live — yashash xonasiga eshigi bor yoʻlak (≥ 1,1 m); aux — faqat yordamchi (hoʻl xona, kiyimxona) xonalarga
 * olib boradigan yoʻlak (≥ 0,9 m). TALQIN: yoʻlak turi — undan ochiladigan eshiklar boʻyicha.
 */
export interface PassW { kind: 'dahliz' | 'live' | 'aux'; w: number; room?: InRoom }
export function passWidths(I: AptInterior): PassW[] {
  const out: PassW[] = [];
  const at = (p: XY) => I.rooms.find(q => inPoly(p, q.ring));
  const link = new Map<InRoom, Set<InKind>>();
  for (const d of I.doors) {
    const m: XY = [(d.h[0] + d.a[0]) / 2, (d.h[1] + d.a[1]) / 2], p = at([m[0] + d.n[0] * 0.25, m[1] + d.n[1] * 0.25]), q = at([m[0] - d.n[0] * 0.25, m[1] - d.n[1] * 0.25]);
    if (!p || !q || p === q) continue;
    for (const [x, y] of [[p, q], [q, p]] as const) { if (!link.has(x)) link.set(x, new Set()); link.get(x)!.add(y.kind); }
  }
  for (const q of I.rooms) {
    if (q.kind !== 'prixojaya' && q.kind !== 'xoll') continue;
    const w = Math.round((roomWidth(q.ring) - T) * 100) / 100;
    if (q.kind === 'prixojaya') { out.push({ kind: 'dahliz', w }); continue; }
    out.push({ kind: [...(link.get(q) ?? [])].some(k => LIVE.includes(k)) ? 'live' : 'aux', w, room: q });
  }
  return out;
}
/** c79: 40-band talablari (sof eni, m) va ANDOZA — yashash xonalariga yoʻlak 1,3 m (oʻqlarda 1,4), yordamchiga afzali 1,1 m */
export const PASS40 = { src: 'ShNQ 2.08.01-24, 40-band', dahliz: 1.4, live: 1.1, aux: 0.9, liveGood: 1.3, auxGood: 1.1 };
/**
 * 19.12 (egasi: «kvartira ichki rejasi DBN boʻyicha»): ДБН В.2.2-15:2019 (Зм. 1) — 5.19: umumiy xona ≥ 14 (1 xonali) / 16 m², yotoqxona ≥ 9 m², oshxona ≥ 8 m²
 * (1 xonalida 7; oshxona-niche va umumiy xona bilan birlashtirish — elektr plita bilan mumkin); 5.20: birlashtirilgan sanuzel ≥ 4,9, vanna ≥ 3,3, hojatxona ≥ 1,5 m²;
 * 5.22: oshxona eni ≥ 2,3, dahliz ≥ 1,6, yashash xonalariga yoʻlak ≥ 1,5 m. DBN da raqami yoʻq (AMALIYOT, oʻzgarmaydi): xona eni 3,0 / 2,4 m, chuqurligi 6 m,
 * sanuzel eni, yordamchi xonalarga yoʻlak 0,9 m.
 */
const NORM_UZ = { ...NORM };
export const PASS_UZ = { ...PASS40 }, PASS_UA = { src: 'ДБН В.2.2-15:2019, 5.22', dahliz: 1.6, live: 1.5, aux: 0.9, liveGood: 1.5, auxGood: 1.1 };
onPN(ua => {
  CORR_H = ua ? 1.6 : 1.4; H_MID = ua ? 1.61 : 1.3; H_MIN = ua ? 1.6 : 1.2; W_SAN = ua ? 2.35 : 2.2; D_WET = ua ? 1.65 : 1.25;
  Object.assign(NORM, NORM_UZ, ua ? { bedA: 9, kitA1: 7, kitW: 2.3, hallW: 1.6, corrW: 1.5, bathA: 4.9, bathW: 1.5, wcW: 0.9 } : {});
  Object.assign(PASS40, ua ? PASS_UA : PASS_UZ);
});
/** c79: kvartira boʻyicha eng tor dahliz / yoʻlak (yashash) / yoʻlak (yordamchi) sof eni; yoʻq boʻlsa — null */
export function pass40(I: AptInterior): Record<PassW['kind'], number | null> {
  const P = passWidths(I), mn = (k: PassW['kind']) => { const v = P.filter(p => p.kind === k).map(p => p.w); return v.length ? Math.min(...v) : null; };
  return { dahliz: mn('dahliz'), live: mn('live'), aux: mn('aux') };
}
/** c79: holat — fail (meʼyordan kam), review (meʼyorda, lekin tor: yoʻlak < 1,3 / yordamchi < 1,1), pass */
export function pass40State(kind: PassW['kind'], w: number, P = PASS40): 'pass' | 'review' | 'fail' {
  const min = kind === 'dahliz' ? P.dahliz : kind === 'live' ? P.live : P.aux, good = kind === 'live' ? P.liveGood : kind === 'aux' ? P.auxGood : min;
  return w < min - 0.015 ? 'fail' : w < good - 0.015 ? 'review' : 'pass';
}
const CAP = { sanuzel: 7, vanna: 8, hx: 4, kir: 6, garderob12: 6, garderob3: 8, prixojaya: 12 } as const;   // ANDOZA
/** Xona eni (TALQIN: yuqorida) */
export function roomWidth(r: XY[]): number {
  if (r.length < 3) return 0;
  const o = obb2(r), A = area(r);
  if (A / Math.max(1e-6, o.L * o.S) >= 0.9) return o.S;
  const U = o.U, x = (p: XY) => p[0] * U[0] + p[1] * U[1], y = (p: XY) => -p[0] * U[1] + p[1] * U[0];
  const loc = r.map(p => [x(p), y(p)] as XY);
  const uniq = (vs: number[]) => vs.sort((p, q) => p - q).filter((v, i, s) => i === 0 || v - s[i - 1] > 0.03);
  const xs = uniq(loc.map(p => p[0])), ys = uniq(loc.map(p => p[1]));
  if (xs.length > 14 || ys.length > 14) return o.S;
  const inC = xs.slice(0, -1).map((x0, i) => ys.slice(0, -1).map((y0, j) => inPoly([(x0 + xs[i + 1]) / 2, (y0 + ys[j + 1]) / 2], loc)));
  // ichki toʻgʻri toʻrtburchaklar: maydoni xonaning ≥ 60 % (asosiy qism) boʻlganlari ichida eng keng qisqa tomon; boʻlmasa — eng katta toʻrtburchak
  let best = 0, bw = 0, wMain = 0;
  for (let i0 = 0; i0 < xs.length - 1; i0++) for (let i1 = i0 + 1; i1 < xs.length; i1++) for (let j0 = 0; j0 < ys.length - 1; j0++) for (let j1 = j0 + 1; j1 < ys.length; j1++) {
    let ok = true; for (let i = i0; i < i1 && ok; i++) for (let j = j0; j < j1; j++) if (!inC[i][j]) { ok = false; break; }
    if (!ok) break;   // j1 oshsa ham ichida boʻlmaydi
    const w = xs[i1] - xs[i0], h = ys[j1] - ys[j0];
    if (w * h > best) { best = w * h; bw = Math.min(w, h); }
    if (w * h >= 0.6 * A) wMain = Math.max(wMain, Math.min(w, h));
  }
  return wMain || bw || o.S;
}
/** Xonaning derazali tomonlari: ichkariga normal, chuqurlik (normal boʻylab) va fasad boʻylab kengligi */
function litSides(r: XY[], wins: [XY, XY][]): { n: XY; depth: number; along: number }[] {
  const out: { n: XY; depth: number; along: number }[] = [];
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.3) continue;
    const t: XY = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const lit = wins.some(([a, b]) => {
      const lb = Math.hypot(b[0] - a[0], b[1] - a[1]); if (lb < 0.3) return false;
      if (Math.abs(((b[0] - a[0]) * t[1] - (b[1] - a[1]) * t[0]) / lb) > 0.05) return false;
      const off = (z: XY) => Math.abs((z[0] - p[0]) * t[1] - (z[1] - p[1]) * t[0]); if (off(a) > 0.35 || off(b) > 0.35) return false;
      const sa = (a[0] - p[0]) * t[0] + (a[1] - p[1]) * t[1], sb = (b[0] - p[0]) * t[0] + (b[1] - p[1]) * t[1];
      return Math.min(l, Math.max(sa, sb)) - Math.max(0, Math.min(sa, sb)) >= 0.6;
    });
    if (!lit) continue;
    let n: XY = [-t[1], t[0]]; const m: XY = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (!inPoly([m[0] + n[0] * 0.05, m[1] + n[1] * 0.05], r)) n = [-n[0], -n[1]];
    if (out.some(s => s.n[0] * n[0] + s.n[1] * n[1] > 0.95)) continue;
    const dv = r.map(z => (z[0] - p[0]) * n[0] + (z[1] - p[1]) * n[1]), du = r.map(z => (z[0] - p[0]) * t[0] + (z[1] - p[1]) * t[1]);
    out.push({ n, depth: Math.max(...dv) - Math.min(...dv), along: Math.max(...du) - Math.min(...du) });
  }
  return out;
}
const LIVE: InKind[] = ['umumiy', 'xona', 'yotoq', 'master'];
/** Meʼyoriy tekshiruv (yuqoridagi izoh): [ogʻirlik, matn][] */
export function normViol(I: AptInterior, a: RuleApt, mods: FacadeMod[]): [number, string][] {
  const out: [number, string][] = [], k = I.kFit ?? Math.max(1, a.rooms || 1), N = NORM, ua = pnUA(), B = (uz: string, dbn: string) => ua ? (dbn ? `ДБН В.2.2-15, ${dbn}` : '(AMALIYOT)') : uz, f1 = (v: number) => v.toFixed(1).replace('.', ',');   // 04.11: interfeysda koʻrinadi — vergul
  const wins: [XY, XY][] = a.mods.map(i => mods[i]).filter(m => m && !m.blind).map(m => [m.a, m.b]);
  let entryA = 0, hasEntry = false;
  const pw = passWidths(I);
  // 5.20: «як мінімум, одним суміщеним санвузлом ≥ 4,9 м²» yoki alohida vanna + hojatxona — bittasi bajarilsa, ikkinchi sanuzel kichikroq boʻlishi mumkin
  const wetOk = ua && (I.rooms.some(q => q.kind === 'sanuzel' && q.area >= 4.85) || (I.rooms.some(q => q.kind === 'vanna') && I.rooms.some(q => q.kind === 'hx')));
  for (const q of I.rooms) {
    // TALQIN: eni — devorlar orasidagi sof oʻlcham: kontur (devor oʻqi) eni − ichki devor qalinligi T (maydon ham sof — q.area)
    const w = roomWidth(q.ring) - T, A = q.area, nm = IN_LABEL[q.kind];
    if (LIVE.includes(q.kind)) {
      const bed = q.kind === 'yotoq' || q.kind === 'master';
      const wMin = bed ? N.bedW : N.liveW, aMin = q.kind === 'xona' ? N.liveA1 : q.kind === 'umumiy' ? N.liveA : q.kind === 'master' ? N.bedA2 : N.bedA;
      if (w < wMin - 0.02) out.push([10, `${B('36-band', '')}: ${nm} eni ${f1(w)} < ${wMin} m`]);
      if (A < aMin - 0.05) out.push([5, `${B('35-band', q.kind === 'master' ? '' : '5.19')}: ${nm} ${f1(A)} < ${aMin} m²`]);
      const ls = litSides(q.ring, wins);
      if (!ls.length) out.push([10, `${nm} derazasiz`]);
      else if (ls.length === 1) {
        if (ls[0].depth > N.depth1 + 0.05) out.push([10, `${B('SanQvaN 97-band', '')}: ${nm} chuqurligi ${f1(ls[0].depth)} > 6 m`]);
        if (ls[0].along > 2 * ls[0].depth + 0.05) out.push([3, `${B('SanQvaN 97-band', '')}: ${nm} kengligi ${f1(ls[0].along)} > 2 × chuqurlik ${f1(ls[0].depth)}`]);
      } else {
        const opp = ls.length === 2 && ls[0].n[0] * ls[1].n[0] + ls[0].n[1] * ls[1].n[1] < -0.95;
        const dmin = Math.min(...ls.map(s => s.depth));
        if (opp ? ls[0].depth > 2 * N.depth1 + 0.05 : dmin > N.depth1 + 0.05) out.push([10, `${B('SanQvaN 97-band (TALQIN)', '')}: ${nm} chuqurligi ${f1(dmin)} m`]);
      }
      if (A > 55) out.push([5, `${nm} ${f1(A)} m² — haddan katta`]);
    } else if (q.kind === 'oshxona') {
      if (w < N.kitW - 0.02) out.push([5, `${B('39-band', '5.22')}: oshxona eni ${f1(w)} < ${f1(N.kitW)} m`]);
      const niche = ua && k <= 1 && !litSides(q.ring, wins).length;   // 5.19: oshxona-niche — maydon talabi yoʻq
      if (!niche && A < (k <= 1 ? N.kitA1 : N.kitA) - 0.05) out.push([3, `${B('35-band', '5.19')}: oshxona ${f1(A)} < ${k <= 1 ? N.kitA1 : N.kitA} m²`]);
    } else if (q.kind === 'prixojaya') {
      hasEntry = true; entryA += A;
      if (w < N.hallW - 0.02) out.push([5, `${B('40-band', '5.22')}: dahliz eni ${f1(w)} < ${f1(N.hallW)} m`]);
      if (A > CAP.prixojaya) out.push([3, `dahliz ${f1(A)} > ${CAP.prixojaya} m² (ANDOZA)`]);
    } else if (q.kind === 'xoll') {
      entryA += A;
      // c79: yordamchi xonalarga (hoʻl xona, kiyimxona) olib boradigan yoʻlak — ≥ 0,9 m; yashash xonalariga — ≥ 1,1 m (40-band)
      const aux = pw.find(p => p.room === q)?.kind === 'aux';
      if (aux ? w < N.auxW - 0.02 : w < N.corrW - 0.02) out.push([5, aux ? `${B('40-band', '')}: yordamchi xonalarga yoʻlak eni ${f1(w)} < 0,9 m` : `${B('40-band', '5.22')}: yoʻlak eni ${f1(w)} < ${f1(N.corrW)} m`]);
    } else if (q.kind === 'sanuzel' || q.kind === 'hx') {
      // ANDOZA: hojatxona jihozi (unitaz) sigʻishi kerak — mebel joylashtirilgan rejada tekshiriladi
      if (I.furn?.length && !I.furn.some(f => f.k === 'wc' && inPoly(f.ring.reduce((t, p) => [t[0] + p[0] / f.ring.length, t[1] + p[1] / f.ring.length] as XY, [0, 0] as XY), q.ring))) out.push([4, `${nm}: unitaz sigʻmaydi (ANDOZA)`]);
      if (q.kind === 'hx') {
        if (ua && A < 1.45) out.push([3, `ДБН В.2.2-15, 5.20: hojatxona ${f1(A)} < 1,5 m²`]);
        if (A > CAP.hx) out.push([3, `h/x ${f1(A)} > ${CAP.hx} m² (ANDOZA)`]);
        if (w < N.wcW - 0.02) out.push([1, `${B('43-band', '')}: hojatxona eni ${f1(w)} < ${ua ? '0,9' : '1,6'} m`]);
        continue;
      }
      if (A > CAP.sanuzel) out.push([5, `sanuzel ${f1(A)} > ${CAP.sanuzel} m² (ANDOZA)`]);
      if (A < N.bathA - 0.05 && !(ua && wetOk)) out.push([ua ? 4 : 2, `${B('35-band', '5.20')}: sanuzel ${f1(A)} < ${ua ? '4,9' : 4} m²`]);
      if (w < N.bathW - 0.02) out.push([1, `${B('43-band', '')}: birlashtirilgan sanuzel eni ${f1(w)} < ${ua ? '1,5' : '2,2'} m`]);
    } else if (q.kind === 'vanna') {
      if (ua && A < 3.25) out.push([3, `ДБН В.2.2-15, 5.20: vannaxona ${f1(A)} < 3,3 m²`]);
      if (A > CAP.vanna) out.push([4, `vannaxona ${f1(A)} > ${CAP.vanna} m² (ANDOZA)`]);
    } else if (q.kind === 'kir') {
      if (ua && w < 0.8) out.push([3, `(AMALIYOT): kir yuvish eni ${f1(w)} < 0,8 m`]);
      if (A > CAP.kir) out.push([3, `kir yuvish ${f1(A)} > ${CAP.kir} m² (ANDOZA)`]);
    } else if (q.kind === 'garderob') {
      const cap = k <= 2 ? CAP.garderob12 : CAP.garderob3;
      if (A > cap) out.push([4, `kiyimxona ${f1(A)} > ${cap} m² (ANDOZA)`]);
    }
  }
  // 5.20: har kvartirada kamida bitta birlashtirilgan sanuzel — konturga kesilganda yoʻqolib qolgan boʻlsa, reja yaroqsiz
  if (ua && !I.rooms.some(q => q.kind === 'sanuzel') && !(I.rooms.some(q => q.kind === 'vanna') && I.rooms.some(q => q.kind === 'hx'))) out.push([20, 'ДБН В.2.2-15, 5.20: sanuzel yoʻq']);
  if (hasEntry && entryA < N.entryA - 0.05) out.push([1, `${B('35-band (TALQIN)', '')}: dahliz + yoʻlak ${f1(entryA)} < 4 m²`]);
  return out;
}
/** buzilishlar ogʻirligi yigʻindisi */
export const normScore = (v: [number, string][]) => v.reduce((t, x) => t + x[0], 0);
/**
 * 10.12 (egasi: «ok» — qorongʻi qismi faqat dahliz, sanuzel yoki garderob boʻlib, yashash xonalari fasadda qolsa, 10,5 m qoidasi yumshaydi;
 * «ikkalasiyam bizni qoidalarga zid» — 87,5 m² li 1 xonali (xonasi 67,7 m²) va 18,5 m² kir yuvish xonali «4x → 2x»):
 * qorongʻi qismi katta kvartira ichki rejasi bilan tekshiriladi. Yaroqli, agar:
 *   - reja bor; har yashash xonasi derazali (normViol: «derazasiz» yoʻq), derazasiz xonalar faqat dahliz, yoʻlak, hoʻl xonalar, kiyimxona;
 *   - derazasizlari aqlga sigʻadigan oʻlchovda (sane() chegaralari: hoʻl xona ≤ 12, dahliz ≤ 16, kiyimxona ≤ 14, yoʻlak ≤ 16,5 m²);
 *   strict (maydon / deraza fasadi > 10,5 m — yumshatilgan qoida) qoʻshimcha:
 *   - zaxira («ustunli») reja emas, xonalar soni sigʻgan (kFit);
 *   - bir tomondan yoritilgan xona chuqurligi ≤ 6 m (SanQvaN 0102-25, 97-band), xona ≤ 55 m²;
 *   - oshxona derazali — ShNQ 2.08.01-24, 325-band; 1 xonalida istisno — 330-band (elektr plitali, ventilyatsiyali ovqat tayyorlash zonasi).
 */
export function deepLit(I: AptInterior | null, a: RuleApt, mods: FacadeMod[], strict = true): boolean {
  if (!I || !I.rooms.length) return false;
  if (strict && (I.simple || (I.kFit !== undefined && I.kFit < (a.rooms || 1)))) return false;
  if (normViol(I, a, mods).some(([, t]) => (strict ? /derazasiz|97-band|haddan katta|AMALIYOT\): .* chuqurligi/ : /derazasiz/).test(t))) return false;
  const CAPS: Partial<Record<InKind, number>> = { sanuzel: 12, vanna: 12, hx: 12, kir: 12, prixojaya: 16, garderob: 14, xoll: 16.5 };
  const k = I.kFit ?? Math.max(1, a.rooms || 1);
  const wins: [XY, XY][] = a.mods.map(i => mods[i]).filter(m => m && !m.blind).map(m => [m.a, m.b]);
  // oʻlchov chegarasi — derazasiz (qorongʻi) xonalarga
  if (I.rooms.some(q => (CAPS[q.kind] ?? Infinity) < area(q.ring) - 0.05 && !litSides(q.ring, wins).length)) return false;
  const DARK: InKind[] = ['prixojaya', 'xoll', 'sanuzel', 'vanna', 'hx', 'garderob', 'kir'];
  return I.rooms.every(q => DARK.includes(q.kind) || (q.kind === 'oshxona' && (!strict || k <= 1)) || litSides(q.ring, wins).length > 0);
}
/**
 * 3.11: variantlar tartibi — asosiy shablon; shu xonalar sonida boshqa shablonlar (ikki fasadli, yon kirishli); xonalar soni kamroq;
 * oʻrab turgan toʻrtburchak; oddiy zaxira. Birinchi «aqlga sigʻadigan» (sane) va meʼyorning qatʼiy (ogʻirligi ≥ 4) bandlari
 * buzilmagan reja olinadi; hech biri mos kelmasa — buzilishlar ogʻirligi eng kichigi (kvartira plansiz qolmaydi, buzilishlar
 * AptInterior.norm da koʻrinadi).
 */
const HARD = 4;
/** 07.12: xonalar soni rejada belgilangan (kFix — burchak ustuni) kvartira rejalanmoqda — umumiy xona kengroq boʻlishi mumkin */
let WIDEK = false;
export function aptInteriorK(a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  if (a.inner?.mir) return mirrored(aptInteriorK, a, mods);
  if (a.ns === 'UA' && !pnUA()) return withPN('UA', () => aptInteriorK(a, mods));
  const g0 = GRID, w0 = WIDEK; GRID = a.mods.length > 0 && a.mods.every(i => mods[i]?.grid === true); WIDEK = !!a.kFix;
  const r0 = REPAIR;
  try {
    if (!pnUA() || lDepth > 0) return aptInteriorK0(a, mods);
    // Ukraina: oddiy reja DBN kamchiligi bilan chiqsa — devorlari surilgan variant ham hisoblanadi va kamchiligi kami olinadi.
    // Qoʻlda sozlangan rejada (inner) shu tanlov takrorlanadi: devor sudralganda reja boshqa variantga sakramaydi
    const b = a.inner ? { ...a, inner: undefined } : a, sc = (I: AptInterior | null) => I ? normScore(normViol(I, b, mods)) + 6 * Math.max(0, (b.rooms || 1) - (I.kFit ?? (b.rooms || 1))) + (sane(I) ? 0 : 50) : Infinity;
    REPAIR = false; const I0 = aptInteriorK0(b, mods), s0 = sc(I0);
    if (s0 === 0 && !a.inner) return I0;
    REPAIR = true; const I1 = s0 > 0 ? aptInteriorK0(b, mods) : null; REPAIR = sc(I1) < s0;
    return a.inner ? aptInteriorK0(a, mods) : REPAIR ? I1 : I0;
  } finally { GRID = g0; WIDEK = w0; REPAIR = r0; }
}
/**
 * 05.11 (egasi, 20:30): seksiya uchidagi P / C kvartira — ikki fasad qanoti (A, B) va ular orasidagi koridor qoldigʻi (dahliz).
 * Mahalliy: u — gable (torets) dan ichkariga, v — A fasaddan (v = 0) B fasadgacha (v = D). Tartib (AMALIYOT):
 *   - dahliz — koridor qoldigʻi (kirish eshigi uning ichki uchida);
 *   - hoʻl xona — bir qanotning torets oraligʻi orqasida, dahliz yonida (2,3 × 2,6 m; 43-band: eni ≥ 2,2 m);
 *   - dahlizdan keng qanotda yoʻlak (1,2 m; 40-band: sof ≥ 1,1 m) — har xona eshigi yoʻlakka (oʻtish xonasi yoʻq);
 *   - xonalar — har oraliq (fasad moduli chegarasi = oʻq); eng kattasi (≥ 17 m², eni ≥ 3,1 m) — umumiy xona, keyingilari — yotoq
 *     (torets oraligʻi avval), ortgani — oshxona. Meʼyorlar normViol orqali tekshiriladi (35, 36, 40, 43-bandlar).
 */
function wingsInterior(a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  const ms = a.mods.map(i => mods[i]).filter(Boolean);
  const dirs: { U: XY; m: FacadeMod[] }[] = [];
  for (const m of ms) { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy); if (l < 0.3) continue; const U: XY = [dx / l, dy / l], g = dirs.find(q => Math.abs(q.U[0] * U[0] + q.U[1] * U[1]) > 0.995); if (g) g.m.push(m); else dirs.push({ U, m: [m] }); }
  for (const g of dirs.sort((p, q) => q.m.length - p.m.length)) {
    const U0 = g.U, N0: XY = [-U0[1], U0[0]], m0 = g.m[0];
    const lu = (p: XY) => (p[0] - m0.a[0]) * U0[0] + (p[1] - m0.a[1]) * U0[1], lv = (p: XY) => (p[0] - m0.a[0]) * N0[0] + (p[1] - m0.a[1]) * N0[1];
    const L = a.ring.map(p => [lu(p), lv(p)] as XY), u0 = Math.min(...L.map(p => p[0])), u1 = Math.max(...L.map(p => p[0])), v0 = Math.min(...L.map(p => p[1])), v1 = Math.max(...L.map(p => p[1]));
    const D = v1 - v0, WW = u1 - u0; if (D < 9 || D > 21 || WW < 4.5 || WW > 14) continue;
    const onA = g.m.filter(m => Math.abs(lv(m.a) - v0) < 0.35), onB = g.m.filter(m => Math.abs(lv(m.a) - v1) < 0.35); if (!onA.length || !onB.length) continue;
    const midV = [...new Set(L.map(p => Math.round((p[1] - v0) * 100) / 100).filter(v => v > 0.3 && v < D - 0.3))].sort((x, y) => x - y);
    if (midV.length < 1 || midV.length > 2) continue;
    const span = (v: number): [number, number] | null => { const xs: number[] = []; for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length], pv = p[1] - v0, qv = q[1] - v0; if ((pv - v) * (qv - v) < 0) xs.push(p[0] + (q[0] - p[0]) * (v - pv) / (qv - pv)); } return xs.length === 2 ? [Math.min(...xs) - u0, Math.max(...xs) - u0] : null; };
    const dv = lv(a.door) - v0;
    let vA = midV[0], vB = midV[midV.length - 1];
    const sA0 = span(vA / 2), sB0 = span((vB + D) / 2); if (!sA0 || !sB0) continue;
    let sS: [number, number] | null;
    if (midV.length === 2) sS = span((vA + vB) / 2);
    else {
      // P shakl: dahliz (koridor qoldigʻi) tor qanotning orqa qismida — chuqurligi eshikdan
      const bd = Math.max(1.4, Math.min(2.0, 2 * Math.abs(dv - vA)));
      if ((sA0[1] - sA0[0]) < (sB0[1] - sB0[0])) { sS = sA0; vA = vA - bd; } else { sS = sB0; vB = vB + bd; }
    }
    if (!sS) continue;
    const sA = sA0, sB = sB0;
    const atLo = [sA, sB, sS].every(s => s[0] < 0.2), atHi = [sA, sB, sS].every(s => s[1] > WW - 0.2); if (atLo === atHi) continue;
    const fl = atHi;   // u teskari: gable u = 0 da
    const ext = (s: [number, number]) => fl ? WW - s[0] : s[1];
    const Wa = ext(sA), Wb = ext(sB), Ws = ext(sS); if (Ws < 1.6 || Ws > Math.min(Wa, Wb) + 0.2) continue;
    const ar = Wa * vA + Wb * (D - vB) + Ws * (vB - vA); if (Math.abs(ar - area(a.ring)) > 1.0) continue;
    const du = fl ? u1 - lu(a.door) : lu(a.door) - u0; if (Math.abs(du - Ws) > 0.4 || dv < vA - 0.2 || dv > vB + 0.2) continue;
    const bays = (list: FacadeMod[], Wq: number): number[] => { const b = [0, Wq]; for (const m of list) for (const p of [m.a, m.b]) { const x = fl ? u1 - lu(p) : lu(p) - u0; if (x > 2.4 && x < Wq - 2.4 && b.every(y => Math.abs(y - x) > 2.4)) b.push(x); } return b.sort((x, y) => x - y); };
    const h = CORR_H, dw = 2.6, ws = (pnUA() ? 2.2 : NORM.bathW) + T;   // 43-band: birlashtirilgan sanuzel eni ≥ 2,2 m (sof)
    const narrowA = Wa < Ws + 0.3, narrowB = Wb < Ws + 0.3;
    const wetA = narrowA ? true : narrowB ? false : vA >= D - vB;
    const k = Math.max(2, Math.min(3, a.rooms || 2));
    const Lc: Local = { rooms: [], walls: [], entry: [Ws, (vA + vB) / 2], master: false };
    const room = (x0: number, y0: number, x1: number, y1: number, kind: InKind, poly?: XY[]) => { Lc.rooms.push({ r: [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)], kind, ...(poly ? { poly } : {}) }); return Lc.rooms.length - 1; };
    const wall = (x0: number, y0: number, x1: number, y1: number, cuts: Cut[] = []) => { if (Math.hypot(x1 - x0, y1 - y0) > 0.05) Lc.walls.push({ a: [x0, y0], b: [x1, y1], cuts }); };
    /** gorizontal devor (v = y) x0 → x1, eshik [ds, ds + w] da; ochilish fasad tomonga (sgn) */
    const hDoor = (y: number, x0: number, x1: number, ds: number, sgn: number, w = 0.8) => wall(x0, y, x1, y, [{ k: 'door', s: ds - x0, w, side: (sgn > 0 ? 1 : -1) as 1 | -1, hinge: 0 }]);
    room(0, vA, Ws, vB, 'prixojaya');
    const fronts: { i: number; w: number; d: number; gable: boolean }[] = [];
    // 12.11 (sayoz qanot P/C, ikki oraliqli uch): derazali oraliqlar xonalardan ortiq boʻlsa — hoʻl boʻlmagan qanotning dahlizga yaqin
    // ikki oraligʻi bitta xonaga (umumiy xona) qoʻshiladi; aks holda ikkinchi «oshxona» chiqardi
    const nB = (q: FacadeMod[], Wq: number) => bays(q, Wq).length - 1;
    let extra = nB(onA, Wa) + nB(onB, Wb) - ((wetA ? !narrowA : !narrowB) ? 1 : 0) - (k + 1);
    for (const isA of [true, false]) {
      const Wq = isA ? Wa : Wb, bq = bays(isA ? onA : onB, Wq);
      if (extra > 0 && isA !== wetA && bq.length > 3) { bq.splice(bq.length - 2, 1); extra--; }
      const dep = isA ? vA : D - vB, back = isA ? vA : vB, sgn = isA ? -1 : 1;
      const V = (t: number) => back + sgn * t, isWet = isA === wetA, narrow = isA ? narrowA : narrowB;
      if (dep < 4.5) return null;
      const front = (j: number, t0: number, kind: InKind = 'yotoq', poly?: XY[]) => { const x0 = bq[j], x1 = bq[j + 1]; fronts.push({ i: room(x0, V(t0), x1, V(dep), kind, poly), w: x1 - x0, d: dep - t0, gable: j === 0 }); };
      // xona orqa devori (v = V(t)) — eshik [d0, d1] oraligʻida (yoʻlak / dahliz tomoni)
      const backWall = (j: number, t: number, d0: number, d1: number) => { const x0 = bq[j], x1 = bq[j + 1], a0 = Math.max(x0, d0) + 0.21, a1 = Math.min(x1, d1) - 0.21; if (a1 - a0 < 0.7) return false;   /* DOOR_GAP: jamba qoʻshni devor yuzasidan ≥ 0,15 m */ const w = Math.min(0.8, a1 - a0); hDoor(V(t), x0, x1, a1 - w, -sgn, w); return true; };
      if (isWet && narrow && dep - NORM.depth1 > dw + 0.2) {
        // 12.11 (P/C chuqur qanot, ≥ 18 m): tor qanot chuqur — xona chuqurligi ≤ 6 m (SanQvaN 0102-25, 97-band); orqada hoʻl xona,
        // dahlizdan yoʻlak (xoll) va kiyimxona, xona — fasad tomonda butun eni boʻylab
        const x1 = bq[1], tr = dep - NORM.depth1; if (x1 - ws < 1.15) return null;
        room(0, V(0), ws, V(dw), 'sanuzel'); room(ws, V(0), x1, V(tr), 'xoll');
        if (tr - dw >= 1.0) { room(0, V(dw), ws, V(tr), 'garderob'); wall(ws, V(dw), ws, V(tr), [{ k: 'door', s: Math.max(0.15, (tr - dw - 0.7) / 2), w: Math.min(0.7, tr - dw - 0.3), side: (isA ? 1 : -1) as 1 | -1, hinge: 0 }]); }
        wall(0, V(dw), ws, V(dw)); wall(ws, V(0), ws, V(dw), [{ k: 'door', s: 0.3, w: 0.7, side: (isA ? -1 : 1) as 1 | -1, hinge: 0 }]);
        fronts.push({ i: room(0, V(tr), x1, V(dep), 'yotoq'), w: x1, d: dep - tr, gable: true }); { const dwid = Math.min(0.8, x1 - ws - 0.42); hDoor(V(tr), 0, x1, x1 - 0.21 - dwid, -sgn, dwid); }
        wall(0, back, ws, back); { const dwid = Math.min(0.8, x1 - ws - 0.4); if (dwid < 0.6 - 1e-6) return null; hDoor(back, ws, x1, ws + (x1 - ws - dwid) / 2, sgn, dwid); }
        for (let j = 1; j < bq.length - 1; j++) { front(j, 0); }
      } else if (isWet && narrow) {
        // tor qanot (P oyogʻi): orqada hoʻl xona [0, ws], xona — L shakl (dahlizdan kirish uyasi bilan)
        // 12.11 (sayoz 12–13 m qanot): xona oldi ≥ 2,6 m (avval 3,0) — L shakl yotoqxona ≈ 11–12 m²
        if (Wq - ws < 0.85 || dep - dw < 2.6) return null;
        room(0, V(0), ws, V(dw), 'sanuzel');
        const x1 = bq[1], poly: XY[] = [[0, V(dw)], [ws, V(dw)], [ws, V(0)], [x1, V(0)], [x1, V(dep)], [0, V(dep)]];
        fronts.push({ i: room(0, V(0), x1, V(dep), 'yotoq', poly), w: x1, d: dep - dw, gable: true });
        wall(0, V(dw), ws, V(dw)); wall(ws, V(0), ws, V(dw), [{ k: 'door', s: 0.3, w: 0.7, side: (isA ? -1 : 1) as 1 | -1, hinge: 0 }]);
        wall(0, back, ws, back); { const dwid = Math.min(0.8, x1 - ws - 0.4); if (dwid < 0.6 - 1e-6) return null; hDoor(back, ws, x1, ws + (x1 - ws - dwid) / 2, sgn, dwid); }
        for (let j = 1; j < bq.length - 1; j++) { front(j, 0); }
      } else if (isWet) {
        // keng qanot: orqa zona (2,6 m) — hoʻl xona, tik yoʻlak, kiyimxona; old tomonda yoʻlak tasmasi (1,2 m)
        const xh = ws + h; if (dep - dw < 3.0 || Wq < xh + 0.5) return null;
        room(0, V(0), ws, V(dw), 'sanuzel');
        room(ws, V(0), xh, V(dw - h), 'xoll'); room(ws, V(dw - h), Wq, V(dw), 'xoll');
        // 12.11: kiyimxona ≤ 7,5 m² (ANDOZA chegarasi 8 m²) — keng qanotda ortgani yoʻlak (xoll)
        const gW = Math.min(Wq - xh, 7.5 / Math.max(0.5, dw - h)); if (Wq - xh - gW > 0.05) room(xh + gW, V(0), Wq, V(dw - h), 'xoll');
        if (gW >= 1.2) { room(xh, V(0), xh + gW, V(dw - h), 'garderob'); wall(xh, V(0), xh, V(dw - h), [{ k: 'door', s: 0.25, w: Math.min(0.7, dw - h - 0.4), side: (isA ? 1 : -1) as 1 | -1, hinge: 0 }]); wall(xh, V(dw - h), xh + gW, V(dw - h)); if (Wq - xh - gW > 0.05) wall(xh + gW, V(0), xh + gW, V(dw - h)); }
        wall(ws, V(0), ws, V(dw), [{ k: 'door', s: dw - h + 0.2, w: 0.7, side: (isA ? -1 : 1) as 1 | -1, hinge: 0 }]);
        wall(0, back, ws, back); if (Wq > Ws + 0.3) wall(Ws, back, Wq, back);
        // torets va keyingi oraliq — bitta xona (umumiy xona, ikki derazali): torets oraligʻida eshikka joy yetmaydi (sanuzel + yoʻlak)
        const bm = bq.length > 2 ? [0, ...bq.slice(2)] : bq;
        for (let j = 0; j < bm.length - 1; j++) { const x0 = bm[j], x1 = bm[j + 1]; fronts.push({ i: room(x0, V(dw), x1, V(dep), 'yotoq'), w: x1 - x0, d: dep - dw, gable: j === 0 }); const a0 = Math.max(x0, ws) + 0.21, a1 = x1 - 0.21; if (a1 - a0 < 0.7) return null; const w = Math.min(0.8, a1 - a0); hDoor(V(dw), x0, x1, a1 - w, -sgn, w); }
        for (let j = 1; j < bm.length - 1; j++) wall(bm[j], V(dw), bm[j], V(dep));
      } else if (Wq > Ws + 0.3) {
        // keng qanot: orqada yoʻlak tasmasi (dahlizdan). 07.11 (egasi: «kvartira ichidagi yoʻlaklar juda tor»; chuqur qanot): xona
        // chuqurligi ≤ 6 m (SanQvaN 0102-25, 97-band) — ortgan chuqurlik avval yoʻlakka (≤ 1,8 m), undan ortgani — kiyimxona tasmasi
        const ht = Math.min(2.4, Math.max(CORR_H, dep - NORM.depth1));   // ≤ 2,4 m — keng yoʻlak (xoll), undan chuqurroq qanotda xona > 6 m (normViol koʻrsatadi)
        room(0, V(0), Wq, V(ht), 'xoll'); wall(Ws, back, Wq, back);
        for (let j = 0; j < bq.length - 1; j++) { front(j, ht); if (!backWall(j, ht, 0, Wq)) return null; }
      } else {
        for (let j = 0; j < bq.length - 1; j++) { front(j, 0); if (!backWall(j, 0, 0, Ws)) return null; }
      }
      if (!(isWet && !narrow)) for (let j = 1; j < bq.length - 1; j++) wall(bq[j], V(isWet ? dw : Wq > Ws + 0.3 ? Math.min(2.4, Math.max(CORR_H, dep - NORM.depth1)) : 0), bq[j], V(dep));
    }
    if (fronts.length < k) return null;
    const byA = [...fronts].sort((p, q) => q.w * q.d - p.w * p.d);
    const live = byA.find(f => f.w >= NORM.liveW + T && f.w * f.d >= NORM.liveA + 1); if (!live) return null;
    Lc.rooms[live.i].kind = 'umumiy';
    const beds = byA.filter(f => f !== live).sort((p, q) => Number(q.gable) - Number(p.gable) || q.w * q.d - p.w * p.d).slice(0, k - 1);
    for (const f of fronts) if (f !== live && !beds.includes(f)) Lc.rooms[f.i].kind = 'oshxona';
    // oshxona qatori: oshxona (boʻlsa) yoki umumiy xonaning fasadga perpendikulyar devori boʻylab (gable dan uzoq tomoni)
    const kq = fronts.find(f => Lc.rooms[f.i].kind === "oshxona") ?? live, [, ky0, kx1, ky1] = Lc.rooms[kq.i].r, kx = kx1 - 0.35;
    Lc.kitchen = [[kx, ky0 + 0.6], [kx, Math.min(ky1 - 0.6, ky0 + 3.6)]];
    const b = build(Lc);
    const toW = (p: XY): XY => { const uu = fl ? u1 - p[0] : u0 + p[0], vv = v0 + p[1]; return [m0.a[0] + U0[0] * uu + N0[0] * vv, m0.a[1] + U0[1] * uu + N0[1] * vv]; };
    const dirW = (n: XY): XY => { const u = fl ? -n[0] : n[0]; return [U0[0] * u + N0[0] * n[1], U0[1] * u + N0[1] * n[1]]; };
    const walls = b.walls.map(([p, q]) => [toW(p), toW(q)] as [XY, XY]);
    const doors: InDoor[] = b.doors.map(d => ({ ...d, h: toW(d.h), a: toW(d.a), n: dirW(d.n) }));
    for (const i of doorClashes(doors, walls, a.ring)) doors[i] = { ...doors[i], kind: 'slide' };
    const furn = furnish(Lc, b.doors, b.walls).map(f => ({ k: f.k, ring: f.ring.map(toW) }));
    const rooms: InRoom[] = Lc.rooms.map(q => { const [x0, y0, x1, y1] = q.r, pr = q.poly ?? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], ring = pr.map(toW); return { ring, kind: q.kind, area: Math.max(0, area(pr) - T * (x1 - x0 + y1 - y0) / 2), wet: WET.includes(q.kind) }; });
    return { rooms, walls, doors, entry: toW(Lc.entry), kitchen: [toW(Lc.kitchen[0]), toW(Lc.kitchen[1])], master: false, furn };
  }
  return null;
}

/** 07.12: konturga kesilgan reja yaroqli — yoʻlaklar 40-band enidan tor emas (L shakldagi torets: kesimdan 0,25 m lik «yoʻlak» qolardi) */
function cleanCut(_rooms: InRoom[], I: AptInterior): boolean { return passWidths(I).every(p => p.kind === 'dahliz' || p.w >= (p.kind === 'live' ? NORM.corrW : NORM.auxW) - 0.015); }
function aptInteriorK0(a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  const cands: { J: AptInterior; sc: number; v: [number, string][] }[] = [];
  // kFit (xonalar soni kamaytirilgan) variant darhol olinmaydi — faqat nomzod (har yoʻqotilgan xona uchun +6): 3 xonali kvartira
  // kichik buzilish (vannaxona 10 m²) uchun 35 m² xona + 32 m² oshxonali 1 xonaliga aylanib ketmasin
  const take = (J: AptInterior | null, pen = 0, auto = pen === 0): AptInterior | null => {
    if (!J) return null;
    if (a.inner) return J;   // qoʻlda sozlangan reja — foydalanuvchi tanlovi
    const v = normViol(J, a, mods), ok = sane(J);
    if (auto && ok && !v.some(x => x[0] >= HARD)) return v.length ? { ...J, norm: v.map(x => x[1]) } : J;
    cands.push({ J, sc: normScore(v) + (ok ? 0 : 50) + pen, v }); return null;
  };
  // 05.11: seksiya uchidagi P / C kvartira — qanotlar + dahliz shabloni avval
  if (a.torets) { const J = take(wingsInterior(a, mods)); if (J) return J; }
  const I = take(aptInterior0(a, mods)); if (I) return I;
  const why = lastWhy;
  // shu xonalar sonida boshqa shablonlar (masalan, tor torets kvartirasi — ikki fasadli: xona butun eni boʻylab fasadda)
  // 07.12: kemtikli (yorugʻlik choʻntagi) ikki fasadli kvartira — toʻgʻri toʻrtburchak shabloni haqiqiy konturga kesiladi (xonalar kemtikka chiqmasin)
  const thr = (b: RuleApt): AptInterior | null => { const J = throughInterior(b, mods); if (!J) return null; const o = obb2(b.ring); if (area(b.ring) / Math.max(1, o.L * o.S) > 0.985) return J; const c = clipToRing(J.rooms, J.walls, b.ring); if (!c || !c.rooms.length) return null; const K = { ...J, rooms: c.rooms, walls: c.walls };
    // kesilgach maydalangan (< 0,9 m² boʻlak) yoki yoʻlagi 40-band enidan tor reja olinmaydi (L shakldagi torets kvartirasi)
    return cleanCut(K.rooms, K) ? K : null; };
  for (const J0 of [thr(a), sideInterior(a, mods)]) { const J = take(J0); if (J) return J; }
  if ((a.rooms ?? 0) > 1) {
    for (let k = a.rooms - 1; k >= 1; k--) { const J0 = aptInterior0({ ...a, rooms: k }, mods) ?? thr({ ...a, rooms: k }); const J = take(J0 ? { ...J0, kFit: k } : null, 6 * (a.rooms - k)); if (J) return J; }
  }
  // notekis shakl (burchak, uch): oʻrab turgan toʻgʻri toʻrtburchakda reja, keyin haqiqiy konturga kesiladi (clipToRing).
  // 07.12: 1 xonalilarda ham (kesik burchakli burchak kvartirasi — sanuzelsiz «xona + dahliz» zaxirasiga tushmasin)
  if ((a.rooms ?? 0) >= 1) {
    const box = obbRing(a.ring);
    if (box) for (let k = a.rooms; k >= 1; k--) {
      CLIPR = a.ring; let J: AptInterior | null; try { J = aptInterior0({ ...a, ring: box, rooms: k }, mods); } finally { CLIPR = null; }
      if (J) { const c = clipToRing(J.rooms, J.walls, a.ring); if (c && c.rooms.length && cleanCut(c.rooms, { ...J, rooms: c.rooms, walls: c.walls })) { const R = take({ ...J, rooms: c.rooms, walls: c.walls, ...(k < a.rooms ? { kFit: k } : {}), furn: undefined }, 6 * (a.rooms - k)); if (R) return R; } }
    }
  }
  // zaxira reja faqat oshxona qatori sigʻgan boʻlsa afzal (aks holda boshqa variantlardan keyin)
  // 22.12: eshigi chuqurga qaragan (G shaklli) kvartirada dahliz tor chiqsa — dahlizi toʻla enli varianti ham sinaladi
  for (const deep of [false, true]) {
    if (deep && !cands[cands.length - 1]?.v.some(x => /dahliz eni/.test(x[1]))) break;
    const S0 = simpleInterior(a, mods, deep); if (!S0) break;
    const S = take(S0, (S0.furn ?? []).some(f => f.k === 'counter') ? 0 : 30); if (S) return S;
  }
  if (cands.length) { const b = cands.reduce((p, q) => q.sc < p.sc ? q : p); return { ...b.J, norm: b.v.map(x => x[1]) }; }
  lastWhy = why; return null;
}

/**
 * 01.11 (egasi: «planda kvartira plani bittasi yoʻq»): oxirgi zaxira — har qanday shakldagi kvartira uchun oddiy «ustunli» reja.
 * Eng uzun (derazali) fasad boʻylab xonalar ustunlari (har biri ≥ 2,9 m fasad), orqada xizmat tasmasi: dahliz (kirish eshigi) va sanuzel.
 * Xonalar soni fasad eniga sigʻganicha kamayadi (kFit). Toʻgʻri toʻrtburchak boʻlmasa — kontur bilan kesiladi.
 */
function simpleInterior(a: RuleApt, mods: FacadeMod[], deep = false): AptInterior | null {
  const ms = a.mods.map(i => mods[i]).filter(m => m && !m.blind); if (!ms.length) return null;
  const groups: { U: XY; len: number; m: FacadeMod[] }[] = [];
  for (const m of ms) { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy); if (l < 0.3) continue; const U: XY = [dx / l, dy / l], g = groups.find(q => Math.abs(q.U[0] * U[0] + q.U[1] * U[1]) > 0.995); if (g) { g.len += l; g.m.push(m); } else groups.push({ U, len: l, m: [m] }); }
  if (!groups.length) return null;
  const cen = a.ring.reduce((t, p) => [t[0] + p[0] / a.ring.length, t[1] + p[1] / a.ring.length] as XY, [0, 0] as XY);
  for (const g of groups.sort((p, q) => q.len - p.len)) {
    const m0 = g.m[0], U = g.U; let N: XY = [-U[1], U[0]];
    if ((cen[0] - m0.a[0]) * N[0] + (cen[1] - m0.a[1]) * N[1] < 0) N = [-N[0], -N[1]];
    const lu = (p: XY) => (p[0] - m0.a[0]) * U[0] + (p[1] - m0.a[1]) * U[1], lv = (p: XY) => (p[0] - m0.a[0]) * N[0] + (p[1] - m0.a[1]) * N[1];
    // 01.11 (egasi: L shaklli kvartiralarni ham hal qil): fasad chizigʻi orqasiga chiqqan tor boʻlak (devor qalinligi, koridor burchagi) — kesib tashlanadi
    let ring = a.ring;
    if (Math.min(...a.ring.map(lv)) < -0.4) {
      const big = 1e4, P = (u: number, v: number): XY => [m0.a[0] + U[0] * u + N[0] * v, m0.a[1] + U[1] * u + N[1] * v];
      const hp: XY[] = [P(-big, -0.05), P(big, -0.05), P(big, big), P(-big, big)];
      let best: XY[] | null = null, ba = 0;
      try { for (const pol of polygonClipping.intersection([[...a.ring, a.ring[0]]], [[...hp, hp[0]]])) { const r = pol[0].slice(0, -1) as XY[], ar = Math.abs(area(r)); if (ar > ba) { ba = ar; best = r; } } } catch { /* */ }
      if (!best || ba < 0.85 * Math.abs(area(a.ring))) continue;
      ring = signedArea(best) > 0 === signedArea(a.ring) > 0 ? best : best.reverse();
    }
    const u0 = Math.min(...ring.map(lu)), u1 = Math.max(...ring.map(lu)), v0 = Math.min(...ring.map(lv)), v1 = Math.max(...ring.map(lv));
    if (Math.abs(v0) > 0.8) continue;
    const W = u1 - u0, D = v1 - v0; if (W < 2.8 || D < 3.0) continue;
    const loc = (p: XY): XY => [lu(p) - u0, lv(p) - v0], toW = (p: XY): XY => [m0.a[0] + U[0] * (p[0] + u0) + N[0] * (p[1] + v0), m0.a[1] + U[1] * (p[0] + u0) + N[1] * (p[1] + v0)];
    const [du0, dv] = loc(a.door), du = Math.max(0, Math.min(W, du0));
    // qarama-qarshi fasad (ikki tomonlama kvartira): shu yoʻnalishdagi modullar v ≈ D da
    const back = g.m.some(m => Math.abs(lv(m.a) - v0 - D) < 0.8);
    const k0 = Math.max(1, Math.min(a.rooms || 1, 4));
    let L: Local = { rooms: [], walls: [], entry: [du, Math.max(0, Math.min(D, dv))], master: false };
    const kindsOf = (k: number): InKind[] => k === 1 ? ['xona'] : ['umumiy', ...Array(k - 1).fill('yotoq') as InKind[]];
    let kUsed = 0;
    if (D < 5.4) {
      // sayoz: ustunlar fasad boʻylab — [xona][dahliz + sanuzel ustuni eshik roʻparasida][xona]
      if (dv < D - 0.4) continue;
      const cw = pnUA() ? 1.7 : 1.8, ss = Math.min(W_SAN, D - 1.6); if (ss < 1.5) continue;
      let c0 = Math.max(0, Math.min(W - cw, du - cw / 2));
      // 08.11: eshik oʻrtada va ikki yon boʻlak ham < 2,6 m (masalan 6,5 m enli 1 xonali) — dahliz ustuni eshikni ichida saqlagan holda
      // bir tomonga suriladi, shunda bir yonda ≥ 2,6 m xona sigʻadi (aks holda kvartira ichki rejasiz qolardi)
      if (c0 < 2.6 && W - c0 - cw < 2.6 && W - cw >= 2.6) { for (const t of [2.6, W - cw - 2.6]) if (t >= 0 && t + cw <= W && du >= t + 0.1 && du <= t + cw - 0.1) { c0 = t; break; } }
      const c1 = c0 + cw;
      const left = c0, right = W - c1, ks: [number, number][] = [];
      if (left >= 2.6) ks.push([0, c0]); if (right >= 2.6) ks.push([c1, W]); if (!ks.length) continue;
      const k = Math.min(k0, ks.length), use = ks.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0])).slice(0, k), kinds = kindsOf(k);
      use.forEach((c, i) => L.rooms.push({ r: [c[0], 0, c[1], D], kind: kinds[i] }));
      // 3.11: ishlatilmagan yon boʻlak: 1 xonalida (≥ 1,7 m, 39-band) — alohida oshxona, aks holda (≥ 0,9 m) — kiyimxona; eshigi dahliz ustunidan
      let badSide = false;
      for (const [x0, x1] of [[0, c0], [c1, W]] as [number, number][]) {
        if (x1 - x0 <= 0.01 || use.some(c => Math.abs(c[0] - x0) < 1e-6 && Math.abs(c[1] - x1) < 1e-6)) continue;
        if (k === 1 && x1 - x0 >= NORM.kitW && !L.rooms.some(q => q.kind === 'oshxona')) L.rooms.push({ r: [x0, 0, x1, D], kind: 'oshxona' });
        else if (x1 - x0 >= 0.9) L.rooms.push({ r: [x0, 0, x1, D], kind: 'garderob' }); else badSide = true;
      }
      if (badSide) continue;
      L.rooms.push({ r: [c0, 0, c1, ss], kind: 'sanuzel' }, { r: [c0, ss, c1, D], kind: 'prixojaya' });
      // 3.11: oshxona qatori — asosiy xonaning orqa (koridor) devori boʻylab (alohida oshxona boʻlmasa); oldin bu tarmoqda yoʻq edi
      if (!L.rooms.some(q => q.kind === 'oshxona')) L.kitchen = [[use[0][0] + 0.15, D - 0.65], [use[0][1] - 0.15, D - 0.65]];
      L.walls.push({ a: [c0, ss], b: [c1, ss], cuts: [{ k: 'door', s: (cw - 0.7) / 2, w: 0.7, side: -1 }] });
      if (c0 > 0.01) L.walls.push({ a: [c0, 0], b: [c0, D], cuts: [{ k: 'door', s: ss + Math.max(0.05, (D - ss - 0.8) / 2), w: Math.min(0.8, D - ss - 0.1), side: 1 }] });
      if (c1 < W - 0.01) L.walls.push({ a: [c1, 0], b: [c1, D], cuts: [{ k: 'door', s: ss + Math.max(0.05, (D - ss - 0.8) / 2), w: Math.min(0.8, D - ss - 0.1), side: -1 }] });
      kUsed = k;
    } else {
      // fasad tasmasi (xonalar ≤ 6,5 m chuqur), orqa fasad boʻlsa — ikkinchi tasma; oʻrtada xizmat zonasi: dahliz, sanuzel, kiyimxona
      // kirish yon devorda, fasadga yaqinroq boʻlsa — old tasma eshikkacha qisqaradi (≥ 3,4 m)
      // 3.11: SanQvaN 0102-25, 97-band — xona chuqurligi ≤ 6 m (oldin 6,5); yon devordagi kirish eshigi (0,9 m) old xona devoridan
      // ≥ 0,15 m (DOOR_GAP) qochsin — old xona devori eshikdan oldinga suriladi
      const hmin = pnUA() ? 2.35 : 1.7, gapE = 0.45 + T / 2 + DOOR_GAP, sideE = du < 0.3 || du > W - 0.3, rfMax = Math.min(NORM.depth1, D - hmin);
      // 22.12 (deep): kirish eshigi chuqurga qaragan devorda (G shaklida ichki burchak yonida, ortida — yoʻlak) boʻlsa, dahliz toʻla eni bilan eshikdan
      // oldinda joylashadi (oldin old xona eshikka 0,7 m qolguncha chuqurlashib, dahliz 0,6 m chiqardi: 40-band — 1,4 m)
      const at = (x: number, y: number) => inPoly(toW([x, y]), ring), deepDoor = deep && [-0.2, 0.2].every(q => !at(du + q, dv + 0.35) && at(du + q, dv - 0.35));
      if (deep && !deepDoor) continue;
      let Rf = Math.min(rfMax, Math.max(3.4, dv - (deepDoor ? NORM.hallW + T : 0.7)));
      if (sideE && Math.abs(dv - Rf) < gapE && dv - gapE >= 2.6) Rf = dv - gapE;   // sayozroq old xona (normViol oʻlchaydi)
      const Rb = back && D - Rf - hmin >= 3.4 ? Math.min(NORM.depth1, D - Rf - hmin) : 0, s0 = Rf, s1 = D - Rb, hz = s1 - s0;
      if (Rf < (sideE ? 2.6 : 3.4) || dv < s0 - 0.4 || dv > s1 + 0.4) continue;
      if (sideE && Math.min(Math.abs(dv - s0), Rb ? Math.abs(dv - s1) : 9) < gapE - 0.01) continue;
      // 07.12 (mebel sinovi: 4,4 m enli 1 xonalida sanuzel 1,6 m — unitaz va qoʻl yuvgich sigʻmasdi): dahlizga ≥ 1,8 m qolsa sanuzel 2,2 m (43-band)
      const sw = Math.min(W_SAN, Math.max(1.6, W * 0.3, W - 1.8)), atLo = du > W / 2, sa = atLo ? 0 : W - sw, sb = atLo ? sw : W, pa = atLo ? sw : 0, pb = atLo ? W : W - sw;
      if (pb - pa < 1.4) continue;
      // xonalar taqsimoti: umumiy — old tasmada eshik tomonda; qolganlari — old va orqa tasmalarga
      const colsOf = (n: number, wUm: number | null): [number, number][] | null => { if (n === 0) return []; const um = wUm == null ? W / n : n === 1 ? W : Math.max(3.4, Math.min(W - 2.6 * (n - 1), W * (n === 2 ? 0.5 : 0.4))), rest = n > 1 ? (W - um) / (n - 1) : 0; if (n > 1 && rest < 2.6) return null; const ws = wUm == null ? Array(n).fill(W / n) as number[] : [um, ...Array(n - 1).fill(rest) as number[]], seq = atLo ? ws.slice().reverse() : ws; let x = 0; const c = seq.map(w => { const q: [number, number] = [x, x + w]; x += w; return q; }); return atLo ? c.reverse() : c; };
      let k = k0, front: [number, number][] | null = null, rear: [number, number][] | null = [];
      for (; k >= 1; k--) {
        const nb = Rb ? Math.min(Math.floor((W + 0.2) / 2.9), Math.floor((k - 1) / 2 + 0.5)) : 0, nf = k - nb;
        front = colsOf(nf, 1); rear = colsOf(nb, null);
        if (front && rear && front.every(([c0, c1]) => Math.min(c1, pb) - Math.max(c0, pa) >= 0.9) && rear.every(([c0, c1]) => Math.min(c1, pb) - Math.max(c0, pa) >= 0.9)) break;
      }
      if (k < 1 || !front || !rear) continue;
      const kinds = kindsOf(k);
      front.forEach(([c0, c1], i) => L.rooms.push({ r: [c0, 0, c1, s0], kind: kinds[i] }));
      rear.forEach(([c0, c1], i) => L.rooms.push({ r: [c0, s1, c1, D], kind: kinds[front!.length + i] }));
      const ss = Math.min(2.4, hz);
      // 01.11 (egasi: chuqur kvartirada dahliz juda katta): xizmat zonasi chuqur boʻlsa (> 3,2 m, bir tomonlama) — dahliz yoʻlak (1,5 m) va
      // kirishgacha ustun (1,5 m), qolgan joy — kiyimxona / omborlar (eshiklari yoʻlakdan)
      const hw0 = pnUA() ? 1.7 : 1.5, sB = s0 + hw0, deepZ = !Rb && hz > 3.2 && pb - pa >= 2.6;
      if (deepZ) {
        const cw = hw0, side = du <= pa + 0.3 ? 'lo' : du >= pb - 0.3 ? 'hi' : 'mid';
        const cu0 = side === 'lo' ? pa : side === 'hi' ? pb - cw : Math.max(pa, Math.min(pb - cw, du - cw / 2)), cu1 = cu0 + cw;
        const poly: XY[] = [[pa, s0], [pb, s0], [pb, sB], [cu1, sB], [cu1, s1], [cu0, s1], [cu0, sB], [pa, sB]].filter((q, i, arr) => i === 0 || Math.hypot(q[0] - arr[i - 1][0], q[1] - arr[i - 1][1]) > 1e-6) as XY[];
        L.rooms.push({ r: [pa, s0, pb, s1], kind: 'prixojaya', poly });
        if (cu0 - pa >= 1.0) { L.rooms.push({ r: [pa, sB, cu0, s1], kind: 'garderob' }); L.walls.push({ a: [cu0, sB], b: [cu0, s1], cuts: [] }); }
        if (pb - cu1 >= 1.0) { L.rooms.push({ r: [cu1, sB, pb, s1], kind: 'garderob' }); L.walls.push({ a: [cu1, sB], b: [cu1, s1], cuts: [] }); }
        const hw = (x0: number, x1: number) => { if (x1 - x0 < 0.05) return; const w = Math.min(0.7, x1 - x0 - 0.2); L.walls.push({ a: [x0, sB], b: [x1, sB], cuts: x1 - x0 >= 1.0 ? [{ k: 'door', s: Math.max(0.1, (x1 - x0 - w) / 2), w, side: 1 }] : [] }); };
        hw(pa, cu0); hw(cu1, pb);
        L.rooms.push({ r: [sa, s0, sb, s0 + ss], kind: 'sanuzel' });
      } else L.rooms.push({ r: [pa, s0, pb, s1], kind: 'prixojaya' }, { r: [sa, s0, sb, s0 + ss], kind: 'sanuzel' });
      if (hz - ss >= 1.0) L.rooms.push({ r: [sa, s0 + ss, sb, s1], kind: deepZ ? 'kir' : 'garderob' });   // chuqur zonada — sanuzel orqasida kir yuvish xonasi (eshigi sanuzeldan)
      else if (hz - ss > 0.01) L.rooms[L.rooms.length - 1].r[3] = s1;
      const dcut = (cs: [number, number][], side: 1 | -1): Cut[] => cs.map(([c0, c1]) => { const o0 = Math.max(c0, pa), o1 = Math.min(c1, pb), w = 0.8; return { k: 'door' as const, s: Math.max(o0 + 0.05, Math.min(o1 - w - 0.05, (o0 + o1) / 2 - w / 2)), w, side }; });
      L.walls.push({ a: [0, s0], b: [W, s0], cuts: dcut(front, -1) });
      if (Rb) L.walls.push({ a: [0, s1], b: [W, s1], cuts: dcut(rear, 1) });
      const vw = (cs: [number, number][], y0: number, y1: number) => { for (let i = 1; i < cs.length; i++) { const x = atLo ? cs[i - 1][0] : cs[i][0]; L.walls.push({ a: [x, y0], b: [x, y1], cuts: [] }); } };
      vw(front, 0, s0); vw(rear, s1, D);
      const sx = atLo ? sw : W - sw, dw = Math.min(0.7, ss - 0.3);
      const cutsS: Cut[] = [{ k: 'door', s: Math.max(0.1, (ss - dw) / 2), w: dw, side: atLo ? 1 : -1 }];
      if (hz - ss >= 1.0 && !deepZ) { const gw = Math.min(0.7, hz - ss - 0.2); cutsS.push({ k: 'door', s: ss + Math.max(0.1, (hz - ss - gw) / 2), w: gw, side: atLo ? 1 : -1 }); }
      L.walls.push({ a: [sx, s0], b: [sx, s1], cuts: cutsS });
      if (hz - ss >= 1.0) L.walls.push({ a: [sa, s0 + ss], b: [sb, s0 + ss], cuts: deepZ ? [{ k: 'door', s: Math.max(0.1, (sw - 0.7) / 2), w: 0.7, side: 1 }] : [] });
      // 1.11: oshxona qatori umumiy xonaning yon devori boʻylab (orqa devorda eshiklar — qator sigʻmasdi)
      if (k >= 1 && front.length) { const [c0, c1] = front[0], x = c0 < 0.01 ? 0 : W - c1 < 0.01 ? W - 0.6 : c0; L.kitchen = s0 >= 3.2 ? [[x, 0.3], [x, Math.min(s0 - 0.3, 0.3 + 3.0)]] : [[c0 + 0.1, s0], [c1 - 0.1, s0]]; }
      kUsed = k;
    }
    L = rep(L, a, mods, toW); const b = build(L);
    const dirW = (n: XY): XY => [U[0] * n[0] + N[0] * n[1], U[1] * n[0] + N[1] * n[1]];
    const walls = b.walls.map(([p, q]) => [toW(p), toW(q)] as [XY, XY]);
    const doors: InDoor[] = b.doors.map(d => ({ ...d, h: toW(d.h), a: toW(d.a), n: dirW(d.n) }));
    for (const i of doorClashes(doors, walls, ring)) doors[i] = { ...doors[i], kind: 'slide' };
    let rooms: InRoom[] = L.rooms.map((q, li) => { const [x0, y0, x1, y1] = q.r, pr: XY[] = q.poly ?? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return { li, ring: pr.map(toW), kind: q.kind, area: Math.max(0, Math.abs(area(pr)) * (x1 - x0 - T) * (y1 - y0 - T) / ((x1 - x0) * (y1 - y0))), wet: WET.includes(q.kind) }; });
    let wl = walls;
    const clip = Math.abs(area(ring)) / (W * D) < 0.985;
    if (clip) { const c = clipToRing(rooms, walls, ring); if (!c || !c.rooms.length) continue; rooms = c.rooms; wl = c.walls; }
    const furn = furnish(L, b.doors, b.walls, clip ? ring.map(loc) : undefined).map(f => ({ k: f.k, ring: f.ring.map(toW) }));
    return { rooms, walls: wl, doors, entry: toW(L.entry), kitchen: L.kitchen ? [toW(L.kitchen[0]), toW(L.kitchen[1])] : undefined, master: false, furn, simple: true, ...(kUsed < (a.rooms || 1) ? { kFit: kUsed } : {}) };
  }
  return null;
}
/** Koʻpburchakni oʻrab turgan eng kichik toʻgʻri toʻrtburchak (halqa, aylanish yoʻnalishi saqlanadi) */
function obbRing(r: XY[]): XY[] | null {
  if (r.length < 3) return null;
  const o = obb2(r), U = o.U, V: XY = [-U[1], U[0]], pu = (p: XY) => p[0] * U[0] + p[1] * U[1], pv = (p: XY) => p[0] * V[0] + p[1] * V[1];
  const u0 = Math.min(...r.map(pu)), u1 = Math.max(...r.map(pu)), v0 = Math.min(...r.map(pv)), v1 = Math.max(...r.map(pv));
  const P = (u: number, v: number): XY => [U[0] * u + V[0] * v, U[1] * u + V[1] * v];
  const box = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  return (signedArea(box) > 0) === (signedArea(r) > 0) ? box : box.reverse();
}
function aptInterior0(a: RuleApt, mods: FacadeMod[]): AptInterior | null {
  lastWhy = 'frame'; const fr = frameOf(a, mods); if (!fr) return sideInterior(a, mods) ?? throughInterior(a, mods) ?? lInterior(a, mods);
  const { O, U, N, W, D, notch, clip, deep } = fr;
  lastWhy = `WD ${W.toFixed(1)}x${D.toFixed(1)}`; if (D < (a.rooms <= 1 ? 3.4 : 4.2) || D > 11.5 || W < 3) return null;
  const ntOf = (fl: boolean): Notch | undefined => notch && (fl ? { ...notch, side: notch.side === 'R' ? 'L' : 'R' } : notch);
  const { bounds, wins } = facadeOf(a, mods, O, U, W);
  const lv = (p: XY) => (p[0] - O[0]) * N[0] + (p[1] - O[1]) * N[1], lu = (p: XY) => (p[0] - O[0]) * U[0] + (p[1] - O[1]) * U[1];
  // kirish eshigi koridor devorida boʻlishi kerak
  lastWhy = `door v ${lv(a.door).toFixed(1)}/${D.toFixed(1)}`; if (lv(a.door) < D - 0.45) return null;
  const net = a.area * 0.85, k = Math.max(1, Math.min(4, a.rooms || 1));
  // ikki yoʻnalish: umumiy xona chapda yoki oʻngda — kirish eshigi (generator joyi) ga yaqinroq prixojayali variant
  const flipB = (b: number[]) => b.map(x => Math.round((W - x) * 100) / 100).sort((p, q) => p - q), flipW = (w: [number, number][]) => w.map(([p, q]) => [W - q, W - p] as [number, number]);
  const ov = a.inner ?? {};
  // koridor bilan umumiy kesma: eshik markazi undan chetlardan ≥ 0,6 m ichkarida (0,45 + 0,15)
  const ud0 = lu(a.door), h0 = Math.max(0.05, (a.doorLen ?? 1.8) / 2 - 0.6), udOf = (fl: boolean): [number, number] => fl ? [W - ud0 - h0, W - ud0 + h0] : [ud0 - h0, ud0 + h0];
  // 04.11 (egasi): «1 xonali uchun studiya formati» — sozlamada yoqilsa (inner.studio) avval studiya sinanadi, sigʻmasa — oddiy reja
  const st0 = k <= 1 && ov.studio === true;
  let opts = [false, true].map(fl => ({ fl, L: layoutLocal(W, D, k, net, fl ? flipB(bounds) : bounds, fl ? flipW(wins) : wins, st0, ov, ntOf(fl), udOf(fl)) }));
  if (st0 && opts.every(o => typeof o.L === 'string')) opts = [false, true].map(fl => ({ fl, L: layoutLocal(W, D, k, net, fl ? flipB(bounds) : bounds, fl ? flipW(wins) : wins, false, ov, ntOf(fl), udOf(fl)) }));
  // 1 xonali: oshxona alohida sigʻmasa — studiya (xona + oshxona qatori, tasmada sanuzel va prixojaya)
  if (k <= 1 && !st0 && opts.every(o => typeof o.L === 'string')) opts = [false, true].map(fl => ({ fl, L: layoutLocal(W, D, k, net, fl ? flipB(bounds) : bounds, fl ? flipW(wins) : wins, true, ov, ntOf(fl), udOf(fl)) }));
  // eshik umumiy xonadan uzoq uchida — dahliz eshik yonida, yoʻlak orqali umumiy xonaga
  if (!notch && opts.every(o => typeof o.L === 'string') && opts.some(o => o.L === 'eshik')) opts = [false, true].map(fl => ({ fl, L: layoutEnd(W, D, k, fl ? flipB(bounds) : bounds, fl ? flipW(wins) : wins, udOf(fl)) }));
  const ok = opts.filter(o => typeof o.L !== 'string') as { fl: boolean; L: Local }[];
  lastWhy = opts.map(o => typeof o.L === 'string' ? o.L : 'ok').join('|') + ` W${W.toFixed(1)} D${D.toFixed(1)} k${k}`; if (!ok.length) { const why0 = lastWhy, alt = sideInterior(a, mods) ?? throughInterior(a, mods) ?? lInterior(a, mods); if (!alt) lastWhy = why0; return alt; }
  const ud = lu(a.door);
  ok.sort((p, q) => Math.abs((p.fl ? W - p.L.entry[0] : p.L.entry[0]) - ud) - Math.abs((q.fl ? W - q.L.entry[0] : q.L.entry[0]) - ud));
  const pick = ov.flip && ok.length > 1 ? ok[1] : ok[0], fl = pick.fl;
  // qoʻlda surilgan devorlar: asl reja nusxasiga qoʻllanadi; boʻlmasa — asl reja
  const toW = (p: XY): XY => { const u = fl ? W - p[0] : p[0]; return [O[0] + U[0] * u + N[0] * p[1], O[1] + U[1] * u + N[1] * p[1]]; };
  const L0 = rep(pick.L, a, mods, toW), L1: Local = JSON.parse(JSON.stringify(L0)), L = ov.mv?.length && applyMoves(L1, ov.mv) ? L1 : JSON.parse(JSON.stringify(L0)) as Local;
  // 31.10: xona turlari (quruq ↔ quruq, hoʻl ↔ hoʻl) va eshiklar (oʻrni, ochilish tomoni)
  for (const [ri, kd] of ov.rk ?? []) { const q = L.rooms[ri]; if (q && WET.includes(q.kind) === WET.includes(kd as InKind)) q.kind = kd as InKind; }
  for (const [wi, ci, s0, sd, hg] of ov.dr ?? []) { const c = L.walls[wi]?.cuts[ci]; if (!c || c.k === 'open') continue; const len = Math.hypot(L.walls[wi].b[0] - L.walls[wi].a[0], L.walls[wi].b[1] - L.walls[wi].a[1]); c.s = Math.max(0.05, Math.min(len - c.w - 0.05, s0)); c.side = sd < 0 ? -1 : 1; c.hinge = hg ? 1 : 0; }
  const dirW = (n: XY): XY => { const u = fl ? -n[0] : n[0]; return [U[0] * u + N[0] * n[1], U[1] * u + N[1] * n[1]]; };
  const b = build(L);
  const doorHandles: DoorHandle[] = [];
  L.walls.forEach((wl, wi) => { const dx = wl.b[0] - wl.a[0], dy = wl.b[1] - wl.a[1], len = Math.hypot(dx, dy); if (len < 0.5) return; const o = toW(wl.a), t0 = dirW([dx / len, dy / len]); wl.cuts.forEach((c, ci) => { if (c.k !== 'open') doorHandles.push({ key: [wi, ci], o, t: t0, s: c.s, w: c.w, len, side: c.side ?? 1, hinge: c.hinge ?? 0 }); }); });
  const walls = b.walls.map(([p, q]) => [toW(p), toW(q)] as [XY, XY]);
  const doors: InDoor[] = b.doors.map(d => ({ ...d, h: toW(d.h), a: toW(d.a), n: dirW(d.n) }));
  // toʻqnashgan eshiklar: hoʻl xona / garderob eshigi — surma
  if (ov.slide) doors.forEach((d, i) => { if (d.kind === 'swing' && d.w <= 0.71) doors[i] = { ...d, kind: 'slide' }; });   // V2: hoʻl xona va garderob eshiklari — surma
  for (const i of doorClashes(doors, walls, a.ring)) doors[i] = { ...doors[i], kind: 'slide' };
  const rooms: InRoom[] = L.rooms.map(q => { const [u0, v0, u1, v1] = q.r, pr: XY[] = q.poly ?? [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], gross = (u1 - u0) * (v1 - v0); return { li: L.rooms.indexOf(q), ring: pr.map(toW), kind: q.kind, area: Math.max(0, area(pr) * (u1 - u0 - T) * (v1 - v0 - T) / gross), wet: WET.includes(q.kind) }; });
  const ent = toW(L.entry);
  const handles = clip || deep ? [] : wallHandles(L0, L, W, D, fl ? flipW(wins) : wins, fl ? flipB(bounds) : bounds, ov.mv ?? [], toW, dirW);
  if (deep) {
    // orqa tasma [D, deep]: eshik qarshisida xoll (1,6 m), yonlarida kiyimxona (≥ 1 m), devorlar va eshiklar
    const raw = (u: number, v: number): XY => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v], rect = (u0: number, u1: number): XY[] => [raw(u0, D), raw(u1, D), raw(u1, deep), raw(u0, deep)];
    const ud = Math.max(0.8, Math.min(W - 0.8, lu(a.door))), h0 = ud - 0.8, h1 = ud + 0.8, sd = deep - D;
    rooms.push({ ring: rect(h0, h1), kind: 'xoll', area: Math.max(0, 1.6 - T) * Math.max(0, sd - T), wet: false });
    for (const [u0, u1, uw] of [[0, h0, h0], [h1, W, h1]] as const) {
      if (u1 - u0 < 0.05) continue;
      if (u1 - u0 >= 1.0) {
        rooms.push({ ring: rect(u0, u1), kind: 'garderob', area: Math.max(0, u1 - u0 - T) * Math.max(0, sd - T), wet: false });
        const dw = Math.min(0.7, sd - 0.3), c = D + sd / 2;   // kiyimxona eshigi — xoll devorida
        walls.push([raw(uw, D), raw(uw, c - dw / 2)], [raw(uw, c + dw / 2), raw(uw, deep)]);
        doors.push({ kind: 'swing', h: raw(uw, c - dw / 2), a: raw(uw, c + dw / 2), n: uw === h0 ? [-U[0], -U[1]] : [U[0], U[1]], w: dw });
      } else rooms[rooms.length - 1] = { ...rooms[rooms.length - 1], ring: rect(Math.min(u0, h0), Math.max(u1, h1)) };
      walls.push([raw(u0, D), raw(u1, D)]);
    }
  }
  if (clip) { const c = clipToRing(rooms, walls, a.ring); if (!c) return null; rooms.splice(0, rooms.length, ...c.rooms); walls.splice(0, walls.length, ...c.walls); }
  return { rooms, walls, doors, entry: ent, handles, ...(clip || deep ? {} : { doorHandles }), kitchen: L.kitchen ? [toW(L.kitchen[0]), toW(L.kitchen[1])] : undefined, master: L.master, furn: furnish(L, b.doors, b.walls, clip ? a.ring.map(p => { const u = lu(p); return [fl ? W - u : u, lv(p)] as XY; }) : undefined).map(f => ({ k: f.k, ring: f.ring.map(toW) })) };
}
