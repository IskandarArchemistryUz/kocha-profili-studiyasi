import { describe, expect, it } from 'vitest';
// @ts-ignore
import fs from 'node:fs';
import { fromRaw, type RawPack, type RawRels } from '../../src/bogshunos/raw';
import { analyze, context, type Analysis, type Ctx } from '../../src/bogshunos/analyze';
import { design, VARS, type DesignOut } from '../../src/bogshunos/design';
import { targets } from '../../src/bogshunos/od';
import { blockRing } from '../../src/bogshunos/dastur';
import { qc } from '../../src/bogshunos/nazorat';
import { applyEdits, yolOrtasi, type Edit } from '../../src/bogshunos/edits';
import { toGeo } from '../../src/bogshunos/geojson';
import { frame } from '../../src/core/geo';
import type { BgData, BgFeat, BgSite, BgTree, MPoly, XY } from '../../src/bogshunos/types';
import { OPT } from './bog_lib';

/**
 * 22.12.2026 (egasi: «bogʻ yoʻllari» prototipi) — qabul sinovi: bogʻ yoʻllari bitta tarmoq.
 * Mavjud yoʻllar oʻz chizigʻida va chorrahalari bilan qoladi, yangi yoʻl faqat yetishmagan ulamada, hech bir yoʻl maysa oʻrtasida tugamaydi.
 * Oʻlchov sinovning oʻzida, natija chiziqlaridan olinadi (ilova kodidagi hisobga tayanmaydi).
 */
type Yol = { g: XY[]; w: number };
const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const oqD = (p: XY, g: XY[]) => { let m = Infinity; for (let i = 1; i < g.length; i++) m = Math.min(m, segD(p, g[i - 1], g[i])); return m; };
const halqaD = (p: XY, r: XY[]) => oqD(p, [...r, r[0]]);
const ichida = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const kopD = (p: XY, mp: MPoly) => { let m = Infinity; for (const pg of mp) { if (ichida(p, pg[0]) && !pg.slice(1).some(h => ichida(p, h))) return 0; for (const r of pg) m = Math.min(m, halqaD(p, r)); } return m; };
const uz = (g: XY[]) => { let s = 0; for (let i = 1; i < g.length; i++) s += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]); return s; };
const zich = (g: XY[], st = 1): XY[] => { const o: XY[] = [g[0]]; for (let i = 1; i < g.length; i++) { const a = g[i - 1], b = g[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / st)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
const kes = (a: XY, b: XY, c: XY, d: XY) => { const X = (p: XY, q: XY, r: XY) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return X(a, b, c) * X(a, b, d) < 0 && X(c, d, a) * X(c, d, b) < 0; };
const tegadi = (a: XY[], b: XY[]) => a.some((p, i) => (i === 0 || i === a.length - 1) && oqD(p, b) < 0.3) || b.some((p, i) => (i === 0 || i === b.length - 1) && oqD(p, a) < 0.3) || a.some((p, i) => i > 0 && b.some((q, j) => j > 0 && kes(a[i - 1], p, b[j - 1], q)));
/** yoʻl oʻqlari tutashgan (uch nuqtasi boshqa yoʻl oʻqida yoki oʻqlar kesishgan) boʻlaklar soni */
function bolak(P: { g: XY[] }[], asos: (i: number) => boolean = () => true): number { const par = P.map((_, i) => i), f = (i: number): number => (par[i] === i ? i : (par[i] = f(par[i]))); for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (f(i) !== f(j) && tegadi(P[i].g, P[j].g)) par[f(i)] = f(j); return new Set(P.map((_, i) => i).filter(asos).map(f)).size; }
/** asosiy (keng) yoʻl necha boʻlakdan iborat: undagi zina, koʻprik va deyarli shuncha keng sohil yoʻli ham uning davomi */
const asosiyBolak = (V: DesignOut['V']): number => { const w = VARS.find(v => v.id === V.id)!.wMain, K = V.paths.filter(p => p.tier === 'asosiy' || (p.tier !== 'ikkinchi' && p.tier !== 'soqmoq' && p.w >= w - 1)), P = [...K, ...V.bridges]; return bolak(P, i => K[i]?.tier === 'asosiy'); };
/** mavjud yoʻllarning hudud ichidagi qismi (1 m li nuqtalar qatori) */
const manba = (C: Ctx): XY[][] => C.paths.flatMap(p => { const o: XY[][] = []; let c: XY[] = []; for (const q of zich(p.g)) { if (ichida(q, C.boundary)) c.push(q); else { if (c.length > 1) o.push(c); c = []; } } if (c.length > 1) o.push(c); return o; });
/** mavjud chorrahalar: ≥ 3 shox tutashgan nuqtalar */
const chorraha = (C: Ctx): XY[] => { const m = new Map<string, { p: XY; n: number }>(); for (const p of C.paths) p.g.forEach((q, i) => { if (!ichida(q, C.boundary)) return; const k = q.map(v => v.toFixed(2)).join(), e = m.get(k) ?? { p: q, n: 0 }; e.n += i === 0 || i === p.g.length - 1 ? 1 : 2; m.set(k, e); }); return [...m.values()].filter(e => e.n > 2).map(e => e.p); };
/** yangi yoʻl qoplamasi (oʻqi ± eni / 2) maydoncha yoki bino ustiga chiqqan nuqtalar; manzilga kirish joyi (uchidan eni / 2 + 1,5 m) hisobga olinmaydi */
const ustida = (C: Ctx, S: XY[][], P: Yol[]): XY[] => { const T = [...C.playgrounds, ...C.pitches, ...C.blds].flat(); return P.flatMap(p => { const g = zich(p.g), a = g[0], b = g[g.length - 1], e = p.w / 2 + 1.5; return g.filter(q => Math.hypot(q[0] - a[0], q[1] - a[1]) > e && Math.hypot(q[0] - b[0], q[1] - b[1]) > e && !S.some(h => oqD(q, h) < 0.5) && kopD(q, T) < p.w / 2 - 0.1); }); };
/** maysa oʻrtasida tugagan uchlar: boshqa yoʻl, chegara, element, maydoncha, bino, amfiteatr yonida ham, mavjud boshi berk yoʻl uchida ham emas */
function osiq(C: Ctx, DO: DesignOut): XY[] {
  const P = DO.V.paths as Yol[], S = manba(C), uch = S.flatMap((g, i) => [g[0], g[g.length - 1]].filter(e => !S.some((h, j) => j !== i && oqD(e, h) < 1.5))), pad = [...C.playgrounds, ...C.pitches].flat(), B = [...C.boundary, C.boundary[0]];
  return P.flatMap((p, i) => [p.g[0], p.g[p.g.length - 1]].filter(e => !(P.some((q, j) => j !== i && oqD(e, q.g) < 0.3) || oqD(e, B) < 3 || (DO.V.blocks ?? []).some(b => kopD(e, [[blockRing(b)]]) < 1.5) || kopD(e, [...(DO.V.prog.amfiteatr ?? []), ...(DO.V.prog.terrasa ?? [])]) < 0.6 || kopD(e, pad) < 1.5 || C.blds.some(b => kopD(e, b) < 4) || DO.V.bridges.some(b => b.g.some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < 3)) || uch.some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < 1.5))));
}
/** yoʻl yetmagan joylar: element, bolalar yoki sport maydoni chetidan eng yaqin yoʻl chetigacha > 0,6 m (gulzor yoʻldan tomosha qilinadi, maydon ichidagi maydonga tashqisi orqali kiriladi) */
function yetmagan(C: Ctx, DO: DesignOut): string[] {
  const P = DO.V.paths as Yol[], pad = [...C.playgrounds, ...C.pitches].flat(), gap = (mp: MPoly) => Math.min(...P.map(p => Math.min(...zich(p.g, 0.5).map(q => kopD(q, mp))) - p.w / 2)), J: [string, MPoly][] = [...(DO.V.blocks ?? []).filter(b => b.el !== 'gulzor').map(b => [`${b.el} ${b.p.map(Math.round)}`, [[blockRing(b)]]] as [string, MPoly]), ...pad.filter(m => !pad.some(o => o !== m && ichida(m[0][0], o[0]))).map(m => [`maydon ${m[0][0].map(Math.round)}`, [m]] as [string, MPoly])];
  return J.map(([n, mp]) => [n, gap(mp)] as const).filter(([, d]) => d > 0.6).map(([n, d]) => `${n}: ${d.toFixed(1)} m`);
}
/** mavjud yoʻl ustida boʻlmagan (yangi) nuqtalar */
const yangi = (S: XY[][], P: Yol[]) => P.flatMap(p => zich(p.g).filter(q => !S.some(g => oqD(q, g) < 0.5)));
/** mavjud yoʻlga ≤ r m da u bilan bir yoʻnalishda (± 20°) ketgan yangi yoʻl uzunligi, m */
const qosh = (S: XY[][], P: Yol[], r = 6) => P.reduce((s, p) => { const g = zich(p.g); for (let i = 1; i < g.length; i++) { const a = g[i - 1], b = g[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6 || S.some(h => oqD(b, h) < 0.5)) continue; if (S.some(h => h.some((q, k) => { if (!k || segD(b, h[k - 1], q) > r) return false; const u = [q[0] - h[k - 1][0], q[1] - h[k - 1][1]], m = Math.hypot(u[0], u[1]) || 1; return Math.abs(u[0] * (b[0] - a[0]) + u[1] * (b[1] - a[1])) / m / l > 0.94; }))) s += l; } return s; }, 0);

