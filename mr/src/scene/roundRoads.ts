/** Aylanma – birlashtirilgan qatnov qismi. Mahalliy koordinatalarda Y shimolga,
 *  o‘ng tomonlama harakatda kirish o‘qning +normal tomonida. */
import pc, { type MultiPolygon } from 'polygon-clipping';
import { ShapeUtils, Vector2 } from 'three';
import type { XY } from '../core/geo';
import { CYCLE_GAP, WALK, type EndShape } from '../core/streetends';
import { cycleRing } from './cycleRing';
import { transitRing } from './transitRing';
import type { RoundIssue } from './streets3d';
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
  throatHalf?: number; bent?: boolean;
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
    // Oʻq kutilgan kesimgacha burilsa, markaziy yoʻlak chetini taxmin qilmaymiz.
    const bent = pts.slice(0, pts.indexOf(p)).some(q => Math.abs((q[0]-c[0])*v - (q[1]-c[1])*u) > 0.25);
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
    if (lo >= hi) {
      if (!e.network?.width || !s.parts.some(t => t.k === 'velo')) continue;
      lo = hi = 0;
    }
    const extra = e.network?.width ? CYCLE_GAP + e.network.width + WALK + 9 : 9;
    let len = Math.min(d, R + Math.max(extra, hi - lo));
    for (const b of circles) if (b !== e && dist(b.at, p) < 3)
      len = Math.min(len, (d + R - dist(b.at, b.carriage[0])) / 2);
    if (len <= R + 0.4) continue;
    arms.push({ bent, street: s, end: reverse ? 1 : 0, a, len, half, lo, hi, at, count: hi > lo ? Math.max(1, Math.floor(lanes / 2)) : 0 });
  }
  return arms.sort((a, b) => a.a - b.a);
}

/** Eskiz uchun konservativ tanlov. Avtobus va tramvay yo‘li qatnov qatori hisoblanmaydi. */
export function roundLayout(e: EndShape, streets: ProjStreet[], circles: EndShape[] = [e]) {
  const R = dist(e.at, e.carriage[0]), r = e.island ? dist(e.at, e.island[0]) : 0;
  const all = approaches(e, streets, circles, R);
  const arms = all.filter(a => a.count > 0), paths = all.filter(a => !a.count);
  const wide = arms.filter(b => b.count >= 2 && b.hi - b.lo >= 12);
  const lanes = R >= 20 && R - r >= 7 && wide.some(b => wide.some(k => Math.cos(b.a - k.a) < -0.8)) ? 2 : 1;
  return { R, r, arms, paths, lanes };
}

/** Kesishmada bir nuqtaga tushgan deyarli parallel qirralarni qayta sinaymiz. */
function subtract(p: MultiPolygon, mask: MultiPolygon): MultiPolygon {
  if (!p.length || !mask.length) return p;
  try { return pc.difference(p, mask); }
  catch { return pc.difference(jitter(p), jitter(mask)); }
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
    const parts = subtract([tri], mask);
    fillPolys(buf, parts.map(p => p.map(open)));
  }
}

function stroke(m: Buf, a: XY, b: XY, w = 0.16) { m.band(a, b, -w / 2, w / 2); }

/** Kesimlar va tasmalar uzunligi bitta hisobdan olinadi. */
export function prepareRounds(list: ProjStreet[], circles: EndShape[], H: HeightFn) {
  return circles.map(e => {
    const layout = roundLayout(e, list, circles);
    const bus = new Buf(H, 0.13), rail = new Buf(H, 0.13), track = new Buf(H, 0.15);
    const route = transitRing(e, layout.arms, e.network?.publicWay ? e.network.transit : 'around', bus, rail, track);
    return { e, layout, bus, rail, track, route };
  });
}

