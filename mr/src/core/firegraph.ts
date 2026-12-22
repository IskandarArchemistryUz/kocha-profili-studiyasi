/**
 * Hovli yongʻin-qutqaruv yoʻlaklari — topologik planar graf (ShNQ 2.07.01-23: 666, 667, 675, 676-bandlar).
 *
 * Barcha qarorlar (oʻq tekislash, parallel chiziqlarni birlashtirish, meʼyoriy qoplam, 2 ogʻiz tanlash,
 * Steiner ulash va boshi berk dumlarni kesish) 1D planar graf ustida sof funksiyalar bilan bajariladi.
 * Poligon kesish (polygon-clipping) bu modulda ishlatilmaydi.
 */
import { pnUA } from './plannorm';
import { uaFireBand } from './uanum';
import { area, obb2, signedArea, type XY } from './geo';
import { pointIn } from './plan';
import { reachCarriage, type MP } from './firelink';

export type Seg = [XY, XY];

export type NodeKind = 'junction' | 'corner' | 'mouth' | 'turnaround' | 'dead';
export type StreetClass = 'project' | 'osm_existing' | 'neighbor';

export interface FireNode {
  id: number;
  p: XY;
  kind: NodeKind;
  streetClass?: StreetClass;
  /** Kvartal chetidan tashqariga birlik normal (faqat 'mouth' tugunlarida) */
  mouthNormal?: XY;
  /** Ogʻiz joylashgan kvartal chetining uzunligi, m */
  edgeLen?: number;
  /** Loyiha koʻchasi qatnov qismigacha masofa, m */
  carriageDist?: number;
}

export interface FireEdge {
  id: number;
  u: number;
  v: number;
  /** Kesma uzunligi, m */
  len: number;
  /** Ushbu qirra qoplaydigan talab-fasad ID lari */
  serves: string[];
  /** Qirra kvartal asosiy oʻqlariga tekislanganmi */
  snapped: boolean;
}

export interface FireGraph {
  nodes: FireNode[];
  edges: FireEdge[];
  /** Kvartalning asosiy oʻqi (birlik vektor) */
  axis: XY;
}

export interface FireBuilding {
  id: string;
  ring: XY[];
  /** Bino balandligi, m (666-band: koʻp kvartirali turar joy H ≥ 28 m) */
  height: number;
  /** Turar joymi (sukutda true); stilobat tomidagi jamoat binolari uchun false */
  isRes?: boolean;
}

export interface FacadeDemand {
  id: string;
  bldId: string;
  a: XY;
  b: XY;
  len: number;
  /** Fasadning tashqi (hovli tomon) birlik normali */
  normal: XY;
  /** Yoʻlak ichki chetidan devorgacha meʼyoriy oraliq, m (675-band: H ≥ 28 m → 8–10 m) */
  dMin: number;
  dMax: number;
  /** Tashqi koʻchadan allaqachon qoplanganmi */
  coveredByStreet: boolean;
}

export interface FacadeCoverage {
  demandId: string;
  bldId: string;
  /** Qoplangan namuna nuqtalari ulushi [0..1] */
  ratio: number;
  /** Qoplam talabi (≥ minCoverage, sukut 0.80) bajarildimi */
  covered: boolean;
  /** Fasadni qoplovchi qirra ID lari */
  edgeIds: number[];
  /** Har bir qirra qoplagan namuna indekslari */
  edgeHits: Record<number, number[]>;
  totalSamples: number;
}

export interface PlanarGraphOpts {
  /** Kvartal asosiy oʻqlariga tortish (snap) burchagi, ° (sukut 5°) */
  snapDeg?: number;
  /** Yaqin tugunlarni birlashtirish masofasi, m (sukut 1,5 m) */
  mergeTol?: number;
  /** Parallel yaqin qirralarni bitta oʻqqa yigʻish masofasi, m (sukut 2,5 m) */
  parallelMergeDist?: number;
  /** Kvartal chetida ogʻizni aniqlash masofasi, m (sukut 1,2 m) */
  edgeTol?: number;
  /** Loyiha koʻchalari qatnov qismi (berilsa, ogʻizlar koʻcha sinfiga ajratiladi) */
  carriage?: MP;
  /** Uchastka tashqi chegarasi (mavjud OSM koʻchasi tomoni uchun) */
  site?: XY[] | null;
  /** Uchastka chegarasining turi: 'kocha' yoki 'qoshni' */
  siteEdges?: 'kocha' | 'qoshni';
  /** Yoʻlak eni, m (reachCarriage uchun, sukut 4,2 m) */
  w?: number;
  /** Toʻsiqlar (binolar/avtoturargoh) — parallel birlashtirish ular ichidan oʻtmasligi uchun */
  obstacles?: XY[][];
}

export interface DemandOpts {
  /** Turar joy balandlik chegarasi, m (666-band, sukut 28 m) */
  minHeight?: number;
  /** Jamoat binolari balandlik chegarasi, m (sukut 18 m) */
  publicMinHeight?: number;
  /** Minimal uzun fasad, m (sukut 6 m) */
  minFacadeLen?: number;
  /** Yoʻlak eni, m (hovli ichida sigʻishini tekshirish uchun, sukut 4,2 m) */
  w?: number;
  /** Loyiha koʻchalari qatnov qismi (koʻchadan qoplangan fasadni chegirish uchun) */
  carriage?: MP;
  /** Koʻchadan qoplangan fasadlarni ham natijada qoldirishmi (sukut false) */
  includeStreetCovered?: boolean;
  /** Barcha binolar konturlari (koʻchagacha koʻrinish toʻsilganini tekshirish uchun) */
  allBuildings?: XY[][];
  /** 19.12: shu fasad talab qilinmasin (torets, minoraning yon tomoni — core/firefacade.ts) */
  skipFacade?: (a: XY, b: XY) => boolean;
}

export interface CoverageOpts {
  /** Minimal qoplam ulushi (sukut 0,80 = 80 %) */
  minCoverage?: number;
  /** Namuna qadami, m (sukut 0,5 m) */
  step?: number;
  /** Masofa aniqlik zaxirasi, m (sukut 0,1 m) */
  distTol?: number;
  /** Toʻsiqlar (boshqa binolar, 676-band — koʻrinish kesilmasin) */
  obstacles?: XY[][];
}

export interface SelectSubgraphOpts extends CoverageOpts {
  /** Koʻchaga maksimal ogʻizlar soni (sukut 2) */
  maxMouths?: number;
  /** Qiya qirralarga ulashda qoʻshimcha jarima koeffitsiyenti (sukut 1,25) */
  obliquePenalty?: number;
  /** Kollinear 2-darajali oraliq tugunlarni birlashtirishmi (sukut true) */
  mergeCollinear?: boolean;
}

export interface QualityOpts extends CoverageOpts {
  /** Minimal foydali maysa eni, m (sukut 6 m) */
  minGreenWidth?: number;
  /** Qiya deb sanaladigan burchak chegarasi, ° (sukut 5°) */
  obliqueDeg?: number;
  /** Faqat haqiqiy ogʻizga ulangan komponentlar qoplamini hisoblashmi (sukut true, agar ogʻiz boʻlsa) */
  requireMouthReach?: boolean;
}

export interface FireGraphQuality {
  /** Koʻchaga ulangan ogʻizlar soni */
  mouthCount: number;
  /** Qoʻshni (koʻchasiz) tomondagi ogʻizlar soni */
  neighborMouthCount: number;
  /** Boshi berk uchlar soni (ogʻiz boʻlmagan deg === 1 tugunlar) */
  deadEndCount: number;
  /** Bogʻliq qismlar (komponentlar) soni */
  connectedComponents: number;
  /** Qoplanmagan talab-fasadlar soni */
  uncoveredFacades: number;
  /** Oʻrtacha fasad qoplam ulushi [0..1] */
  avgFacadeCoverage: number;
  /** Parallel yoʻlaklar orasidagi eni < 6 m maysa tasmalari soni */
  narrowGreenStrips: number;
  /** Asosiy oʻqlarga tekislanmagan (qiya) kesmalar uzunlik ulushi [0..1] */
  obliqueShare: number;
  /** Jami yoʻlak oʻqi uzunligi, m */
  totalLength: number;
}

