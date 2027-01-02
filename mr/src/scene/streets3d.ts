/**
 * Koʻcha modeli: trotuar → asfalt → yoʻl chiziqlari (bir-biri ustidan, chorrahada tabiiy qoʻshiladi).
 * Chiziqlar chorraha ichida chizilmaydi; asosiy koʻchalarda chorraha oldida piyoda oʻtish joyi (zebra).
 * Kenglik va qator soni OSM teglaridan (lanes, oneway, sidewalk); yoʻq boʻlsa — koʻcha toifasi boʻyicha taxmin.
 */
import { applyRounds, fillPolys, prepareRounds } from './roundRoads';
import { streetEdges } from './edgeRoads';
import type { EndShape } from '../core/streetends';
import type { XY } from '../core/geo';
import type { HeightFn } from './context3d';
import { insideRings } from './fog';

export interface StreetIn { pts: XY[]; cls: string; w: number; lanes?: number; oneway?: boolean }

const FOOT = /^(footway|path|cycleway|steps|pedestrian|track|bridleway|corridor)$/;
const MAJOR = /^(motorway|trunk|primary|secondary)(_link)?$/;

/** Trotuar kengligi (bir tomon), m */
export function sidewalkW(cls: string): number {
  if (FOOT.test(cls) || /^(service|track)$/.test(cls)) return 0;
  if (/^(motorway|trunk)/.test(cls)) return 3;
  if (/^(primary|secondary)/.test(cls)) return 4;
  if (/^tertiary/.test(cls)) return 3;
  return 2.2;
}

export class Buf {
  p: number[] = [];
  constructor(private H: HeightFn, private lift: number) {}
  tri(a: XY, b: XY, c: XY) { for (const v of [a, b, c]) this.p.push(v[0], this.H(v[0], v[1]) + this.lift, -v[1]); }
  quad(a: XY, b: XY, c: XY, d: XY) { this.tri(a, b, c); this.tri(a, c, d); }
  /** segment boʻylab kenglikdagi toʻrtburchak; uzun boʻlsa relyef uchun boʻlinadi */
  band(a: XY, b: XY, off0: number, off1: number) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.01) return;
    const nx = -dy / L, ny = dx / L, n = Math.max(1, Math.ceil(L / 20));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, p0: XY = [a[0] + dx * t0, a[1] + dy * t0], p1: XY = [a[0] + dx * t1, a[1] + dy * t1];
      this.quad([p0[0] + nx * off0, p0[1] + ny * off0], [p1[0] + nx * off0, p1[1] + ny * off0], [p1[0] + nx * off1, p1[1] + ny * off1], [p0[0] + nx * off1, p0[1] + ny * off1]);
    }
  }
  /** c markazli yelpigʻich: c → arc[k] → arc[k+1] */
  fan(c: XY, arc: XY[]) { for (let k = 1; k < arc.length; k++) this.tri(c, arc[k - 1], arc[k]); }
  disc(c: XY, r: number) { const ring = discRing(c, r); for (let i = 0; i < ring.length; i++) this.tri(c, ring[i], ring[(i + 1) % ring.length]); }
  /** caps=false — uchlar toʻgʻri kesilgan (loyiha koʻchalari), true — yumaloq (OSM: uzilgan boʻlaklar ulansin) */
  ribbon(pts: XY[], r: number, caps = true) {
    for (let i = 1; i < pts.length; i++) { this.band(pts[i - 1], pts[i], -r, r); if (caps || i < pts.length - 1) this.disc(pts[i], r); }
    if (pts.length && caps) this.disc(pts[0], r);
  }
}

/** kerb — 11.11 (egasi: «yoʻllar fonda ajralib tursin»): asfalt chetidagi ingichka bordyur tasmasi (shablon vektor fonida koʻrinadi) */
export interface StreetGeo { sidewalk: number[]; asphalt: number[]; major: number[]; foot: number[]; marks: number[]; kerb: number[] }
/** Bordyur tasmasi kengligi, m (1:3600 rejada ~2 px; 11.11 egasi: «sezilarliroq, lekin katta farq qilmasin») */
export const KERB_W = 1.0;

const key = (p: XY) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;

/** Mavjud (OSM) koʻchalar: chorraha va burilishlarda bordyur yoyi radiusi, m — ANDOZA (egasi, 06.11: «po umolchaniyu 6 m») */
export const OSM_CURB_R = 6;
/** yoy boʻlaklari soni — sahna yengil boʻlsin */
const ARC_SEG = 6;
const cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0];
interface OsmFillet { p: XY; c: XY; arc: XY[]; major: boolean; o: XY; R: number; swA: number; swB: number }

/**
 * OSM tugunlaridagi bordyur yoylari. Har tugunda yoʻnalishlar burchak boʻyicha saralanadi; qoʻshni ikki yoʻnalish orasi 20°–170° boʻlsa
 * (chorrahaning botiq burchagi yoki burilishning ichki tomoni) — ikkala qatnov cheti chizigʻiga urinuvchi R radiusli yoy. Yoy uchlari
 * keyingi burilish yoki chorrahagacha boʻlgan masofaning yarmidan oshsa, R kichraytiriladi.
 * c — qatnov chetlari kesishgan burchak nuqtasi, arc — urinish nuqtalari orasidagi yoy (c dan yelpigʻich bilan toʻldiriladi).
 */
export function osmFillets(list: StreetIn[], R0 = OSM_CURB_R): OsmFillet[] {
  type Arm = { u: XY; a: number; r: number; L: number; major: boolean; to: string; sw: number };
  const nodes = new Map<string, { p: XY; arms: Arm[] }>();
  for (const s of list) {
    if (FOOT.test(s.cls)) continue;
    const r = s.w / 2, major = MAJOR.test(s.cls), sw = sidewalkW(s.cls);
    s.pts.forEach((p, i) => {
      const add = (q: XY) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); if (L < 0.5) return;
        const k = key(p), e = nodes.get(k) || { p, arms: [] }; e.arms.push({ u: [dx / L, dy / L], a: Math.atan2(dy, dx), r, L, major, to: key(q), sw }); nodes.set(k, e); };
      if (i > 0) add(s.pts[i - 1]); if (i < s.pts.length - 1) add(s.pts[i + 1]);
    });
  }
  const out: OsmFillet[] = [];
  const MIN = 20 * Math.PI / 180, MAX = 170 * Math.PI / 180;
  // OSM yoʻli bir nechta yozuvga boʻlingan yoki har 2 m da nuqta qoʻshilgan boʻlishi mumkin.
  // Faqat eni va yoʻnalishi saqlangan ikki qoʻlli tugundan davom etamiz.
  const reach = (arm: Arm, need: number) => {
    let L = arm.L, next = arm.to;
    while (L < need) {
      const at = nodes.get(next);
      if (!at || at.arms.length !== 2) break;
      const fwd = at.arms.find(x => x.u[0] * arm.u[0] + x.u[1] * arm.u[1] > 0.996);
      if (!fwd || Math.abs(fwd.r - arm.r) > 0.1) break;
      L += fwd.L;
      next = fwd.to;
    }
    return L;
  };
  for (const { p, arms } of nodes.values()) {
    if (arms.length < 2) continue;
    arms.sort((x, y) => x.a - y.a);
    for (let i = 0; i < arms.length; i++) {
      const A = arms[i], B = arms[(i + 1) % arms.length];
      let th = B.a - A.a; if (th <= 0) th += Math.PI * 2;
      if (th < MIN || th > MAX) continue;
      const n1: XY = [-A.u[1], A.u[0]], n2: XY = [B.u[1], -B.u[0]], c0 = cross(A.u, B.u);
      if (Math.abs(c0) < 1e-6) continue;
      // p + n1·a1 + t·u1 = p + n2·a2 + s·u2
      const sol = (a1: number, a2: number) => { const d: XY = [n2[0] * a2 - n1[0] * a1, n2[1] * a2 - n1[1] * a1]; return { t: cross(d, B.u) / c0, s: cross(d, A.u) / c0 }; };
      const k0 = sol(A.r, B.r), C: XY = [p[0] + n1[0] * A.r + A.u[0] * k0.t, p[1] + n1[1] * A.r + A.u[1] * k0.t];
      const tan = Math.tan(th / 2), tau = R0 / tan;
      const room = Math.min(reach(A, 2 * (k0.t + tau)) / 2 - k0.t, reach(B, 2 * (k0.s + tau)) / 2 - k0.s);
      const R = Math.min(R0, room * tan), k = sol(A.r + R, B.r + R);
      if (k.t <= 0 || k.s <= 0 || R < 1) continue;
      const O: XY = [p[0] + n1[0] * (A.r + R) + A.u[0] * k.t, p[1] + n1[1] * (A.r + R) + A.u[1] * k.t];
      const a0 = Math.atan2(-n1[1], -n1[0]); let da = Math.atan2(-n2[1], -n2[0]) - a0;
      while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      const arc: XY[] = []; for (let j = 0; j <= ARC_SEG; j++) { const a = a0 + da * j / ARC_SEG; arc.push([O[0] + Math.cos(a) * R, O[1] + Math.sin(a) * R]); }
      out.push({ p, c: C, arc, major: A.major && B.major, o: O, R, swA: A.sw, swB: B.sw });
    }
  }
  return out;
}

export function streetsGeo(list: StreetIn[], H: HeightFn, curbR = OSM_CURB_R): StreetGeo {
  const sw = new Buf(H, 0.08), as = new Buf(H, 0.1), mj = new Buf(H, 0.11), ft = new Buf(H, 0.09), mk = new Buf(H, 0.13), kb = new Buf(H, 0.09);
  // chorrahalar: bir nechta koʻcha uchrashgan nuqta → u yerdagi eng keng yarim kenglik
  const nodes = new Map<string, { n: number; r: number; p: XY }>();
  for (const s of list) {
    if (FOOT.test(s.cls)) continue;
    const seen = new Set<string>();
    s.pts.forEach((p, i) => {
      const k = key(p); if (seen.has(k)) return; seen.add(k);
      const end = i === 0 || i === s.pts.length - 1;
      const e = nodes.get(k) || { n: 0, r: 0, p };
      e.n += end ? 1 : 2; e.r = Math.max(e.r, s.w / 2 + sidewalkW(s.cls)); nodes.set(k, e);
    });
  }
  const junction = (p: XY) => { const e = nodes.get(key(p)); return e && e.n >= 3 ? e : null; };

  for (const s of list) {
    const r = s.w / 2;
    if (FOOT.test(s.cls)) { ft.ribbon(s.pts, Math.max(0.9, r)); continue; }
    const swW = sidewalkW(s.cls);
    if (swW) sw.ribbon(s.pts, r + swW);
    (MAJOR.test(s.cls) ? mj : as).ribbon(s.pts, r);
    kb.ribbon(s.pts, r + KERB_W);   // asfaltdan biroz kengroq, uning ostida — chetida ingichka tasma qoladi
  }
  // 06.11 (egasi): chorraha va burilishlarda bordyur yoyi — har tugundagi qoʻshni ikki yoʻnalish orasidagi botiq burchakka asfalt yelpigʻichi
  for (const f of osmFillets(list, curbR)) {
    (f.major ? mj : as).fan(f.c, f.arc);
    // bordyur ham yoy boʻylab: yoy markazi tomon KERB_W ga kichraytirilgan yelpigʻich (asfalt yelpigʻichi uni yopadi — yoy tashqarisida tasma qoladi)
    const k = Math.max(0, (f.R - KERB_W) / f.R); kb.fan(f.c, f.arc.map(p => [f.o[0] + (p[0] - f.o[0]) * k, f.o[1] + (p[1] - f.o[1]) * k] as XY));
  }

  // chiziqlar (alohida sikl — trotuar/asfalt hammasi chizilgandan keyin)
  for (const s of list) {
    if (FOOT.test(s.cls) || /^(service|track|living_street)$/.test(s.cls)) continue;
    const lanes = Math.max(1, Math.min(8, s.lanes ?? Math.round(s.w / 3.5)));
    const r = s.w / 2, lw = s.w / lanes;
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 2) continue;
      const ux = dx / L, uy = dy / L;
      const ja = junction(a), jb = junction(b);
      const t0 = ja ? ja.r + 5 : 0, t1 = L - (jb ? jb.r + 5 : 0);
      if (t1 - t0 < 3) continue;
      const P = (t: number): XY => [a[0] + ux * t, a[1] + uy * t];
      // qatorlar orasidagi chiziqlar: markaz (ikki tomonlama) — uzluksiz, qolganlari — uzuq
      for (let k = 1; k < lanes; k++) {
        const off = -r + k * lw, center = !s.oneway && k * 2 === lanes;
        if (center) { mk.band(P(t0), P(t1), off - 0.08, off + 0.08); if (lanes >= 4) mk.band(P(t0), P(t1), off + 0.18, off + 0.34); }
        else for (let t = t0; t < t1; t += 9) mk.band(P(t), P(Math.min(t1, t + 3)), off - 0.07, off + 0.07);
      }
      // magistralda chekka chiziqlar
      if (MAJOR.test(s.cls)) { mk.band(P(t0), P(t1), r - 0.45, r - 0.3); mk.band(P(t0), P(t1), -r + 0.3, -r + 0.45); }
      // zebra: asosiy koʻchada chorraha oldida
      if (MAJOR.test(s.cls) || /^tertiary/.test(s.cls)) {
        // zebra chorraha bilan chiziqlar boshlanishi orasida: markazi tugundan j.r + 2,6 m
        const zs: number[] = [];
        if (ja && L > ja.r + 8) zs.push(ja.r + 2.6);
        if (jb && L > jb.r + 8) zs.push(L - jb.r - 2.6);
        for (const tz of zs) for (let o = -r + 0.4; o < r - 0.4; o += 1.1) mk.band(P(tz - 1.5), P(tz + 1.5), o, o + 0.55);
      }
    }
  }
  return { sidewalk: sw.p, asphalt: as.p, major: mj.p, foot: ft.p, marks: mk.p, kerb: kb.p };
}