/** yoʻllar boʻylab a dan b gacha eng qisqa masofa, m: har 1 m da nuqta, ≤ 0,6 m dagi nuqtalar tutashgan */
function masofa(P: { g: XY[] }[], a: XY, b: XY): number {
  const N: XY[] = [], E: [number, number][][] = [], katak = new Map<string, number[]>(), kal = (q: XY, i = 0, j = 0) => `${Math.floor(q[0]) + i} ${Math.floor(q[1]) + j}`;
  const ula = (i: number, j: number) => { const d = Math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]); E[i].push([j, d]); E[j].push([i, d]); };
  const qoy = (q: XY, r = 0.6) => { const i = N.length; N.push(q); E.push([]); for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const k of katak.get(kal(q, x, y)) ?? []) if (Math.hypot(N[k][0] - q[0], N[k][1] - q[1]) <= r) ula(i, k); (katak.get(kal(q)) ?? katak.set(kal(q), []).get(kal(q))!).push(i); return i; };
  for (const p of P) { let o = -1; for (const q of zich(p.g)) { const i = qoy(q); if (o >= 0) ula(o, i); o = i; } }
  const s = qoy(a), t = qoy(b), d = new Float64Array(N.length).fill(Infinity), H: [number, number][][] = [[[s, 0]]]; d[s] = 0;
  for (let k = 0; k < H.length; k++) for (let m = 0; m < (H[k]?.length ?? 0); m++) { const [i, v] = H[k][m]; if (i === t) return v; if (v > d[i]) continue; for (const [j, l] of E[i]) if (v + l < d[j] - 1e-9) { d[j] = v + l; (H[Math.floor(v + l)] ??= []).push([j, v + l]); } }
  return Infinity;
}
/** keraksiz yangi ulamalar: ustma-ust tushgan yoki olib tashlansa ham yoʻl deyarli uzaymaydigan (≤ 12 m va ≤ 1,4 marta) yoʻllar */
function ortiqcha(S: XY[][], P: Yol[]): string[] {
  const uch = (p: Yol): [XY, XY] => [p.g[0], p.g[p.g.length - 1]], bir = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3, r1 = (q: XY) => q.map(v => Math.round(v * 10) / 10).join();
  return P.flatMap((p, i) => { const [a, b] = uch(p), l = uz(p.g); if (l < 1 || S.some(h => oqD(p.g.length > 2 ? p.g[p.g.length >> 1] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], h) < 0.5)) return [];
    if (P.some((q, j) => { if (j >= i) return false; const [c, d] = uch(q); return Math.abs(uz(q.g) - l) < 0.5 && ((bir(a, c) && bir(b, d)) || (bir(a, d) && bir(b, c))); })) return [`takror ${r1(a)} → ${r1(b)}`];
    const m = masofa(P.filter(q => q !== p), a, b); return m <= Math.min(l + 12, 1.4 * l) ? [`${r1(a)} → ${r1(b)}: ${l.toFixed(0)} m, aylanib ${m.toFixed(0)} m`] : []; });
}

const hisob = (site: BgSite, data: BgData) => { const C = context(site, data), { A } = analyze(site, data, C, OPT), T = targets(C, data); return { site, C, A, DO: Object.fromEntries(VARS.map(v => [v.id, design(C, A, T.attr, T.inner, v, { kind: site.kind, tarixiy: !!site.tarixiy })])) as Record<'A' | 'B' | 'C', DesignOut> }; };

