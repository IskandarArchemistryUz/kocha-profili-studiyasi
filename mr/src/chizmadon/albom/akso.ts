/**
 * Albom: aksonometriya sahifalari (22.12, egasi: «modelni yaxshiroq koʻrsatish, komponovkada yirikroq olish kerak; katta masshtabdagi
 * obyektlarda deyarli bir nimani ilgʻash qiyin»). Surat sahnadan keladi (scene/maket.ts), bu yerda — kadr va sahifa:
 *  · umumiy koʻrinish: model varaqni toʻldiradi, yozuvlar modeldan tashqaridagi oq joyda, ingichka chiqarma bilan;
 *  · yirik koʻrinish (katta hudud): aniq standart masshtabda bir boʻlak, kalit reja va raqamli belgilar roʻyxati bilan;
 *  · yozuv, belgi, masshtab chizgʻichi va shimol model ustiga tushmaydi — model izi (niqob) boʻyicha boʻsh joy tanlanadi.
 * Sahifa suratsiz ham tuziladi (surat tayyorlanayotganda oʻrnida hajmlar konturi turadi). Sahnasiz sinaladi (tests/unit/akso_sahifa.test.ts).
 */
import type { Project } from '../../core/doc';
import { area, centroid, frame, polyArea, type XY } from '../../core/geo';
import { bLevels } from '../../core/levels';
import { computePlan } from '../../core/plan';
import { landscapeCached } from '../../core/landscape';
import { profileById, profileWidth } from '../../core/profiles';
import { useDef } from '../../core/uses';
import { axoBasis, axoGround, axoXY, bestKadr, bolakKadr, insideR, kadrScale, type AxoKadr, type BolakVol, type P3 } from '../../core/axokadr';
import type { LegendItem } from '../../core/axopaint';
import { tf } from '../../i18n';
import { ACC, G1, G3, INK, MUT, PH, PW, RULE, esc, hit, lead, mpx, n2, niceStep, num, pxmm, tw, tx, wrap, type Box } from './uslub';

export type AksoKind = 'oq' | 'yirik' | 'funksiya' | 'fasad' | 'qavatlilik' | 'kontekst' | 'demontaj' | 'figura';
export interface AksoBld extends BolakVol { id: string; fl: number; c: XY }
export interface AksoPlot { use: string; r: XY[]; c: XY; ha: number; blds: AksoBld[]; build: boolean }
export interface AksoDoc { site: XY[][]; blds: AksoBld[]; plots: AksoPlot[]; streets: { pts: XY[]; w: number; name: string }[]; play: { kind: string; c: XY; a: number }[]; south: boolean; ha: number; /** yer sathi (relyef), m */ H: Yer }
type Yer = (x: number, y: number) => number;

const T = (tr: (s: string) => string, k: string, v: Record<string, string | number>) => tf(tr(k), v);
/** koʻpburchak ichidagi, chetlaridan eng uzoq nuqta (yozuv va chiqarma uchi uchun) */
function ichki(r: XY[]): XY {
  const xs = r.map(p => p[0]), ys = r.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let best: { d: number; p: XY } = { d: -1, p: centroid(r) };
  for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) {
    const p: XY = [x0 + (x1 - x0) * i / 14, y0 + (y1 - y0) * j / 14]; if (!insideR(p, [r])) continue;
    let d = Infinity;
    r.forEach((a, k) => { const b = r[(k + 1) % r.length], vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy || 1))); d = Math.min(d, Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t)); });
    if (d > best.d) best = { d, p };
  }
  return best.p;
}