/* ---------- loyiha koʻchalari (profil boʻyicha) ---------- */
import type { Part } from '../core/profiles';
import { bendAxis } from '../core/burilish';
import { close, safeUnion, corridorUnion, cutCorridors, discRing, open, offsetLine } from '../core/corridor';
import type { MultiPolygon } from 'polygon-clipping';
import { ShapeUtils, Vector2 } from 'three';
export { offsetLine };

export interface ProjStreet { id: string; axis: XY[]; parts: Part[] }
export type RoundIssue = 'space' | 'crossing' | 'radius' | 'pair' | 'ambiguous' | 'sweep';
export interface ProjStreetGeo {
  roundSignals?: { id: string; at: XY; flow: 'ring' | 'entry' | 'walk' | 'velo' | 'transit' }[];
  roundIssues?: { id: string; reason: RoundIssue }[];
  /** Kvartallar uchun toʻliq yoʻl hududi. Taglik uchun undan mavjud yoʻllar kesib tashlanadi. */
  footprint: MultiPolygon;
  base: XY[][][];
  layers: Record<string, number[]>; trees: XY[]; red: XY[][] }

const segDist = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]); };
const lineDist = (p: XY, l: XY[]) => { let m = Infinity; for (let i = 1; i < l.length; i++) m = Math.min(m, segDist(p, l[i - 1], l[i])); return m; };

/** Nuqta halqalar ichidami (juft-toq qoidasi: teshiklar va bir nechta boʻlak) */
export function inRings(p: XY, rings: XY[][]): boolean {
  let ins = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins;
  }
  return ins;
}
/** Siniq chiziqni halqalar bilan kesish: faqat ichidagi boʻlaklar qoladi (06.11: qizil chiziq sahnada faqat uchastka ichida) */
export function clipLineToRings(line: XY[], rings: XY[][], outside = false): XY[][] {
  const out: XY[][] = []; let cur: XY[] = [];
  const flush = () => { if (cur.length >= 2) out.push(cur); cur = []; };
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b[0] - a[0], dy = b[1] - a[1];
    const ts = [0, 1];
    for (const r of rings) for (let k = 0; k < r.length; k++) {
      const c = r[k], d = r[(k + 1) % r.length], ex = d[0] - c[0], ey = d[1] - c[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den, u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
    }
    ts.sort((x, y) => x - y);
    for (let j = 1; j < ts.length; j++) {
      const t0 = ts[j - 1], t1 = ts[j]; if (t1 - t0 < 1e-9) continue;
      const P = (t: number): XY => [a[0] + dx * t, a[1] + dy * t], m = P((t0 + t1) / 2);
      if (inRings(m, rings) !== outside) { const p0 = P(t0); if (!cur.length) cur.push(p0); else { const q = cur[cur.length - 1]; if (Math.hypot(q[0] - p0[0], q[1] - p0[1]) > 1e-6) { flush(); cur.push(p0); } } cur.push(P(t1)); }
      else flush();
    }
  }
  flush();
  return out;
}

/** Ulanish nishoni: boshqa yoʻl (OSM yoki loyiha koʻchasi) — oʻqi, qatnov kengligi w, qatnovdan qizil chiziqgacha sw */
export interface RoadTarget { pts: XY[]; w: number; sw: number; bb?: number[] }
/** Qamrov qutisi (w/2 + sw + 1 m zaxira bilan): uzoqdagi nuqta uchun lineDist hisoblanmaydi */
const withBB = (r: RoadTarget): RoadTarget => { const m = r.w / 2 + r.sw + 1; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of r.pts) { if (p[0] < a) a = p[0]; if (p[1] < b) b = p[1]; if (p[0] > c) c = p[0]; if (p[1] > d) d = p[1]; } return { ...r, bb: [a - m, b - m, c + m, d + m] }; };
const outBB = (p: XY, r: RoadTarget) => !!r.bb && (p[0] < r.bb[0] || p[1] < r.bb[1] || p[0] > r.bb[2] || p[1] > r.bb[3]);
const ASPH = /^(qatnov|avtobus|tramvay|parkovka|velo)$/;
/** qatnov qismi (chorrahada asfalt — faqat shu) */
const CARR = /^(qatnov|avtobus|tramvay)$/;
/** ShNQ 2.07.01-23, 341-band: qatnov qismi burilish radiusi trotuar va ajratuvchi chetidan ≥ 15 m; rekonstruksiya va qurilgan hududda 5 m gacha */
export const CURB_R = 15, CURB_R_RECON = 5;
export const asTargets = (osm: StreetIn[]): RoadTarget[] => osm.filter(r => !FOOT.test(r.cls)).map(r => ({ pts: r.pts, w: r.w, sw: sidewalkW(r.cls) }));

/**
 * Koʻcha uchi boshqa yoʻlga ulangan boʻlsa — oʻqni yoʻl chetigacha qisqartirish: body — trotuar/yashil/daraxtlar yoʻlning tashqi
 * (qizil chiziq) chetida tugaydi, road — qatnov qismi uning asfaltiga 0,3 m kirib ulanadi. Ulanmagan uch — oʻzgarmaydi.
 * hit — har uch uchun ulangan yoʻl (bordyur kesigi uchun).
 */
export function trimAtRoads(axis: XY[], tg: RoadTarget[]): { body: XY[]; road: XY[]; hit: [RoadTarget | null, RoadTarget | null] } {
  const hit: [RoadTarget | null, RoadTarget | null] = [null, null];
  if (axis.length < 2 || !tg.length) return { body: axis, road: axis, hit };
  const cut = (a: XY[], atStart: boolean, outer: boolean): XY[] => {
    const e = atStart ? a[0] : a[a.length - 1], prev = atStart ? a[1] : a[a.length - 2];
    let best: { d: number; r: RoadTarget } | null = null;
    for (const r of tg) { if (outBB(e, r)) continue; const d = lineDist(e, r.pts); if (d <= r.w / 2 + r.sw + 1 && (!best || d < best.d)) best = { d, r }; }
    if (!best) return a;
    const R = (r: RoadTarget) => r.w / 2 + (outer ? r.sw : -0.3);
    // uchdan orqaga (prev tomon) yurib, yoʻl oʻqidan masofa R boʻlgan nuqta (ikkilik qidiruv)
    const dx = prev[0] - e[0], dy = prev[1] - e[1], L = Math.hypot(dx, dy); if (L < 0.5) return a;
    const dist = (t: number) => { const q: XY = [e[0] + dx * t, e[1] + dy * t]; let m = Infinity; for (const r of tg) m = Math.min(m, lineDist(q, r.pts) - R(r)); return m; };
    hit[atStart ? 0 : 1] = best.r;
    // 06.11: ikkala uchi ham chorrahada boʻlgan qisqa boʻlak — narigi uch boshqa yoʻl zonasida boʻladi; shuning uchun faqat segment yarmigacha
    if (dist(0.5) <= 0) return a;   // segment yarmi ham yoʻl ichida — qisqartirilmaydi (ulanish saqlanadi)
    let lo = 0, hi = 0.5; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (dist(m) <= 0) lo = m; else hi = m; }
    const t = Math.min(hi, 0.95), q: XY = [e[0] + dx * t, e[1] + dy * t];
    return atStart ? [q, ...a.slice(1)] : [...a.slice(0, -1), q];
  };
  return { body: cut(cut(axis, true, true), false, true), road: cut(cut(axis, true, false), false, false), hit };
}

/** Yoʻl oʻqining nuqtaga eng yaqin segmenti */
function nearestSeg(p: XY, pts: XY[]): [XY, XY] {
  let best: [XY, XY] = [pts[0], pts[1]], bd = Infinity;
  for (let i = 1; i < pts.length; i++) { const d = segDist(p, pts[i - 1], pts[i]); if (d < bd) { bd = d; best = [pts[i - 1], pts[i]]; } }
  return best;
}

/**
 * Bordyur kesigi (chorraha burchagi): kiruvchi koʻcha asfalti cheti bilan ulanadigan yoʻl asfalti cheti orasidagi burchak
 * R radiusli yoy bilan toʻldiriladi — natijada trotuar kirish joyida uziladi, asfalt silliq ulanadi (Rejada ham, Aksoda ham).
 * end — kiruvchi oʻqning yoʻl ichidagi uchi, prev — undan oldingi nuqta, eL/eR — kiruvchi asfalt chetlari (oʻqdan siljish, chap/oʻng).
 */
