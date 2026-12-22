/** Kichik loyihani bosqichma-bosqich chizadigan qismlar: atrof, yer, koʻchalar, dahalar, hajmlar, daraxtlar */
import { c01, orq, ora, yum, yay, QV, tort, type Chizgi, type P2, type Bino, type Daraxt, type Hajm } from './chizgi';
import { UCH, OQ, DAHA, BINO, BD, MAYSA, MAYDON, SPORT, DARAXT, ATROF, ATROF_D, YOL, KANAL } from './loyiha';

const uzun = (p: readonly P2[]): number => Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
/** Toʻgʻri oʻq atrofidagi tasma; t — oʻrtasidan ikki uchiga qarab ochilishi */
export const tasma = (p: readonly [P2, P2], w: number, t = 1): P2[] => { const L = uzun(p), ux = (p[1][0] - p[0][0]) / L, uy = (p[1][1] - p[0][1]) / L, mx = (p[0][0] + p[1][0]) / 2, my = (p[0][1] + p[1][1]) / 2, h = L / 2 * c01(t), n: P2 = [-uy * w / 2, ux * w / 2]; return [[mx - ux * h + n[0], my - uy * h + n[1]], [mx + ux * h + n[0], my + uy * h + n[1]], [mx + ux * h - n[0], my + uy * h - n[1]], [mx - ux * h - n[0], my - uy * h - n[1]]]; };

/** Mavjud shahar: yoʻllar, kanal, qoʻshni binolar. R — markazdan shu radiusgacha chiqqan (yuklash toʻlqini), a — xiraligi */
export function atrof(c: Chizgi, o: { R?: number; a?: number; m?: P2; bino?: boolean; tekis?: boolean; yaqin?: number } = {}): void {
  const { R = 1e4, a = 1, m = [0, 0] } = o, x = c.c; if (a <= 0 || R <= 0) return;
  x.save(); x.globalAlpha = a; if (R < 900) { x.beginPath(); doira(c, m, R); x.clip(); }
  x.beginPath(); for (const y of YOL) c.yol(tasma(y.p, y.w)); x.fillStyle = c.rang('yol'); x.fill('nonzero'); x.beginPath();
  for (const y of YOL) for (const s of [-1, 1]) { const T = tasma(y.p, y.w), [A, B] = s < 0 ? [T[0], T[1]] : [T[3], T[2]], q = c.n(...A), w = c.n(...B); x.moveTo(q[0], q[1]); x.lineTo(w[0], w[1]); } x.strokeStyle = c.rang('ink', .16); x.lineWidth = .6; x.stroke();
  // chorrahalarda chekka chizigʻi kesilmasin: yoʻl rangi bilan qayta yopiladi
  x.beginPath(); for (const y of YOL) c.yol(tasma(y.p, y.w - 1.4 / c.k)); x.fillStyle = c.rang('yol'); x.fill('nonzero');
  c.qalam(KANAL, 1, { w: 11 * c.k * Math.max(.6, c.sp), c: 'suv' }); c.qalam(KANAL, 1, { w: .7, c: 'suvc', a: .55 });
  x.restore(); if (o.bino === false) return;
  const S: { u: number; f: () => void }[] = [], korin = (px: number, py: number): number => c01((R - Math.hypot(px - m[0], py - m[1])) / 26);
  for (const b of ATROF) { const g = korin(b.cx, b.cy); if (g <= 0 || (o.yaqin && Math.hypot(b.cx, b.cy) > o.yaqin) || !c.kadrda(b.cx, b.cy, b.R, b.f * QV)) continue; S.push({ u: c.uzoq(b.cx, b.cy), f: () => c.hajm(b, { h: o.tekis ? .06 : b.f * QV * yay(g), al: a * .92 }) }); }
  for (const t of ATROF_D) { const g = korin(t.x, t.y); if (g <= 0 || !c.kadrda(t.x, t.y, t.r, t.z)) continue; S.push({ u: c.uzoq(t.x, t.y), f: () => c.daraxt(t, yay(g), a * .62) }); }
  S.sort((p, q) => q.u - p.u).forEach(s => s.f());
}
/** yerdagi doira (aksonometriyada ellips) */
export function doira(c: Chizgi, m: P2, R: number): void { for (let i = 0; i <= 64; i++) { const u = i / 64 * 6.28319, p = c.n(m[0] + R * Math.cos(u), m[1] + R * Math.sin(u)); if (i) c.c.lineTo(p[0], p[1]); else c.c.moveTo(p[0], p[1]); } }