// ---- kichik sunʼiy bogʻ: 160 × 160 m ----
const yol = (g: XY[], v = 'footway'): BgFeat => ({ k: 'highway', v, g, kind: 'ln' });
const poly = (k: string, v: string, r: XY[], tags?: Record<string, string>): BgFeat => ({ k, v, g: [[r]] as MPoly, kind: 'pg', tags });
const bogcha = (osm: BgFeat[], o: { trees?: BgTree[]; tarixiy?: boolean; dem?: (x: number, y: number) => number } = {}) => hisob({ name: 'Sinov', place: 'Toshkent', origin: [69.28, 41.31], boundary: [[0, 0], [160, 0], [160, 160], [0, 160]], kind: 'turarjoy', rekonstruksiya: true, tarixiy: o.tarixiy }, { at: '', osm, trees: o.trees ?? [], dem: o.dem ? { x0: -15, y0: -15, step: 5, nx: 39, ny: 39, z: Array.from({ length: 39 * 39 }, (_, k) => o.dem!((k % 39) * 5 - 15, Math.floor(k / 39) * 5 - 15)), src: 'sinov' } : null, pop: [{ p: [80, -200], n: 900 }, { p: [380, 80], n: 700 }, { p: [80, 400], n: 500 }], popSrc: '', nets: [], tu: [] });
const aylana = (c: XY, r: number, n = 24): XY[] => Array.from({ length: n + 1 }, (_, i) => [c[0] + r * Math.cos(2 * Math.PI * (i % n) / n), c[1] + r * Math.sin(2 * Math.PI * (i % n) / n)] as XY);

