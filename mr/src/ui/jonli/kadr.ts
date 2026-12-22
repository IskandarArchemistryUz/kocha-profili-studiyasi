/** Oʻrgatuvchi harakatlarning umumiy qismlari: kamera holatlari, kursor yoʻli, nuqtalab chizish, klaviatura belgisi, varaq, tanga */
import { c01, orq, ora, yum, ikki, TG, type Chizgi, type Kam, type P2, type Rang } from './chizgi';
import { LOGO_D } from '../logo';

/** Harakat ichidagi bosqich: tanishtiruvda uning qatori ham birga belgilanadi */
export interface Bosqich { id: string; a: number; b: number }
/** d — davomiyligi, soniya; chiz — t soniyadagi kadr. Oxirgi kadr oʻzi tugallangan chizma: harakat kamaytirilganda faqat u koʻrinadi */
export interface Kadr { d: number; b?: Bosqich[]; chiz(c: Chizgi, t: number, tx: (s: string) => string, p?: string): void }

/** w × h px ga moʻljallangan chizmani haqiqiy oʻlchamga moslaydi */
export const olch = (c: Chizgi, w: number, h: number): number => Math.min(c.W / w, c.H / h);
export const akso = (k: number, o: Partial<Kam> = {}): Kam => ({ cx: 0, cy: 0, cz: 0, th: 26, el: 34, ...o, k });
export const reja = (k: number, o: Partial<Kam> = {}): Kam => ({ cx: 0, cy: 0, cz: 0, th: 0, el: 90, ...o, k });

export const ora2 = (a: P2, b: P2, t: number): P2 => [ora(a[0], b[0], t), ora(a[1], b[1], t)];
/** Kursor yoʻli: [soniya, nuqta] juftlari orasida yumshoq yuradi; bos — bosish lahzalari (b — bosish toʻlqini 0…1) */
export function yur(t: number, yol: readonly (readonly [number, P2])[], bos: readonly number[] = []): { p: P2; b: number } {
  let p = yol[0][1]; for (let i = 1; i < yol.length; i++) { const [a, A] = yol[i - 1], [b, B] = yol[i]; if (t >= a) p = t >= b ? B : ora2(A, B, ikki(orq(t, a, b))); }
  const s = bos.filter(b => t >= b && t < b + .45).pop(); return { p, b: s === undefined ? 0 : (t - s) / .45 };
}

const son = (v: number, x = 0): string => v.toFixed(x).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export { son };