export function curbFillets(end: XY, prev: XY, eL: number, eR: number, tg: RoadTarget, R = 6): XY[][] {
  const [a, b] = nearestSeg(end, tg.pts), dx = end[0] - prev[0], dy = end[1] - prev[1], L = Math.hypot(dx, dy); if (L < 0.5) return [];
  const u: XY = [dx / L, dy / L], n: XY = [-u[1], u[0]];               // kiruvchi: yoʻnalish va chap normal
  const vx = b[0] - a[0], vy = b[1] - a[1], VL = Math.hypot(vx, vy) || 1, v: XY = [vx / VL, vy / VL], m: XY = [-v[1], v[0]];
  // yoʻl asfalt cheti — loyiha tomonida (prev tomon)
  const side = Math.sign((prev[0] - a[0]) * m[0] + (prev[1] - a[1]) * m[1]) || 1;
  const E: XY = [a[0] + m[0] * side * tg.w / 2, a[1] + m[1] * side * tg.w / 2];   // chet chizigʻi nuqtasi (yoʻnalishi v)
  const out: XY[][] = [];
  const den = u[0] * v[1] - u[1] * v[0]; if (Math.abs(den) < 1e-6) return [];
  const isect = (P: XY): XY => { const s2 = ((E[0] - P[0]) * v[1] - (E[1] - P[1]) * v[0]) / den; return [P[0] + u[0] * s2, P[1] + u[1] * s2]; };
  const X = isect(prev);                                                 // oʻqning yoʻl cheti bilan kesishmasi
  for (const off of [eL, eR]) {
    const C = isect([prev[0] + n[0] * off, prev[1] + n[1] * off]);      // asfalt cheti bilan kesishmasi (burchak)
    const back: XY = [-u[0], -u[1]];                                     // burchakdan loyiha tomon
    const sg = Math.sign((C[0] - X[0]) * v[0] + (C[1] - X[1]) * v[1]) || 1, w2: XY = [v[0] * sg, v[1] * sg];   // yoʻl cheti boʻylab, oʻqdan uzoqlashib
    const cos = back[0] * w2[0] + back[1] * w2[1], th = Math.acos(Math.max(-1, Math.min(1, cos)));
    if (th < 0.3 || th > Math.PI - 0.3) continue;
    const room = (C[0] - prev[0]) * u[0] + (C[1] - prev[1]) * u[1];
    const tan = Math.tan(th / 2), t = Math.min(room, Math.max(14, R * 1.6), R / tan);
    if (t < 0.1) continue;
    // Urinma qisqarganda radius ham qisqaradi, aks holda yoy uchida tish hosil boʻladi.
    const radius = t * tan, bis: XY = [back[0] + w2[0], back[1] + w2[1]], bl = Math.hypot(bis[0], bis[1]) || 1;
    const O: XY = [C[0] + bis[0] / bl * radius / Math.sin(th / 2), C[1] + bis[1] / bl * radius / Math.sin(th / 2)];
    const T1: XY = [C[0] + back[0] * t, C[1] + back[1] * t], T2: XY = [C[0] + w2[0] * t, C[1] + w2[1] * t];
    // 06.11: yoy yoʻl cheti boʻylab yoʻlning oʻzi tugagan joydan nariga chiqmasin (qisqa boʻlak / tugaydigan yoʻl — «tikan» chiqardi)
    if (lineDist(T2, tg.pts) > tg.w / 2 + 0.6) continue;
    let a1 = Math.atan2(T2[1] - O[1], T2[0] - O[0]), a2 = Math.atan2(T1[1] - O[1], T1[0] - O[0]);
    if (a2 - a1 > Math.PI) a2 -= 2 * Math.PI; if (a1 - a2 > Math.PI) a2 += 2 * Math.PI;
    const poly: XY[] = [C, T2];
    for (let k = 1; k < 8; k++) { const ang = a1 + (a2 - a1) * k / 8; poly.push([O[0] + Math.cos(ang) * radius, O[1] + Math.sin(ang) * radius]); }
    poly.push(T1); out.push(poly);
  }
  return out;
}

/** Siniq chiziqni yoʻl zonalaridan (oʻq ± R) tashqaridagi boʻlaklarga ajratish — koʻcha yoʻlni kesib oʻtsa, trotuar/yashil u yerda chizilmaydi */
export function splitOutside(axis: XY[], tg: RoadTarget[]): XY[][] {
  if (axis.length < 2 || !tg.length) return [axis];
  const inside = (p: XY) => tg.some(r => !outBB(p, r) && lineDist(p, r.pts) < r.w / 2 + r.sw - 0.05);
  const out: XY[][] = []; let cur: XY[] = [];
  let was = inside(axis[0]); if (!was) cur.push(axis[0]);
  for (let i = 1; i < axis.length; i++) {
    const a = axis[i - 1], b = axis[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.5));
    let prev: XY = a;
    for (let k = 1; k <= n; k++) {
      const q: XY = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], now = inside(q);
      if (now && !was) { cur.push(prev); if (cur.length >= 2) out.push(cur); cur = []; }   // zonaga kirdi — chegara nuqtasi bilan yopiladi
      else if (!now && was) cur = [q];                                                    // zonadan chiqdi
      was = now; prev = q;
    }
    if (!was) cur.push(b);   // segment oxiri tashqarida — asl uch
  }
  if (cur.length >= 2) out.push(cur);
  return out;
}

/**
 * 05.11 (egasi skrinshoti: bulvar burilish nuqtasida boshqa koʻchalar ulangan — ajratuvchi tugungacha borardi, tashqi burchakda
 * trotuar doirasi «choʻqqi» boʻlib chiqardi): chorraha boʻlgan ichki boʻgʻinda koʻcha ikki boʻlakka ajratiladi — shunda har boʻlak
 * uchi oddiy chorraha kabi qisqartiriladi (trimAtRoads, curbFillets), ajratuvchi/yashil/trotuar chorraha chetida tugaydi.
 * Chorraha boʻgʻini: (1) boshqa loyiha koʻchasining uchi shu boʻgʻindan koridor yarim kengligi ichida; yoki
 * (2) boshqa koʻcha boʻgʻini bilan ustma-ust (≤ 1 m) — X chorraha. Oddiy burilish (boshqa koʻcha yoʻq) — oʻzgarmaydi.
 */
export function splitAtJunctions(list: ProjStreet[]): ProjStreet[] {
  const halfW = (s: ProjStreet) => s.parts.reduce((a, p) => a + p.w, 0) / 2;
  const d = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const out: ProjStreet[] = [];
  for (const s of list) {
    const n = s.axis.length; if (n < 3) { out.push(s); continue; }
    const hs = halfW(s), cut: number[] = [];
    for (let i = 1; i < n - 1; i++) {
      const v = s.axis[i];
      const hit = list.some(t => t !== s && t.axis.length >= 2 && (
        [t.axis[0], t.axis[t.axis.length - 1]].some(e => d(e, v) <= Math.max(hs, 1)) ||
        t.axis.slice(1, -1).some(q => d(q, v) <= 1)));
      if (hit) cut.push(i);
    }
    if (!cut.length) { out.push(s); continue; }
    let a = 0;
    for (const [k, i] of [...cut, n - 1].entries()) { out.push({ ...s, id: k ? `${s.id}#${k}` : s.id, axis: s.axis.slice(a, i + 1) }); a = i; }
  }
  return out;
}

/* ---------- 06.11 (egasi skrinshotlari: T tugunsiz, X umumiy nuqtasiz, mavjud koʻchaga ulanishda burchak yoyi yoʻq) — tugun modeli ---------- */
/** Uchlarni birlashtirish (uch ↔ uch), m — ANDOZA */
export const NODE_END_TOL = 3;
/** Uchni boshqa yoʻl oʻqigacha choʻzish: oʻsha yoʻl yarim kengligi (qizil chiziqgacha) + shu zaxira, m — ANDOZA */
export const NODE_EXT = 3;
/** Mavjud yoʻl boʻylab hisoblanadigan eng uzoq masofa, m. 40 m li qiya
 * kirishda burchakning oʻzi tugundan 30 m nariga tushishi mumkin. */
const VIRT_L = 60;
const halfOf = (s: ProjStreet) => s.parts.reduce((a, p) => a + p.w, 0) / 2;
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** nur (p + u·t) va segment (a + (b − a)·s) kesishmasi; sin — burchak sinusi */
function raySeg(p: XY, u: XY, a: XY, b: XY): { t: number; s: number; sin: number } | null {
  const vx = b[0] - a[0], vy = b[1] - a[1], VL = Math.hypot(vx, vy); if (VL < 1e-6) return null;
  const den = u[0] * vy - u[1] * vx; if (Math.abs(den) < 1e-9) return null;
  const wx = a[0] - p[0], wy = a[1] - p[1];
  return { t: (wx * vy - wy * vx) / den, s: (wx * u[1] - wy * u[0]) / den, sin: Math.abs(den) / VL };
}
/** nuqtaning siniq chiziqqa eng yaqin proyeksiyasi */
function projOn(p: XY, l: XY[]): { q: XY; i: number; d: number } {
  let best = { q: l[0], i: 0, d: Infinity };
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
    const q: XY = [a[0] + dx * t, a[1] + dy * t], d = dist(p, q); if (d < best.d) best = { q, i: i - 1, d };
  }
  return best;
}
/** siniq chiziqqa nuqta qoʻshish (eng yaqin segmentga; mavjud boʻgʻinga ≤ 5 sm boʻlsa — qoʻshilmaydi) */
function insertVertex(ax: XY[], q: XY): void {
  if (ax.some(v => dist(v, q) <= 0.05)) return;
  const { i } = projOn(q, ax); ax.splice(i + 1, 0, q);
}
/** OSM yoʻl tuguni: undan yoʻl boʻylab ikki (oxirida — bitta) yoʻnalishda VIRT_L uzunlikdagi boʻlak */
function virtStubs(node: XY, tg: RoadTarget[]): { axis: XY[]; t: RoadTarget }[] {
  const out: { axis: XY[]; t: RoadTarget; dir: XY }[] = [];
  for (const r of tg) {
    if (outBB(node, r)) continue;
    const pr = projOn(node, r.pts); if (pr.d > 0.5) continue;
    for (const fw of [true, false]) {
      const ax: XY[] = [node]; let acc = 0, cur = node;
      // OSM yozuvi tugagani koʻcha tugaganini bildirmaydi. Xuddi shu enli, bir
      // yoʻnalishdagi keyingi boʻlakka oʻtamiz. Burilish yoki ayrida toʻxtaymiz.
      let road = r, step = fw ? 1 : -1, k = fw ? pr.i + 1 : pr.i;
      while (acc < VIRT_L) {
        if (k < 0 || k >= road.pts.length) {
          if (!acc) break;
          const next = tg.filter(o => o !== road && !outBB(cur, o) && o.pts.some(p => dist(cur, p) <= 0.05));
          if (next.length !== 1 || Math.abs(next[0].w - r.w) > 0.2 || Math.abs(next[0].sw - r.sw) > 0.1) break;
          road = next[0];
          if (dist(road.pts[0], cur) <= 0.05) { k = 1; step = 1; }
          else if (dist(road.pts[road.pts.length - 1], cur) <= 0.05) { k = road.pts.length - 2; step = -1; }
          else break;
          if (k < 0 || k >= road.pts.length || dist(cur, road.pts[k]) < 0.05) break;
        }
        const nx = road.pts[k]; k += step;
        const L0 = dist(cur, nx); if (L0 < 1e-6) continue;
        if (acc > 0.05) {
          const first = ax[1], dot = (first[0] - node[0]) * (nx[0] - cur[0]) + (first[1] - node[1]) * (nx[1] - cur[1]);
          if (dot < 0.996 * dist(first, node) * L0) break;
        }
        if (acc + L0 >= VIRT_L) { const t = (VIRT_L - acc) / L0; ax.push([cur[0] + (nx[0] - cur[0]) * t, cur[1] + (nx[1] - cur[1]) * t]); acc = VIRT_L; break; }
        ax.push(nx); acc += L0; cur = nx;
      }
      if (acc < 3 || ax.length < 2) continue;
      while (ax.length > 2 && dist(ax[1], node) < 0.5) ax.splice(1, 1);
      const dl = dist(ax[1], node), dir: XY = [(ax[1][0] - node[0]) / dl, (ax[1][1] - node[1]) / dl];
      if (out.some(o => o.dir[0] * dir[0] + o.dir[1] * dir[1] > Math.cos(15 * Math.PI / 180))) continue;
      out.push({ axis: ax, t: r, dir });
    }
  }
  return out;
}

/**
 * Koʻcha tarmogʻi tugunlari: (1) yaqin uchlar (≤ 3 m) bitta nuqtaga; (2) boshqa koʻcha yoki mavjud yoʻlga yetmagan / oʻtib ketgan uch —
 * uning oʻqigacha (yoʻl yarim kengligi + 3 m ichida; burilish boʻgʻiniga yaqin boʻlsa — boʻgʻinga); (3) oʻrtasidan kesishgan koʻchalar —
 * umumiy boʻgʻin; (4) har koʻcha tugun boʻgʻinlarida boʻlaklarga ajratiladi; (5) mavjud yoʻlni kesib oʻtgan joyda ham boʻlinadi va
 * yoʻl tugunida ikki «virtual» yoʻl boʻlagi (qatnov w, trotuar sw) qoʻshiladi — chorraha (yoylar, trotuar burchagi) bir xil quriladi.
 */