const DEG = Math.PI / 180;
const EPS = 1e-9;

const dist = (a: XY, b: XY): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const segLen = (s: Seg): number => dist(s[0], s[1]);
const dot = (a: XY, b: XY): number => a[0] * b[0] + a[1] * b[1];
const cross2 = (a: XY, b: XY): number => a[0] * b[1] - a[1] * b[0];
const perp = (v: XY): XY => [-v[1], v[0]];
const unit = (v: XY): XY => {
  const L = Math.hypot(v[0], v[1]);
  return L > EPS ? [v[0] / L, v[1] / L] : [1, 0];
};
const segDir = (s: Seg): XY => unit([s[1][0] - s[0][0], s[1][1] - s[0][1]]);

/** Nuqtadan kesmagacha eng yaqin masofa va proyeksiya nuqtasi */
function pointSegProj(p: XY, a: XY, b: XY): { d: number; t: number; q: XY } {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 > EPS ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  const q: XY = [a[0] + dx * t, a[1] + dy * t];
  return { d: dist(p, q), t, q };
}

/** Nuqtadan halqa chegarasigacha eng yaqin qirra */
function ringNearest(p: XY, ring: XY[]): { d: number; q: XY; a: XY; b: XY; len: number; idx: number } {
  let best = { d: Infinity, q: p, a: ring[0] ?? p, b: ring[0] ?? p, len: 0, idx: -1 };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const pr = pointSegProj(p, a, b);
    if (pr.d < best.d) best = { d: pr.d, q: pr.q, a, b, len: dist(a, b), idx: i };
  }
  return best;
}

/** Ikki kesmaning aniq kesishmasi (parametrlar t ∈ [0,1], u ∈ [0,1]) */
function segIntersect(a: XY, b: XY, c: XY, d: XY, tol = 1e-6): { t: number; u: number; p: XY } | null {
  const r: XY = [b[0] - a[0], b[1] - a[1]];
  const s: XY = [d[0] - c[0], d[1] - c[1]];
  const den = cross2(r, s);
  if (Math.abs(den) < 1e-9) return null;
  const w: XY = [c[0] - a[0], c[1] - a[1]];
  const t = cross2(w, s) / den;
  const u = cross2(w, r) / den;
  if (t < -tol || t > 1 + tol || u < -tol || u > 1 + tol) return null;
  const tc = Math.max(0, Math.min(1, t));
  return { t: tc, u: Math.max(0, Math.min(1, u)), p: [a[0] + r[0] * tc, a[1] + r[1] * tc] };
}

