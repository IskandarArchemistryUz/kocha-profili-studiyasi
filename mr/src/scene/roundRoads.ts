/** Aylanma – birlashtirilgan qatnov qismi. Mahalliy koordinatalarda Y shimolga,
 *  o‘ng tomonlama harakatda kirish o‘qning +normal tomonida. */
import pc, { type MultiPolygon } from 'polygon-clipping';
import { ShapeUtils, Vector2 } from 'three';
import type { XY } from '../core/geo';
import type { EndShape } from '../core/streetends';
import { close, jitter, open, safeUnion } from '../core/corridor';
import { Buf, inRings, type ProjStreet, type ProjStreetGeo } from './streets3d';
import type { HeightFn } from './context3d';

const tau = Math.PI * 2;
const dist = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const angle = (a: number) => (a + tau) % tau;

export function fillPolys(buf: Buf, polys: XY[][][]) {
  for (const poly of polys) {
    if (!poly[0]?.length) continue;
    const [outer, ...holes] = poly.map(r => r.map(([x, y]) => new Vector2(x, y)));
    const points = poly.flat();
    for (const [i, j, k] of ShapeUtils.triangulateShape(outer, holes)) buf.tri(points[i], points[j], points[k]);
  }
}

interface Arm {
  street: ProjStreet; end: 0 | 1;
  a: number; len: number; half: number; lo: number; hi: number; count: number;
  at: (x: number, y: number) => XY;
}

/** Faqat markazga tutash tarmoqlar. Ikki qo‘shni halqa bir bo‘lakni bo‘lishadi. */
function approaches(e: EndShape, streets: ProjStreet[], circles: EndShape[], R: number) {
  const arms: Arm[] = [], c = e.at;
  for (const s of streets) for (const reverse of [false, true]) {
    const pts = reverse ? s.axis.slice().reverse() : s.axis;
    if (pts.length < 2 || dist(pts[0], c) > 3) continue;
    // Oʻqqa qoʻshilgan oraliq nuqta (hatto aynan R dagi nuqta) kirishni uzmasin.
    // Birinchi haqiqiy burilishdan nariga toʻgʻri tasma tortmaymiz.
    let p = pts[pts.length - 1];
    for (let i = 1; i < pts.length - 1; i++) {
      const q = pts[i], b = pts[i + 1];
      if (dist(q, c) < R + 0.5 || dist(q, b) < 0.01) continue;
      const dot = (q[0] - c[0]) * (b[0] - q[0]) + (q[1] - c[1]) * (b[1] - q[1]);
      if (dot < dist(q, c) * dist(q, b) * 0.999) { p = q; break; }
    }
    const d = dist(p, c);
    if (d < 0.1) continue;
    const u = (p[0] - c[0]) / d, v = (p[1] - c[1]) / d;
    const at = (x: number, y: number): XY => [c[0] + u * x - v * y, c[1] + v * x + u * y];
    const a = Math.atan2(v, u);
    if (arms.some(b => Math.cos(b.a - a) > 0.999)) continue;
    const half = s.parts.reduce((t, k) => t + k.w, 0) / 2;
    let y = -half, lo = Infinity, hi = -Infinity, lanes = 0;
    for (const part of reverse ? s.parts.slice().reverse() : s.parts) {
      if (part.k === 'qatnov' || part.k === 'avtobus' || part.k === 'tramvay') {
        lo = Math.min(lo, y); hi = y + part.w;
        if (part.k === 'qatnov') lanes += part.lanes ?? 1;
      }
      y += part.w;
    }
    if (lo >= hi) continue;
    let len = Math.min(d, R + Math.max(9, hi - lo));
    for (const b of circles) if (b !== e && dist(b.at, p) < 3)
      len = Math.min(len, (d + R - dist(b.at, b.carriage[0])) / 2);
    if (len <= R + 0.4) continue;
    arms.push({ street: s, end: reverse ? 1 : 0, a, len, half, lo, hi, at, count: Math.max(1, Math.floor(lanes / 2)) });
  }
  return arms.sort((a, b) => a.a - b.a);
}

