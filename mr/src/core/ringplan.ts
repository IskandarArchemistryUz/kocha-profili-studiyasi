/**
 * Umumiy joy atrofidagi kvartiralar halqasi (23.12.2026, egasi «Qayerdan?» albomining qogʻoz nusxasida chizgan qoida: kichik villa va minora, pona, trapetsiya,
 * beshburchak, doira va boshqa zanjirga tushmaydigan shakllar).
 *
 * Avval bunday bino eski usulga tushardi: yadro oʻrtaga qoʻyilar, atrofida 2,2–3 m li tasma qolar, 12 × 12 m li villaning butun qavati bitta kvartira boʻlardi.
 * Egasining chizmasi hamma shaklda bitta fikr:
 *  — zina, liftlar, xoll va yoʻlak — bitta ixcham jism; zina fasadda (28 m gacha binoda derazali: ShNQ 2.08.01-24, 168-band);
 *  — jism bilan fasad orasidagi halqa devorlar bilan boʻlinadi: devor jism burchagidan yoki modul chizigʻidan fasadga tik chiqadi;
 *  — yoʻlak uchlari berk: uchidagi kvartira yoʻlakni oʻrab, fasaddan fasadgacha oʻtadi;
 *  — egri yoki oʻtkir qoldiq — balkon.
 *
 * Bu modul faqat geometriya: jism variantlari va halqaning eng arzon boʻlinishi (dinamik dasturlash). Tekshirish va tanlash — sectionplan.ringIn da.
 */
import polygonClipping from 'polygon-clipping';
import { area, signedArea, type XY } from './geo';
import { mopUnion } from './chainplan';
import { flatCost, lines, NET, type AxisOpts } from './axisplan';
import type { PlanRoom, RuleApt, RulePlan, RuleSection } from './sectionplan';

/** Oʻqlarga parallel toʻrtburchak: x0, x1, y0, y1 */
export type Box = [x0: number, x1: number, y0: number, y1: number];
type Side = 'u' | 'd' | 'l' | 'r';
/** Umumiy joylar jismi: open — yoʻlak va xoll (kvartira eshigi shu yerga ochiladi; lob — lift oldi xolli, glaze — fasadda derazasi bor), lift.to — eshigi qaysi tomonda */
export interface Body { id: string; open: { b: Box; lob?: boolean; glaze?: boolean }[]; stair: Box[]; lift: { b: Box; to: Side }[]; store: Box[] }
export interface RingOpts extends AxisOpts { /** bir holatdagi binoda oʻlchangan kvartira shakllari: jism surilganda ham koʻp kvartira oʻzgarmaydi */ shapes?: Map<string, { thin: number; deep: number }>; /** fasad nuqtasi ochiqmi (qoʻshni bino yoki chok emas) */ open?: (p: XY) => boolean }
export interface RingPlan { plan: RulePlan; ring: XY[]; id: string; score: number }

const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]], cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0], dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ccw = (r: XY[]): XY[] => signedArea(r) < 0 ? [...r].reverse() : r, rect = ([a, b, c, d]: Box): XY[] => [[a, c], [b, c], [b, d], [a, d]];
/** nuqtadan kesmagacha masofa */
const off = (p: XY, a: XY, b: XY): number => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };
/** nuqta kesmadan FAR m dan uzoqmi (ildizsiz, kataklar sikli uchun) */
const away = (x: number, y: number, a: XY, b: XY): boolean => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), ex = a[0] + dx * t - x, ey = a[1] + dy * t - y; return ex * ex + ey * ey > FAR * FAR; };
const uniq = (v: number[], gap = 1e-3): number[] => { const s = [...v].sort((a, b) => a - b), out: number[] = []; for (const x of s) if (!out.length || x - out[out.length - 1] > gap) out.push(x); return out; };
export const convex = (P: XY[]): boolean => P.every((p, i) => cross(sub(P[(i + 1) % P.length], p), sub(P[(i + 2) % P.length], P[(i + 1) % P.length])) > -1e-6);

/** Toʻrtburchaklar birlashmasining konturi (soat miliga teskari); boʻlaklari ajralgan yoki teshikli boʻlsa — null */
export function outline(bs: Box[]): XY[] | null {
  const xs = uniq(bs.flatMap(b => [b[0], b[1]])), ys = uniq(bs.flatMap(b => [b[2], b[3]])), nx = xs.length - 1, ny = ys.length - 1, on = new Uint8Array(Math.max(0, nx * ny));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2; if (bs.some(b => x > b[0] && x < b[1] && y > b[2] && y < b[3])) on[i * ny + j] = 1; }
  const at = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < ny && on[i * ny + j] === 1, W = ny + 1, next = new Map<number, number>(); let bad = false;
  const edge = (i0: number, j0: number, i1: number, j1: number) => { const k = i0 * W + j0; if (next.has(k)) bad = true; next.set(k, i1 * W + j1); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (at(i, j)) {
    if (!at(i, j - 1)) edge(i, j, i + 1, j); if (!at(i + 1, j)) edge(i + 1, j, i + 1, j + 1); if (!at(i, j + 1)) edge(i + 1, j + 1, i, j + 1); if (!at(i - 1, j)) edge(i, j + 1, i, j);
  }
  if (bad || !next.size) return null; const s0 = next.keys().next().value!, r: XY[] = []; let k = s0, n = 0;
  do { r.push([xs[Math.floor(k / W)], ys[k % W]]); k = next.get(k)!; n++; } while (k !== s0 && n <= next.size); if (n !== next.size) return null;
  return r.filter((p, i) => Math.abs(cross(sub(p, r[(i + r.length - 1) % r.length]), sub(r[(i + 1) % r.length], p))) > 1e-9);
}
/** konturning bino ichidagi qismi; bir necha boʻlakka ajralsa — null */
function within(q: XY[], P: XY[], cvx: boolean): XY[] | null {
  if (!cvx) {
    try { const R = (r: XY[]) => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])], m = polygonClipping.intersection(R(q), R(P)); return m.length === 1 && m[0].length === 1 ? m[0][0].slice(0, -1).map((p): XY => [p[0], p[1]]) : null; } catch { return null; }
  }
  let r = q;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = dist(a, b) || 1, side = (p: XY) => cross(sub(b, a), sub(p, a)) / l; if (r.every(p => side(p) > -1e-4)) continue;
    const out: XY[] = []; r.forEach((p, k) => { const n = r[(k + 1) % r.length], d0 = side(p), d1 = side(n); if (d0 >= 0) out.push(p); if (d0 >= 0 !== d1 >= 0) { const t = d0 / (d0 - d1); out.push([p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t]); } }); r = out; if (r.length < 3) return null;
  }
  return r.filter((p, i) => dist(p, r[(i + 1) % r.length]) > 1e-3);
}