/** Kesma koʻpburchak ichidan oʻtadimi (yoki uning qirrasini kesadimi) */
function segHitsPoly(a: XY, b: XY, ring: XY[]): boolean {
  const L = dist(a, b);
  if (L < 1e-6) return pointIn(a, [ring]);
  const n = Math.max(2, Math.ceil(L / 1.5));
  for (let k = 1; k < n; k++) {
    const t = k / n;
    if (pointIn([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [ring])) return true;
  }
  for (let i = 0; i < ring.length; i++) {
    const hit = segIntersect(a, b, ring[i], ring[(i + 1) % ring.length], 1e-6);
    if (hit && hit.t > 0.01 && hit.t < 0.99) return true;
  }
  return false;
}

/** Yoʻnalishning asosiy oʻqlar (axis, perp(axis)) dan ogʻish burchagi (gradus, [0..45]) */
export function axisDeviationDeg(dir: XY, axis: XY): number {
  const u = unit(dir), a = unit(axis), p = perp(a);
  const c1 = Math.min(1, Math.abs(dot(u, a)));
  const c2 = Math.min(1, Math.abs(dot(u, p)));
  const bestCos = Math.max(c1, c2);
  return Math.acos(bestCos) / DEG;
}

/** Kvartalning asosiy oʻqi: eng uzun tashqi chet yoʻnalishi (zaxira — obb2 uzun oʻqi) */
export function blockMainAxis(block: XY[]): XY {
  let bestLen = 0;
  let bestDir: XY = [1, 0];
  for (let i = 0; i < block.length; i++) {
    const a = block[i], b = block[(i + 1) % block.length];
    const L = dist(a, b);
    if (L > bestLen) {
      bestLen = L;
      bestDir = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    }
  }
  if (bestLen > 0.5) return bestDir;
  return block.length >= 3 ? obb2(block).U : [1, 0];
}

/**
 * Nomzod kesmalarni kvartal asosiy oʻqlariga (axis va unga tik) ≤ maxDeg ichida tortish (snap).
 * Kvartal chetida yotgan uchlar iloji boricha oʻsha chetda saqlanadi.
 */
export function snapSegmentsToAxes(
  segs: Seg[],
  axis: XY,
  maxDeg = 5,
  block?: XY[],
  edgeTol = 1.2,
): { seg: Seg; snapped: boolean }[] {
  const a0 = unit(axis), a1 = perp(a0);
  const clampEndToBlock = (origin: XY, dir: XY, p: XY): XY => {
    if (!block || block.length < 3) return p;
    const nb = ringNearest(p, block);
    if (nb.d > edgeTol) return p;
    // Ray origin + s * dir bilan eng yaqin kvartal qirrasi kesishmasi
    const ex = nb.b[0] - nb.a[0], ey = nb.b[1] - nb.a[1];
    const den = cross2(dir, [ex, ey]);
    if (Math.abs(den) < 1e-6) return p;
    const w: XY = [nb.a[0] - origin[0], nb.a[1] - origin[1]];
    const s = cross2(w, [ex, ey]) / den;
    const u = cross2(w, dir) / den;
    if (u >= -0.05 && u <= 1.05) {
      const q: XY = [origin[0] + dir[0] * s, origin[1] + dir[1] * s];
      if (dist(q, p) <= Math.max(3, edgeTol * 3)) return q;
    }
    return p;
  };

  return segs
    .filter(s => segLen(s) > 0.05)
    .map(s => {
      const L = segLen(s);
      const u = segDir(s);
      const dev = axisDeviationDeg(u, a0);
      if (dev > maxDeg + 1e-6) return { seg: [s[0], s[1]] as Seg, snapped: false };
      const targetBase = Math.abs(dot(u, a0)) >= Math.abs(dot(u, a1)) ? a0 : a1;
      const target: XY = dot(u, targetBase) >= 0 ? targetBase : [-targetBase[0], -targetBase[1]];
      const mid: XY = [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2];
      let p0: XY = [mid[0] - target[0] * (L / 2), mid[1] - target[1] * (L / 2)];
      let p1: XY = [mid[0] + target[0] * (L / 2), mid[1] + target[1] * (L / 2)];
      if (block && block.length >= 3) {
        if (ringNearest(s[0], block).d <= edgeTol) p0 = clampEndToBlock(mid, [-target[0], -target[1]], s[0]);
        if (ringNearest(s[1], block).d <= edgeTol) p1 = clampEndToBlock(mid, target, s[1]);
      }
      return { seg: [p0, p1] as Seg, snapped: true };
    });
}

/**
 * Parallel va bir chiziqdagi yaqin kesmalarni bitta umumiy oʻqqa birlashtirish.
 * - `maxDist` (sukut 2,5 m): ikki qarama-qarshi fasad orasidagi yaqin parallel chiziqlar bitta oʻqqa yigʻiladi.
 * - Bir chiziqdagi (|offset| ≤ 0,75 m) kichik uzilishli (≤ 2,5 m) kesmalar ham bitta uzluksiz kesmaga ulanadi.
 */
export function mergeParallelSegments(
  segs: Seg[],
  opts: { maxDist?: number; angleDeg?: number; collinearGap?: number; obstacles?: XY[][] } = {},
): Seg[] {
  const maxDist = opts.maxDist ?? 2.5;
  const sinLim = Math.sin((opts.angleDeg ?? 5) * DEG);
  const collinearGap = opts.collinearGap ?? 2.5;
  const obstacles = opts.obstacles ?? [];
  const cur: Seg[] = segs.filter(s => segLen(s) > 0.05).map(s => [[s[0][0], s[0][1]], [s[1][0], s[1][1]]]);

  for (let changed = true, guard = 0; changed && guard < 400; guard++) {
    changed = false;
    pairLoop: for (let i = 0; i < cur.length; i++) {
      for (let j = i + 1; j < cur.length; j++) {
        const A = cur[i], B = cur[j];
        const la = segLen(A), lb = segLen(B);
        const u = segDir(A), v = segDir(B);
        if (Math.abs(cross2(u, v)) > sinLim) continue;
        const n = perp(u);
        const off = (p: XY) => (p[0] - A[0][0]) * n[0] + (p[1] - A[0][1]) * n[1];
        const proj = (p: XY) => (p[0] - A[0][0]) * u[0] + (p[1] - A[0][1]) * u[1];
        const ob = (off(B[0]) + off(B[1])) / 2;
        if (Math.abs(ob) > maxDist + 1e-6) continue;

        const b0 = Math.min(proj(B[0]), proj(B[1]));
        const b1 = Math.max(proj(B[0]), proj(B[1]));
        const gap = Math.max(b0 - la, 0 - b1);
        const overlap = Math.min(la, b1) - Math.max(0, b0);

        if (Math.abs(ob) <= 0.75) {
          if (gap > collinearGap) continue;
        } else {
          // Parallel chiziqlar haqiqatan yonma-yon ustma-ust tushsin
          if (overlap < Math.min(2, 0.4 * Math.min(la, lb))) continue;
        }

        // Oʻrta oʻq siljishi: uzunliklari yaqin boʻlsa aniq oʻrtasi, aks holda uzunroqqa ogʻirlik bilan
        const ratio = Math.min(la, lb) / Math.max(la, lb);
        const shift = Math.abs(ob) < 0.25 ? 0 : ratio >= 0.5 ? ob * 0.5 : (ob * lb) / (la + lb);
        const lo = Math.min(0, b0), hi = Math.max(la, b1);
        const cand: Seg = [
          [A[0][0] + u[0] * lo + n[0] * shift, A[0][1] + u[1] * lo + n[1] * shift],
          [A[0][0] + u[0] * hi + n[0] * shift, A[0][1] + u[1] * hi + n[1] * shift],
        ];
        if (obstacles.some(r => segHitsPoly(cand[0], cand[1], r))) continue;
        cur[i] = cand;
        cur.splice(j, 1);
        changed = true;
        break pairLoop;
      }
    }
  }
  return cur;
}

/** (a) Nomzod oʻq kesmalaridan planar graf qurish */
export function buildPlanarGraph(segs: Seg[], block: XY[], opts: PlanarGraphOpts = {}): FireGraph {
  const snapDeg = opts.snapDeg ?? 5;
  const mergeTol = opts.mergeTol ?? 1.5;
  const parallelMergeDist = opts.parallelMergeDist ?? 2.5;
  const edgeTol = opts.edgeTol ?? 1.2;
  const axis = blockMainAxis(block);

  // 1) Kvartal asosiy oʻqlariga <= snapDeg snap
  const snappedList = snapSegmentsToAxes(segs, axis, snapDeg, block, edgeTol);
  // 2) Parallel yaqin kesmalarni bitta oʻqqa yigʻish
  const mergedSegs = mergeParallelSegments(
    snappedList.map(x => x.seg),
    { maxDist: parallelMergeDist, angleDeg: snapDeg, obstacles: opts.obstacles },
  );

  // 3) Kesishmalarda va yaqin T-tugunlarda boʻlish
  const splitParams: { t: number; anchor: boolean }[][] = mergedSegs.map(() => [
    { t: 0, anchor: false },
    { t: 1, anchor: false },
  ]);

  for (let i = 0; i < mergedSegs.length; i++) {
    const [a, b] = mergedSegs[i];
    const la = segLen(mergedSegs[i]);
    if (la < 0.05) continue;
    for (let j = i + 1; j < mergedSegs.length; j++) {
      const [c, d] = mergedSegs[j];
      const lb = segLen(mergedSegs[j]);
      if (lb < 0.05) continue;
      const hit = segIntersect(a, b, c, d, 1e-5);
      if (hit) {
        splitParams[i].push({ t: hit.t, anchor: true });
        splitParams[j].push({ t: hit.u, anchor: true });
        continue;
      }
      // Yaqin uchlarni qarama-qarshi kesma ichiga proyeksiyalash (T-tutashma uchun <= mergeTol)
      for (const endP of [c, d]) {
        const pr = pointSegProj(endP, a, b);
        if (pr.d <= mergeTol && pr.t * la > 0.1 && (1 - pr.t) * la > 0.1) {
          splitParams[i].push({ t: pr.t, anchor: true });
        }
      }
      for (const endP of [a, b]) {
        const pr = pointSegProj(endP, c, d);
        if (pr.d <= mergeTol && pr.t * lb > 0.1 && (1 - pr.t) * lb > 0.1) {
          splitParams[j].push({ t: pr.t, anchor: true });
        }
      }
    }
  }

  interface RawSubSeg {
    a: XY;
    b: XY;
    aAnchor: boolean;
    bAnchor: boolean;
  }
  const subSegs: RawSubSeg[] = [];
  for (let i = 0; i < mergedSegs.length; i++) {
    const [p0, p1] = mergedSegs[i];
    const L = segLen(mergedSegs[i]);
    if (L < 0.05) continue;
    const pts = splitParams[i].sort((x, y) => x.t - y.t);
    const dedup: { t: number; anchor: boolean }[] = [];
    for (const pt of pts) {
      const prev = dedup[dedup.length - 1];
      if (prev && Math.abs(pt.t - prev.t) * L < 0.05) {
        prev.anchor = prev.anchor || pt.anchor;
      } else {
        dedup.push({ ...pt });
      }
    }
    const at = (t: number): XY => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
    for (let k = 0; k + 1 < dedup.length; k++) {
      const a = at(dedup[k].t), b = at(dedup[k + 1].t);
      if (dist(a, b) < 0.05) continue;
      subSegs.push({ a, b, aAnchor: dedup[k].anchor, bAnchor: dedup[k + 1].anchor });
    }
  }

  // 4) <= mergeTol tugunlarni birlashtirish (chegara va aniq kesishma nuqtalariga ustuvorlik)
  interface Cluster {
    pts: { p: XY; anchor: boolean; onEdge: boolean }[];
    rep: XY;
  }
  const clusters: Cluster[] = [];
  const computeRep = (c: Cluster): XY => {
    const edgePts = c.pts.filter(x => x.onEdge);
    if (edgePts.length) {
      const avg: XY = [
        edgePts.reduce((s, x) => s + x.p[0], 0) / edgePts.length,
        edgePts.reduce((s, x) => s + x.p[1], 0) / edgePts.length,
      ];
      return block.length >= 3 ? ringNearest(avg, block).q : avg;
    }
    const anch = c.pts.filter(x => x.anchor);
    const src = anch.length ? anch : c.pts;
    return [
      src.reduce((s, x) => s + x.p[0], 0) / src.length,
      src.reduce((s, x) => s + x.p[1], 0) / src.length,
    ];
  };

  const addPoint = (p: XY, anchor: boolean): number => {
    const onEdge = block.length >= 3 && ringNearest(p, block).d <= edgeTol;
    let bestId = -1, bestD = mergeTol + 1e-6;
    for (let i = 0; i < clusters.length; i++) {
      const d = dist(p, clusters[i].rep);
      if (d < bestD) {
        bestD = d;
        bestId = i;
      }
    }
    if (bestId >= 0) {
      clusters[bestId].pts.push({ p, anchor, onEdge });
      clusters[bestId].rep = computeRep(clusters[bestId]);
      return bestId;
    }
    const c: Cluster = { pts: [{ p, anchor, onEdge }], rep: p };
    c.rep = computeRep(c);
    clusters.push(c);
    return clusters.length - 1;
  };

  // Avval anchor nuqtalarni kiritish (toʻgʻri chiziq kesishmalari siljib ketmasin)
  const rawEdges: { u: number; v: number }[] = [];
  const indexed = subSegs.map(s => ({ ...s }));
  const uIds = new Array<number>(indexed.length);
  const vIds = new Array<number>(indexed.length);
  for (let i = 0; i < indexed.length; i++) {
    if (indexed[i].aAnchor) uIds[i] = addPoint(indexed[i].a, true);
    if (indexed[i].bAnchor) vIds[i] = addPoint(indexed[i].b, true);
  }
  for (let i = 0; i < indexed.length; i++) {
    if (!indexed[i].aAnchor) uIds[i] = addPoint(indexed[i].a, false);
    if (!indexed[i].bAnchor) vIds[i] = addPoint(indexed[i].b, false);
    if (uIds[i] !== vIds[i]) rawEdges.push({ u: uIds[i], v: vIds[i] });
  }

  // Birlashtirishdan keyin biror tugun boshqa qirra ichiga yaqin tushib qolsa — boʻlish (planarlik kafolati)
  let pairSet = new Map<string, { u: number; v: number }>();
  const addPair = (map: Map<string, { u: number; v: number }>, u: number, v: number) => {
    if (u === v) return;
    const a = Math.min(u, v), b = Math.max(u, v);
    const key = `${a}:${b}`;
    if (!map.has(key)) map.set(key, { u: a, v: b });
  };
  for (const e of rawEdges) addPair(pairSet, e.u, e.v);

  const splitEdges = new Map<string, { u: number; v: number }>();
  for (const e of pairSet.values()) {
    const pa = clusters[e.u].rep, pb = clusters[e.v].rep;
    const L = dist(pa, pb);
    if (L < 0.05) continue;
    const mids: { id: number; t: number }[] = [];
    for (let nid = 0; nid < clusters.length; nid++) {
      if (nid === e.u || nid === e.v) continue;
      const pr = pointSegProj(clusters[nid].rep, pa, pb);
      if (pr.d <= Math.min(0.6, mergeTol * 0.5) && pr.t * L > 0.1 && (1 - pr.t) * L > 0.1) {
        mids.push({ id: nid, t: pr.t });
      }
    }
    if (!mids.length) {
      addPair(splitEdges, e.u, e.v);
    } else {
      mids.sort((x, y) => x.t - y.t);
      let prev = e.u;
      for (const m of mids) {
        addPair(splitEdges, prev, m.id);
        prev = m.id;
      }
      addPair(splitEdges, prev, e.v);
    }
  }
  pairSet = splitEdges;

  // 5) Tugun va qirralarni yaratish va tasniflash
  const usedNodes = new Set<number>();
  for (const e of pairSet.values()) {
    usedNodes.add(e.u);
    usedNodes.add(e.v);
  }
  const remap = new Map<number, number>();
  const nodes: FireNode[] = [];
  for (const oldId of [...usedNodes].sort((a, b) => a - b)) {
    const newId = nodes.length;
    remap.set(oldId, newId);
    nodes.push({ id: newId, p: clusters[oldId].rep, kind: 'junction' });
  }

  const edges: FireEdge[] = [];
  for (const e of pairSet.values()) {
    const u = remap.get(e.u)!, v = remap.get(e.v)!;
    const pu = nodes[u].p, pv = nodes[v].p;
    const L = dist(pu, pv);
    if (L < 0.05) continue;
    const dev = axisDeviationDeg([pv[0] - pu[0], pv[1] - pu[1]], axis);
    edges.push({ id: edges.length, u, v, len: L, serves: [], snapped: dev <= snapDeg + 0.5 });
  }

  classifyGraphNodes(nodes, edges, block, opts);
  return { nodes, edges, axis };
}

/** Tugun turlari (mouth / junction / corner / dead) va koʻcha sinfini aniqlash */
function classifyGraphNodes(nodes: FireNode[], edges: FireEdge[], block: XY[], opts: PlanarGraphOpts): void {
  const edgeTol = opts.edgeTol ?? 1.2;
  const w = opts.w ?? 4.2;
  const deg = new Map<number, number>();
  for (const n of nodes) deg.set(n.id, 0);
  for (const e of edges) {
    deg.set(e.u, (deg.get(e.u) ?? 0) + 1);
    deg.set(e.v, (deg.get(e.v) ?? 0) + 1);
  }

  for (const n of nodes) {
    const nb = block.length >= 3 ? ringNearest(n.p, block) : { d: Infinity, q: n.p, a: n.p, b: n.p, len: 0, idx: -1 };
    if (nb.d <= edgeTol && nb.len > EPS) {
      n.kind = 'mouth';
      const ex = nb.b[0] - nb.a[0], ey = nb.b[1] - nb.a[1];
      let norm: XY = [-ey / nb.len, ex / nb.len];
      if (pointIn([nb.q[0] + norm[0] * 1.0, nb.q[1] + norm[1] * 1.0], [block])) {
        norm = [-norm[0], -norm[1]];
      }
      n.mouthNormal = norm;
      n.edgeLen = nb.len;

      const onSite = !!opts.site && opts.site.length >= 3 && ringNearest(n.p, opts.site).d <= edgeTol + 0.5;
      if (opts.carriage !== undefined) {
        const t = opts.carriage.length
          ? reachCarriage({ p: nb.q, n: norm, w, ...(onSite ? { site: true } : {}) }, opts.carriage)
          : undefined;
        if (t !== undefined) {
          n.streetClass = 'project';
          n.carriageDist = t;
        } else if (opts.siteEdges === 'qoshni') {
          n.streetClass = 'neighbor';
        } else if (onSite) {
          n.streetClass = 'osm_existing';
        } else {
          n.streetClass = 'neighbor';
        }
      } else {
        // carriage berilmagan soddalashtirilgan holat
        n.streetClass = opts.siteEdges === 'qoshni' && onSite ? 'neighbor' : 'project';
      }
      continue;
    }

    const d = deg.get(n.id) ?? 0;
    n.kind = d <= 1 ? 'dead' : d === 2 ? 'corner' : 'junction';
  }
}

/**
 * (b.1) Meʼyoriy talab (ShNQ 2.07.01-23, 666 va 675-bandlar):
 * H ≥ 28 m turar joy (yoki stilobat tomida jamoat H ≥ 18 m) binolarining uzun hovli fasadlarini ajratish.
 */
export function extractFacadeDemands(
  buildings: FireBuilding[],
  block: XY[],
  opts: DemandOpts = {},
): FacadeDemand[] {
  const ua = pnUA();   // Ukraina: binolar chaqiruvchida saralangan (ДБН Б.2.2-12, п. 15.3.1 — qavat boʻyicha)
  const minH = ua ? 0 : opts.minHeight ?? 28;
  const pubMinH = ua ? 0 : opts.publicMinHeight ?? 18;
  const minFacadeLen = opts.minFacadeLen ?? 6;
  const w = opts.w ?? 4.2;
  const allBlds = opts.allBuildings ?? buildings.map(b => b.ring);
  const demands: FacadeDemand[] = [];

  for (const b of buildings) {
    const threshold = b.isRes === false ? pubMinH : minH;
    if (b.height < threshold || b.ring.length < 3 || area(b.ring) < 4) continue;

    // CCW tartibda normal tashqariga qaraydi
    const ring = signedArea(b.ring) >= 0 ? b.ring : [...b.ring].reverse();
    const { L, S } = obb2(ring);
    const elongated = L / Math.max(S, 0.1) >= 1.5;

    let maxEdge = 0;
    for (let i = 0; i < ring.length; i++) {
      maxEdge = Math.max(maxEdge, dist(ring[i], ring[(i + 1) % ring.length]));
    }
    const lenCutoff = elongated ? Math.max(minFacadeLen, 0.55 * maxEdge) : Math.max(minFacadeLen, 0.5 * maxEdge);
    const [dMin, dMax] = ua ? uaFireBand(b.height) : b.height >= 28 ? [8, 10] : [5, 8];
    const probeDist = (dMin + dMax) / 2 + w / 2;

    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      const eLen = dist(a, c);
      if (eLen < lenCutoff - 1e-6 || opts.skipFacade?.(a, c)) continue;

      const u: XY = [(c[0] - a[0]) / eLen, (c[1] - a[1]) / eLen];
      let normal: XY = [u[1], -u[0]];
      const mid: XY = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      if (pointIn([mid[0] + normal[0] * 0.25, mid[1] + normal[1] * 0.25], [ring])) {
        normal = [-normal[0], -normal[1]];
      }

      // Hovli tomoni tekshiruvi: fasad oldidagi 8–10 m + w/2 zona kvartal ichidami?
      const sampleCount = Math.max(5, Math.ceil(eLen / 2));
      let inYard = 0;
      let hitStreet = 0;
      for (let k = 0; k < sampleCount; k++) {
        const t = (k + 0.5) / sampleCount;
        const p: XY = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
        const laneProbe: XY = [p[0] + normal[0] * probeDist, p[1] + normal[1] * probeDist];
        if (block.length < 3 || pointIn(laneProbe, [block])) inYard++;

        if (opts.carriage && opts.carriage.length) {
          const tCarr = reachCarriage({ p, n: normal, w }, opts.carriage, 14);
          if (tCarr !== undefined) {
            const qEnd: XY = [p[0] + normal[0] * tCarr, p[1] + normal[1] * tCarr];
            const blocked = allBlds.some(ob => ob !== b.ring && segHitsPoly(p, qEnd, ob));
            if (!blocked) hitStreet++;
          }
        }
      }

      // Fasad kvartal tashqarisiga qaragan (koʻcha fasadi) — hovli yoʻlagi sigʻmaydi va kerak emas
      if (block.length >= 3 && inYard / sampleCount < 0.5) continue;

      const coveredByStreet = opts.carriage && opts.carriage.length ? hitStreet / sampleCount >= 0.8 : false;
      if (coveredByStreet && !opts.includeStreetCovered) continue;

      demands.push({
        id: `${b.id}:f${i}`,
        bldId: b.id,
        a,
        b: c,
        len: eLen,
        normal,
        dMin,
        dMax,
        coveredByStreet,
      });
    }
  }
  return demands;
}