/** Chizish asbobi: P nuqtalari T lahzalarida bosiladi, oradagi chiziq kursorga ergashadi va uzunligi yozilib boradi; yop — birinchi nuqtaga qaytib yopish lahzasi */
export function nuqtalab(c: Chizgi, P: readonly P2[], T: readonly number[], t: number, o: { bosh: P2; yop?: number; ket?: P2; w?: number; birlik?: string; surat?: number; ustun?: number; z?: number; xoch?: boolean }): void {
  const n = T.filter(b => t >= b).length, yopiq = o.yop !== undefined && t >= o.yop, z = o.z ?? 0, x = c.c;
  const yol: [number, P2][] = [[T[0] - .5, o.bosh], ...P.map((p, i): [number, P2] => [T[i] - .05, p])]; for (let i = P.length; i > 0; i--) if (i < yol.length) yol.splice(i + 1, 0, [T[i - 1] + .06, P[i - 1]]);
  if (o.yop !== undefined) yol.push([o.yop - .05, P[0]], [o.yop + .12, P[0]]); const oxir = o.yop ?? T[T.length - 1]; if (o.ket) yol.push([oxir + .6, o.ket]);
  const q = yur(t, yol, o.yop === undefined ? T : [...T, o.yop]), w = o.w ?? 2;
  if (n > 1 || yopiq) c.qalam(yopiq ? [...P, P[0]] : P.slice(0, n), 1, { w, z });
  if (n > 0 && !yopiq && (n < P.length || o.yop !== undefined)) c.qalam([P[n - 1], q.p], 1, { w: .9, z });
  if (o.birlik) for (let i = 0; i < Math.min(n, o.yop !== undefined ? P.length : P.length - 1); i++) {
    const a = P[i], tugal = i < n - 1 || yopiq, b = tugal ? P[(i + 1) % P.length] : q.p, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 9) continue;
    const A = c.n(a[0], a[1], z), B = c.n(b[0], b[1], z), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u = o.surat ?? 11, s = `${Math.round(L)} ${o.birlik}`, nx = -(B[1] - A[1]) / l, ny = (B[0] - A[0]) / l, v = u * Math.abs(ny) + (s.length * 3.2 + 7) * Math.abs(nx);   // yozuv chiziqning tashqarisida
    c.yoz(s, (A[0] + B[0]) / 2 + nx * v, (A[1] + B[1]) / 2 + ny * v, { mono: true, px: 10.5, fon: true, al: orq(L, 9, 20) });
  }
  const m = o.ustun ?? 2.4; for (let i = 0; i < n; i++) { const p = c.n(P[i][0], P[i][1], z); x.beginPath(); x.rect(p[0] - m, p[1] - m, 2 * m, 2 * m); x.fillStyle = c.rang('taxta'); x.fill(); x.strokeStyle = c.rang('ink'); x.lineWidth = 1.1; x.stroke(); }
  if (o.xoch !== false) c.xoch(c.n(q.p[0], q.p[1], z), q.b, orq(t, T[0] - .5, T[0] - .3) * (1 - orq(t, oxir + .35, oxir + .7)));
}

