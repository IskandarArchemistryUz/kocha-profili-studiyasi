/**
 * Binokordan qaytgan bino (24.12.2026, egasi: «master rejadagi binoni ushlab Binokorga oʻtish va uni tahrirlab master rejaga qaytarish»):
 * bino ramkasi, yengil shakl yozuvi, uni tekshirish, maydoni va chiziladigan yuzalari. Almashish (borish va qaytish) — core/binokor.ts.
 *
 * Bino rejasining koordinatasi: x — oʻngga, y — pastga (koʻcha tomonga), millimetrda. Koʻcha fasadi doim pastda, hovli tepada.
 * Bino Master rejada surilsa yoki burilsa, shakl oyoq izi bilan birga yuradi: u burchaklardan qayta topiladi (bkRomi).
 */
import type { Building } from './doc';
import { isSimple, type XY } from './geo';

export type P2 = [number, number];

/* ================= binoning ramkasi ================= */
/** L shaklli binoda kesilgan burchak: t — hovlining oʻngi (O) yoki chapi (C) ochiq; x, y — ichki burchak, oʻrab turgan toʻrtburchakning chap va hovli chetidan, mm */
export interface BkLsh { t: 'O' | 'C'; x: number; y: number }
/** Qiya kesilgan yon uch: t — qaysi burchak (K koʻcha, H hovli; O oʻng, C chap), x — uzun fasad boʻylab, y — en boʻylab kesik, oʻrab turgan toʻrtburchakning burchagidan, mm. y binoning butun eniga teng boʻlsa, yon devor qolmaydi */
export interface BkQiya { t: 'KO' | 'HO' | 'KC' | 'HC'; x: number; y: number }
/** Yoysimon bino va halqa: L va B — toʻgʻrilangan binoning oʻlchami, oʻrta oʻqi boʻylab egilgan. r — oʻrta oʻqning radiusi, mm; q — koʻcha tomoni qavariq (1) yoki botiq (−1). Halqada radius uzunlikdan chiqadi */
export type BkEgri = { t: 'yoy'; r: number; q: 1 | -1 } | { t: 'halqa' };
/** Tashqi devori egilgan bino (doira, oval, bitta tomoni yoy). L va B — uni oʻrab turgan toʻrtburchak. p — tashqi yuzning burchaklari [x, y, x, y, …], shu toʻrtburchakning chap va hovli chetidan, mm: fasad yoy boʻylab tekis boʻlaklardan yigʻiladi, oyoq izi ham shu boʻlaklardan. Birinchisi koʻcha tomondagi chap burchakka eng yaqini, keyin chap yon, hovli, oʻng yon, koʻcha.
 *  h — hovli, oʻng, koʻcha va chap tomonning egilishi (oʻrtasining toʻgʻri chiziqdan uzoqligi, + tashqariga); q — chetki oʻqlar toʻrtburchagi: x, y, eni, boyi. Loyihasi boshqa qurilmada qolgan boʻlsa, Binokor binoni h va q dan qayta yasaydi */
export interface BkKont { p: number[]; h: [number, number, number, number]; q: [number, number, number, number] }
/** Toʻgʻri burchakli binoning ramkasi (mahalliy metr): O — oʻrab turgan toʻrtburchakning hovli tomondagi chap burchagi, u — oʻngga, d — koʻchaga */
export interface BkRom { O: XY; u: XY; d: XY; L: number; B: number; /** oyoq izining burchaklari (footprint raqami): toʻrtburchakda O dan, L shaklida va qiya kesilgan binoda koʻcha tomondagi chap burchakdan boshlanadi (O kesilgan boʻlishi mumkin) */ c: number[]; /** 1 — O dan keyingi burchak oʻngda, −1 — pastda */ dir: 1 | -1; lsh?: BkLsh; qiya?: BkQiya[]; egri?: BkEgri; kont?: BkKont }

/** konturning haqiqiy burchaklari (toʻgʻri chiziqda yotgan va ustma-ust tushgan nuqtalarsiz) */
export function bkBurchaklar(r: XY[]): number[] {
  const n = r.length, out: number[] = [];
  for (let i = 0; i < n; i++) {
    let j = (i + n - 1) % n, k = (i + 1) % n;
    while (j !== i && Math.hypot(r[j][0] - r[i][0], r[j][1] - r[i][1]) < 0.02) j = (j + n - 1) % n;
    while (k !== i && Math.hypot(r[k][0] - r[i][0], r[k][1] - r[i][1]) < 0.02) k = (k + 1) % n;
    const a: XY = [r[i][0] - r[j][0], r[i][1] - r[j][1]], b: XY = [r[k][0] - r[i][0], r[k][1] - r[i][1]], s = Math.abs(a[0] * b[1] - a[1] * b[0]) / ((Math.hypot(...a) * Math.hypot(...b)) || 1);
    if (s > 0.02 && !(out.length && Math.hypot(r[out[out.length - 1]][0] - r[i][0], r[out[out.length - 1]][1] - r[i][1]) < 0.02)) out.push(i);
  }
  return out;
}
/** Toʻgʻri toʻrtburchakmi: burchaklar 90° ± 0,6°, qarama-qarshi tomonlar farqi 5 sm dan kam */
export function bkTort(r: XY[]): [number, number, number, number] | null {
  const c = bkBurchaklar(r); if (c.length !== 4) return null;
  const e = c.map((i, k): XY => [r[c[(k + 1) % 4]][0] - r[i][0], r[c[(k + 1) % 4]][1] - r[i][1]]), l = e.map(v => Math.hypot(v[0], v[1]));
  if (Math.min(...l) < 3 || Math.abs(l[0] - l[2]) > 0.05 || Math.abs(l[1] - l[3]) > 0.05) return null;
  return e.every((v, k) => Math.abs(v[0] * e[(k + 1) % 4][0] + v[1] * e[(k + 1) % 4][1]) < 0.0105 * l[k] * l[(k + 1) % 4]) ? c as [number, number, number, number] : null;
}
/** L shaklimi: oltita toʻgʻri burchak, bittasi ichkariga qaragan */
export function bkL(r: XY[], moslash = false): number[] | null {
  const c = bkBurchaklar(r); if (c.length !== 6) return null;
  const e = c.map((i, k): XY => [r[c[(k + 1) % 6]][0] - r[i][0], r[c[(k + 1) % 6]][1] - r[i][1]]), l = e.map(v => Math.hypot(v[0], v[1])), s = e.map((v, k) => { const w = e[(k + 1) % 6]; return Math.sign(v[0] * w[1] - v[1] * w[0]); });
  if (Math.min(...l) < 3 || Math.abs(s.reduce((a, b) => a + b, 0)) !== 4) return null;
  return e.every((v, k) => Math.abs(v[0] * e[(k + 1) % 6][0] + v[1] * e[(k + 1) % 6][1]) < 0.0105 * l[k] * l[(k + 1) % 6]) ? c : moslash && bkYaqinL(e, l) ? c : null;
}

