/** Yil tasmasi (qatorlar — daraxtlar, ustunlar — kunlar) va soat tasmasi (shu soatda hovlining qancha qismi uy soyasida) */
import { h } from '../../ui/dom';
import { getLang, tr } from '../../i18n';
import { isDark } from '../../ui/theme';
import { yur } from '../../ui/telefon/qism';
import { barmoq, tebran } from '../../ui/telefon/barmoq';
import { chek, kunChiq, kunRaqam, soatY, tasmaRang, uySoya, type Mdl } from './model';

export const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
/** «22 марта»: tilning oʻz yozilishi; brauzer u tilni bilmasa («M03 22») — kun va oy nomi */
export const kunOy = (l: string, m: number, k: number, qisqa = false): string => { const s = new Date(2026, m, k).toLocaleDateString(l, { day: 'numeric', month: qisqa ? 'short' : 'long' }); return /M\d\d/.test(s) ? `${k} ${qisqa ? tr(OYLAR[m]).slice(0, 3) : tr(OYLAR[m])}` : s; };
export function sana(o: number): string { o = chek(o, 0, 11.99); const m = Math.floor(o); const k = chek(Math.round((o - m) * 30) + 1, 1, 30), l = getLang(); return l === 'uz' ? `${k}-${OYLAR[m]}` : kunOy(l, m, Math.min(k, m === 1 ? 28 : 30)); }
export interface Tasma { el: HTMLElement; qoy(v: number): void; bor(v: number, ms?: number): void; boya(): void; v(): number }
interface TO { nom: string; id: string; a: number; b: number; v: number; matn(v: number): string; belgi: HTMLElement; boya(c: CanvasRenderingContext2D, cv: HTMLCanvasElement): void; ozgar(v: number, oxirgi: boolean): void; siljidi?(v: number): void; bal?: number }
function tasmaAsos(o: TO): Tasma {
  const cv = h('canvas') as HTMLCanvasElement, nn = h('i', { class: 'bgn' }), el = h('div', { class: 'bgt', id: o.id, role: 'slider', tabindex: 0, 'aria-label': o.nom, 'aria-valuemin': o.a, 'aria-valuemax': o.b, style: o.bal ? `--bt:${o.bal}px` : '' }, h('div', { class: 'bgtc' }, cv, nn), o.belgi), c = cv.getContext('2d')!; let v = o.v, om = 0, tox = (): void => undefined;
  const qoy = (x: number, jim = false): void => { v = chek(x, o.a, o.b); nn.style.left = `${(v - o.a) / (o.b - o.a) * 100}%`; o.siljidi?.(v); el.setAttribute('aria-valuenow', v.toFixed(2)); el.setAttribute('aria-valuetext', o.matn(v)); if (!jim) o.ozgar(v, false); };
  const bor = (x: number, ms = 420): void => { tox(); const a = v; tox = yur(ms, t => qoy(a + (x - a) * t), () => o.ozgar(v, true)); }, dan = (x: number): number => o.a + x / (el.offsetWidth || 1) * (o.b - o.a), boya = (): void => o.boya(c, cv);
  el.addEventListener('pointerdown', e => e.stopPropagation());
  barmoq(el, { bos: () => tox(), sur: (_, __, p) => { qoy(dan(p.x)); if (Math.floor(v) !== om) { om = Math.floor(v); tebran(4); } }, qoy: (_, __, s) => { if (s) o.ozgar(v, true); }, teg: p => bor(dan(p.x), 520) });
  el.addEventListener('keydown', e => { const d = ({ ArrowRight: .25, ArrowLeft: -.25, PageUp: 1, PageDown: -1 } as Record<string, number>)[e.key]; if (d) { e.preventDefault(); bor(v + d, 160); } });
  boya(); qoy(v, true); return { el, qoy: x => { tox(); qoy(x, true); }, bor, boya, v: () => v };
}
export function yilTasma(o: { M(): Mdl; qator(): { t: number; a: number }[]; v: number; id: string; nom: string; bal?: number; ozgar(v: number, oxirgi: boolean): void }): Tasma {
  const oyl = h('div', { class: 'bgo' }, ...OYLAR.map(m => h('span', {}, tr(m)[0].toUpperCase())));
  return tasmaAsos({ ...o, a: 0, b: 11.99, matn: sana, belgi: oyl, siljidi: v => [...oyl.children].forEach((e, i) => e.classList.toggle('shu', i === Math.floor(v))),
    boya: (c, cv) => { const Q = o.qator(), N = 366, n = Math.max(1, Q.length), tun = isDark(), I = c.createImageData(N, n), kesh: Record<number, number[][]> = {}, M = o.M(); cv.width = N; cv.height = n; Q.forEach((q, y) => { const R = kesh[q.t] ??= Array.from({ length: N }, (_, x) => tasmaRang(M.tur[q.t], x / 30.5, tun)); for (let i = 0; i < N; i++) { const p = (y * N + i) * 4; I.data[p] = R[i][0]; I.data[p + 1] = R[i][1]; I.data[p + 2] = R[i][2]; I.data[p + 3] = 255 * q.a; } }); c.putImageData(I, 0, 0); } });
}
export function soatTasma(o: { M(): Mdl; kun(): number; v: number; id: string; ozgar(v: number, oxirgi: boolean): void }): Tasma {
  const A = 5, B = 20, yz = h('div', { class: 'bgo sot' }, ...[6, 8, 10, 12, 14, 16, 18].map(x => h('span', { style: `left:${(x - A) / (B - A) * 100}%` }, `${x}:00`))), US: Record<number, number[]> = {};
  const egri = (kun: number): number[] => US[kun] ??= (() => { const K = kunChiq(kun), E: number[] = []; for (let t = A; t <= B + .01; t += .5) E.push(t < K[0] || t > K[1] ? 1 : uySoya(o.M(), t, kun)); return E; })();
  return tasmaAsos({ ...o, nom: tr('Soat'), a: A, b: B, matn: soatY, belgi: yz, boya: (c, cv) => { const E = egri(o.kun()), W = cv.width = 600, H = cv.height = 96, tun = isDark(); c.fillStyle = tun ? '#6b5426' : '#f6dc93'; c.fillRect(0, 0, W, H); c.fillStyle = tun ? '#1d1d1f' : '#8d958c'; c.beginPath(); c.moveTo(0, 0); E.forEach((e, i) => c.lineTo(i / (E.length - 1) * W, H * e)); c.lineTo(W, 0); c.fill(); } });
}
export { kunRaqam };