/** Eskiz uchun konservativ tanlov. Avtobus va tramvay yo‘li qatnov qatori hisoblanmaydi. */
export function roundLayout(e: EndShape, streets: ProjStreet[], circles: EndShape[] = [e]) {
  const R = dist(e.at, e.carriage[0]), r = e.island ? dist(e.at, e.island[0]) : 0;
  const arms = approaches(e, streets, circles, R);
  const wide = arms.filter(b => b.count >= 2 && b.hi - b.lo >= 12);
  const lanes = R >= 20 && R - r >= 7 && wide.some(b => wide.some(k => Math.cos(b.a - k.a) < -0.8)) ? 2 : 1;
  return { R, r, arms, lanes };
}

function cut(buf: Buf, mask: MultiPolygon, c: XY, span: number) {
  const src = buf.p;
  buf.p = [];
  for (let i = 0; i < src.length; i += 9) {
    const x = src[i], y = -src[i + 2], b = src[i + 3], d = -src[i + 5], f = src[i + 6], g = -src[i + 8];
    if (Math.min(x,b,f) > c[0]+span || Math.max(x,b,f) < c[0]-span ||
        Math.min(y,d,g) > c[1]+span || Math.max(y,d,g) < c[1]-span) {
      buf.p.push(...src.slice(i, i + 9));
      continue;
    }
    const tri = [close([[x, y], [b, d], [f, g]])];
    let parts: MultiPolygon;
    try { parts = pc.difference(tri, mask); }
    catch { parts = pc.difference(jitter(tri), jitter(mask)); }
    fillPolys(buf, parts.map(p => p.map(open)));
  }
}

function stroke(m: Buf, a: XY, b: XY, w = 0.16) { m.band(a, b, -w / 2, w / 2); }