/** B-31 da bitta chet 21 m da 0,51 m og‘gan. Besh tomoni bir xil o‘qqa
 * mos tushgandagina shu chetni soddalashtiramiz. Bu geometrik moslash, me’yor emas. */
function bkYaqinL(e: XY[], l: number[]): boolean {
  return e.some(([x, y], i) => {
    const q = e.map(([a, b], j) => Math.abs((j - i) % 2 ? a * x + b * y : a * y - b * x) / l[i]);
    return q.every((v, j) => v <= Math.min(0.6, 0.03 * l[j])) && q.filter(v => v > 0.05).length <= 1;
  });
}
/** L shaklining burchaklari, koʻcha tomondagi chap burchakdan boshlab, mm (dir — aylanish tomoni) */
export function bkLNuqta(L: number, B: number, { t, x, y }: BkLsh, dir: 1 | -1): P2[] {
  const P: P2[] = t === 'O' ? [[0, B], [0, 0], [x, 0], [x, y], [L, y], [L, B]] : [[0, B], [0, y], [x, y], [x, 0], [L, 0], [L, B]];
  return dir === 1 ? P : [P[0], ...P.slice(1).reverse()];
}
/** L shaklining ramkasi: d yoʻnalishi maʼlum, chap yoki oʻng tomon ochiqligi konturdan oʻqiladi. Kesilgan burchak hovli tomonda boʻlmasa null */
function bkLRom(r: XY[], c: number[], u: XY, d: XY): BkRom | null {
  const x = (p: XY) => p[0] * u[0] + p[1] * u[1], y = (p: XY) => p[0] * d[0] + p[1] * d[1], X = c.map(i => x(r[i])), Y = c.map(i => y(r[i])), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
  const bor = (a: number, b: number) => c.findIndex((_, i) => Math.hypot(X[i] - a, Y[i] - b) <= 0.6), a = bor(x0, y1); if (a < 0 || bor(x1, y1) < 0) return null;
  const t = bor(x1, y0) < 0 ? 'O' : bor(x0, y0) < 0 ? 'C' : null, q = c.map((_, k) => (a + k) % 6), dir = Math.abs(X[q[1]] - x0) < 0.3 ? 1 : -1, ich = q[t === 'O' ? 3 : dir === 1 ? 2 : 4]; if (!t) return null;
  const mm = (v: number) => Math.round(v * 1000), O: XY = [x0 * u[0] + y0 * d[0], x0 * u[1] + y0 * d[1]];
  return { O, u, d, L: x1 - x0, B: y1 - y0, c: q.map(i => c[i]), dir, lsh: { t, x: mm(X[ich] - x0), y: mm(Y[ich] - y0) } };
}
/** Koʻcha tomoni — butun tomonlardan uzuni: ichki burchak doim hovliga qaraydi */
function bkLRomi(r: XY[], c: number[]): BkRom | null {
  const yon = (k: number) => { const a = r[c[k]], b = r[c[(k + 1) % 6]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as XY; }, // Eng ko‘p parallel va perpendikulyar tomonlarga mos yo‘nalish.
    E = c.map((_, i) => yon(i)), xato = ([x, y]: XY) => E.reduce((s, [a, b]) => s + Math.min(Math.abs(x*a+y*b), Math.abs(x*b-y*a)), 0),
    e = E.slice().sort((a, b) => xato(a) - xato(b))[0], D: XY[] = [e, [-e[1], e[0]], [-e[0], -e[1]], [e[1], -e[0]]];
  return D.map(d => bkLRom(r, c, [-d[1], d[0]], d)).filter((R): R is BkRom => !!R).sort((a, b) => b.L - a.L)[0] ?? null;
}
/** Qiya kesilgan binoning burchaklari, koʻcha tomondagi chap burchakdan boshlab, mm (dir — aylanish tomoni) */
export function bkQiyaNuqta(L: number, B: number, qiya: BkQiya[], dir: 1 | -1): P2[] {
  const k = (t: BkQiya['t']) => qiya.find(q => q.t === t), kc = k('KC'), hc = k('HC'), ho = k('HO'), ko = k('KO'), kam = (q: BkQiya) => q.y < B - 1;
  const P: P2[] = [...(kc ? (kam(kc) ? [[kc.x, B], [0, B - kc.y]] : [[kc.x, B]]) : [[0, B]]), ...(hc ? (kam(hc) ? [[0, hc.y], [hc.x, 0]] : [[hc.x, 0]]) : [[0, 0]]), ...(ho ? (kam(ho) ? [[L - ho.x, 0], [L, ho.y]] : [[L - ho.x, 0]]) : [[L, 0]]), ...(ko ? (kam(ko) ? [[L, B - ko.y], [L - ko.x, B]] : [[L - ko.x, B]]) : [[L, B]])] as P2[];
  return dir === 1 ? P : [P[0], ...P.slice(1).reverse()];
}
/** Qiya kesilgan binoning ramkasi, d yoʻnalishi maʼlum. Koʻcha va hovli fasadi parallel, har yon uchda bitta qiya chiziq boʻlmasa null */
function bkQRom(r: XY[], c: number[], u: XY, d: XY): BkRom | null {
  const n = c.length, x = (p: XY) => p[0] * u[0] + p[1] * u[1], y = (p: XY) => p[0] * d[0] + p[1] * d[1], X = c.map(i => x(r[i])), Y = c.map(i => y(r[i])), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), T = 0.05, teng = (a: number, b: number) => Math.abs(a - b) < T;
  const qator = (v: number) => c.map((_, i) => i).filter(i => teng(Y[i], v)).sort((a, b) => X[a] - X[b]), K = qator(y1), H = qator(y0), orta = c.map((_, i) => i).filter(i => !K.includes(i) && !H.includes(i)); if (K.length !== 2 || H.length !== 2 || y1 - y0 < 3) return null;
  const mm = (v: number) => Math.round(v * 1000), qiya: BkQiya[] = [];
  for (const [s, v, j] of [['O', x1, 1], ['C', x0, 0]] as const) {
    const k = Math.abs(X[K[j]] - v), h = Math.abs(X[H[j]] - v), m = orta.filter(i => teng(X[i], v)); if (m.length > 1 || k >= T && h >= T || m.length && k < T && h < T) return null;
    if (k >= T || h >= T) qiya.push({ t: ((k >= T ? 'K' : 'H') + s) as BkQiya['t'], x: mm(Math.max(k, h)), y: mm(m.length ? Math.abs(Y[m[0]] - (k >= T ? y1 : y0)) : y1 - y0) });
  }
  if (!qiya.length || orta.length !== qiya.filter(q => q.y < mm(y1 - y0)).length) return null;
  const a = K[0], q = c.map((_, k) => (a + k) % n), dir = q[1] === K[1] ? -1 : 1; return { O: [x0 * u[0] + y0 * d[0], x0 * u[1] + y0 * d[1]], u, d, L: x1 - x0, B: y1 - y0, c: q.map(i => c[i]), dir, qiya };
}
/** Koʻcha va hovli fasadi — parallel tomonlarning uzuni; ikkisidan qaysi biri koʻcha ekani hovli nuqtasidan (court) bilinadi */
export function bkQiyaRomi(r: XY[], court: XY | null): BkRom | null {
  const c = bkBurchaklar(r), n = c.length; if (n < 4 || n > 6 || bkTort(r)) return null;
  const uz = (R: BkRom) => { const P = bkQiyaNuqta(R.L * 1000, R.B * 1000, R.qiya!, 1), k = (v: number) => { const X = P.filter(p => Math.abs(p[1] - v) < 60).map(p => p[0]); return Math.max(...X) - Math.min(...X); }; return k(0) + k(R.B * 1000); };
  const D = c.flatMap((i, k): XY[] => { const b = r[c[(k + 1) % n]], v: XY = [b[0] - r[i][0], b[1] - r[i][1]], l = Math.hypot(...v) || 1; return [[-v[1] / l, v[0] / l], [v[1] / l, -v[0] / l]]; }), N = D.map(d => bkQRom(r, c, [-d[1], d[0]], d)).filter((R): R is BkRom => !!R); if (!N.length) return null;
  const eng = Math.max(...N.map(uz)), h = court ?? r[c[0]], M = N.filter(R => uz(R) > eng - 0.1), chet = (R: BkRom) => (R.O[0] - h[0]) * R.d[0] + (R.O[1] - h[1]) * R.d[1]; return M.reduce((a, b) => (chet(b) > chet(a) + 0.01 ? b : a));   // koʻcha tomoni hovli nuqtasidan uzoqrogʻi
}
/** Bukish (Binokordagi egri.js bilan bir xil): toʻgʻri reja nuqtasi → egilgan reja nuqtasi, tashqi chap va hovli chetidan, mm. Halqada devor oʻqlari tutashadi, shuning uchun ikki uchidagi 200 mm hisobga kirmaydi */
export function bkBuk(L: number, B: number, e: BkEgri): { R: number; x0: number; x1: number; buk: (x: number, y: number) => P2 } {
  const halqa = e.t === 'halqa', c = halqa ? -BK_CHET : 0, R = halqa ? (L - 2 * c) / (2 * Math.PI) : e.r, q = halqa ? 1 : e.q, xm = L / 2, ym = B / 2, cy = ym - q * R;
  return { R, x0: c, x1: L - c, buk: (x, y) => { const h = (Math.max(c, Math.min(L - c, x)) - xm) / R, ro = R + q * (y - ym); return [xm + ro * Math.sin(h), cy + q * ro * Math.cos(h)]; } };
}
/** Egilgan binoning oyoq izi, koʻcha tomondagi chap uchidan boshlab, mm (dir — aylanish tomoni). Halqa — chokida oʻz-oʻziga tegib turgan bitta chiziq */
export function bkEgriNuqta(L: number, B: number, e: BkEgri, dir: 1 | -1): P2[] {
  const { R, x0, x1, buk } = bkBuk(L, B, e), n = Math.max(2, 2 * Math.ceil((x1 - x0) / R / 0.2)), X = Array.from({ length: n + 1 }, (_, i) => x0 + (x1 - x0) * i / n), P = [buk(x0, B), ...X.map(x => buk(x, 0)), ...X.slice(1).reverse().map(x => buk(x, B))];
  return dir === 1 ? P : [P[0], ...P.slice(1).reverse()];
}
/** Tashqi devori egilgan binoning oyoq izi, koʻcha tomondagi chap burchakdan boshlab, mm (dir — aylanish tomoni) */
export function bkKontNuqta(k: BkKont, dir: 1 | -1): P2[] {
  const P: P2[] = []; for (let i = 0; i < k.p.length; i += 2) P.push([k.p[i], k.p[i + 1]]); return dir === 1 ? P : [P[0], ...P.slice(1).reverse()];
}
/** Egilgan binoning ramkasi: shakli (P, mm) yozuvdan maʼlum, oʻrni ikki uzoq nuqtadan topiladi va qolganlari bilan tekshiriladi. Kontur oʻzgargan boʻlsa null */
function bkEgriRomi(r: XY[], P: P2[], k: Pick<Bk, 'i' | 'dir' | 'L' | 'B' | 'egri' | 'kont'>): BkRom | null {
  const n = P.length; if (r.length !== n) return null;
  const q = (j: number) => r[(k.i + j) % n], uz = (p: P2) => Math.hypot(p[0] - P[0][0], p[1] - P[0][1]), m = P.reduce((a, p, j) => (uz(p) > uz(P[a]) ? j : a), 0), v = [(P[m][0] - P[0][0]) / 1000, (P[m][1] - P[0][1]) / 1000], w = [q(m)[0] - q(0)[0], q(m)[1] - q(0)[1]], s = v[0] * v[0] + v[1] * v[1], l = Math.hypot(w[0], w[1]);
  if (Math.abs(l - Math.sqrt(s)) > 0.05) return null; const a = (w[0] * v[0] - w[1] * v[1]) / Math.sqrt(s) / l, b = (w[0] * v[1] + w[1] * v[0]) / Math.sqrt(s) / l, u: XY = [a, b], d: XY = [b, -a];
  const O: XY = [q(0)[0] - (u[0] * P[0][0] + d[0] * P[0][1]) / 1000, q(0)[1] - (u[1] * P[0][0] + d[1] * P[0][1]) / 1000], R: BkRom = { O, u, d, L: k.L / 1000, B: k.B / 1000, c: P.map((_, j) => (k.i + j) % n), dir: k.dir, ...(k.egri ? { egri: k.egri } : {}), ...(k.kont ? { kont: k.kont } : {}) };
  return P.every((p, j) => { const z = bkDunyo(R, p[0], p[1]), t = q(j); return Math.hypot(z[0] - t[0], z[1] - t[1]) < 0.05; }) ? R : null;
}
/** Binoning ramkasi. Koʻcha fasadi — uzun tomonlardan hovli nuqtasidan (court) uzoqrogʻi. Bino toʻrtburchak ham, L shaklli ham boʻlmasa null */
export function bkRom(r: XY[], court: XY | null): BkRom | null {
  const l6 = bkL(r, true); if (l6) return bkLRomi(r, l6);
  const c = bkTort(r); if (!c) return bkQiyaRomi(r, court);
  const P = c.map(i => r[i]), uz = (k: number) => Math.hypot(P[(k + 1) % 4][0] - P[k][0], P[(k + 1) % 4][1] - P[k][1]), orta = (k: number): XY => [(P[k][0] + P[(k + 1) % 4][0]) / 2, (P[k][1] + P[(k + 1) % 4][1]) / 2];
  const m: XY = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2], h = court ?? [m[0], m[1] + 1], juft = Math.abs(uz(0) - uz(1)) < 0.05 ? [0, 1, 2, 3] : uz(0) > uz(1) ? [0, 2] : [1, 3];
  const uzoq = (k: number) => { const o = orta(k), v: XY = [o[0] - m[0], o[1] - m[1]], l = Math.hypot(...v) || 1; return -((h[0] - m[0]) * v[0] + (h[1] - m[1]) * v[1]) / l; };
  const k = juft.reduce((a, b) => (uzoq(b) > uzoq(a) + 1e-6 ? b : a)), o = orta(k), l = Math.hypot(o[0] - m[0], o[1] - m[1]) || 1, d: XY = [(o[0] - m[0]) / l, (o[1] - m[1]) / l], u: XY = [-d[1], d[0]];
  return romIndeks(r, c, u, d);
}
function romIndeks(r: XY[], c: [number, number, number, number], u: XY, d: XY): BkRom {
  const x = (p: XY) => p[0] * u[0] + p[1] * u[1], y = (p: XY) => p[0] * d[0] + p[1] * d[1], s = c.map(i => x(r[i]) + y(r[i])), o = s.indexOf(Math.min(...s)), q = [0, 1, 2, 3].map(k => c[(o + k) % 4]) as [number, number, number, number];
  const O = r[q[0]], dir = x(r[q[1]]) - x(O) > y(r[q[1]]) - y(O) ? 1 : -1, L = x(r[q[2]]) - x(O), B = y(r[q[2]]) - y(O);
  return { O, u, d, L, B, c: q, dir };
}
/** Avval qaytarilgan binoda ramka oyoq izi burchaklaridan oʻqiladi: bino surilgan yoki burilgan boʻlsa ham fasadlar oʻz joyida qoladi */
export function bkRomi(r: XY[], k: (Pick<Bk, 'i' | 'dir'> & Partial<Pick<Bk, 'L' | 'B' | 'egri' | 'kont'>>) | undefined, court: XY | null): BkRom | null {
  if ((k?.egri || k?.kont) && k.L && k.B) return bkEgriRomi(r, k.kont ? bkKontNuqta(k.kont, k.dir) : bkEgriNuqta(k.L, k.B, k.egri!, k.dir), { ...k, L: k.L, B: k.B });
  if (!k) return bkRom(r, court);
  const l6 = bkL(r, true); if (l6) { // koʻcha tomondagi chap burchakdan: bir yoni koʻcha fasadi, ikkinchisi chap yon
    const asos = bkLRomi(r, l6);
    if (asos && asos.c[0] === k.i && asos.dir === k.dir) return asos;
    const n = l6.indexOf(k.i); if (n < 0) return bkRom(r, court); const A = r[k.i], e = r[l6[(n + (k.dir === 1 ? 5 : 1)) % 6]], l = Math.hypot(e[0] - A[0], e[1] - A[1]) || 1, u: XY = [(e[0] - A[0]) / l, (e[1] - A[1]) / l], R = bkLRom(r, l6, u, [u[1], -u[0]]);
    return R && R.c[0] === k.i && R.dir === k.dir ? R : bkRom(r, court);
  }
  const c = bkTort(r); if (!c) { // qiya kesilgan bino: koʻcha tomondagi chap burchakdan
    const q = bkBurchaklar(r), n = q.indexOf(k.i); if (n < 0 || q.length < 4) return bkQiyaRomi(r, court); const A = r[k.i], e = r[q[(n + (k.dir === 1 ? q.length - 1 : 1)) % q.length]], l = Math.hypot(e[0] - A[0], e[1] - A[1]) || 1, u: XY = [(e[0] - A[0]) / l, (e[1] - A[1]) / l], R = bkQRom(r, q, u, [u[1], -u[0]]);
    return R && R.c[0] === k.i && R.dir === k.dir ? R : bkQiyaRomi(r, court);
  } const n = c.indexOf(k.i); if (n < 0) return bkRom(r, court);
  const A = r[c[n]], N = r[c[(n + 1) % 4]], Q = r[c[(n + 3) % 4]], e = k.dir === 1 ? N : Q, l = Math.hypot(e[0] - A[0], e[1] - A[1]) || 1, u: XY = [(e[0] - A[0]) / l, (e[1] - A[1]) / l], f = k.dir === 1 ? Q : N, m = Math.hypot(f[0] - A[0], f[1] - A[1]) || 1, d: XY = [(f[0] - A[0]) / m, (f[1] - A[1]) / m];
  return u[0] * d[1] - u[1] * d[0] < 0 ? { O: A, u, d, L: l, B: m, c: [0, 1, 2, 3].map(j => c[(n + j) % 4]), dir: k.dir } : bkRom(r, court);   // koʻzgu aksi olingan bino — ramka yangidan
}
export const bkRejaga = (R: BkRom) => (p: XY): P2 => { const x = p[0] - R.O[0], y = p[1] - R.O[1]; return [Math.round((x * R.u[0] + y * R.u[1]) * 1000), Math.round((x * R.d[0] + y * R.d[1]) * 1000)]; };
/** reja nuqtasi (mm) → mahalliy metr */
export const bkDunyo = (R: Pick<BkRom, 'O' | 'u' | 'd'>, x: number, y: number): XY => [R.O[0] + (R.u[0] * x + R.d[0] * y) / 1000, R.O[1] + (R.u[1] * x + R.d[1] * y) / 1000];

