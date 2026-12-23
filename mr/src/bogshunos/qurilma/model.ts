/**
 * Telefon va planshet chizmasining maʼlumoti va hisobi (23.12.2026): hovli mahalliy metrda (X sharq, Y shimol), koʻpburchak — [x, y, x, y…].
 * Fasl — turning haqiqiy gullash, meva va kuzgi rang oylaridan (assort PHEN), balandlik — kesim YETUK, oʻsish — mr3d `grow` formulasi (three.js yuklanmasin deb shu yerda).
 */
import type { NK } from '../nets';
import type { Phen, Sp } from '../assort';
import { YETUK } from '../kesim';

export type Rgb = [number, number, number];
export type Tekis = number[];
/** daraxt yoki buta turi, chizish uchun kerakli xossalari bilan */
export interface Tur { i: number; l: string; n: string; g: Sp['g']; k: string; suv: boolean; oz: boolean; f: number[]; m: number[]; a: boolean; e: boolean; cr: number; bal: number; sh: string; ys: Rgb; gc: Rgb | null; kc: Rgb; mc: Rgb; og: number; ert: number }
export interface Dar { i: number; x: number; y: number; cr: number; t: number; /** oʻsib chiqish animatsiyasi, 0…1 */ g?: number }
export interface Zona { k: string; p: Tekis[]; /** shu zona tegishli maydoncha (Variant.blocks id) */ id: string | null; nuq: Nuqtalar | null }
export interface Nuqtalar { mix: string; n: [number, number, number, number][] }
export interface Bino { i: number; r: Tekis; f: number; h: number; cx: number; cy: number }
export interface Yol { w: number; t: 0 | 1; i: number; l: Tekis }
export interface Jihoz { id: string; p: Tekis; b: string | null }
export interface Nuqta { x: number; y: number; n: string; nom: string; id: string; b: string | null }
export interface MixTur { h: number; oy: [string, number][] }
export interface Mdl {
  site: Tekis; bb: [number, number, number, number]; B: Bino[]; tur: Tur[]; dar: Dar[]; /** mavjud (saqlanadigan) daraxtlar */ eski: { x: number; y: number; r: number }[];
  zona: Zona[]; yol: Tekis[][]; oq: Yol[]; jihoz: Jihoz[]; mr: { c: Rgb; p: Tekis }[]; mrl: { c: Rgb; l: Tekis }[]; nuqta: Nuqta[]; chiroq: [number, number, boolean][];
  tarmoq: { k: NK; l: Tekis }[]; mix: Record<string, MixTur[]>; ua: boolean;
}