/** Loyihadan aksonometriya maʼlumoti (mahalliy metr); binosiz loyihada — null. H — sahnadagi yer sathi (relyef yuklangan boʻlsa) */
export function aksoDoc(doc: Project, H: Yer = () => 0): AksoDoc | null {
  const fr = frame(doc.origin), L = (r: [number, number][]) => r.map(p => fr.toLocal(p) as XY);
  const blds: AksoBld[] = doc.buildings.filter(b => b.floors > 0 && b.footprint.length >= 3).map(b => { const v = bLevels(doc.settings, b), r = L(b.footprint), g = Math.min(...r.map(p => H(p[0], p[1]))); return { id: b.id, r, z0: g + v.z0, z1: g + v.z0 + v.h, use: b.use, fl: b.floors + (b.z0 ?? 0), c: ichki(r) }; });
  if (!blds.length) return null;
  // uchastkasi chizilmagan loyiha: asos — binolar atrofidagi toʻrtburchak
  const all = blds.flatMap(b => b.r), xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs) - 12, x1 = Math.max(...xs) + 12, y0 = Math.min(...ys) - 12, y1 = Math.max(...ys) + 12;
  const site = doc.site ? doc.site.rings.map(L) : [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as XY[]];
  let plots: AksoPlot[] = [];
  try { plots = computePlan(doc).blocks.map(b => ({ use: b.use, r: b.rings[0], c: ichki(b.rings[0]), ha: b.area / 1e4, blds: blds.filter(x => insideR(x.c, b.rings)), build: useDef(b.use).build })); } catch { plots = []; }
  const streets = doc.streets.filter(s => s.axis.length > 1).map(s => { const p = profileById(s.profile); return { pts: L(s.axis), w: profileWidth(p), name: p.name }; });
  // maydonchalar — faqat hovli landshafti allaqachon hisoblangan boʻlsa (sahifa uchun alohida hisoblanmaydi)
  const play = (landscapeCached(doc) ?? []).filter(y => y.z == null).flatMap(y => y.play.map(p => ({ kind: p.kind as string, c: centroid(p.ring), a: p.area })));
  return { site, blds, plots, streets, play, south: doc.origin[1] < 0, ha: polyArea(site) / 1e4, H };
}

/* ---------- kadr ---------- */
/** kadr eni shundan (m) katta boʻlsa — «katta hudud»: umumiy koʻrinishda deraza va balkon mayda shovqin boʻladi, «yirik koʻrinish» qoʻshiladi */
export const KATTA = 620;
export const umumiyKadr = (D: AksoDoc, ratio = PW / PH): AxoKadr => bestKadr(D, ratio, { south: D.south, pad: 0.022 });
export const muqovaKadr = (D: AksoDoc, ratio: number): AxoKadr => bestKadr(D, ratio, { south: D.south, pad: 0.03, tilt: [30, 40] });
/** «loyiha va atrof»: atrofi ham koʻrinsin */
export const atrofKadr = (K: AxoKadr): AxoKadr => ({ ...K, w: K.w * 1.14, h: K.h * 1.14 });
/** yirik koʻrinish sahifasidagi surat oʻrni (chap ustun — kalit reja va roʻyxat) */
export const YX = 238, YW = PW - YX;
const STD = [200, 250, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000];
/** yirik koʻrinish: standart masshtab umumiy koʻrinishdan ≈ 3,5 marta yirik; ikkinchi boʻlak birinchisidan uzoqroqda */
export function yirikKadr(D: AksoDoc, K: AxoKadr, second = false): { K: AxoKadr; N: number } | null {
  if (K.w <= KATTA) return null;
  const whole = kadrScale(K, PW / pxmm()), N = STD.find(n => n >= whole / 3.6) ?? STD[STD.length - 1], w = YW / mpx(N), ratio = YW / PH;
  const empty = D.plots.filter(p => p.build && !p.blds.length).map(p => p.r), M = { site: D.site, blds: D.blds, empty };
  const A = bolakKadr(K, M, w, ratio); if (!A) return null;
  if (!second) return { K: A, N };
  const B = bolakKadr(K, M, w, ratio, A); return B ? { K: B, N } : null;
}