/**
 * (b.2) Graf qirralarining talab-fasadlarni qoplashini baholash (675-band: 8–10 m + w/2, ≥ 80 %).
 */
export function evaluateFacadeCoverage(
  graph: FireGraph,
  demands: FacadeDemand[],
  w: number,
  opts: CoverageOpts = {},
): FacadeCoverage[] {
  const minCov = opts.minCoverage ?? 0.8;
  const step = opts.step ?? 0.5;
  const distTol = opts.distTol ?? 0.1;
  const obstacles = opts.obstacles ?? [];
  const obBox = obstacles.map(r => [Math.min(...r.map(q => q[0])) - 1e-6, Math.min(...r.map(q => q[1])) - 1e-6, Math.max(...r.map(q => q[0])) + 1e-6, Math.max(...r.map(q => q[1])) + 1e-6]);
  // chegara-qutisi nurga tegmaydigan toʻsiq tekshirilmaydi — natija bir xil
  const apart = (p: XY, q: XY, b: number[]) => Math.max(p[0], q[0]) < b[0] || Math.min(p[0], q[0]) > b[2] || Math.max(p[1], q[1]) < b[1] || Math.min(p[1], q[1]) > b[3];
  const nodeMap = new Map<number, FireNode>(graph.nodes.map(n => [n.id, n]));

  return demands.map(D => {
    const margin = Math.min(0.5, D.len * 0.1);
    const span = Math.max(0.1, D.len - 2 * margin);
    const totalSamples = Math.max(5, Math.ceil(span / step) + 1);
    const samples: XY[] = [];
    for (let k = 0; k < totalSamples; k++) {
      const frac = totalSamples === 1 ? 0.5 : k / (totalSamples - 1);
      const s = (margin + span * frac) / D.len;
      samples.push([D.a[0] + (D.b[0] - D.a[0]) * s, D.a[1] + (D.b[1] - D.a[1]) * s]);
    }

    const lo = D.dMin + w / 2 - distTol;
    const hi = D.dMax + w / 2 + distTol;
    const coveredSet = new Set<number>();
    const edgeHits: Record<number, number[]> = {};
    const edgeIds: number[] = [];

    for (const e of graph.edges) {
      const nu = nodeMap.get(e.u), nv = nodeMap.get(e.v);
      if (!nu || !nv) continue;
      const hits: number[] = [];
      for (let idx = 0; idx < samples.length; idx++) {
        const p = samples[idx];
        const pr = pointSegProj(p, nu.p, nv.p);
        if (pr.d < lo || pr.d > hi) continue;
        const vx = pr.q[0] - p[0], vy = pr.q[1] - p[1];
        // Normal tomonda va deyarli toʻgʻri oldida (≤ ~32° ogʻish)
        const align = (vx * D.normal[0] + vy * D.normal[1]) / (pr.d || 1);
        if (align < 0.85) continue;
        if (obstacles.length && obstacles.some((ob, i) => !apart(p, pr.q, obBox[i]) && segHitsPoly(p, pr.q, ob))) continue;
        hits.push(idx);
        coveredSet.add(idx);
      }
      if (hits.length) {
        edgeHits[e.id] = hits;
        edgeIds.push(e.id);
      }
    }

    const ratio = totalSamples ? coveredSet.size / totalSamples : 1;
    return {
      demandId: D.id,
      bldId: D.bldId,
      ratio,
      covered: ratio >= minCov - 1e-6,
      edgeIds,
      edgeHits,
      totalSamples,
    };
  });
}

