/**
 * Tasma seksiya: eni oʻzgarmaydigan yoki sekin oʻzgaradigan bino boʻylab bitta yoʻlak (23.12.2026, egasi «Qayerdan?» albomining qogʻoz nusxasi, K7 va K10).
 *
 * Yoysimon va salgina egilgan bino toʻgʻri qanotlar zanjiriga (chainplan) tushmaydi va eski usulga oʻtardi: yoyda ponasimon kvartiralar va 200 m² gacha egasiz
 * joy qolardi. Egasining chizmasi:
 *  — yoʻlak fasadlarga konsentrik, bino bilan birga egiladi;
 *  — yadro (zina fasadda, yonida liftlar, keyin derazali xoll) ichki (botiq) fasadning oʻrtasida;
 *  — kvartira devorlari fasadga tik (yoyda radial), ikki uchida fasaddan fasadgacha oʻtma kvartira yoki yoʻlak oʻqi boʻylab ikki kvartira;
 *  — uzunligi, maydoni yoki yoʻl masofasi meʼyordan oshsa — koʻndalang (radial) chok, har boʻlakda oʻz yadrosi.
 *
 * Bu modul faqat geometriya va variantlar; tekshirish, baholash va choklar — sectionplan.stripOnce da.
 */
import { area, signedArea, type XY } from './geo';
import { flatCost, lines, NET, type AxisOpts } from './axisplan';
import { mopUnion } from './chainplan';
import type { RuleApt, RulePlan, RuleSection } from './sectionplan';

const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]], dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1], cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0];
const len = (a: XY) => Math.sqrt(a[0] * a[0] + a[1] * a[1]), unit = (a: XY): XY => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const lerp = (a: XY, b: XY, k: number): XY => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], ccw = (r: XY[]): XY[] => signedArea(r) < 0 ? [...r].reverse() : r;
const DEG = 180 / Math.PI;

/** Kesim chizigʻi: bino boʻylab t (oʻrta chiziq boʻyicha, m), tashqi (o) va ichki (i) fasad nuqtalari; v — fasad shu yerda egiladi */
export interface StripFrame { t: number; o: XY; i: XY; v?: boolean }
/** Tasma: kesim chiziqlari (orasi chiziqli), eni D (fasadga tik) va uzunligi L. o — qavariq (uzun) fasad */
export interface Strip { fr: StripFrame[]; D: number; L: number }

/** Bitta egilishdagi eng katta burilish, °: undan kattasi — burchak seksiyasi (zanjir yoki yulduz) */
const TURN = 25;
/**
 * Kontur ikki parallel siniq fasaddan iboratmi (yoy yoki salgina egilgan bino). Har egilishda kesim chizigʻi bissektrisa boʻylab, undan 3,3 m nari (yoki
 * qisqa boʻlakning oʻrtasida) — fasadga tik: yoyda devorlar radial, uzun toʻgʻri boʻlakda esa toʻgʻri burchakli
 */