export interface Holat { taxta?: number; chegara?: number; oq?: number; kocha?: number; daha?: number; yash?: number; daraxt?: number; soya?: number; H?: (b: Bino) => number; bino?: (b: Bino) => Partial<Hajm> | null; qalin?: number }
/** Uchastka yeri: taxta, chegara, koʻchalar, dahalar va koʻkalam */
export function yer(c: Chizgi, o: Holat): void {
  const x = c.c, ta = o.taxta ?? 1, kq = o.kocha ?? 1, ya = o.yash ?? 1;
  if (ta > 0) {
    x.save(); x.globalAlpha = ta; const th = 2.6;
    if (c.cp > .05) UCH.forEach((a, i) => { const b = UCH[(i + 1) % UCH.length], nx = b[1] - a[1], ny = -(b[0] - a[0]); if (-nx * c.st + ny * c.ct >= 0) return; const P = [c.n(a[0], a[1]), c.n(b[0], b[1]), c.n(b[0], b[1], -th), c.n(a[0], a[1], -th)]; x.beginPath(); P.forEach((p, j) => (j ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fillStyle = c.rang('yon'); x.fill(); x.strokeStyle = c.rang('ink', .55); x.lineWidth = .7; x.stroke(); });
    c.soha(UCH, 'taxta'); x.restore();
  }
  if (ya > 0) { x.save(); x.globalAlpha = ya; for (const r of MAYSA) c.soha(r, 'maysa'); for (const r of MAYDON) c.soha(r, 'maydon', { c: 'ink', ca: .22, w: .5 }); c.soha(SPORT[0], 'sport', { c: 'tojc', ca: .7, w: .6 }); c.soha(SPORT[1], null, { c: 'tojc', ca: .6, w: .5 }); x.restore(); }
  if (kq > 0) {
    x.save(); x.beginPath(); c.yol(UCH); x.clip(); const en = (w: number): number => w * yay(kq);
    x.beginPath(); for (const y of OQ) c.yol(tasma(y.p, en(y.w))); x.strokeStyle = c.rang('ink', .55); x.lineWidth = 1.2; x.stroke(); x.fillStyle = c.rang('piyoda'); x.fill('nonzero');
    x.beginPath(); for (const y of OQ) c.yol(tasma(y.p, en(y.w - 7))); x.strokeStyle = c.rang('ink', .4); x.lineWidth = 1; x.stroke(); x.fillStyle = c.rang('yol'); x.fill('nonzero');
    if (kq >= 1) for (const y of OQ) c.qalam(y.p, 1, { w: .7, a: .5, uzuq: [4, 4] }); x.restore();
  }
  const oq = o.oq ?? 0; if (oq > 0 && kq < 1) for (const y of OQ) { const m: P2 = [(y.p[0][0] + y.p[1][0]) / 2, (y.p[0][1] + y.p[1][1]) / 2]; for (const e of y.p) c.qalam([m, e], ikkiYoq(oq), { w: 3, a: 1 - kq }); }
  if ((o.daha ?? 0) > 0) for (const d of DAHA) c.soha(d.r, null, { c: 'ink', ca: .8 * (o.daha ?? 0), w: .9 });
  const ch = o.chegara ?? 1; if (ch > 0) c.qalam([...UCH, UCH[0]], ch, { w: o.qalin ?? 1.4 });
}
const ikkiYoq = (t: number): number => yum(t);

/** Loyiha hajmlari va daraxtlari — uzoqdan yaqinga */
export function hajmlar(c: Chizgi, o: Holat, qoshimcha: { u: number; f: () => void }[] = []): void {
  const H = BINO.map(b => (o.H ? o.H(b) : b.f * QV)), g = o.daraxt ?? 1; if ((o.soya ?? 1) > 0 && c.cp > .05) c.soyalar(BINO.map((b, i) => ({ r: b.r, h: H[i] })), o.soya ?? 1, UCH);
  const S = [...qoshimcha]; for (const b of BINO) if (H[b.i] > .05 && c.kadrda(b.cx, b.cy, b.R, H[b.i] + 3)) { const q = o.bino?.(b); if (q === null) continue; S.push({ u: c.uzoq(b.cx, b.cy), f: () => c.hajm(b, { h: H[b.i], H: i => H[i], ...q }) }); }
  if (g > 0) for (const t of DARAXT) if (c.kadrda(t.x, t.y, t.r, t.z)) S.push({ u: c.uzoq(t.x, t.y), f: () => c.daraxt(t, dg(t, g)) });
  S.sort((p, q) => q.u - p.u).forEach(s => s.f());
}
/** daraxtlar gʻarbdan sharqqa birma-bir ochiladi */
const dg = (t: Daraxt, g: number): number => (g >= 1 ? 1 : yay(orq(g, (t.x + 104) / 208 * .6, (t.x + 104) / 208 * .6 + .4)));
/** Qavatma-qavat koʻtarilish: markazdan chetga, har qavat alohida qoʻyiladi */
export const osish = (t: number, m: P2 = [0, 0], tez = .5) => (b: Bino): number => { const d = Math.min(1, Math.hypot(b.cx - m[0], b.cy - m[1]) / 120), q = c01(t * (1 + tez) - d * tez) * b.f, f = Math.floor(q); return QV * (f + (f < b.f && q > f ? yay(q - f) : 0)); };
export const dahasi = (b: Bino): number => BD[b.i];
export { UCH, OQ, DAHA, BINO, DARAXT, ora, tort };