export const RAD = Math.PI / 180;
export const chek = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const c01 = (v: number): number => chek(v, 0, 1);
export const sil = (t: number): number => { t = c01(t); return t * t * (3 - 2 * t); };
export const hx = (q: string): Rgb => { q = q.replace('#', ''); if (q.length === 3) q = q.replace(/./g, '$&$&'); return [parseInt(q.slice(0, 2), 16), parseInt(q.slice(2, 4), 16), parseInt(q.slice(4, 6), 16)]; };
export const mx = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c: Rgb, a = 1): string => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`);
const J = (a: string, b: string): [Rgb, Rgb] => [hx(a), hx(b)];
/** ranglar: [kunduzgi, tungi] */
export const P = {
  ink: J('141414', 'eceae5'), qish: J('e6e3d6', '22211c'), bahor: J('dcebc8', '1e2c18'), yoz: J('d9e6ca', '1b2917'), kuz: J('e9e4ca', '282518'), yol: J('fbfaf6', '303031'), kesik: J('dedbd4', '0b0b0c'), devor: J('f6f5f1', '1b1b1c'),
  xojalik: J('eee7d8', '2d2a24'), sport_mavjud: J('c9dcc4', '29422d'), sport_yangi: J('c9dcc4', '29422d'), workout: J('c9dcc4', '29422d'), skeyt: J('dfddd6', '2c2c2b'), kattalar: J('f1e5d3', '35291d'), piknik: J('f1e5d3', '35291d'), sokin_bog: J('dbe6c4', '27341d'), gulzor: J('d3dfba', '27341d'),
  bolalar: J('f3e0d3', '3f2a1f'), suv_oyin: J('d6e6ea', '1f3136'), otloq: J('dfe3bd', '2b2e19'), maydon: J('f1eee6', '2c2b28'), xizmat: J('e9e4da', '2d2a24'), botqoq: J('cfdcc4', '20301f'), yomgir_bogi: J('cbdcc8', '20302a'), brend: J('f0b323', 'f0b323'), xato: J('b23a2e', 'ef7d70'), ok: J('2b7449', '6cc08f'), yaproqsiz: J('d8d3c8', '3a3731'), tanlov: J('2a6fb0', '6fa4dc'),
};
export type Rang = keyof typeof P;
export type Ranglar = Record<Rang, Rgb> & { maysa: Rgb };
export const zonaRang = (c: Ranglar, k: string): Rgb => (k in P ? c[k as Rang] : c.xojalik);

/* ---------- turlar: shakl, barg va meva rangi ---------- */
const jins = (l: string): string => l.split(' ')[0];
const SHAKL: Record<string, string> = { Albizia: 'soyabon', Betula: 'tuxum', Populus: 'tuxum', Salix: 'osma', Platycladus: 'konus', Picea: 'konus', Cupressus: 'ustun', Juniperus: 'konus', Pinus: 'konus', Thuja: 'konus' };
const YASHIL: Record<string, string> = { Acer: '86a95a', Malus: '7d8f5a', Ziziphus: '86a85c', Albizia: '8bb06a', Betula: '90b264', Celtis: '769a5a', Elaeagnus: 'a3b394', Hippophae: '9fb08e', Juniperus: '5f8168', Pinus: '4f7350', Picea: '6d8f8a', Cupressus: '6f8f80', Platycladus: '64885a', Thuja: '5f8454', Populus: '9db58d', Punica: '6f9a52', Quercus: '6b8c4a', Salix: '9ab082', Tilia: '8caa74', Ulmus: '6f9550', Platanus: '88a662' };
const MEVA: Record<string, string> = { 'Crataegus pontica': 'e0a83b', Crataegus: 'b5382a', Malus: '8e2a3c', 'Prunus armeniaca': 'f0a33a', Ziziphus: '9a4a26', Berberis: 'c2302a', Celtis: '5a3a32', Cotoneaster: 'a52a2a', Elaeagnus: 'd9b98a', Hippophae: 'ef8a22', Juniperus: '5a6b86', Lonicera: 'c8372e', Punica: 'c8302c', Rosa: 'c8372e', Morus: '4a2334', Juglans: '7f9a4a' };
/** gul tojni qancha qoplaydi: oʻrik bargsiz gullaydi → 1 */
const OGIR: Record<string, number> = { Malus: .92, Prunus: 1, Cercis: .95, Crataegus: .55, Albizia: .5, Berberis: .35, Elaeagnus: .3, Cotoneaster: .4, Lonicera: .35, Punica: .35, Tilia: .4, Syringa: .7, Spiraea: .8, Tamarix: .75, Koelreuteria: .6, Catalpa: .6, Aesculus: .6, Rosa: .5 };
const ERTA = new Set(['Salix', 'Populus', 'Betula']), KECH = new Set(['Ziziphus', 'Albizia', 'Pistacia', 'Punica', 'Quercus', 'Catalpa', 'Gymnocladus', 'Gleditsia']);
export function turYasa(i: number, s: Sp, ph: Phen | undefined, nom: string, cr: number): Tur {
  const j = jins(s.lat), ol = <T,>(X: Record<string, T>): T | undefined => X[s.lat] ?? X[j];
  return { i, l: s.lat, n: nom, g: s.g, k: s.size, suv: s.water === 'Т', oz: s.native, f: ph?.f ?? [], m: ph?.fr ?? [], a: !!ph?.a, e: !!ph?.e, cr, bal: YETUK[s.size] ?? (s.g === 'buta' ? (s.size === 'КвД' ? 4 : s.size === 'Кс' ? 1.8 : 3) : 10),
    sh: s.g === 'buta' ? 'buta' : SHAKL[j] ?? (s.g === 'igna' ? 'konus' : /К$/.test(s.size) && s.size !== 'Д4К' ? 'ustun' : 'yumaloq'), ys: hx(YASHIL[j] ?? '7fa25a'), gc: ph?.fc ? hx(ph.fc) : null, kc: hx(ph?.a ?? 'c6b468'), mc: hx(ol(MEVA) ?? 'b5382a'), og: ol(OGIR) ?? .3, ert: ERTA.has(j) ? 2.55 : KECH.has(j) ? 3.35 : 2.95 };
}

/* ---------- fasl ---------- oy: 0…12, 3,5 — aprel oʻrtasi */
function davr(o: number, M: number[]): number { const m = Math.floor(o) + 1, x = o - Math.floor(o); if (!M.includes(m)) return 0; return Math.min(M.includes(m === 1 ? 12 : m - 1) ? 1 : c01((x + .04) / .32), M.includes(m === 12 ? 1 : m + 1) ? 1 : c01((1.04 - x) / .32)); }
export interface Fasl { barg: number; gul: number; meva: number; kuz: number; yosh: number; tola: number }
export function fasl(T: Tur, o: number): Fasl {
  const barg = T.e ? 1 : sil((o - T.ert) / .75) * (1 - sil((o - 10.05) / 1.05)), gul = T.f.length && T.gc ? davr(o, T.f) : 0, meva = T.m.length ? davr(o, T.m) : 0;
  return { barg, gul, meva, kuz: T.e ? 0 : sil((o - 9.05) / .95), yosh: T.e ? 0 : 1 - sil((o - T.ert) / 1.7), tola: Math.max(barg, gul * (T.og > .8 ? T.og : 0)) };
}
export function rangi(T: Tur, F: Fasl, tun: number): Rgb {
  let b = mx(T.ys, [190, 212, 118], F.yosh * .55); b = mx(b, T.a ? T.kc : mx(T.kc, T.ys, .35), F.kuz * .92); if (F.gul && T.gc && T.og > .8) b = mx(b, T.gc, F.gul * T.og * (1 - F.barg * .35)); return tun ? mx(b, [14, 18, 14], .42 * tun) : b;
}
/** yil tasmasi uchun bitta rang: yaproqsiz → barg, gul, kuz, meva */
export function tasmaRang(T: Tur, o: number, tun: boolean): Rgb { const F = fasl(T, o); let c = rangi(T, F, 0); if (F.gul && T.gc && T.og <= .8) c = mx(c, T.gc, F.gul * .72); if (F.meva && !F.gul) c = mx(c, T.mc, F.meva * .26); return mx(P.yaproqsiz[tun ? 1 : 0], tun ? mx(c, [14, 18, 14], .2) : c, F.tola); }
export const kunRaqam = (o: number): number => Math.round(o * 30.42) + 1;
export const osish = (T: Tur, yil: number): number => (T.g === 'buta' ? .45 + .55 * Math.min(1, yil / 6) : Math.min(1, .25 + .75 * yil / 20));
/** turning eng chiroyli payti: gul → kuz → yoz */
export const eng = (T: Tur): number => (T.f.length && T.gc ? T.f[0] - .5 + (T.f.length > 1 ? .5 : 0) : T.a ? 9.9 : 6.2);
export function sanoq(M: Mdl, o: number): { gul: number; kuz: number; yap: number; n: number } { let gul = 0, kuz = 0, yap = 0; for (const t of M.dar) { const T = M.tur[t.t], F = fasl(T, o); if (F.gul > .5) gul++; else if (F.kuz > .6 && F.barg > .25 && T.a) kuz++; else if (F.barg < .15) yap++; } return { gul, kuz, yap, n: M.dar.length }; }
/** tasmadagi qatorlar tartibi: erta gullaganidan boshlab, keyin kuz rangi, oxirida doim yashillari */
export function qatorlar(M: Mdl, yoniq?: (t: Dar) => boolean): { t: number; a: number }[] { const K = (T: Tur): number => (T.e ? 90 : T.f.length && T.gc ? T.f[0] : T.a ? 30 + (T.kc[0] - T.kc[1]) / -10 : 60); return M.dar.slice().sort((a, b) => K(M.tur[a.t]) - K(M.tur[b.t]) || a.t - b.t).map(t => ({ t: t.t, a: !yoniq || yoniq(t) ? 1 : .16 })); }

/* ---------- quyosh ---------- mahalliy vaqt → [sharq, shimol, tepa] birlik vektori, balandlik va azimut (°) */
let KENG = 41.29, UZUN = 69.44, MERID = 75;
export const joyQoy = (lat: number, lon: number, ua: boolean): void => { KENG = lat; UZUN = lon; MERID = ua ? 30 : 75; };
export interface Quyosh { v: Rgb; bal: number; az: number }
export function quyosh(soat: number, kun: number): Quyosh {
  const b = 2 * Math.PI * (kun - 81) / 364, eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b), d = 23.45 * RAD * Math.sin(2 * Math.PI * (284 + kun) / 365), H = 15 * RAD * (soat + (4 * (UZUN - MERID) + eot) / 60 - 12), f = KENG * RAD;
  const z = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H), e = -Math.cos(d) * Math.sin(H), n = Math.cos(f) * Math.sin(d) - Math.sin(f) * Math.cos(d) * Math.cos(H);
  return { v: [e, n, z], bal: Math.asin(z) / RAD, az: (Math.atan2(e, n) / RAD + 360) % 360 };
}
export function kunChiq(kun: number): [number, number] { let a = 0, b = 0; for (let t = 3; t < 12; t += .05) if (quyosh(t, kun).bal > 0) { a = t; break; } for (let t = 22; t > 12; t -= .05) if (quyosh(t, kun).bal > 0) { b = t; break; } return [a, b]; }
export function soatY(v: number): string { const d = Math.round(v * 60); return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`; }