describe('Bogʻ yoʻllari — kichik misollar', () => {
  // markaziy maydon atrofida ikki halqa va toʻrt nur: nurlar ikki nuqtali (chorrahadan chorrahagacha), avval ular butunlay oʻchib ketardi
  const h1 = aylana([80, 80], 20), h2 = aylana([80, 80], 45), nur = (i: number): BgFeat[] => { const a = i * Math.PI / 2, u = (r: number): XY => [80 + r * Math.cos(a), 80 + r * Math.sin(a)]; const k = i * 6; return [yol([h1[k], h2[k]]), yol([h2[k], u(80), u(95)])]; };
  const bosib = (P: Yol[], g: XY[]) => zich(g).filter(q => !P.some(p => oqD(q, p.g) < 0.5)).length;   // g chizigʻining yoʻlsiz qolgan metrlari
  it('nurli-halqali kompozitsiya saqlovchi va tarixiy variantda oʻz chizigʻida qoladi', () => {
    for (const tarixiy of [false, true]) {
      const { C, DO } = bogcha([yol(h1), yol(h2), ...[0, 1, 2, 3].flatMap(nur)], { tarixiy }), S = manba(C);
      for (const id of tarixiy ? ['A', 'B', 'C'] as const : ['A'] as const) {
        const P = DO[id].V.paths as Yol[];
        expect(bolak(P), `${id}: boʻlaklar`).toBe(1);
        expect(S.flat().filter(q => !P.some(p => oqD(q, p.g) < 0.3)).length, `${id}: yoʻqolgan nuqtalar`).toBe(0);
        expect(qosh(S, P), `${id}: mavjud yoʻl yonida unga parallel yangi yoʻl`).toBeLessThan(12);
        expect(osiq(C, DO[id]), `${id}: osilgan uchlar`).toEqual([]);
      } }
  });
  it('bir-biriga tutashmagan ikki yoʻl binoni aylanib oʻtgan silliq ulama bilan bogʻlanadi', () => {
    const bino: XY[] = [[60, 70], [100, 70], [100, 90], [60, 90]];
    const { C, DO } = bogcha([yol([[-10, 40], [170, 40]]), yol([[-10, 120], [170, 120]]), poly('building', 'pavilion', bino)]);
    for (const id of ['A', 'B', 'C'] as const) { const P = DO[id].V.paths as Yol[]; expect(bolak(P), id).toBe(1); expect(osiq(C, DO[id]), id).toEqual([]);
      const Y = yangi(manba(C), P); expect(Y.length, `${id}: yangi ulama bor`).toBeGreaterThan(20); expect(Y.filter(q => ichida(q, bino)).length, `${id}: bino ustida`).toBe(0);
      // yangi yoʻlda keskin sinish yoʻq: ketma-ket 3 m li boʻlaklar orasidagi burilish ≤ 50°
      for (const p of P) { const g = zich(p.g, 1); if (g.length < 8 || manba(C).some(s => oqD(g[g.length >> 1], s) < 0.5)) continue; for (let i = 3; i < g.length - 3; i++) { const u = [g[i][0] - g[i - 3][0], g[i][1] - g[i - 3][1]], v = [g[i + 3][0] - g[i][0], g[i + 3][1] - g[i][1]]; const c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1])); expect(c, `${id}: sinish`).toBeGreaterThan(Math.cos(50 * Math.PI / 180)); } } }
  });
  it('yoʻl uchi boshqa yoʻlga 1 m yetmay chizilgan boʻlsa, tutashtiriladi', () => {
    const { DO } = bogcha([yol([[-10, 80], [170, 80]]), yol([[80, 81], [80, 170]])]);
    const P = DO.A.V.paths as Yol[]; expect(bolak(P)).toBe(1); expect(P.some(p => [p.g[0], p.g[p.g.length - 1]].some(e => Math.hypot(e[0] - 80, e[1] - 80) < 0.3))).toBe(true);
  });
  it('yirik daraxt yonidan oʻtgan yangi yoʻl tanadan chetga suriladi, lekin chorrahadan uzilmaydi', () => {
    const T: BgTree[] = [[80, 60], [80, 72], [78, 85], [82, 98]].map(p => ({ p: p as XY, sp: 'Chinor', d: 60, c: 12, h: 18, ok: true }));
    const { C, DO } = bogcha([yol([[-10, 40], [170, 40]]), yol([[-10, 120], [170, 120]])], { trees: T });
    for (const id of ['A', 'B', 'C'] as const) { const P = DO[id].V.paths as Yol[]; expect(bolak(P), id).toBe(1); expect(osiq(C, DO[id]), id).toEqual([]); for (const t of T) for (const p of P) expect(oqD(t.p, p.g), `${id}: tanagacha`).toBeGreaterThan(p.w / 2 + 0.3 + 0.5); }
  });
  it('koʻl boʻyi yoʻli tarmoqqa ulanadi, suvga kirmaydi va mavjud sohil yoʻlini takrorlamaydi', () => {
    const kol = aylana([80, 80], 28).slice(0, -1), yaqin = aylana([80, 80], 34).slice(2, 12);
    const { C, DO } = bogcha([poly('natural', 'water', kol), yol([[-10, 20], [170, 20]]), yol([[-10, 140], [170, 140]]), yol([[20, -10], [20, 170]]), yol([[20, 80], yaqin[yaqin.length - 1]]), yol(yaqin), yol([yaqin[0], [140, 140]])]);
    for (const id of ['B', 'C'] as const) { const P = DO[id].V.paths as Yol[]; expect(bolak(P), id).toBe(1); expect(osiq(C, DO[id]), id).toEqual([]);
      expect(P.flatMap(p => zich(p.g)).filter(q => ichida(q, kol)).length, `${id}: suv ustida`).toBe(0);
      const S = P.filter(p => (p as unknown as { tier: string }).tier === 'sohil'); expect(S.reduce((s, p) => s + uz(p.g), 0), `${id}: sohil yoʻli`).toBeGreaterThan(80);
      expect(yangi(manba(C), P).filter(q => oqD(q, yaqin) < 4 && oqD(q, yaqin) > 0.5).length, `${id}: qoʻsh yoʻl`).toBeLessThan(12); }
  });
  it('koʻprik faqat boʻsh orolga quriladi: bino egallagan orolga koʻprik ham, kuzatish joyi ham qoʻyilmaydi', () => {
    const suv = (c: XY, orol: XY[]): BgFeat => ({ k: 'natural', v: 'water', g: [[aylana(c, 30).slice(0, -1), orol]] as MPoly, kind: 'pg' }), o1 = aylana([45, 80], 11).slice(0, -1), o2 = aylana([115, 80], 11).slice(0, -1);
    const { DO } = bogcha([suv([45, 80], o1), suv([115, 80], o2), poly('building', 'restaurant', o2), yol([[-10, 20], [170, 20]]), yol([[-10, 140], [170, 140]])]);
    for (const id of ['B', 'C'] as const) { const V = DO[id].V; expect(V.bridges.length, id).toBeGreaterThan(0);
      for (const b of V.bridges) for (const q of b.g) expect(halqaD(q, o2), `${id}: koʻprik uchi`).toBeGreaterThan(5);
      for (const t of V.items.filter(t => t.id === 'qushxona')) expect(halqaD(t.p, o1), `${id}: kuzatish joyi`).toBeLessThan(5); }
  });
  it('orolga mavjud koʻprikdan kiriladi: u saqlanadi, yangisi faqat orolning narigi tomonidan qoʻshiladi', () => {
    for (const [r, R, soni] of [[6, 24, 0], [24, 38, 1]] as const) {   // kichik orol — bitta kirish yetadi, kattasida narigi tomondan ham oʻtiladi
      const { DO } = bogcha([{ k: 'natural', v: 'water', g: [[aylana([80, 80], R).slice(0, -1), aylana([80, 80], r).slice(0, -1)]] as MPoly, kind: 'pg' }, yol([[-10, 20], [170, 20]]), yol([[-10, 140], [170, 140]]), yol([[80, 20], [80, 80 - r + 3]])]), kop: XY[] = [[80, 20], [80, 80 - r + 3]];
      for (const id of ['B', 'C'] as const) { const V = DO[id].V, P = V.paths as Yol[]; expect(zich(kop).filter(q => !P.some(p => oqD(q, p.g) < 0.5)).length, `${id}, orol ${r} m: mavjud koʻprik`).toBe(0);
        expect(V.bridges.length, `${id}, orol ${r} m: yangi koʻprik`).toBe(soni); for (const b of V.bridges) expect(Math.hypot(b.g[1][0] - 80, b.g[1][1] - (80 - r)), `${id}: oraliq`).toBeGreaterThan(40); } }
  });
  it('mavjud yoʻl suv boʻyidan ketgan boʻlsa, uning orqasidan ikkinchi sohil yoʻli chizilmaydi', () => {
    const kol = aylana([80, 80], 28).slice(0, -1), boy = aylana([80, 80], 30);   // yoʻl suvdan 2 m da, loyiha sohil yoʻli C variantda 9 m da
    const { C, DO } = bogcha([poly('natural', 'water', kol), yol(boy), yol([[-10, 80], [50, 80]]), yol([[110, 80], [170, 80]])]);
    for (const id of ['B', 'C'] as const) { const P = DO[id].V.paths as Yol[]; expect(qosh(manba(C), P, 12), `${id}: takror sohil yoʻli`).toBeLessThan(12); expect(zich(boy).filter(q => !P.some(p => oqD(q, p.g) < 0.5)).length, `${id}: mavjud sohil yoʻli`).toBe(0); }
  });
  it('maydon ichidagi maydonga yoʻl tashqi chetigacha boradi, ustidan oʻtmaydi', () => {
    const kv = (a: number): XY[] => [[80 - a, 80 - a], [80 + a, 80 - a], [80 + a, 80 + a], [80 - a, 80 + a]];
    const { C, DO } = bogcha([{ ...poly('leisure', 'pitch', kv(12)) }, { ...poly('leisure', 'track', kv(26)) }, yol([[-10, 30], [170, 30]])]);
    for (const id of ['A', 'B', 'C'] as const) { const P = DO[id].V.paths as Yol[], tash = kv(26); expect(yangi(manba(C), P).filter(q => ichida(q, tash) && halqaD(q, tash) > 0.3).length, `${id}: maydon ustida`).toBe(0); expect(ustida(C, manba(C), P), `${id}: yoʻl cheti maydon ustida`).toEqual([]); expect(P.some(p => p.g.some(q => halqaD(q, tash) < 0.5)), `${id}: maydonga yetgan`).toBe(true); }
  });
  it('koʻl yonidan oʻtgan toʻgʻri xiyobonning qisqa boʻlagi sohil yoʻliga aylanib qolmaydi', () => {
    // xiyobon koʻlning pastki uchidan 8 m da oʻtadi, ikki koʻndalang yoʻl uni shu joyda 22 m li boʻlakka ajratadi; asosiy oqim boshqa yoʻlda
    const kol = aylana([45, 72], 24).slice(0, -1), { DO } = bogcha([poly('natural', 'water', kol), yol([[-10, 40], [90, 40]]), yol([[34, 40], [34, -10]]), yol([[56, 40], [56, -10]]), yol([[90, -10], [90, 170]]), yol([[90, 80], [170, 80]])]);
    for (const id of ['B', 'C'] as const) { const P = DO[id].V.paths as (Yol & { tier: string })[]; expect(P.filter(p => p.tier === 'sohil' && p.g.every(q => Math.abs(q[1] - 40) < 0.3)).length, id).toBe(0); expect(P.some(p => p.tier === 'sohil'), `${id}: sohil yoʻli bor`).toBe(true); }
  });
  it('yoʻl transformator budkasiga emas, odamlar boradigan joyga boradi: favvora boʻlsa — uning yonigacha', () => {
    const budka: XY[] = [[120, 120], [123, 120], [123, 123], [120, 123]], fav = aylana([60, 60], 4, 12).slice(0, -1), h = aylana([60, 60], 9, 12), kor: string[] = [];
    const { C, DO } = bogcha([poly('building', 'yes', budka), { ...poly('amenity', 'fountain', fav), tags: { amenity: 'fountain' } }, yol(h), yol([[-10, 60], [51, 60]]), yol([[69, 60], [170, 60]]), yol([[60, 69], [60, 170]])]);
    for (const id of ['A', 'B', 'C'] as const) { const P = DO[id].V.paths as Yol[]; if (P.some(p => p.g.some(q => kopD(q, [[budka]]) < 4))) kor.push(`${id}: budkaga yoʻl`); if (yangi(manba(C), P).some(q => ichida(q, h))) kor.push(`${id}: favvora ustiga yoʻl`); if (zich(h).some(q => !P.some(p => oqD(q, p.g) < 0.5))) kor.push(`${id}: favvora halqasi yoʻq`); }
    expect(kor).toEqual([]);
  });
  it('oqim tushmagan kirishdan ham maydonga olib boradigan toʻgʻri xiyobon saqlanadi', () => {
    // favvorali aylanaga (102, 0) kirishidan toʻgʻri xiyobon boradi; oqim esa 22 m chapdagi kirishdan, xiyobonga yonma-yon (16 m) yoʻldan. Avval xiyobon olib tashlanib, kirish yon yoʻlga ulanib qolardi
    const h = aylana([102, 80], 14), osm = [yol(h), yol([[102, -10], [102, 12], h[18]]), yol([[80, -10], [80, 0], [86, 12], [86, 60], h[13]]), yol([[86, 12], [102, 12]]), yol([h[6], [102, 110], [102, 170]]), yol([[102, 110], [170, 110]])];
    const { DO } = bogcha([...osm, { ...poly('amenity', 'fountain', aylana([100.8, 78.4], 3, 12).slice(0, -1)), tags: { amenity: 'fountain' } }]);
    for (const id of ['A', 'B', 'C'] as const) expect(bosib(DO[id].V.paths as Yol[], [[102, 0], [102, 12], h[18]]), `${id}: xiyobonning yoʻqolgan qismi, m`).toBe(0);
  });
  it('maydonchaga bitta kirish yoʻli boradi: boshqa darvozadan kelgan odam ham shundan yuradi', () => {
    // maydoncha katta yoʻldan 12 m, koʻndalang yoʻldan 18 m. Avval gʻarbiy kirishdan alohida ulama chizilib, maydoncha burchagida V shaklli ikki yoʻl paydo boʻlardi
    const { C, DO } = bogcha([yol([[100, -10], [100, 170]]), yol([[-10, 74], [100, 74], [170, 74]]), poly('leisure', 'pitch', [[76, 92], [88, 92], [88, 112], [76, 112]])]);
    // 2,5 m li yoʻllar — loyiha elementlariga ulama, ular bu yerda hisobga olinmaydi
    for (const id of ['A', 'B', 'C'] as const) expect(yangi(manba(C), (DO[id].V.paths as Yol[]).filter(p => p.w !== 2.5)).length, `${id}: yangi yoʻl uzunligi, m`).toBeLessThan(18);
  });
  it('saqlangan yoʻl bitta chorrahadan chiqib, aylanib yana oʻsha chorrahaga qaytmaydi', () => {
    const J: XY = [130, 60], T: XY = [92, 66], { DO } = bogcha([yol([[130, -10], J, [130, 80], [130, 110], [130, 170]]), yol([[130, 80], [170, 80]]), yol([[-10, 110], [92, 110], [130, 110]]), yol([T, [60, 50], [60, 20], J]), yol([T, J]), yol([T, [92, 110]])]);
    for (const id of ['A', 'B', 'C'] as const) { const P = DO[id].V.paths as Yol[]; expect(bosib(P, [T, [60, 50], [60, 20], J]), `${id}: uzoqdagi yoʻl saqlangan`).toBe(0); expect(bosib(P, [T, [92, 110]]), `${id}: ikkinchi uchi boshqa yoʻlga ulangan`).toBe(0); }
  });
  it('marshrut umumiy yoʻl uchun 15 m dan koʻp aylanmaydi: toʻgʻri yoʻl bor joyda odam undan yuradi', () => {
    // ikki darvoza orasida toʻgʻri xiyobon (160 m), bolalar maydonchasi yonidan esa 179 m
    const X: XY = [120, 80], { DO } = bogcha([yol([[80, -10], [80, 0], [80, 160], [80, 170]]), yol([[80, 0], X]), yol([X, [80, 160]]), poly('leisure', 'playground', [[122, 73], [136, 73], [136, 87], [122, 87]])]);
    for (const id of ['A', 'B', 'C'] as const) { const o = DO[id].ods.find(o => [o.a, o.b].some(q => q[1] < 1) && [o.a, o.b].some(q => q[1] > 159))!; expect(uz(o.path), `${id}: janubdan shimolga, m`).toBeLessThan(176); }
  });
  // maydon halqasi: katta oqim uning bir yonidan oʻtadi. Avval halqaning yarmi tashlanar yoki bir yarmi keng, bir yarmi tor chiqardi
  const enlar = (P: Yol[], h: XY[]) => [...new Set(zich(h).map(q => P.filter(p => oqD(q, p.g) < 0.5)).filter(N => N.length < 2).map(N => N[0]?.w ?? 0))];   // chorraha nuqtasida ikki yoʻl bor — u yer hisobga olinmaydi
  it('maydon atrofidagi halqa butun qoladi va hamma joyida bir xil enda boʻladi', () => {
    const kichik = aylana([80, 80], 8, 12), ichki = aylana([80, 80], 6, 12), tash = aylana([80, 80], 17, 24), gb = (r: number) => [yol([[-10, 80], [80 - r, 80]]), yol([[80 + r, 80], [170, 80]])];
    for (const [nom, osm, H] of [['kichik halqa', [yol(kichik), ...gb(8)], [kichik]], ['yoʻl halqaning choragidan oʻtadi', [yol(kichik), yol([[-10, 80], [72, 80]]), yol([[80, 72], [80, -10]]), yol([[110, -10], [110, 170]]), yol([[-10, 110], [170, 110]]), yol([[30, 80], [30, 110]]), yol([[80, 30], [110, 30]])], [kichik]],
      ['halqaga bitta yoʻl boradi', [yol(kichik), yol([[30, 80], [72, 80]]), yol([[30, -10], [30, 170]]), yol([[130, -10], [130, 170]]), yol([[-10, 30], [170, 30]]), yol([[-10, 130], [170, 130]])], [kichik]], ['nurli ikki halqa', [yol(tash), yol(ichki), yol([[80, 86], [80, 97]]), yol([[80, 74], [80, 63]]), ...gb(17)], [tash]]] as [string, BgFeat[], XY[][]][]) {
      const { DO } = bogcha(osm); for (const id of ['A', 'B', 'C'] as const) for (const h of H) { const E = enlar(DO[id].V.paths as Yol[], h); expect(E, `${nom}, ${id}: enlar (0 — yoʻl yoʻq)`).toHaveLength(1); expect(E[0], `${nom}, ${id}`).toBeGreaterThan(0); } }
  });
  it('haykal atrofidagi halqa aniq aylana boʻladi: xaritadagi 10–12 burchakli siniq chiziq emas, nurlar ham aylananing oʻzida tugaydi', () => {
    for (const [R, N] of [[9, 10], [20, 12]]) {
      const h = aylana([80, 80], R, N), { C, DO } = bogcha([yol(h), yol([h[0], [170, 80]]), yol([h[N / 2], [-10, 80]]), yol([h[3], [h[3][0], 170]])]);
      for (const id of ['A', 'B', 'C'] as const) { const P = DO[id].V.paths as Yol[], nom = `${R} m li halqa, ${id}`; expect(bolak(P), nom).toBe(1); expect(osiq(C, DO[id]), nom).toEqual([]);
        // halqa boʻlaklari nuqtalarining markazdan uzoqligi
        const r = P.map(p => zich(p.g, 0.25)).filter(g => g.every(q => halqaD(q, h) < 0.8)).flat().map(q => Math.hypot(q[0] - 80, q[1] - 80));
        expect(Math.max(...r) - Math.min(...r), `${nom}: radiuslar farqi, m`).toBeLessThan(0.1); expect(bosib(P, aylana([80, 80], R, 72)), `${nom}: halqa oʻrnida va butun`).toBe(0); } }
  });
  it('xaritada keng yoʻlning yumaloq uchi ensiz halqaning ichiga chiqib turmaydi, oradagi tutashma ham uzilmaydi', () => {
    const { site, DO } = bogcha([yol(aylana([80, 80], 9, 12)), yol([[-10, 80], [71, 80]]), yol([[80, 71], [80, -10]]), yol([[110, -10], [110, 170]]), yol([[-10, 110], [170, 110]]), yol([[30, 80], [30, 110]]), yol([[80, 30], [110, 30]])]), F = frame(site.origin); let soni = 0;
    for (const id of ['A', 'B', 'C'] as const) { const V = DO[id].V, P = V.paths as Yol[], ch = (toGeo(site).variant(V).paths.features as { geometry: { coordinates: [number, number][] } }[]).map(f => f.geometry.coordinates.map(q => F.toLocal(q)));
      P.forEach((p, i) => { for (const [e, c] of [[p.g[0], ch[i][0]], [p.g[p.g.length - 1], ch[i][ch[i].length - 1]]]) { const eni = Math.max(0, ...P.filter((q, j) => j !== i && oqD(e, q.g) < 0.3).map(q => q.w)); if (!eni || eni > p.w - 0.3) continue;
        soni++; const qisqardi = Math.hypot(c[0] - e[0], c[1] - e[1]), uchi = p.w / 2 - qisqardi; expect(uchi, `${id}: ${p.w} m li yoʻlning uchi ${eni} m li yoʻl oʻqidan nariga chiqqan, m`).toBeLessThan(eni / 2 + 0.05); expect(uchi, `${id}: tutashma`).toBeGreaterThan(0); } }); }
    expect(soni).toBeGreaterThan(0);
  });
  it('xaritada siniq chizilgan egri yoʻl ravon boʻladi, oʻqi esa joyidan 0,5 m dan koʻp siljimaydi', () => {
    const egri = Array.from({ length: 16 }, (_, i) => [-10 + i * 12, 80 + 15 * Math.sin((-10 + i * 12) * Math.PI / 60)] as XY), burilish = (g: XY[]) => Math.max(0, ...g.slice(2).map((c, i) => { const u = [g[i + 1][0] - g[i][0], g[i + 1][1] - g[i][1]], v = [c[0] - g[i + 1][0], c[1] - g[i + 1][1]]; return Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180 / Math.PI; }));
    expect(burilish(egri)).toBeGreaterThan(20); const { DO } = bogcha([yol(egri)]);
    for (const id of ['A', 'B', 'C'] as const) { const P = (DO[id].V.paths as Yol[]).filter(p => zich(p.g).every(q => oqD(q, egri) < 0.6)); expect(Math.max(...P.map(p => burilish(p.g))), `${id}: burilish, °`).toBeLessThan(10); expect(zich(egri).filter(q => q[0] > 1 && q[0] < 159 && !P.some(p => oqD(q, p.g) < 0.5)).length, `${id}: joyidan siljigan`).toBe(0); }
  });
  it('mavjud yoʻl oʻz turida qoladi: taxminiy relyefdagi qiyalik uni zinaga aylantirmaydi, xaritadagi zina esa zinaligicha qoladi', () => {
    // relyef topografik syomkadan emas, umumiy modeldan: shimolga 10 % koʻtariladi. Asosiy yoʻlning oʻrtasida xaritada belgilangan 12 m zina
    const r = bogcha([yol([[80, -10], [80, 100]]), yol([[80, 100], [80, 112]], 'steps'), yol([[80, 112], [80, 170]])], { dem: (_, y) => y * 0.1 });
    for (const id of ['A', 'B', 'C'] as const) { const P = r.DO[id].V.paths.filter(p => p.g.every(q => Math.abs(q[0] - 80) < 0.5)), zina = P.filter(p => p.tier === 'zina' || p.tier === 'rampa'), y = zina.flatMap(p => p.g.map(q => q[1]));
      expect([Math.min(...y), Math.max(...y), zina.reduce((s, p) => s + uz(p.g), 0)].map(Math.round), `${id}: zina faqat xaritadagi joyida`).toEqual([100, 112, 12]);
      expect(Math.round(P.filter(p => p.tier === 'asosiy').reduce((s, p) => s + uz(p.g), 0)), `${id}: qolgan qismi oddiy asosiy yoʻl`).toBe(148);
      expect(qc(r.C, r.A, r.DO[id]).find(q => q.k.startsWith('Nishabi 5 %'))?.s, `${id}: qiyalik yashirilmaydi, tekshiruvda ogohlantiriladi`).toBe('ogoh'); }
  });
  it('mavjud maydoncha xaritadagi aniq chegarasi bilan chiziladi (3 m li toʻrdan arra tishli emas), tahrirdan keyin ham shunday qoladi', () => {
    const bur = (c: XY, w: number, d: number, a: number): XY[] => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [c[0] + u / 2 * Math.cos(a) - v / 2 * Math.sin(a), c[1] + u / 2 * Math.sin(a) + v / 2 * Math.cos(a)] as XY), sport = bur([60, 110], 36, 18, 0.35), bolalar = bur([115, 45], 22, 14, -0.5);
    const { C, DO } = bogcha([yol([[-10, 80], [170, 80]]), yol([[30, -10], [30, 170]]), poly('leisure', 'pitch', sport), poly('leisure', 'playground', bolalar)]);
    const uzoqligi = (V: DesignOut['V'], k: string, r: XY[]) => { const mp = (V.prog[k] ?? []).filter(pg => pg[0].some(q => ichida(q, r))); expect(mp, k).toHaveLength(1); return Math.max(...zich([...mp[0][0], mp[0][0][0]]).map(q => halqaD(q, r)), ...zich([...r, r[0]]).map(q => halqaD(q, mp[0][0]))); };
    for (const id of ['A', 'B', 'C'] as const) { const E: Edit[] = [{ t: 'furn', id: 'skameyka', p: [30, 150], a: 0 }];
      for (const [nom, V] of [['reja', DO[id].V], ['tahrirdan keyin', applyEdits(C, DO[id], E).V]] as const) { expect(uzoqligi(V, 'sport_mavjud', sport), `${id}, ${nom}: sport maydoni`).toBeLessThan(0.05); expect(uzoqligi(V, 'bolalar', bolalar), `${id}, ${nom}: bolalar maydoni`).toBeLessThan(0.05); } }
  });
  it('toʻgʻri xiyobon yonidagi maydonchada torayib qolmaydi: eni chorrahadan chorrahagacha bir xil', () => {
    const { DO } = bogcha([yol([[-10, 40], [170, 40]]), yol([[20, 40], [20, 120]]), yol([[20, 120], [140, 120]]), yol([[140, 120], [140, 40]]), poly('leisure', 'pitch', [[70, 122], [90, 122], [90, 145], [70, 145]])]);
    for (const id of ['A', 'B', 'C'] as const) { const E = enlar(DO[id].V.paths as Yol[], [[22, 120], [138, 120]]); expect(E, id).toHaveLength(1); }
  });
  it('yoʻl amfiteatr chizigʻida tugaydi: maysada toʻxtab qolmaydi, ustiga ham chiqmaydi', () => {
    // koʻlga qaragan 15 % qiyalik. Amfiteatr yelpigʻich shaklida: markazidan chetigacha har tomonda har xil, mavjud yoʻl esa uning oʻrnidan oʻtishi mumkin
    const kol: XY[] = [[60, 20], [100, 20], [100, 50], [60, 50]], dem = (_: number, y: number) => (y > 50 ? (y - 50) * 0.15 : 0), asos = [poly('natural', 'water', kol), yol([[-10, 10], [170, 10]]), yol([[-10, 120], [170, 120]]), yol([[30, 10], [30, 120]])];
    for (const [nom, osm] of [['yondan', asos], ['tepadan', [...asos, yol([[62, 90], [62, 120]])]], ['yoʻl shu joydan oʻtgan', [...asos, yol([[30, 62], [90, 62], [90, 120]])]]] as [string, BgFeat[]][]) { const { C, DO } = bogcha(osm, { dem });
      for (const id of ['B', 'C'] as const) { const V = DO[id].V, A = V.prog.amfiteatr, P = V.paths as Yol[], chet = (q: XY) => Math.min(...A.map(pg => halqaD(q, pg[0])));
        expect(A?.length, `${nom}, ${id}: amfiteatr bitta yaxlit joy`).toBe(1); expect(osiq(C, DO[id]), `${nom}, ${id}: osilgan uchlar`).toEqual([]);
        expect(P.flatMap(p => zich(p.g)).filter(q => kopD(q, A) === 0 && chet(q) > 0.6), `${nom}, ${id}: amfiteatr ustidan oʻtgan yoʻl`).toEqual([]);
        expect(Math.min(...P.flatMap(p => zich(p.g).map(q => kopD(q, A) - p.w / 2))), `${nom}, ${id}: yoʻl chetidan amfiteatrgacha, m`).toBeLessThan(0.3); } }
  });
  it('asosiy yoʻl uzluksiz: ikki darvozadan boshlangan keng yoʻl oʻrtada torayib qolmaydi', () => {
    // oqim ikki yonlama xiyobonga teng boʻlinadi: hech biri «asosiy» chegarasiga yetmaydi va shimoliy darvozaning keng yoʻli 30 m dan keyin uzilib qolardi
    const maydon = (x: number, y: number) => poly('leisure', 'playground', [[x - 6, y - 6], [x + 6, y - 6], [x + 6, y + 6], [x - 6, y + 6]]);
    const { DO } = bogcha([yol([[80, -10], [80, 30]]), yol([[80, 130], [80, 170]]), yol([[80, 30], [30, 50], [30, 110], [80, 130]]), yol([[80, 30], [130, 50], [130, 110], [80, 130]]), maydon(18, 80), maydon(142, 80)]);
    for (const id of ['A', 'B', 'C'] as const) { expect(DO[id].V.paths.filter(p => p.tier === 'asosiy').length, `${id}: asosiy yoʻl bor`).toBeGreaterThan(1); expect(asosiyBolak(DO[id].V), `${id}: asosiy yoʻl boʻlaklari`).toBe(1); }
  });
  it('yomgʻir bogʻi yoʻlning yonida turadi, uning ostiga kirmaydi', () => {
    // suv yoʻlga qarab oqadi: eng koʻp oqim toʻplanadigan joy — yoʻlning shundoq cheti
    const { DO } = bogcha([yol([[-10, 80], [170, 80]]), yol([[80, 80], [80, 170]]), poly('natural', 'water', [[110, 20], [140, 20], [140, 45], [110, 45]])], { dem: (x, y) => Math.abs(y - 84) * 0.04 + x * 0.002 });
    for (const id of ['B', 'C'] as const) { const V = DO[id].V, Y = V.prog.yomgir_bogi, P = V.paths as Yol[]; expect(Y.length, `${id}: yomgʻir bogʻi bor`).toBeGreaterThan(0);
      for (const pg of Y) { const d = Math.min(...P.map(p => Math.min(...zich(p.g).map(q => kopD(q, [pg]))) - p.w / 2)); expect(d, `${id}: yoʻl chetidan bogʻgacha, m`).toBeGreaterThan(0); expect(d, `${id}: yoʻldan suv yetib boradi, m`).toBeLessThan(10); } }
  });
  it('yomgʻir bogʻi kanal ustiga tushmaydi: xaritada kanal oʻqigina bor, qirgʻogʻi undan 7 m gacha', () => {
    const kanal: XY[] = [[-10, 92], [170, 92]], { DO } = bogcha([yol([[-10, 80], [170, 80]]), yol([[80, 80], [80, 170]]), poly('natural', 'water', [[110, 20], [140, 20], [140, 45], [110, 45]]), { k: 'waterway', v: 'canal', g: kanal, kind: 'ln' }], { dem: (x, y) => Math.abs(y - 90) * 0.04 + x * 0.002 });
    for (const id of ['B', 'C'] as const) { const Y = DO[id].V.prog.yomgir_bogi; expect(Y.length, `${id}: yomgʻir bogʻi bor`).toBeGreaterThan(0); expect(Math.min(...zich(kanal).map(q => kopD(q, Y))), `${id}: kanal oʻqigacha, m`).toBeGreaterThan(7); }
  });
  it('yomgʻir bogʻi bino devoridan kamida 4 m uzoqda: poydevor ostidagi tuproq namlansa choʻkadi', () => {
    const uy: XY[] = [[4, 93], [70, 93], [70, 110], [4, 110]], { DO } = bogcha([yol([[-10, 80], [170, 80]]), yol([[80, 80], [80, 170]]), poly('natural', 'water', [[110, 20], [140, 20], [140, 45], [110, 45]]), poly('building', 'yes', uy)], { dem: (x, y) => Math.abs(y - 87) * 0.04 + x * 0.002 });
    for (const id of ['B', 'C'] as const) { const Y = DO[id].V.prog.yomgir_bogi; expect(Y.length, `${id}: yomgʻir bogʻi bor`).toBeGreaterThan(0); expect(Math.min(...Y.flatMap(pg => pg[0].map(q => kopD(q, [[uy]])))), `${id}: devorgacha, m`).toBeGreaterThanOrEqual(4); }
  });
  it('loyiha tekshiruvi uzilgan tarmoqni xato deb koʻrsatadi', () => {
    const { C, A, DO } = bogcha([yol([[-10, 40], [170, 40]]), yol([[80, 40], [80, 120]]), yol([[-10, 120], [170, 120]])]), qator = (D: DesignOut) => qc(C, A, D).find(r => r.k === 'Yoʻllar tarmogʻi')!;
    expect(qator(applyEdits(C, DO.A, []))).toMatchObject({ s: 'ok', v: 'bitta tarmoq' });
    const V = DO.A.V, ora = V.paths.map((p, i) => ({ i, p })).filter(({ p }) => zich(p.g).some(q => q[1] > 45 && q[1] < 115)).map(({ i, p }) => ({ t: 'path-del' as const, i, p: yolOrtasi(p.g) }));
    const r = qator(applyEdits(C, DO.A, ora)); expect(r.s).toBe('xato'); expect(r.v).toMatch(/^\d+ boʻlakka uzilgan$/);
  });
  it('qoʻlda oʻzgartirilgan yoʻl tarmoq qayta hisoblanganda ham topiladi; joyi yozilmagan eski tahrir boshqa yoʻlga tegmaydi', () => {
    const asos = [yol([[-10, 40], [170, 40]]), yol([[80, 40], [80, 120]]), yol([[-10, 120], [170, 120]])], M: XY = [80, 80];
    const a = bogcha(asos).DO.A, h = bogcha([...asos, yol([[50, 40], [50, 120]])]), b = h.DO.A, orta = (V: DesignOut['V']) => V.paths.findIndex(q => oqD(M, q.g) < 0.3), i = orta(a.V), p = yolOrtasi(a.V.paths[i].g);
    expect(orta(b.V), 'sinov sharti: raqam siljigan').not.toBe(i);
    const ol = applyEdits(h.C, b, [{ t: 'path-del', i, p }]).V; expect(orta(ol)).toBe(-1); expect(ol.paths.length).toBe(b.V.paths.length - 1); expect(ol.eski ?? 0).toBe(0);
    const en = applyEdits(h.C, b, [{ t: 'path-set', ref: `o${i}`, p, w: 7.7 }]).V; expect(en.paths.filter(q => q.w === 7.7).map(q => oqD(M, q.g) < 0.3)).toEqual([true]);
    // 22.12 gacha saqlangan tahrirda faqat raqam bor: yangi tarmoqda u boshqa yoʻlni bildiradi — qoʻllanmaydi, soni aytiladi
    const E: Edit[] = [{ t: 'path-del', i }, { t: 'path-set', ref: `o${i}`, w: 7.7 }], x = applyEdits(h.C, b, E).V; expect(x.paths.map(q => [q.g, q.w])).toEqual(b.V.paths.map(q => [q.g, q.w])); expect(x.eski).toBe(2);
  });
});

