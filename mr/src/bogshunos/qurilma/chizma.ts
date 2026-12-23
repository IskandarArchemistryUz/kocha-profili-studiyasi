/**
 * Bogʻshunos chizmasi (telefon, planshet): bitta yadro — reja, hajm, kesim, daraxt qomati. Canvas 2D, kutubxonasiz.
 * Daraxt toji — birlik shardagi toʻplar [x, y, z, r], novdalari — kesmalar; rangi va barglari oyga qarab (model.ts).
 */
import { h } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { isDark } from '../../ui/theme';
import { NET, type NK } from '../nets';
import { RAD, P, c01, chek, css, eng, fasl, hx, ichida, mx, osish, polida, quyosh, rangi, sil, urug, zonaRang, type Bino, type Dar, type Mdl, type Rang, type Ranglar, type Rgb, type Tekis } from './model';

const F = 'Archivo,Arial,sans-serif', T2 = Math.PI * 2;
export const fmt = (v: number, n = 0): string => v.toFixed(n).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
type Tup = [number, number, number, number, number]; type Kes = [number, number, number, number, number, number];
const SHK: Record<string, Tup[]> = {}, SHX: Record<string, Kes[][]> = {};
function shakl(tur: string, u: number): Tup[] {
  const q = tur + u; if (SHK[q]) return SHK[q]; const R = urug(u * 977 + tur.length * 131 + 7), A: Tup[] = [];
  const shar = (n: number, rr: number, br: number, zk = 1, z0 = 0): void => { for (let i = 0; i < n; i++) { const z = 1 - 2 * (i + .5) / n, a = i * 2.39996 + u * 1.7, s = Math.sqrt(1 - z * z), j = rr * (.9 + .2 * R()); A.push([Math.cos(a) * s * j, Math.sin(a) * s * j, z * j * zk + z0, br * (.84 + .32 * R()), R()]); } };
  if (tur === 'soyabon') { A.push([0, 0, .3, .5, .2]); shar(17, .68, .35, .34, .34); }
  else if (tur === 'konus') { for (let t = 0; t < 6; t++) { const n = 7 - t, rr = .72 * (1 - t / 6.2); for (let i = 0; i < n; i++) { const a = i / n * T2 + t * .9 + u; A.push([Math.cos(a) * rr, Math.sin(a) * rr, -.92 + t * .34, .3 * (1 - t / 9), R()]); } } A.push([0, 0, .98, .14, .5], [0, 0, -.3, .5, .1], [0, 0, .3, .32, .1]); }
  else if (tur === 'ustun') { A.push([0, 0, .5, .5, .1], [0, 0, 0, .55, .1], [0, 0, -.5, .5, .1]); shar(20, .6, .36); }
  else if (tur === 'buta') { for (let b = 0; b < 5; b++) { const g = b / 5 * T2 + u, x = Math.cos(g) * .62, y = Math.sin(g) * .62; A.push([x, y, 0, .3, R()], [x + .13, y + .06, .34, .21, R()], [x - .12, y + .05, .3, .2, R()], [x, y - .12, .62, .16, R()]); } }
  else if (tur === 'tuxum') { A.push([0, 0, .35, .5, .1], [0, 0, -.35, .56, .1]); shar(20, .62, .38); }
  else { A.push([0, 0, 0, .66, .1]); shar(17, .63, .4); }
  return SHK[q] = A;
}
function shox(tur: string, u: number): Kes[][] {
  const q = tur + u; if (SHX[q]) return SHX[q]; const R = urug(u * 313 + tur.length * 71 + 3), A: Kes[][] = [[], [], []], ich = (v: Rgb, m: number): Rgb => { const d = Math.hypot(...v); return d > m ? [v[0] / d * m, v[1] / d * m, v[2] / d * m] : v; };
  if (tur !== 'buta') for (let i = 0; i < 7; i++) {
    const a = i * 2.39996 + R() * .5, z0 = -.95 + i * .19, s = .55 + .35 * R(), z1 = Math.min(.9, z0 + .55 + .45 * R()), p: Rgb = [Math.cos(a) * s * .62, Math.sin(a) * s * .62, z1]; A[0].push([0, 0, z0, ...p]);
    for (let j = 0; j < 3; j++) { const b = a + (j - 1) * .75 + (R() - .5) * .3, w = ich([p[0] + Math.cos(b) * .32, p[1] + Math.sin(b) * .32, Math.min(1, p[2] + .1 + .3 * R())], .97); A[1].push([...p, ...w]); for (let m = 0; m < 2; m++) { const e = b + (m ? .55 : -.55); A[2].push([...w, ...ich([w[0] + Math.cos(e) * .17, w[1] + Math.sin(e) * .17, w[2] + .1 * R()], 1.02)]); } }
  }
  else for (let i = 0; i < 5; i++) { const g = i / 5 * T2 + u, x = Math.cos(g) * .62, y = Math.sin(g) * .62; for (let j = 0; j < 4; j++) { const k = j / 4 * T2 + g; A[1].push([x, y, -1, x + Math.cos(k) * .2, y + Math.sin(k) * .2, .3 + .6 * R()]); A[2].push([x + Math.cos(k) * .1, y + Math.sin(k) * .1, 0, x + Math.cos(k) * .3, y + Math.sin(k) * .24, .5 * R()]); } }
  return SHX[q] = A;
}
const NUQ = Array.from({ length: 64 }, (_, i) => { const z = 1 - 2 * (i + .5) / 64, a = i * 2.39996, s = Math.sqrt(1 - z * z); return [Math.cos(a) * s, Math.sin(a) * s, z, (i * 37 % 64) / 64]; });