/* ---------- model izi: yozuvlar uchun boʻsh joy ---------- */
type Rect = { x: number; y: number; w: number; h: number };
const C = 4;
interface Iz { bino: (b: Box) => boolean; hammasi: (b: Box) => boolean }
/** nuqta kadrda koʻrinadimi: kameraga boradigan nur boʻyida uni toʻsadigan bino yoʻq */
function korinadi(D: AksoDoc, K: AxoKadr, p: P3): boolean {
  const B = axoBasis(K.az, K.tilt), top = Math.max(...D.blds.map(b => b.z1));
  for (let z = p[2] + 1.5; z < top; z += 1.5) { const t = (z - p[2]) / B.d[2], x: XY = [p[0] + B.d[0] * t, p[1] + B.d[1] * t]; if (D.blds.some(b => z < b.z1 && z > b.z0 && insideR(x, [b.r]))) return false; }
  return true;
}
/** yerdagi nuqta va uning yaqin atrofi (e, m) ham koʻrinadi: belgi bino chetiga tegib turmasin */
const ochiq = (D: AksoDoc, K: AxoKadr, p: P3, e: number): boolean => { const B = axoBasis(K.az, K.tilt); return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(q => korinadi(D, K, [p[0] + (B.r[0] * q[0] - Math.sin(K.az * Math.PI / 180) * q[1]) * e, p[1] + (B.r[1] * q[0] - Math.cos(K.az * Math.PI / 180) * q[1]) * e, p[2]])); };
const on = (K: AxoKadr, R: Rect, p: P3): XY => { const q = axoXY(K, p); return [R.x + q[0] * R.w, R.y + q[1] * R.h]; };
function hull(P: XY[]): XY[] {
  const s = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (q: XY[]) => { const h: XY[] = []; for (const p of q) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(s), ...half(s.reverse())];
}
const bldHull = (K: AxoKadr, R: Rect, b: AksoBld): XY[] => hull(b.r.flatMap(p => [on(K, R, [p[0], p[1], b.z0]), on(K, R, [p[0], p[1], b.z1])]));
/** asos qalinligi (scene/maket.ts bilan bir xil) */
const yer = (D: AksoDoc, p: XY): P3 => [p[0], p[1], D.H(p[0], p[1])];
const plate = (D: AksoDoc): number => { const S = D.site.flat(), xs = S.map(p => p[0]), ys = S.map(p => p[1]); return Math.min(14, Math.max(1.2, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 0.011)); };
function iz(D: AksoDoc, K: AxoKadr, R: Rect): Iz {
  const nx = Math.ceil(PW / C), ny = Math.ceil(PH / C), g = new Uint8Array(nx * ny);
  const fill = (rs: XY[][], bit: number) => {
    for (let j = 0; j < ny; j++) {
      const y = (j + 0.5) * C, X: number[] = [];
      for (const r of rs) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], b = r[k]; if ((a[1] > y) !== (b[1] > y)) X.push((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]); }
      X.sort((a, b) => a - b);
      for (let i = 0; i + 1 < X.length; i += 2) for (let q = Math.max(0, Math.floor(X[i] / C)); q <= Math.min(nx - 1, Math.floor(X[i + 1] / C)); q++) g[j * nx + q] |= bit;
    }
  };
  const zb = Math.min(...D.site.flat().map(p => D.H(p[0], p[1]))) - plate(D);
  for (const k of [0, 0.5, 1]) fill(D.site.map(r => r.map(p => { const z = D.H(p[0], p[1]); return on(K, R, [p[0], p[1], z + (zb - z) * k]); })), 1);
  for (const b of D.blds) fill([bldHull(K, R, b)], 3);
  const free = (bit: number) => (b: Box) => {
    if (b.x0 < 0 || b.y0 < 0 || b.x1 > PW || b.y1 > PH) return false;
    for (let j = Math.floor(b.y0 / C); j <= Math.min(ny - 1, Math.floor(b.y1 / C)); j++) for (let i = Math.floor(b.x0 / C); i <= Math.min(nx - 1, Math.floor(b.x1 / C)); i++) if (g[j * nx + i] & bit) return false;
    return true;
  };
  return { bino: free(2), hammasi: free(1) };
}