/** Asbob tugmasi: tanlangani qora (interfeysdagidek) */
export function harf(c: Chizgi, s: string, x: number, y: number, on: number, o: { w?: number; chiz?: (x: number, y: number, rang: string) => void } = {}): void {
  const q = c.c, w = o.w ?? 22, h = 22; q.beginPath(); q.roundRect(x, y, w, h, 6); q.fillStyle = c.rang('qogoz'); q.fill(); if (on > 0) { q.fillStyle = c.rang('ink', on); q.fill(); } q.strokeStyle = c.rang('ink', .28 + .72 * on); q.lineWidth = .9; q.stroke();
  if (o.chiz) o.chiz(x + w / 2, y + h / 2, c.rang(on > .5 ? 'qogoz' : 'ink')); else c.yoz(s, x + w / 2, y + h / 2, { px: 11, w: 600, mono: true, rang: on > .5 ? 'qogoz' : 'ink' });
}
/** Oq qogʻoz varaq: ingichka ramka va oʻng pastda burchak shtampi (logotip bilan). s — masshtab, tur — fayl turi yozuvi */
export function qogoz(c: Chizgi, X: number, Y: number, w: number, h: number, s: number, o: { tur?: string; shtamp?: number; al?: number; ram?: boolean } = {}): void {
  const x = c.c, r = 6 * s, sw = 54 * s, sh = 19 * s, st = o.shtamp ?? 1; x.save(); x.globalAlpha = o.al ?? 1; x.fillStyle = c.rang('taxta'); x.strokeStyle = c.rang('ink', .9); x.lineWidth = 1.2; x.beginPath(); x.rect(X, Y, w, h); x.fill(); x.stroke();
  x.strokeStyle = c.rang('ink', .34); x.lineWidth = .7; if (o.ram !== false) { x.beginPath(); x.rect(X + r, Y + r, w - 2 * r, h - 2 * r); x.stroke(); }
  if (st > 0) {
    const L = X + w - r - sw, T = Y + h - r - sh; x.globalAlpha = (o.al ?? 1) * st; x.fillStyle = c.rang('taxta'); x.beginPath(); x.rect(L, T, sw, sh); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(L + sw * .62, T); x.lineTo(L + sw * .62, T + sh); x.moveTo(L, T + sh / 2); x.lineTo(L + sw * .62, T + sh / 2); x.stroke(); belgiLogo(c, L + sw * .81, T + sh / 2, sh * .62);
    x.beginPath(); for (const [a, b] of [[.08, .26], [.08, .76]] as P2[]) { x.moveTo(L + sw * a, T + sh * b); x.lineTo(L + sw * (a + (b < .5 ? .42 : .3)), T + sh * b); } x.lineWidth = 1.6 * s; x.strokeStyle = c.rang('ink', .5); x.stroke();
  }
  x.restore(); if (o.tur) c.yoz(o.tur, X + r + 5 * s, Y + r + 9 * s, { o: 'l', mono: true, w: 600, px: 10.5 * Math.max(.9, s), al: o.al });
}
let logo: Path2D | null = null;
export function belgiLogo(c: Chizgi, x: number, y: number, h: number, rang: Rang = 'ink'): void { const q = c.c, m = h / 100; logo ??= new Path2D(LOGO_D); q.save(); q.translate(x - 51.7 * m, y - 50 * m); q.scale(m, m); q.fillStyle = c.rang(rang); q.fill(logo, 'evenodd'); q.restore(); }
/** Tanga: ikki halqa va oʻrtasida 58,6° chiziq */
export function tanga(c: Chizgi, x: number, y: number, r: number, al = 1): void { if (al <= 0) return; const q = c.c; q.save(); q.globalAlpha = al; q.beginPath(); q.arc(x, y, r, 0, 6.2832); q.fillStyle = c.rang('taxta'); q.fill(); q.strokeStyle = c.rang('ink'); q.lineWidth = 1.2; q.stroke(); q.beginPath(); q.arc(x, y, r * .68, 0, 6.2832); q.lineWidth = .6; q.stroke(); const d = r * .36; q.beginPath(); q.moveTo(x - d / TG * 1.1, y + d); q.lineTo(x + d / TG * 1.1, y - d); q.lineWidth = Math.max(1.3, r * .24); q.stroke(); q.restore(); }
/** Bitta chizma ichidagi darcha: oʻz kamerasi va kesimi bilan */
export function darcha(c: Chizgi, x: number, y: number, w: number, h: number, f: (ox: number, oy: number) => void, o: { al?: number; ram?: number } = {}): void { const q = c.c; q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); if (o.al !== undefined) q.globalAlpha = o.al; f((x + w / 2) / c.W, (y + h / 2) / c.H); q.restore(); if (o.ram !== 0) { q.beginPath(); q.rect(x, y, w, h); q.strokeStyle = c.rang('ink', o.ram ?? .28); q.lineWidth = .8; q.stroke(); } }
/** Qora lavhacha ichidagi yozuv (koʻrsatkich, holat) */
export function lavha(c: Chizgi, s: string, x: number, y: number, o: { fon?: Rang; rang?: Rang; w?: number; h?: number; px?: number; al?: number; chiziq?: boolean; o?: 'l' | 'c' | 'r' } = {}): number {
  const q = c.c, px = o.px ?? 10.5; q.save(); q.font = `600 ${px}px Archivo,"Golos Text",system-ui,sans-serif`; const w = o.w ?? q.measureText(s).width + 14, h = o.h ?? 20, X = o.o === 'c' ? x - w / 2 : o.o === 'r' ? x - w : x; q.globalAlpha = o.al ?? 1; q.beginPath(); q.roundRect(X, y, w, h, 6); q.fillStyle = c.rang(o.fon ?? 'ink'); q.fill(); if (o.chiziq) { q.strokeStyle = c.rang('ink', .28); q.lineWidth = .9; q.stroke(); } q.restore();
  c.yoz(s, X + w / 2, y + h / 2, { px, w: 600, rang: o.rang ?? 'qogoz', al: o.al }); return w;
}
export { c01, orq, ora, yum, ikki, TG };
