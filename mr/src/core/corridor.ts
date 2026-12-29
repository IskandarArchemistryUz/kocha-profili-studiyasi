/** Koʻcha koridorlari. Reja va sahna bir xil yopiq koʻpburchaklardan foydalanadi. */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { XY } from './geo';

export const close = (r: XY[]): [number, number][] => [...r, r[0]].map(p => [p[0], p[1]]);
export const open = (r: [number, number][]): XY[] => r.slice(0, -1).map(p => [p[0], p[1]] as XY);

/** Siniq chiziq atrofidagi koridor (segment toʻrtburchaklari + boʻgʻinlarda doira), toʻgʻri uchlar */
export function corridor(axis: XY[], half: number): MultiPolygon {
  // burchaklari kesishgan (miter) yaxlit koʻpburchak — qizil chiziqlar toʻgʻri burchakli; oʻz-oʻzini kessa polygon-clipping normallashtiradi
  if (axis.length >= 2) {
    try {
      const L = offsetLine(axis, half), Rr = offsetLine(axis, -half).reverse();
      const ring = [...L, ...Rr]; if (ring.length >= 3) { const u = polygonClipping.union([close(ring)]); if (u.length) return u; }
    } catch { /* zaxira: toʻrtburchak + doira */ }
  }
  const parts: Polygon[] = [];
  for (let i = 1; i < axis.length; i++) {
    const a = axis[i - 1], b = axis[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.01) continue;
    const nx = -dy / L * half, ny = dx / L * half;
    parts.push([close([[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]])]);
    // boʻgʻin doirasi: uchlari toʻrtburchak burchaklari bilan ustma-ust tushmasin (polygon-clipping aniqligi uchun)
    if (i < axis.length - 1) { const c: XY[] = []; for (let k = 0; k < 24; k++) { const t = (k + 0.37) / 24 * Math.PI * 2; c.push([b[0] + Math.cos(t) * half * 1.003, b[1] + Math.sin(t) * half * 1.003]); } parts.push([close(c)]); }
  }
  if (!parts.length) return [];
  return safeUnion(parts);
}

/** Qizil chiziq: oʻqdan ±d siljigan siniq chiziq (boʻgʻinlarda burchak kesishmasi, oʻtkir burchakda cheklangan) */
export function offsetLine(axis: XY[], d: number): XY[] {
  const n = axis.length, out: XY[] = [];
  const nrm = (a: XY, b: XY): XY => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [-dy / L, dx / L]; };
  for (let i = 0; i < n; i++) {
    const n0 = i > 0 ? nrm(axis[i - 1], axis[i]) : null, n1 = i < n - 1 ? nrm(axis[i], axis[i + 1]) : null;
    let m: XY = n0 && n1 ? [n0[0] + n1[0], n0[1] + n1[1]] : (n0 ?? n1)!;
    const ml = Math.hypot(m[0], m[1]) || 1; m = [m[0] / ml, m[1] / ml];
    const cos = n0 && n1 ? Math.max(0.35, m[0] * n0[0] + m[1] * n0[1]) : 1;
    out.push([axis[i][0] + m[0] * d / cos, axis[i][1] + m[1] * d / cos]);
  }
  return out;
}

/** Koʻchalar koridorlari birlashmasining konturlari (qizil chiziqlar): chorrahada kesishmaydi, T-ulanishda uzilib ulanadi */
export function corridorOutlines(list: { axis: XY[]; half: number }[], cutters: { axis: XY[]; half: number }[] = [], extra: XY[][] = []): XY[][] {
  return cutCorridors(corridorUnion(list, extra), cutters).flatMap(p => p.map(open)).filter(r => r.length >= 3);
}

export function corridorUnion(list: { axis: XY[]; half: number }[], extra: XY[][]): MultiPolygon {
  const corr = [...list.map(s => corridor(s.axis, s.half)), ...extra.filter(r => r.length >= 3).map(r => [[close(r)]] as MultiPolygon)].filter(m => m.length);
  return corr.length ? safeUnion(corr) : [];
}

/** Mavjud yoʻlning yumaloq uchi sahnada ham, kesishda ham bir xil. */
const unitDisc = (n: number) => Array.from({ length: n }, (_, i): XY => {
  const a = i / n * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)];
});
const smallDisc = unitDisc(10), largeDisc = unitDisc(16);
export const discRing = (c: XY, r: number): XY[] =>
  (r > 5 ? largeDisc : smallDisc).map(([x,y]) => [c[0] + x * r, c[1] + y * r]);

function subtract(u: MultiPolygon, cut: MultiPolygon[]): MultiPolygon {
  if (!cut.length) return u;
  try { return polygonClipping.difference(u, ...cut); }
  catch { try { return polygonClipping.difference(u, safeUnion(cut)); } catch { return u; } }
}

export function cutCorridors(u: MultiPolygon, cutters: { axis: XY[]; half: number }[]): MultiPolygon {
  if (!u.length || !cutters.length) return u;
  // Avval yoʻl tanalarini kesamiz. Tutashuvda bir necha OSM yoʻli tugasa,
  // toʻgʻri uchlar orasida qolgan trotuar asfaltning yumaloq uchini yopadi.
  u = subtract(u, cutters.map(c => corridor(c.axis, c.half)).filter(m => m.length));
  if (!u.length) return u;
  const boxes = u.map(([outer]) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x,y] of outer) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    return { x0, y0, x1, y1 };
  });
  // Faqat qolgan maydonlarga yetadigan doiralarni kesamiz, har birini bir marta.
  const ends = new Set<string>(), cut: MultiPolygon[] = [];
  for (const { axis, half } of cutters) {
    if (axis.length < 2) continue;
    for (const p of [axis[0], axis[axis.length - 1]]) {
      if (!boxes.some(b => p[0] > b.x0 - half && p[0] < b.x1 + half && p[1] > b.y0 - half && p[1] < b.y1 + half)) continue;
      const id = `${p[0]},${p[1]},${half}`;
      if (ends.has(id)) continue;
      ends.add(id);
      cut.push([[close(discRing(p, half))]]);
    }
  }
  return subtract(u, cut);
}

/** Birlashtirish; aniqlik xatosida — bittadan qoʻshib, muammoli boʻlakni biroz kattalashtirib qayta */
export function safeUnion(parts: (Polygon | MultiPolygon)[]): MultiPolygon {
  try { return polygonClipping.union(parts[0] as Polygon, ...(parts.slice(1) as Polygon[])); }
  catch {
    let acc: MultiPolygon = [];
    for (const p of parts) {
      try { acc = acc.length ? polygonClipping.union(acc, p as Polygon) : polygonClipping.union(p as Polygon); }
      catch { try { acc = acc.length ? polygonClipping.union(acc, jitter(p)) : jitter(p); } catch { /* boʻlak tashlab ketildi */ } }
    }
    return acc;
  }
}
const jr = (r: [number, number][]) => r.map(([x, y]) => [x + 1e-4 * Math.sin(y * 7), y + 1e-4 * Math.cos(x * 7)] as [number, number]);
export const jitter = (p: Polygon | MultiPolygon): MultiPolygon => typeof (p as Polygon)[0][0][0] === 'number' ? [(p as Polygon).map(jr)] : (p as MultiPolygon).map(q => q.map(jr));