/** Binokorda devorlar oʻqdan chiziladi, tashqi yuzasi oʻqdan 200 mm tashqarida */
export const BK_CHET = -200;

/* ================= yozuv ================= */
/** Yengil shakl (Binokor BL.yengil): hamma oʻlcham santimetrda, Binokor rejasi koordinatasida */
export interface BkYengil {
  v: 1; /** [nechta qavat, balandligi, kontur, tuynuklar, balkonlar, rang, qavatdagi xonadonlar] */ q: [number, number, number, number, number, number, number][];
  /** konturlar */ k: number[][]; /** tuynuklar: x0, y0, x1, y1, z, h … */ t: number[][]; /** balkonlar */ b: number[][][]; /** terrasa toʻsiqlari */ p: number[][]; /** ranglar */ c: string[];
  /** tom: tekis (p — parapet, o — tom sathi, c — rang, e — qutilar) yoki yuzalar (f) */ r: { p: number; o: number; c: number; e: number[][] } | { f: number[][] };
  /** umumiy maydon, xonadon, savdo maydoni */ s: { um: number; xon: number; savdo: number };
}
/** Binokorda oʻzgartirilgan tipik qavat rejasi (mrulash.js, reja): santimetrda, Binokor rejasi koordinatasida, tashqi yuzagacha */
export interface BkReja {
  /** kvartiralar: xonalar soni (0 — maydonidan), eshigi bormi, eshik x, y, kontur */ a: number[][]; /** xizmat xonalari: turi, eshigi bormi, eshik x, y, kontur */ o: number[][];
  /** yoʻlak va zinaxonalar: seksiya, kontur */ y: number[][]; /** zinalar: seksiya, x0, y0, x1, y1 */ z: number[][]; /** liftlar: seksiya, x0, y0, x1, y1, eshik tomoni (0 — hovli, 1 — oʻng, 2 — koʻcha, 3 — chap) */ l: number[][]; /** raqamli oʻqlar */ x: number[]; /** 1-qavatning oʻz yoʻlaklari: kirish xolli */ e: number[][];
}
/** Binoda saqlanadigan yozuv: Binokor loyihasi, yengil shakli va u qaysi burchakdan boshlangani */
export interface Bk { id: string; y: BkYengil; /** hovli tomondagi chap burchak (footprint raqami) va aylanish tomoni */ i: number; dir: 1 | -1; /** tashqi oʻlchami, mm */ L: number; B: number; /** oyoq izining chap va hovli chetlari Binokor koordinatasida, mm */ x: number; y0: number; /** qaytarilgan toʻliq loyihaning xeshi va vaqti */ iz: string; t: number; /** L shaklli bino */ lsh?: BkLsh; /** yon uchi qiya kesilgan bino */ qiya?: BkQiya[]; /** yoysimon bino yoki halqa: L, B, x, y0 va j — toʻgʻrilangan holida, y — egilgan holida */ egri?: BkEgri; /** tashqi devori egilgan bino */ kont?: BkKont; /** qavat rejasi (Binokorda oʻzgargan boʻlsa) */ j?: BkReja; /** 1 — qulfi ochilgan (bkQulf) */ och?: 1 }