/** proyeksiya: x0, y0 — tana osti (px), k — px/m, ct/st — burish, sp/cp — qiyalik sin/cos */
export interface Pr { x0: number; y0: number; k: number; ct: number; st: number; sp: number; cp: number }
export interface DarO { oy: number; yil: number; /** oʻsish ulushi (boʻlmasa yildan) */ g?: number; sv?: Rgb; tun?: number; /** xiralik 0…1 */ xira?: number; al?: number; soch?: number; yer?: Rgb }
export function daraxt(c: CanvasRenderingContext2D, M: Mdl, pr: Pr, t: Dar, o: DarO): { R: number; H: number; zc: number } {
  const T = M.tur[t.t], f = fasl(T, o.oy), g = Math.max(.002, o.g ?? osish(T, o.yil)), R = t.cr / 2 * g, H = T.bal * (T.sh === 'buta' ? .5 + .5 * g : g), { k, x0, y0, ct, st, sp, cp } = pr, tun = o.tun ?? 0, xr = o.xira ?? 0, u = Math.abs(t.i) % 5, ink = mx(P.ink[0], P.ink[1], tun), yer = o.yer ?? P.yol[0], al = o.al ?? 1;
  const ts = T.sh === 'buta' ? 0 : T.sh === 'konus' ? H * .06 : Math.min(2.3, H * .19), yh = (H - ts) / 2, zc = ts + yh, zs = T.sh === 'konus' ? yh : Math.max(.35, (yh - .4 * R) / .62), S = shakl(T.sh, u), sv = o.sv ?? [-.4, -.5, .75];
  const px = (a: number[]): number => x0 + k * R * (a[0] * ct + a[1] * st), py = (a: number[]): number => y0 - k * ((-a[0] * st + a[1] * ct) * R * sp + (zc + a[2] * zs) * cp);
  let pos = mx(ink, [120, 92, 66], .55); if (xr) pos = mx(pos, yer, .6 * xr);
  if (T.sh !== 'buta' && cp > .02) { c.strokeStyle = css(pos, al); c.lineWidth = Math.max(.8, H * .02 * k * (T.sh === 'konus' ? .8 : 1)); c.lineCap = 'butt'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y0 - k * cp * (zc - (f.tola > .5 ? 0 : yh * .1))); c.stroke(); }
  if (f.tola < .97 && !T.e && R * k > 5) {
    const X = shox(T.sh, u), W = [.011 * H * k, .0055 * H * k, .003 * H * k], qx = (e: Kes, i: number): number => x0 + k * R * (e[i] * ct + e[i + 1] * st), qy = (e: Kes, i: number): number => y0 - k * ((-e[i] * st + e[i + 1] * ct) * R * sp + (zc + e[i + 2] * yh) * cp); c.lineCap = 'round'; c.strokeStyle = css(pos, al * (.95 - .5 * f.tola));
    for (let j = 0; j < 3; j++) { if (j === 2 && R * k < 12) break; c.lineWidth = Math.max(j ? .45 : .7, W[j]); c.beginPath(); for (const e of X[j]) { c.moveTo(qx(e, 0), qy(e, 0)); c.lineTo(qx(e, 3), qy(e, 3)); } c.stroke(); }
  } else if (!T.e && R * k <= 5 && f.tola < .5) { c.strokeStyle = css(pos, al * .8); c.lineWidth = .8; c.beginPath(); c.arc(x0, y0 - k * cp * zc, R * k, 0, T2); c.stroke(); }
  if (f.tola > .02) {
    let b = rangi(T, f, tun); const kop = (q: Rgb, m: number, r: number): Rgb => [q[0] * m, q[1] * (m + r), q[2] * m]; let qor = kop(b, tun ? .62 : .8, .025), yor = mx(b, [255, 255, 240], tun ? .08 : .2), chet = kop(b, tun ? .36 : .5, .03); if (xr) { b = mx(b, yer, .78 * xr); qor = mx(qor, yer, .82 * xr); yor = mx(yor, yer, .74 * xr); chet = mx(chet, yer, .6 * xr); }
    const Q: { x: number; y: number; r: number; a: Tup }[] = [], mayda = R * k < 7; for (const a of S) { const kor = c01((f.tola - a[4] * .5) / .5); if (kor >= .06) Q.push({ x: px(a), y: py(a), r: a[3] * R * k * (.3 + .7 * kor), a }); }
    if (T.sh === 'osma' && !mayda) { c.strokeStyle = css(b, al); c.lineWidth = Math.max(1, R * k * .07); c.lineCap = 'round'; c.beginPath(); for (let j = 0; j < 14; j++) { const e = [Math.cos(j * .45) * .86, Math.sin(j * .45) * .86, -.1], X1 = px(e), Y1 = py(e); c.moveTo(X1, Y1); c.lineTo(X1 + (X1 - x0) * .06, Y1 + k * cp * yh * (.5 + .3 * (j % 3)) * f.tola); } c.stroke(); }
    const toplar = (qo: number, rang: Rgb): void => { c.beginPath(); for (const q of Q) { c.moveTo(q.x + q.r + qo, q.y); c.arc(q.x, q.y, q.r + qo, 0, T2); } c.fillStyle = css(rang, al); c.fill(); };
    const ln = o.soch ?? Math.min(1.15, .55 + R * k * .012); if (ln > 0) toplar(ln, chet); toplar(0, mayda ? b : qor);
    if (!mayda) { const lx = sv[0] * ct + sv[1] * st, ly = -((-sv[0] * st + sv[1] * ct) * sp + sv[2] * cp), sz = R * k; for (const [ch, km, su, rang] of [[-.34, .87, .1, b], [.3, .6, .2, yor]] as [number, number, number, Rgb][]) { c.beginPath(); for (const { x, y, r, a: e } of Q) { const d = Math.hypot(e[0], e[1], e[2]) || 1; if (d > .2 && (e[0] * sv[0] + e[1] * sv[1] + e[2] * sv[2]) / d < ch) continue; const cx = x + lx * su * sz * .8, cy = y + ly * su * sz * .8, rr = r * km; c.moveTo(cx + rr, cy); c.arc(cx, cy, rr, 0, T2); } c.fillStyle = css(rang, al); c.fill(); } }
  }
  /* gul va meva: tojning koʻrinadigan tomonidagi nuqtalar */
  const nuqtalar = (ul: number, rang: Rgb, kat: number): void => { if (ul < .03) return; const rr = Math.max(.7, kat * R * k); c.beginPath(); for (const e of NUQ) { if (e[3] > ul || e[0] * st * cp - e[1] * ct * cp + e[2] * sp < .06) continue; const X = x0 + k * R * .96 * (e[0] * ct + e[1] * st), Y = y0 - k * ((-e[0] * st + e[1] * ct) * R * .96 * sp + (zc + e[2] * yh * .94) * cp); c.moveTo(X + rr, Y); c.arc(X, Y, rr, 0, T2); } const q = tun ? mx(rang, [20, 20, 20], .22) : rang; c.fillStyle = css(xr ? mx(q, yer, .75 * xr) : q, al); c.fill(); };
  if (R * k > 4) { if (f.gul > 0 && T.gc) nuqtalar(f.gul * (T.og > .8 ? .5 : Math.min(1, T.og * 1.9)), T.og > .8 ? mx(T.gc, [255, 255, 255], .45) : T.gc, T.g === 'buta' ? .05 : .075); if (f.meva > 0 && f.gul < .4) nuqtalar(f.meva * .5, T.mc, T.g === 'buta' ? .035 : .042); }
  return { R, H, zc };
}

