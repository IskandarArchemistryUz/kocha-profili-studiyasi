/**
 * Koʻchasoz telefon va planshetda: chizish. Kesim, reja va koʻz balandligi — Koʻchasozning oʻz dvigatelidan (boards/b.ts: draw, txt),
 * bu yerda faqat kanvasga tushiriladi: barmoq harakatida SVG juda sekin. Tunda rang yorugʻligi agʻdariladi.
 */
import { h } from '../../ui/dom';
import { getLang } from '../../i18n';
import { ZONA } from '../zonalar';

export interface Zona { id: number; t: string; w: number; o: Record<string, unknown> }
/** dvigatel chizmasining bitta boʻlagi: yoʻl, rang, qalinlik, shaffoflik, punktir, koʻchirish, qatlam */
export interface Bolakcha { d: string; f: string; s: string; w: number; o: number; da?: string; t?: string; ly: string }
export interface Yozuv { t: string; x: string | number; y: string | number; fs: string | number; fw?: number; c: string; a?: string; ly?: string }
export interface Chizma { draw: Bolakcha[]; txt: Yozuv[]; kx0: number; kpx: number; kg: number }
interface Chiz { k: number; x: number; y: number; qat?(ly: string, q: Bolakcha): boolean; xira?(q: Bolakcha): number; reja?: boolean; yozuv?: ((t: Yozuv) => boolean) | null; kam?: number }
type C2 = CanvasRenderingContext2D;

/** zona turlari: nom, rang va belgi ../zonalar.ts dan; eni (tortib qoʻyilganda) kompyuterdagi bilan bir xil; m — chizgʻich oraligʻi */
const EN: Record<string, [number, number, number]> = { front: [1.5, .3, 12], piy: [1.5, .5, 20], mebel: [.6, .3, 4], yash: [1.5, .3, 20], velo: [1.5, .8, 6], park: [2.5, 2, 8], qat: [3.5, 2, 6], bus: [3.5, 2.5, 6], tram: [3.1, 2.5, 6], med: [1.5, .3, 30], ariq: [1, .3, 6], kanal: [6, 2, 60] };
export const TUR: Record<string, { n: string; s: string; c: string; ic: string; w: number; m: [number, number] }> = Object.fromEntries(Object.entries(ZONA).map(([k, z]) => [k, { ...z, w: EN[k][0], m: [EN[k][1], EN[k][2]] as [number, number] }]));
export const chek = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const r2 = (v: number): number => Math.round(v * 100) / 100;
/** metr: koʻpi bilan ikki xona; oʻzbekchada vergul */
export const son = (v: number): string => { const t = String(r2(v)); return getLang() === 'uz' ? t.replace('.', ',') : t; };
export const yol = (t: string): boolean => t === 'qat' || t === 'bus' || t === 'park' || t === 'tram';
export const tunmi = (): boolean => document.documentElement.dataset.theme === 'dark';
export const rang = (el: Element, k: string): string => { const v = getComputedStyle(el).getPropertyValue(k).trim(); return /^[\d.]+ [\d.]+ [\d.]+$/.test(v) ? `rgb(${v})` : v || '#141414'; };
const chiq = (t: number): number => 1 - (1 - t) ** 3, prujina = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(9 * t));

