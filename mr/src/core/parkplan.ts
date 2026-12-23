/**
 * Yer osti va stilobat avtoturargohining tipik sathi rejasi (08.12, egasi: «parkovkalarni boʻlinishi chiziqlar bilan koʻrsatish —
 * yer usti, yer osti, stilobat, koʻp qavatli»; 2-tur: «burilish radiuslari, bino ostidagi ustunlar, shaxtalar yoʻl ustiga tushmasin,
 * panduslar qoʻshni tomonga chiqmasin»). Avval sigʻim taxminiy edi: kvartalga sigʻadigan joylar × 0,8. Endi joylar, boʻlaklar,
 * koʻndalang ulovchi boʻlaklar, rampa, zina-lift tugunlari, shaxtalar va ustunlar joylashtiriladi, sigʻim chizilgan joylardan.
 *
 * NORMA (SHNQ 2.05.07-24, 01/2-32 tahriri):
 *  - 1-ilova 4-izoh — joy 5,5 × 2,5 m; 1-ilova 1-izoh — avtomobil yon tomonidan kolonnagacha ≥ 0,5 m; 1-ilova jadvali — «katta» sinf
 *    eni 1995 mm, minimal burilish radiusi 6200 mm (old gʻildirak izining tashqi chizigʻi boʻyicha, 3-izoh);
 *  - 37-band — rampalar soni (100 gacha — bir tasmali; 1000 gacha — 1–2 ikki tasmali; ortiq — 2–3 ikki tasmali);
 *  - 41-band — toʻgʻri rampa ≤ 18 %, egri ≤ 13 %, yurish qismi ≥ 3,5 m, egri qism tashqi radiusi ≥ 7,4 m;
 *  - 1081-band, 11-jadval — yer ostida eng uzoq joydan eng yaqin evakuatsiya chiqishigacha ≤ 40 m (chiqishlar orasida),
 *    ≤ 20 m (boshi berk qismda); yoʻl oʻtish yoʻllarining oʻrta chizigʻi boʻylab oʻlchanadi;
 *  - 125-band, 2-jadval — yongʻin boʻlmasi (otsek) qavat maydoni ≤ 3000 m²; 111-band — har boʻlmada ≥ 2 chiqish;
 *  - ShNQ 2.07.01-23, 411-band — nogironlar joylari ≥ 5 %; SHNQ 2.05.07-24, 255-band — kirish yoki lift yonida.
 * ANDOZA / TALQIN:
 *  - ustun 0,5 × 0,5 m; oraligʻi 0,7 m = 0,5 + 2 × (0,5 − (2,5 − 1,7) / 2) — 0,5 m oraliq talabidan, «oʻrtacha» sinf (TALQIN); hovlida 3 joy = 8,2 m;
 *  - burilish: kuzov boʻyicha tashqi radius 6,2 + 0,5 = 6,7 m, ichki (orqa gʻildirak) ≈ √(6,2² − 2,9²) − 1,6 ≈ 3,9 m (baza 2,9 m — TALQIN);
 *  - egri rampa: ichki radius 3,9 m (tashqi 7,4 m − tasma 3,5 m), ikki tasmali — tashqi 3,9 + 7,5 = 11,4 m;
 *  - tugunlar soni: kamida max(2, ⌈maydon / 3000⌉ + 1) (har boʻlmaga 2 chiqish, qoʻshni boʻlmalar bitta zinani boʻlishadi — TALQIN);
 *  - shamollatish shaxtasi (2 × 2 m) bitta joy oʻrnida, boʻlak ustiga tushmaydi; devor qalinligi 0,3 m.
 */
import type { XY } from './geo';
import { layoutStalls, layoutVariants, COL_W, CUT_PEN, type ParkModule, type ColGrid, type StallLayout } from './parking';
import { stepSet } from './axes';
import { rampNeed, pct5 } from './mlpark';
import { Bins, area, cen, dist, hitT, inRing, inside, mm, rectAlong, ringD, turnOk } from './parkgeo';
import { yolPlan, streetGeos, LINK_MIN, type Mouth, type RampPlan, type StreetGeo, type YolLayout, type YolPlan } from './parkyol';
export { TURN_R_OUT, TURN_R_IN, RAMP_R_IN, turnOk, rampStraight, rampCurved, type RampGeo } from './parkgeo';

export interface UgPlan {
  stalls: XY[][]; aisles: XY[][]; ramps: XY[][]; cores: XY[][]; cols: XY[][]; per: number; angle: number;
  /** shamollatish shaxtalari markazlari (joy oʻrniga koʻchirilgan) */ shafts: XY[];
  /** eng uzoq joydan eng yaqin zinagacha yoʻlak boʻylab, m */ evac: number; /** yongʻin boʻlmalari (≤ 3000 m²) */ otsek: number;
  /** koʻcha rampalari soni */ nRamps: number; /** rampa kontur ichiga sigʻdimi */ rampFit: boolean; /** 22.12: ikki va undan koʻp sathda ichki rampa sigʻdimi */ downFit: boolean; /** 22.12: yoʻlakka chiqa olmagan bino lift-zina tugunlari soni */ noLift: number; notes: string[];
  /** 09.12: lift-zina tugunidan boʻlakka piyoda oʻtish (joylar oʻrnida, eni 1,5 m) */ walks?: XY[][];
  /** 22.12: boshi berk yoʻlak oxirida aylanib olish joylari (2-ilova, 2-rasm; aisles ga ham kiradi) */ turns: XY[][];
  /** 22.12: rampalar alohida — koʻchaga va sathlar orasida; ramps — ularning barcha toʻrtburchaklari (avval koʻcha rampasi) */ rampList: RampPlan[];
  /** 22.12: koʻcha rampasi ogʻzi yoki stilobat darvozasi — kirish belgisi shu yerda; dir — tashqariga */ mouth: Mouth | null;
}
export const UG_WALL = 0.3, EVAC_MAX = 40, CORE_MAX = 40, OTSEK_M2 = 3000;
/** lift tugunidan yoʻlakkacha piyoda oʻtishning eng katta uzunligi, m (ANDOZA) */
const WALK_MAX = 30;
/** hisobiy avtomobil eni: «oʻrtacha» sinf 1700 mm (1-ilova; sinf topshiriqda beriladi — 2-izoh; TALQIN) */
export const CAR_W = 1.7;
/** ustun oraligʻi: ustun eni + ikki yonida avtomobilgacha 0,5 m (joy ichida (2,5 − CAR_W) / 2 bor) — 0,7 m, 3 joyli oraliq 8,2 m */
export const COL_GAP = Math.round((COL_W + 2 * Math.max(0, 0.5 - (2.5 - CAR_W) / 2)) * 100) / 100;