/* ---------- chiqarmali yozuvlar ---------- */
interface Yozuv { at: XY[]; l1: string; l2: string }
interface Qoyilgan { svg: string; box: Box; line: [XY, XY] }
const LEN = 250;
const kes = (a: [XY, XY], b: [XY, XY]): boolean => {   // ikkala chiziq ham gorizontal yoki vertikal
  const q = (l: [XY, XY]): Box => ({ x0: Math.min(l[0][0], l[1][0]), x1: Math.max(l[0][0], l[1][0]), y0: Math.min(l[0][1], l[1][1]), y1: Math.max(l[0][1], l[1][1]) });
  return hit(q(a), q(b), 3);
};
/** har yozuvga eng yaqin boʻsh joy: nuqtadan tepaga, yonga yoki pastga; model, boshqa yozuv va chiqarmalarga tegmaydi. Joy boʻlmasa — yozilmaydi */
function chiqarmalar(Y: Yozuv[], I: Iz, busy: Box[]): Qoyilgan[] {
  const out: Qoyilgan[] = [];
  for (const y of Y) {
    const w = Math.max(tw(y.l1, 10, 500), tw(y.l2, 9)) * 0.94, dn = y.l2 ? 14 : 2;
    let best: { c: number; q: Qoyilgan } | null = null;
    for (const [ax, ay] of y.at) for (const dir of [0, 1, 2, 3, 4, 5]) {   // 0/1 — tepaga (yozuv oʻngda / chapda), 2 — chapga, 3 — oʻngga, 4/5 — pastga
      for (let d = 16; d <= LEN; d += 4) {
        const v = dir < 2 || dir > 3, sx = dir === 0 || dir === 3 || dir === 4 ? 1 : -1;
        const ex = v ? ax : ax + sx * d, ey = v ? ay + (dir < 2 ? -d : d) : ay, tx0 = ex + sx * 6;
        const box: Box = { x0: sx > 0 ? tx0 - 3 : tx0 - w - 3, x1: sx > 0 ? tx0 + w + 3 : tx0 + 3, y0: ey - 15, y1: ey + dn };
        if (!I.hammasi(box) || busy.some(b => hit(b, box, 4)) || out.some(o => hit(o.box, box, 5))) continue;
        const line: [XY, XY] = [[ax, ay], [ex, ey]], c = d + (v ? 0 : 14) + (dir > 3 ? 10 : 0) + out.filter(o => kes(o.line, line)).length * 150 + (out.some(o => kes(line, [[o.box.x0, o.box.y0], [o.box.x1, o.box.y1]])) ? 400 : 0);
        if (!best || c < best.c) best = { c, q: { svg: lead(ax, ay, tx0, ey - 4, y.l1, y.l2, sx > 0 ? 'start' : 'end', 'ring'), box, line } };
        break;   // shu yoʻnalishda eng yaqin boʻsh joy
      }
    }
    if (best && best.c < 380) out.push(best.q);
  }
  return out;
}
const JAMOAT = ['maktab', 'mtm', 'poliklinika', 'ijtimoiy', 'mamuriy', 'savdo', 'mehmonxona', 'ofis', 'sport'];
const YASHIL = ['yashil', 'maydon'];
/** umumiy koʻrinishda yoziladiganlar: jamoat obyektlari, asosiy koʻcha, eng katta bogʻ */
function yozuvlar(D: AksoDoc, K: AxoKadr, R: Rect, tr: (s: string) => string): Yozuv[] {
  const out: Yozuv[] = [], P = (x: XY, z: number) => on(K, R, [x[0], x[1], z]), G0 = (x: XY) => on(K, R, yer(D, x)), ga = (v: number) => T(tr, '${a} ga', { a: num(v, 1) }), qv = (n: number) => T(tr, '${n} qavat', { n });
  for (const u of JAMOAT) {
    const B = D.blds.filter(b => b.use === u).sort((a, b) => area(b.r) - area(a.r)); if (!B.length) continue;
    const p = D.plots.find(q => q.use === u && q.blds.includes(B[0]));
    out.push({ at: [P(B[0].c, B[0].z1)], l1: tr(useDef(u).name), l2: [qv(B[0].fl), p ? ga(p.ha) : ''].filter(Boolean).join(', ') });
  }
  const S = [...D.streets].sort((a, b) => b.w - a.w)[0];
  if (S && S.w >= 30) {
    const at: XY[] = [];
    for (let i = 1; i < S.pts.length; i++) { const a = S.pts[i - 1], b = S.pts[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 40)); for (let k = 0; k < n; k++) { const q: XY = [a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n]; if (insideR(q, D.site) && ochiq(D, K, yer(D, q), 6 * K.w / PW)) at.push(G0(q)); } }
    if (at.length) out.push({ at, l1: tr(S.name), l2: T(tr, 'eni ${a} m', { a: num(S.w) }) });
  }
  const G = D.plots.filter(p => p.use === 'yashil').sort((a, b) => b.ha - a.ha)[0];
  if (G && G.ha >= 0.3) out.push({ at: [G0(G.c)], l1: tr(useDef(G.use).name), l2: ga(G.ha) });
  return out.slice(0, 8);
}
/** binosiz qurilish uchastkasi — yozuv uchastkaning oʻzida (chiqarmasiz), sigʻmasa yozilmaydi */
function boshUchastka(D: AksoDoc, K: AxoKadr, R: Rect, I: Iz, tr: (s: string) => string): { svg: string; box: Box }[] {
  return D.plots.filter(p => p.build && !p.blds.length && p.ha >= 0.3).flatMap(p => {
    const [x, y] = on(K, R, yer(D, p.c)), l1 = tr('Boʻsh uchastka'), l2 = T(tr, '${a} ga', { a: num(p.ha, 1) }), w = Math.max(tw(l1, 10, 500), tw(l2, 9)) * 0.9, box: Box = { x0: x - w / 2 - 3, x1: x + w / 2 + 3, y0: y - 13, y1: y + 14 };
    const r = p.r.map(q => on(K, R, yer(D, q))), inn = [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]].every(q => insideR(q as XY, [r]));
    return inn && I.bino(box) ? [{ svg: tx(x, y - 3, l1, { fs: 10, w: 500, a: 'middle' }) + tx(x, y + 10, l2, { fs: 9, c: MUT, a: 'middle' }), box }] : [];
  });
}