export function stripOf(r0: XY[]): Strip | null {
  const r1 = ccw(r0), r = r1.filter((p, k) => { const a = r1[(k + r1.length - 1) % r1.length], b = r1[(k + 1) % r1.length]; return Math.abs(cross(sub(p, a), sub(b, p))) > 0.004 * len(sub(p, a)) * len(sub(b, p)); }), n = r.length; if (n < 6 || n % 2) return null;
  const m = n / 2, P = (k: number) => r[(k % n + n) % n];
  for (let e = 0; e < m; e++) {
    const A = Array.from({ length: m }, (_, k) => P(e + 1 + k)), B = Array.from({ length: m }, (_, k) => P(e - k)), ds: number[] = []; let ok = true, sum = 0;
    for (let k = 0; ok && k < m - 1; k++) {
      const a = sub(A[k + 1], A[k]), b = sub(B[k + 1], B[k]), ua = unit(a); if (len(a) < 1 || len(b) < 0.5 || Math.abs(cross(ua, unit(b))) > 0.025 || dot(a, b) <= 0) { ok = false; break; }
      const w = cross(ua, sub(lerp(B[k], B[k + 1], 0.5), A[k])); ds.push(w); if (w < 9 || w > 20) ok = false;
      if (k) { const p = sub(A[k], A[k - 1]), t = Math.atan2(cross(p, a), dot(p, a)) * DEG; if (Math.abs(t) > TURN || Math.abs(t) < 0.3) ok = false; sum += t; }
    }
    if (!ok || Math.max(...ds) - Math.min(...ds) > 0.25) continue;
    // uchlari fasadga (deyarli) tik
    const sk = (a: XY, b: XY, u: XY) => Math.abs(dot(unit(sub(b, a)), unit(u))); if (sk(A[0], B[0], sub(A[1], A[0])) > 0.35 || sk(A[m - 1], B[m - 1], sub(A[m - 1], A[m - 2])) > 0.35) continue;
    const D = ds.reduce((t, w) => t + w, 0) / ds.length, [O, I] = sum >= 0 ? [A, B] : [B, A], fr: StripFrame[] = []; let t = 0;
    for (let k = 0; k < m - 1; k++) {
      const M0 = lerp(O[k], I[k], 0.5), M1 = lerp(O[k + 1], I[k + 1], 0.5), l = len(sub(M1, M0)), u = unit(sub(M1, M0)), w: XY = cross(u, sub(I[k], O[k])) > 0 ? [-u[1], u[0]] : [u[1], -u[0]];
      const tik = (s: number) => { const c: XY = [M0[0] + u[0] * s, M0[1] + u[1] * s]; fr.push({ t: t + s, o: [c[0] - w[0] * D / 2, c[1] - w[1] * D / 2], i: [c[0] + w[0] * D / 2, c[1] + w[1] * D / 2] }); };
      const skew = (j: number) => j > 0 && j < m - 1 || Math.abs(dot(unit(sub(I[j], O[j])), u)) > 0.005;
      fr.push({ t, o: O[k], i: I[k], ...(k ? { v: true } : {}) });
      if (l <= 7.6) { if (skew(k) || skew(k + 1)) tik(l / 2); } else { if (skew(k)) tik(3.3); if (skew(k + 1)) tik(l - 3.3); }
      t += l;
    }
    fr.push({ t, o: O[m - 1], i: I[m - 1] });
    return { fr, D, L: t };
  }
  return null;
}
/** t dagi kesim chizigʻi (uchlardan tashqarida ham davom etadi) */
export function stripAt(s: Strip, t: number): { o: XY; i: XY } {
  const f = s.fr; let k = 0; while (k < f.length - 2 && f[k + 1].t < t) k++;
  const a = f[k], b = f[k + 1], q = (t - a.t) / (b.t - a.t); return { o: lerp(a.o, b.o, q), i: lerp(a.i, b.i, q) };
}
const pt = (s: Strip, t: number, d: number): XY => { const { o, i } = stripAt(s, t); return lerp(o, i, d / s.D); };
/** chuqurligi d boʻlgan chiziq t1 dan t2 gacha, egilish nuqtalari bilan */
const path = (s: Strip, t1: number, t2: number, d: number): XY[] => { const lo = Math.min(t1, t2) + 1e-6, hi = Math.max(t1, t2) - 1e-6, vs = s.fr.filter(f => f.v && f.t > lo && f.t < hi).map(f => f.t); if (t1 > t2) vs.reverse(); return [t1, ...vs, t2].map(t => pt(s, t, d)); };
/** t1..t2 oraliq, chuqurligi d1..d2 boʻlgan boʻlak */
export const band = (s: Strip, t1: number, t2: number, d1: number, d2: number): XY[] => ccw([...path(s, t1, t2, d1), ...path(s, t2, t1, d2)]);
/** teskari yoʻnalish (t oʻngdan) va teskari tomon (yadro tashqi fasadda) */
const rev = (s: Strip): Strip => ({ ...s, fr: [...s.fr].reverse().map(f => ({ ...f, t: s.L - f.t })) });
const flip = (s: Strip): Strip => ({ ...s, fr: s.fr.map(f => ({ ...f, o: f.i, i: f.o })) });

/** Uch: oʻtma kvartira (eni w) yoki yoʻlak oʻqi boʻylab ikki kvartira */
export type StripEnd = { k: 'otma'; w: number } | { k: 'ikki' };
/** Bitta seksiya: t0..t1 oraliq (chok boʻlsa — chok chetigacha), dO — yadro roʻparasidagi qator chuqurligi, c0 — zina devori, uchlari */
export interface StripVar { t0: number; t1: number; joint: [boolean, boolean]; dO: number; c0: number; end: [StripEnd, StripEnd]; /** hisob teskari yoʻnalishda (zina oʻngda) */ rev?: boolean; /** yadro tashqi fasadda */ flip?: boolean }
export interface StripPlan { plan: RulePlan; ring: XY[]; v: StripVar; score: number }