/** zona chegarasi: bino OBB dan tashqariga, m (yarim modul: joy 5,5 + boʻlak yarmi 3) */
const ZONE_M = 5;
/** koʻpburchakning oʻz yoʻnalishidagi (eng uzun qirra) oʻrab turuvchi toʻrtburchagi, har tomondan m kengaytirilgan */
function obb(r: XY[], m: number): XY[] {
  const a = angOf(r), U: XY = [Math.cos(a), Math.sin(a)], V: XY = [-U[1], U[0]], t = r.map(p => p[0] * U[0] + p[1] * U[1]), v = r.map(p => p[0] * V[0] + p[1] * V[1]);
  const t0 = Math.min(...t) - m, t1 = Math.max(...t) + m, v0 = Math.min(...v) - m, v1 = Math.max(...v) + m, G = (x: number, y: number): XY => [U[0] * x + V[0] * y, U[1] * x + V[1] * y];
  return [G(t0, v0), G(t1, v0), G(t1, v1), G(t0, v1)];
}
/** Sutherland–Hodgman: koʻpburchak S ni qavariq C bilan kesish */
function clipConvex(S: XY[], C: XY[]): XY[] {
  const ccw = (() => { let s = 0; for (let i = 0; i < C.length; i++) { const a = C[i], b = C[(i + 1) % C.length]; s += a[0] * b[1] - b[0] * a[1]; } return s > 0; })();
  let out = S.slice();
  for (let i = 0; i < C.length && out.length; i++) {
    const a = C[i], b = C[(i + 1) % C.length], side = (p: XY) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * (ccw ? 1 : -1) >= 0;
    const X = (p: XY, q: XY): XY => { const d1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), d2 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]), t = d1 / (d1 - d2); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    const inp = out; out = [];
    for (let j = 0; j < inp.length; j++) { const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q); if (sp) out.push(p); if (sp !== sq) out.push(X(p, q)); }
  }
  return out;
}
/** takroriy, bir chiziqdagi va «tikan» (orqaga qaytuvchi) uchlarni olib tashlash */
function clean(P: XY[]): XY[] {
  let r = P.slice(), ch = true;
  while (ch && r.length > 3) {
    ch = false;
    for (let i = 0; i < r.length; i++) {
      const p = r[(i + r.length - 1) % r.length], c = r[i], q = r[(i + 1) % r.length], a: XY = [c[0] - p[0], c[1] - p[1]], b: XY = [q[0] - c[0], q[1] - c[1]];
      if (dist(p, c) < 1e-6 || Math.abs(a[0] * b[1] - a[1] * b[0]) < 1e-6 * (Math.hypot(...a) * Math.hypot(...b) + 1e-9)) { r.splice(i, 1); ch = true; break; }
    }
  }
  return r;
}
/** L shakl: bitta ichki (>180°) burchakdan qirralar davomi boʻyicha kesish — ikki boʻlakdan kichigi (qanot), qatorlar yoʻnalishi bilan */
export function wingZone(A: XY[]): { Z: XY[]; ang: number } | null {
  const n = A.length, sg = (() => { let s = 0; for (let i = 0; i < n; i++) { const a = A[i], b = A[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return Math.sign(s); })();
  const refl: number[] = [];
  for (let i = 0; i < n; i++) { const p = A[(i + n - 1) % n], c = A[i], q = A[(i + 1) % n], cr = (c[0] - p[0]) * (q[1] - c[1]) - (c[1] - p[1]) * (q[0] - c[0]); if (cr * sg < -1e-6 && dist(p, c) > 8 && dist(c, q) > 8) refl.push(i); }
  if (refl.length !== 1) return null;
  const i = refl[0], c = A[i], R = 1e4;
  let best: { Z: XY[]; ang: number; big: number } | null = null;
  for (const e of [A[(i + n - 1) % n], A[(i + 1) % n]]) {
    const l = dist(e, c), u: XY = [(c[0] - e[0]) / l, (c[1] - e[1]) / l], nn: XY = [-u[1], u[0]];
    // yarim tekislik: c dan u yoʻnalishidagi chiziqning ikki tomoni
    const half = (s: number): XY[] => [[c[0] - u[0] * R, c[1] - u[1] * R], [c[0] + u[0] * R, c[1] + u[1] * R], [c[0] + u[0] * R + nn[0] * s * R, c[1] + u[1] * R + nn[1] * s * R], [c[0] - u[0] * R + nn[0] * s * R, c[1] - u[1] * R + nn[1] * s * R]];
    const P1 = clean(clipConvex(A, half(1))), P2 = clean(clipConvex(A, half(-1)));
    if (P1.length < 3 || P2.length < 3) continue;
    const [sm, bg] = area(P1) < area(P2) ? [P1, P2] : [P2, P1];
    if (area(sm) < 600) continue;
    if (!best || area(bg) > best.big) best = { Z: sm, ang: angOf(sm), big: area(bg) };
  }
  return best ? { Z: best.Z, ang: best.ang } : null;
}
/** toʻrtburchakning uzun oʻqi: uchlari va eni */
function axisOf(q: XY[]): { a: XY; b: XY; w: number } {
  const e1 = dist(q[0], q[1]), e2 = dist(q[1], q[2]);
  return e1 >= e2 ? { a: [(q[0][0] + q[3][0]) / 2, (q[0][1] + q[3][1]) / 2], b: [(q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2], w: e2 }
    : { a: [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], b: [(q[3][0] + q[2][0]) / 2, (q[3][1] + q[2][1]) / 2], w: e1 };
}

/** Yoʻlak tarmogʻi: boʻlak oʻqlari boʻylab ≤ 2 m qadamli tugunlar; boshqa boʻlak tuguni ≤ 3,5 m da — bogʻlangan */
function network(aisles: XY[][]): { pts: XY[]; nb: number[][] } {
  const pts: XY[] = [], nb: number[][] = [], own: number[] = [];
  aisles.forEach((q, ai) => {
    const { a, b } = axisOf(q), L = dist(a, b), n = Math.max(1, Math.ceil(L / 2)), base = pts.length;
    for (let k = 0; k <= n; k++) { pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); nb.push([]); own.push(ai); if (k) { nb[base + k].push(base + k - 1); nb[base + k - 1].push(base + k); } }
  });
  const cell = 4, grid = new Map<string, number[]>();
  pts.forEach((p, i) => { const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`; const a = grid.get(k); if (a) a.push(i); else grid.set(k, [i]); });
  pts.forEach((p, i) => {
    const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of grid.get(`${gx + dx},${gy + dy}`) ?? []) if (j > i && own[j] !== own[i] && dist(p, pts[j]) <= 3.5) { nb[i].push(j); nb[j].push(i); }
  });
  return { pts, nb };
}
function dijkstra(pts: XY[], nb: number[][], src: { i: number; d: number }[]): Float64Array {
  const D = new Float64Array(pts.length).fill(Infinity), H: [number, number][] = [];
  const push = (d: number, i: number) => { H.push([d, i]); let k = H.length - 1; while (k) { const p = (k - 1) >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } };
  const pop = (): [number, number] => { const t = H[0], l = H.pop()!; if (H.length) { H[0] = l; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < H.length && H[a][0] < H[m][0]) m = a; if (b < H.length && H[b][0] < H[m][0]) m = b; if (m === k) break; [H[m], H[k]] = [H[k], H[m]]; k = m; } } return t; };
  for (const s of src) if (s.d < D[s.i]) { D[s.i] = s.d; push(s.d, s.i); }
  while (H.length) { const [d, i] = pop(); if (d > D[i]) continue; for (const j of nb[i]) { const nd = d + dist(pts[i], pts[j]); if (nd < D[j]) { D[j] = nd; push(nd, j); } } }
  return D;
}
function nearestIdx(pts: XY[], p: XY): number { let bi = 0, bd = Infinity; pts.forEach((q, i) => { const d = dist(p, q); if (d < bd) { bd = d; bi = i; } }); return bi; }

export interface PlanOpts {
  /** pandus kirishi (parkentry): rampa undan ichkariga */ entry?: { at: XY; dir: number };
  /** shamollatish shaxtalari (parkentry.autoShafts) — eng yaqin joy oʻrniga koʻchiriladi */ shafts?: XY[];
  /** shaxta nuqtasi 415-band masofalariga mosmi (parkentry.entryChecks) — koʻchirilgan joy ham mos boʻlsin */ shaftOk?: (p: XY) => boolean;
  /** bino izlari — shaxta ularning ostiga tushmaydi */ avoid?: XY[][];
  /** 2-tur: garaj ustidagi binolar izlari — ustun toʻri ularning oʻqlariga moslanadi */ blds?: XY[][];
  /** seysmiklik, ball (karkas qadami chegarasi) */ seismic?: number;
  /** 09.12 (egasi: «bu yerda liftlar kolonnalar boʻladi»): garaj ustidagi binolar seksiyalarining lift-zina tugunlari (liftCores) —
   *  garajgacha tushadi, konstruktiv element (ustun oʻrnida); joylar, boʻlaklar, rampa ularni chetlab oʻtadi, tugun boʻlakka chiqadi */
  bldCores?: XY[][];
  /** 22.12: yer sathidagi qavat (stilobat) — koʻcha rampasi kerak emas, darvoza qoʻyiladi */ atGrade?: boolean;
  /** 22.12: rampa ogʻzi nuqtasining meʼyoriy jarimasi, joy hisobida (0 — mos; 414–415-bandlar, koʻchagacha masofa) */ mouthCost?: (p: XY) => number;
  /** 09.12 (egasi: «mavjud binolar kolonna prolyotlarini ham inobatga ol»): binolar konstruktiv toʻri (axes.structGrid bloklari, bldAxes) —
   *  ustun qatorlari bino oʻqlarida, oʻqlar kesishmasidagi ustunlar (pilonlar) garajga tushadi */
  bldAxes?: BldAxes[];
  /** devorli (monolit) binoda har oʻq emas — oraliq ≥ 5,4 m boʻladigan oʻqlar (qolganlari ostida transfer toʻsin — TALQIN) */ transfer?: boolean;
}
/** bino toʻri bloki: ring — blok izi; U — koʻndalang oʻqlar normali (xs = p·U), V = (−U₁, U₀) (ys = p·V); mutlaq, mahalliy metr */
export interface BldAxes { ring: XY[]; U: XY; xs: number[]; ys: number[] }
/** devorli tizimda transfer: oʻqlarni oraliq ≥ min boʻlguncha siyraklash (chetki oʻqlar qoladi) */
export function thinAxes(xs: number[], min = 5.4): number[] {
  const s = xs.slice().sort((a, b) => a - b), out = [s[0]];
  for (let i = 1; i < s.length; i++) { const last = s.length - 1; if (s[i] - out[out.length - 1] >= min - 1e-6 && (i === last || s[last] - s[i] >= min - 1e-6 || s[last] - s[i] < 0.6)) out.push(s[i]); else if (i === last) { if (s[i] - out[out.length - 1] < min && out.length > 1) out.pop(); out.push(s[i]); } }
  return out;
}
/** bloklar oʻqlari kesishmasidagi ustunlar (0,5 × 0,5 m, blok yoʻnalishida), blok izi ichida (chegara 0,3 m bilan) */
export function axisPosts(ax: BldAxes[], transfer = false): XY[][] {
  const out: XY[][] = [];
  for (const b of ax) {
    const U = b.U, V: XY = [-U[1], U[0]], h = COL_W / 2, xs = transfer ? thinAxes(b.xs) : b.xs, ys = transfer ? thinAxes(b.ys) : b.ys;
    for (const x of xs) for (const y of ys) {
      const c: XY = [U[0] * x + V[0] * y, U[1] * x + V[1] * y];
      if (!inside(c, b.ring) && ringD(c, b.ring) > 0.3) continue;
      out.push([[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, d]) => [c[0] + U[0] * a + V[0] * d, c[1] + U[1] * a + V[1] * d] as XY));
    }
  }
  return out;
}
/**
 * Seksiya lift-zina tugunlari izi (garaj sathida): har seksiya zina va liftlari — bino yoʻnalishidagi toʻrtburchak (+ devor 0,25 m).
 * TALQIN: lift garajgacha tushadi, tambur-shlyuz tugun izi ichida; zina katagi garajda alohida chiqish bilan (yer usti qismidan ajratilgan).
 */
export function liftCores(secs: { stairs: XY[][]; lifts: XY[][] }[], bld: XY[]): XY[][] {
  const a = angOf(bld), U: XY = [Math.cos(a), Math.sin(a)], V: XY = [-U[1], U[0]], w = 0.25, out: XY[][] = [];
  for (const sc of secs) {
    const pts = [...sc.stairs, ...sc.lifts].flat(); if (pts.length < 3) continue;
    const us = pts.map(p => p[0] * U[0] + p[1] * U[1]), vs = pts.map(p => p[0] * V[0] + p[1] * V[1]);
    const u0 = Math.min(...us) - w, u1 = Math.max(...us) + w, v0 = Math.min(...vs) - w, v1 = Math.max(...vs) + w;
    out.push([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [U[0] * u + V[0] * v, U[1] * u + V[1] * v] as XY));
  }
  return out;
}
/** hovli ostidagi ustun qadami: 3 joy + ustun oraligʻi */
export const YARD_STEP = 3 * 2.5 + COL_GAP;
/** bino ostidagi karkas qadami: seysmiklik toʻplamidan (QMQ 2.01.03-19, 3.1-jadval; axes.stepSet) eng koʻp joy/m beradigani */
export function bldStep(seismic = 8): number {
  const set = stepSet('frame', seismic).set, n = (s: number) => Math.floor((s - COL_GAP) / 2.5 + 1e-9);
  return set.slice().sort((a, b) => n(b) / b - n(a) / a || a - b)[0];
}
const angOf = (r: XY[]) => { let bl = 0, ba = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = dist(a, b); if (l > bl) { bl = l; ba = Math.atan2(b[1] - a[1], b[0] - a[0]); } } return ((ba % Math.PI) + Math.PI) % Math.PI; };
/**
 * Ustun oʻqlari (ShNQ 2.01.06-25, 34-band: yuqori qavat devorlari / ustunlari pastda uzilmaydi — TALQIN: bino ostida parkovka ustunlari
 * bino karkasi oʻqlarida). Yoʻnalish — eng katta bino (garaj ustidagi) uzun tomoni; shu yoʻnalishga parallel yoki tik binolar ostida oʻqlar
 * bino torets fasadidan bldStep qadam bilan (oxirgi oraliq — qoldiq), hovli ostida — YARD_STEP. Bino yoʻq — null (har 3 joyda ustun).
 */
export function colGrid(A: XY[], blds: XY[][], seismic = 8, lead?: XY[], bax?: BldAxes[], transfer = false): (ColGrid & { rows?: ColGrid['at']; step: number; aligned: number; skew: number; skewB: XY[][] }) | null {
  const on = blds.filter(b => b.some(p => inside(p, A)) || inside(cen(b), A));
  if (!on.length) return null;
  // aniqlik (08.12): asosiy yoʻnalish — eng katta bino, agar u uchastka qirralaridan biriga parallel / tik boʻlsa; aks holda (masalan, burilgan
  // minora) — uchastkaning eng uzun qirrasi: butun garaj burilgan binoga moslansa tor uchastkada joylar yoʻqoladi. Burilgan binolar ostida —
  // alohida zona oʻz oʻqlari bilan (planOnce)
  const par = (a: number, b: number) => { const d = Math.abs(((a - b) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2)); return Math.min(d, Math.PI / 2 - d) < 0.05; };
  const edges: { a: number; l: number }[] = []; for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length], l = dist(p, q); if (l >= 8) edges.push({ a: ((Math.atan2(q[1] - p[1], q[0] - p[0]) % Math.PI) + Math.PI) % Math.PI, l }); }
  const ranked = on.slice().sort((a, b) => area(b) - area(a)), dom = lead ?? ranked.find(b => edges.some(e => par(angOf(b), e.a)));
  const ang = dom ? angOf(dom) : edges.length ? edges.sort((a, b) => b.l - a.l)[0].a : angOf(ranked[0]), U: XY = [Math.cos(ang), Math.sin(ang)], T = (p: XY) => p[0] * U[0] + p[1] * U[1];
  const al = on.filter(b => par(angOf(b), ang)), skewB = on.filter(b => !par(angOf(b), ang));
  if (!al.length) return { ang, lines: [], step: bldStep(seismic), aligned: 0, skew: skewB.length, skewB };
  const sb = bldStep(seismic), minBay = COL_GAP + 2.5, V: XY = [-U[1], U[0]], Vv = (p: XY) => p[0] * V[0] + p[1] * V[1];
  const uA = A.map(T), u0 = Math.min(...uA) - YARD_STEP, u1 = Math.max(...uA) + YARD_STEP;
  /** bitta binoning U boʻylab oʻqlari. 09.12: bino toʻri berilgan boʻlsa — haqiqiy oʻqlar (blok U garaj U ga parallel — xs, tik — ys), aks holda torets + bldStep */
  const axesOf = (b: XY[]): number[] => {
    const real = (bax ?? []).filter(x => inside(cen(x.ring), b)).flatMap(x => { const pU = Math.abs(x.U[0] * U[0] + x.U[1] * U[1]) > 0.7, V2: XY = [-x.U[1], x.U[0]], vs = pU ? (transfer ? thinAxes(x.xs) : x.xs) : (transfer ? thinAxes(x.ys) : x.ys), mid = pU ? (x.ys[0] + x.ys[x.ys.length - 1]) / 2 : (x.xs[0] + x.xs[x.xs.length - 1]) / 2; return vs.map(w => T(pU ? [x.U[0] * w + V2[0] * mid, x.U[1] * w + V2[1] * mid] : [x.U[0] * mid + V2[0] * w, x.U[1] * mid + V2[1] * w])); });
    if (real.length >= 2) return real.sort((p, q) => p - q);
    const a = Math.min(...b.map(T)), z = Math.max(...b.map(T)), out: number[] = []; let u = a; for (; u <= z + 1e-6; u += sb) out.push(u); if (u - sb < z - 0.5) out.push(z); return out;
  };
  const linesFor = (bs: XY[][]): number[] => {
    // har bino (seksiya) oʻz toretsidan: qoʻshni seksiyalar chok bilan — har birining oʻqlari oʻzidan (aniqlik, 08.12)
    const rs = bs.map(b => [Math.min(...b.map(T)), Math.max(...b.map(T)), b] as [number, number, XY[]]).sort((a, b) => a[0] - b[0]);
    const mg: [number, number][] = []; for (const r of rs) { const l = mg[mg.length - 1]; if (l && r[0] <= l[1] + minBay) l[1] = Math.max(l[1], r[1]); else mg.push([r[0], r[1]]); }
    const lines: number[] = [];
    const yard = (a: number, b: number) => { for (let u = a + YARD_STEP; u < b - minBay + 1e-6; u += YARD_STEP) lines.push(u); };
    for (let u = mg[0][0] - YARD_STEP; u > u0; u -= YARD_STEP) lines.push(u);
    for (const r of rs) lines.push(...axesOf(r[2]));
    mg.forEach((r, k) => yard(r[1], k + 1 < mg.length ? mg[k + 1][0] : u1));
    lines.sort((a, b) => a - b);
    // chokdagi juft oʻqlar (< 0,6 m) — bitta ustun qatori
    return lines.filter((u, i) => i === 0 || u - lines[i - 1] >= 0.6);
  };
  const lines = linesFor(al);
  // aniqlik (08.12): qarama-qarshi tomondagi binolar toretslari bir chiziqda emas — har bino (v boʻyicha guruh) ostidagi qatorlar oʻz
  // binosining oʻqlari bilan (bands), qolgan qatorlar — umumiy chiziqlar bilan
  const vr = al.map(b => ({ b, v0: Math.min(...b.map(Vv)), v1: Math.max(...b.map(Vv)) })).sort((a, b) => a.v0 - b.v0);
  const cl: { v0: number; v1: number; bs: XY[][] }[] = [];
  for (const x of vr) { const l = cl[cl.length - 1]; if (l && x.v0 <= l.v1 + 0.5) { l.v1 = Math.max(l.v1, x.v1); l.bs.push(x.b); } else cl.push({ v0: x.v0, v1: x.v1, bs: [x.b] }); }
  const bands = cl.length > 1 ? cl.map(c => ({ v0: c.v0, v1: c.v1, lines: linesFor(c.bs) })) : undefined;
  // 22.12: har qator — faqat ustidagi binolar oʻqlarida (ustma-ust oraliqda koʻproq qoplagan bino), qolgan joyda hovli qadami. Umumiy
  // chiziqlarda qarama-qarshi binolar oʻqlari aralashib, hovli qatorlarida oraliq 1–3 m ga tushar va joylar yoʻqolardi
  const own = al.map(b => ({ u0: Math.min(...b.map(T)), u1: Math.max(...b.map(T)), v0: Math.min(...b.map(Vv)), v1: Math.max(...b.map(Vv)), l: axesOf(b) })), memo = new Map<string, number[]>();
  const wall0 = Math.min(...uA) - COL_GAP / 2, wall1 = Math.max(...uA) + COL_GAP / 2;
  const rows = (a: number, b: number): number[] => {
    const on = own.map(r => ({ r, o: Math.min(b, r.v1) - Math.max(a, r.v0) })).filter(x => x.o > 0.3).sort((p, q) => q.o - p.o || p.r.u0 - q.r.u0), key = on.map(x => own.indexOf(x.r)).join();
    let L = memo.get(key); if (L) return L;
    const took: { u0: number; u1: number }[] = [], ls: number[] = [];
    for (const { r } of on) { for (const u of r.l) if (!took.some(t => u > t.u0 - minBay + 1e-6 && u < t.u1 + minBay - 1e-6)) ls.push(u); took.push(r); }
    ls.sort((p, q) => p - q);
    // binolar orasi va chetlari — hovli qadami; bino yoʻq qatorda — devordan boshlab
    L = [];
    if (!ls.length) for (let u = wall0; u < wall1 + YARD_STEP; u += YARD_STEP) L.push(u);
    else {
      for (let u = ls[0] - YARD_STEP; u > wall0 - YARD_STEP; u -= YARD_STEP) L.push(u);
      const inB = (u: number, w: number) => took.some(t => u > t.u0 - 0.6 && w < t.u1 + 0.6);
      ls.forEach((u, i) => { L!.push(u); const w = ls[i + 1]; if (w != null && !inB(u, w)) for (let y = u + YARD_STEP; y < w - minBay + 1e-6; y += YARD_STEP) L!.push(y); });
      for (let u = ls[ls.length - 1] + YARD_STEP; u < wall1 + YARD_STEP; u += YARD_STEP) L.push(u);
      L.sort((p, q) => p - q);
    }
    memo.set(key, L); return L;
  };
  return { ang, lines, ...(bands ? { bands } : {}), rows, step: sb, aligned: al.length, skew: skewB.length, skewB };
}

/** Joylashtirish nomzodi: asosiy toʻr + burilgan bino va qanot zonalari birlashtirilgan (yoʻlsiz) */
interface Lay extends YolLayout { angle: number; /** joylar − tugun kesgan yoʻlak kataklari jarimasi */ n: number; /** qattiq jarima bilan */ hard: number; notes: string[] }
/** tugun yoʻlakni kesgan har katak uchun yumshoq jarima, joy hisobida */
const CUT_SOFT = 3;
/** ustun avtomobil yonidan < 0,5 m qoladimi (SHNQ 2.05.07-24, 1-ilova 1-izoh): joyning oʻz oʻqlarida */
function colNear(q: XY[], k: XY[]): boolean {
  const e01 = dist(q[0], q[1]), e12 = dist(q[1], q[2]), [pa, pb] = e01 > e12 ? [q[0], q[1]] : [q[1], q[2]], Lm = Math.max(e01, e12) || 1, Lx: XY = [(pb[0] - pa[0]) / Lm, (pb[1] - pa[1]) / Lm], Wx: XY = [-Lx[1], Lx[0]], side = (2.5 - CAR_W) / 2;
  const pr = (R: XY[], ax: XY) => { const v = R.map(p => p[0] * ax[0] + p[1] * ax[1]); return [Math.min(...v), Math.max(...v)]; };
  const [ql0, ql1] = pr(q, Lx), [kl0, kl1] = pr(k, Lx), [qw0, qw1] = pr(q, Wx), [kw0, kw1] = pr(k, Wx);
  return Math.min(ql1, kl1) - Math.max(ql0, kl0) > 0.02 && Math.max(kw0 - (qw1 - side), (qw0 + side) - kw1) < 0.5 - 0.02;
}
/** Barcha joylashtirish nomzodlari (yoʻnalish × toʻr × qanot × tugunni chetlab oʻtish), xom joylar soni boʻyicha */
function layoutsOf(A: XY[], mod: ParkModule, o: PlanOpts, angs: (number | undefined)[], bc: XY[][], posts: XY[][]): Lay[] {
  const sm = o.seismic ?? 8, out: Lay[] = [], hardR = [...bc, ...posts];
  type Obs = { ring: XY[]; buf: number; hard?: boolean };
  type Zone = { b?: XY[]; Z: XY[]; ang?: number };
  const hardIn = (Z: XY[]): Obs[] => hardR.filter(q => inside(cen(q), Z) || hitT(q, Z, 0)).map(q => ({ ring: q, buf: 0, hard: true }));
  // aniqlik (08.12): L shakl (bitta ichki burchak) — kichik qanot alohida zona, qatorlar uning uzunligi boʻylab
  const wing = wingZone(A);
  for (const ang of angs) {
    // burilgan binolar zonalari: bino OBB + ZONE_M, kontur bilan kesishgani; asosiy reja ularni toʻsiq sifatida chetlab oʻtadi.
    // Asosiy toʻr nomzodlari: odatiy (colGrid) va har burilgan bino yoʻnalishi (ikkalasida ham ustunlar bino oʻqlarida)
    const cgB = o.blds?.length ? colGrid(A, o.blds, sm, undefined, o.bldAxes, o.transfer) : null, cg0 = cgB ?? (ang != null ? { ang, lines: [], step: YARD_STEP, aligned: 0, skew: 0, skewB: [] } : null);
    const zonesOf = (g: typeof cg0): Zone[] => (g?.skewB ?? []).flatMap(b => { const Z = clipConvex(A, obb(b, ZONE_M)); return Z.length >= 3 && area(Z) > 150 ? [{ b, Z }] : []; });
    for (const g of [cg0, ...(cg0?.skewB ?? []).map(b => colGrid(A, o.blds!, sm, b, o.bldAxes, o.transfer))].flatMap(x => x && 'rows' in x && x.rows ? [{ ...x, at: x.rows }, x] : [x])) for (const w of wing ? [null, wing] : [null]) {
      const zones: Zone[] = [...zonesOf(g), ...(w ? [w] : [])];
      const V = layoutVariants(A, [...zones.map(z => ({ ring: z.Z, buf: 0 })), ...hardR.filter(q => !zones.some(z => inside(cen(q), z.Z))).map(q => ({ ring: q, buf: 0, hard: true }))], mod, COL_GAP, g ?? { ang: 0, lines: [] }).filter(v => v.L.n > 0);
      // uch nomzod: tugun yoʻlakni kesgani kam (parkyol uni ulovchi bilan aylanib oʻtadi) va qattiq jarimalangan, hamda umuman kesmaydigan
      const top = (V1: typeof V, pen: number) => V1.reduce<StallLayout | null>((m, v) => !m || v.L.n - pen * (v.L.cut ?? 0) > m.n - pen * (m.cut ?? 0) ? v.L : m, null), Ls = new Set([top(V, CUT_SOFT), top(V, CUT_PEN), top(V.filter(v => v.clear), CUT_PEN)]);
      for (const L of Ls) {
        if (!L) continue;
        const stalls = L.stalls.slice(), aisles = L.aisles.slice(), cols = (L.cols ?? []).slice(); let cutN = L.cut ?? 0;
        for (const z of zones) {
          // burilgan bino zonasi — oʻz oʻqlari bilan; qanot zonasi — qatorlar qanot boʻylab, ostidagi binolar boʻlsa ularning oʻqlari. Zona
          // joylari va yoʻlaklari qoʻyilib boʻlgan ustunlarni ham chetlab oʻtadi (aks holda ustun yoʻlak oʻrtasida qolardi)
          const inZ = z.b ? [z.b] : (o.blds ?? []).filter(b => inside(cen(b), z.Z)), g1 = inZ.length ? colGrid(z.Z, inZ, sm, undefined, o.bldAxes, o.transfer) : null, gz = z.b ? g1 : g1 && g1.skew === 0 ? g1 : { ang: z.ang!, lines: [] }; if (!gz) continue;
          const Lz = layoutStalls(z.Z, [...hardIn(z.Z), ...cols.filter(c => inside(cen(c), z.Z) || ringD(cen(c), z.Z) < 0.6).map(c => ({ ring: c, buf: 0.1 }))], mod, COL_GAP, gz); if (!Lz.n) continue;
          const clear = (q: XY[]) => !aisles.some(a => hitT(q, a, 0.01)) && !stalls.some(s => hitT(q, s, 0.01)), s1 = Lz.stalls.filter(clear), a1 = Lz.aisles.filter(q => !stalls.some(s => hitT(q, s, 0.05)) && !aisles.some(a => hitT(q, a, 0.05))), k1 = (Lz.cols ?? []).filter(clear);
          stalls.push(...s1); aisles.push(...a1); cols.push(...k1); cutN += Lz.cut ?? 0;
        }
        const CB = new Bins(cols, 4), S = zones.length ? stalls.filter(q => !CB.hits(q, -0.2).some(k => hitT(q, cols[k], 0.02) || colNear(q, cols[k]))) : stalls, zb = zones.filter(z => z.b).length, notes: string[] = [];
        if (g && cgB) notes.push(`Ustunlar: bino ostida karkas qadami ${String(g.step).replace('.', ',')} m (${sm} ball, QMQ 2.01.03-19, 3.1-jadval), hovli ostida ${String(YARD_STEP).replace('.', ',')} m; oʻqlar bino uchidagi fasaddan (ShNQ 2.01.06-25, 34-band — TALQIN)` + (g.skew - zb > 0 ? `; ${g.skew - zb} ta bino toʻrga burchak ostida va zona sigʻmadi — uning ustunlari alohida tekshirilsin` : ''));
        if (zb) notes.push(`Burchak ostidagi ${zb} ta bino ostida — alohida zona, joylar va ustunlar bino oʻqlari boʻyicha (ShNQ 2.01.06-25, 34-band — TALQIN)`);
        if (!S.length) continue; const k0 = cen(S[0]); if (out.some(x => x.stalls.length === S.length && dist(cen(x.stalls[0]), k0) < 0.01 && Math.abs(x.angle - L.angle) < 1e-6)) continue;
        out.push({ stalls: S, aisles, cols, angle: L.angle, n: S.length - CUT_SOFT * cutN, hard: S.length - CUT_PEN * cutN, notes });
      }
    }
  }
  return out.sort((a, b) => b.n - a.n);
}

/** Yoʻli tuzilgan sathga shamollatish shaxtalari va zina-lift tugunlarini qoʻshish — tayyor tipik sath */
function finish(A: XY[], Y: YolPlan, angle: number, o: PlanOpts, bc: XY[][], posts: XY[][], notes: string[]): UgPlan {
  const { aisles } = Y, ramps = Y.ramps.flatMap(r => r.quads), stalls = Y.stalls.slice(), U: XY = [Math.cos(angle), Math.sin(angle)], V: XY = [-U[1], U[0]];
  const street = Y.ramps.filter(r => r.kind === 'kocha');
  // 1) shamollatish shaxtalari — eng yaqin joy oʻrniga (boʻlakka tushmaydi), bino ostida emas
  const shafts: XY[] = [];
  for (const sp of o.shafts ?? []) {
    // sinov (08.12): koʻchirilgan shaxta derazagacha 15 m ni buzmasin — asl nuqta mos boʻlsa, faqat mos joylar orasidan
    let bi = -1, bd = Infinity;
    const need = !!o.shaftOk && o.shaftOk(sp);
    stalls.forEach((s, i) => { const c = cen(s), d = dist(c, sp); if (d >= bd || (o.avoid ?? []).some(b => inside(c, b) || ringD(c, b) < 1)) return; if (!need || o.shaftOk!(c)) { bd = d; bi = i; } });
    if (bi < 0) { shafts.push(sp); continue; }
    shafts.push(cen(stalls[bi])); stalls.splice(bi, 1);
  }
  // 2) zina-lift tugunlari: yoʻlak tarmogʻi boʻylab eng uzoq joy ≤ 40 m boʻlguncha; kamida max(2, ⌈S / 3000⌉ + 1)
  const net = network(aisles), otsek = Math.max(1, Math.ceil(area(A) / OTSEK_M2)), kMin = Math.max(2, otsek + 1);
  // tugunga bogʻlash: 4 m katakli indeks bilan eng yaqin tarmoq tuguni
  const cell = 4, gi = new Map<string, number[]>();
  net.pts.forEach((p, i) => { const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`; const a = gi.get(k); if (a) a.push(i); else gi.set(k, [i]); });
  const att = (p: XY) => {
    const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
    for (let r = 1; r <= 12; r++) { let bi = -1, bd = Infinity; for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (const j of gi.get(`${gx + dx},${gy + dy}`) ?? []) { const d = dist(p, net.pts[j]); if (d < bd) { bd = d; bi = j; } } if (bi >= 0 && bd <= r * cell) return { i: bi, d: bd }; }
    const i = nearestIdx(net.pts, p); return { i, d: dist(p, net.pts[i]) };
  };
  const SB = new Bins(stalls), sc = stalls.map(cen), sa = sc.map(att);
  // tugun izi: 2 joy eni (5 m); orqama-orqa qatorlar orasida boʻlsa — ikkala qator chuqurligida (5 × 11 m: zina katagi ≥ 1 m marsh (39-band),
  // lift va tambur-shlyuz — ANDOZA; ikki boʻlakka chiqadi), aks holda bitta qator. Yoʻlak, rampa va boshqa tugun ustiga tushmaydi
  const cores: XY[][] = [], ctr: XY[] = [], took: number[][] = [], coreSrc = new Map<XY, { i: number; d: number }[]>();
  const coreAt = (k: number): XY[] | null => {
    const q = stalls[k], rect = Math.abs((q[1][0] - q[0][0]) * (q[2][0] - q[1][0]) + (q[1][1] - q[0][1]) * (q[2][1] - q[1][1])) < 1e-3 && aisles.some(a => hitT(a, q, -0.05));
    // joyning oʻz oʻqlari: e — yoʻlak boʻylab, f — yoʻlakdan ichkariga (qiya modulda — reja oʻqlari)
    let e: XY = U, f: XY = V;
    if (rect) { const c = sc[k]; let bd = Infinity; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = dist(m, c) || 1, p: XY = [m[0] + (m[0] - c[0]) / l * 0.5, m[1] + (m[1] - c[1]) / l * 0.5]; if (!aisles.some(r => inside(p, r))) continue; const d = dist(a, b); if (d < bd) { bd = d; e = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; f = [(c[0] - m[0]) / l, (c[1] - m[1]) / l]; } } }
    const pe = q.map(p => p[0] * e[0] + p[1] * e[1]), pf = q.map(p => p[0] * f[0] + p[1] * f[1]), e0 = Math.min(...pe), e1 = Math.max(...pe), f0 = Math.min(...pf), f1 = Math.max(...pf), w = e1 - e0, d = f1 - f0, G = (x: number, y: number): XY => [e[0] * x + f[0] * y, e[1] * x + f[1] * y];
    const okC = (r: XY[]) => inRing(r, A) && !aisles.some(a => hitT(r, a, 0.02)) && !ramps.some(a => hitT(r, a, 0.02)) && ![...bc, ...cores].some(a => hitT(r, a, 0.02));
    const box = (x0: number, x1: number, y1: number): XY[] => [G(x0, f0), G(x1, f0), G(x1, y1), G(x0, y1)];
    const W = Math.max(5, 2 * Math.min(w, 2.5)); let best: XY[] | null = null, bn = Infinity;
    for (const y1 of [f1 + d, f1]) { for (const x0 of [e0, e1 - W]) { const r = box(x0, x0 + W, y1); if (!okC(r)) continue; const n = SB.hits(r, 0.05).length; if (n < bn) { bn = n; best = r; } } if (best) return best; }
    return null;
  };
  // 110-band: bitta evakuatsiya chiqishi rampada boʻlishi mumkin (trotuar bilan) — rampa oyogʻi doimiy chiqish (TALQIN); stilobatda — darvoza
  const base = street.length ? [att(street[0].foot)] : Y.mouth ? [att(Y.mouth.at)] : [];
  const evacFor = (cs: XY[], al: number[]): { far: number[]; max: number } => {
    const src = [...base, ...cs.flatMap(c => coreSrc.get(c) ?? [att(c)])];
    if (!src.length) return { far: al.map(() => Infinity), max: Infinity };
    const D = dijkstra(net.pts, net.nb, src), far = al.map(i => D[sa[i].i] + sa[i].d);
    return { far, max: far.length ? Math.max(...far) : 0 };
  };
  let alive = stalls.map((_, i) => i), evac = 0;
  const exits = () => base.length + ctr.length;
  // 09.12: bino lift-zina tugunlari — birinchi chiqishlar (boʻlakka ≤ 3 m da chiqsa); olib tashlanmaydi. Ostidagi joylar olinadi
  const near = (k: XY[]) => aisles.some(a => hitT(k, a, -3));
  let fixed = 0, bcFar = 0;
  const walks: XY[][] = [];
  // boʻlak qirrasidagi eng yaqin nuqta
  const closest = (p: XY, r: XY[]): XY => { let bq: XY = r[0], bd = Infinity; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), q: XY = [a[0] + dx * t, a[1] + dy * t], d = dist(p, q); if (d < bd) { bd = d; bq = q; } } return bq; };
  const midsOf = (k: XY[]) => k.map((p, j) => { const n = k[(j + 1) % k.length]; return att([(p[0] + n[0]) / 2, (p[1] + n[1]) / 2]); });
  for (const k of bc) {
    let wk: XY[] | null = null;
    if (!near(k)) {
      // boʻlakdan uzoq (qator orqasida yoki joysiz qismda) — boʻlakkacha 1,5 m piyoda oʻtish: qisqa va kam joy oladigani, ostidagi joylar olinadi
      const c0 = cen(k); let bl = Infinity;
      for (const a of aisles) { const q = closest(c0, a), l = dist(c0, q); if (l > WALK_MAX || l < 0.5) continue; const w = rectAlong(c0, [(q[0] - c0[0]) / l, (q[1] - c0[1]) / l], l + 0.3, 1.5), v = l + 4 * SB.hits(w, 0.05).length; if (v >= bl || !inRing(w, A) || ramps.some(r => hitT(w, r, 0)) || bc.some(z => z !== k && hitT(w, z, 0.02))) continue; wk = w; bl = v; }
      if (!wk) { bcFar++; continue; }
      walks.push(wk);
    }
    cores.push(k); const cc = cen(k); ctr.push(cc); fixed++; coreSrc.set(cc, midsOf(k));
    const gone = new Set([...SB.hits(k, 0.05), ...(wk ? SB.hits(wk, 0.05) : [])]);
    took.push(alive.filter(i => gone.has(i))); alive = alive.filter(i => !gone.has(i));
  }
  if (bc.length) notes.push(`Liftlar: binolarning ${bc.length} ta lift-zina tuguni garajgacha tushadi — konstruktiv element (ustun oʻrnida), joylar va boʻlaklar ularni chetlab oʻtadi` + (fixed ? `; ${fixed} tasi evakuatsiya chiqishi` : '') + (bcFar ? `; ${bcFar} tasi boʻlakdan > 3 m — liftga yoʻl yoʻq, tekshirilsin` : '') + ' (TALQIN)');
  for (let k = 0; k < CORE_MAX && alive.length > 6; k++) {
    const E = evacFor(ctr, alive), far = E.far; evac = E.max;
    if (ctr.length >= kMin - (base.length ? 1 : 0) && ctr.length >= 1 && evac <= EVAC_MAX) break;
    // eng uzoq joy f; nomzodlar — f dan yoʻlak boʻylab ≤ 34 m dagilar (~16 ta, tarqoq); hozir qamralmagan joylardan eng koʻpini qamragani
    let f = 0; for (let j = 1; j < far.length; j++) if (far[j] > far[f] + 1e-6) f = j;
    const Df = dijkstra(net.pts, net.nb, [sa[alive[f]]]);
    const pool = alive.map(i => ({ i, df: Df[sa[i].i] + sa[i].d })).filter(x => x.df <= EVAC_MAX - 6 + 1e-6).sort((a, b) => mm(b.df) - mm(a.df) || a.i - b.i);
    const step = Math.max(1, Math.floor(pool.length / 16)), cand = pool.filter((_, q) => q % step === 0).slice(0, 16), unc = far.map(x => x > EVAC_MAX - 2 + 1e-6);
    const rank = cand.map(c => { const Dc = dijkstra(net.pts, net.nb, [sa[c.i]]); let n = 0; alive.forEach((i, j) => { if (unc[j] && Dc[sa[i].i] + sa[i].d <= EVAC_MAX - 2 + 1e-6) n++; }); return { i: c.i, n }; }).sort((a, b) => b.n - a.n);
    let core: XY[] | null = null; for (const c of [...rank.map(r => r.i), alive[f], ...pool.map(p => p.i)]) { core = coreAt(c); if (core) break; }
    if (!core) break;
    cores.push(core); const cc = cen(core); ctr.push(cc); coreSrc.set(cc, midsOf(core));
    const gone = new Set(SB.hits(core, 0.02));   // tugun chekkasi qisman tegadigan joy ham olinadi
    took.push(alive.filter(i => gone.has(i))); alive = alive.filter(i => !gone.has(i));
  }
  // ortiqcha tugunlarni olib tashlash: olib tashlansa ham ≤ 40 m va chiqishlar soni yetarli boʻlsa — joylar qaytadi
  for (let k = cores.length - 1; k >= fixed && exits() > kMin; k--) {
    const cs = ctr.filter((_, j) => j !== k), al = [...alive, ...took[k]];
    if (evacFor(cs, al).max <= EVAC_MAX + 1e-6) { cores.splice(k, 1); ctr.splice(k, 1); took.splice(k, 1); alive = al; }
  }
  evac = evacFor(ctr, alive).max;
  if (!Number.isFinite(evac)) evac = 0;
  const S = alive.sort((a, b) => a - b).map(i => stalls[i]);
  if (evac > EVAC_MAX) notes.push(`Evakuatsiya: eng uzoq joydan zinagacha ${Math.round(evac)} m > 40 m (1081-band) — tugunlar yetmadi`);
  // 09.12: bino toʻri ostida — faqat haqiqiy oʻq ustunlari (posts); hosil qilingan ustunlar bino bloklari ichida olib tashlanadi
  const inBlk = (c: XY[]) => (o.bldAxes ?? []).some(b => inside(cen(c), b.ring) || ringD(cen(c), b.ring) < 0.3);
  const cols = [...Y.cols.filter(c => !inBlk(c)), ...posts].filter(c => !cores.some(k => hitT(c, k, 0.02)) && !bc.some(k => hitT(c, k, -0.3)));
  return { ...(walks.length ? { walks } : {}), stalls: S, aisles, ramps, cores, cols, turns: Y.turns, rampList: Y.ramps, mouth: Y.mouth, per: S.length, angle, shafts, evac: Math.round(evac * 10) / 10, otsek, nRamps: street.length, rampFit: Y.rampFit, downFit: Y.downFit, noLift: bcFar, notes };
}