/* ---------- burchakdagi maʼlumot: shimol, masshtab, son ---------- */
/** shimol belgisi — yer tekisligida yotgan aylana (aksonometriya qiyaligi bilan) */
export function shimol(K: AxoKadr, x: number, y: number, r: number, tr: (s: string) => string): string {
  const B = axoBasis(K.az, K.tilt), sc = (e: number, n: number): XY => [x + (e * B.r[0] + n * B.r[1]) * r, y - (e * B.u[0] + n * B.u[1]) * r], P = (q: XY) => `${n2(q[0])} ${n2(q[1])}`;
  const c = Array.from({ length: 48 }, (_, i) => { const a = i / 48 * 2 * Math.PI; return P(sc(Math.sin(a), Math.cos(a))); }).join('L'), tip = sc(0, 1.05), l = sc(-0.24, -0.5), q = sc(0.24, -0.5), m = sc(0, -0.28), t = sc(0, 1.42);
  return `<path d="M${c}Z" fill="#fff" stroke="${G3}" stroke-width=".7"/><path d="M${P(tip)}L${P(l)}L${P(m)}Z" fill="${INK}"/><path d="M${P(tip)}L${P(q)}L${P(m)}Z" fill="#fff" stroke="${INK}" stroke-width=".5" stroke-linejoin="round"/>${tx(t[0], t[1] + 3, tr('Sh'), { fs: 8.5, w: 600, a: 'middle' })}`;
}
/** masshtab chizgʻichi: ekranning gorizontal oʻqi boʻyicha haqiqiy uzunlik */
export function chizgich(x: number, y: number, ppm: number, max: number, tr: (s: string) => string): { svg: string; w: number } {
  const st = niceStep(max / 2 / ppm, 1), one = st * ppm * 2 <= max ? st : niceStep(max / 2 / ppm / 1.9, 1), w = one * ppm;
  return { svg: `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="3" fill="${INK}"/><rect x="${n2(x + w)}" y="${n2(y)}" width="${n2(w)}" height="3" fill="#fff" stroke="${INK}" stroke-width=".6"/>`
    + tx(x, y - 4, '0', { fs: 8.5, c: MUT }) + tx(x + w, y - 4, num(one), { fs: 8.5, c: MUT, a: 'middle' }) + tx(x + 2 * w, y - 4, T(tr, '${d} m', { d: num(one * 2) }), { fs: 8.5, c: MUT, a: 'middle' }), w: 2 * w };
}
const qavatlar = (D: AksoDoc): string => { const f = D.blds.map(b => b.fl), a = Math.min(...f), b = Math.max(...f); return a === b ? `${a}` : `${a}–${b}`; };
const INFO = { w: 262, h: 64 };
function malumot(D: AksoDoc, K: AxoKadr, x: number, y: number, k: number, tr: (s: string) => string, src: boolean, right: boolean): string {
  const s = `${T(tr, '${a} ga', { a: num(D.ha, 1) })}  ·  ${T(tr, '${n} bino', { n: num(D.blds.length) })}  ·  ${T(tr, '${n} qavat', { n: qavatlar(D) })}`, x1 = x + INFO.w, C1 = chizgich(0, 0, PW * k / K.w, 150, tr);
  const bx = right ? x1 - 46 - C1.w : x + 48;
  return shimol(K, right ? x1 - 16 : x + 16, y + 22, 14, tr) + `<g transform="translate(${n2(bx)} ${n2(y + 26)})">${C1.svg}</g>`
    + tx(right ? x1 : x, y + INFO.h - 14, s, { fs: 10, a: right ? 'end' : 'start' }) + (src ? tx(right ? x1 : x, y + INFO.h - 1, tr('Atrof: OpenStreetMap, Overture Maps'), { fs: 8.5, c: MUT, a: right ? 'end' : 'start' }) : '');
}
/** belgilar (qavatlar soni, funksiya…): rang namunasi, nomi va binolar soni */
function belgilar(x: number, y: number, w: number, title: string, rows: [LegendItem, string][], tr: (s: string) => string): string {
  let g = tx(x, y + 10, title, { fs: 10.5, w: 600 }) + (rows.some(r => r[1]) ? tx(x + w, y + 10, tr('bino'), { fs: 9, c: MUT, a: 'end' }) : '') + `<line x1="${n2(x)}" y1="${n2(y + 16)}" x2="${n2(x + w)}" y2="${n2(y + 16)}" stroke="${INK}" stroke-width=".8"/>`;
  rows.forEach(([q, v], i) => {
    const yy = y + 16 + i * 17, hex = `#${q.color.toString(16).padStart(6, '0')}`;
    g += `<rect x="${n2(x)}" y="${n2(yy + 4)}" width="16" height="9.5" fill="${hex}"${q.hatch ? ' fill-opacity=".45"' : ''} stroke="${INK}" stroke-width=".4"/>` + tx(x + 24, yy + 12.5, q.label, { fs: 10 }) + (v ? tx(x + w, yy + 12.5, v, { fs: 10, a: 'end' }) : '')
      + `<line x1="${n2(x)}" y1="${n2(yy + 17)}" x2="${n2(x + w)}" y2="${n2(yy + 17)}" stroke="${RULE}" stroke-width=".7"/>`;
  });
  return g;
}
/** surat hali tayyor emas (wait) yoki qurilma uni ololmadi: uchastka va hajmlar konturi */
function kontur(D: AksoDoc, K: AxoKadr, R: Rect, tr: (s: string) => string, wait: boolean): string {
  const d = (r: XY[]) => `M${r.map(p => `${n2(p[0])} ${n2(p[1])}`).join('L')}Z`, B = axoBasis(K.az, K.tilt), far = (b: AksoBld) => b.c[0] * B.d[0] + b.c[1] * B.d[1];
  return `<g${wait ? ' data-akso-wait="1"' : ''}><path d="${D.site.map(r => d(r.map(p => on(K, R, yer(D, p))))).join('')}" fill="${G1}" stroke="${G3}" stroke-width=".6"/>`
    + [...D.blds].sort((a, b) => far(a) - far(b)).map(b => `<path d="${d(bldHull(K, R, b))}" fill="#fff" stroke="${G3}" stroke-width=".5"/>`).join('')
    + (wait ? tx(R.x + R.w / 2, R.y + R.h - 8, tr('Surat tayyorlanmoqda…'), { fs: 9, c: MUT, a: 'middle', halo: true }) : '') + '</g>';
}
const rasm = (url: string, R: Rect): string => `<image href="${esc(url)}" x="${n2(R.x)}" y="${n2(R.y)}" width="${n2(R.w)}" height="${n2(R.h)}" preserveAspectRatio="none"/>`;