export interface Holat {
  cx: number; cy: number; k: number; /** burish va qiyalik, ° */ th: number; el: number; dx: number; dy: number; soat: number; kun: number; tun: number; oy: number; yil: number; /** uylar shu balandlikda kesiladi, m */ qirq: number;
  soya: number; uySoya: number; dar: number; yozuv: number; tarm: number; tarmK: Set<NK> | null; chiroq: number; tur: ((t: Dar) => boolean) | null; tanl: number; xira: number; ekish: number; nish: number; loy: number; zon: number; zonaT: string | null; oqlar: number; mr: number; zona: string | null; jihoz: number;
  /** ekilayotgan daraxtning oʻsib chiqishi */ osg: Record<number, number>; /** surilayotgan maydoncha: id → [dx, dy] */ sur: Record<string, [number, number]>;
  orta: Ust | null; usti: Ust | null; bal: number; az: number;
}
export type Ust = (c: CanvasRenderingContext2D, s: Yadro, col: Ranglar) => void;
export type Tegildi = { t: 'dar'; d: Dar } | { t: 'uy'; i: number } | { t: 'zona'; k: string; id: string | null; g: [number, number] } | { t: 'yer'; g: [number, number] } | null;
export interface Yadro {
  S: Holat; X(x: number, y: number): number; Y(x: number, y: number, z?: number): number; halqa(r: Tekis, z?: number, dx?: number, dy?: number): void; chiziq(l: Tekis, z?: number): void; en(w: number): void; yerda(px: number, py: number): [number, number]; k(): number; sv(): Rgb;
  olcham(w: number, q: number, d: number): void; draw(): void; hit(px: number, py: number): Tegildi; tayyor(): void; pr(t: { x: number; y: number }): Pr;
}
const NOL: [number, number] = [0, 0];
export function hovli(cv: HTMLCanvasElement, model: () => Mdl | null, ekilgan: (t: Dar) => boolean): Yadro {
  const c = cv.getContext('2d')!; let W = 0, HH = 0, dp = 1, ct = 1, st = 0, sp = 1, cp = 0, k = 1, ox = 0, oy = 0, cx = 0, cy = 0, tun = 0, sv: Rgb = [0, 0, 1], M!: Mdl; const col = {} as Ranglar;
  const S: Holat = { cx: 0, cy: 0, k: 4, th: 0, el: 90, dx: 0, dy: 0, soat: 11, kun: 100, tun: 0, oy: 3.45, yil: 20, qirq: 3, soya: 1, uySoya: 0, dar: 1, yozuv: 1, tarm: 0, tarmK: null, chiroq: 0, tur: null, tanl: -1, xira: 0, ekish: 0, nish: -1, loy: 1, zon: 1, zonaT: null, oqlar: 0, mr: 1, zona: null, jihoz: 1, osg: {}, sur: {}, orta: null, usti: null, bal: 0, az: 0 };
  const X = (x: number, y: number): number => ox + k * ((x - cx) * ct + (y - cy) * st), Y = (x: number, y: number, z = 0): number => oy - k * ((-(x - cx) * st + (y - cy) * ct) * sp + z * cp);
  const yerda = (px: number, py: number): [number, number] => { const u = (px - ox) / k, v = (oy - py) / (k * sp); return [cx + u * ct - v * st, cy + u * st + v * ct]; };
  const halqa = (r: Tekis, z = 0, dx = 0, dy = 0): void => { for (let i = 0; i < r.length; i += 2) { const x = r[i] + dx, y = r[i + 1] + dy; if (i) c.lineTo(X(x, y), Y(x, y, z)); else c.moveTo(X(x, y), Y(x, y, z)); } c.closePath(); };
  const chiziq = (l: Tekis, z = 0): void => { for (let i = 0; i < l.length; i += 2) if (i) c.lineTo(X(l[i], l[i + 1]), Y(l[i], l[i + 1], z)); else c.moveTo(X(l[0], l[1]), Y(l[0], l[1], z)); };
  const en = (w: number): void => { c.lineWidth = w * chek(Math.sqrt(k / 6), .75, 1.6); };
  const toldir = (L: Tekis[][], f: string, s = '', w = 1, o = NOL): void => { c.beginPath(); for (const p of L) for (const r of p) halqa(r, 0, o[0], o[1]); c.fillStyle = f; c.fill('evenodd'); if (s) { c.strokeStyle = s; en(w); c.stroke(); } };
  function tayyor(): void {
    ct = Math.cos(S.th * RAD); st = Math.sin(S.th * RAD); sp = Math.sin(S.el * RAD); cp = S.el > 89.5 ? 0 : Math.cos(S.el * RAD); k = S.k; cx = S.cx; cy = S.cy; ox = W / 2 + S.dx; oy = HH / 2 + S.dy; tun = c01(S.tun); for (const n in P) col[n as Rang] = mx(P[n as Rang][0], P[n as Rang][1], tun);
    const q = quyosh(S.soat, S.kun), o = S.oy; sv = [...q.v]; S.bal = q.bal; S.az = q.az; if (sv[2] < .12) sv[2] = .12;
    col.maysa = mx(mx(mx(col.yoz, col.bahor, 1 - sil((o - 4.4) / 1.4)), col.kuz, sil((o - 8.7) / 1.2)), col.qish, c01(1 - sil((o - 1.9) / 1.1) + sil((o - 10.4) / 1.2)));
  }
  const pr = (t: { x: number; y: number }): Pr => ({ x0: X(t.x, t.y), y0: Y(t.x, t.y), k, ct, st, sp, cp }), sur = (id: string | null): [number, number] => (id && S.sur[id]) || NOL, yorliq = (m: string, x: number, y: number, kat: number): void => { c.font = `600 ${kat}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m, x, y); };
  function soyaYol(r: Tekis, H: number): void { const s = [-sv[0] / sv[2] * H, -sv[1] / sv[2] * H], q = Math.hypot(s[0], s[1]); if (q > 140) { s[0] *= 140 / q; s[1] *= 140 / q; } halqa(r); halqa(r, 0, s[0], s[1]); for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, ax = r[i], ay = r[i + 1], bx = r[j], by = r[j + 1], o = (bx - ax) * s[1] - (by - ay) * s[0]; halqa(o > 0 ? [ax, ay, bx, by, bx + s[0], by + s[1], ax + s[0], ay + s[1]] : [ax, ay, ax + s[0], ay + s[1], bx + s[0], by + s[1], bx, by]); } }
  const YASH = /^(otloq|botqoq|yomgir_bogi)$/, ESK = /^(xojalik|sport_mavjud|bolalar)$/;
  function yer(): void {
    const ink = col.ink; c.beginPath(); halqa(M.site); c.fillStyle = css(col.maysa); c.fill(); c.save(); c.beginPath(); halqa(M.site); c.clip();
    for (const z of M.zona) { const sh = S.zona && S.zona !== z.k ? .5 : 1, y = YASH.test(z.k); c.globalAlpha = ESK.test(z.k) ? 1 : y ? S.loy : Math.max(S.loy, S.zon) * (S.zon < 1 ? S.zon : 1); if (y) toldir([z.p], css(mx(col.maysa, zonaRang(col, z.k), .8 * sh))); else { const t = !!z.id && S.zonaT === z.id; toldir([z.p], css(mx(col.maysa, zonaRang(col, z.k), sh)), css(ink, (t ? 1 : .28) * sh), t ? 1.6 : .6, sur(z.id)); } }
    c.globalAlpha = 1;
    if (k > 2.6 && S.loy > .5) for (const z of M.zona) {
      if (!z.nuq) continue; const u = sur(z.id), T = M.mix[z.nuq.mix], G: Record<string, [number, number][]> = {}, m = Math.floor(chek(S.oy, 0, 11.99)), r0 = Math.max(.6, (z.k === 'gulzor' ? .2 : .13) * k), kes = k < 5 ? .55 : 1;
      for (const n of z.nuq.n) { if (n[3] > kes) continue; const a = T[n[2]].oy[m], q = X(n[0] + u[0], n[1] + u[1]), w = Y(n[0] + u[0], n[1] + u[1]); if (q < -9 || w < -9 || q > W + 9 || w > HH + 9 || n[3] > a[1] * kes) continue; (G[a[0]] ??= []).push([q, w]); }
      for (const q in G) { c.beginPath(); for (const p of G[q]) { c.moveTo(p[0] + r0, p[1]); c.arc(p[0], p[1], r0, 0, T2); } c.fillStyle = css(mx(hx(q), tun ? [20, 20, 20] : [255, 255, 255], tun ? .3 : .06)); c.fill(); }
    }
    if (S.mr > 0) { c.globalAlpha = S.mr; for (const m of M.mr) { c.beginPath(); halqa(m.p); c.fillStyle = css(tun ? mx(m.c, [24, 24, 24], .55) : mx(m.c, col.yol, .3)); c.fill(); } en(.9); for (const m of M.mrl) { c.beginPath(); chiziq(m.l); c.strokeStyle = css(tun ? mx(m.c, [24, 24, 24], .4) : m.c, .9); c.stroke(); } }
    c.globalAlpha = S.loy;
    if (S.loy > .01) { if (M.yol.length) toldir(M.yol, css(col.yol), css(ink, .34), .7); else for (const [qo, r] of [[1.6, css(ink, .5)], [0, css(col.yol)]] as [number, string][]) for (const o of M.oq) { c.beginPath(); chiziq(o.l); c.lineWidth = o.w * k * (.5 + .5 * sp) + qo; c.strokeStyle = r; c.stroke(); } }
    c.globalAlpha = 1;
    if (S.oqlar > 0) { c.setLineDash([6, 5]); for (const o of M.oq) { c.beginPath(); chiziq(o.l); c.strokeStyle = css(ink, (o.t ? .4 : .75) * S.oqlar); en(o.t ? .8 : 1.2); c.stroke(); } c.setLineDash([]); }
    if (S.jihoz && S.loy > .3) {
      c.globalAlpha = S.loy; const yog: Rgb = [150, 112, 74]; for (const j of M.jihoz) {
        const u = sur(j.b), p = u === NOL ? j.p : j.p.map((v, i) => v + u[i % 2]); c.beginPath(); halqa(p, .4); c.fillStyle = css(j.id === 'skameyka' ? mx(col.yol, yog, tun ? .4 : .62) : j.id === 'pergola' ? mx(col.yol, yog, .22) : mx(col.yol, [60, 110, 150], .4)); c.fill(); c.strokeStyle = css(ink, .6); en(.6); c.stroke();
        if (j.id === 'pergola' && k > 3 && p.length === 8) { c.beginPath(); for (let i = 1; i < 6; i++) { const q = i / 6, a = p[0] + (p[2] - p[0]) * q, b = p[1] + (p[3] - p[1]) * q, e = p[6] + (p[4] - p[6]) * q, f = p[7] + (p[5] - p[7]) * q; c.moveTo(X(a, b), Y(a, b, 2.4)); c.lineTo(X(e, f), Y(e, f, 2.4)); } c.stroke(); }
      }
      c.globalAlpha = 1;
    }
    c.restore(); c.beginPath(); halqa(M.site); c.strokeStyle = css(ink, .55); en(1); c.stroke();
  }
  function soyalar(): void {
    if (S.bal <= .5 || !S.soya) return; c.save(); c.beginPath(); halqa(M.site); c.clip(); c.beginPath(); if (S.uySoya > 0) for (const b of M.B) soyaYol(b.r, b.h * S.uySoya);
    if (S.dar > .5) for (const t of M.dar) { if (S.ekish && !ekilgan(t)) continue; const T = M.tur[t.t], g = osish(T, S.ekish ? 0 : S.yil), H = T.bal * g * .62, R = t.cr / 2 * g * (.45 + .55 * fasl(T, S.oy).tola), x = t.x - sv[0] / sv[2] * H, y = t.y - sv[1] / sv[2] * H, a = X(x, y), b = Y(x, y), r = R * k; c.moveTo(a + r, b); c.ellipse(a, b, r, r * sp, 0, 0, T2); }
    c.fillStyle = css(mx([24, 30, 20], [0, 0, 0], tun), (.15 + .22 * tun) * S.soya); c.fill(); c.restore();
  }
  function uy(b: Bino): void {
    const H = Math.min(b.h, S.qirq), r = b.r, kes = H < b.h - .1; if (H < .05) return;
    if (cp > .02) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, dx = r[j] - r[i], dy = r[j + 1] - r[i + 1], q = Math.hypot(dx, dy) || 1, nx = dy / q, ny = -dx / q; if (-nx * st + ny * ct > -.02) continue; c.beginPath(); c.moveTo(X(r[i], r[i + 1]), Y(r[i], r[i + 1])); c.lineTo(X(r[j], r[j + 1]), Y(r[j], r[j + 1])); c.lineTo(X(r[j], r[j + 1]), Y(r[j], r[j + 1], H)); c.lineTo(X(r[i], r[i + 1]), Y(r[i], r[i + 1], H)); c.closePath(); c.fillStyle = css(mx(mx(col.devor, col.kesik, .7), col.devor, c01((nx * sv[0] + ny * sv[1]) * 1.4))); c.fill(); c.strokeStyle = css(col.ink, .7); en(.8); c.stroke(); }
    c.beginPath(); halqa(r, H); c.fillStyle = css(kes ? col.kesik : col.devor); c.fill();
    if (kes) { c.save(); c.clip(); c.strokeStyle = css(col.ink, .17); en(.7); c.beginPath(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { const a = X(r[i], r[i + 1]), e = Y(r[i], r[i + 1], H); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, e); y1 = Math.max(y1, e); } x0 = Math.max(x0, -20); x1 = Math.min(x1, W + 20); const hh = (y1 - y0) / 1.638; for (let a = Math.floor((x0 - hh) / 7) * 7; a < x1; a += 7) { c.moveTo(a, y1); c.lineTo(a + hh, y0); } c.stroke(); c.restore(); }
    c.beginPath(); halqa(r, H); c.strokeStyle = css(col.ink, .95); en(1.25); c.stroke();
    if (S.yozuv > .3 && b.f && k > 2.4) { const kat = chek(k * 2.4, 10.5, 14), m = tf('${n} qavat', { n: b.f }), tx = X(b.cx, b.cy), ty = Y(b.cx, b.cy, H); c.font = `600 ${kat}px ${F}`; const w = c.measureText(m).width; if (tx > w / 2 - 6 && tx < W - w / 2 + 6) { c.fillStyle = css(kes ? col.kesik : col.devor, S.yozuv); c.fillRect(tx - w / 2 - 5, ty - 9, w + 10, 18); c.fillStyle = css(col.ink, .82 * S.yozuv); yorliq(m, tx, ty + .5, kat); } }
  }
  function chuqur(t: Dar): void { const x = X(t.x, t.y), y = Y(t.x, t.y), me = S.nish === t.i, r = Math.max(4, .8 * k), q = t.cr / 2 * k; c.setLineDash([3, 4]); c.beginPath(); c.ellipse(x, y, q, q * sp, 0, 0, T2); c.strokeStyle = css(col.ink, me ? .7 : .28); en(.8); c.stroke(); c.setLineDash([]); c.beginPath(); c.ellipse(x, y, r, r * sp, 0, 0, T2); c.fillStyle = css(me ? col.brend : col.yol, me ? 1 : .9); c.fill(); c.strokeStyle = css(col.ink, me ? 1 : .55); en(me ? 1.6 : .9); c.stroke(); c.beginPath(); c.moveTo(x - r * .5, y); c.lineTo(x + r * .5, y); c.moveTo(x, y - r * .5 * sp); c.lineTo(x, y + r * .5 * sp); en(.8); c.stroke(); }
  /** quyosh tahlilida soat kunduz: tungi mavzuda ham chiroq yonmaydi */
  const tn = (): number => tun * (1 - S.uySoya);
  function chiroqlar(): void { const n = tn(); if (n <= .4) return; c.save(); c.globalCompositeOperation = 'lighter'; for (const l of M.chiroq) { const x = X(l[0], l[1]), y = Y(l[0], l[1]), r = 8.5 * k; if (x < -r || x > W + r || y < -r || y > HH + r) continue; c.save(); c.translate(x, y); c.scale(1, sp); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(255,204,128,${.34 * n})`); g.addColorStop(.35, `rgba(255,190,110,${.13 * n})`); g.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, T2); c.fill(); c.restore(); } c.restore(); }
  function chiroqB(l: Mdl['chiroq'][0]): void { const n = tn(), a = Math.max(S.chiroq, n); if (a < .05 || k < 2.2 && !S.chiroq) return; const x = X(l[0], l[1]), y = Y(l[0], l[1]), z = Y(l[0], l[1], 4); if (cp > .02) { c.strokeStyle = css(col.ink, .7 * a); en(.9); c.beginPath(); c.moveTo(x, y); c.lineTo(x, z); c.stroke(); } c.beginPath(); c.arc(x, z, Math.max(2, .32 * k), 0, T2); c.fillStyle = l[2] && S.chiroq > .5 ? css(col.xato, a) : n > .4 ? `rgba(255,224,168,${a})` : css(col.brend, a); c.fill(); c.strokeStyle = css(col.ink, .75 * a); en(.7); c.stroke(); }
  function tarmoqlar(): void { if (S.tarm < .02) return; for (const n of M.tarmoq) { if (S.tarmK && !S.tarmK.has(n.k)) continue; c.beginPath(); chiziq(n.l); c.strokeStyle = css(col.maysa, .85 * S.tarm); c.lineWidth = 5; c.stroke(); c.strokeStyle = css(mx(hx(NET[n.k].c), [255, 255, 255], tun * .25), S.tarm); c.lineWidth = 2; if (n.k === 'sugorish') c.setLineDash([9, 5]); if (n.k === 'aloqa' || n.k === 'yomgir') c.setLineDash([3, 4]); c.stroke(); c.setLineDash([]); } }
  function halqaC(t: Dar, a: number): void { const r = (t.cr / 2 * osish(M.tur[t.t], S.ekish ? 0 : S.yil) + .7) * k; c.beginPath(); c.ellipse(X(t.x, t.y), Y(t.x, t.y), r, r * sp, 0, 0, T2); c.fillStyle = css(col.brend, .22 * a); c.fill(); c.strokeStyle = css(col.ink, a); en(1.5); c.stroke(); }
  function draw(): void {
    const m = model(); if (!m || !W) return; M = m; tayyor(); c.setTransform(dp, 0, 0, dp, 0, 0); c.clearRect(0, 0, W, HH); c.lineJoin = c.lineCap = 'round'; yer(); chiroqlar(); S.orta?.(c, api, col); soyalar(); tarmoqlar();
    if (S.dar > .02) for (const t of M.eski) { const r = t.r * k, x = X(t.x, t.y), y = Y(t.x, t.y); if (x < -r || x > W + r || y < -r || y > HH + r) continue; c.beginPath(); c.ellipse(x, y, r, r * sp, 0, 0, T2); c.fillStyle = css(mx(col.maysa, [96, 128, 78], .5), .55 * S.dar); c.fill(); c.strokeStyle = css(col.ink, .22 * S.dar); en(.6); c.stroke(); }
    const t0 = S.tanl >= 0 ? M.dar.find(t => t.i === S.tanl) : null; if (t0) halqaC(t0, 1); if (S.tur) for (const t of M.dar) if (S.tur(t)) halqaC(t, .5);
    const o: DarO = { oy: S.oy, yil: S.yil, sv, tun, yer: col.maysa }, Q: [number, () => void][] = [...M.B.map(b => [-b.cx * st + b.cy * ct, () => uy(b)] as [number, () => void]), ...M.chiroq.map(l => [-l[0] * st + l[1] * ct, () => chiroqB(l)] as [number, () => void])];
    if (S.dar >= .02) for (const t of M.dar) {
      const x = X(t.x, t.y), y = Y(t.x, t.y), q = 14 * k; if (x < -q || x > W + q || y < -q || y > HH + q * 2.4) continue;
      Q.push([-t.x * st + t.y * ct, () => {
        if (S.ekish && !ekilgan(t)) { chuqur(t); return; } const T = M.tur[t.t], g0 = osish(T, S.ekish ? 0 : S.yil); o.xira = S.tur ? (S.tur(t) ? 0 : 1) : S.tanl >= 0 && S.xira && t.i !== S.tanl ? S.xira : 0; o.al = S.dar; o.g = t.g !== undefined ? t.g * g0 : S.ekish ? g0 * (S.osg[t.i] ?? 1) : undefined; daraxt(c, M, pr(t), t, o);
        if (cp <= .02 && k > 5) { c.beginPath(); c.arc(x, y, 1.6, 0, T2); c.fillStyle = css(col.ink, .8); c.fill(); }
      }]);
    }
    Q.sort((a, b) => b[0] - a[0]).forEach(q => q[1]());
    if (S.yozuv > .3 && k > 3.4 && !S.ekish && S.loy >= .5) for (const n of M.nuqta) { const u = sur(n.b), x = X(n.x + u[0], n.y + u[1]), y = Y(n.x + u[0], n.y + u[1]); c.beginPath(); c.arc(x, y, 9, 0, T2); c.fillStyle = css(col.yol, .95); c.fill(); c.strokeStyle = css(col.ink, .8); c.lineWidth = 1; c.stroke(); c.fillStyle = css(col.ink); yorliq(n.n, x, y + .5, 11); }
    S.usti?.(c, api, col);
  }
  function hit(px: number, py: number): Tegildi {
    const M = model(); if (!M) return null; tayyor(); let en_: Dar | null = null, ed = 1; for (const t of M.dar) { const T = M.tur[t.t], g = osish(T, S.ekish ? 0 : S.yil), r = Math.max(18, t.cr / 2 * g * k), d = Math.hypot(px - X(t.x, t.y), (py - Y(t.x, t.y, S.ekish && !ekilgan(t) ? 0 : T.bal * g * .55)) / Math.max(.6, 1 + cp * .3)) / r; if (d < ed) { ed = d; en_ = t; } }
    if (en_ && S.dar > .5) return { t: 'dar', d: en_ }; const g = yerda(px, py), i = M.B.findIndex(b => ichida(b.r, g[0], g[1])); if (i >= 0) return { t: 'uy', i };
    for (const z of [...M.zona].reverse()) { const u = sur(z.id); if (ichida(z.p[0], g[0] - u[0], g[1] - u[1])) return { t: 'zona', k: z.k, id: z.id, g }; } return ichida(M.site, g[0], g[1]) ? { t: 'yer', g } : null;
  }
  const api: Yadro = { S, X, Y, halqa, chiziq, en, yerda, k: () => k, sv: () => sv, olcham: (w, q, d) => { W = w; HH = q; dp = d; cv.width = Math.round(w * d); cv.height = Math.round(q * d); }, draw, hit, tayyor, pr };
  return api;
}