export function buildNet(list0: ProjStreet[], osm: RoadTarget[]): { /** ulangan, hali boʻlinmagan oʻqlar */ streets: ProjStreet[]; list: ProjStreet[]; virt: { s: ProjStreet; t: RoadTarget }[] } {
  const S = list0.map(s => ({ ...s, axis: s.axis.map(p => [p[0], p[1]] as XY) })).filter(s => s.axis.length >= 2);
  type E = { i: number; k: 0 | 1 };
  const P = (e: E): XY => { const a = S[e.i].axis; return e.k ? a[a.length - 1] : a[0]; };
  const setP = (e: E, q: XY) => { const a = S[e.i].axis; a[e.k ? a.length - 1 : 0] = [q[0], q[1]]; };
  const ends: E[] = []; S.forEach((_, i) => ends.push({ i, k: 0 }, { i, k: 1 }));
  // 1. uch ↔ uch
  const joined = new Set<E>();
  for (const e of ends) {
    if (joined.has(e)) continue;
    const g: E[] = [e];
    for (let m = 0; m < g.length; m++) for (const f of ends) if (!g.includes(f) && f.i !== g[m].i && !joined.has(f) && dist(P(f), P(g[m])) <= NODE_END_TOL) g.push(f);
    if (g.length < 2) continue;
    let c: XY = [g.reduce((t, x) => t + P(x)[0], 0) / g.length, g.reduce((t, x) => t + P(x)[1], 0) / g.length];
    // uchlar tuguni boshqa koʻcha koridori ichida — oʻsha koʻchaning boʻgʻiniga (yaqin boʻlsa) yoki oʻqiga
    const mem = new Set(g.map(x => x.i));
    for (const [j, o] of S.entries()) {
      if (mem.has(j)) continue;
      const h = halfOf(o), v = o.axis.slice(1, -1).find(q => dist(q, c) <= Math.max(h, 1));
      if (v) { c = v; break; }
      const pr = projOn(c, o.axis); if (pr.d < h && [o.axis[0], o.axis[o.axis.length - 1]].every(z => dist(z, pr.q) > 0.5)) { c = pr.q; insertVertex(o.axis, c); break; }
    }
    g.forEach(x => { setP(x, c); joined.add(x); });
  }
  // 2. uch → boshqa koʻcha yoki mavjud yoʻl oʻqi
  for (const e of ends) {
    if (joined.has(e)) continue;
    const s = S[e.i], end = P(e), prev = e.k ? s.axis[s.axis.length - 2] : s.axis[1], sl = dist(end, prev); if (sl < 0.5) continue;
    const u: XY = [(end[0] - prev[0]) / sl, (end[1] - prev[1]) / sl];
    let best: { q: XY; j: number; t: number } | null = null;   // j ≥ 0 — loyiha koʻchasi, −1 — OSM
    const tryLine = (pts: XY[], H: number, j: number) => {
      for (let n = 1; n < pts.length; n++) {
        const r = raySeg(end, u, pts[n - 1], pts[n]); if (!r || r.s < -1e-6 || r.s > 1 + 1e-6 || r.sin < 0.3) continue;
        if (Math.abs(r.t) > H + NODE_EXT || r.t < -(sl - 1)) continue;
        if (!best || Math.abs(r.t) < Math.abs(best.t)) best = { q: [end[0] + u[0] * r.t, end[1] + u[1] * r.t], j, t: r.t };
      }
    };
    S.forEach((o, j) => { if (j !== e.i) tryLine(o.axis, halfOf(o), j); });
    for (const r of osm) if (!outBB(end, r) || lineDist(end, r.pts) < r.w / 2 + r.sw + NODE_EXT) tryLine(r.pts, r.w / 2 + r.sw, -1);
    // nur tegmadi (deyarli parallel yoki burilish boʻgʻini yonida) — uch koridor ichida boʻlsa, eng yaqin boʻgʻin yoki proyeksiya
    if (!best) {
      S.forEach((o, j) => {
        if (j === e.i || best) return;
        const h = halfOf(o), v = o.axis.slice(1, -1).find(q => dist(q, end) <= Math.max(h, 1));
        if (v) { best = { q: v, j, t: 0 }; return; }
        const pr = projOn(end, o.axis), oe = [o.axis[0], o.axis[o.axis.length - 1]];
        if (pr.d < h && oe.every(z => dist(z, pr.q) > 0.5)) best = { q: pr.q, j, t: 0 };   // faqat oʻrtasiga (boshqa koʻcha uchiga emas)
      });
      if (!best) for (const r of osm) { const pr = projOn(end, r.pts); if (pr.d <= r.w / 2 + r.sw) { best = { q: pr.q, j: -1, t: 0 }; break; } }
    }
    if (!best) continue;
    const B = best as { q: XY; j: number; t: number };
    // tugun burilish boʻgʻini yoki uchga yaqin (≤ yarim kenglik / 1 m) — oʻsha boʻgʻin
    let q = B.q;
    if (B.j >= 0) { const o = S[B.j], h = Math.max(1, Math.min(halfOf(o), 6)); const v = o.axis.find(z => dist(z, q) <= h && (z === o.axis[0] || z === o.axis[o.axis.length - 1] ? dist(z, q) <= 1 : true)); if (v) q = v; }
    else {
      // Eng yaqin haqiqiy tugun. Toʻgʻri yoʻldagi yordamchi nuqta oʻqni chetga tortmasin.
      let nearest = 2;
      for (const r of osm) {
        if (outBB(B.q, r)) continue;
        for (let i = 0; i < r.pts.length; i++) {
          const v = r.pts[i], d = dist(v, B.q);
          if (d > nearest) continue;
          if (i > 0 && i + 1 < r.pts.length && d > 0.05) {
            const a = r.pts[i - 1], b = r.pts[i + 1];
            if ((v[0] - a[0]) * (b[0] - v[0]) + (v[1] - a[1]) * (b[1] - v[1]) >= 0.996 * dist(a, v) * dist(v, b)) continue;
          }
          q = v; nearest = d;
        }
      }
    }
    setP(e, q);
    if (B.j >= 0) insertVertex(S[B.j].axis, q);
  }
  // 3. oʻrtasidan kesishgan loyiha koʻchalari — ikkalasiga umumiy boʻgʻin
  for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) {
    const A = S[a].axis, Bx = S[b].axis, add: [number, XY][] = [];
    for (let i = 1; i < A.length; i++) for (let j = 1; j < Bx.length; j++) {
      const dl = dist(A[i - 1], A[i]); if (dl < 1e-6) continue;
      const r = raySeg(A[i - 1], [(A[i][0] - A[i - 1][0]) / dl, (A[i][1] - A[i - 1][1]) / dl], Bx[j - 1], Bx[j]);
      // X aynan bitta koʻchaning oraliq nuqtasiga tushsa ham ikkinchisi boʻlinadi.
      if (!r || r.t < -1e-6 || r.t > dl + 1e-6 || r.s < -1e-6 || r.s > 1 + 1e-6) continue;
      add.push([0, [A[i - 1][0] + (A[i][0] - A[i - 1][0]) * r.t / dl, A[i - 1][1] + (A[i][1] - A[i - 1][1]) * r.t / dl]]);
    }
    for (const [, q] of add) { insertVertex(A, q); insertVertex(Bx, q); }
  }
  // 4. tugun boʻgʻinlarida boʻlish (boshqa koʻchaning boʻgʻini yoki uchi bilan ustma-ust ≤ 5 sm)
  const pieces: ProjStreet[] = [];
  const split = (s: ProjStreet, isNode: (v: XY) => boolean) => {
    const n = s.axis.length, cut: number[] = [];
    for (let i = 1; i < n - 1; i++) if (isNode(s.axis[i])) cut.push(i);
    if (!cut.length) return [s];
    const out: ProjStreet[] = []; let a = 0;
    for (const [k, i] of [...cut, n - 1].entries()) { out.push({ ...s, id: k ? `${s.id}#${k}` : s.id, axis: s.axis.slice(a, i + 1) }); a = i; }
    return out;
  };
  for (const s of S) pieces.push(...split(s, v => S.some(o => o !== s && o.axis.some(q => dist(q, v) <= 0.05))));
  // chorrahadan oʻtib qolgan kalta dum (≤ yarim kenglik, uchi boʻsh) — tashlanadi (uch tugunga yetmay/oʻtib chizilgan)
  const plen = (a: XY[]) => a.reduce((t, p, i) => i ? t + dist(a[i - 1], p) : 0, 0);
  const shared = (q: XY, self: ProjStreet) => pieces.some(o => o !== self && o.axis.some(z => dist(z, q) <= 0.05));
  for (let i = pieces.length - 1; i >= 0; i--) {
    const s = pieces[i], a = s.axis[0], b = s.axis[s.axis.length - 1];
    if (plen(s.axis) <= Math.max(halfOf(s), 3) && shared(a, s) !== shared(b, s)) pieces.splice(i, 1);
  }
  // 5. mavjud yoʻl: kesib oʻtish joyida boʻlish; tugunlar
  const nodes: XY[] = [];
  const addNode = (q: XY) => { if (!nodes.some(n => dist(n, q) <= 1)) nodes.push(q); };
  const list: ProjStreet[] = [];
  for (const s of pieces) {
    const ax = s.axis.map(p => [p[0], p[1]] as XY);
    for (const r of osm) {
      for (let i = 1; i < ax.length; i++) {
        const dl = dist(ax[i - 1], ax[i]); if (dl < 1e-6) continue;
        const u: XY = [(ax[i][0] - ax[i - 1][0]) / dl, (ax[i][1] - ax[i - 1][1]) / dl];
        for (let j = 1; j < r.pts.length; j++) {
          const x = raySeg(ax[i - 1], u, r.pts[j - 1], r.pts[j]);
          if (!x || x.t <= 0.5 || x.t >= dl - 0.5 || x.s < -1e-6 || x.s > 1 + 1e-6 || x.sin < 0.3) continue;
          const q: XY = [ax[i - 1][0] + u[0] * x.t, ax[i - 1][1] + u[1] * x.t]; ax.splice(i, 0, q); addNode(q); break;
        }
      }
    }
    for (const e of ax) if (osm.some(r => !outBB(e, r) && lineDist(e, r.pts) <= 0.1)) addNode(e);
    list.push(...split({ ...s, axis: ax }, v => nodes.some(n => dist(n, v) <= 0.05)));
  }
  // mavjud yoʻlni kesib oʻtib, 15 m dan kam davom etgan boʻsh uch (ANDOZA) — tashlanadi: koʻcha yoʻlga T bilan ulanadi
  const plen2 = (a: XY[]) => a.reduce((t, p, i) => i ? t + dist(a[i - 1], p) : 0, 0);
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i], a = s.axis[0], b = s.axis[s.axis.length - 1];
    const onN = (q: XY) => nodes.some(n => dist(n, q) <= 0.05), shr = (q: XY) => list.some(o => o !== s && o.axis.some(z => dist(z, q) <= 0.05));
    if (plen2(s.axis) <= 15 && ((onN(a) && !shr(b) && !onN(b)) || (onN(b) && !shr(a) && !onN(a))) && list.some(o => o !== s && o.id.split('#')[0] === s.id.split('#')[0])) list.splice(i, 1);
  }
  // 6. virtual yoʻl boʻlaklari (faqat chorraha uchun; chizilmaydi)
  const virt: { s: ProjStreet; t: RoadTarget }[] = [];
  nodes.forEach((n, ni) => virtStubs(n, osm).forEach((v, k) => {
    const parts = (v.t.sw > 0 ? [{ k: 'trotuar', w: v.t.sw }, { k: 'qatnov', w: v.t.w }, { k: 'trotuar', w: v.t.sw }] : [{ k: 'qatnov', w: v.t.w }]) as Part[];
    virt.push({ s: { id: `osm@${ni}#${k}`, axis: v.axis, parts }, t: v.t });
  }));
  return { streets: S, list, virt };
}