/** Ichki yordamchi: qoʻshnilik roʻyxati */
function buildAdjacency(nodes: FireNode[], edges: FireEdge[]): Map<number, { edge: FireEdge; to: number }[]> {
  const adj = new Map<number, { edge: FireEdge; to: number }[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) {
    adj.get(e.u)?.push({ edge: e, to: e.v });
    adj.get(e.v)?.push({ edge: e, to: e.u });
  }
  return adj;
}

/** Kvartal chetining oʻrtasidan ogʻizning siljishi, m (simmetriya bonusi uchun) */
function edgeOffsetFromMid(p: XY, block: XY[]): number {
  if (block.length < 3) return 0;
  const nb = ringNearest(p, block);
  const mid: XY = [(nb.a[0] + nb.b[0]) / 2, (nb.a[1] + nb.b[1]) / 2];
  return dist(nb.q, mid);
}

/** Dijkstra: manba tugunlar toʻplamidan barcha tugunlargacha eng qisqa yoʻl */
function dijkstraFromSet(
  sources: Set<number>,
  adj: Map<number, { edge: FireEdge; to: number }[]>,
  edgeCost: (e: FireEdge) => number,
  blockedNodes: Set<number>,
): { distMap: Map<number, number>; prev: Map<number, { from: number; edge: FireEdge }> } {
  const distMap = new Map<number, number>();
  const prev = new Map<number, { from: number; edge: FireEdge }>();
  const visited = new Set<number>();
  for (const s of sources) distMap.set(s, 0);

  while (true) {
    let bestU = -1, bestD = Infinity;
    for (const [nid, d] of distMap) {
      if (!visited.has(nid) && d < bestD) {
        bestD = d;
        bestU = nid;
      }
    }
    if (bestU < 0) break;
    visited.add(bestU);

    // Taqiqlangan ogʻiz tuguni orqali tranzit oʻtmaslik
    if (blockedNodes.has(bestU) && !sources.has(bestU)) continue;

    for (const { edge, to } of adj.get(bestU) ?? []) {
      if (visited.has(to)) continue;
      const nd = bestD + edgeCost(edge);
      if (nd < (distMap.get(to) ?? Infinity)) {
        distMap.set(to, nd);
        prev.set(to, { from: bestU, edge });
      }
    }
  }
  return { distMap, prev };
}

