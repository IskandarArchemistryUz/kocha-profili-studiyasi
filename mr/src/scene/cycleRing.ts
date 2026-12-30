/** Aylanma tashqarisidagi bir tomonlama veloyoʻl. Mahalliy Y shimolga.
 * Koʻchadan qaraganda +normal boʻylab kiriladi, −normal boʻylab chiqiladi. */
import type { Polygon } from 'polygon-clipping';
import { close, open, safeUnion } from '../core/corridor';
import type { XY } from '../core/geo';
import { CYCLE_GAP, type EndShape } from '../core/streetends';
import { fillPolys, type roundLayout } from './roundRoads';
import type { Buf } from './streets3d';

type Arm = ReturnType<typeof roundLayout>['arms'][number] & { throatHalf?: number };
const tau = Math.PI * 2;
const eps = 1e-6;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

/** Haqiqiy kesimdagi siljishlar. Teskari oʻqda ham ishora doim tugundan tashqariga qarab olinadi. */
function tracks(b: Arm) {
  const paths: { side: number; offset: number; w: number }[] = [];
  let off = -b.half;
  for (const p of b.end ? b.street.parts.slice().reverse() : b.street.parts) {
    if (p.k === 'velo' && p.w > eps) {
      if (!b.count && off < 0 && off + p.w > 0) {
        // Mustaqil veloyoʻlning markaziy tasmasi halqada ikki yelkaga ajraladi.
        paths.push({ side: -1, offset: -off / 2, w: -off }, { side: 1, offset: (off + p.w) / 2, w: off + p.w });
      } else {
        const y = off + p.w / 2;
        paths.push({ side: y < 0 ? -1 : 1, offset: Math.abs(y), w: p.w });
      }
    }
    off += p.w;
  }
  return paths;
}

/** Yoʻl oʻqi bilan konsentrik halqani kichik aylana urinmasi orqali ulash.
 * Burilish markazi (x0,d+k), undan tugungacha masofa rho+k. */
function link(b: Arm, lane: ReturnType<typeof tracks>[number], rho: number, throat: number, limit: number) {
  const { w, offset, side } = lane;
  const far = side > 0 ? b.hi : -b.lo;
  if (offset - w/2 < far - eps || limit <= 0) return;
  const d = Math.max(offset, throat ? throat + w/2 + 0.2 : 0);
  if (d + w/2 > b.half + eps || d >= rho) return;
  const maxX = b.len - (d > offset ? 2 : 0);
  const s = Math.sin(Math.min(Math.PI / 2, limit));
  // Qoʻshni tarmoq sektoriga yoki kesilgan koʻcha uzunligidan nariga chiqmasin.
  const k = Math.min(3.5, (maxX*maxX / (rho - d) - rho - d) / 2, (rho*s - d) / Math.max(eps, 1 - s));
  if (k < w/2 + 0.3) return;
  const x0 = Math.sqrt((rho - d) * (rho + d + 2*k));
  const sweep = Math.acos((d+k) / (rho+k));
  const edge = (dy: number) => {
    const out: XY[] = [];
    if (b.len > x0 + eps) {
      const n = d > offset ? 8 : 1;
      for (let i = 0; i < n; i++) {
        const t = i/n;
        out.push(b.at(b.len - (b.len-x0)*t, side*(offset + smooth(t)*(d-offset) + dy)));
      }
    }
    for (let i = 0; i <= 12; i++) {
      const t = sweep*i/12;
      out.push(b.at(x0 - (k-dy)*Math.sin(t), side*(d + k - (k-dy)*Math.cos(t))));
    }
    return out;
  };
  return [...edge(-w/2), ...edge(w/2).reverse()];
}

/** Avval toʻliq halqa, soʻng faqat sigʻadigan tutashuvlar.
 * false — joy yetishmagan shox bor, foydalanuvchiga ogohlantirish kerak. */