/** surat (url), kutilayotgan surat (null) yoki olinmagan surat ('') */
const surat = (D: AksoDoc, K: AxoKadr, url: string | null, R: Rect, tr: (s: string) => string): string => (url ? rasm(url, R) : kontur(D, K, R, tr, url === null));
/** yozuvsiz surat (muqova, boshqa maketlar): W × H — sahifa birligida */
export const aksoSurat = (D: AksoDoc, K: AxoKadr, url: string | null, W: number, H: number, tr: (s: string) => string): string => surat(D, K, url, { x: 0, y: 0, w: W, h: H }, tr);

/** funksiya va demontaj belgilari — sahnadagi ranglar (editor beradi); qavatlilikda binolar soni bilan */
export interface AksoBelgi { title: string; rows: [LegendItem, string][] }

/** yozuv ostidagi oq joy: chekkasi asta yoʻqoladi (atrof suratida toʻrtburchak iz qolmasin) */
const yumshoq = (b: Box): string => [40, 34, 28, 22, 16, 11, 6, 2].map(m => `<rect x="${n2(b.x0 - m)}" y="${n2(b.y0 - m)}" width="${n2(b.x1 - b.x0 + 2 * m)}" height="${n2(b.y1 - b.y0 + 2 * m)}" rx="${m}" fill="#fff" fill-opacity=".3"/>`).join('');
/** Umumiy koʻrinish sahifasi: surat butun varaqda; url — null boʻlsa kontur */
export function aksoPage(D: AksoDoc, kind: AksoKind, K: AxoKadr, url: string | null, leg: AksoBelgi | null, tr: (s: string) => string): string {
  const atrof = kind === 'kontekst', lw = leg ? Math.min(230, Math.max(150, ...leg.rows.map(r => 24 + tw(r[0].label, 10) + (r[1] ? 34 : 8)))) : 0, lh = leg ? 20 + leg.rows.length * 17 : 0;
  // maʼlumot va belgilar uchun boʻsh burchak; model kadrni toʻliq egallagan boʻlsa (burchak qolmagan) — surat biroz kichrayadi, pastda joy ochiladi
  let R: Rect = { x: 0, y: 0, w: PW, h: PH }, k = 1, I = iz(D, K, R), inf: Box | null = null, lb: Box | null = null;
  const at = (w: number, h: number, i: number): Box => { const x = i % 2 ? PW - w : 0, y = i < 2 ? PH - h : 0; return { x0: x, y0: y, x1: x + w, y1: y + h }; };
  for (k = 1; k > 0.8; k -= 0.04) {
    R = { x: PW * (1 - k) / 2, y: 0, w: PW * k, h: PH * k }; I = iz(D, K, R);
    inf = [0, 1, 2, 3].map(i => at(INFO.w, INFO.h, i)).find(b => I.hammasi(b)) ?? null;
    lb = leg && inf ? [2, 3, 0, 1].map(i => at(lw, lh, i)).find(b => I.hammasi(b) && !hit(b, inf!, 12)) ?? null : null;
    if (inf && (lb || !leg)) break;
  }
  inf ??= at(INFO.w, INFO.h, 0); if (leg) lb ??= at(lw, lh, 2);
  const right = inf.x0 > PW / 2, pad = (b: Box) => (atrof ? yumshoq(b) : '');
  const bosh = kind === 'oq' || kind === 'funksiya' ? boshUchastka(D, K, R, I, tr) : [];
  const Y = kind === 'oq' ? chiqarmalar(yozuvlar(D, K, R, tr), I, [inf, ...(lb ? [lb] : [])]) : [];
  return surat(D, K, url, R, tr) + bosh.map(b => b.svg).join('') + Y.map(y => y.svg).join('')
    + pad(inf) + malumot(D, K, inf.x0, inf.y0, k, tr, atrof, right) + (leg && lb ? pad(lb) + belgilar(lb.x0, lb.y0, lw, leg.title, leg.rows, tr) : '');
}