/** Siniq chiziq va uning boshidan masofalar */
interface Chain { p: XY[]; s: number[]; L: number }
const chain = (p: XY[]): Chain => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + dist(p[i - 1], p[i])); return { p, s, L: s[s.length - 1] }; };
const point = (c: Chain, s: number): XY => { let k = 1; while (k < c.p.length - 1 && c.s[k] < s) k++; const l = c.s[k] - c.s[k - 1] || 1, t = Math.max(0, Math.min(1, (s - c.s[k - 1]) / l)); return [c.p[k - 1][0] + (c.p[k][0] - c.p[k - 1][0]) * t, c.p[k - 1][1] + (c.p[k][1] - c.p[k - 1][1]) * t]; };
const between = (c: Chain, a: number, b: number): XY[] => c.p.filter((_, k) => c.s[k] > a + 1e-3 && c.s[k] < b - 1e-3);

const GRID = 0.45, WIDE = 6, FAR = 7.5;
/** Kvartira shakli: 2,7 × 2,7 m kvadrat sigʻmaydigan tor joylar va derazadan 7,5 m dan uzoq joylar, m² */
function shape(r: XY[], seg: [XY, XY][]): { thin: number; deep: number } {
  const xs = r.map(p => p[0]), ys = r.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), nx = Math.ceil((Math.max(...xs) - x0) / GRID), ny = Math.ceil((Math.max(...ys) - y0) / GRID), on = new Uint8Array(nx * ny); let n = 0;
  for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) * GRID, c: number[] = []; for (let k = 0; k < r.length; k++) { const p = r[k], q = r[(k + 1) % r.length]; if (p[0] > x !== q[0] > x) c.push(p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])); } c.sort((a, b) => a - b);
    for (let k = 0; k + 1 < c.length; k += 2) for (let j = Math.max(0, Math.ceil((c[k] - y0) / GRID - 0.5)); j < ny && y0 + (j + 0.5) * GRID < c[k + 1]; j++) if (!on[i * ny + j]) { on[i * ny + j] = 1; n++; }
  }
  // WIDE × WIDE toʻla kvadratlar bilan qoplangan kataklar: avval kvadrat burchaklari (ustun va qator boʻyicha uzluksiz kataklar soni), soʻng ular shu oʻlchamga kengaytiriladi
  const run = new Uint8Array(nx * ny), cov = new Uint8Array(nx * ny); let c = 0;
  for (let i = nx - 1; i >= 0; i--) for (let j = ny - 1, k = 0; j >= 0; j--) { const q = i * ny + j; k = on[q] ? k + 1 : 0; if (k >= WIDE) run[q] = i === nx - 1 ? 1 : Math.min(WIDE, run[q + ny] + 1); }
  for (let i = 0; i < nx; i++) for (let j = 0, k = 0; j < ny; j++) { const q = i * ny + j; if (run[q] >= WIDE) k = WIDE; else if (k) k--; cov[q] = k ? WIDE : i && cov[q - ny] ? cov[q - ny] - 1 : 0; if (cov[q]) c++; }
  let d = 0; if (seg.length && r.some(p => seg.every(([a, b]) => off(p, a, b) > FAR))) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (on[i * ny + j]) { const x = x0 + (i + 0.5) * GRID, y = y0 + (j + 0.5) * GRID; if (seg.every(([a, b]) => away(x, y, a, b))) d++; }
  return { thin: (n - c) * GRID * GRID, deep: d * GRID * GRID };
}