export const son = (v: unknown): v is number => typeof v === 'number' && isFinite(v);
const sonlar = (v: unknown, k = 1): v is number[] => Array.isArray(v) && v.length % k === 0 && v.length <= 20000 && v.every(son), rang = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
/** Yengil shaklni tekshirish: tashqaridan kelgan yozuv buzuq boʻlsa null */
export function bkYengil(d: any): BkYengil | null {
  if (!d || d.v !== 1 || !Array.isArray(d.q) || !d.q.length || d.q.length > 60 || !Array.isArray(d.k) || !Array.isArray(d.t) || !Array.isArray(d.b) || !Array.isArray(d.p) || !Array.isArray(d.c) || !d.r || !d.s) return null;
  if (!d.k.every((k: unknown) => sonlar(k, 2) && k.length >= 6) || !d.t.every((t: unknown) => sonlar(t, 6)) || !d.b.every((b: unknown) => Array.isArray(b) && b.every(x => sonlar(x, 2) && x.length >= 4)) || !d.p.every((p: unknown) => sonlar(p) && p.length >= 5 && p.length % 2 === 1) || !d.c.every(rang)) return null;
  const bor = (L: unknown[], i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < L.length;
  if (!d.q.every((q: unknown) => Array.isArray(q) && q.length === 7 && q.every(son) && q[0] >= 1 && q[0] <= 60 && Number.isInteger(q[0]) && q[1] >= 200 && q[1] <= 1000 && bor(d.k, q[2]) && bor(d.t, q[3]) && bor(d.b, q[4]) && bor(d.c, q[5]) && q[6] >= 0 && q[6] <= 500)) return null;
  const r = Array.isArray(d.r.f) ? (d.r.f.every((f: unknown) => sonlar(f) && f.length >= 10 && f.length % 3 === 1 && bor(d.c, f[0])) ? { f: d.r.f } : null) : son(d.r.p) && son(d.r.o) && bor(d.c, d.r.c) && Array.isArray(d.r.e) && d.r.e.every((e: unknown) => sonlar(e, 6) && e.length === 6) ? { p: d.r.p, o: d.r.o, c: d.r.c, e: d.r.e } : null;
  if (!r || !son(d.s.um) || d.s.um <= 0 || !son(d.s.xon) || !son(d.s.savdo)) return null;
  return { v: 1, q: d.q, k: d.k, t: d.t, b: d.b, p: d.p, c: d.c, r, s: { um: d.s.um, xon: d.s.xon, savdo: d.s.savdo } };
}
/** Qavat rejasini tekshirish: tashqaridan kelgan yozuv buzuq boʻlsa null */
export function bkReja(d: any): BkReja | null {
  const L = (v: unknown, n: number, m: number, k = 0): v is number[][] => Array.isArray(v) && v.length <= 400 && v.every(q => sonlar(q) && q.length >= n && q.length <= m && (q.length - k) % 2 === 0 && q.every(x => Math.abs(x) <= 30000)), butun = (v: number, a: number, b: number) => Number.isInteger(v) && v >= a && v <= b;
  if (!d || !L(d.a, 10, 400) || !d.a.length || !L(d.o, 10, 400) || !L(d.y, 7, 401, 1) || !d.y.length || !L(d.z, 5, 5, 1) || !L(d.l, 6, 6) || !sonlar(d.x) || d.x.length > 100 || !L(d.e, 6, 400)) return null;
  if (!d.a.every((q: number[]) => butun(q[0], 0, 9) && butun(q[1], 0, 1)) || !d.o.every((q: number[]) => butun(q[0], 0, 5) && butun(q[1], 0, 1)) || ![...d.y, ...d.z, ...d.l].every((q: number[]) => butun(q[0], 0, 99)) || !d.l.every((q: number[]) => butun(q[5], 0, 3)) || ![...d.z, ...d.l].every((q: number[]) => q[3] > q[1] && q[4] > q[2])) return null;
  return { a: d.a, o: d.o, y: d.y, z: d.z, l: d.l, x: d.x, e: d.e };
}
/** L shakli yozuvini tekshirish: yoʻq boʻlsa undefined, buzuq boʻlsa null */
export function bkLshOqi(d: any, L: number, B: number): BkLsh | null | undefined {
  if (d == null) return undefined; return (d.t === 'O' || d.t === 'C') && son(d.x) && son(d.y) && d.x >= 2000 && d.x <= L - 2000 && d.y >= 2000 && d.y <= B - 2000 ? { t: d.t, x: d.x, y: d.y } : null;
}
/** Qiya kesiklar yozuvini tekshirish: yoʻq boʻlsa undefined, buzuq boʻlsa null */
export function bkQiyaOqi(d: any, L: number, B: number): BkQiya[] | null | undefined {
  if (d == null) return undefined; if (!Array.isArray(d) || !d.length || d.length > 2 || !d.every(q => q && /^[KH][OC]$/.test(q.t) && son(q.x) && son(q.y) && q.x >= 500 && q.x <= L - 2000 && q.y >= 500 && q.y <= B)) return null;
  return d.length === 2 && (d[0].t[1] === d[1].t[1] || d[0].t[0] === d[1].t[0] && d[0].x + d[1].x > L - 2000) ? null : d.map(q => ({ t: q.t, x: q.x, y: q.y }));
}
/** Egilish yozuvini tekshirish: yoʻq boʻlsa undefined, buzuq boʻlsa null. Ichki tomonda kamida 4,9 m radius qoladi, yoy toʻliq aylanaga yetmaydi (Binokordagi chegara) */
export function bkEgriOqi(d: any, L: number, B: number): BkEgri | null | undefined {
  if (d == null) return undefined; const e: BkEgri | null = d.t === 'halqa' ? { t: 'halqa' } : d.t === 'yoy' && son(d.r) && d.r <= 1e7 && (d.q === 1 || d.q === -1) ? { t: 'yoy', r: d.r, q: d.q } : null;
  return e && bkBuk(L, B, e).R >= B / 2 + 4900 && (e.t === 'halqa' || L / e.r < 5.8) ? e : null;
}
/** Egilgan tashqi devor yozuvini tekshirish: yoʻq boʻlsa undefined, buzuq boʻlsa null. Kontur oʻzini kesmaydi, L × B ni toʻldiradi */
export function bkKontOqi(d: any, L: number, B: number): BkKont | null | undefined {
  if (d == null) return undefined; if (!sonlar(d.p, 2) || d.p.length < 8 || d.p.length > 600 || !sonlar(d.h) || d.h.length !== 4 || !d.h.some((v: number) => Math.abs(v) >= 100) || !d.h.every((v: number) => Math.abs(v) <= 50000) || !sonlar(d.q) || d.q.length !== 4 || d.q[2] < 3000 || d.q[3] < 3000) return null;
  const k: BkKont = { p: [...d.p], h: [...d.h] as BkKont['h'], q: [...d.q] as BkKont['q'] }, P = bkKontNuqta(k, 1), X = P.map(p => p[0]), Y = P.map(p => p[1]), chet = (V: number[], uz: number) => Math.abs(Math.min(...V)) < 60 && Math.abs(Math.max(...V) - uz) < 60, yuza = P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) / 2;
  return chet(X, L) && chet(Y, B) && yuza > L * B * 0.2 && isSimple(P) ? k : null;
}
export const kontBir = (a: BkKont | undefined, b: BkKont | undefined, d: number): boolean => !a || !b ? !a === !b : a.p.length === b.p.length && a.p.every((v, i) => Math.abs(v - b.p[i]) <= d);
export const egriBir = (a: BkEgri | undefined, b: BkEgri | undefined, d: number): boolean => !a || !b ? !a === !b : a.t === 'halqa' || b.t === 'halqa' ? a.t === b.t : Math.abs(a.r - b.r) <= d && a.q === b.q;
/** Ikki kesik bir xilmi (tartibidan qatʼi nazar), farqi d mm gacha */
export const qiyaBir = (a: BkQiya[] | undefined, b: BkQiya[] | undefined, d: number): boolean => !a || !b ? !a === !b : a.length === b.length && a.every(p => b.some(q => p.t === q.t && Math.abs(p.x - q.x) <= d && Math.abs(p.y - q.y) <= d));
const lshBir = (a: BkLsh | undefined, b: BkLsh | undefined) => (!a || !b ? a === b : a.t === b.t && Math.abs(a.x - b.x) <= 50 && Math.abs(a.y - b.y) <= 50);
export const IZ = /^[0-9a-z]{1,12}\.[0-9a-z]{1,8}$/;
export function bkTozala(d: any, n: number): Bk | null {
  if (!d || typeof d.id !== 'string' || !/^s_[A-Za-z0-9]{4,40}$/.test(d.id) || !Number.isInteger(d.i) || d.i < 0 || d.i >= n || (d.dir !== 1 && d.dir !== -1) || ![d.L, d.B, d.x, d.y0, d.t].every(son) || d.L < 3000 || d.B < 3000 || typeof d.iz !== 'string' || !IZ.test(d.iz)) return null;
  const y = bkYengil(d.y), j = d.j ? bkReja(d.j) : null, lsh = bkLshOqi(d.lsh, d.L, d.B), qiya = bkQiyaOqi(d.qiya, d.L, d.B), egri = bkEgriOqi(d.egri, d.L, d.B), kont = bkKontOqi(d.kont, d.L, d.B); return y && lsh !== null && qiya !== null && egri !== null && kont !== null && [lsh, qiya, egri, kont].filter(Boolean).length < 2 ? { id: d.id, y, i: d.i, dir: d.dir, L: d.L, B: d.B, x: d.x, y0: d.y0, iz: d.iz, t: d.t, ...(lsh ? { lsh } : {}), ...(qiya ? { qiya } : {}), ...(egri ? { egri } : {}), ...(kont ? { kont } : {}), ...(j ? { j } : {}), ...(d.och === 1 ? { och: 1 as const } : {}) } : null;
}
export const bkQavati = (y: BkYengil): number => y.q.reduce((s, q) => s + q[0], 0);