/* ---------- rang: tunda dvigatel palitrasi yorugʻligi agʻdariladi ---------- */
let tk: Record<string, string> = {};
export function tus(x: string, ch?: boolean | number): string {
  if (!tunmi() || !x || x[0] !== '#') return x; let k = x + (ch ? 1 : 0); if (tk[k]) return tk[k]; let q = x.length === 4 ? x.replace(/[0-9a-f]/gi, '$&$&') : x, r = parseInt(q.slice(1, 3), 16) / 255, g = parseInt(q.slice(3, 5), 16) / 255, b = parseInt(q.slice(5, 7), 16) / 255, M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, s = M === m ? 0 : (M - m) / (1 - Math.abs(2 * l - 1)), H_ = M === m ? 0 : M === r ? ((g - b) / (M - m) + 6) % 6 : M === g ? (b - r) / (M - m) + 2 : (r - g) / (M - m) + 4;
  if (ch && l > .9) l = .78; else l = l < .5 ? 1 - l * .8 : .11 + (1 - l) * 1.05; return tk[k] = 'hsl(' + Math.round(H_ * 60) + ' ' + Math.round(s * (s < .3 && !(H_ > 1.1 && H_ < 2.6) ? 34 : 70)) + '% ' + Math.round(l * 100) + '%)';
}
const P = new Map<string, Path2D>(); function yol2(d: string): Path2D { if (d.length < 120) return new Path2D(d); let p = P.get(d); if (!p) { if (P.size > 900) P.clear(); p = new Path2D(d); P.set(d, p); } return p; }
/* V ni kanvasga chizish. o: {k, x, y, qat(ly), yozuv} */
export function chiz(c: C2, V: Chizma, o: Chiz): void {
  c.save(); c.translate(o.x, o.y); c.scale(o.k, o.k); c.lineJoin = 'round'; let D = V.draw, i: number, q: Bolakcha, eng = .85 / o.k, ing = o.k > 1.3 ? Math.pow(1.3 / o.k, .65) : 1; /* yaqinda ingichka chiziqlar qalinlashib ketmaydi */
  for (i = 0; i < D.length; i++) { q = D[i]; if (q.ly === 'UI' || q.d === 'M16 636h320v32h-320Z' || o.qat && !o.qat(q.ly, q)) continue; let t = q.t ? q.t.match(/-?[\d.]+(?:e-?\d+)?/g) : null; if (t) { c.save(); c.translate(+t[0], +t[1]); c.scale(+t[2], +t[3]); c.translate(+t[4], +t[5]); }
    let p = yol2(q.d); c.globalAlpha = q.o * (o.xira && o.xira(q) || 1); if (q.f !== 'none') { c.fillStyle = tus(q.f, o.reja && q.f === '#ffffff'); c.fill(p); } if (q.s !== 'none' && q.w) { c.strokeStyle = tus(q.s, true); c.lineWidth = Math.max(q.w > 1.5 ? q.w : q.w * ing, eng) / (t ? Math.abs(+t[2]) : 1); c.setLineDash(q.da ? q.da.split(/[ ,]+/).map(Number) : []); c.stroke(p); } if (t) c.restore(); }
  c.setLineDash([]); c.globalAlpha = 1;
  if (o.yozuv) V.txt.forEach(t => { if (!o.yozuv!(t)) return; c.fillStyle = tus(t.c); c.font = (t.fw || 400) + ' ' + Math.min(Math.max(+t.fs, (o.kam || 10.5) / o.k), (o.kam || 10.5) * 1.5 / o.k) + 'px Archivo,Arial'; c.textAlign = t.a === 'middle' ? 'center' : t.a === 'end' ? 'right' : 'left'; c.textBaseline = 'alphabetic'; c.fillText(t.t, +t.x, +t.y); });
  c.restore();
}
export function kanvas(cv: HTMLCanvasElement, w: number, b: number): C2 { let d = Math.min(3, window.devicePixelRatio || 1) * 1.35, W = Math.round(w * d), B = Math.round(b * d); if (cv.width !== W || cv.height !== B) { cv.width = W; cv.height = B; } cv.style.width = w + 'px'; cv.style.height = b + 'px'; let c = cv.getContext('2d')!; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, b); return c; }