/** 37-band: shuncha avtomobil uchun rampalar — 100 gacha bitta bir tasmali, 1000 gacha bitta ikki tasmali, ortiq — ikkita ikki tasmali */
const rampsFor = (cars: number): { lanes: 1 | 2; n: number } => { const r = rampNeed(cars); return cars <= 0 ? { lanes: 1, n: 0 } : r.two ? { lanes: 2, n: r.two } : { lanes: 1, n: 1 }; };

/**
 * Tipik sath rejasi. A — garaj konturi (mahalliy m), levels — sathlar soni (37-band: yer ostida barcha sathlar joylari).
 * 22.12: joylashtirish nomzodlari bir marta hisoblanadi, yoʻl (parkyol) eng yaxshi bir nechtasida tuziladi, zina tugunlari — oxirgi ikkitasida.
 */
export function ugPlan(A0: XY[], mod: ParkModule = 'p90', levels = 1, o: PlanOpts = {}, inset?: (r: XY[], d: number) => XY[] | null): UgPlan | null {
  const A = (inset ? inset(A0, UG_WALL) : null) ?? A0, atGrade = !!o.atGrade, lv = Math.max(1, levels);
  // aniqlik (08.12): yoʻnalish — xom joylar soni boʻyicha emas, toʻliq reja (ulovchilar, rampa, tugunlar) boʻyicha: tor uchastkada
  // koʻndalang qatorlar xomda koʻp, lekin ulovchi boʻlaklar ularni yeydi. Bino toʻri bor boʻlsa — yoʻnalishni bino belgilaydi
  const angs: (number | undefined)[] = [undefined];
  if (!o.blds?.some(b => b.some(p => inside(p, A)) || inside(cen(b), A))) {
    const es: number[] = []; for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length]; if (dist(p, q) < 8) continue; const t = ((Math.atan2(q[1] - p[1], q[0] - p[0]) % Math.PI) + Math.PI) % Math.PI; for (const x of [t, (t + Math.PI / 2) % Math.PI]) if (!es.some(y => Math.abs(y - x) < 0.03 || Math.abs(Math.abs(y - x) - Math.PI) < 0.03)) es.push(x); }
    const raw = es.map(a => ({ a, n: layoutStalls(A, [], mod, COL_GAP, { ang: a, lines: [] }).n })).sort((x, y) => y.n - x.n).slice(0, 3);
    angs.length = 0; angs.push(...raw.map(r => r.a));
  }
  // 09.12: bino lift-zina tugunlari va oʻq ustunlari (konstruktiv) — garaj ichidagilari; qattiq toʻsiq
  const bc = (o.bldCores ?? []).filter(q => inside(cen(q), A)), posts = axisPosts(o.bldAxes ?? [], !!o.transfer).filter(q => inside(cen(q), A) && !(o.bldCores ?? []).some(k => inside(cen(q), k))), hard = [...bc, ...posts];
  const all = layoutsOf(A, mod, o, angs, bc, posts), lays = all.slice(0, area(A) <= 5000 ? LAY_SMALL : LAY_MAX); if (!lays.length) return null;
  for (const l of all.slice().sort((a, b) => b.hard - a.hard).slice(0, 2)) if (!lays.includes(l)) lays.push(l);
  const geo = new Map<number, StreetGeo[]>(), geosOf = (lanes: 1 | 2) => { let g = geo.get(lanes); if (!g) { g = atGrade ? [] : streetGeos({ A, hard, blds: o.blds ?? [], entry: o.entry, mouthCost: o.mouthCost }, lanes); geo.set(lanes, g); } return g; };
  type Need = { up: { lanes: 1 | 2; n: number }; down: { lanes: 1 | 2; n: number } };
  const needOf = (per: number): Need => ({ up: atGrade ? { lanes: 2, n: 1 } : rampsFor(Math.max(1, per * lv)), down: rampsFor(per * (lv - 1)) });
  const make = (n: Need): UgPlan | null => {
    const ys = lays.map(l => ({ l, y: yolPlan(l, { A, hard, blds: o.blds ?? [], entry: o.entry, atGrade, mouthCost: o.mouthCost, up: n.up, down: n.down }, geosOf(n.up.lanes)) })).filter((x): x is { l: Lay; y: YolPlan } => !!x.y).sort((a, b) => mm(b.y.score) - mm(a.y.score)).slice(0, 2);
    let b: UgPlan | null = null;
    for (const { l, y } of ys) {
      const notes = l.notes.slice();
      if (!turnOk(LINK_MIN, 2 * Math.min(...l.aisles.map(q => dist(q[1], q[2]) / 2)))) notes.push('Burilish: ulovchi yoʻlakdan qator yoʻlagiga 6,2 m radius sigʻmaydi (1-ilova)');
      if (!atGrade) { if (!y.rampFit) notes.push('Rampa kontur ichiga sigʻmadi (toʻgʻri ham, R 7,4 m egri ham) — kirish joyini koʻchiring'); else if (o.entry && y.mouth && dist(o.entry.at, y.mouth.at) > 2) notes.push(`Rampa kirish joyiga sigʻmadi — kontur boʻylab ${Math.round(dist(o.entry.at, y.mouth.at))} m nariga koʻchirildi (41-band)`); }
      if (lv > 1) notes.push(y.downFit ? 'Pastki sathlarga — ichki rampa: har sathda bir joyda, ikki uchi yoʻlakka ochiq (37-band)' : 'Ichki rampa sigʻmadi — pastki sathlarga yoʻl yoʻq (37-band)');
      const P = finish(A, y, l.angle, o, bc, posts, notes); if (!b || better(P, b)) b = P;
    }
    return b;
  };
  // rampalar soni joylar soniga, joylar soni rampalarga bogʻliq: taxmindan boshlab ikki xil rampa sinaladi, har biri oʻz chegarasigacha
  // (100 yoki 1000 avtomobil) — koʻproq yaroqli joy bergani qoladi
  const capOf = (Q: UgPlan) => { const c = (k: 'kocha' | 'ichki') => { const l = Q.rampList.filter(r => r.kind === k).reduce((t, r) => t + r.lanes, 0); return !l || l >= 4 ? Infinity : l >= 2 ? 1000 : 100; }; return Math.min(Math.floor(c('kocha') / lv), lv > 1 ? Math.floor(c('ichki') / (lv - 1)) : Infinity); };
  let n = needOf(Math.round(lays[0].n * 0.8)), P: UgPlan | null = null; const seen = new Set<string>();
  for (let k = 0; k < 2; k++) {
    seen.add(JSON.stringify(n)); const Q = make(n); if (!Q) break;
    const T = trimTo(Q, capOf(Q)); if (!P || better(T, P)) P = T;
    n = needOf(Q.per); if (seen.has(JSON.stringify(n))) break;
  }
  return P;
}
/** garajga tushib, yoʻlakka chiqa olmagan har lift tuguni — shuncha joyga teng kamchilik */
const LIFT_PEN = 6;
/** rampalari sigʻgani, keyin joyi koʻproq (va hamma lifti yoʻlakka chiqqan) reja yaxshiroq */
const better = (a: UgPlan, b: UgPlan): boolean => Number(a.rampFit && a.downFit) - Number(b.rampFit && b.downFit) > 0 || (a.rampFit && a.downFit) === (b.rampFit && b.downFit) && a.per - LIFT_PEN * a.noLift > b.per - LIFT_PEN * b.noLift;
/** 37-band chegarasidan ortiq joylar belgilanmaydi (zinadan eng uzoqlari) */
function trimTo(P: UgPlan, cap: number): UgPlan {
  const x = P.per - cap; if (x <= 0) return P;
  const c = P.cores.map(cen), far = P.stalls.map((q, i) => { const p = cen(q); return { i, d: c.length ? Math.min(...c.map(k => dist(k, p))) : 0 }; }).sort((a, b) => b.d - a.d || b.i - a.i).slice(0, x), out = new Set(far.map(f => f.i));
  return { ...P, stalls: P.stalls.filter((_, i) => !out.has(i)), per: cap, notes: [...P.notes, `${x} ta joy belgilanmadi: ular qoʻshilsa rampaga yana tasma kerak boʻladi va joylar kamayadi (37-band)`] };
}
/** yoʻl tuziladigan eng yaxshi joylashtirishlar soni; kichik garajda (≤ 5000 m²) yoʻl va rampa ulushi katta — koʻproq nomzod */
const LAY_MAX = 4, LAY_SMALL = 8;