/** Qizil chiziq uchun: faqat ikki boʻlak uchrashgan tugunda (burilish) boʻlaklar bitta oʻqqa qoʻshiladi — qizil chiziq burchagi kesishma (miter) bilan */
function redChains(list: ProjStreet[]): { s: ProjStreet; mem: Set<ProjStreet> }[] {
  const key = (p: XY) => `${Math.round(p[0] * 20)},${Math.round(p[1] * 20)}`;
  const deg = new Map<string, number>();
  for (const s of list) for (const [i, v] of s.axis.entries()) deg.set(key(v), (deg.get(key(v)) ?? 0) + (i === 0 || i === s.axis.length - 1 ? 1 : 2));
  const used = new Set<ProjStreet>(), out: { s: ProjStreet; mem: Set<ProjStreet> }[] = [];
  const W = (s: ProjStreet) => halfOf(s).toFixed(2);
  for (const s0 of list) {
    if (used.has(s0)) continue; used.add(s0);
    let ax = [...s0.axis]; const mem = new Set([s0]);
    for (let grow = true; grow;) {
      grow = false;
      for (const k of [0, 1] as const) {
        const e = k === 0 ? ax[0] : ax[ax.length - 1]; if (ax.length > 2 && dist(ax[0], ax[ax.length - 1]) < 0.05) continue;
        // X tugunida bir oʻqning ikki yelkasini birlashtirish keng yoʻlning
        // tashqi burchagini tor koʻchalarning burilish yoyidan chiqarib yuboradi.
        const degree = deg.get(key(e)) ?? 0;
        if (degree >= 4) continue;
        const d2 = degree === 2, base = (o: ProjStreet) => o.id.split('#')[0];
        const nx = list.find(o => !used.has(o) && W(o) === W(s0) && (d2 || base(o) === base(s0)) && (key(o.axis[0]) === key(e) || key(o.axis[o.axis.length - 1]) === key(e)));
        if (!nx) continue;
        used.add(nx); mem.add(nx); grow = true;
        const oa = key(nx.axis[0]) === key(e) ? nx.axis : [...nx.axis].reverse();
        ax = k === 1 ? [...ax, ...oa.slice(1)] : [...[...oa].reverse(), ...ax.slice(1)];
      }
    }
    out.push({ s: { ...s0, axis: ax }, mem });
  }
  return out;
}

/**
 * Mavjud yoʻllarning hudud tashqarisidagi qismi (toza kadr uchun): hudud ichidagi boʻlagi olib tashlanadi. Loyiha koʻchasi uchi hudud ichida
 * shu yoʻlga tushsa (saqlanadigan yoʻlga ulanish) — yoʻl butun qoladi. Oʻzgarish boʻlmasa — null
 */
export function tashqiYollar(roads: StreetIn[], site: XY[][], axes: XY[][]): StreetIn[] | null {
  const uch = axes.filter(a => a.length).flatMap(a => [a[0], a[a.length - 1]]).filter(p => insideRings(p, site)); let ozg = false;
  const out = roads.flatMap(r => {
    const P: XY[] = [r.pts[0]];
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let k = 1; k <= n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    const ich = P.map(p => insideRings(p, site)); if (!ich.includes(true) || uch.some(p => lineDist(p, r.pts) < 1)) return [r];
    ozg = true; const q: StreetIn[] = []; let cur: XY[] = [];
    P.forEach((p, i) => { if (!ich[i]) cur.push(p); if ((ich[i] || i === P.length - 1) && cur.length) { if (cur.length > 1) q.push({ ...r, pts: cur }); cur = []; } });
    return q;
  });
  return ozg ? out : null;
}

/** Bir xil tugun, oʻq va yoylar — maydon hisobi ham, qizil chiziq ham shu yerdan.
 * Hisob uchun asfalt uchburchaklari, balandlik va bezak qatlamlari kerak emas. */