function ellips(c: C2, x: number, y: number, a: number, b: number): void { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); }
function dona(c: C2, x: number, y: number, r: number, sh: number): void { c.beginPath(); for (let i = 0; i < 9; i++) { let g = i / 9 * 6.283 + sh, q = r * (.9 + .13 * Math.sin(i * 2.7 + sh * 5)); c[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(g), y + q * Math.sin(g)); } c.closePath(); }
function ulov(c: C2, x: number, y: number, l: number, b: number, ong: boolean, rg?: string): void { c.save(); c.translate(x, y); if (!ong) c.scale(-1, 1); c.fillStyle = tus('#c3c4c8'); c.beginPath(); c.roundRect(-l / 2 + 2, -b / 2 + 2, l, b, b * .28); c.fill(); c.fillStyle = tus(rg || '#f4f3f0'); c.strokeStyle = tus('#2f2e2b'); c.lineWidth = .9; c.beginPath(); c.roundRect(-l / 2, -b / 2, l, b, b * .28); c.fill(); c.stroke(); c.fillStyle = tus('#c3cdd5'); c.beginPath(); c.moveTo(l * .1, -b * .38); c.lineTo(l * .23, -b * .32); c.lineTo(l * .23, b * .32); c.lineTo(l * .1, b * .38); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-l * .34, -b * .32); c.lineTo(-l * .27, -b * .36); c.lineTo(-l * .27, b * .36); c.lineTo(-l * .34, b * .32); c.closePath(); c.fill(); c.stroke(); c.restore(); }
/* e — zona, y0…y0+b qator, x0…x1 narsalar turadigan oraliq, t — kirish harakati 0…1 */
export function tasma(c: C2, e: Zona, w: number, y0: number, b: number, x0: number, x1: number, t: number, usti: boolean, keyin: string, ong: boolean): void {
  let y = y0 + b / 2, i: number, x: number, f = e.o, k: number; if (!usti) { c.fillStyle = tus(TUR[e.t].c); c.fillRect(0, y0, w, b + .5); c.lineWidth = 1; }
  if (usti) { if (f.daraxt && (e.t === 'yash' || e.t === 'med') || f.dchontak) { k = prujina(chek(t * 1.4 - .3, 0, 1)); for (i = 0, x = x0 + 40; x < x1 + 10; x += 104, i++) { let rr = Math.min(34, 24 + e.w * 3) * k; if (rr < 1) continue; c.globalAlpha = .86; c.fillStyle = tus(i % 2 ? '#8fae7f' : '#adc796'); dona(c, x, y, rr, e.id + i); c.fill(); c.globalAlpha = .8; c.strokeStyle = tus('#7fa06b'); c.lineWidth = .8; c.stroke(); c.beginPath(); for (let g = 0; g < 7; g++) { c.moveTo(x, y); c.lineTo(x + rr * .72 * Math.cos(g * .9 + i), y + rr * .72 * Math.sin(g * .9 + i)); } c.stroke(); c.globalAlpha = 1; c.fillStyle = tus('#5d5a55'); ellips(c, x, y, 1.6, 1.6); c.fill(); } } return; }
  if (e.t === 'piy' || e.t === 'front') { c.strokeStyle = tus('#cfcbc3'); c.globalAlpha = .8; c.beginPath(); for (x = 21; x < w; x += 42) { c.moveTo(x, y0); c.lineTo(x, y0 + b); } c.stroke(); c.globalAlpha = 1; if (e.t === 'piy') for (i = 0; i < 3; i++) { x = x0 + 20 + i * 62 + (ong ? 24 : 0) + (1 - t) * (ong ? -50 : 50); c.fillStyle = tus('#a19e97'); c.save(); c.translate(x, y + (i % 2 ? 6 : -6)); ellips(c, 0, 0, 3.2, 6.4); c.fill(); c.fillStyle = tus('#5d5a55'); ellips(c, .8, 0, 2.5, 2.5); c.fill(); c.restore(); }
    if (e.t === 'front' && f.kafe) for (x = x0 + 16; x < x1; x += 56) { c.fillStyle = tus('#ffffff'); c.strokeStyle = tus('#77736b'); ellips(c, x, y, 6, 6); c.fill(); c.stroke(); ellips(c, x - 12, y, 3.4, 3.4); c.stroke(); ellips(c, x + 12, y, 3.4, 3.4); c.stroke(); } if (f.gul) for (x = x0; x < x1; x += 56) { c.fillStyle = tus('#a3bf88'); ellips(c, x + 40, y, 5, 5); c.fill(); } }
  if (f.orin) { c.fillStyle = tus('#a08a6a'); for (x = x0 + 62; x < x1; x += 104) c.fillRect(x, y - 3, 24, 6); }
  if (f.buta) { for (x = x0; x < x1 + 20; x += 13) { c.fillStyle = tus(x % 2 ? '#b4cba0' : '#a3bf88'); ellips(c, x, y + Math.sin(x) * 3, 6.5, 6); c.fill(); } }
  if (e.t === 'mebel') for (x = x0 + 16; x < x1; x += 104) { c.fillStyle = tus('#5d5a55'); ellips(c, x, y, 2.6, 2.6); c.fill(); c.fillRect(x, y - .7, f.fonar === false ? 0 : 15, 1.4); c.fillStyle = tus('#ffffff'); c.strokeStyle = tus('#5d5a55'); ellips(c, x + 17, y, 3.4, 3.4); c.fill(); c.stroke(); }
  if (e.t === 'park') { c.strokeStyle = tus('#ffffff', 1); c.lineWidth = 1.4; c.beginPath(); for (x = x0 - 4; x < x1 + 40; x += 84) { c.moveTo(x, y0 + 3); c.lineTo(x, y0 + b - 3); } c.stroke(); if (f.mashina) for (i = 0, x = x0 + 38; x < x1 + 20; x += 84, i++) { if (f.dchontak && i === 1) continue; ulov(c, x + (1 - chiq(chek(t * 1.6 - i * .16, 0, 1))) * (ong ? -260 : 260), y, 62, 25, ong); } }
  if (e.t === 'qat') { c.strokeStyle = tus('#ffffff', 1); if (keyin === 'qat') { c.lineWidth = 1.6; c.setLineDash([22, 26]); c.beginPath(); c.moveTo(0, y0 + b); c.lineTo(w, y0 + b); c.stroke(); c.setLineDash([]); } let ax = x0 + 22 + (1 - t) * (ong ? -80 : 80), z = ong ? 1 : -1; c.fillStyle = tus('#ffffff', 1); c.beginPath(); c.moveTo(ax - z * 18, y - 1.6); c.lineTo(ax + z * 8, y - 1.6); c.lineTo(ax + z * 8, y - 6); c.lineTo(ax + z * 20, y); c.lineTo(ax + z * 8, y + 6); c.lineTo(ax + z * 8, y + 1.6); c.lineTo(ax - z * 18, y + 1.6); c.closePath(); c.fill(); if (f.mashina !== false) ulov(c, (ong ? x0 + 104 : x0 + 92) + (1 - chiq(t)) * (ong ? -330 : 330), y, 62, 25, ong); if (f.zebra) { c.fillStyle = tus('#ffffff', 1); for (i = 0; i < b - 6; i += 9) c.fillRect(x1 - 34, y0 + 3 + i, 40, 5); } }
  if (e.t === 'bus') { ulov(c, x0 + 86 + (1 - chiq(t)) * (ong ? -400 : 400), y, 150, 34, ong, '#dfe6f5'); if (f.bekat) { c.fillStyle = tus('#5d5a55'); c.fillRect(x0 + 20, ong ? y0 + b - 4 : y0, 90, 4); } }
  if (e.t === 'velo') { c.strokeStyle = tus('#ffffff', 1); c.lineWidth = 1.5; for (x = x0 + 16; x < x1; x += 104) { ellips(c, x, y + 2, 5, 5); c.stroke(); ellips(c, x + 15, y + 2, 5, 5); c.stroke(); c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x + 5, y - 5); c.lineTo(x + 11, y - 5); c.lineTo(x + 15, y + 2); c.moveTo(x + 5, y - 5); c.lineTo(x + 8, y + 2); c.lineTo(x + 11, y - 5); c.stroke(); } }
  if (e.t === 'tram') { c.strokeStyle = tus('#8f8a80'); c.lineWidth = 1; c.beginPath(); for (x = 0; x < w; x += 11) { c.moveTo(x, y - 13); c.lineTo(x, y + 13); } c.globalAlpha = .45; c.stroke(); c.globalAlpha = 1; c.strokeStyle = tus('#2f2e2b'); c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, y - 10); c.lineTo(w, y - 10); c.moveTo(0, y + 10); c.lineTo(w, y + 10); c.stroke(); ulov(c, x0 + 84 + (1 - chiq(t)) * (ong ? -400 : 400), y, 176, 32, ong, '#f0e2c8'); }
  if (e.t === 'ariq' || e.t === 'kanal') { c.strokeStyle = tus('#7ba7bd'); c.lineWidth = 1.1; for (i = 0; i < (e.t === 'kanal' ? 4 : 2); i++) { c.beginPath(); let yy = y0 + b * (i + 1) / (e.t === 'kanal' ? 5 : 3); for (x = x0 - 6; x < x1 + 10; x += 5) c[x === x0 - 6 ? 'moveTo' : 'lineTo'](x, yy + Math.sin(x / 9 + i * 2 + t * 5) * 2); c.stroke(); } }
  if (f.fonar && e.t === 'med') { c.fillStyle = tus('#5d5a55'); for (x = x0 + 92; x < x1; x += 104) { c.fillRect(x, y - 15, 1.6, 30); ellips(c, x + .8, y - 16, 3, 3); c.fill(); ellips(c, x + .8, y + 16, 3, 3); c.fill(); } }
}