/** Bogʻliq komponentlar (tugunlar toʻplami boʻyicha) */
function findComponents(nodeIds: Iterable<number>, edges: FireEdge[]): Set<number>[] {
  const adj = new Map<number, number[]>();
  for (const id of nodeIds) adj.set(id, []);
  for (const e of edges) {
    if (!adj.has(e.u)) adj.set(e.u, []);
    if (!adj.has(e.v)) adj.set(e.v, []);
    adj.get(e.u)!.push(e.v);
    adj.get(e.v)!.push(e.u);
  }
  const seen = new Set<number>();
  const comps: Set<number>[] = [];
  for (const id of adj.keys()) {
    if (seen.has(id)) continue;
    const comp = new Set<number>();
    const q = [id];
    seen.add(id);
    while (q.length) {
      const u = q.shift()!;
      comp.add(u);
      for (const v of adj.get(u) ?? []) {
        if (!seen.has(v)) {
          seen.add(v);
          q.push(v);
        }
      }
    }
    comps.push(comp);
  }
  return comps;
}

/**
 * (c) Tanlash:
 *  1. Talab-fasadlarni ≥ 80 % qoplaydigan minimal majburiy qirralar (Greedy Set Cover);
 *  2. Koʻchaga 2 ta optimal ogʻiz (koʻcha bor tomon, qarama-qarshi afzal, 'qoshni' tomonda yoʻq);
 *  3. Majburiy qirralar va tanlangan ogʻizlarni eng qisqa yoʻllar bilan yagona tarmoqqa ulash (Steiner taxminiy);
 *  4. Boshi berk keraksiz dumlarni kesish (rekursiv leaf pruning) va kollinear 2-darajali tugunlarni silliqlash.
 */