type BkBino = Pick<Building, 'bk' | 'floors' | 'tiers' | 'slant' | 'z0' | 'gh'>;
/** Qavatlar Master rejadagi songa va 1-qavat balandligiga (gh) moslanadi: qavat qoʻshilsa, eng koʻp takrorlangan qavat koʻpayadi. Kamaytirib boʻlmasa null */
function qavatlari(y: BkYengil, floors: number, gh: number | undefined): BkYengil['q'] | null {
  const n = bkQavati(y), h = gh == null ? y.q[0][1] : Math.round(gh * 100), oz = Math.abs(h - y.q[0][1]) > 2; if (n === floors && !oz) return y.q;
  const q = y.q.map(x => [...x] as BkYengil['q'][number]), eng = q.reduce((m, x, i) => (x[0] > q[m][0] ? i : m), 0); q[eng][0] += floors - n; if (q[eng][0] < 1) return null;
  if (oz) { if (q[0][0] > 1) { q.unshift([...q[0]] as BkYengil['q'][number]); q[0][0] = 1; q[1][0]--; } q[0][1] = h; }
  return q;
}
/** Shu binoga chizsa boʻladigan shakl: oyoq izi Binokordagi oʻlchamda boʻlsa (qavat soni Master rejada oʻzgarishi mumkin). R ning boshi — Binokor koordinatasining noli */
export function bkShakl(b: BkBino, r: XY[]): { R: BkRom; y: BkYengil } | null {
  const k = b.bk; if (!k || b.tiers?.length || b.slant || (b.z0 ?? 0) > 0) return null; const R = bkRomi(r, k, null); if (!R || Math.abs(R.L * 1000 - k.L) > 50 || Math.abs(R.B * 1000 - k.B) > 50 || !lshBir(R.lsh, k.lsh) || !qiyaBir(R.qiya, k.qiya, 50)) return null;
  const q = qavatlari(k.y, b.floors, b.gh); return q ? { R: { ...R, O: bkDunyo(R, -k.x, -k.y0) }, y: q === k.y.q ? k.y : { ...k.y, q } } : null;
}
/** Qulf (24.12.2026, egasi: «binokordan qaytgandan keyin unga qulf qoʻyib qoʻyish kerak, oʻzgarib ketmasligi uchun»): Binokor shakli koʻrinib turgan bino, qulfi ochilmagan boʻlsa, qulflangan */
export const bkQulf = (b: BkBino, r: XY[]): boolean => !!b.bk && !b.bk.och && !!bkShakl(b, r);
/** Qulflangan binoda oʻzgarmaydigan sozlamalar. Oyoq izi surilsa yoki burilsa boʻladi, oʻlchami oʻzgarsa boʻlmaydi */
const QULFDA = ['floors', 'nonRes', 'gh', 'tiers', 'slant', 'z0'] as const;
/** Qulflangan binoga tegishli oʻzgarish: taqiqlangan qismi olib tashlanadi, qolgani oʻtadi. Binokordan qaytish va qulfni ochish (bk) toʻsilmaydi */
export function bkRuxsat<T extends Partial<Building>>(b: Building, patch: T, joy: (f: Building['footprint']) => XY[]): T {
  if (!b.bk || 'bk' in patch || !bkQulf(b, joy(b.footprint))) return patch;
  const p = { ...patch }; for (const k of QULFDA) delete p[k];
  if (p.footprint && !bkShakl(b, joy(p.footprint))) delete p.footprint;
  return p;
}
/** k-sathning yer sathidan balandligi, m: Binokorda tahrirlangan binoning oʻz qavat balandliklari. Boshqa binoda null */
export function bkSath(b: { bk?: Bk; floors?: number; z0?: number; gh?: number }, k: number): number | null {
  if (!b.bk || (b.z0 ?? 0) > 0) return null; const Q = qavatlari(b.bk.y, b.floors ?? bkQavati(b.bk.y), b.gh); if (!Q) return null;
  let z = 0, m = Math.max(0, k); for (const [n, h] of Q) { const j = Math.min(n, m); z += j * h; m -= j; } return (z + m * Q[Q.length - 1][1]) / 100;
}
/** Hajmlari pastdan yuqoriga: bir xil konturli qavatlar birga (terrasagacha pastki qism, undan yuqorisi oʻz konturida). Halqa mahalliy metrda, balandlik yer sathidan, m; shakl toʻgʻri kelmasa null */
export function bkHajmlar(b: BkBino, r: XY[]): { ring: XY[]; z0: number; z1: number }[] | null {
  const s = bkShakl(b, r); if (!s) return null; const out: { ring: XY[]; z0: number; z1: number }[] = []; let z = 0, oldin = -1;
  for (const [n, h, k] of s.y.q) {
    const z1 = z + n * h / 100; if (k === oldin) out[out.length - 1].z1 = z1; else { const P = s.y.k[k], ring: XY[] = []; for (let i = 0; i < P.length; i += 2) ring.push(bkDunyo(s.R, P[i] * 10, P[i + 1] * 10)); out.push({ ring, z0: z, z1 }); } z = z1; oldin = k;
  }
  return out;
}
/** Binokor shaklidan umumiy maydon, m² (bir qavat maydoni × qavatlar): shakl toʻgʻri kelmasa null */
export function bkMaydon(b: BkBino, r: XY[]): number | null {
  const s = bkShakl(b, r); if (!s) return null;
  return s.y.q.reduce((t, [n, , k]) => { const P = s.y.k[k]; let a = 0; for (let i = 0; i < P.length; i += 2) { const j = (i + 2) % P.length; a += P[i] * P[j + 1] - P[j] * P[i + 1]; } return t + n * Math.abs(a) / 2e4; }, 0);
}
/** Binokorda sanalgan xonadonlar: shakl toʻgʻri kelmasa null */
export const bkXonadon = (b: BkBino, r: XY[]): number | null => { const s = bkShakl(b, r); return s ? s.y.q.reduce((t, q) => t + q[0] * q[6], 0) : null; };