/* kichik kesim: roʻyxatda, guruh ichida bitta masshtab */
export function kichik(E: Zona[], k: number, w: number, b: number): HTMLCanvasElement {
  const cv = h('canvas', { style: 'display:block' });
  { let c = kanvas(cv, w, b), x = 0, G = b - 9, r0 = Math.max(2.6, 1.25 * k); E.forEach(e => { let q = e.w * k, f = e.o || {}; c.fillStyle = tus(TUR[e.t].c); c.fillRect(x, G - (yol(e.t) ? 0 : 1.5), q + .4, yol(e.t) ? 6 : 7.5); if (f.daraxt) { let n = Math.max(1, Math.round(q / (6 * k))); for (let i = 0; i < Math.min(n, 3); i++) { let tx = x + q * (i + .5) / Math.min(n, 3), r = r0; c.fillStyle = tus(i % 2 ? '#adc796' : '#8fae7f'); c.beginPath(); c.ellipse(tx, G - 3 - r * 1.75, r * .92, r * 1.35, 0, 0, 7); c.fill(); c.fillStyle = tus('#77736b'); c.fillRect(tx - .5, G - 4 - r * .7, 1, 3 + r * .7); } } if (e.t === 'qat' || e.t === 'park' && f.mashina || e.t === 'bus' || e.t === 'tram') { let kw = (e.t === 'bus' || e.t === 'tram' ? 2.5 : 1.8) * k, kb = (e.t === 'bus' || e.t === 'tram' ? 3.1 : 1.5) * k; c.fillStyle = tus(e.t === 'bus' ? '#93a9d8' : e.t === 'tram' ? '#d8c39b' : '#f4f3f0'); c.strokeStyle = tus('#5d5a55'); c.lineWidth = .8; c.beginPath(); c.roundRect(x + q / 2 - kw / 2, G - kb, kw, kb - .5, Math.min(2, kw * .2)); c.fill(); c.stroke(); } if (e.t === 'piy') { c.fillStyle = tus('#77736b'); for (let j = 0; j < Math.min(3, Math.ceil(e.w / 2)); j++) c.fillRect(x + q * (j + .5) / Math.min(3, Math.ceil(e.w / 2)) - .6, G - 1.5 - 1.7 * k, Math.max(1.2, .35 * k), 1.7 * k); } x += q; }); c.fillStyle = tus('#2f2e2b'); c.fillRect(0, G + 6, x, 1);
  }
  return cv;
}
/* zona ostidagi oʻlchov qatori: kesimning oʻzi bilan bitta masshtabda */
export function olchov(c: C2, el: HTMLElement, E: Zona[], X: (z: number) => number, M: number, y: number, tan: number): void {
  let tr = rang(el, '--kz'), sk = rang(el, '--muted'), x = 0, i: number; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (i = 0; i < E.length; i++) { let e = E[i], q = e.w * M, sh = e.id === tan; c.fillStyle = sh ? tr : sk; c.fillRect(X(x) - .5, y, 1, 6); if (sh) c.fillRect(X(x), y, q, 3); if (q > 17 || sh) { c.font = (sh ? '700 14px' : '600 11.5px') + ' Archivo,Arial'; c.fillText(son(e.w), X(x + e.w / 2), y + 14); } x += e.w; } c.fillStyle = sk; c.fillRect(X(x) - .5, y, 1, 6);
}
/* kesimda faqat chizma: oʻlchov va yozuv qatlamlarisiz; tarmoq yoqilganda chuqurlik oʻqi qoladi */
export function toza(kg: number, U: boolean): (l: string, q: Bolakcha) => boolean { return (l, q) => { if (/LEGEND|DIMROW/.test(l)) return false; if (!/KS_DIM|KS_TEXT/.test(l)) return true; if (!U) return false; let m = /^M\s*-?[\d.]+[ ,](-?[\d.]+)/.exec(q.d); return !!m && +m[1] > kg - 2 && +m[1] < kg + 108; }; }