export function selectFireSubgraph(
  graph: FireGraph,
  demands: FacadeDemand[],
  block: XY[],
  w: number,
  opts: SelectSubgraphOpts = {},
): FireGraph {
  if (!graph.edges.length) return { nodes: [], edges: [], axis: graph.axis };

  const minCov = opts.minCoverage ?? 0.8;
  const maxMouths = opts.maxMouths ?? 2;
  const obliquePenalty = opts.obliquePenalty ?? 1.25;
  const mergeCollinear = opts.mergeCollinear ?? true;

  const activeDemands = demands.filter(d => !d.coveredByStreet);
  const covList = evaluateFacadeCoverage(graph, activeDemands, w, opts);
  const covByDemand = new Map<string, FacadeCoverage>(covList.map(c => [c.demandId, c]));
  const edgeMap = new Map<number, FireEdge>(graph.edges.map(e => [e.id, e]));
  const nodeMap = new Map<number, FireNode>(graph.nodes.map(n => [n.id, n]));
  const fullAdj = buildAdjacency(graph.nodes, graph.edges);

  // 1) Greedy Set Cover: har bir talab-fasad uchun ≥ 80 % (yoki grafda erishiladigan maksimum) qoplam
  const requiredEdges = new Set<number>();
  const coveredSamples = new Map<string, Set<number>>();
  for (const c of covList) coveredSamples.set(c.demandId, new Set<number>());

  const demandTarget = (c: FacadeCoverage) => Math.min(minCov, c.ratio);
  const unsatisfied = () =>
    covList.filter(c => {
      const target = demandTarget(c);
      if (target <= 0) return false;
      const have = (coveredSamples.get(c.demandId)?.size ?? 0) / c.totalSamples;
      return have < target - 1e-6;
    });

  // Har bir qirraning qaysi talablarga hissa qoʻshishini indekslash
  const edgeToDemands = new Map<number, string[]>();
  for (const c of covList) {
    for (const eid of c.edgeIds) {
      const arr = edgeToDemands.get(eid) ?? [];
      arr.push(c.demandId);
      edgeToDemands.set(eid, arr);
    }
  }

  for (let guard = 0; guard < graph.edges.length; guard++) {
    const need = unsatisfied();
    if (!need.length) break;
    const needSet = new Set(need.map(c => c.demandId));

    let bestEdgeId = -1;
    let bestScore = 0;
    for (const e of graph.edges) {
      if (requiredEdges.has(e.id)) continue;
      const dIds = edgeToDemands.get(e.id);
      if (!dIds) continue;
      let gain = 0;
      let multiBonus = 0;
      for (const did of dIds) {
        if (!needSet.has(did)) continue;
        const c = covByDemand.get(did)!;
        const already = coveredSamples.get(did)!;
        let newly = 0;
        for (const sIdx of c.edgeHits[e.id] ?? []) {
          if (!already.has(sIdx)) newly++;
        }
        if (newly > 0) {
          gain += newly / c.totalSamples;
          multiBonus++;
        }
      }
      if (gain <= 0) continue;
      // Ikkala tomonga xizmat qiluvchi umumiy oʻrta qirralarga katta ustunlik
      const score = (gain * (multiBonus >= 2 ? 1.5 : 1)) / (e.len + 2);
      if (score > bestScore) {
        bestScore = score;
        bestEdgeId = e.id;
      }
    }
    if (bestEdgeId < 0) break;
    requiredEdges.add(bestEdgeId);
    for (const did of edgeToDemands.get(bestEdgeId) ?? []) {
      const c = covByDemand.get(did)!;
      const set = coveredSamples.get(did)!;
      for (const sIdx of c.edgeHits[bestEdgeId] ?? []) set.add(sIdx);
    }
  }

  // 2) Koʻchaga ogʻiz tanlash: faqat koʻcha bor tomon ('neighbor' qatʼiy taqiqlangan), qarama-qarshi afzal
  const forbiddenMouths = new Set<number>(
    graph.nodes.filter(n => n.kind === 'mouth' && n.streetClass === 'neighbor').map(n => n.id),
  );
  const validMouths = graph.nodes.filter(n => n.kind === 'mouth' && n.streetClass !== 'neighbor');
  const projMouths = validMouths.filter(n => n.streetClass === 'project');
  const mouthPoolAll = projMouths.length >= maxMouths ? projMouths : validMouths;

  // Majburiy qirralar tugunlaridan ogʻizlargacha graf masofasi
  const reqNodeSet = new Set<number>();
  for (const eid of requiredEdges) {
    const e = edgeMap.get(eid)!;
    reqNodeSet.add(e.u);
    reqNodeSet.add(e.v);
  }
  const baseWeight = (e: FireEdge) => e.len * (e.snapped ? 1 : obliquePenalty);
  const distFromReq = reqNodeSet.size
    ? dijkstraFromSet(reqNodeSet, fullAdj, baseWeight, forbiddenMouths).distMap
    : new Map<number, number>();

  // Agar majburiy qirralar boʻlsa, ularga yetib boradigan ogʻizlarni ustuvor qilish
  const reachablePool = reqNodeSet.size
    ? mouthPoolAll.filter(m => distFromReq.has(m.id))
    : mouthPoolAll;
  const mouthPool = reachablePool.length ? reachablePool : mouthPoolAll;

  let keepMouthIds: number[] = [];
  if (mouthPool.length <= maxMouths) {
    keepMouthIds = mouthPool.map(m => m.id);
  } else if (maxMouths === 2) {
    let bestPair: [number, number] = [mouthPool[0].id, mouthPool[1].id];
    let bestScore = -Infinity;
    for (let i = 0; i < mouthPool.length; i++) {
      for (let j = i + 1; j < mouthPool.length; j++) {
        const a = mouthPool[i], b = mouthPool[j];
        const na = a.mouthNormal ?? [1, 0], nb = b.mouthNormal ?? [-1, 0];
        const ndot = dot(na, nb);
        const oppBonus = ndot < -0.5 ? 120 : Math.abs(ndot) < 0.5 ? 50 : 0;
        const projBonus = (a.streetClass === 'project' ? 80 : 0) + (b.streetClass === 'project' ? 80 : 0);
        const sep = dist(a.p, b.p);
        const symPenalty = 0.4 * (edgeOffsetFromMid(a.p, block) + edgeOffsetFromMid(b.p, block));
        const edgeBonus = 0.2 * ((a.edgeLen ?? 0) + (b.edgeLen ?? 0));
        const vergePenalty = 0.6 * ((a.carriageDist ?? 0) + (b.carriageDist ?? 0));
        const connPenalty = 0.3 * ((distFromReq.get(a.id) ?? 0) + (distFromReq.get(b.id) ?? 0));
        const score = oppBonus + projBonus + 0.5 * sep + edgeBonus - symPenalty - vergePenalty - connPenalty;
        if (score > bestScore + 1e-6) {
          bestScore = score;
          bestPair = [a.id, b.id];
        }
      }
    }
    keepMouthIds = bestPair;
  } else {
    // maxMouths !== 2 holati uchun masofa va loyiha koʻchasi boʻyicha saralash
    keepMouthIds = [...mouthPool]
      .sort((a, b) => {
        const sa = (a.streetClass === 'project' ? 100 : 0) - (distFromReq.get(a.id) ?? 0);
        const sb = (b.streetClass === 'project' ? 100 : 0) - (distFromReq.get(b.id) ?? 0);
        return sb - sa;
      })
      .slice(0, maxMouths)
      .map(m => m.id);
  }
  const keepMouthSet = new Set<number>(keepMouthIds);

  // 3) Steiner taxminiy ulash: majburiy qirralar + tanlangan ogʻizlarni minimal qisqa yoʻllar bilan ulash
  const selectedEdges = new Set<number>(requiredEdges);
  const terminalNodes = new Set<number>([...reqNodeSet, ...keepMouthIds]);

  // Agar birorta ham talab-fasad boʻlmasa, faqat tanlangan ogʻizlar orasidagi eng qisqa yoʻl
  const steinerCost = (e: FireEdge) => (selectedEdges.has(e.id) ? 0 : baseWeight(e));
  const nonKeepMouths = new Set<number>(
    graph.nodes.filter(n => n.kind === 'mouth' && !keepMouthSet.has(n.id)).map(n => n.id),
  );

  for (let guard = 0; guard < terminalNodes.size + 5; guard++) {
    const curEdges = [...selectedEdges].map(id => edgeMap.get(id)!);
    const activeNodes = new Set<number>(terminalNodes);
    for (const e of curEdges) {
      activeNodes.add(e.u);
      activeNodes.add(e.v);
    }
    const comps = findComponents(activeNodes, curEdges);
    if (comps.length <= 1) break;

    // Har komponent juftligi orasidagi eng qisqa yoʻlni topib, eng yaqin ikkisini ulaymiz (Kruskal/Prim metrik yopish)
    let bestPath: FireEdge[] | null = null;
    let bestCost = Infinity;
    for (let i = 0; i < comps.length; i++) {
      const src = comps[i];
      const { distMap, prev } = dijkstraFromSet(src, fullAdj, steinerCost, nonKeepMouths);
      for (let j = i + 1; j < comps.length; j++) {
        for (const target of comps[j]) {
          const d = distMap.get(target);
          if (d === undefined || d >= bestCost) continue;
          // Yoʻlni tiklash
          const path: FireEdge[] = [];
          let cur = target;
          let valid = true;
          while (!src.has(cur)) {
            const step = prev.get(cur);
            if (!step) {
              valid = false;
              break;
            }
            path.push(step.edge);
            cur = step.from;
          }
          if (valid) {
            bestCost = d;
            bestPath = path;
          }
        }
      }
    }

    if (!bestPath) break; // Grafning oʻzi uzilgan — ulab boʻlmadi
    for (const e of bestPath) selectedEdges.add(e.id);
  }

  // 4) Leaf pruning: boshi berk keraksiz dumlarni rekursiv kesish
  const subEdges = new Map<number, FireEdge>();
  for (const eid of selectedEdges) subEdges.set(eid, edgeMap.get(eid)!);

  const canDropEdge = (eid: number): boolean => {
    const affected = edgeToDemands.get(eid);
    if (!affected || !affected.length) return true;
    for (const did of affected) {
      const c = covByDemand.get(did)!;
      const target = demandTarget(c);
      if (target <= 0) continue;
      // Qolgan qirralar ushbu talabni yetarli qoplaydimi?
      const covered = new Set<number>();
      for (const oeId of subEdges.keys()) {
        if (oeId === eid) continue;
        for (const sIdx of c.edgeHits[oeId] ?? []) covered.add(sIdx);
      }
      if (covered.size / c.totalSamples < target - 1e-6) return false;
    }
    return true;
  };

  for (let changed = true, guard = 0; changed && guard < 500; guard++) {
    changed = false;
    const inc = new Map<number, FireEdge[]>();
    for (const e of subEdges.values()) {
      inc.set(e.u, [...(inc.get(e.u) ?? []), e]);
      inc.set(e.v, [...(inc.get(e.v) ?? []), e]);
    }
    for (const [nid, list] of inc) {
      if (list.length !== 1) continue;
      if (keepMouthSet.has(nid)) continue;
      const e = list[0];
      if (!canDropEdge(e.id)) continue;
      subEdges.delete(e.id);
      changed = true;
      break;
    }
  }

  // Natija grafini yigʻish
  const outNodesMap = new Map<number, FireNode>();
  for (const e of subEdges.values()) {
    for (const nid of [e.u, e.v]) {
      if (!outNodesMap.has(nid)) {
        const orig = nodeMap.get(nid)!;
        outNodesMap.set(nid, { ...orig });
      }
    }
  }
  const outEdgesList: FireEdge[] = [...subEdges.values()].map(e => ({
    ...e,
    serves: [...(edgeToDemands.get(e.id) ?? [])],
  }));

  // 5) Kollinear 2-darajali (ogʻiz boʻlmagan) oraliq tugunlarni toza bitta qirraga birlashtirish
  let finalNodes = [...outNodesMap.values()];
  let finalEdges = outEdgesList;
  if (mergeCollinear) {
    const merged = mergeCollinearDegree2(finalNodes, finalEdges, keepMouthSet, graph.axis);
    finalNodes = merged.nodes;
    finalEdges = merged.edges;
  }

  // Tugun turlarini yangilash (faqat tanlangan ogʻizlar 'mouth', qolgan deg===1 → 'dead')
  const finalDeg = new Map<number, number>();
  for (const n of finalNodes) finalDeg.set(n.id, 0);
  for (const e of finalEdges) {
    finalDeg.set(e.u, (finalDeg.get(e.u) ?? 0) + 1);
    finalDeg.set(e.v, (finalDeg.get(e.v) ?? 0) + 1);
  }
  for (const n of finalNodes) {
    if (keepMouthSet.has(n.id)) {
      n.kind = 'mouth';
    } else {
      const d = finalDeg.get(n.id) ?? 0;
      n.kind = d <= 1 ? 'dead' : d === 2 ? 'corner' : 'junction';
      delete n.streetClass;
      delete n.mouthNormal;
      delete n.carriageDist;
    }
  }

  return reindexGraph(finalNodes, finalEdges, graph.axis);
}