/* ---------- geometriya ---------- */
export function ichida(r: Tekis, x: number, y: number): boolean { let q = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) q = !q; return q; }
export const polida = (p: Tekis[], x: number, y: number): boolean => ichida(p[0], x, y) && !p.slice(1).some(r => ichida(r, x, y));
/** koʻpburchak chetidagi eng yaqin nuqta */
export function chetga(r: Tekis, x: number, y: number): [number, number] { let e = Infinity, X = x, Y = y; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j], ay = r[j + 1], ux = r[i] - ax, uy = r[i + 1] - ay, t = c01(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1)), px = ax + ux * t, py = ay + uy * t, d = Math.hypot(x - px, y - py); if (d < e) { e = d; X = px; Y = py; } } return [X, Y]; }
export function masofa(x: number, y: number, l: Tekis): number { let m = Infinity; for (let i = 0; i + 3 < l.length; i += 2) { const ax = l[i], ay = l[i + 1], dx = l[i + 2] - ax, dy = l[i + 3] - ay, q = c01(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)); m = Math.min(m, Math.hypot(x - ax - dx * q, y - ay - dy * q)); } return m; }
export const yopiq = (r: Tekis): Tekis => [...r, r[0], r[1]];
export const devorgacha = (M: Mdl, x: number, y: number): number => Math.min(...M.B.map(b => (ichida(b.r, x, y) ? 0 : masofa(x, y, yopiq(b.r)))), 1e9);
export function yolgacha(M: Mdl, x: number, y: number): number { let m = 1e9; for (const p of M.yol) { if (polida(p, x, y)) return 0; for (const r of p) m = Math.min(m, masofa(x, y, yopiq(r))); } if (!M.yol.length) for (const q of M.oq) m = Math.min(m, Math.max(0, masofa(x, y, q.l) - q.w / 2)); return m; }
/** quyosh tomonga chiziq uyga uriladimi */
export function tosiq(M: Mdl, a: number, b: number, q: Quyosh): boolean {
  const u = Math.hypot(q.v[0], q.v[1]) || 1e-9, ux = q.v[0] / u, uy = q.v[1] / u, tg = Math.max(.01, q.v[2] / u);
  return M.B.some(w => { const Lm = w.h / tg; for (let i = 0; i < w.r.length; i += 2) { const j = (i + 2) % w.r.length, x1 = w.r[i] - a, y1 = w.r[i + 1] - b, x2 = w.r[j] - a, y2 = w.r[j + 1] - b, d = ux * (y2 - y1) - uy * (x2 - x1); if (Math.abs(d) < 1e-6) continue; const s = (x1 * (y2 - y1) - y1 * (x2 - x1)) / d, t = (x1 * uy - y1 * ux) / d; if (s > 0 && s < Lm && t >= 0 && t <= 1) return true; } return false; });
}
/** hovli boʻylab teng toʻr: nuqtalar soni taxminan `n` dan oshmaydi (katta bogʻda qadam oʻzi kattalashadi) */
export function tor(M: Mdl, kamida: number, n = 1200): { h: number; p: [number, number][] } { const [x0, y0, x1, y1] = M.bb, q = Math.max(kamida, Math.sqrt((x1 - x0) * (y1 - y0) / n)), p: [number, number][] = []; for (let x = x0 + q / 2; x < x1; x += q) for (let y = y0 + q / 2; y < y1; y += q) if (ichida(M.site, x, y)) p.push([x, y]); return { h: q, p }; }
/** hovlining uy soyasidagi ulushi */
export function uySoya(M: Mdl, soat: number, kun: number): number { const q = quyosh(soat, kun); if (q.bal < 1) return 1; const T = tor(M, 3, 700).p; return T.length ? T.filter(p => tosiq(M, p[0], p[1], q)).length / T.length : 0; }
export interface QTor { h: number; g: [number, number, number][]; m: number; oz: number }
/** har katakka shu kuni necha soat quyosh tushadi (yarim soat qadam) */
export function quyoshTori(M: Mdl, kun: number): QTor { const [a, b] = kunChiq(kun), V: Quyosh[] = []; for (let t = Math.ceil(a * 2) / 2; t < b; t += .5) { const q = quyosh(t, kun); if (q.bal > 2) V.push(q); } const T = tor(M, 3, 1000), g = T.p.map(p => [p[0], p[1], V.reduce((s, q) => s + (tosiq(M, p[0], p[1], q) ? 0 : .5), 0)] as [number, number, number]); return { h: T.h, g, m: g.reduce((s, q) => s + q[2], 0) / (g.length || 1), oz: g.filter(q => q[2] < 2).length / (g.length || 1) }; }
/** daraxt toji hovlining qancha qismini yopadi, 0…1 */
export function tojUlush(M: Mdl, yil: number): number { const T = tor(M, .8, 9000).p, R = M.dar.map(t => { const r = t.cr / 2 * osish(M.tur[t.t], yil); return [t.x, t.y, r * r]; }).concat(M.eski.map(t => [t.x, t.y, t.r * t.r])); return T.length ? T.filter(p => R.some(r => (r[0] - p[0]) ** 2 + (r[1] - p[1]) ** 2 < r[2])).length / T.length : 0; }
/** ikki bino burchagidan masofa: oʻrnida ruletka bilan topish uchun. Burchaklar daraxtdan koʻrinib turadi */
export interface Burchak { x: number; y: number; d: number; a: number }
export function bogla(M: Mdl, t: { x: number; y: number }): Burchak[] {
  const U: [number, number][] = []; for (const b of M.B) for (let i = 0; i < b.r.length; i += 2) if (!U.some(u => Math.hypot(u[0] - b.r[i], u[1] - b.r[i + 1]) < 1)) U.push([b.r[i], b.r[i + 1]]);
  const Q = U.map(p => ({ x: p[0], y: p[1], d: Math.hypot(p[0] - t.x, p[1] - t.y), a: Math.atan2(p[1] - t.y, p[0] - t.x) })).sort((a, b) => a.d - b.d).slice(0, 40).filter(p => { for (let s = .06; s < .95; s += .06) if (M.B.some(b => ichida(b.r, p.x + (t.x - p.x) * s, p.y + (t.y - p.y) * s))) return false; return true; });
  if (!Q.length) return []; const A = Q[0], B = Q.find(p => { let q = Math.abs(p.a - A.a) % (2 * Math.PI); if (q > Math.PI) q = 2 * Math.PI - q; return p !== A && q > .6 && q < 2.5; }) ?? Q[1]; return B ? [A, B] : [A];
}
export function ulush(M: Mdl): { t: number; n: number; N: number; u: number; sanoq: Record<number, number> } { const s: Record<number, number> = {}; let N = 0, t = -1; for (const d of M.dar) { if (M.tur[d.t].g === 'buta') continue; s[d.t] = (s[d.t] ?? 0) + 1; N++; if (t < 0 || s[d.t] > s[t]) t = d.t; } return { t, n: t < 0 ? 0 : s[t], N, u: N ? s[t] / N * 100 : 0, sanoq: s }; }
/** oʻrniga mos turlar: shu kattalikda, avval hovlida kami va mahalliylari */
export function muqobil(M: Mdl, t: Dar): Tur[] { const T = M.tur[t.t], s: Record<number, number> = {}; for (const d of M.dar) s[d.t] = (s[d.t] ?? 0) + 1; return M.tur.filter(q => q.i !== t.t && (T.g === 'buta') === (q.g === 'buta') && (T.g === 'buta' || Math.abs(q.cr - t.cr) <= 1 && q.bal <= T.bal + 1)).sort((a, b) => (s[a.i] ?? 0) - (s[b.i] ?? 0) || +b.oz - +a.oz).slice(0, 8); }

export function urug(s: number): () => number { return () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xfffff) / 0xfffff; }; }
/** gulzor va oʻtloq nuqtalari: maydonga tekis sepilgan, har biri oʻz turi rangida */
export function sep(p: Tekis[], q: number, mix: string, n: number): Nuqtalar {
  const r = p[0], U = urug(q * 1000 | 0), O: Nuqtalar['n'] = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
  q = Math.max(q, Math.sqrt((x1 - x0) * (y1 - y0) / 6000));
  for (let y = y0; y < y1; y += q) for (let x = x0; x < x1; x += q) { const a = x + (U() - .5) * q * 1.1, b = y + (U() - .5) * q * 1.1; if (polida(p, a, b)) O.push([a, b, (Math.sin(a * .31 + b * .17) * 2.1 + Math.cos(b * .23) * 1.7 + U() * 2.4 + n * 4 | 0) % n, U()]); }
  return { mix, n: O };
}