const DOOR = 0.95, MAXA = 135, DEEP = 10.4;
/** Halqani kvartiralarga boʻlish: P — bino konturi, b — umumiy joylar; boʻlinmasa — null */
export function ringNode(P0: XY[], b: Body, o: RingOpts): RingPlan | null {
  const P = ccw(P0), cvx = convex(P), n = P.length, all = [...b.open.map(q => q.b), ...b.stair, ...b.lift.map(l => l.b), ...b.store], U0 = outline(all), U = U0 && within(U0, P, cvx); if (!U) return null;
  const inP = (q: Box): XY[] | null => within(rect(q), P, cvx);
  for (const l of b.lift) { const c = inP(l.b); if (!c || area(c) < (l.b[1] - l.b[0]) * (l.b[3] - l.b[2]) - 0.02) return null; }
  for (const q of b.stair) { const c = inP(q); if (!c || area(c) < o.sl * o.sw - 0.05) return null; }     // qiya fasadda zina kesik, lekin toʻliq uzunlikda
  // ---- jism konturi: fasadda yotgan qirralari va ular orasidagi zanjirlar ----
  const m = U.length, u = (k: number) => U[(k % m + m) % m], onF = U.map((a, k) => P.some((p, i) => { const q = P[(i + 1) % n]; return off(a, p, q) < 0.02 && off(u(k + 1), p, q) < 0.02; })), starts = onF.map((f, k) => f && !onF[(k + 1) % m] ? k + 1 : -1).filter(k => k >= 0), loop = !starts.length;
  if (loop && onF.some(f => f)) return null;
  const where = (p: XY): [number, number] => { let e = 0, d = Infinity; P.forEach((a, i) => { const q = off(p, a, P[(i + 1) % n]); if (q < d - 1e-6) { d = q; e = i; } }); return [e, dist(P[e], p)]; };
  const parts: { body: Chain; face: Chain }[] = loop ? [{ body: chain([...U, ...U, U[0]]), face: chain([...P, ...P, P[0]]) }] : starts.map(k => {
    const body: XY[] = [u(k)]; let i = k; while (!onF[i % m]) body.push(u(++i)); const A = body[0], B = body[body.length - 1], [ea, sa] = where(A), [eb, sb] = where(B), face: XY[] = [A]; let e = ea; if (!(ea === eb && sb > sa + 1e-3)) do { e = (e + 1) % n; if (dist(P[e], face[face.length - 1]) > 1e-3) face.push(P[e]); } while (e !== eb); if (dist(face[face.length - 1], B) > 1e-3) face.push(B);
    return { body: chain(body), face: chain(face) };
  });
  // ---- devor chiziqlari: jism burchaklari, bino chetlari va ular orasidagi modullar ----
  const axis = (k: 0 | 1): number[] => { const v = P.map(p => p[k]), pins = uniq([Math.min(...v), Math.max(...v), ...U.map(p => p[k])], 0.3); return pins.flatMap((x, i) => { if (!i) return [x]; const l = x - pins[i - 1] < 5.5 ? null : lines(pins[i - 1], x); return l ? l.slice(1) : [x]; }); };
  const X = axis(0), Y = axis(1);
  type Ray = { t: number; s: number }; type Flat = { cost: number; ring: XY[]; a: number; door: XY };
  const flats: Flat[] = [], used: [XY, XY][] = []; let score = 0; const core = b.stair.length ? rect(b.stair[0]) : U, C: XY = [core.reduce((t, p) => t + p[0], 0) / core.length, core.reduce((t, p) => t + p[1], 0) / core.length];
  for (const { body, face } of parts) {
    const T = loop ? body.L / 2 : body.L, S = loop ? face.L / 2 : face.L, nb = loop ? m : body.p.length - 1, nf = loop ? n : face.p.length - 1;
    /** p dan d yoʻnalishida birinchi uchragan fasad nuqtasi (jismga urilsa — null) */
    const shoot = (p: XY, d: XY): number | null => {
      const hit = (c: Chain, k: number): number | null => { const a = c.p[k], w = sub(c.p[k + 1], a), z = cross(d, w); if (Math.abs(z) < 1e-9) return null; const q = sub(a, p), t = cross(q, w) / z, v = cross(q, d) / z; return t > 0.05 && v > -1e-6 && v < 1 + 1e-6 ? t : null; };
      let best = Infinity, s = 0; for (let k = 0; k < nf; k++) { const t = hit(face, k); if (t != null && t < best) { best = t; s = face.s[k] + dist(face.p[k], [p[0] + d[0] * t, p[1] + d[1] * t]); } } if (!isFinite(best) || best < 2.6) return null;
      for (let k = 0; k < nb; k++) { const t = hit(body, k); if (t != null && t < best) return null; } return s;
    };
    // ---- eshik ochiladigan va liftga tegadigan oraliqlar ----
    const span = (qs: Box[]): [number, number][] => { const out: [number, number][] = []; for (let k = 0; k < nb; k++) { const a = body.p[k], e = body.p[k + 1], h = Math.abs(a[1] - e[1]) < 1e-3, d = h ? Math.sign(e[0] - a[0]) : Math.sign(e[1] - a[1]), l = dist(a, e), got: [number, number][] = []; if (!h && Math.abs(a[0] - e[0]) > 1e-3) continue;
      // jism chap tomonda: chapdan oʻngga (d > 0) yurganda pastki qirra — toʻrtburchakning pasti
      for (const q of qs) { const line = h ? (d > 0 ? q[2] : q[3]) : (d > 0 ? q[1] : q[0]); if (Math.abs(line - (h ? a[1] : a[0])) > 1e-3) continue; const f = (v: number) => (v - (h ? a[0] : a[1])) * d, x = [f(h ? q[0] : q[2]), f(h ? q[1] : q[3])].sort((p, r) => p - r), lo = Math.max(0, x[0]), hi = Math.min(l, x[1]); if (hi - lo > 0.01) got.push([lo, hi]); }
      got.sort((p, q) => p[0] - q[0]); const mer: [number, number][] = []; for (const g of got) { const z = mer[mer.length - 1]; if (z && g[0] < z[1] + 0.01) z[1] = Math.max(z[1], g[1]); else mer.push([...g]); } out.push(...mer.map((g): [number, number] => [g[0] + body.s[k], g[1] + body.s[k]])); } return loop ? [...out, ...out.map((g): [number, number] => [g[0] + T, g[1] + T])] : out; };
    const doors = span(b.open.map(q => q.b)), shafts = span(b.lift.map(l => l.b));
    // ---- nurlar ----
    let rays: Ray[] = [];
    for (let k = 0; k < nb; k++) {
      const a = body.p[k], e = body.p[k + 1], l = dist(a, e), d: XY = [(e[0] - a[0]) / l, (e[1] - a[1]) / l], out: XY = [d[1], -d[0]], h = Math.abs(d[0]) > 0.999, prev = loop ? body.p[(k + m - 1) % m] : body.p[k - 1], nxt = loop ? body.p[k + 2] : body.p[k + 2];
      const c0 = !!prev && cross(sub(a, prev), d) > 1e-6, c1 = !!nxt && cross(d, sub(nxt, e)) > 1e-6, at: number[] = [...(c0 ? [0] : []), ...(c1 ? [l] : [])];
      for (const v of h ? X : Y) { const q = (v - (h ? a[0] : a[1])) * (h ? d[0] : d[1]); if (q > 0.3 && q < l - 0.3) at.push(q); } if (c0 && c1 && l < 3.4) at.push(l / 2);
      for (const q of at) { const s = shoot([a[0] + d[0] * q, a[1] + d[1] * q], out); if (s != null) rays.push({ t: body.s[k] + q, s }); }
    }
    if (loop) { rays.sort((a, b2) => a.t - b2.t); let last: number | null = null; for (const r of rays) { if (r.t > T - 1e-6) r.t -= T; } rays.sort((a, b2) => a.t - b2.t || a.s - b2.s); for (const r of rays) { if (last != null) r.s += S * Math.round((last - r.s) / S); last = r.s; } const lo = Math.min(...rays.map(r => r.s)); rays.forEach(r => { r.s -= S * Math.floor(lo / S); }); rays = [...rays, ...rays.map(r => ({ t: r.t + T, s: r.s + S }))]; }
    rays.sort((a, b2) => a.t - b2.t || a.s - b2.s); rays = rays.filter((r, i) => !i || r.t - rays[i - 1].t > 0.05 || Math.abs(r.s - rays[i - 1].s) > 0.1);
    if (!loop) rays = [{ t: 0, s: 0 }, ...rays, { t: T, s: S }];
    // ---- bitta kvartira: i- va j-nur orasidagi boʻlak ----
    const memo = new Map<number, Flat | null | 0>(), low = new Map<number, number>(), N = rays.length;
    /** null — yaramaydi, 0 — juda katta (keyingi nurlar ham) */
    const flat = (i: number, j: number, cap = Infinity): Flat | null | 0 => {
      const key = i * N + j, got = memo.get(key); if (got !== undefined) return got; const lo = low.get(key); if (lo !== undefined && lo >= cap) return null; const put = (f: Flat | null | 0) => { memo.set(key, f); return f; };
      const a = rays[i], z = rays[j]; if (z.s < a.s - 1e-6 || z.t < a.t + 0.01) return put(null);
      const wrap = (c: Chain, x: number, y: number, per: number): XY[] => { if (!loop || y <= c.L) return [point(c, x), ...between(c, x, y), point(c, y)]; const k = Math.floor(x / per); return [point(c, x - k * per), ...between(c, x - k * per, y - k * per), point(c, y - k * per)]; };
      const f = wrap(face, a.s, z.s, S), g = wrap(body, a.t, z.t, T).reverse(), raw = [...f, ...g], ring = raw.filter((p, k) => dist(p, raw[(k + 1) % raw.length]) > 5e-3), A = ring.length > 2 ? signedArea(ring) : 0; if (A > MAXA) return put(0); if (A * NET < 28 - 0.02) return put(null);
      const at = doors.map(([p, q]): [number, number] => [Math.max(p, a.t), Math.min(q, z.t)]).filter(([p, q]) => q - p > DOOR - 1e-6); if (!at.length) return put(null);
      // fasad: egri chiziqdagi kalta qirralar bitta tekislik sanaladi
      let w = 0, mods = 0, run = 0; const seg: [XY, XY][] = [], close = () => { mods += Math.floor((run + 0.05) / 2.75); run = 0; };
      for (let k = 1; k < f.length; k++) { const p = f[k - 1], q = f[k], l = dist(p, q); if (l < 1e-3) continue; if (o.open && ![0.2, 0.5, 0.8].every(v => o.open!([p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v]))) { close(); continue; } const s = seg[seg.length - 1]; if (s && cross(sub(s[1], s[0]), sub(q, p)) / (dist(...s) * l) > 0.35) close(); run += l; w += l; seg.push([p, q]); } close();
      if (w < 2.7 || A / w > DEEP) return put(null); const c = flatCost(A, 2.7 * mods, o); if (c == null) return put(null);
      // narxi shu qiymatdan kam boʻlmaydi: undan arzon yechim bor boʻlsa, shakli oʻlchanmaydi
      if (c >= cap) { low.set(key, c); return null; }
      const id = o.shapes ? ring.map(p => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`).join() : ''; let sh = o.shapes?.get(id); if (!sh) { sh = shape(ring, seg); o.shapes?.set(id, sh); }
      const { thin, deep } = sh; if (thin > 7 || deep > (A > 85 ? 32 : 20)) return put(null);
      const refl = ring.filter((p, k) => { const q = ring[(k + ring.length - 1) % ring.length], r = ring[(k + 1) % ring.length], x = sub(p, q), y = sub(r, p); return cross(x, y) / (Math.hypot(...x) * Math.hypot(...y)) < -0.3; }).length, lift = shafts.reduce((t, [p, q]) => t + Math.max(0, Math.min(q, z.t) - Math.max(p, a.t)), 0);
      let door: XY = point(body, at[0][0]), dd = Infinity; for (const [p, q] of at) for (let v = p + Math.min(0.55, (q - p) / 2); v <= q - Math.min(0.55, (q - p) / 2) + 1e-6; v += 0.2) { const y = point(body, loop && v > body.L ? v - T : v), e = dist(y, C); if (e < dd) { dd = e; door = y; } }
      // 28 m dan baland binoda eshikdan zinagacha 12 m (175-band): zina qutisigacha toʻgʻri burchakli yoʻl
      if (o.n2 && Math.min(...b.stair.map(q => Math.max(0, q[0] - door[0], door[0] - q[1]) + Math.max(0, q[2] - door[1], door[1] - q[3]))) > 11.4) return put(null);
      return put({ cost: c + 0.07 * thin + (deep > 9 ? 0.9 + 0.05 * (deep - 9) : 0) + 0.06 * refl + (lift > 0.5 ? 0.05 : 0), ring, a: A, door });
    };
    // ---- eng arzon boʻlinish ----
    const solve = (i0: number, i1: number): { cost: number; at: number[] } | null => {
      const best = new Map<number, [number, number]>([[i0, [0, -1]]]);
      for (let i = i0; i < i1; i++) { const e = best.get(i); if (!e) continue; for (let j = i + 1; j <= i1; j++) { const q = best.get(j), f = flat(i, j, q ? q[0] - e[0] : Infinity); if (f === 0) break; if (!f) continue; if (!q || e[0] + f.cost < q[0] - 1e-9) best.set(j, [e[0] + f.cost, i]); } }
      const z = best.get(i1); if (!z) return null; const at = [i1]; while (at[0] !== i0) at.unshift(best.get(at[0])![1]); return { cost: z[0], at };
    };
    let win: { cost: number; at: number[] } | null = null;
    if (!loop) win = solve(0, N - 1); else for (let k = 0, R = N / 2; k < R && flat(0, k) !== 0; k++) { const q = solve(k, k + R); if (q && (!win || q.cost < win.cost - 1e-9)) win = q; }
    if (!win) return null; score += win.cost;
    for (let k = 1; k < win.at.length; k++) flats.push(flat(win.at[k - 1], win.at[k]) as Flat);
    for (const k of win.at) { const r = rays[k], p = point(body, loop ? r.t % T : r.t), q = point(face, loop ? r.s % S : r.s); if (dist(p, q) > 1) used.push([p, q]); }
  }
  // ---- reja ----
  const net = flats.reduce((t, f) => t + f.a, 0) * NET; if (net > b.stair.length * o.capNet) return null; score += Math.max(0, 4 - flats.length);
  const roomsOf = (a: number) => { const x = a * NET; return x < 48 ? 1 : x < 64 ? 2 : x < 80 ? 3 : 4; }, polys = (qs: Box[]) => qs.map(inP).filter((q): q is XY[] => !!q && area(q) > 0.05).map(ccw);
  const apts = flats.map(f => ({ rooms: roomsOf(f.a), ring: f.ring, area: f.a, door: [0, 0] as XY, mods: [], wet: [], walls: [], wing: 0, sec: 0, kFix: true, k0: roomsOf(f.a), hallDoor: f.door }) as unknown as RuleApt);
  const mop = mopUnion(polys(b.open.map(q => q.b))), stairs = polys(b.stair), lifts = b.lift.map(l => rect(l.b)), hall = polys(b.open.filter(q => q.lob).map(q => q.b)), glaze = polys(b.open.filter(q => q.glaze).map(q => q.b));
  const liftDoors = b.lift.map(({ b: [x0, x1, y0, y1], to }): [XY, XY] => to === 'u' ? [[x0, y1], [x1, y1]] : to === 'd' ? [[x0, y0], [x1, y0]] : to === 'l' ? [[x0, y0], [x0, y1]] : [[x1, y0], [x1, y1]]);
  const rooms: PlanRoom[] = b.store.map(inP).filter((q): q is XY[] => !!q && area(q) > 0.3).map(q => ({ ring: ccw(q), kind: 'ombor', sec: 0, door: q[0] }));
  // 1-qavatga kirish: xolldan ikki tomonga, eng qisqa yoʻl bilan
  const entry = entries(P, cvx, b), corridorLen = Math.max(0, ...b.open.filter(q => !q.lob).map(q => Math.max(q.b[1] - q.b[0], q.b[3] - q.b[2])));
  const sec: RuleSection = { mop, stairs, lifts, apts: apts.map((_, i) => i), corridorLen, corner: true, hall, entry, ...(glaze.length ? { glaze } : {}) };
  // oʻqlar: devorlar oʻz chizigʻining bino ichidagi davomida
  const ax: [XY, XY][] = [], add = (k: 0 | 1, v: number) => { const c = chord(P, k, v); if (c && !ax.some(([p, q]) => Math.abs(p[k] - v) < 0.05 && Math.abs(q[k] - v) < 0.05)) ax.push(c); };
  for (const [p, q] of used) if (Math.abs(p[0] - q[0]) < 0.01) add(0, p[0]); else if (Math.abs(p[1] - q[1]) < 0.01) add(1, p[1]); else ax.push([p, q]); for (const v of X) add(0, v); for (const v of Y) add(1, v);
  const plan: RulePlan = { kind: 'ikki', stairs: [...stairs], lifts: [...lifts], liftDoors, mop: [...mop], apts, sections: [sec], fireWalls: [], rest: [], rooms, corridorLen, corridorW: o.cw, axisLines: ax, armGrid: true, joints: [], ...(o.n2 ? { pressStairs: [...stairs] } : {}) };
  return { plan, ring: P, id: b.id, score };
}
/** x = v (k = 0) yoki y = v (k = 1) chizigʻining bino ichidagi qismi */
function chord(P: XY[], k: 0 | 1, v: number): [XY, XY] | null {
  const o = 1 - k, c: number[] = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (p[k] > v !== q[k] > v) c.push(p[o] + (q[o] - p[o]) * (v - p[k]) / (q[k] - p[k])); }); if (c.length < 2) return null;
  const a = Math.min(...c), b = Math.max(...c); return k ? [[a, v], [b, v]] : [[v, a], [v, b]];
}
function entries(P: XY[], cvx: boolean, b: Body): XY[][] {
  const solid = [...b.stair, ...b.lift.map(l => l.b), ...b.store], out: { r: XY[]; to: Side; l: number }[] = [], x = P.map(p => p[0]), y = P.map(p => p[1]), E: Box = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
  for (const { b: [x0, x1, y0, y1] } of b.open) for (const to of ['u', 'd', 'l', 'r'] as Side[]) {
    const v = to === 'u' || to === 'd', w = Math.min(2.4, v ? x1 - x0 : y1 - y0); if (w < 1.4) continue;
    for (const c of v ? [(x0 + x1) / 2, x0 + w / 2, x1 - w / 2] : [(y0 + y1) / 2, y0 + w / 2, y1 - w / 2]) {
      const q: Box = to === 'u' ? [c - w / 2, c + w / 2, y1, E[3] + 1] : to === 'd' ? [c - w / 2, c + w / 2, E[2] - 1, y0] : to === 'l' ? [E[0] - 1, x0, c - w / 2, c + w / 2] : [x1, E[1] + 1, c - w / 2, c + w / 2];
      if (solid.some(s => Math.min(s[1], q[1]) - Math.max(s[0], q[0]) > 0.01 && Math.min(s[3], q[3]) - Math.max(s[2], q[2]) > 0.01)) continue; const r = within(rect(q), P, cvx); if (!r || area(r) < 0.5) { if (r === null || area(r) < 0.5) continue; }
      out.push({ r: ccw(r), to, l: area(r) / w });
    }
  }
  out.sort((a, b2) => a.l - b2.l); const best = (['u', 'd', 'l', 'r'] as Side[]).map(t => out.find(q => q.to === t)).filter((q): q is (typeof out)[number] => !!q), opp = { u: 'd', d: 'u', l: 'r', r: 'l' } as const;
  const pair = best.flatMap(a => best.filter(q => q !== a).map(q => ({ a, q, l: a.l + q.l + (opp[a.to] === q.to ? 0 : 4) }))).sort((p, q) => p.l - q.l)[0]; return pair ? [pair.a.r, pair.q.r] : best.slice(0, 1).map(q => q.r);
}

/** Liftlar bir qatorda: eni va chuqurligi */
const bank = (o: AxisOpts) => ({ w: o.lifts.reduce((t, l) => t + l.w, 0), d: Math.max(0, ...o.lifts.map(l => l.d)) });
const range = (a: number, b: number, s: number): number[] => { const n = Math.max(0, Math.floor((b - a) / s + 1e-6)); return Array.from({ length: n + 1 }, (_, k) => a + k * s); };
/**
 * Kichik villa va minora: zina yuqori chap burchakda, yuqori fasad boʻylab yotadi. Uch xil xoll:
 *  A — liftlar zina ostida, xoll liftlar oldida va zinaning yonida, fasadgacha (derazali);
 *  A2 — xoll zina va liftlar orasida, uchi yon fasadda (derazali), ikkinchi uchi kvartiralarga burilib tushadi;
 *  B — markaziy xoll: liftlar uning ichida, zina bilan kalta yoʻlakcha orqali bogʻlanadi
 */
export function cornerBodies(W: number, H: number, o: AxisOpts): Body[] {
  const { sl, sw } = o, L = bank(o), out: Body[] = [], yS = H - sw, S: Box = [0, sl, yS, H], lob = L.w ? o.lob : o.cw;
  const row = (x: number, y: number, to: 'u' | 'd'): Body['lift'] => { let v = x; return o.lifts.map(l => { const b: Box = to === 'd' ? [v, v + l.w, y, y + l.d] : [v, v + l.w, y - l.d, y]; v += l.w; return { b, to }; }); };
  for (const g of [1.6, 2.1]) {
    if (L.w) for (const x of uniq([0, sl - L.w])) {
      const y1 = yS - L.d, y0 = y1 - lob, lifts = row(x, y1, 'd').map((l): Body['lift'][number] => ({ b: [l.b[0], l.b[1], y1, y1 + l.b[3] - l.b[2]], to: 'd' }));
      for (const xe of [sl + g, sl + g + 1.1]) for (const xb of [x, x + 1.4]) out.push({ id: `A${g}`, stair: [S], lift: lifts, store: L.w > sl - 1.2 ? [] : x > 0.05 ? [[0, x, y1, yS]] : [], open: [{ b: [sl, sl + g, y0, H], lob: true, glaze: true }, { b: [xb, xe, y0, y1], lob: true }, ...(x < 0.05 && sl - L.w > 0.05 ? [{ b: [L.w, sl, y1, yS] as Box, lob: true }] : [])] });
    } else for (const y0 of range(yS - 3.2, yS + 1.2, 0.8)) for (const xb of [sl, sl - 1.6, sl - 2.8]) out.push({ id: `A${g}`, stair: [S], lift: [], store: [], open: [{ b: [sl, sl + g, y0, H], glaze: true }, ...(xb < sl && y0 < yS - 1.5 ? [{ b: [xb, sl + g, y0, Math.min(yS, y0 + 1.6)] as Box }] : [])] });
  }
  // A2: zina | xoll | liftlar
  for (const x0 of L.w ? [0] : [1.4, 2.8, 4.2]) for (const x1 of range(sl + (L.w ? 1.5 : 0), sl + 3.2, 0.55)) {
    const y1 = yS, y0 = y1 - lob, lifts = L.w ? row(0, y0, 'u') : [];
    for (const dn of L.w ? [0, L.d] : [0]) out.push({ id: 'A2', stair: [S], lift: lifts, store: [], open: [{ b: [x0, x1, y0, y1], lob: !!L.w, ...(x0 < 0.05 ? { glaze: true } : {}) }, ...(dn ? [{ b: [Math.max(L.w, x1 - 1.6), x1, y0 - dn, y0] as Box }] : [])] });
  }
  // B: markaziy xoll
  if (Math.min(W, H) > 13.5) {
    const lo = 4.2, hi = Math.min(W, H) / 2 - 1.6, gaps = range(lo, Math.min(6.6, hi), 0.6);
    for (const l of gaps) for (const r of gaps) for (const d of gaps) for (const u of gaps) {
      const x0 = l, x1 = W - r, y0 = d, y1 = H - u, w = x1 - x0, h = y1 - y0; if (y1 > yS + 1e-6 || w < 1.6 || h < 1.6 || w * h > 60) continue;
      const necks: { b: Box; glaze?: boolean }[] = y1 > yS - 0.05 ? (x0 < sl - 1.2 ? [{ b: [x0, x1, y0, y1] }] : []) : [...(x0 < sl - 1.5 && x1 > sl ? [{ b: [sl - 1.6, sl, y1, yS] as Box }] : []), ...(x1 > sl + 1.6 && x0 < sl + 0.01 ? [{ b: [sl, sl + 1.6, y1, H] as Box, glaze: true }] : [])];
      const banks: Body['lift'][] = !L.w ? [[]] : [];
      if (L.w) {
        const stack = (x: number, y: number, to: 'l' | 'r'): Body['lift'] => { let v = y; return o.lifts.map(q => { const b: Box = to === 'r' ? [x, x + q.d, v, v + q.w] : [x - q.d, x, v, v + q.w]; v += q.w; return { b, to }; }); };
        if (w >= L.w - 1e-6 && h >= L.d + lob - 1e-6) for (const x of uniq([x0, x1 - L.w, (x0 + x1 - L.w) / 2])) { banks.push(row(x, y1, 'd').map((q): Body['lift'][number] => ({ b: [q.b[0], q.b[1], y1 - (q.b[3] - q.b[2]), y1], to: 'd' }))); banks.push(row(x, y0, 'd').map((q): Body['lift'][number] => ({ b: [q.b[0], q.b[1], y0, y0 + q.b[3] - q.b[2]], to: 'u' }))); }
        if (h >= L.w - 1e-6 && w >= L.d + lob - 1e-6) for (const y of uniq([y0, y1 - L.w, (y0 + y1 - L.w) / 2])) { banks.push(stack(x0, y, 'r')); banks.push(stack(x1, y, 'l')); }
        if (w >= L.d + lob + 1.4 && h >= L.w + 1.4) banks.push(stack(x0 + 1.4, y0 + (h - L.w) / 2, 'r'));
      }
      for (const k of necks) for (const lift of banks) {
        if (lift.some(q => Math.min(q.b[1], k.b[1]) - Math.max(q.b[0], k.b[0]) > 0.7 && Math.abs(q.b[3] - k.b[2]) < 0.05)) continue;     // yoʻlakcha ogʻzi lift bilan toʻsilmasin
        out.push({ id: `B${k.glaze ? 'o' : ''}`, stair: [S], lift, store: [], open: [{ b: [x0, x1, y0, y1], lob: true }, ...(k.b[2] === y0 && k.b[3] === y1 ? [] : [{ b: k.b, lob: true, ...(k.glaze ? { glaze: true } : {}) }])] });
      }
    }
  }
  return out;
}

/** konturning x dagi quyi va yuqori chegarasi */
const reachY = (P: XY[], x: number): [number, number] | null => { const c = chord(P, 0, x); return c ? [c[0][1], c[1][1]] : null; };
/** Yoʻlakli jism oʻlchovlari: yc — yoʻlakning pasti, x — yadro choʻntagining chap cheti, l va r — yoʻlak uchidan yon fasadgacha */
export interface Spine { bay: 'tik' | 'yotiq' | 'zal' | 'zal2'; mir: boolean; yc: number; x: number; l: number; r: number; /** ikkinchi yadro choʻntagi (katta qavat) */ x2?: number }
/**
 * Yoʻlak va yadro choʻntagi (pona, trapetsiya, chuqur toʻgʻri toʻrtburchak): yoʻlak uzun oʻq boʻylab, uchlari berk (uchidagi kvartira uni oʻrab oʻtadi),
 * yadro yoʻlak bilan yuqori fasad orasida. Uch xil:
 *  «tik» — zina fasadga tik | liftlar ustma-ust | fasadgacha xoll (derazali);
 *  «yotiq» — sayoz joyda: liftlar va zina yoʻlak boʻylab yonma-yon, zina fasadga yopishgan, yonida fasadgacha xoll;
 *  «zal» — keng qavatda (beshburchak, minora): zina va liftlar oʻrtadagi zal ichida (faqat havo bosimli N2 zina: 197-band), zaldan fasadgacha derazali yoʻlakcha;
 *  «zal2» — katta qavatda zal yadroning ikki tomonidan oʻtadi, kvartiralar toʻrt tomonga ochiladi
 */
export function spineBody(P: XY[], o: AxisOpts, q: Spine): Body | null {
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys), L = bank(o), lob = L.w ? o.lob : o.cw, Z = 0.02, { yc, mir } = q, yt = yc + o.cw, T = y1 + 1, open: Body['open'] = [], store: Box[] = [], lift: Body['lift'] = [], stair: Box[] = [];
  const top = (a: number, b: number): number | null => { if (a < x0 || b > x1) return null; const v = [a, b, ...xs.filter(x => x > a && x < b)].map(x => reachY(P, Math.max(x0 + Z, Math.min(x1 - Z, x)))); return v.some(c => !c) ? null : Math.min(...v.map(c => c![1])); };
  const w = q.bay === 'tik' ? o.sw + L.d + lob : q.bay === 'yotiq' ? L.w + o.sl + o.cw : L.w + o.sl, g = L.w ? lob - o.cw : 0, xx = q.x2 == null ? [q.x] : [q.x, q.x2];
  xx.forEach((x, k) => {
    const mi = k ? !mir : mir, bx = (a: number, b: number, c: number, d: number): Box => mi ? [x + w - b, x + w - a, c, d] : [x + a, x + b, c, d], t = top(x, x + w); if (t == null) return;
    if (q.bay === 'tik') {
      const s = bx(0, o.sw, yt, T), sy = top(s[0], s[1])! - o.sl; if (sy < yt - 1e-6 || sy > yt + 6.6 || L.w > t - yt + 1e-6) return;
      stair.push([s[0], s[1], sy, T]); if (sy > yt + 0.02) open.push({ b: [s[0], s[1], yt, sy], lob: true }); open.push({ b: bx(o.sw + L.d, w, yt, T), lob: true, glaze: true });
      if (L.w) { let v = yt; for (const l of o.lifts) { if (L.d - l.d > 0.1) store.push(bx(o.sw, o.sw + L.d - l.d, v, v + l.w)); lift.push({ b: bx(o.sw + L.d - l.d, o.sw + L.d, v, v + l.w), to: mi ? 'l' : 'r' }); v += l.w; } store.push(bx(o.sw, o.sw + L.d, v, T)); }
    } else if (q.bay === 'yotiq') {
      const s = bx(L.w, L.w + o.sl, yt, T), ts = top(s[0], s[1])!; if (ts - yt < o.sw - 1e-6 || ts - yt > o.sw + 2.4 || t - yt < L.d + g - 1e-6) return;
      stair.push([s[0], s[1], ts - o.sw, T]); if (ts - o.sw > yt + 0.02) open.push({ b: [s[0], s[1], yt, ts - o.sw], lob: true }); open.push({ b: bx(L.w + o.sl, w, yt, T), lob: true, glaze: true });
      if (L.w) { if (g > 0.02) open.push({ b: bx(0, L.w, yt, yt + g), lob: true }); let v = 0; for (const l of o.lifts) { lift.push({ b: bx(v, v + l.w, yt + g, yt + g + l.d), to: 'd' }); store.push(bx(v, v + l.w, yt + g + l.d, T)); v += l.w; } }
    } else {
      const yb = yt + g, ye = yb + o.sw; if (q.bay === 'zal2' && top(x, x + w)! < ye + 3) return; stair.push(bx(L.w, w, yb, ye)); if (g > 0.02) open.push({ b: [x, x + w, yt, yb], lob: true }); let v = 0; for (const l of o.lifts) { lift.push({ b: bx(v, v + l.w, yb, yb + l.d), to: 'd' }); if (o.sw - l.d > 0.1) store.push(bx(v, v + l.w, yb + l.d, ye)); v += l.w; }
      if (q.bay === 'zal') open.push({ b: bx(w, w + o.cw, yt, T), lob: true, glaze: true });
    }
  });
  if (stair.length !== xx.length) return null; const c = chord(P, 1, yc + o.cw / 2); if (!c) return null; const z2 = q.bay === 'zal2', x9 = Math.max(...xx) + w + (z2 || q.bay === 'zal' ? o.cw : 0), xz = Math.min(...xx) - (z2 || q.bay === 'zal' && mir ? o.cw : 0);
  // 28 m dan baland binoda eshikdan zinagacha 12 m (175-band): yoʻlak undan uzunga choʻzilmaydi
  const far = o.n2 ? 11.2 : 24, s0 = Math.min(...stair.map(b => b[0])), s1 = Math.max(...stair.map(b => b[1])), xa = Math.max(Math.min(xz, c[0][0] + q.l), s0 - far + 1.4), xb = Math.min(Math.max(x9, c[1][0] - q.r), s1 + far - 1.4); if (xa > xz + 1e-6 || xb < x9 - 1e-6 || xb - xa > 45) return null;
  if (q.bay === 'zal2') {
    const yb = yt + g, ye = yb + o.sw, xe = Math.max(xb, x9), xs0 = Math.min(xa, xz), v = [xs0, ...[...xx].sort((a, b) => a - b).flatMap(x => [x, x + w]), xe]; for (let i = 0; i < v.length; i += 2) if (v[i + 1] - v[i] > 0.02) open.push({ b: [v[i], v[i + 1], yt, ye], lob: true });
    open.push({ b: [xs0, xe, ye, ye + o.cw], lob: true }, { b: mir ? [xs0, xs0 + o.cw, ye + o.cw, T] : [xe - o.cw, xe, ye + o.cw, T], lob: true, glaze: true });
    return { id: 'Yzal2', stair, lift, store, open: [{ b: [xs0, xe, yc, yt], lob: true }, ...open] };
  }
  return { id: `Y${q.bay}`, stair, lift, store, open: [{ b: [xa, xb, yc, yt], ...(L.w ? {} : { lob: true }) }, ...open] };
}
/** Boshlangʻich toʻr: eng yaxshilari keyin `spineNear` bilan aniqlashtiriladi */
export function spines(P: XY[], o: AxisOpts): Spine[] {
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), W = x1 - x0, H = y1 - y0, L = bank(o), out: Spine[] = [], A = area(P); if (W < 17 || H < 9) return [];
  const ends = [[4.6, 4.6], [4.6, 7.4], [7.4, 4.6], [7.4, 7.4]], two = A * NET * 0.76 > o.capNet;
  for (const yc of range(y0 + 5.4, Math.min(y0 + 11.5, y1 - o.cw - o.sw), 1.1)) for (const bay of ['tik', 'yotiq', 'zal', 'zal2'] as const) for (const mir of [false, true]) {
    if (bay === 'zal' && !(o.n2 && H > 18) || bay === 'zal2' && !(o.n2 && H > 20 && A > 480)) continue; const w = bay === 'tik' ? o.sw + L.d + (L.w ? o.lob : o.cw) : L.w + o.sl + (bay === 'yotiq' ? o.cw : 0);
    for (const x of range(x0 + 3.3, x1 - 3.3 - w, 2.2)) for (const [l, r] of ends) { if (!two) out.push({ bay, mir, yc, x, l, r }); else for (const x2 of range(x + w + (bay === 'zal2' ? 0 : 6.6), x1 - 3.3 - w, 3.3)) out.push({ bay, mir, yc, x, l, r, x2 }); }
  }
  return out;
}
export const spineNear = (q: Spine): Spine[] => [-0.55, 0, 0.55].flatMap(a => [-1.1, 0, 1.1].flatMap(b => [-1.4, 0, 1.4].flatMap(c => [-1.4, 0, 1.4].map(d => ({ ...q, yc: q.yc + a, x: q.x + b, l: q.l + c, r: q.r + d })))));
/**
 * Isitiladigan kontur (egasi: «B» — balkon): 66° dan oʻtkir uch kesiladi (kesim eni 7,5 m), doira va ellips ichiga sakkizburchak chiziladi — kvartiralar toʻgʻri devorli,
 * egri va oʻtkir qoldiq balkon. Bunday joyi yoʻq shaklda — null
 */
export function heated(P: XY[]): XY[] | null {
  const n = P.length, ang = P.map((p, i) => { const a = sub(P[(i + n - 1) % n], p), b = sub(P[(i + 1) % n], p); return Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b))))) * 180 / Math.PI; });
  if (n >= 10 && ang.every(a => a > 140)) {
    const x = P.map(p => p[0]), y = P.map(p => p[1]), cx = (Math.min(...x) + Math.max(...x)) / 2, cy = (Math.min(...y) + Math.max(...y)) / 2, W = Math.max(...x) - Math.min(...x), H = Math.max(...y) - Math.min(...y);
    return Array.from({ length: 8 }, (_, k): XY => { const f = (22.5 + 45 * k) * Math.PI / 180, d: XY = [Math.cos(f) * W, Math.sin(f) * H]; let t = 1; for (let i = 0; i < n; i++) { const a = P[i], w = sub(P[(i + 1) % n], a), z = cross(d, w); if (Math.abs(z) < 1e-9) continue; const q = sub(a, [cx, cy]), u = cross(q, w) / z, v = cross(q, d) / z; if (u > 0 && v > -1e-6 && v < 1 + 1e-6) t = Math.min(t, u); } return [cx + d[0] * t, cy + d[1] * t]; });
  }
  if (!ang.some(a => a < 66)) return null;
  return P.flatMap((p, i): XY[] => { if (ang[i] >= 66) return [p]; const s = 7.5 / (2 * Math.sin(ang[i] * Math.PI / 360)); return [P[(i + n - 1) % n], P[(i + 1) % n]].map(q => { const l = dist(p, q), t = Math.min(s, l * 0.4) / l; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as XY; }); });
}