/** Kollinear 2-darajali (ogʻiz boʻlmagan) tugunlarni birlashtirish */
function mergeCollinearDegree2(
  nodesIn: FireNode[],
  edgesIn: FireEdge[],
  keepMouthSet: Set<number>,
  axis: XY,
): { nodes: FireNode[]; edges: FireEdge[] } {
  const nodes = new Map<number, FireNode>(nodesIn.map(n => [n.id, n]));
  const edges = new Map<number, FireEdge>(edgesIn.map(e => [e.id, e]));
  let nextEdgeId = Math.max(0, ...edgesIn.map(e => e.id)) + 1;

  for (let changed = true, guard = 0; changed && guard < 400; guard++) {
    changed = false;
    const inc = new Map<number, FireEdge[]>();
    for (const e of edges.values()) {
      inc.set(e.u, [...(inc.get(e.u) ?? []), e]);
      inc.set(e.v, [...(inc.get(e.v) ?? []), e]);
    }
    for (const [nid, list] of inc) {
      if (list.length !== 2 || keepMouthSet.has(nid)) continue;
      const [e1, e2] = list;
      const n1 = e1.u === nid ? e1.v : e1.u;
      const n2 = e2.u === nid ? e2.v : e2.u;
      if (n1 === n2) continue;
      // Parallel dublikat qirra yaratmaslik
      const dup = [...edges.values()].some(
        e => e.id !== e1.id && e.id !== e2.id && ((e.u === n1 && e.v === n2) || (e.u === n2 && e.v === n1)),
      );
      if (dup) continue;
      const p0 = nodes.get(nid)!.p, p1 = nodes.get(n1)!.p, p2 = nodes.get(n2)!.p;
      const d1 = unit([p0[0] - p1[0], p0[1] - p1[1]]);
      const d2 = unit([p2[0] - p0[0], p2[1] - p0[1]]);
      // Kollinear: yoʻnalish farqi <= 2°
      if (dot(d1, d2) < Math.cos(2 * DEG)) continue;

      edges.delete(e1.id);
      edges.delete(e2.id);
      nodes.delete(nid);
      const len = dist(p1, p2);
      const dev = axisDeviationDeg([p2[0] - p1[0], p2[1] - p1[1]], axis);
      const serves = [...new Set([...e1.serves, ...e2.serves])];
      edges.set(nextEdgeId, {
        id: nextEdgeId,
        u: n1,
        v: n2,
        len,
        serves,
        snapped: dev <= 5.5,
      });
      nextEdgeId++;
      changed = true;
      break;
    }
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()] };
}

/** Tugun va qirra ID larini 0..N-1 tartibga keltirish */
function reindexGraph(nodes: FireNode[], edges: FireEdge[], axis: XY): FireGraph {
  const idMap = new Map<number, number>();
  const outNodes = nodes.map((n, i) => {
    idMap.set(n.id, i);
    return { ...n, id: i };
  });
  const outEdges = edges.map((e, i) => ({
    ...e,
    id: i,
    u: idMap.get(e.u)!,
    v: idMap.get(e.v)!,
  }));
  return { nodes: outNodes, edges: outEdges, axis };
}

/**
 * (d) Sifat oʻlchovi:
 * ogʻizlar soni, qoʻshni ogʻizlar, boshi berk uchlar, bogʻliq qismlar soni,
 * qoplanmagan fasadlar, < 6 m maysa tasmalari, qiya kesmalar ulushi.
 */
export function measureFireGraphQuality(
  graph: FireGraph,
  demands: FacadeDemand[],
  w: number,
  opts: QualityOpts = {},
): FireGraphQuality {
  const minGreenWidth = opts.minGreenWidth ?? 6;
  const obliqueDeg = opts.obliqueDeg ?? 5;
  const requireMouthReach = opts.requireMouthReach ?? true;
  const nodeMap = new Map<number, FireNode>(graph.nodes.map(n => [n.id, n]));

  const deg = new Map<number, number>();
  for (const n of graph.nodes) deg.set(n.id, 0);
  for (const e of graph.edges) {
    deg.set(e.u, (deg.get(e.u) ?? 0) + 1);
    deg.set(e.v, (deg.get(e.v) ?? 0) + 1);
  }

  const activeNodes = graph.nodes.filter(n => (deg.get(n.id) ?? 0) > 0);
  const mouthNodes = activeNodes.filter(n => n.kind === 'mouth');
  const mouthCount = mouthNodes.length;
  const neighborMouthCount = mouthNodes.filter(n => n.streetClass === 'neighbor').length;
  const deadEndCount = activeNodes.filter(n => n.kind !== 'mouth' && (deg.get(n.id) ?? 0) === 1).length;

  const comps = graph.edges.length ? findComponents(activeNodes.map(n => n.id), graph.edges) : [];
  const connectedComponents = comps.length;

  // Fasad qoplami: agar ogʻizlar bor boʻlsa, faqat koʻchaga ulangan komponentlar qirralari hisoblanadi
  const activeDemands = demands.filter(d => !d.coveredByStreet);
  let evalGraph = graph;
  if (requireMouthReach && mouthCount > 0) {
    const validMouthIds = new Set(mouthNodes.filter(n => n.streetClass !== 'neighbor').map(n => n.id));
    const goodNodes = new Set<number>();
    for (const c of comps) {
      if ([...c].some(id => validMouthIds.has(id))) {
        for (const id of c) goodNodes.add(id);
      }
    }
    evalGraph = {
      ...graph,
      edges: graph.edges.filter(e => goodNodes.has(e.u) && goodNodes.has(e.v)),
    };
  }
  const cov = evaluateFacadeCoverage(evalGraph, activeDemands, w, opts);
  const uncoveredFacades = cov.filter(c => !c.covered).length;
  const avgFacadeCoverage = cov.length ? cov.reduce((s, c) => s + c.ratio, 0) / cov.length : 1;

  // < 6 m maysa tasmalari: kollinear davomiy oʻqlarni yigʻib, parallel yoʻlaklar orasidagi toza maysa enini (markazlar orasi − w) tekshirish
  let narrowGreenStrips = 0;
  const sinPar = Math.sin(10 * DEG);
  const axes = mergeParallelSegments(graphToSegments(graph), { maxDist: 0.25, angleDeg: 2, collinearGap: 0.2 });
  for (let i = 0; i < axes.length; i++) {
    const [a1, b1] = axes[i];
    const u1 = segDir([a1, b1]), n1 = perp(u1);
    const l1 = segLen(axes[i]);
    for (let j = i + 1; j < axes.length; j++) {
      const [a2, b2] = axes[j];
      const u2 = segDir([a2, b2]);
      if (Math.abs(cross2(u1, u2)) > sinPar) continue;
      const proj = (p: XY) => (p[0] - a1[0]) * u1[0] + (p[1] - a1[1]) * u1[1];
      const off = (p: XY) => (p[0] - a1[0]) * n1[0] + (p[1] - a1[1]) * n1[1];
      const p0 = Math.min(proj(a2), proj(b2)), p1 = Math.max(proj(a2), proj(b2));
      const overlap = Math.min(l1, p1) - Math.max(0, p0);
      if (overlap < 4) continue;
      const centerDist = Math.abs((off(a2) + off(b2)) / 2);
      const greenWidth = centerDist - w;
      if (greenWidth > 0.2 && greenWidth < minGreenWidth - 1e-6) {
        narrowGreenStrips++;
      }
    }
  }

  // Qiya kesmalar ulushi (uzunlik boʻyicha)
  let totalLength = 0;
  let obliqueLength = 0;
  for (const e of graph.edges) {
    const pu = nodeMap.get(e.u)!.p, pv = nodeMap.get(e.v)!.p;
    totalLength += e.len;
    const dev = axisDeviationDeg([pv[0] - pu[0], pv[1] - pu[1]], graph.axis);
    if (dev > obliqueDeg + 1e-6) obliqueLength += e.len;
  }
  const obliqueShare = totalLength > EPS ? obliqueLength / totalLength : 0;

  return {
    mouthCount,
    neighborMouthCount,
    deadEndCount,
    connectedComponents,
    uncoveredFacades,
    avgFacadeCoverage,
    narrowGreenStrips,
    obliqueShare,
    totalLength,
  };
}

/** Graf qirralarini kesmalar roʻyxatiga aylantirish */
export function graphToSegments(graph: FireGraph): Seg[] {
  const nodeMap = new Map<number, FireNode>(graph.nodes.map(n => [n.id, n]));
  return graph.edges
    .map(e => {
      const u = nodeMap.get(e.u), v = nodeMap.get(e.v);
      return u && v ? ([u.p, v.p] as Seg) : null;
    })
    .filter((s): s is Seg => s !== null);
}
