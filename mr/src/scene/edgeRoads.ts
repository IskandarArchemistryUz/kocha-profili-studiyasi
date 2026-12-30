/** Mavjud koʻchalarning uchastka chetida koʻrinadigan qismi. Faqat chizma uchun:
 * OSM yuklanishi hisoblangan maydon yoki hujjatdagi chegarani oʻzgartirmaydi. */
import pc, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import { close, discRing, open, safeUnion } from '../core/corridor';
import { polyArea, type XY } from '../core/geo';
import { distToRings, insideRings } from './fog';
import { asTargets, clipLineToRings, KERB_W, OSM_CURB_R, osmFillets, type StreetIn } from './streets3d';

interface StreetEdges {
  mask: MultiPolygon;
  red: XY[][];
  walk: XY[][][];
  asphalt: XY[][][];
}

const mid = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const eps = 1e-5;
type Fillet = ReturnType<typeof osmFillets>[number];

/** Trotuar chetlari kesishmasi, soʻng shu burchakka urinuvchi yoy.
 * Eni ikki tomonda har xil boʻlsa, yoy markazi ham siljiydi. */
function walkCorner({ c, o, arc, R, swA, swB }: Fillet): XY[] {
  const a = Math.max(KERB_W, swA), b = Math.max(KERB_W, swB);
  const k = (R - Math.max(a, b)) / R;
  if (k <= 0) return [];
  const normal = (p: XY): XY => [(o[0] - p[0]) / R, (o[1] - p[1]) / R];
  const u = normal(arc[0]), v = normal(arc.at(-1)!);
  const det = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(det) < eps) return [];
  const x = c[0] + (a * v[1] - b * u[1]) / det, y = c[1] + (b * u[0] - a * v[0]) / det;
  // Yelpigʻich ikki tasmaga ham bir oz kirsin. Faqat qirralar bilan
  // tutashtirishda burilgan chizmada yaxlitlashdan juda ingichka teshik qoladi.
  return [c, ...arc.map(([px, py]): XY => [x + k * (px - c[0]), y + k * (py - c[1])])];
}

/** Faqat yoʻl va kvartal orasidagi qirralar. Uchastka va anklav konturini takrorlamaymiz. */
function exposed(ring: XY[], site: XY[][]): XY[][] {
  const draw = ring.slice(1).map((p, i) => distToRings(mid(ring[i], p), site) > eps);
  const start = draw.indexOf(false);
  if (start < 0) return [ring];
  const lines: XY[][] = [];
  for (let j = 1; j < draw.length; j++) {
    const i = (start + j) % draw.length;
    if (!draw[i]) continue;
    if (!draw[(i + draw.length - 1) % draw.length]) lines.push([ring[i]]);
    lines.at(-1)!.push(ring[i + 1]);
  }
  return lines;
}

/** Oʻq va uchastka qirralari ustma-ust tushganda hisob xatosi juda qisqa
 * boʻlakni ochiq qoldirishi mumkin. Bunda ikkala tomonni bir xil toʻrga keltiramiz. */
function cut(a: MultiPolygon, b: MultiPolygon, op = pc.intersection) {
  try { return op(a, b); }
  catch {
    const snap = (m: MultiPolygon): MultiPolygon => m.map(p => p.map(r =>
      r.map(([x,y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6])));
    return op(snap(a), snap(b));
  }
}

/** Har ikki metrda qoʻshilgan oraliq nuqtalar uchun takroriy doiralar kerak emas. */
function straightRuns(points: XY[]) {
  const out: XY[] = [];
  for (const c of points) {
    const a = out.at(-2), b = out.at(-1);
    if (a && b) {
      const x = b[0] - a[0], y = b[1] - a[1], u = c[0] - b[0], v = c[1] - b[1];
      if (x * u + y * v >= 0 && Math.abs(x * v - y * u) < eps * Math.hypot(x + u, y + v)) out.pop();
    }
    out.push(c);
  }
  return out;
}

export function streetEdges(site: XY[][], roads: StreetIn[]): StreetEdges {
  const none: StreetEdges = { mask: [], red: [], walk: [], asphalt: [] };
  if (!roads.length || !site[0] || site[0].length < 3) return none;
  const outer = [site[0]];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of site[0]) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const near = (a: XY, b: XY, d: number) => Math.max(a[0], b[0]) >= x0 - d && Math.min(a[0], b[0]) <= x1 + d &&
    Math.max(a[1], b[1]) >= y0 - d && Math.min(a[1], b[1]) <= y1 + d;
  const local = roads.filter(s => s.w > 0 && Number.isFinite(s.w) &&
    s.pts.some((b, i) => i && near(s.pts[i - 1], b, s.w / 2 + OSM_CURB_R)));
  if (!local.length) return none;
  const inside = (p: XY) => insideRings(p, outer) && distToRings(p, outer) > eps;
  const all: Polygon[] = [], pavement: Polygon[] = [];
  for (const { pts: points, w, sw } of asTargets(local)) {
    const pts = straightRuns(points);
    const half = w / 2, full = half + Math.max(sw, KERB_W);
    let last = -1;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      // Oʻqi uchastkani kesib oʻtgan boʻlak chorraha niqobiga kirmaydi.
      if (!near(a, b, full) || inside(a) || inside(b) ||
        clipLineToRings([a, b], outer).some(r => r.some((v, j) => j && inside(mid(r[j - 1], v))))) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      if (L < 0.01) continue;
      const band = (r: number, out: Polygon[]) => {
        const x = -dy / L * r, y = dx / L * r;
        out.push([close([[a[0]+x,a[1]+y], [b[0]+x,b[1]+y], [b[0]-x,b[1]-y], [a[0]-x,a[1]-y]])]);
        if (last === i - 1) out.push([close(discRing(a, r))]);
      };
      band(full, all); band(half, pavement);
      last = i;
    }
  }
  for (const f of osmFillets(local)) {
    if (!near(f.c, f.o, f.R) || inside(f.p)) continue;
    // Ikkala urinish nuqtasining oʻqdagi proyeksiyasi ham tashqarida boʻlsin.
    if ([f.arc[0], f.arc.at(-1)!].some(q => {
      const x = (f.o[0] - q[0]) / f.R, y = (f.o[1] - q[1]) / f.R;
      const d = (q[0] - f.p[0]) * x + (q[1] - f.p[1]) * y;
      return inside([q[0] - x * d, q[1] - y * d]);
    })) continue;
    pavement.push([close([mid(f.c, f.p), ...f.arc])]);
    const corner = walkCorner(f);
    if (corner.length) all.push([close(corner)]);
  }
  if (!all.length) return none;
  try {
    const mask: MultiPolygon = [], red: XY[][] = [];
    for (const p of cut([site.map(close)], safeUnion(all))) {
      if (polyArea(p) <= eps || !p[0].some(q => distToRings(q, outer) < eps)) continue;
      const lines = p.flatMap(r => exposed(r, site));
      if (!lines.length) continue; // chegara ustida yaxlitlashdan qolgan ingichka boʻlak
      red.push(...lines);
      mask.push(p);
    }
    if (!mask.length) return none;
    const asphalt = cut(mask, safeUnion(pavement));
    const walk = asphalt.length ? cut(mask, asphalt, pc.difference) : mask;
    return {
      mask, red,
      walk: walk.map(p => p.map(open)), asphalt: asphalt.map(p => p.map(open)),
    };
  } catch {
    // Buzilgan tashqi maʼlumot chizmani toʻxtatmasin.
    return none;
  }
}