function streetLayout(list0: ProjStreet[], osm: StreetIn[], R0: number, q?: Buf) {
  const half = (s: ProjStreet) => s.parts.reduce((a, p) => a + p.w, 0) / 2;
  const asph = (s: ProjStreet) => s.parts.filter(p => ASPH.test(p.k)).reduce((a, p) => a + p.w, 0);
  /** s uchun ulanish nishonlari: OSM yoʻllari + boshqa loyiha koʻchalari (qatnov kengligi va qizil chiziqgacha masofa bilan) */
  /* OSM: faqat loyiha koʻchalari qamroviga yetadigan yoʻllar (atrof 1,8 km gacha — minglab yoʻl; har nuqtada hammasini
     tekshirish katta uchastkada sahnani daqiqalab qotirardi). Har yoʻlda qamrov qutisi — uzoq nuqtalar darhol oʻtkaziladi. */
  let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity, hm = 0;
  for (const s of list0) { hm = Math.max(hm, half(s)); for (const p of s.axis) { if (p[0] < X0) X0 = p[0]; if (p[1] < Y0) Y0 = p[1]; if (p[0] > X1) X1 = p[0]; if (p[1] > Y1) Y1 = p[1]; } }
  hm = Math.max(hm + NODE_EXT, VIRT_L);
  const osmT = asTargets(osm).map(withBB).filter(r => !(r.bb![2] < X0 - hm || r.bb![0] > X1 + hm || r.bb![3] < Y0 - hm || r.bb![1] > Y1 + hm));
  const net = buildNet(list0, osmT), list = net.list;
  // bitta oʻqdagi burilish yoyi: qizil chiziq, kvartal va hamma tasma shu oʻqdan quriladi
  const turn = list.map(s => ([s.axis[0], s.axis[s.axis.length - 1]] as const).map(e =>
    list.some(o => o !== s && o.axis.some((v, i) => dist(v, e) <= 0.05 || (i > 0 && segDist(e, o.axis[i - 1], v) <= 0.05))) || osmT.some(r => !outBB(e, r) && lineDist(e, r.pts) <= 0.1)) as [boolean, boolean]);
  list.forEach((s, i) => { s.axis = bendAxis(s.axis, s.parts, R0, turn[i]); });
  const own = new Map(list.map(o => [o, withBB({ pts: o.axis, w: asph(o), sw: half(o) - asph(o) / 2 })]));
  const TG = new Map(list.map(s => [s, [...osmT, ...list.filter(o => o !== s).map(o => own.get(o)!)]]));
  const targets = (s: ProjStreet): RoadTarget[] => TG.get(s)!;
  // chorraha: nuqta boshqa koʻcha/yoʻl koridori ichida
  const nearOther = (p: XY, self: ProjStreet) => targets(self).some(r => !outBB(p, r) && lineDist(p, r.pts) <= r.w / 2 + r.sw + 0.5);
  const T = new Map<ProjStreet, ReturnType<typeof trimAtRoads>>(); for (const s of list) T.set(s, trimAtRoads(s.axis, targets(s)));
  // qizil chiziqlar: koridorlar birlashmasining konturi — chorrahada kesishmaydi, uchlari yoʻl chetida
  // 06.11: loyiha koʻchalari tugunida oʻq tugundan qarama-qarshi koʻchalar yarim kengligigacha choʻziladi (koridorlar ustma-ust — tashqi burchak toʻla),
  // mavjud yoʻl tomonida — yoʻl zonasi kesib tashlanadi (cutters)
  const redCorners: XY[][] = [];
  // mavjud yoʻl tugunlaridagi virtual boʻlaklar (chizilmaydi): uch tugunda, nishon — oʻsha yoʻl
  for (const v of net.virt) T.set(v.s, { body: v.s.axis, road: v.s.axis, hit: [v.t, null] });

  /* ---- 05.11 (egasi chizmasi): chorraha = qatnov qismlari birlashmasi; har burchakda ikki qatnov cheti R radiusli yoy bilan
     (ShNQ 2.07.01-23, 341-band: trotuar va ajratuvchi chetidan ≥ 15 m, rekonstruksiyada 5 m gacha); trotuar burchakdan aylanib
     qizil chiziq burchagigacha; yashil tasma, velo, parkovka va daraxtlar yoy boshlanishidan oldin tugaydi; ajratuvchi kesishgan
     qatnovlar chetida yumaloq uch bilan tugaydi. Faqat ≥ 2 loyiha koʻchasi uchi uchrashgan tugunda (T — oʻrtaga ulangan — avvalgidek). */
  type Demand = { offset: number; tangent: number };
  interface JEnd { s: ProjStreet; k: 0 | 1; e: XY; o: XY; n: XY; sg: number; cmin: number; cmax: number; bd: number; sCw: number; sCcw: number; sCore: number; jc?: XY; cw?: Demand; ccw?: Demand }
  const jends: JEnd[] = [];
  const VIRT = new Set(net.virt.map(v => v.s));
  for (const s of [...list, ...VIRT]) {
    const { body, hit } = T.get(s)!; if (s.axis.length < 2) continue;
    const W = half(s) * 2; let o = -W / 2, cmin = Infinity, cmax = -Infinity;
    for (const p of s.parts) { const o0 = o, o1 = o + p.w; o = o1; if (CARR.test(p.k)) { cmin = Math.min(cmin, o0); cmax = Math.max(cmax, o1); } }
    if (!(cmin < cmax)) continue;
    for (const k of [0, 1] as const) {
      if (!hit[k]) continue;
      const e = k === 0 ? s.axis[0] : s.axis[s.axis.length - 1], pv = k === 0 ? s.axis[1] : s.axis[s.axis.length - 2], dl = Math.hypot(pv[0] - e[0], pv[1] - e[1]); if (dl < 0.5) continue;
      const ov: XY = [(pv[0] - e[0]) / dl, (pv[1] - e[1]) / dl], sg = k === 0 ? 1 : -1, be = k === 0 ? body[0] : body[body.length - 1];
      // tashqi (koʻcha ichiga) yoʻnalish oʻqida: chap normal — soat miliga teskari tomon; profil siljishlari koʻcha yoʻnalishiga nisbatan → sg
      jends.push({ s, k, e, o: ov, n: [-ov[1], ov[0]], sg, cmin: sg > 0 ? cmin : -cmax, cmax: sg > 0 ? cmax : -cmin, bd: (be[0] - e[0]) * ov[0] + (be[1] - e[1]) * ov[1], sCw: NaN, sCcw: NaN, sCore: 0 });
    }
  }
  const at = (j: JEnd, sd: number, off: number): XY => [j.e[0] + j.o[0] * sd + j.n[0] * off, j.e[1] + j.o[1] * sd + j.n[1] * off];
  const corner = (A: JEnd, B: JEnd, c: XY) => {
    let ang = Math.atan2(B.o[1], B.o[0]) - Math.atan2(A.o[1], A.o[0]); while (ang <= 1e-6) ang += 2 * Math.PI;
    const PA = at(A, 0, A.cmax), PB = at(B, 0, B.cmin), den = cross(A.o, B.o);
    const d: XY = [PB[0] - PA[0], PB[1] - PA[1]];
    const tA = cross(d, B.o) / den, tB = cross(d, A.o) / den, X = at(A, tA, A.cmax);
    const valid = ang >= 0.3 && ang <= Math.PI * 0.95 && dist(X, c) <= 60 && !(VIRT.has(A.s) && VIRT.has(B.s));
    if (valid) {
      const tangent = R0 / Math.tan(ang / 2);
      A.ccw = { offset: Math.max(0, tA), tangent };
      B.cw = { offset: Math.max(0, tB), tangent };
    }
    return { A, B, ang, PA, PB, den, tA, tB, X, valid };
  };
  // Bir boʻlakning bir tomonidagi ikki yoy uchun umumiy masofa: chorrahalarning
  // qatnov kengliklari ayiriladi, qolgani urinma uzunliklariga mutanosib boʻlinadi.
  // T ning qarshi tomoni ochiq boʻlsa, u yerda ikkinchi yoyga joy ajratilmaydi.
  const available = (j: JEnd, side: 'cw' | 'ccw') => {
    const ax = j.s.axis, demand = j[side]!;
    let L = 0;
    for (let i = j.k ? ax.length - 1 : 0, step = j.k ? -1 : 1; ax[i + step]; i += step) {
      const a = ax[i], b = ax[i + step], length = dist(a, b);
      if ((b[0] - a[0]) * j.o[0] + (b[1] - a[1]) * j.o[1] < 0.996 * length) return L - demand.offset - 0.5;
      L += length;
    }
    const far = jends.find(e => e.s === j.s && e.k !== j.k)?.[side === 'cw' ? 'ccw' : 'cw'];
    const spare = L - demand.offset - (far?.offset ?? 0) - 0.5;
    return far && far.tangent > 0 ? spare * demand.tangent / (demand.tangent + far.tangent) : spare;
  };
  const groups: { grp: JEnd[]; c: XY; corners: ReturnType<typeof corner>[] }[] = [];
  // T shaklida kelgan koʻcha uchining ikki cheti OSM oʻqiga alohida yetadi.
  // Oʻqqa perpendikulyar kesim qiya ulanishda bir tomonda boʻshliq, ikkinchi
  // tomonda esa yoʻl ortiga chiqib ketgan uchburchak qoldiradi.
  const caps = new Map<XY, (off: number, asphalt: boolean) => number>();
  const used = new Set<JEnd>();
  for (const j0 of jends) {
    if (used.has(j0)) continue;
    const grp = jends.filter(j => !used.has(j) && Math.hypot(j.e[0] - j0.e[0], j.e[1] - j0.e[1]) <= 1.5);
    if (grp.length < 2 || grp.every(j => VIRT.has(j.s))) continue;
    grp.forEach(j => used.add(j));
    // virtual (mavjud yoʻl) uchida trotuar burchagi kiruvchi koʻchalar qizil chizigʻigacha
    const hr = Math.max(0, ...grp.filter(j => !VIRT.has(j.s)).map(j => half(j.s)));
    grp.forEach(j => { if (VIRT.has(j.s)) j.bd = hr; });
    const c: XY = [grp.reduce((t, j) => t + j.e[0], 0) / grp.length, grp.reduce((t, j) => t + j.e[1], 0) / grp.length];
    grp.forEach(j => { j.jc = c; });
    const incoming = grp.filter(j => !VIRT.has(j.s));
    if (incoming.length === 1) {
      const j = incoming[0], sides = grp.filter(v => VIRT.has(v.s) && Math.abs(cross(j.o, v.o)) >= 0.3);
      if (sides.length === 2 && sides[0].o[0] * sides[1].o[0] + sides[0].o[1] * sides[1].o[1] < -0.9) {
        caps.set(j.e, (off, asphalt) => {
          const p = at(j, 0, off);
          for (const v of sides) {
            const dot = j.o[0] * v.n[0] + j.o[1] * v.n[1];
            const h = (p[0] - v.e[0]) * v.n[0] + (p[1] - v.e[1]) * v.n[1];
            const d = asphalt ? (dot > 0 ? v.cmax - 0.3 : v.cmin + 0.3) : 0;
            const t = (d - h) / dot, x = at(j, t, off);
            if ((x[0] - v.e[0]) * v.o[0] + (x[1] - v.e[1]) * v.o[1] >= -0.05) return t;
          }
          return 0;
        });
      }
    }
    // Ustma-ust kelgan loyiha va OSM yoʻnalishi bitta qoʻl. Ikki mavjud yoʻl
    // orasidagi yoyni esa fon chizadi, loyiha uni takrorlamaydi.
    const ord = grp.filter(j => !VIRT.has(j.s) || !grp.some(o => !VIRT.has(o.s) && j.o[0] * o.o[0] + j.o[1] * o.o[1] > 0.966))
      .sort((a, b) => Math.atan2(a.o[1], a.o[0]) - Math.atan2(b.o[1], b.o[0]));
    groups.push({ grp, c, corners: ord.length < 2 ? [] : ord.map((a, i) => corner(a, ord[(i + 1) % ord.length], c)) });
  }
  for (const { grp, c, corners } of groups) {
    const core: XY[] = [];
    for (const { A, B, ang, PA, PB, den, tA, tB, X, valid } of corners) {
      core.push(at(A, 0, A.cmin), at(A, 0, A.cmax));
      if (!valid) {
        // deyarli toʻgʻri davom (yoki burchak juda katta) — yoysiz: chetlar uchidan qoʻshiladi
        A.sCcw = Math.max(isNaN(A.sCcw) ? -1 : A.sCcw, -1); B.sCw = Math.max(isNaN(B.sCw) ? -1 : B.sCw, -1);
        // 06.11: burilishning tashqi tomoni (ikki koʻcha uchma-uch, burchak > 180°) — qatnov qismi tugun atrofida yumaloq ulanadi
        if (q && ang > Math.PI * 1.03 && !VIRT.has(A.s) && !VIRT.has(B.s)) {
          const a1 = Math.atan2(PA[1] - c[1], PA[0] - c[0]); let a2 = Math.atan2(PB[1] - c[1], PB[0] - c[0]);
          while (a2 < a1) a2 += 2 * Math.PI;
          const r1 = Math.hypot(PA[0] - c[0], PA[1] - c[1]), r2 = Math.hypot(PB[0] - c[0], PB[1] - c[1]), nS = 12;
          for (let m = 0; m < nS; m++) { const g0 = a1 + (a2 - a1) * m / nS, g1 = a1 + (a2 - a1) * (m + 1) / nS, q0 = r1 + (r2 - r1) * m / nS, q1 = r1 + (r2 - r1) * (m + 1) / nS;
            q.tri(c, [c[0] + Math.cos(g0) * q0, c[1] + Math.sin(g0) * q0], [c[0] + Math.cos(g1) * q1, c[1] + Math.sin(g1) * q1]); }
        }
        continue;
      }
      // burchak: ikki qatnov cheti X da kesishadi; R radiusli yoy (tashqi burchak — trotuar tomoni) bilan aylantiriladi
      // 06.11: yoy urinish nuqtasi koʻcha boʻlagining narigi uchidan oshmasin (qisqa boʻlak, keyin yana chorraha — «tikan» chiqardi):
      // sigʻmasa radius kichraytiriladi
      const R = Math.min(R0, Math.min(available(A, 'ccw'), available(B, 'cw')) * Math.tan(ang / 2));
      const tau = R / Math.tan(ang / 2), bl = Math.hypot(A.o[0] + B.o[0], A.o[1] + B.o[1]) || 1, bis: XY = [(A.o[0] + B.o[0]) / bl, (A.o[1] + B.o[1]) / bl];
      if (R < 0.1 || tA + tau < 0 || tB + tau < 0) continue;
      {
        // 06.11 (egasi: qizil chiziq burchagi ham yoy bilan): qizil chiziqlar burchagi bordyur yoyiga parallel — radius R − (qatnov chetidan qizil chiziqgacha)
        const hA = half(A.s), hB = half(B.s), Rr = R - Math.max(hA - A.cmax, hB + B.cmin);
        const EA = at(A, 0, hA), EB = at(B, 0, -hB), t2 = ((EB[0] - EA[0]) * B.o[1] - (EB[1] - EA[1]) * B.o[0]) / den;
        if (Rr >= 1 && Number.isFinite(t2)) {
          const XR: XY = [EA[0] + A.o[0] * t2, EA[1] + A.o[1] * t2], tr2 = Rr / Math.tan(ang / 2);
          const RA: XY = [XR[0] + A.o[0] * tr2, XR[1] + A.o[1] * tr2], RB: XY = [XR[0] + B.o[0] * tr2, XR[1] + B.o[1] * tr2], Or: XY = [XR[0] + bis[0] * Rr / Math.sin(ang / 2), XR[1] + bis[1] * Rr / Math.sin(ang / 2)];
          let b1 = Math.atan2(RA[1] - Or[1], RA[0] - Or[0]), b2 = Math.atan2(RB[1] - Or[1], RB[0] - Or[0]);
          if (b2 - b1 > Math.PI) b2 -= 2 * Math.PI; if (b1 - b2 > Math.PI) b2 += 2 * Math.PI;
          // uchlari koridor ichiga biroz kiritiladi — birlashmada ustma-ust qirra (nol qalinlikdagi «nayza») qolmasin
          const poly: XY[] = [[XR[0] - bis[0] * 0.5, XR[1] - bis[1] * 0.5], [RA[0] - A.n[0] * 0.05, RA[1] - A.n[1] * 0.05]];
          for (let m = 1; m < 12; m++) { const g = b1 + (b2 - b1) * m / 12; poly.push([Or[0] + Math.cos(g) * Rr, Or[1] + Math.sin(g) * Rr]); }
          poly.push([RB[0] + B.n[0] * 0.05, RB[1] + B.n[1] * 0.05]);
          redCorners.push(poly);
        }
      }
      if (!q) continue;
      const TA: XY = [X[0] + A.o[0] * tau, X[1] + A.o[1] * tau], TB: XY = [X[0] + B.o[0] * tau, X[1] + B.o[1] * tau];
      const O: XY = [X[0] + bis[0] * R / Math.sin(ang / 2), X[1] + bis[1] * R / Math.sin(ang / 2)];
      let a1 = Math.atan2(TA[1] - O[1], TA[0] - O[0]), a2 = Math.atan2(TB[1] - O[1], TB[0] - O[0]);
      if (a2 - a1 > Math.PI) a2 -= 2 * Math.PI; if (a1 - a2 > Math.PI) a2 += 2 * Math.PI;
      const arc: XY[] = [TA]; for (let m = 1; m < 12; m++) { const g = a1 + (a2 - a1) * m / 12; arc.push([O[0] + Math.cos(g) * R, O[1] + Math.sin(g) * R]); } arc.push(TB);
      for (let m = 1; m < arc.length; m++) q.tri(X, arc[m - 1], arc[m]);
      core.push(X);
      const dA = (TA[0] - A.e[0]) * A.o[0] + (TA[1] - A.e[1]) * A.o[1], dB = (TB[0] - B.e[0]) * B.o[0] + (TB[1] - B.e[1]) * B.o[1];
      A.sCcw = Math.max(isNaN(A.sCcw) ? 0 : A.sCcw, dA); B.sCw = Math.max(isNaN(B.sCw) ? 0 : B.sCw, dB);
      const xA = (X[0] - A.e[0]) * A.o[0] + (X[1] - A.e[1]) * A.o[1], xB = (X[0] - B.e[0]) * B.o[0] + (X[1] - B.e[1]) * B.o[1];
      A.sCore = Math.max(A.sCore, xA); B.sCore = Math.max(B.sCore, xB);
    }
    if (!q) continue;
    // markaz: c dan yelpigʻich (bir-birini qoplashi zarar qilmaydi — bitta rang)
    // mavjud yoʻl tugunida yoʻl asfalti ustiga loyiha asfalti chizilmaydi (rangi farq qiladi) — faqat yoylar va kiruvchi qatnov
    const onOsm = grp.some(j => VIRT.has(j.s));
    if (!onOsm) for (let i = 0; i < core.length; i++) q.tri(c, core[i], core[(i + 1) % core.length]);
    // har uch: qatnov qismi (butun eni, ajratuvchi oraligʻi bilan) uchdan kesishgan qatnovlar chetigacha (undan nari — oʻz qatnovi va yoylar)
    for (const j of grp) {
      if (VIRT.has(j.s)) continue;
      const trimmed = T.get(j.s)!, rd = trimmed.road, re = j.k === 0 ? rd[0] : rd[rd.length - 1];
      let r0 = (re[0] - j.e[0]) * j.o[0] + (re[1] - j.e[1]) * j.o[1];
      const cap = caps.get(j.e);
      if (cap) {
        // Toʻgʻri tasma ikki chetdan qisqaroq boʻlganida tugaydi. Qolgan
        // joyni mavjud asfaltga mos qiya ogʻiz toʻldiradi.
        const cut = Math.max(cap(j.cmin, true), cap(j.cmax, true));
        const prev = j.k === 0 ? rd[1] : rd[rd.length - 2];
        if (cut > r0 && cut < dist(j.e, prev)) {
          r0 = cut;
          trimmed.road = rd.slice();
          trimmed.road[j.k === 0 ? 0 : rd.length - 1] = at(j, cut, 0);
        }
      }
      const far = Math.max(j.sCore, r0) + 0.5;
      if (!onOsm) { q.band(j.e, at(j, far, 0), j.cmin, j.cmax); continue; }
      // Qiya tutashuvda ikki chet mavjud asfaltga turli masofada yetadi.
      // Keng koʻchada bir chet oʻq uchidan ham nariga oʻtishi mumkin.
      const mouth = (off: number): XY => {
        if (cap) return at(j, cap(off, true), off);
        const p = at(j, 0, off);
        let d = r0;
        for (const v of grp) {
          if (!VIRT.has(v.s)) continue;
          const dot = j.o[0] * v.n[0] + j.o[1] * v.n[1];
          if (Math.abs(dot) < 0.3) continue;
          const h = (p[0] - v.e[0]) * v.n[0] + (p[1] - v.e[1]) * v.n[1];
          const t = ((dot > 0 ? v.cmax : v.cmin) - h) / dot, x = at(j, t, off);
          if ((x[0] - v.e[0]) * v.o[0] + (x[1] - v.e[1]) * v.o[1] >= -0.05) d = Math.min(d, t);
        }
        return at(j, Math.max(-3 * half(j.s), d), off);
      };
      q.quad(mouth(j.cmin), at(j, far, j.cmin), at(j, far, j.cmax), mouth(j.cmax));
    }
  }
  const jOf = (s: ProjStreet, k: 0 | 1) => jends.find(j => j.s === s && j.k === k && j.jc);
  const free: { e: XY; h: number }[] = [], rc = redChains(list);
  const redAxis = (s: ProjStreet, mem: Set<ProjStreet>): XY[] => {
    // oʻq kesilmaydi: mavjud yoʻl zonasi keyin cutters bilan olib tashlanadi (qiya koʻchada ham ogʻiz yoʻl cheti boʻylab toʻgʻri)
    let ax = s.axis;
    for (const k of [0, 1] as const) {
      const e = k === 0 ? s.axis[0] : s.axis[s.axis.length - 1];
      if (osmT.some(r => !outBB(e, r) && lineDist(e, r.pts) <= r.w / 2 + r.sw)) continue;
      const others = list.filter(o => !mem.has(o) && (dist(o.axis[0], e) <= 0.05 || dist(o.axis[o.axis.length - 1], e) <= 0.05 || o.axis.some(v => dist(v, e) <= 0.05)));
      if (!others.length) { free.push({ e, h: half(s) }); continue; }
      // tugundan oʻtuvchi koʻcha bor (T, burilishdagi T) — choʻzish shart emas (aks holda qiya uch qizil chiziqdan chiqib qoladi)
      if (others.length >= 3 || rc.some(c => c.s !== s && c.s.axis.slice(1, -1).some(v => dist(v, e) <= 0.05))) continue;
      const ext = Math.max(...others.map(half)), pv = k === 0 ? ax[1] : ax[ax.length - 2], dl = dist(e, pv); if (dl < 1e-6) continue;
      const q: XY = [e[0] + (e[0] - pv[0]) / dl * ext, e[1] + (e[1] - pv[1]) / dl * ext];
      ax = k === 0 ? [q, ...ax] : [...ax, q];
    }
    return ax;
  };
  const chains = rc.flatMap(c => {
    const axis = redAxis(c.s, c.mem), h = half(c.s), end = axis.length - 1;
    if (!caps.has(axis[0]) && !caps.has(axis[end])) return [{ axis, half: h }];
    const left = offsetLine(axis, h), right = offsetLine(axis, -h);
    for (const i of [0, end]) {
      const e = axis[i], cap = caps.get(e);
      if (!cap) continue;
      const p = axis[i ? end - 1 : 1], len = dist(e, p);
      if (len < 0.5) continue;
      const shift = (v: XY, off: number): XY => {
        const t = Math.min(len - 0.1, cap(off, false)) / len;
        return [v[0] + (p[0] - e[0]) * t, v[1] + (p[1] - e[1]) * t];
      };
      left[i] = shift(left[i], i ? -h : h);
      right[i] = shift(right[i], i ? h : -h);
    }
    redCorners.push([...left, ...right.reverse()]);
    return [];
  });
  return { footprint: corridorUnion(chains, redCorners), list, half, jOf, nearOther, T, osmT, free };
}