export function cycleRing(e: EndShape, arms: Arm[], width: number, velo: Buf, marks: Buf): boolean {
  if (!(width > 0) || !e.carriage.length) return false;
  const c = e.at, R = Math.hypot(e.carriage[0][0] - c[0], e.carriage[0][1] - c[1]);
  const inner = R + CYCLE_GAP, outer = inner + width, rho = (inner + outer) / 2;
  const polar = (a: number, r: number): XY => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  const steps = Math.max(80, Math.ceil(rho * tau));
  const ring = (r: number) => close(Array.from({ length: steps }, (_, i) => polar(i * tau / steps, r)));
  const strips: Polygon[] = [[ring(outer), ring(inner).reverse()]];
  const two = R >= 20 && arms.some(a => a.count >= 2 && arms.some(b => b.count >= 2 && Math.cos(a.a-b.a) < -0.8));
  const sorted = arms.slice().sort((a,b) => a.a - b.a).map(b => {
    const w = Math.min((b.hi-b.lo)/2, 3.3 * Math.min(two ? 2 : 1, b.count));
    const h = b.throatHalf ?? Math.min(b.half, w + Math.min(0.85, w*0.22, (b.len-R)/8));
    return { b, h, paths: tracks(b) };
  });
  let ok = true;
  const count = sorted.length;
  const gap = (i: number) => count === 1 ? tau : (sorted[(i+1)%count].b.a - sorted[i].b.a + tau) % tau;
  for (const [i, { b, h, paths }] of sorted.entries()) {
    const prev = (i + count - 1) % count, next = (i + 1) % count;
    if (b.len <= outer + 0.25) { ok = false; continue; }
    for (const lane of paths) {
      const left = lane.side > 0, neighbor = sorted[left ? next : prev], sector = gap(left ? i : prev);
      const reserve = neighbor.paths.some(p => p.side !== lane.side) ? sector/2 :
        Math.asin(clamp((neighbor.h + 0.5)/rho));
      const curve = link(b, lane, rho, h, sector - reserve);
      if (curve) strips.push([close(curve)]);
      else ok = false;
    }
    // Avtomobil qatnovida velokesishuvning ikkala cheti boʻylab oq bloklar.
    // Belgilar velo tasmasining ichida, piyodalar zebrasidan alohida qoladi.
    if (h > 0) for (const side of [-1,1]) {
      const far = side > 0 ? b.hi : -b.lo;
      const edge = h + (far-h)*smooth(clamp((rho-R-3) / Math.max(0.1, b.len-R-3)));
      const limit = side > 0 ? gap(i)/2 : gap(prev)/2;
      const extent = Math.asin(clamp(edge/rho));
      if (extent > limit) ok = false;
      for (let x = 0.55; x + 0.45 < rho * Math.min(limit, extent); x += 1) {
        const a = b.a + side*x/rho, z = b.a + side*(x+0.45)/rho;
        for (const sign of [-1,1]) {
          const r = rho + sign * width * 0.35, t = Math.min(0.14, width*0.11);
          marks.quad(polar(a,r-t), polar(a,r+t), polar(z,r+t), polar(z,r-t));
        }
      }
    }
    // Oqim strelkasi yoʻl oʻtish joyidan tashqarida, soat miliga teskari.
    const mid = gap(i) / 2;
    if (mid > Math.asin(clamp(Math.max(h, sorted[next].h)/rho)) + 1.5/rho) {
      const a = b.a + mid, w = Math.min(width * 0.32, 0.54);
      const at = (x: number,y: number) => polar(a+x/rho, rho+y);
      marks.band(at(-1,0), at(0,0), -w*0.24, w*0.24);
      marks.tri(at(1,0), at(-0.1,w), at(-0.1,-w));
    }
  }
  // Birlashma orqali tutashuvlarda ikki marta rang berish va mayda tirqishlar oldi olinadi.
  const surface = safeUnion(strips);
  fillPolys(velo, surface.map(p => p.map(open)));
  return ok && surface.length === 1;
}
