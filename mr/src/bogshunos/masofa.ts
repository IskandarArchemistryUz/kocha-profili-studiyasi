/**
 * Bogʻshunos — aniq (vektor) masofalar (22.12.2026, egasi: «Hovlidagi besh xato»): uy devorigacha masofa va yongʻin yoʻlagi eni.
 * Hisob toʻri 3 m li: undan olingan masofa ± 2 m xato beradi, meʼyor (5, 10, 25 m) esa devorning oʻzidan oʻlchanadi.
 * Toʻr — tez dastlabki saralash uchun, hukm — shu yerdagi masofa boʻyicha.
 */
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import type { MPoly, Ring, XY } from './types';
import { distLine, distSeg, ptInPoly, ptInRing } from './grid';

/** nuqtadan halqagacha, m (ichida — 0) */
export function ringDist(p: XY, r: Ring): number { if (ptInRing(p, r)) return 0; let m = Infinity; for (let i = 0; i < r.length; i++) m = Math.min(m, distSeg(p, r[i], r[(i + 1) % r.length])); return m; }
/** nuqtadan koʻpburchaklargacha, m (ichida — 0; teshik ichi — tashqari) */
export function mpolyDist(p: XY, mp: MPoly): number { let m = Infinity; for (const pg of mp) { if (ptInPoly(p, pg)) return 0; for (const r of pg) for (let i = 0; i < r.length; i++) m = Math.min(m, distSeg(p, r[i], r[(i + 1) % r.length])); } return m; }
type Box = [number, number, number, number];
export const box = (r: XY[]): Box => { const b: Box = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of r) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; };
export const inBox = (p: XY, b: Box, d: number) => p[0] > b[0] - d && p[0] < b[2] + d && p[1] > b[1] - d && p[1] < b[3] + d;
/** koʻpburchaklargacha masofa, m; lim dan uzogʻi aniqlanmaydi (lim qaytadi) — katta bogʻda minglab nuqta × yuzlab uy tez tekshirilsin */
export function nearPoly(mp: MPoly): (p: XY, lim: number) => number { const B = mp.map(pg => ({ pg, b: box(pg[0]) })); return (p, lim) => { let m = lim; for (const { pg, b } of B) if (inBox(p, b, m)) m = Math.min(m, mpolyDist(p, [pg])); return m; }; }
/** yoʻlak chetigacha masofa, m (yoʻlak ustida — manfiy); lim dan uzogʻi aniqlanmaydi */
export function nearLine(L: { g: XY[]; w: number }[]): (p: XY, lim: number) => number { const B = L.map(l => ({ ...l, b: box(l.g) })); return (p, lim) => { let m = lim; for (const { g, w, b } of B) if (inBox(p, b, m + w / 2)) m = Math.min(m, distLine(p, g) - w / 2); return m; }; }
const cross = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const hit = (a: XY, b: XY, c: XY, d: XY) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
/** halqadan koʻpburchaklargacha eng kam masofa, m (ustma-ust tushsa — 0; koʻpburchak teshigi ichida turgan halqa — tashqarida) */
export function mpolyGap(r: Ring, mp: MPoly): number {
  let m = Infinity; const n = r.length;
  for (const pg of mp) {
    if (r.some(p => ptInPoly(p, pg)) || pg.some(h => h.some(p => ptInRing(p, r)))) return 0;
    for (const h of pg) for (let j = 0; j < h.length; j++) { const c = h[j], d = h[(j + 1) % h.length];
      for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; if (hit(a, b, c, d)) return 0; m = Math.min(m, distSeg(a, c, d), distSeg(c, a, b)); } }
  }
  return m;
}
/** halqadan siniq chiziqqacha eng kam masofa, m (chiziq halqadan oʻtsa yoki ichida boʻlsa — 0) */
export function lineGap(r: Ring, l: XY[]): number { let m = Infinity; const n = r.length; if (l.some(p => ptInRing(p, r))) return 0;
  for (let j = 1; j < l.length; j++) for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n], c = l[j - 1], d = l[j]; if (hit(a, b, c, d)) return 0; m = Math.min(m, distSeg(a, c, d), distSeg(c, a, b), distSeg(d, a, b)); }
  return m; }