interface Row { cuts: number[]; cost: number }
/** qatorni kvartiralarga boʻlish: xs — modul chiziqlari, A, W — ulardagi yigʻma maydon va fasad uzunligi, e0/e1 — uchdagi qoʻshimcha (yoʻlak tugagach yarim eni) */
function fillRow(xs: number[], A: number[], W: number[], o: AxisOpts, e0 = { a: 0, w: 0 }, e1 = { a: 0, w: 0 }): Row | null {
  const n = xs.length - 1; if (n < 1) return { cuts: [xs[0]], cost: 0 }; const best = [0], from = [0];
  for (let j = 1; j <= n; j++) { best[j] = Infinity; from[j] = 0; for (let i = 0; i < j; i++) { if (best[i] === Infinity) continue; const k = flatCost(A[j] - A[i] + (i ? 0 : e0.a) + (j < n ? 0 : e1.a), W[j] - W[i] + (i ? 0 : e0.w) + (j < n ? 0 : e1.w), o); if (k != null && best[i] + k < best[j]) { best[j] = best[i] + k; from[j] = i; } } }
  if (best[n] === Infinity) return null; const cuts = [xs[n]]; for (let j = n; j > 0; j = from[j]) cuts.unshift(xs[from[j]]);
  return { cuts, cost: best[n] };
}
/** yarim tekislik: a·p ≥ c qismi (Sutherland–Hodgman) */
const half = (r: XY[], f: (p: XY) => number): XY[] => { const out: XY[] = []; r.forEach((p, k) => { const q = r[(k + 1) % r.length], a = f(p), b = f(q); if (a >= -1e-9) out.push(p); if (a > 1e-9 && b < -1e-9 || a < -1e-9 && b > 1e-9) out.push(lerp(p, q, a / (a - b))); }); return out; };
const plen = (q: XY[]) => q.slice(1).reduce((t, p, k) => t + len(sub(p, q[k])), 0);

/** Yadro oʻlchami boʻylab: zina, liftlar chuqurligi, xoll. Zina sayoz qatorda (12,5 m li bino) buriladi */
function coreDims(o: AxisOpts, dI: number) { const deep = dI >= o.sl - 1e-6; return { sa: deep ? o.sw : o.sl, sb: deep ? o.sl : o.sw, ld: Math.max(...o.lifts.map(l => l.d)) }; }
/** yadroning ikkinchi cheti: zina + lift + xoll eni ikkala chuqurlikda sigʻadigan eng yaqin kesim */
function coreEnd(s: Strip, c0: number, d1: number, wc: number): number {
  const P0 = pt(s, c0, d1), v = unit(sub(pt(s, c0, s.D), P0)), u0: XY = [v[1], -v[0]], u: XY = dot(u0, sub(pt(s, c0 + 1, d1), P0)) > 0 ? u0 : [-u0[0], -u0[1]], a = (t: number) => Math.min(dot(sub(pt(s, t, d1), P0), u), dot(sub(pt(s, t, s.D), P0), u));
  let lo = c0, hi = c0 + wc * 2; if (a(hi) < wc) return Infinity; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (a(m) < wc) lo = m; else hi = m; } return hi;
}