export function applyRounds(sg: ProjStreetGeo, list: ProjStreet[], H: HeightFn, circles: EndShape[]) {
  for (const e of circles) {
    const { R, r, arms, lanes } = roundLayout(e, list, circles);
    const c = e.at, n = arms.length, mid = (R + r) / 2;
    const polar = (a: number, radius: number): XY => [c[0] + radius * Math.cos(a), c[1] + radius * Math.sin(a)];
    const gap = (i: number) => n === 1 ? tau : angle(arms[(i + 1) % n].a - arms[i].a);
    const roads = [e.carriage], maskRings = [e.outer], islands = e.island ? [e.island] : [];
    const marks = new Buf(H, 0.14);
    const verges: XY[][] = [];
    for (const [i, arm] of arms.entries()) {
      const { a, at, lo, hi, half, len } = arm;
      const k = Math.min(lanes, arm.count), w = Math.min((hi - lo) / 2, 3.3 * k);
      const nose = Math.min(0.85, w * 0.22, (len - R) / 8);
      const throat = R + Math.min(3, (len - R) / 3);
      // Orol oldida umumiy asfaltga o‘tish. Tashqi qirra halqa urinmasidan boshlanadi.
      const edge = (sign: number, limit: number) => {
        const t = Math.min(limit * 0.44, Math.asin(Math.min(0.84, (w + nose + 1.55) / R)));
        const x = R * Math.cos(t), y = R * Math.sin(t), h = Math.min(half, w + nose);
        const arc: XY[] = [];
        for (let j = 0; j <= 10; j++) {
          const b = j / 10, q = 1 - b;
          arc.push(at(q*q*x + 2*b*q*(x + (y - h) * Math.tan(t)) + b*b*throat,
            sign * (q*q*y + (1 - q*q)*h)));
        }
        const far = sign > 0 ? hi : -lo;
        const parts = (arm.end === 0) === (sign > 0) ? arm.street.parts.slice().reverse() : arm.street.parts;
        const walk = parts[0]?.k === 'trotuar' ? parts[0].w : 0;
        const outer = half - walk;
        const grass = parts[walk ? 1 : 0]?.k === 'yashil' && outer >= Math.max(far, h) - 0.01;
        const bank: XY[] = [];
        const tail: XY[] = [];
        for (let j = 0; j <= 10; j++) {
          const t = j / 10, x = throat + t * (len - throat);
          const y = h + (far - h) * t*t*(3 - 2*t);
          const p = at(x, sign * y);
          if (j) arc.push(p);
          if (grass) {
            bank.push(at(x, sign * (y + (outer - y) * Math.min(1, t * 2))));
            tail.push(p);
          }
        }
        if (grass) verges.push([...bank, ...tail.reverse().slice(0, -1)]);
        return arc;
      };
      const prev = gap((i + n - 1) % n);
      roads.push([...edge(-1, prev), ...edge(1, gap(i)).reverse()]);
      maskRings.push([at(0, -half), at(len, -half), at(len, half), at(0, half)]);
      if (len > R + 3) {
        const tip: XY[] = [];
        for (let j = 0; j <= 12; j++) {
          const t = Math.PI * j / 12;
          tip.push(at(R + 0.45 + (throat - R - 0.45) * (1 - Math.sin(t)), nose * Math.cos(t)));
        }
        islands.push([...tip, at(len - 0.5, 0)]);
      }
      // Kirishdagi uchburchaklar oqimga qaragan. Chiqish bo‘ylab yopuvchi chiziq yo‘q.
      for (let y = 0.62; y < w + nose - 0.28; y += 1.05) {
        const x = Math.sqrt(Math.max(0, R*R - y*y)) + 0.32;
        marks.tri(at(x, y - 0.34), at(x, y + 0.34), at(x + 0.72, y));
      }
      if (k === 2) {
        for (const sign of [-1, 1]) {
          const y = sign * (nose + w / 2);
          const stop = sign > 0 ? R + 1.2 : R;
          stroke(marks, at(stop, y), at(throat, y));
          const far = (sign > 0 ? hi : -lo) - w / 2;
          let last = at(throat, y);
          for (let j = 1; j <= 10; j++) {
            const t = j / 10;
            const next = at(throat + (len - throat)*t, y + (sign*far - y) * t*t*(3 - 2*t));
            stroke(marks, last, next); last = next;
          }
        }
        // Ichki va tashqi oqimlar ajratgichi chiqishning ikki qatori orasiga buriladi.
        const t = Math.min(0.68, prev * 0.47);
        const p = polar(a - t, mid), q = at(R, -nose - w/2);
        const h = at(R - 3.4, -nose - w/2);
        let last = p;
        for (let j = 1; j <= 10; j++) {
          const b = j/10, v = 1 - b;
          const next: XY = [0, 1].map(z => v*v*p[z] + 2*v*b*h[z] + b*b*q[z]) as XY;
          stroke(marks, last, next); last = next;
        }
      }
      if (lanes === 2) {
        const end = gap(i) - (arms[(i+1)%n].count > 1 ? Math.min(0.68, gap(i)*0.47) : 0);
        for (let b = 0; b < end; b += 2.5 / mid)
          stroke(marks, polar(a + b, mid), polar(a + Math.min(end, b + 1.25 / mid), mid));
      }
      if (gap(i) * mid > 6) {
        const t = a + gap(i) / 2, rad = R - (R - r) / (lanes * 2);
        const point = (x: number, y: number): XY => polar(t + x / rad, rad + y);
        stroke(marks, point(-1.3, 0), point(0.2, 0), 0.28);
        marks.tri(point(1.35, 0), point(0, -0.62), point(0, 0.62));
      }
    }
    const mask = safeUnion(maskRings.map(ring => [close(ring)]));
    const span = Math.max(R + 3, ...arms.map(b => Math.hypot(b.len, b.half)));
    const pavement = safeUnion(roads.map(ring => [close(ring)]));
    const holes = islands.map(ring => [close(ring)]);
    let result = pavement;
    if (holes.length) {
      try { result = pc.difference(pavement, ...holes); }
      catch { result = pc.difference(jitter(pavement), ...holes.map(jitter)); }
    }
    const next: Record<string, number[]> = {};
    for (const key of new Set([...Object.keys(sg.layers), 'qatnov', 'chiziq', 'yashil'])) {
      if (key === 'trotuar') continue;
      const b = new Buf(H, key === 'chiziq' ? 0.14 : key === 'qatnov' ? 0.12 :
        key === 'avtobus' || key === 'tramvay' ? 0.13 : 0.10);
      b.p = sg.layers[key] ?? [];
      cut(b, mask, c, span);
      if (key === 'qatnov') fillPolys(b, result.map(p => p.map(open)));
      if (key === 'yashil') fillPolys(b, islands.slice(e.paint ? 1 : 0).concat(verges).map(r => [r]));
      if (key === 'chiziq') {
        if (e.paint && e.island) fillPolys(b, [[e.island]]);
        b.p.push(...marks.p);
      }
      next[key] = b.p;
    }
    Object.assign(sg.layers, next);
    const rings = mask.flat();
    sg.trees = sg.trees.filter(t => !inRings(t, rings));
  }
}