const F = JSON.parse(fs.readFileSync('tests/fixtures/bogshunos/boglar.json', 'utf8')) as Record<string, { name: string; raw: RawPack; rels: RawRels; pop: [number, number, number][]; place: string }>;
const TARIXIY = /skver|xiyobon|сквер|аллея|square|memorial|мемориал|yodgorlik|xotira/i;
describe('Bogʻ yoʻllari — 7 haqiqiy bogʻ, uch variant', () => {
  for (const [k, b] of Object.entries(F)) it(`${b.name}: bitta tarmoq, chorrahalar joyida, osilgan uch yoʻq`, () => {
    const { site, data } = fromRaw(b.raw, b.rels, b.pop, { kind: 'tuman', place: b.place }); site.tarixiy = TARIXIY.test(b.name);
    const { C, DO }: { C: Ctx; A: Analysis; DO: Record<'A' | 'B' | 'C', DesignOut> } = hisob(site, data), S = manba(C), J = chorraha(C), suv = C.lakes.flat(), uy = C.blds.flat(), ZINA = C.paths.filter(p => p.h === 'steps').map(p => p.g);
    const N: Record<string, unknown> = {}, M: Record<string, unknown> = {};
    for (const id of ['A', 'B', 'C'] as const) {
      const V = DO[id].V, P = V.paths as Yol[], Y = yangi(S, P), saqla = id === 'A' || !!site.tarixiy, birik = [...P, ...V.bridges.map(q => ({ g: q.g }))];
      N[id] = { bolak: bolak(birik), osiq: osiq(C, DO[id]).length, darvoza: V.gates.filter(g => !P.some(p => oqD(g.p, p.g) < 0.5)).length, bino: Y.filter(q => kopD(q, uy) === 0).length, suv: Y.filter(q => kopD(q, suv) === 0 && !V.bridges.some(g => oqD(q, g.g) < 3)).length, ustida: ustida(C, S, P).length, yetmagan: yetmagan(C, DO[id]), ortiqcha: ortiqcha(S, P),
        // xaritada oddiy boʻlgan yoʻl zinaga aylanmaydi; saqlangan zina oddiy yoʻl boʻlib qolmaydi
        asosiy: asosiyBolak(V),
        // element kanal ustiga qoʻyilmaydi: xaritada kanal oʻqigina bor, qirgʻogʻi undan 7 m gacha
        kanal: (V.blocks ?? []).filter(b => C.canals.some(c => zich(c).some(q => kopD(q, [[blockRing(b)]]) < 7))).map(b => b.el),
        zina: V.paths.filter(p => (p.tier === 'zina') !== ZINA.some(g => zich(p.g).every(q => oqD(q, g) < 0.5)) && S.some(g => zich(p.g).every(q => oqD(q, g) < 0.5))).length,
        ...(saqla ? { yoqolgan: S.flat().filter(q => !P.some(p => oqD(q, p.g) < 0.5)).length, chorraha: J.filter(q => P.filter(p => oqD(q, p.g) < 0.3).length < 2).length } : {}) };
      M[id] = { bolak: 1, osiq: 0, darvoza: 0, bino: 0, suv: 0, ustida: 0, yetmagan: [], ortiqcha: [], asosiy: 1, kanal: [], zina: 0, ...(saqla ? { yoqolgan: 0, chorraha: 0 } : {}) };
    }
    expect(N, k).toEqual(M);
  }, 60000);
});