/** Seksiyaning hamma variantlari orasidan bahosi eng yaxshi (kichik) N tasi */
export function stripVars(S0: Strip, t0: number, t1: number, joint: [boolean, boolean], o: AxisOpts, N = 8, sides: boolean[] = [false]): { v: StripVar; score: number }[] {
  const out: { v: StripVar; score: number }[] = [];
  for (const fl of sides) for (const rv of [false, true]) {
    let s = fl ? flip(S0) : S0; if (rv) s = rev(s); const a0 = rv ? s.L - t1 : t0, a1 = rv ? s.L - t0 : t1, jt: [boolean, boolean] = rv ? [joint[1], joint[0]] : joint;
    for (const dO of [6.7, 7.0, 7.3, 7.7, 5.0, 5.4]) {
      const dI = s.D - o.cw - dO, { sa, ld } = coreDims(o, dI); if (dI < 5.0 - 1e-6 || dO < 6 && s.D > 14 || dI < o.sl && dI < o.sw + 1.4) continue; const wc = sa + ld + o.lob, d1 = dO + o.cw;
      const cum = (xs: number[], x: number, y: number) => { const A = [0], W = [0], f = x === 0 ? x : y; for (let k = 1; k < xs.length; k++) { A.push(A[k - 1] + area(band(s, xs[k - 1], xs[k], x, y))); W.push(W[k - 1] + plen(path(s, xs[k - 1], xs[k], f))); } return [A, W] as const; };
      const EE = (j: boolean): StripEnd[] => j ? [{ k: 'otma', w: 5.4 }, { k: 'otma', w: 6.0 }, { k: 'otma', w: 6.6 }] : [{ k: 'otma', w: 5.4 }, { k: 'otma', w: 6.0 }, { k: 'otma', w: 6.6 }, { k: 'ikki' }];
      const span = (e: StripEnd) => e.k === 'otma' ? e.w : 0, memo = new Map<string, Row | null>();
      /** bitta tomondagi (uchdan yadrogacha) ikki qator: [yadro roʻparasi, yadro qatori] */
      const side = (from: number, to: number, x: number, y: number, tw0: boolean, tw1: boolean, xs: number[]): Row | null => {
        const id = `${from.toFixed(2)}|${to.toFixed(2)}|${x}|${tw0 ? 1 : 0}${tw1 ? 1 : 0}`; if (memo.has(id)) return memo.get(id)!; const [A, W] = cum(xs, x, y), n = xs.length - 1, h = x === 0 ? y + o.cw / 2 : s.D - x + o.cw / 2;
        const ex = (tail: number) => ({ a: Math.max(0, tail - 1.3) * o.cw / 2, w: h }), e0 = tw0 ? ex(xs[Math.min(2, n)] - xs[0]) : undefined, e1 = tw1 ? ex(xs[n] - xs[Math.max(0, n - 2)]) : undefined, q = fillRow(xs, A, W, o, e0, e1); memo.set(id, q); return q;
      };
      for (const e0 of EE(jt[0])) for (const e1 of EE(jt[1])) {
        const E0 = a0 + span(e0), E1 = a1 - span(e1), tw0 = e0.k === 'ikki', tw1 = e1.k === 'ikki';
        for (let c0 = E0 + (tw0 ? 5.5 : 0); c0 < E1 - wc; c0 += 1.65) {
          const c1 = coreEnd(s, c0, d1, wc); if (c1 > E1 - (tw1 ? 5.5 : 0) + 1e-6) break;
          // eng uzoq eshikdan zinagacha (173–175-bandlar): derazali yoʻlakda 25 m, 28 m dan baland binoda 12 m
          const far = Math.max(c0 + sa / 2 - (tw0 ? a0 + 1.3 : E0), (tw1 ? a1 - 1.3 : E1) - c0 - sa / 2); if (far > (o.n2 ? 12.6 : 25)) continue;
          const L0 = lines(E0, c0), LC = lines(c0, c1), L1 = lines(c1, E1); if (!L0 || !LC || !L1) continue;
          const rI0 = side(E0, c0, d1, s.D, tw0, false, L0), rI1 = side(c1, E1, d1, s.D, false, tw1, L1), rO = side(E0, E1, 0, dO, tw0, tw1, [...L0, ...LC.slice(1), ...L1.slice(1)]); if (!rI0 || !rI1 || !rO) continue;
          const uch = [e0, e1].reduce((t, e, k) => { if (e.k !== 'otma') return t; const q = k ? band(s, E1, a1, 0, s.D) : band(s, a0, E0, 0, s.D); return t + (flatCost(area(q), 2 * e.w + (jt[k] ? 0 : s.D), o) ?? 5); }, 0);
          const mid = Math.abs((c0 + c1) / 2 - (a0 + a1) / 2) / 3.3;
          out.push({ v: { t0, t1, joint, dO, c0, end: [e0, e1], ...(rv ? { rev: true } : {}), ...(fl ? { flip: true } : {}) }, score: rI0.cost + rI1.cost + rO.cost + uch + 0.08 * mid });
        }
      }
    }
  }
  return out.sort((x, y) => x.score - y.score).slice(0, N);
}