/**
 * Razmetka chiziqlari: har joyning boʻlakka qaragan tomoni ochiq (yopiq toʻrtburchak emas). Boʻlak tomoni — qirra oʻrtasi biror
 * boʻlakka eng yaqin qirra (≤ 0,6 m); boʻlak topilmasa — toʻrtala qirra. Takroriy (qoʻshni joylar umumiy) chiziqlar bir marta.
 */
export function markLines(stalls: XY[][], aisles: XY[][]): [XY, XY][] {
  const out: [XY, XY][] = [], seen = new Set<string>();
  const key = (a: XY, b: XY) => { const k1 = `${a[0].toFixed(1)},${a[1].toFixed(1)}`, k2 = `${b[0].toFixed(1)},${b[1].toFixed(1)}`; return k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1; };
  for (const q of stalls) {
    let open = -1, od = 0.6;
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const r of aisles) { const d = inside(m, r) ? 0 : ringD(m, r); if (d < od) { od = d; open = i; } }
    }
    for (let i = 0; i < q.length; i++) { if (i === open) continue; const a = q[i], b = q[(i + 1) % q.length], k = key(a, b); if (seen.has(k)) continue; seen.add(k); out.push([a, b]); }
  }
  return out;
}

/** Nogironlar joylari (411-band, ≥ 5 %, kamida 1): maqsad nuqtalariga (tugun, kirish, bino) eng yaqin joylar indekslari */
export function accStalls(stalls: XY[][], targets: XY[], total = stalls.length): number[] {
  const n = Math.min(stalls.length, pct5(total)); if (!n || !targets.length) return [];
  const d = stalls.map((q, i) => { const c = cen(q); return { i, d: Math.min(...targets.map(t => Math.hypot(c[0] - t[0], c[1] - t[1]))) }; });
  return d.sort((a, b) => a.d - b.d).slice(0, n).map(x => x.i);
}