export function streetFootprint(streets: ProjStreet[], curbR: number): MultiPolygon {
  return streetLayout(streets, [], curbR).footprint;
}

export function projectStreetsGeo(list0: ProjStreet[], H: HeightFn, osm: StreetIn[] = [], opt: { curbR?: number; rounds?: EndShape[]; site?: XY[][] } = {}): ProjStreetGeo {
  const R = opt.curbR ?? CURB_R;
  const L: Record<string, Buf> = {}, layer = (k: string, lift: number) => (L[k] ??= new Buf(H, lift));
  const trees: XY[] = [];
  const q = layer('qatnov', 0.12);
  const { footprint, list, half, jOf, nearOther, T, osmT, free } = streetLayout(list0, osm, R, q);
  const circles = opt.rounds?.filter(e => e.kind === 'halqa') ?? [];
  // Parkovka sigʻimini halqagacha emas, uning kirish yoʻlagigacha hisoblaymiz.
  const limits = new Map<ProjStreet, [number, number]>();
  const channels = new Map<ProjStreet, Set<number>>();
  const prepared = prepareRounds(list, circles, H);
  for (const { layout, route } of prepared) for (const [i, b] of layout.arms.entries()) {
    const pair: [number, number] = limits.get(b.street) ?? [0, 0];
    pair[b.end] = b.len;
    limits.set(b.street, pair);
    if (route.coupled.includes(i)) {
      const ends = channels.get(b.street) ?? new Set<number>();
      ends.add(b.end);
      channels.set(b.street, ends);
    }
  }
  const transit = new Map<XY, Map<ProjStreet, TransitEnd[]>>();
  /** tasma: boʻgʻinlari kesishma (miter) bilan — burilish yoyida tirqish ham, tishli chet ham qolmaydi */
  const strip = (b: Buf, ax: XY[], o0: number, o1: number): void => {
    if (ax.length < 3) { if (ax.length === 2) b.band(ax[0], ax[1], o0, o1); return; }
    const l = offsetLine(ax, o0), r = offsetLine(ax, o1);
    for (let i = 1; i < ax.length; i++) {
      const n = Math.max(1, Math.ceil(dist(ax[i - 1], ax[i]) / 20)), at = (a: XY, c: XY, t: number): XY => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
      for (let k = 0; k < n; k++) b.quad(at(l[i - 1], l[i], k / n), at(l[i - 1], l[i], (k + 1) / n), at(r[i - 1], r[i], (k + 1) / n), at(r[i - 1], r[i], k / n));
    }
  };
  /** chiziqni uchidan d masofagacha qisqartirish (k = 0 — boshi, 1 — oxiri) */
  const cutEnd = (ax: XY[], k: 0 | 1, d: number): XY[] => {
    const a = k === 0 ? ax : [...ax].reverse(); let acc = 0;
    for (let i = 1; i < a.length; i++) { const L0 = Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]); if (acc + L0 > d) { const t = (d - acc) / L0, p: XY = [a[i - 1][0] + (a[i][0] - a[i - 1][0]) * t, a[i - 1][1] + (a[i][1] - a[i - 1][1]) * t], r = [p, ...a.slice(i)]; return k === 0 ? r : r.reverse(); } acc += L0; }
    return [];
  };
  for (const s of list) try {
    const W = half(s) * 2, { body, road, hit } = T.get(s)!;
    const J = [jOf(s, 0), jOf(s, 1)];
    // Asfaltning birlashgan qismi (streetLayout): ajratuvchi bu qismga kirib qolmasin.
    const core = J.map((j, k) => j ? Math.max(j.sCore, dist(j.e, road[k ? road.length - 1 : 0])) : 0);
    // oʻrtasi OSM yoʻlni kesib oʻtsa — yoʻl zonasida trotuar/yashil yoʻq (uchlari allaqachon qisqartirilgan)
    const bodies = splitOutside(body, osmT);
    /** chorraha uchida qism qayergacha: tomonga qarab (yoy boshlanishi); yoʻq boʻlsa — tana (qizil chiziq) */
    const partAxis = (o0: number, o1: number, med: boolean, bus = false, parking = false): XY[][] => {
      let ax = s.axis;
      for (const k of [1, 0] as const) {
        // 11.11 (L1, 45° toʻr): qisqa boʻlak bir uchidan qisqartirilib boʻsh qolsa — ikkinchi uchi uchun ax[0] yoʻq edi (TypeError, panel boʻsh)
        if (ax.length < 2 || body.length < 2) return [];
        const j = J[k];
        if (!j) { if (hit[k]) { const be = k === 0 ? body[0] : body[body.length - 1], d = Math.hypot(be[0] - ax[k === 0 ? 0 : ax.length - 1][0], be[1] - ax[k === 0 ? 0 : ax.length - 1][1]); ax = cutEnd(ax, k, d); } continue; }
        const lo = j.sg * o0, hi = j.sg * o1, mid = (lo + hi) / 2;
        const setback = limits.get(s)?.[k] ?? 0;
        // Tutashuvchi markaziy yoʻlak va yonidagi ajratuvchi bitta kesimga keladi.
        const joined = channels.get(s)?.has(k);
        const d = joined && (bus || med) ? setback
          : bus ? Math.max(core[k] + 1.5, setback + 2)
          : med ? Math.max(core[k] + 0.5, setback + 2) + Math.abs(hi - lo) / 2 : mid > j.cmax - 0.01 ? (isNaN(j.sCcw) ? j.bd : j.sCcw + 1) : mid < j.cmin + 0.01 ? (isNaN(j.sCw) ? j.bd : j.sCw + 1) : j.sCore;
        ax = cutEnd(ax, k, Math.max(0, d, parking ? setback : 0));
      }
      return ax.length >= 2 ? splitOutside(ax, osmT) : [];
    };
    let o = -W / 2, aL = Infinity, aR = -Infinity;
    for (const p of s.parts) { const o0 = o, o1 = o + p.w; o = o1; if (ASPH.test(p.k)) { aL = Math.min(aL, o0); aR = Math.max(aR, o1); } }
    o = -W / 2;
    for (const [pi, p] of s.parts.entries()) {
      const o0 = o, o1 = o + p.w; o = o1;
      if (p.k === 'trotuar') continue;
      const med = p.k === 'ajratuvchi', bus = p.k === 'avtobus' || p.k === 'tramvay';
      const b = layer(med ? 'yashil' : p.k, bus ? 0.13 : p.k === 'qatnov' ? 0.12 : 0.1);
      const axs = p.k === 'qatnov' ? [road] : (J[0] || J[1]) ? partAxis(o0, o1, med, bus, p.k === 'parkovka') : bodies;
      if (p.k === 'parkovka') {
        const green = s.parts[pi - 1]?.k === 'yashil' || s.parts[pi + 1]?.k === 'yashil';
        for (const ax of axs) parkingRuns(ax, o0, o1, b, green ? layer('yashil', 0.1) : undefined);
        continue;
      }
      // Transport rangi uzilganida ham qatnov yaxlit. Qisqa oraliqda orolcha sigʻmasa ham asfalt qoladi.
      if (bus || (med && !axs.length)) strip(q, road, o0, o1);
      for (const ax of axs) strip(b, ax, o0, o1);
      // Halqadagi relslar ko‘chaning o‘zidagi izlarga ham tutashadi.
      if (p.k === 'tramvay' && p.w >= 2 && axs.length) {
        const mk = layer('chiziq', 0.14), n = Math.max(1, Math.round(p.w / 3.2));
        for (let j = 0; j < n; j++) for (const d of [-0.7, 0.7]) {
          const y = o0 + (j + 0.5) * p.w / n + d;
          for (const ax of axs) strip(mk, ax, y-0.07, y+0.07);
        }
      }
      if ((med || bus) && axs.length) for (const k of [0, 1] as const) {
        const j = J[k]; if (!j?.jc) continue;
        const ax = axs[k ? axs.length - 1 : 0], end = ax[k ? ax.length - 1 : 0], next = ax[k ? ax.length - 2 : 1];
        const len = dist(end, next); if (len < 0.01) continue;
        const u: XY = [(next[0] - end[0]) / len, (next[1] - end[1]) / len];
        const m = (o0 + o1) / 2 * j.sg, c: XY = [end[0] - u[1] * m, end[1] + u[0] * m];
        if (med) {
          if (channels.get(s)?.has(k)) continue;
          const gap = (end[0] - j.e[0]) * u[0] + (end[1] - j.e[1]) * u[1] - core[k];
          medianTip(c, u, p.w / 2, gap, b, q);
        } else {
          // OSM zonasi yoki burilish kesib tashlagan uzoq tasmani tugunga choʻzmaymiz.
          if (limits.get(s)?.[k] || dist(end, j.e) > core[k] + 2 || u[0] * j.o[0] + u[1] * j.o[1] < 0.99) continue;
          const node = transit.get(j.jc) ?? new Map<ProjStreet, TransitEnd[]>();
          const bands = node.get(s) ?? [];
          bands.push({ b, c, u, m, w: p.w });
          node.set(s, bands); transit.set(j.jc, node);
        }
      }
      if (p.daraxt !== false && ((p.k === 'yashil' && p.w >= 1.4) || (p.k === 'ajratuvchi' && p.w >= 3))) {
        const mid = (o0 + o1) / 2;
        // chorraha uchida daraxtlar yashil tasma tugashidan 2 m oldin (koʻrinish uchburchagi)
        const tax = (J[0] || J[1]) ? partAxis(o0, o1, med).map(a => a.length >= 2 ? (J[0] ? cutEnd(a, 0, 2) : a) : a).map(a => a.length >= 2 && J[1] ? cutEnd(a, 1, 2) : a).filter(a => a.length >= 2) : [body];
        for (const tb of tax) for (let i = 1, run = 0; i < tb.length; i++) {
          const a = tb[i - 1], c = tb[i], dx = c[0] - a[0], dy = c[1] - a[1], Ls = Math.hypot(dx, dy);
          if (Ls < 4) {   // burilish yoyi kalta boʻgʻinlardan iborat: daraxt har ~8 m da
            run += Ls; if (run < 8 || i === tb.length - 1) continue; run = 0;
            const q2: XY = [(a[0] + c[0]) / 2 - dy / Ls * mid, (a[1] + c[1]) / 2 + dx / Ls * mid]; if ((J[0] || J[1]) || !nearOther(q2, s)) trees.push(q2); continue;
          }
          run = 0;
          for (let t = 4; t < Ls - 3; t += 8) { const q2: XY = [a[0] + dx / Ls * t - dy / Ls * mid, a[1] + dy / Ls * t + dx / Ls * mid]; if (!(J[0] || J[1]) && nearOther(q2, s)) continue; trees.push(q2); }
        }
      }
      if (p.k === 'qatnov' && (p.lanes ?? 1) >= 2) {
        const lanes = p.lanes!, lw = p.w / lanes, mk = layer('chiziq', 0.14);
        for (let i = 1, run = 0; i < road.length; i++) {
          const a = road[i - 1], c = road[i], dx = c[0] - a[0], dy = c[1] - a[1], Ls = Math.hypot(dx, dy);
          if (Ls < 4) {   // yoyda uzuq chiziq: har ~9 m da bitta boʻgʻin boʻyalgan
            run += Ls; if (run < 9 || i === road.length - 1) continue; run = 0;
            for (let k = 1; k < lanes; k++) { const off = o0 + k * lw, m: XY = [(a[0] + c[0]) / 2 - dy / Ls * off, (a[1] + c[1]) / 2 + dx / Ls * off]; if (!nearOther(m, s)) mk.band(a, c, off - 0.07, off + 0.07); }
            continue;
          }
          run = 0;
          const ux = dx / Ls, uy = dy / Ls, P = (t: number): XY => [a[0] + ux * t, a[1] + uy * t];
          const t0 = i === 1 && hit[0] ? 4 : 0, t1 = Ls - (i === road.length - 1 && hit[1] ? 4 : 0);
          for (let k = 1; k < lanes; k++) { const off = o0 + k * lw; for (let t = t0; t < t1; t += 9) { const m = P(t + 1.5); if (nearOther([m[0] - uy * off, m[1] + ux * off], s)) continue; mk.band(P(t), P(Math.min(t1, t + 3)), off - 0.07, off + 0.07); } }
        }
      }
    }
    // bordyur kesigi (T — boshqa koʻcha oʻrtasiga yoki OSM yoʻlga ulangan uch): asfalt burchaklari yoy bilan toʻldiriladi
    if (aL < aR) for (const [k, tgt] of hit.entries()) {
      if (!tgt || s.axis.length < 2 || J[k as 0 | 1]) continue;
      const end = k === 0 ? s.axis[0] : s.axis[s.axis.length - 1], prev = k === 0 ? s.axis[1] : s.axis[s.axis.length - 2];
      for (const poly of curbFillets(end, prev, aL, aR, tgt, R)) for (let i = 1; i < poly.length - 1; i++) q.tri(poly[0], poly[i], poly[i + 1]);
    }
  } catch (e) { console.warn('[L1] buzuq koʻcha geometriyasi oʻtkazib yuborildi', s.id, e); }   // 11.11: bitta buzuq koʻcha butun sahnani (va panelni) toʻxtatmasin
  for (const node of transit.values()) joinTransit([...node.values()]);
  // Oʻqni qisqartirish keng yoki qiya koʻchaning burchagini asfaltda qoldiradi.
  // Trotuar, uning tagligi va qizil chiziq bitta kesilgan koʻpburchakdan, teshiklari bilan.
  const full = circles.length ? safeUnion([footprint, ...circles.map(e => [close(e.outer)])]) : footprint;
  const base = cutCorridors(full, osmT.map(r => ({ axis: r.pts, half: r.w / 2 + r.sw }))).map(p => p.map(open));
  const tw = layer('trotuar', 0.08);
  for (const poly of base) {
    const [outer, ...holes] = poly.map(r => r.map(([x, y]) => new Vector2(x, y))), points = poly.flat();
    for (const [a, b, c] of ShapeUtils.triangulateShape(outer, holes)) tw.tri(points[a], points[b], points[c]);
  }
  const redRings = base.flat();
  /* 06.11 (egasi genplanida yashil «×»): qizil chiziq koʻcha ogʻzini yopmaydi — mavjud yoʻl zonasi chegarasidagi va berk uchdagi
     (koʻndalang) qirralar olib tashlanadi; natija — ochiq siniq chiziqlar (yopiq halqa boʻlsa — birinchi nuqta oxirida takrorlanadi) */
  const dropEdge = (a: XY, b: XY) => {
    const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (osmT.some(r => !outBB(m, r) && Math.abs(lineDist(m, r.pts) - (r.w / 2 + r.sw)) < 0.6)) return true;
    return free.some(f => dist(f.e, m) < 0.2 && Math.abs(dist(a, b) - 2 * f.h) < 0.3 + f.h);
  };
  const red: XY[][] = [];
  const ringA = (r: XY[]) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(a / 2); };
  for (const r of redRings) {
    if (ringA(r) < 25) continue;   // yoʻl zonasi kesgandan keyin qolgan mayda boʻlak (burchak yoyi qoldigʻi) — qizil chiziq emas
    const n = r.length, keep = r.map((a, i) => !dropEdge(a, r[(i + 1) % n]));
    const f = keep.indexOf(false);
    if (f < 0) { red.push([...r, r[0]]); continue; }
    let cur: XY[] = [];
    for (let k = 1; k <= n; k++) {
      const i = (f + k) % n;
      if (keep[i]) { if (!cur.length) cur.push(r[i]); cur.push(r[(i + 1) % n]); }
      else if (cur.length) { red.push(cur); cur = []; }
    }
    if (cur.length >= 2) red.push(cur);
  }
  const layers: Record<string, number[]> = {}; for (const k in L) layers[k] = L[k].p;
  const sg = { layers, trees, red, base, footprint: full };
  if (circles.length) applyRounds(sg, prepared, H, opt.site);
  if (opt.site?.length && osm.length) {
    const edges = streetEdges(opt.site, osm);
    if (edges.mask.length) {
      // OSM burchagi faqat chizma uchun. Loyiha yoʻlining ogʻzini qizil chiziq yopmasin.
      const hide = edges.mask.flat(), planned = full.flat();
      sg.red = red.flatMap(l => clipLineToRings(l, hide, true))
        .concat(edges.red.flatMap(l => clipLineToRings(l, planned, true)));
      sg.footprint = safeUnion([full, edges.mask]);
      const asphalt = new Buf(H, 0.12);
      fillPolys(asphalt, edges.asphalt);
      fillPolys(tw, edges.walk);
      sg.layers.qatnov = asphalt.p.concat(sg.layers.qatnov);
    }
  }
  return sg;
}