/** Variantdan reja (finishPlan dan oldingi xom koʻrinish) */
export function stripNode(S0: Strip, v: StripVar, o: AxisOpts): StripPlan | null {
  let s = v.flip ? flip(S0) : S0; if (v.rev) s = rev(s); const a0 = v.rev ? s.L - v.t1 : v.t0, a1 = v.rev ? s.L - v.t0 : v.t1, [e0, e1] = v.end, { dO, c0 } = v, d1 = dO + o.cw, D = s.D, dI = D - d1;
  const { sa, sb, ld } = coreDims(o, dI), c1 = coreEnd(s, c0, d1, sa + ld + o.lob), E0 = e0.k === 'otma' ? a0 + e0.w : a0, E1 = e1.k === 'otma' ? a1 - e1.w : a1, tw0 = e0.k === 'ikki', tw1 = e1.k === 'ikki', hd = dO + o.cw / 2;
  const L0 = lines(E0, c0), LC = lines(c0, c1), L1 = lines(c1, E1); if (!L0 || !LC || !L1) return null; const all = [...L0, ...LC.slice(1), ...L1.slice(1)];
  const fil = (xs: number[], x: number, y: number, t0: boolean, t1: boolean): Row | null => {
    const A = [0], W = [0], n = xs.length - 1, h = x === 0 ? hd : D - hd; for (let k = 1; k <= n; k++) { A.push(A[k - 1] + area(band(s, xs[k - 1], xs[k], x, y))); W.push(W[k - 1] + plen(path(s, xs[k - 1], xs[k], x === 0 ? 0 : y))); }
    const ex = (tail: number) => ({ a: Math.max(0, tail - 1.3) * o.cw / 2, w: h }); return fillRow(xs, A, W, o, t0 ? ex(xs[Math.min(2, n)] - xs[0]) : undefined, t1 ? ex(xs[n] - xs[Math.max(0, n - 2)]) : undefined);
  };
  const rO = fil(all, 0, dO, tw0, tw1), rI0 = fil(L0, d1, D, tw0, false), rI1 = fil(L1, d1, D, false, tw1); if (!rO || !rI0 || !rI1) return null;
  // ---- yadro: zina c0 devorida fasadda, liftlar yonida (eshigi xollga), keyin fasadgacha derazali xoll ----
  const P0 = pt(s, c0, d1), w = unit(sub(pt(s, c0, D), P0)), u0: XY = [w[1], -w[0]], u: XY = dot(u0, sub(pt(s, c0 + 1, d1), P0)) > 0 ? u0 : [-u0[0], -u0[1]];
  const al = (p: XY) => dot(sub(p, P0), u), ac = (p: XY) => dot(sub(p, P0), w), Q = (a: number, b: number): XY => [P0[0] + u[0] * a + w[0] * b, P0[1] + u[1] * a + w[1] * b], C = band(s, c0, c1, d1, D);
  const cut = (...f: ((p: XY) => number)[]) => f.reduce((r, g) => half(r, g), C), at = (d: number, a: number): number => { let lo = c0, hi = c1 + 2; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (al(pt(s, m, d)) < a) lo = m; else hi = m; } return ac(pt(s, hi, d)); };
  const fS = Math.min(at(D, 0.01), at(D, sa / 2), at(D, sa)), fL = Math.min(at(D, sa), at(D, sa + ld)), s0 = Math.max(0, at(d1, sa), at(d1, sa + ld / 2), at(d1, sa + ld)), z0 = fS - sb; if (z0 < Math.max(-0.02, at(d1, sa) - 0.02)) return null;
  const stair = ccw(cut(p => sa - al(p), p => ac(p) - z0)), lifts: XY[][] = [], liftDoors: [XY, XY][] = []; let b = s0;
  for (const l of o.lifts) { if (b + l.w > fL + 0.02) break; lifts.push(ccw([Q(sa, b), Q(sa + l.d, b), Q(sa + l.d, b + l.w), Q(sa, b + l.w)])); liftDoors.push([Q(sa + l.d, b), Q(sa + l.d, b + l.w)]); b += l.w; }
  if (!lifts.length) return null;
  const tamb = cut(p => sa - al(p), p => z0 - ac(p)), hall = cut(p => al(p) - sa - ld), pre = cut(p => al(p) - sa, p => sa + ld - al(p), p => s0 - ac(p)), post = cut(p => al(p) - sa, p => sa + ld - al(p), p => ac(p) - b), ombor = fL - b >= 1.2 ? ccw(post) : null;
  const some = (q: XY[]) => q.length >= 3 && area(q) > 0.02 ? [ccw(q)] : [], tambur = some(tamb), hallR = some(hall), glaze = hallR;
  // ---- kvartiralar ----
  const T0 = tw0 ? Math.min(rO.cuts[1] ?? all[1], rI0.cuts[1] ?? c0) - 1.3 : E0, T1 = tw1 ? Math.max(rO.cuts[rO.cuts.length - 2], rI1.cuts[rI1.cuts.length - 2] ?? c1) + 1.3 : E1;
  if (tw0 && T0 < a0 + 1.2 || tw1 && T1 > a1 - 1.2) return null;
  const rows: { ring: XY[]; end?: boolean }[] = [], P = (...q: [number, number, number][]): XY[] => ccw(q.flatMap(([x, y, d]) => path(s, x, y, d)));
  const put = (r: Row, x: number, y: number, first: boolean, last: boolean) => { const n = r.cuts.length - 1, f = x === 0 ? 0 : D, g = x === 0 ? y : x; for (let k = 1; k <= n; k++) { const p = r.cuts[k - 1], q = r.cuts[k], A = first && k === 1, B = last && k === n; rows.push({ ring: A && B ? P([p, q, f], [q, T1, hd], [T1, T0, g], [T0, p, hd]) : B ? P([p, q, f], [q, T1, hd], [T1, p, g]) : A ? P([p, q, f], [q, T0, g], [T0, p, hd]) : P([p, q, f], [q, p, g]) }); } };
  put(rO, 0, dO, tw0, tw1); put(rI0, d1, D, tw0, false); put(rI1, d1, D, false, tw1);
  if (!tw0) rows.push({ end: true, ring: band(s, a0, E0, 0, D) }); if (!tw1) rows.push({ end: true, ring: band(s, E1, a1, 0, D) });
  const corr = band(s, T0, T1, dO, d1), mop = mopUnion([corr, ...hallR, ...tambur, ...some(pre), ...(ombor ? [] : some(post))]);
  const roomsOf = (a: number) => { const x = a * NET; return x < 48 ? 1 : x < 64 ? 2 : x < 80 ? 3 : 4; };
  const apts = rows.map(q => { const a = area(q.ring), k = q.end ? Math.min(3, roomsOf(a)) : roomsOf(a); return { rooms: k, ring: q.ring, area: a, door: [0, 0] as XY, mods: [], wet: [], walls: [], wing: 0, sec: 0, kFix: true, k0: k, ...(q.end ? { endArm: true } : {}) } as unknown as RuleApt; });
  if (apts.reduce((x, a) => x + a.area, 0) * NET > o.capNet) return null;
  const entry: XY[][] = [band(s, c0, Math.min(c0 + 1.65, c1), 0, dO)], corridorLen = T1 - T0;
  const sec: RuleSection = { mop, stairs: [stair], lifts, apts: apts.map((_, k) => k), corridorLen, corner: false, hall: hallR, entry, ...(tambur.length ? { tambur } : {}), ...(glaze.length ? { glaze } : {}) };
  const X = (t: number): [XY, XY] => { const q = stripAt(s, t); return [q.o, q.i]; }, ax = [...new Set(all)].filter(t => t > a0 + 0.3 && t < a1 - 0.3).map(X);
  const vs = s.fr.filter(f => f.v && f.t > a0 + 0.5 && f.t < a1 - 0.5).map((f): [XY, XY] => [f.o, f.i]);
  const plan: RulePlan = { kind: 'ikki', stairs: [stair], lifts: [...lifts], liftDoors, mop: [...mop], apts, sections: [sec], fireWalls: [], rest: [], rooms: ombor ? [{ ring: ombor, kind: 'ombor', sec: 0, door: lerp(Q(sa + ld, b), Q(sa + ld, fL), 0.5) }] : [], corridorLen, corridorW: o.cw, gridCuts: vs, axisLines: ax, radial: true, joints: [] };
  return { plan, ring: band(s, a0, a1, 0, D), v, score: rO.cost + rI0.cost + rI1.cost };
}