/* ================= yengil shakldan yuzalar (BL.yuzalar bilan bir xil) ================= */
/** P — nuqtalar [x, z, y], mm; k — oyna; U — koʻpburchakli yuzaning tekisligi (uchburchaklarga boʻlish uchun) */
export interface BkYuza { P: [number, number, number][]; U?: P2[]; k?: 1; c: string }
const OYNA = '#c4ced4', TOSIQ = 1100, PLITA = 180, YER = 450;
const belgi = (P: P2[]) => Math.sign(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) || 1;
const ichkarida = (P: P2[], x: number, y: number) => { let s = false; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) s = !s; }); return s; };
function ichkarila(P: P2[], d: number): P2[] | null {
  const s = belgi(P), n = P.length, N = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { l, x: -(b[1] - a[1]) / l * s, y: (b[0] - a[0]) / l * s }; });
  return N.some(e => e.l < 3 * d) ? null : P.map((p, i): P2 => { const a = N[(i + n - 1) % n], b = N[i], k = Math.max(0.2, 1 + a.x * b.x + a.y * b.y); return [p[0] + (a.x + b.x) / k * d, p[1] + (a.y + b.y) / k * d]; });
}
function tekislikda(N: BkYuza['P']): P2[] {
  let x = 0, y = 0, z = 0; N.forEach((p, i) => { const q = N[(i + 1) % N.length]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); });
  const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); return N.map((p): P2 => (b >= a && b >= c ? [p[0], p[2]] : a >= c ? [p[2], p[1]] : [p[0], p[1]]));
}
export function bkYuzalar(Y: BkYengil): BkYuza[] {
  const R: BkYuza[] = [], juft = (L: number[]): P2[] => { const P: P2[] = []; for (let i = 0; i < L.length; i += 2) P.push([L[i] * 10, L[i + 1] * 10]); return P; };
  const tik = (P: P2[], z0: number, z1: number, c: string, tashqi = 1) => { const s = belgi(P) * tashqi; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; R.push({ P: s > 0 ? [[a[0], z0, a[1]], [a[0], z1, a[1]], [b[0], z1, b[1]], [b[0], z0, b[1]]] : [[a[0], z0, a[1]], [b[0], z0, b[1]], [b[0], z1, b[1]], [a[0], z1, a[1]]], c }); }); };
  const yotiq = (P: P2[], z: number, c: string, tepa = 1) => { const Q = belgi(P) * tepa > 0 ? P.slice().reverse() : P; R.push({ P: Q.map(p => [p[0], z, p[1]]), U: Q, c }); };
  let z = 0, boshi = 0; const Q = Y.q.flatMap(([n, ...r]) => Array.from({ length: n }, () => r));
  Q.forEach(([h, k, t, b, c], i) => {
    const z1 = z + h * 10, kel = Q[i + 1], P = juft(Y.k[k]); if (!i) boshi = -YER;
    if (!kel || kel[1] !== k || kel[4] !== c) { tik(P, boshi, z1, Y.c[c]); boshi = z1; }
    if (kel && kel[1] !== k) { yotiq(P, z1, '#dedad1'); yotiq(juft(Y.k[kel[1]]), z1 + 1, Y.c[kel[4]], -1); }
    const T = Y.t[t]; for (let j = 0; j < T.length; j += 6) {
      const a: P2 = [T[j] * 10, T[j + 1] * 10], e: P2 = [T[j + 2] * 10, T[j + 3] * 10], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, m: P2 = [(a[1] - e[1]) / l * -belgi(P) * 25, (e[0] - a[0]) / l * -belgi(P) * 25], s = ichkarida(P, (a[0] + e[0]) / 2 + m[0] * 4, (a[1] + e[1]) / 2 + m[1] * 4) ? -1 : 1, z0 = z + T[j + 4] * 10, zt = z0 + T[j + 5] * 10;
      const A: P2 = [a[0] + m[0] * s, a[1] + m[1] * s], E: P2 = [e[0] + m[0] * s, e[1] + m[1] * s]; R.push({ P: [[A[0], z0, A[1]], [E[0], z0, E[1]], [E[0], zt, E[1]], [A[0], zt, A[1]]], k: 1, c: OYNA });
    }
    Y.b[b].forEach(L => { const N = juft(L), s = belgi(N); yotiq(N, z, '#f1efe9'); yotiq(N, z - PLITA, '#e4e0d7', -1); N.slice(0, -1).forEach((a, j) => { const e = N[j + 1], p = z - PLITA, q = z + TOSIQ; R.push({ P: s > 0 ? [[a[0], p, a[1]], [a[0], q, a[1]], [e[0], q, e[1]], [e[0], p, e[1]]] : [[a[0], p, a[1]], [e[0], p, e[1]], [e[0], q, e[1]], [a[0], q, a[1]]], c: '#eceae4' }); }); });
    z = z1;
  });
  Y.p.forEach(([z0, ...L]) => { const N = juft(L); N.slice(0, -1).forEach((a, j) => { const e = N[j + 1]; R.push({ P: [[a[0], z0 * 10, a[1]], [e[0], z0 * 10, e[1]], [e[0], z0 * 10 + TOSIQ, e[1]], [a[0], z0 * 10 + TOSIQ, a[1]]], c: '#eceae4' }); }); });
  const oxir = Q[Q.length - 1], P = juft(Y.k[oxir[1]]), dev = Y.c[oxir[4]], r = Y.r;
  if ('f' in r) { yotiq(P, z, '#dedad1'); r.f.forEach(([c, ...L]) => { const N: BkYuza['P'] = []; for (let i = 0; i < L.length; i += 3) N.push([L[i] * 10, L[i + 2] * 10, L[i + 1] * 10]); R.push({ P: N, c: Y.c[c], ...(N.length > 4 ? { U: tekislikda(N) } : {}) }); }); return R; }
  const zt = z + r.o * 10, zp = zt + r.p * 10, ich = r.p > 5 ? ichkarila(P, 250) : null; if (zp > z) tik(P, z, zp, dev); yotiq(ich ?? P, zt, Y.c[r.c]);
  if (ich) { tik(ich, zt, zp, '#f1efe9', -1); P.forEach((a, i) => { const j = (i + 1) % P.length, b = P[j], N: BkYuza['P'] = [[a[0], zp, a[1]], [b[0], zp, b[1]], [ich[j][0], zp, ich[j][1]], [ich[i][0], zp, ich[i][1]]]; R.push({ P: belgi(P) > 0 ? N.reverse() : N, c: '#f4f2ed' }); }); }
  r.e.forEach(([x0, y0, x1, y1, a, b]) => { const K = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p): P2 => [p[0] * 10, p[1] * 10]); tik(K, a * 10, b * 10, '#efece5'); yotiq(K, b * 10, '#efece5'); });
  return R;
}
/** Ikki nuqta ustma-ust (d — chegarasi, sukuti mm da) */
export const teng = (a: P2 | XY, b: P2 | XY, d = 25): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;
/** Halqa choki: kontur bir joyda oʻziga tegib turadi (borib qaytgan tomon). Bino uzluksiz, shuning uchun u yerda na devor, na chiziq bor */
export const chokmi = (Q: (P2 | XY)[], i: number, d = 25): boolean => { const n = Q.length, a = Q[i], b = Q[(i + 1) % n]; return !teng(a, b, d) && Q.some((c, j) => j !== i && teng(c, b, d) && teng(Q[(j + 1) % n], a, d)); };
