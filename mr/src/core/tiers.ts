/**
 * Qavatlar boʻyicha cheginish (terrasa): «f-qavatdan yuqorisi d m ichkariga» — barcha tomondan yoki bitta devordan.
 * Har cheginish oldingisining ustiga qoʻshiladi. Natija — qavat oraliqlari va ularning dogʻi.
 */
import { area, signedArea, type XY } from './geo';
import type { Building } from './doc';
import { bkMaydon } from './bkshakl';
import polygonClipping, { type Polygon, type MultiPolygon } from 'polygon-clipping';

/** inset > 0 — ichkariga (terrasa), < 0 — tashqariga (konsol) */
export interface Tier { from: number; inset: number; edge?: number; chain?: boolean; /** 11.12: qoʻshimcha past devorlar (shu inset bilan) — burchak (L) seksiya, ikki devordan pogʻona */ ex?: number[] }
/* 10.12 (prototip, qiya kesilgan hajm — core/slant.ts): chain — cheginish oldingi pogʻonaning oʻsha devoridan (edge) davom etadi;
   chain boʻlmasa avvalgidek: edge faqat birinchi pogʻonada, keyingilari — barcha tomondan. */
export interface TierPart { f0: number; f1: number; ring: XY[] }

const ccw = (r: XY[]) => (signedArea(r) < 0 ? [...r].reverse() : r);
const inter = (p1: XY, d1: XY, p2: XY, d2: XY): XY | null => { const den = d1[0] * d2[1] - d1[1] * d2[0]; if (Math.abs(den) < 1e-9) return null; const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den; return [p1[0] + d1[0] * t, p1[1] + d1[1] * t]; };