export function odam(c: CanvasRenderingContext2D, x: number, y: number, b: number, f: string): void { c.fillStyle = f; c.beginPath(); c.arc(x, y - b * .92, b * .085, 0, T2); c.fill(); c.beginPath(); [[-.13, .8], [.13, .8], [.1, .42], [.07, 0], [.015, 0], [0, .4], [-.015, 0], [-.07, 0], [-.1, .42]].forEach(([u, v], i) => (i ? c.lineTo(x + b * u, y - b * v) : c.moveTo(x + b * u, y - b * v))); c.closePath(); c.fill(); }
const zich = (): number => Math.min(3, (devicePixelRatio || 1) * 1.3);

/** daraxt yonidan: odam va balandlik oʻlchami bilan */
export function qomat(M: () => Mdl, t: Dar, en: number, bal: number): { el: HTMLElement; chiz(oy: number, yil: number): void } {
  const cv = h('canvas', { style: `width:${en}px;height:${bal}px` }) as HTMLCanvasElement, el = h('div', { class: 'bgq' }, cv), c = cv.getContext('2d')!, d = zich(); cv.width = en * d; cv.height = bal * d;
  return { el, chiz: (oy, yil) => {
    const m = M(), T = m.tur[t.t], tun = isDark() ? 1 : 0, ink = P.ink[tun], g = osish(T, yil), yer = bal - 22, k = Math.min((yer - 12) / Math.max(T.bal, 3.6), (en - 46) / Math.max(t.cr, 3)), x0 = en * .5 + 12; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, en, bal);
    const G = daraxt(c, m, { x0, y0: yer, k, ct: 1, st: 0, sp: .1, cp: .995 }, t, { oy, yil, tun, sv: [-.5, -.45, .74], yer: P.yol[tun] }), yq = yer - G.H * k; c.strokeStyle = css(ink); c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, yer); c.lineTo(en, yer); c.stroke();
    odam(c, x0 + Math.min(t.cr / 2 * g * k + 10, en - x0 - 9), yer, 1.7 * k, css(ink));
    c.lineWidth = 1; c.strokeStyle = css(ink, .5); c.beginPath(); c.moveTo(12, yer); c.lineTo(12, yq); c.moveTo(8, yer + 5); c.lineTo(16, yer - 8); c.moveTo(8, yq + 6.5); c.lineTo(16, yq - 6.5); c.moveTo(12, yq); c.lineTo(x0 - 4, yq); c.stroke();
    c.font = `700 13px ${F}`; c.save(); c.translate(12, (yer + yq) / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; const s = `${fmt(G.H, G.H < 10 ? 1 : 0)} m`, w = c.measureText(s).width; c.fillStyle = getComputedStyle(el).getPropertyValue('--surface').trim() || (tun ? '#161617' : '#ffffff'); c.fillRect(-w / 2 - 4, -8, w + 8, 16); c.fillStyle = css(ink); c.fillText(s, 0, .5); c.restore();
    c.font = `600 12px ${F}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = css(ink, .75); c.fillText(tf('toj ${n} m', { n: fmt(G.R * 2, 1) }), x0, yer + 6);
  } };
}
/** tur rasmchasi: roʻyxat va palitra uchun */
export function kichik(M: Mdl, ti: number, px: number, oy = eng(M.tur[ti])): HTMLCanvasElement {
  const T = M.tur[ti], cv = h('canvas', { class: 'bgk', style: `width:${px}px;height:${px}px`, 'aria-hidden': 'true' }) as HTMLCanvasElement, d = zich(), c = cv.getContext('2d')!, cr = T.g === 'buta' ? 6 : T.cr, k = (px - 6) / Math.max(Math.max(T.bal, T.cr) * (T.g === 'buta' ? 1.25 : 1.06), cr * 1.05);
  cv.width = cv.height = px * d; c.setTransform(d, 0, 0, d, 0, 0); daraxt(c, M, { x0: px / 2, y0: px - 3, k, ct: 1, st: 0, sp: .1, cp: .995 }, { i: ti, x: 0, y: 0, cr, t: ti }, { oy, yil: 20, g: 1, tun: isDark() ? 1 : 0, sv: [-.5, -.45, .74], soch: .6 }); return cv;
}

export const taraf = (th: number): string => tr(['Shimolga', 'Shimoli-gʻarbga', 'Gʻarbga', 'Janubi-gʻarbga', 'Janubga', 'Janubi-sharqqa', 'Sharqqa', 'Shimoli-sharqqa'][((Math.round(th / 45) % 8) + 8) % 8]);
/** Kesim: chizmaning gorizontali boʻylab, reja bilan bir oʻqda va bir masshtabda. d0 — kesim chuqurligi, m */
export function kesim(c: CanvasRenderingContext2D, M: Mdl, W: number, B: number, s: Yadro, d0: number, o: { ox?: number; past?: number; qogoz?: Rgb; nur?: boolean; nom?: boolean; yq?: number } = {}): void {
  const S = s.S, ct = Math.cos(S.th * RAD), st = Math.sin(S.th * RAD), k = s.k(), x0 = s.X(0, 0) - (o.ox ?? 0), yer = B - (o.past ?? 26), tun = S.tun, yq = o.yq ?? 1, q = {} as Ranglar; for (const n in P) q[n as Rang] = mx(P[n as Rang][0], P[n as Rang][1], tun);
  const bx = (a: number): number => x0 + k * a, al = (x: number, y: number): number => x * ct + y * st, ch = (x: number, y: number): number => -x * st + y * ct, ink = q.ink, qog = o.qogoz ?? q.yol;
  const U = M.B.map(b => { let a0 = 1e9, a1 = -1e9, m0 = 1e9; const K: number[] = [], r = b.r; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, a = al(r[i], r[i + 1]), d = ch(r[i], r[i + 1]), e = al(r[j], r[j + 1]), g = ch(r[j], r[j + 1]); a0 = Math.min(a0, a); a1 = Math.max(a1, a); m0 = Math.min(m0, d); if ((d - d0) * (g - d0) < 0) K.push(a + (e - a) * (d0 - d) / (g - d)); } return { b, a0, a1, m0, K: K.sort((u, v) => u - v), l: 0, w: 0, H: 0 }; });
  const qav = (u: { b: Bino }, l: number, w: number): void => { const qb = u.b.h / u.b.f * k; c.beginPath(); for (let j = 1; j < u.b.f; j++) { c.moveTo(l, yer - j * qb); c.lineTo(l + w, yer - j * qb); } c.stroke(); };
  for (const u of U.filter(v => !v.K.length && v.m0 > d0).sort((a, b) => b.m0 - a.m0)) { const l = bx(u.a0), w = k * (u.a1 - u.a0), H = u.b.h * k; if (l > W || l + w < 0) continue; c.fillStyle = css(mx(q.devor, qog, .35)); c.fillRect(l, yer - H, w, H); c.strokeStyle = css(ink, .1); c.lineWidth = .8; qav(u, l, w); c.strokeStyle = css(ink, .32); c.lineWidth = .9; c.strokeRect(l, yer - H, w, H); }
  const pr = (t: Dar): Pr => ({ x0: bx(al(t.x, t.y)), y0: yer, k, ct, st, sp: .07, cp: .9975 }), ob: DarO = { oy: S.oy, yil: S.yil, sv: [-.5, -.45, .74], tun, yer: qog }, R = M.dar.map(t => ({ t, d: ch(t.x, t.y) - d0 })).sort((a, b) => b.d - a.d);
  if (S.dar > .02) for (const e of R) if (e.d > 5 && e.d <= 26) { ob.xira = .35 + .5 * c01((e.d - 5) / 21); daraxt(c, M, pr(e.t), e.t, ob); } ob.xira = 0;
  /* kesilgan uylar, 58,6° shtrix */
  for (const u of U) for (let i = 0; i + 1 < u.K.length; i += 2) { const l = bx(u.K[i]), w = k * (u.K[i + 1] - u.K[i]), H = u.b.h * k; if (l > W || l + w < 0) continue; c.fillStyle = css(q.kesik); c.fillRect(l, yer - H, w, H + 3); c.save(); c.beginPath(); c.rect(l, yer - H, w, H + 3); c.clip(); c.strokeStyle = css(ink, .15); c.lineWidth = .8; c.beginPath(); const qh = (H + 3) / 1.638; for (let x = Math.floor((Math.max(l, -20) - qh) / 7) * 7; x < Math.min(l + w, W + 20); x += 7) { c.moveTo(x, yer + 3); c.lineTo(x + qh, yer - H); } c.stroke(); c.restore(); c.strokeStyle = css(ink, .55); c.lineWidth = 1; qav(u, l, w); c.strokeStyle = css(ink); c.lineWidth = 1.7; c.strokeRect(l, yer - H, w, H + 3); u.l = l; u.w = w; u.H = H; }
  /* yer: qoplama rangida ensiz tasma */
  const tu = (px: number): string => { const a = (px - x0) / k, x = a * ct - d0 * st, y = a * st + d0 * ct; if (M.B.some(b => ichida(b.r, x, y))) return 'uy'; if (!ichida(M.site, x, y)) return 'tash'; if (S.loy > .5 && M.yol.some(p => polida(p, x, y))) return 'yol'; const z = M.zona.find(z => { const u = (z.id && S.sur[z.id]) || NOL; return !YASHZ.test(z.k) && ichida(z.p[0], x - u[0], y - u[1]); }); return z && (S.loy > .5 || /^(xojalik|sport_mavjud|bolalar)$/.test(z.k)) ? z.k : 'maysa'; };
  const yollar: [number, number][] = []; let tur: string | null = null, bosh = 0; const yurit = (t: string | null, a: number, b: number): void => { if (t === null || t === 'uy') return; c.fillStyle = css(t === 'tash' ? mx(q.kesik, qog, .5) : t === 'yol' ? mx(q.kesik, qog, .1) : t === 'maysa' ? mx([126, 160, 84], q.yoz, tun ? .55 : .15) : zonaRang(q, t)); c.fillRect(a, yer, b - a, 7); if (t === 'yol' && (b - a) / k > 1.1) yollar.push([a, b]); };
  for (let px = 0; px <= W + 2; px += 2) { const t = px > W ? null : tu(px); if (t !== tur) { yurit(tur, bosh, px); tur = t; bosh = px; } } c.strokeStyle = css(ink); c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, yer); c.lineTo(W, yer); c.stroke();
  if (o.nur) { const Q = quyosh(S.soat, S.kun), va = Q.v[0] * ct + Q.v[1] * st; if (Q.bal > 2) for (const u of U) { if (!u.H) continue; const g = Math.abs(va) < .05 ? 0 : u.b.h * Math.abs(va) / Q.v[2] * k, y = va > 0 ? -1 : 1, x1 = va > 0 ? u.l : u.l + u.w; c.fillStyle = css(tun ? [0, 0, 0] : [24, 30, 20], tun ? .4 : .13); c.beginPath(); c.moveTo(x1, yer); c.lineTo(x1, yer - u.H); c.lineTo(x1 + y * g, yer); c.closePath(); c.fill(); c.strokeStyle = css(q.brend, .95); c.lineWidth = 1.4; c.beginPath(); c.moveTo(x1 - y * 60, yer - u.H - 60 * (g ? u.H / g : 20)); c.lineTo(x1 + y * g, yer); c.stroke(); } }
  if (S.loy > .5) yollar.forEach((y, i) => odam(c, y[0] + (y[1] - y[0]) * (i % 2 ? .38 : .62), yer, 1.7 * k, css(ink, .92)));
  for (const l of M.chiroq) { if (Math.abs(ch(l[0], l[1]) - d0) > 4 || S.loy < .5) continue; const x = bx(al(l[0], l[1])), y = yer - 4 * k; if (tun > .4) { const g = c.createRadialGradient(x, y, 0, x, y, 4.4 * k); g.addColorStop(0, 'rgba(255,214,140,.62)'); g.addColorStop(1, 'rgba(255,214,140,0)'); c.fillStyle = g; c.fillRect(x - 4.4 * k, y - 4.4 * k, 8.8 * k, 8.4 * k); } c.strokeStyle = css(ink, .85); c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, yer); c.lineTo(x, y); c.stroke(); c.fillStyle = tun > .4 ? '#ffe0a0' : css(ink); c.beginPath(); c.arc(x, y, Math.max(1.8, .2 * k), 0, T2); c.fill(); }
  if (S.dar > .02) for (const e of R) if (e.d <= 5 && e.d >= -5) daraxt(c, M, pr(e.t), e.t, ob);
  c.textBaseline = 'top'; c.textAlign = 'center'; c.font = `600 ${12 * yq}px ${F}`; c.fillStyle = css(ink, .82); const band: [number, number][] = [];
  if (o.nom !== false && S.dar > .5) for (const e of R.filter(v => Math.abs(v.d) <= 5).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))) { const m = M.tur[e.t.t].n, w = c.measureText(m).width / 2 + 5, x = bx(al(e.t.x, e.t.y)); if (x - w < 44 || x + w > W - 44 || band.some(z => x - w < z[1] && x + w > z[0])) continue; band.push([x - w, x + w]); c.fillText(m, x, yer + 11); }
  if (o.nom !== false) for (const u of U) { if (!u.H || u.w < 70) continue; const x = chek(u.l + u.w / 2, Math.max(u.l, 0) + 36, Math.min(u.l + u.w, W) - 36), y = Math.max(yer - u.H, 0) + 12, m = tf('${n} qavat', { n: u.b.f }); c.font = `600 12.5px ${F}`; const w = c.measureText(m).width; if (x < u.l + w / 2 || x > u.l + u.w - w / 2) continue; c.fillStyle = css(q.kesik); c.fillRect(x - w / 2 - 5, y - 2, w + 10, 18); c.fillStyle = css(ink); c.fillText(m, x, y); }
}
const YASHZ = /^(otloq|botqoq|yomgir_bogi)$/;