export function applyRounds(sg: ProjStreetGeo, prepared: ReturnType<typeof prepareRounds>, H: HeightFn, site?: XY[][]) {
  for (const { e, layout, bus, rail, track, route } of prepared) {
    const { R, r, arms, paths } = layout, net = e.network;
    const sw = net?.width ?? 0, outerR = dist(e.at, e.outer[0]);
    const flag = (reason: RoundIssue) => {
      if (net && !sg.roundIssues?.some(t => t.id === net.id && t.reason === reason))
        (sg.roundIssues ??= []).push({ id: net.id, reason });
    };
    const bike = new Buf(H, 0.135);
    if (route.issue && net?.publicWay) flag(route.issue);
    else if (net && arms.some((b, i) => !route.coupled.includes(i) &&
        b.street.parts.some(p => p.k === 'tramvay'))) flag('pair');
    if (net && ((site?.length && subtract([[close(e.outer)]], [site.map(close)]).length) ||
      prepared.some(({ e: o }) => o !== e && dist(e.at, o.at) < outerR + dist(o.at, o.outer[0])) ||
      arms.length < 2 || arms.some(a => a.bent || a.len < outerR + (sw ? 4 : 1)))) flag('space');
    // Markazdan yoʻlak oʻtganda relsni ikki mashina yonma-yon kesmasin.
    const lanes = route.coupled.length ? 1 : layout.lanes;
    if (net?.publicWay && !route.coupled.length) {
      // 12.135 m Citaro kuzovi: orqa oʻqdan old burchakkacha 8.705 m.
      // Faqat doimiy burilishdagi minimal en. Kirish va chiqish alohida tekshiriladi.
      const swept = R - Math.sqrt(Math.max(0, R*R - 8.705**2)) + 2.55;
      if (arms.some(b => b.street.parts.some(p => p.k === 'avtobus')) &&
          (R < 11.485 || swept > (R-r)/lanes)) flag('sweep');
    }
    const c = e.at, n = arms.length, mid = (R + r) / 2;
    const polar = (a: number, radius: number): XY => [c[0] + radius * Math.cos(a), c[1] + radius * Math.sin(a)];
    const gap = (i: number) => n === 1 ? tau : angle(arms[(i + 1) % n].a - arms[i].a);
    const crossAt = sw ? outerR - WALK / 2 : R + CYCLE_GAP + WALK / 2;
    const roads = [e.carriage], maskRings = [e.outer], islands = e.island ? [e.island] : [];
    const marks = new Buf(H, 0.14);
    for (const p of paths) {
      p.throatHalf = 0;
      maskRings.push([p.at(0,-p.half),p.at(p.len,-p.half),p.at(p.len,p.half),p.at(0,p.half)]);
    }
    const verges: XY[][] = [];
    for (const [i, arm] of arms.entries()) {
      const { a, at, lo, hi, half, len } = arm;
      const reserved = route.coupled.includes(i) ? route.half : 0;
      const k = Math.min(lanes, arm.count), w = Math.min((hi - lo) / 2 - reserved, 3.3 * k);
      const nose = reserved + Math.min(0.85, w * 0.22, (len - R) / 8);
      arm.throatHalf = w + nose;
      if (net && (w < 2.5 || w + nose + 1.4 > half)) flag('space');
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
            // Zebraning uchi trotuardan uzilmasin. Yashil tasma undan keyin kengayadi.
            const start = net ? crossAt + WALK/2 : throat;
            const v = Math.max(0, Math.min(1, (x-start)/Math.max(0.1, (len-start)*0.55)));
            bank.push(at(x, sign * (y + (outer-y)*v*v*(3-2*v))));
            tail.push(p);
          }
        }
        if (grass && (!net || len > crossAt + WALK/2 + 0.1)) verges.push([...bank, ...tail.reverse().slice(0, -1)]);
        return arc;
      };
      const prev = gap((i + n - 1) % n);
      roads.push([...edge(-1, prev), ...edge(1, gap(i)).reverse()]);
      maskRings.push([at(0, -half), at(len, -half), at(len, half), at(0, half)]);
      if (reserved) {
        // Orolcha transit yoʻlagi ichiga chiqmasin.
        for (const sign of [-1,1]) islands.push([at(R+0.4,sign*reserved), at(throat,sign*nose),
          at(len,sign*nose), at(len,sign*reserved)]);
      } else if (len > R + 3) {
        const tip: XY[] = [];
        for (let j = 0; j <= 12; j++) {
          const t = Math.PI * j / 12;
          tip.push(at(R + 0.45 + (throat - R - 0.45) * (1 - Math.sin(t)), nose * Math.cos(t)));
        }
        islands.push([...tip, at(len - 0.5, 0)]);
      }
      // Kirishdagi uchburchaklar oqimga qaragan. Chiqish bo‘ylab yopuvchi chiziq yo‘q.
      for (let y = reserved + 0.62; y < w + nose - 0.28; y += 1.05) {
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
    if (sw && !cycleRing(e, [...arms, ...paths], sw, bike, marks)) flag('crossing');
    // Avval yoʻl chiziqlari, keyin markaziy tasma va relslar. Ustma-ust chiziq qolmasin.
    const cutPath = route.cut.map(l => [close(l)]);
    const span = Math.max(outerR + 1, ...[...arms,...paths].map(b => Math.hypot(b.len, b.half)));
    if (net) for (const [i, arm] of arms.entries()) {
      const { at, len, hi, lo, throatHalf } = arm;
      const reserve = route.coupled.includes(i) ? route.half : 0;
      const x = crossAt;
      // Bitta zebraning ikki boʻlagi oʻrtasida kutish orolchasi yoki rels boʻladi.
      if (len < x + WALK/2) flag('space');
      else for (const sign of [-1, 1]) {
        const u = Math.min(1, Math.max(0, (x-R-3) / Math.max(0.1, len-R-3)));
        const h = throatHalf ?? 0, edge = h + ((sign > 0 ? hi : -lo) - h) * u*u*(3 - 2*u);
        for (let y = reserve + 0.75; y < edge - 0.22; y += 0.82)
          marks.band(at(x, sign*y), at(x, sign*Math.min(y + 0.4, edge)), -1, 1);
      }
      if (reserve) {
        // Kutish nuqtalari kesishuvdan oldin. Burilishda halqadagi toʻxtash
        // chizigʻi relsning haqiqiy tashqi qirrasi boʻylab qiyalanadi.
        const signal = (at: XY, flow: NonNullable<ProjStreetGeo['roundSignals']>[number]['flow']) =>
          (sg.roundSignals ??= []).push({ id: net.id, at, flow });
        const before = (radius: number) => {
          let a = arm.a - Math.asin((reserve-0.01) / radius);
          const min = arm.a - gap((i+n-1)%n) * 0.95;
          if (inRings(polar(a, radius), route.cut)) {
            let hi = a;
            while (a > min && inRings(polar(a, radius), route.cut)) a -= 0.5/radius;
            for (let j = 0; j < 10; j++) {
              const m = (hi+a)/2;
              if (inRings(polar(m, radius), route.cut)) hi = m; else a = m;
            }
          }
          if (a - 1/radius < min) flag('space');
          return polar(a - 1/radius, radius);
        };
        let last = before(r + 0.35);
        for (let j = 1; j <= 8; j++) {
          const p = before(r + 0.35 + (R-r-0.75)*j/8);
          stroke(marks, last, p, 0.36); last = p;
          if (j === 4) signal(p, 'ring');
        }
        if (len < x + WALK/2) continue;
        const h = throatHalf ?? 0;
        const edgeAt = (d: number, far: number) => {
          const u = Math.max(0, Math.min(1, (d-R-3)/Math.max(0.1,len-R-3)));
          return h + (far-h)*u*u*(3-2*u);
        };
        if (sw) {
          const v = R + CYCLE_GAP, y = -edgeAt(v+sw/2, -lo) - 1;
          const wait = (d: number) => at(Math.sqrt(Math.max(0,d*d-y*y)),y);
          if (-y < v && Math.asin(-y/v) < gap((i+n-1)%n)/2) {
            stroke(marks, wait(v), wait(v+sw), 0.32);
            signal(wait(v+sw/2), 'velo');
          } else flag('crossing');
        }
        for (const sign of [-1,1]) {
          const y = sign * (edgeAt(x, sign > 0 ? hi : -lo) + 0.65);
          if (Math.abs(y) > arm.half) { flag('space'); continue; }
          stroke(marks, at(x-1,y), at(x+1,y), 0.24);
          signal(at(x,y), 'walk');
        }
        if (x + 2 > len) flag('space');
        else {
          const atStop = x + 2, edge = edgeAt(atStop,hi);
          signal(at(atStop, (edge + reserve)/2), 'entry');
          stroke(track, at(atStop, reserve+0.85), at(atStop, edge-0.12), 0.3);
          signal(at(atStop,reserve/2),'transit');
          stroke(track, at(atStop,0.05), at(atStop,reserve-0.05), 0.3);
        }
      }
    }
    if (cutPath.length) cut(marks, cutPath, c, span);
    const mask = safeUnion(maskRings.map(ring => [close(ring)]));
    const pavement = safeUnion(roads.map(ring => [close(ring)]));
    const holes = islands.map(ring => [close(ring)]);
    const result = subtract(pavement, holes);
    // Tashqi velohalqa ichidagi yashil tasma kirishlarni toʻsib qoʻymaydi.
    if (sw) {
      const apron = Array.from({length: 96}, (_,i) => polar(tau*i/96, R+CYCLE_GAP));
      const lawn = subtract([[close(apron)]], pavement);
      for (const poly of lawn) if (poly.length === 1) verges.push(open(poly[0]));
    }
    const planting = islands.slice(e.paint ? 1 : 0).concat(verges).map(ring => [close(ring)]);
    const greenery = cutPath.length && planting.length
      ? subtract(safeUnion(planting), cutPath) : planting;
    const extra: Record<string, Buf> = { velo: bike, avtobus: bus, tramvay: rail };
    const next: Record<string, number[]> = {};
    for (const key of new Set([...Object.keys(sg.layers), ...Object.keys(extra).filter(k => extra[k].p.length), 'qatnov', 'chiziq', 'yashil'])) {
      if (key === 'trotuar') continue;
      const b = new Buf(H, key === 'chiziq' ? 0.14 : key === 'qatnov' ? 0.12 :
        key === 'avtobus' || key === 'tramvay' ? 0.13 : key === 'velo' ? 0.135 : 0.10);
      b.p = sg.layers[key] ?? [];
      cut(b, mask, c, span);
      if (key === 'qatnov') fillPolys(b, result.map(p => p.map(open)));
      if (key === 'yashil') fillPolys(b, greenery.map(g => g.map(open)));
      if (extra[key]) b.p = b.p.concat(extra[key].p);
      if (key === 'chiziq') {
        if (e.paint && e.island) fillPolys(b, [[e.island]]);
        b.p = b.p.concat(marks.p, track.p);
      }
      next[key] = b.p;
    }
    Object.assign(sg.layers, next);
    const rings = mask.flat();
    sg.trees = sg.trees.filter(t => !inRings(t, rings));
  }
}