/* ---------- yirik koʻrinish ---------- */
interface Nuqta { p: P3; l1: string; l2: string }
/** boʻlakdagi obyektlar: kadr ichida, bino ortida qolmagan nuqta; har tur bir marta, jami koʻpi bilan 8 ta */
function nuqtalar(D: AksoDoc, K: AxoKadr, tr: (s: string) => string): (Nuqta & { q: XY })[] {
  const out: (Nuqta & { q: XY })[] = [];
  const add = (cand: P3[], l1: string, l2: string, yerda = false) => {
    if (out.length >= 8) return;
    let best: { c: number; p: P3; q: XY } | null = null;
    for (const p of cand) {
      const u = axoXY(K, p), q: XY = [u[0] * YW, u[1] * PH]; if (q[0] < 34 || q[1] < 30 || q[0] > YW - 34 || q[1] > PH - 30 || !(yerda ? ochiq(D, K, p, 9 * K.w / YW) : korinadi(D, K, p))) continue;
      const near = Math.min(...out.map(o => Math.hypot(o.q[0] - q[0], o.q[1] - q[1])), 1e9); if (near < 46) continue;
      const c = Math.hypot((u[0] - 0.5) * 1.2, u[1] - 0.52) + (near < 90 ? 0.2 : 0); if (!best || c < best.c) best = { c, p, q };
    }
    if (best) out.push({ p: best.p, q: best.q, l1, l2 });
  };
  const top3 = (b: AksoBld): P3 => [b.c[0], b.c[1], b.z1], m2 = (a: number) => `${num(a)} m²`, qv = (n: number) => T(tr, '${n} qavat', { n });
  for (const u of JAMOAT) { const S = D.blds.filter(b => b.use === u); if (S.length) add(S.map(top3), tr(useDef(u).name), qv(Math.max(...S.map(b => b.fl)))); }
  const inK = D.blds.filter(b => { const u = axoXY(K, top3(b)); return u[0] > 0.04 && u[0] < 0.96 && u[1] > 0.05 && u[1] < 0.95; });
  for (const u of ['aralash', 'turar', 'yakka']) { const S = inK.filter(b => b.use === u).sort((a, b) => b.fl - a.fl); if (S.length) add(S.filter(b => b.fl === S[0].fl).map(top3), tr(useDef(u).name), qv(S[0].fl)); }
  const seen = new Set<string>();
  for (const s of [...D.streets].sort((a, b) => b.w - a.w)) {
    if (seen.has(s.name)) continue; const P: P3[] = [];
    for (const o of D.streets.filter(x => x.name === s.name)) for (let i = 1; i < o.pts.length; i++) { const a = o.pts[i - 1], b = o.pts[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12)); for (let j = 0; j < n; j++) P.push(yer(D, [a[0] + (b[0] - a[0]) * (j + 0.5) / n, a[1] + (b[1] - a[1]) * (j + 0.5) / n])); }
    const n0 = out.length; add(P, tr(s.name), T(tr, 'eni ${a} m', { a: num(s.w) }), true); if (out.length > n0) seen.add(s.name);
  }
  for (const [kind, nm] of [['bolalar', 'Bolalar maydonchasi'], ['sport', 'Sport maydonchasi'], ['kattalar', 'Kattalar maydonchasi']]) { const S = D.play.filter(p => p.kind === kind && p.a > 40); const n0 = out.length; add(S.map(p => yer(D, p.c)), tr(nm), ''); if (out.length > n0) { const o = out[out.length - 1], s = S.find(p => p.c[0] === o.p[0] && p.c[1] === o.p[1]); if (s) o.l2 = m2(s.a); } }
  for (const p of D.plots.filter(x => YASHIL.includes(x.use) || (x.build && !x.blds.length)).sort((a, b) => b.ha - a.ha)) { const nm = p.build ? tr('Boʻsh uchastka') : tr(useDef(p.use).name); if (!out.some(o => o.l1 === nm)) add([yer(D, p.c)], nm, T(tr, '${a} ga', { a: num(p.ha, 1) })); }
  return out.sort((a, b) => Math.round(a.q[1] / 90) - Math.round(b.q[1] / 90) || a.q[0] - b.q[0]);
}
const raqam = (x: number, y: number, n: number): string => `<circle cx="${n2(x)}" cy="${n2(y)}" r="8.5" fill="#fff" stroke="${INK}" stroke-width=".8"/>${tx(x, y + 3.4, String(n), { fs: 9.5, w: 600, a: 'middle' })}`;
/** kalit reja: uchastka, binolar va suratdagi boʻlak (yagona aksent), koʻrish yoʻnalishi */
function kalit(D: AksoDoc, K: AxoKadr, x: number, y: number, w: number, h: number, tr: (s: string) => string): { svg: string; h: number } {
  const F = [[0, 0], [1, 0], [1, 1], [0, 1]].map(q => axoGround(K, q[0], q[1])), S = D.site.flat(), xs = S.map(p => p[0]), ys = S.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(w / (x1 - x0), h / (y1 - y0)), H = (y1 - y0) * k, ox = x + (w - (x1 - x0) * k) / 2;
  const q = (p: XY): XY => [ox + (p[0] - x0) * k, y + (y1 - p[1]) * k], d = (r: XY[]) => `M${r.map(p => q(p).map(n2).join(' ')).join('L')}Z`;
  const m = q([(F[2][0] + F[3][0]) / 2, (F[2][1] + F[3][1]) / 2]), a = Math.atan2(q(F[0])[1] - q(F[3])[1], q(F[0])[0] - q(F[3])[0]), v = (r: number, t: number) => `${n2(m[0] + r * Math.cos(a + t))} ${n2(m[1] + r * Math.sin(a + t))}`;
  const svg = `<path d="${D.site.map(d).join('')}" fill="${G1}" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/><path d="${D.blds.map(b => d(b.r)).join('')}" fill="${G3}"/>`
    + `<path d="${d(F)}" fill="${ACC}" fill-opacity=".28" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M${v(8, 0)}L${v(6, 2.2)}L${v(6, -2.2)}Z" fill="${INK}"/>`
    + `<path d="M${n2(x + w - 6)} ${n2(y + 14)}L${n2(x + w - 2)} ${n2(y)}L${n2(x + w + 2)} ${n2(y + 14)}L${n2(x + w - 2)} ${n2(y + 11)}Z" fill="${INK}"/>${tx(x + w - 2, y + 24, tr('Sh'), { fs: 8, w: 600, a: 'middle' })}`;
  return { svg, h: H };
}
/** Yirik koʻrinish sahifasi: chapda kalit reja, raqamlar izohi va masshtab; oʻngda — surat */
export function yirikPage(D: AksoDoc, K: AxoKadr, N: number, url: string | null, tr: (s: string) => string): string {
  const R: Rect = { x: YX, y: 0, w: YW, h: PH }, W = YX - 30, P = nuqtalar(D, K, tr), kr = kalit(D, K, 0, 4, W, 210, tr);
  let g = url ? surat(D, K, url, R, tr) : `<svg x="${n2(R.x)}" y="0" width="${n2(R.w)}" height="${PH}" viewBox="${n2(R.x)} 0 ${n2(R.w)} ${PH}">${surat(D, K, url, R, tr)}</svg>`;
  g += kr.svg; let y = 4 + kr.h + 26;
  P.forEach((p, i) => {
    g += raqam(R.x + p.q[0], R.y + p.q[1], i + 1) + raqam(9, y + 6, i + 1);
    const ls = wrap(p.l1, W - 28, 10, 500); ls.forEach((s, j) => { g += tx(26, y + 9.5 + j * 13, s, { fs: 10, w: 500 }); });
    y += (ls.length - 1) * 13; if (p.l2) { g += tx(26, y + 22, p.l2, { fs: 9, c: MUT }); y += 12; }
    y += 21;
  });
  const c = chizgich(0, PH - 4, mpx(N), W * 0.9, tr);
  return g + tx(0, PH - 26, `1 : ${num(N)}`, { fs: 12, w: 600 }) + c.svg;
}