/** Parkovka sigʻimi profil boʻyicha emas, yoylar va mavjud yoʻllardan keyin qolgan joy boʻyicha.
 * 6 m — Koʻchasozdagi parallel joy qadami. Yashil qoʻshnisi yoʻq boʻlsa trotuar tagligi qoladi. */
function parkingRuns(ax: XY[], lo: number, hi: number, parking: Buf, green?: Buf) {
  let start = 0, length = 0, dir: XY | undefined;
  const flush = (end: number) => {
    const b = hi - lo >= 1.8 - 1e-6 && length >= 6 - 1e-6 ? parking : green;
    if (b) for (let j = start + 1; j <= end; j++) b.band(ax[j - 1], ax[j], lo, hi);
    start = end; length = 0; dir = undefined;
  };
  for (let i = 1; i < ax.length; i++) {
    const a = ax[i - 1], b = ax[i], l = dist(a, b); if (l < 0.01) continue;
    const u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    // Bitta joyni keskin burilishning ikki tomoniga taqsimlab boʻlmaydi.
    if (dir && dir[0] * u[0] + dir[1] * u[1] < Math.cos(Math.PI / 18)) flush(i - 1);
    dir ??= u; length += l;
  }
  flush(ax.length - 1);
}

/** Ajratuvchi yarim doira bilan tugaydi. Yon choʻntaklarida trotuar ochilib qolmasin. */
function medianTip(c: XY, u: XY, r: number, gap: number, green: Buf, asphalt: Buf) {
  const at = (x: number, y: number): XY => [c[0] + x * u[0] - y * u[1], c[1] + x * u[1] + y * u[0]];
  if (gap > r) asphalt.band(at(-gap, 0), at(-r, 0), -r, r);
  for (const side of [-1, 1]) {
    const arc = Array.from({ length: 7 }, (_, i) => at(-r * Math.sin(i * Math.PI / 12), side * r * Math.cos(i * Math.PI / 12)));
    green.fan(c, arc); asphalt.fan(at(-r, side * r), arc);
  }
}

interface TransitEnd { b: Buf; c: XY; u: XY; m: number; w: number }

/** Faqat qarama-qarshi, turi va joylashuvi mos boʻlgan tasmalarni tutashtiramiz.
 * Ikki yoʻnalish kesishsa ustuvorlik nomaʼlum — chorraha ichida umumiy asfalt qoladi. */
function joinTransit(arms: TransitEnd[][]) {
  for (const arm of arms) arm.sort((a, b) => a.m - b.m);
  let matches: [TransitEnd, TransitEnd][] | undefined;
  for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) {
    const a = arms[i], b = arms[j];
    if (a.length !== b.length) continue;
    const pairs = a.map((x, k): [TransitEnd, TransitEnd] => [x, b[b.length - 1 - k]]);
    if (!pairs.every(([x, y]) => x.b === y.b && x.u[0] * y.u[0] + x.u[1] * y.u[1] <= -Math.cos(Math.PI / 6)
      && Math.abs(x.m + y.m) <= Math.min(x.w, y.w) / 2 && Math.max(x.w, y.w) <= Math.min(x.w, y.w) * 1.35)) continue;
    if (matches) return;
    matches = pairs;
  }
  for (const [a, b] of matches ?? []) {
    // Kubik Beze chetlari ikkala kirish yoʻnalishiga urinadi, eni asta almashadi.
    const d = dist(a.c, b.c) / 3;
    const edge = (p: TransitEnd, side: number): XY => [p.c[0] - p.u[1] * side * p.w / 2, p.c[1] + p.u[0] * side * p.w / 2];
    const path = (side: number, t: number): XY => {
      const l = edge(a, side), r = edge(b, -side), s = 1 - t;
      const f = (k: 0 | 1) => s * s * (1 + 2 * t) * l[k] + t * t * (1 + 2 * s) * r[k] - 3 * s * t * d * (s * a.u[k] + t * b.u[k]);
      return [f(0), f(1)];
    };
    let lo = path(-1, 0), hi = path(1, 0);
    for (let k = 1; k <= 8; k++) {
      const l = path(-1, k / 8), h = path(1, k / 8);
      a.b.quad(lo, l, h, hi); lo = l; hi = h;
    }
  }
}