/** Qirralarni ichkariga siljitish: d[k] — k-qirra uchun masofa (CCW halqa) */
export function offsetEdges(r0: XY[], d: number[], grow = false): XY[] | null {
  const r = r0, n = r.length, lines: { p: XY; v: XY }[] = [];
  for (let k = 0; k < n; k++) {
    const a = r[k], b = r[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, v: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nIn: XY = [-v[1], v[0]];
    lines.push({ p: [a[0] + nIn[0] * d[k], a[1] + nIn[1] * d[k]], v });
  }
  const out: XY[] = [];
  for (let k = 0; k < n; k++) { const A = lines[(k - 1 + n) % n], B = lines[k]; const q = inter(A.p, A.v, B.p, B.v); out.push(q ?? B.p); }
  if (signedArea(out) <= 1 || (!grow && area(out) > area(r) + 1e-6)) return null;
  // oʻz-oʻzini kesib oʻtmasin: har qirra yoʻnalishi saqlansin
  for (let k = 0; k < n; k++) { const a = out[k], b = out[(k + 1) % n], o = lines[k].v; if ((b[0] - a[0]) * o[0] + (b[1] - a[1]) * o[1] <= 0) return null; }
  return out;
}

/** Qisqa qirralar (< minEdge) va bir chiziqdagi uchlarni olib tashlash — terrasa konturi tekis boʻlsin */
export function cleanRing(r0: XY[], minEdge = 0.6): XY[] {
  let r = r0.slice();
  for (let g = 0; g < 60 && r.length > 3; g++) {
    let done = true;
    for (let k = 0; k < r.length; k++) {
      const a = r[(k - 1 + r.length) % r.length], b = r[k], c = r[(k + 1) % r.length];
      const L = Math.hypot(c[0] - b[0], c[1] - b[1]), cr = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      if (L < minEdge) { r.splice(k, 1, [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]); r.splice((k + 1) % r.length, 1); done = false; break; }
      if (cr < 0.05 * Math.max(1, Math.hypot(c[0] - a[0], c[1] - a[1]))) { r.splice(k, 1); done = false; break; }
    }
    if (done) break;
  }
  return r;
}

/** Barcha tomondan cheginish — koʻpburchakdan qirra koridorlarini ayirish (botiq shakllarda ham toza, tikanlarsiz) */
function insetAll(c: XY[], d: number, minArea = 20): XY[] | null {
  const n = c.length, poly: Polygon = [[...c, c[0]].map(p => [p[0], p[1]] as [number, number])];
  const cors: Polygon[] = [];
  for (let k = 0; k < n; k++) {
    const a = c[k], b = c[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy * d, ny = ux * d, ex = ux * Math.abs(d), ey = uy * Math.abs(d);
    // qirra atrofida d kenglikdagi tasma, uchlarda d ga uzaytirilgan (burchaklar ham qirqilsin; konsolda esa toʻlsin — 22.12: qisqarib, burchakda kertik qolardi)
    cors.push([[[a[0] - ex + nx, a[1] - ey + ny], [b[0] + ex + nx, b[1] + ey + ny], [b[0] + ex - nx, b[1] + ey - ny], [a[0] - ex - nx, a[1] - ey - ny], [a[0] - ex + nx, a[1] - ey + ny]]]);
  }
  let res: MultiPolygon;
  try { res = d > 0 ? polygonClipping.difference(poly, ...cors) : polygonClipping.union(poly, ...cors); } catch { return null; }
  let best: XY[] | null = null, ba = 0;
  for (const pp of res) { const ring = pp[0].slice(0, -1).map(q => [q[0], q[1]] as XY), ar = Math.abs(signedArea(ring)); if (ar > ba) { ba = ar; best = ring; } }
  if (!best || ba < minArea) return null;
  const out = cleanRing(signedArea(best) < 0 ? best.reverse() : best);
  return out.length >= 3 ? out : null;
}

export function insetRing(r: XY[], d: number, edge?: number, minArea = 20, ex: number[] = []): XY[] | null {
  const c = ccw(r), flip = c !== r, n = c.length;
  if (edge == null) return insetAll(c, d, minArea);
  const mp = (k: number) => flip ? (n - 2 - k + n) % n : k;   // teskari tartibda qirra raqami
  const E = new Set([edge, ...ex].map(mp));
  const out = offsetEdges(c, c.map((_, k) => (E.has(k) ? d : 0)), d < 0);
  return out ? cleanRing(out, 0.3) : null;
}

export function tierParts(r: XY[], floors: number, tiers: Tier[] = []): TierPart[] {
  const list = [...tiers].filter(t => t.from >= 2 && t.from <= floors && t.inset !== 0).sort((a, b) => a.from - b.from);
  const out: TierPart[] = []; let cur = r, f = 0, line: [XY, XY] | null = null, lines2: [XY, XY][] = [];
  const lineOf = (c: XY[], k: number): [XY, XY] => { const n = c.length; return signedArea(c) >= 0 ? [c[k], c[(k + 1) % n]] : [c[(k + 1) % n], c[k]]; };
  for (const t of list) {
    let e = cur === r ? t.edge : undefined, ex = cur === r ? t.ex ?? [] : [];
    if (cur !== r && t.chain && line) { e = matchEdge(cur, line); ex = lines2.map(l => matchEdge(cur, l)).filter((k): k is number => k != null); }
    const next = insetRing(cur, t.inset, e, 20, ex); if (!next) continue;
    if (e != null) { line = lineOf(cur, e); lines2 = ex.map(k => lineOf(cur, k)); }
    if (t.from - 1 > f) out.push({ f0: f, f1: t.from - 1, ring: cur });
    f = Math.max(f, t.from - 1); cur = next;
  }
  if (floors > f) out.push({ f0: f, f1: floors, ring: cur });
  return out;
}

/** chain: oldingi siljitilgan devorga parallel va eng yaqin qirra (cur — CCW boʻlishi mumkin, insetRing raqamni oʻzi moslaydi) */
function matchEdge(cur: XY[], line: [XY, XY]): number | undefined {
  const [a, b] = line, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, ccwC = signedArea(cur) >= 0, n = cur.length;
  let best: number | undefined, bd = Infinity;
  for (let k = 0; k < n; k++) {
    const p = ccwC ? cur[k] : cur[(k + 1) % n], q = ccwC ? cur[(k + 1) % n] : cur[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    if (((q[0] - p[0]) * ux + (q[1] - p[1]) * uy) / l < 0.995) continue;
    const m: XY = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], dist = Math.abs((m[0] - a[0]) * -uy + (m[1] - a[1]) * ux);
    if (dist < bd) { bd = dist; best = k; }
  }
  return best;
}

/** Qavatlar maydoni (cheginishlar hisobga olingan) */
export function tieredGfa(r: XY[], floors: number, tiers?: Tier[]): number {
  return tierParts(r, floors, tiers).reduce((t, p) => t + area(p.ring) * (p.f1 - p.f0), 0);
}

/** Binoning yer usti maydoni (antresolsiz), m²: cheginishlari bilan; 24.12 — Binokorda tahrirlangan boʻlsa, oʻsha yerdagi qavat konturlaridan */
export const binoMaydoni = (b: Building, r: XY[]): number => bkMaydon(b, r) ?? (b.tiers?.length ? tieredGfa(r, b.floors, b.tiers) : area(r) * b.floors);

/** Bitta devorni normal boʻyicha siljitish (itarish/tortish): + tashqariga */
export function pushEdge(r: XY[], edge: number, d: number): XY[] | null {
  const n = r.length, sgn = signedArea(r) >= 0 ? 1 : -1;
  const out = offsetEdges(sgn > 0 ? r : [...r].reverse(), (sgn > 0 ? r : [...r].reverse()).map((_, k) => (k === (sgn > 0 ? edge : (n - 2 - edge + n) % n) ? -d : 0)), true);
  if (!out) return null;
  return sgn > 0 ? out : [...out].reverse();
}