/** siniq chiziqdagi eng yaqin nuqta */
export function nearestOn(p: XY, l: XY[]): XY { let q = l[0], m = Infinity; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1e-9))), c: XY = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < m) { m = d; q = c; } } return q; }
/** koʻpburchaklar chizigʻidagi eng yaqin nuqta */
export function nearestPt(p: XY, mp: MPoly): XY { let q = p, m = Infinity; for (const pg of mp) for (const r of pg) r.forEach((a, i) => { const b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1e-9))), c: XY = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < m) { m = d; q = c; } }); return q; }
/** a–b kesma koʻpburchaklar chizigʻini kesib oʻtadimi */
export const crosses = (a: XY, b: XY, mp: MPoly): boolean => mp.some(pg => pg.some(r => r.some((c, i) => hit(a, b, c, r[(i + 1) % r.length]))));
const close = (r: Ring): [number, number][] => [...r, r[0]].map(q => [q[0], q[1]]);
const open = (mp: MultiPolygon): MPoly => mp.map(pg => pg.map(r => r.slice(0, -1).map(q => [q[0], q[1]] as XY)));
const toMP = (mp: MPoly) => mp.map(pg => pg.map(close)) as unknown as MultiPolygon;
export const mpArea = (mp: MPoly): number => { const a = (r: Ring) => { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s) / 2; }; return mp.reduce((t, pg) => t + a(pg[0]) - pg.slice(1).reduce((u, h) => u + a(h), 0), 0); };
/** a dan b ayiriladi (b boʻsh boʻlsa — a oʻzi) */
export function minus(a: MPoly, b: MPoly): MPoly { if (!a.length || !b.length) return a; try { return open(polygonClipping.difference(toMP(a), toMP(b))); } catch { return a; } }
/** a ∩ b shakli */
export function kesishma(a: MPoly, b: MPoly): MPoly { if (!a.length || !b.length) return []; try { return open(polygonClipping.intersection(toMP(a), toMP(b))); } catch { return a; } }
/** koʻpburchaklar birlashmasi */
export function birlashma(a: MPoly): MPoly { if (a.length < 2) return a; try { return open(polygonClipping.union(...(a.map(pg => toMP([pg])) as [MultiPolygon, ...MultiPolygon[]]))); } catch { return a; } }
/** ustma-ust tushgan yuza, m² */
export function overlap(a: MPoly, b: MPoly): number { if (!a.length || !b.length) return 0; try { return mpArea(open(polygonClipping.intersection(toMP(a), toMP(b)))); } catch { return 0; } }
/**
 * Tasma (yoʻlak) eni, m: ≥ 3 m chetlardan har 1 m da ichkariga perpendikulyar nur, uzunlik boʻyicha mediana.
 * Mediana — ogʻiz, burilish va uchastka chegarasida kesilgan uchlar natijani buzmasin
 */
export function bandWidth(mp: MPoly): number {
  const W: number[] = [];
  for (const pg of mp) {
    const S = pg.flatMap(r => r.map((a, i) => [a, r[(i + 1) % r.length]] as [XY, XY]));
    pg.forEach((r, ri) => { let sg = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; sg += a[0] * b[1] - b[0] * a[1]; }
      r.forEach((a, i) => {
        const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 3) return;
        const s = (ri === 0) === (sg > 0) ? 1 : -1, n: XY = [-(b[1] - a[1]) / l * s, (b[0] - a[0]) / l * s];
        for (let q = 0.5; q < l; q++) { const o: XY = [a[0] + (b[0] - a[0]) * q / l + n[0] * 0.02, a[1] + (b[1] - a[1]) * q / l + n[1] * 0.02]; let best = Infinity;
          for (const [c, d] of S) { const ex = d[0] - c[0], ey = d[1] - c[1], den = n[0] * ey - n[1] * ex; if (Math.abs(den) < 1e-12) continue; const u = ((c[0] - o[0]) * ey - (c[1] - o[1]) * ex) / den, v = ((c[0] - o[0]) * n[1] - (c[1] - o[1]) * n[0]) / den; if (u > 0 && v >= 0 && v <= 1 && u < best) best = u; }
          if (Number.isFinite(best)) W.push(best + 0.02); } }); });
  }
  return W.length ? W.sort((x, y) => x - y)[W.length >> 1] : 0;
}
