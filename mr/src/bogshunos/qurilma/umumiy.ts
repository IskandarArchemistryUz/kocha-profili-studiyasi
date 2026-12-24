/** Bogʻshunos telefon va planshet ekranlarining umumiy boʻlaklari: belgilar, vinoska, tur kartasi, ekish chizigʻi, kamchilik qatori */
import { h, svgIcon, toast } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { IK as IK0 } from '../../ui/telefon/qism';
import { NET } from '../nets';
import { css, eng, sanoq, type Burchak, type Dar, type Mdl, type Tur } from './model';
import { fmt, kichik, type Ust } from './chizma';
import type { Kam, Yadro } from './yadro';
import type { Xarita } from './xarita';

export const IK = {
  ...IK0,
  gul: '<circle cx="12" cy="9" r="2.2"/><path d="M12 6.8a2.6 2.6 0 1 1 2.1 3.4 2.6 2.6 0 1 1-4.2 0A2.6 2.6 0 1 1 12 6.8zM12 13v8M12 19c0-2.4 1.6-4 4.4-4"/>', daraxt: '<path d="M12 21v-7M12 14a5.6 5.6 0 1 0 0-11.2A5.6 5.6 0 0 0 12 14zM12 11.4 9.4 9M12 9.4l2.2-2.2"/>',
  kurak: '<path d="M15.5 3.5l5 5M18 6l-7.4 7.4M8.4 10.6l5 5-2 3.4c-1.8 1.6-5.6 2-7.4 1-1-1.8-.6-5.6 1-7.4z"/>', almash: '<path d="M4 8h13M13.5 4.5 17 8l-3.5 3.5M20 16H7M10.5 12.5 7 16l3.5 3.5"/>', orqaga: '<path d="M9 7 4.5 11.5 9 16M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-3"/>', diqqat: '<path d="M12 4l9 16H3zM12 10v4M12 17v.5"/>',
  ulash: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6 11.5v7.5h12v-7.5"/>', kesim: '<path d="M3 18h18M6 18v-7h5v7M16 18v-5M16 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/>', ochir: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', qalam: '<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>', suv: '<path d="M12 3.5c3.6 4.4 5.5 7.4 5.5 10a5.5 5.5 0 0 1-11 0c0-2.6 1.9-5.6 5.5-10z"/>', qoshni: '<path d="M4 20V9l5-3v14M9 20V4l7 4v12M16 20v-9h4v9M3 20h18"/>',
  barmoq: '<path d="M9 11V5.5a1.6 1.6 0 0 1 3.2 0V11M12.2 10V8.6a1.6 1.6 0 0 1 3.2 0V11M15.4 10.6a1.6 1.6 0 0 1 3.1.6V15a6 6 0 0 1-6 6c-2.6 0-4-1-5.2-3.2L4.7 13a1.6 1.6 0 0 1 2.7-1.7L9 13.4"/>',
};
/** daraxt kartasidan daraxtgacha ingichka chiziq */
export interface Vinoska { bogla(dan: () => [number, number], ga: () => [number, number]): void; uz(): void; chiz(): void }
export function vinoska(ota: HTMLElement): Vinoska {
  const s = svgIcon('<path/><circle r="3.4"/>') as unknown as SVGSVGElement, p = s.querySelector('path')!, c = s.querySelector('circle')!; s.setAttribute('class', 'vin'); s.removeAttribute('viewBox'); ota.append(s); let F: [() => [number, number], () => [number, number]] | null = null;
  const chiz = (): void => { s.style.display = F ? '' : 'none'; if (!F) return; const [x, y] = F[0](), [u, v] = F[1](); p.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}`); c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); };
  chiz(); return { bogla: (a, b) => { F = [a, b]; chiz(); }, uz: () => { F = null; chiz(); }, chiz };
}
export const tugma = (t: string, fn: () => void, o: { ik?: string; q?: boolean; id?: string } = {}): HTMLButtonElement => h('button', { type: 'button', class: `tel-tg${o.q ? ' q' : ''}`, ...(o.id ? { id: o.id } : {}), onclick: fn }, o.ik ? svgIcon(o.ik) : null, t) as HTMLButtonElement;
export const ahvol = (M: Mdl, oy: number): string => { const s = sanoq(M, oy); return s.gul ? tf('${n} daraxt gullagan', { n: s.gul }) : s.kuz ? tf('${n} daraxt kuz rangida', { n: s.kuz }) : s.yap > 5 ? tf('${n} daraxt yaproqsiz', { n: s.yap }) : tr('Hammasi yashil'); };
export const xossa = (T: Tur): HTMLElement => h('div', { class: 'bgys' }, ...[T.oz ? 'Mahalliy' : '', T.suv ? 'Koʻp suv ichadi' : 'Kam suv ichadi', T.e ? 'Doim yashil' : ''].filter(Boolean).map(s => h('span', { class: 'bgy' }, tr(s))));
export function turlar(M: Mdl): { T: Tur; n: number }[] { const n = new Map<number, number>(); for (const t of M.dar) n.set(t.t, (n.get(t.t) ?? 0) + 1); return [...n].map(([i, k]) => ({ T: M.tur[i], n: k })).sort((a, b) => b.n - a.n); }
export const SUZGICH: [string, string, (T: Tur) => boolean][] = [['ham', 'Hammasi', () => true], ['gul', 'Gullaydi', T => T.f.length > 0], ['oz', 'Mahalliy', T => T.oz], ['suv', 'Kam suv', T => !T.suv], ['mev', 'Mevali', T => T.m.length > 0], ['yash', 'Doim yashil', T => T.e]];
export const turQator = (M: Mdl, r: { T: Tur; n: number }, fn: () => void): HTMLElement => h('button', { type: 'button', class: 'tel-qt', 'data-tur': r.T.l, onclick: fn }, kichik(M, r.T.i, 46, eng(r.T)), h('span', { class: 'm' }, h('b', {}, r.T.n), h('small', {}, r.T.l)), h('span', { class: 'o' }, tf('${n} ta', { n: r.n })));
export function kamQator(k: Kam, fn: () => void): HTMLElement { const uzun = k.o.length > 14; return h('button', { type: 'button', class: 'tel-qt', 'data-kam': k.id, onclick: fn }, h('i', { class: `chh ${k.og ? 'og' : 'yoq'}` }, svgIcon(IK.diqqat)), h('span', { class: 'm' }, h('b', {}, k.n), uzun ? h('small', {}, k.o) : null), uzun ? null : h('span', { class: 'o' }, k.o)); }
export const joyQator = (j: { n: string; o: string; m: string }): HTMLElement => { const uzun = j.o.length > 14; return h('div', { class: 'tel-qt' }, h('i', { class: 'chh' }, svgIcon(IK.ok)), h('span', { class: 'm' }, h('b', {}, j.n), uzun ? h('small', {}, j.o) : null), uzun ? null : h('span', { class: 'o' }, j.o)); };
/** kamchilik joyi chizmada: daraxtlari, trassasi yoki maydonchasi ajraladi */
export function kamKorsat(X: Xarita, k: Kam | null): void { const S = X.S, D = k?.d ? new Set(k.d.map(t => t.i)) : null; S.tur = D ? t => D.has(t.i) : null; S.tarmK = k?.net && k.net !== 'chiroq' ? new Set([k.net]) : null; S.tarm = k?.net && k.net !== 'chiroq' ? 1 : 0; S.chiroq = k?.net === 'chiroq' ? 1 : 0; S.zona = k?.zona ?? null; X.chiz(); }
export const chegara = (D: { x: number; y: number }[], q = 9): number[] => [Math.min(...D.map(t => t.x)) - q, Math.min(...D.map(t => t.y)) - q, Math.max(...D.map(t => t.x)) + q, Math.max(...D.map(t => t.y)) + q];
/** ekish: ikki bino burchagidan ruletka bilan oʻlchanadigan masofalar */
export const olchovUsti = (E: () => { t: Dar; B: Burchak[] } | null): Ust => (c, s, col) => {
  const e = E(); if (!e || s.S.el < 80) return; const x = s.X(e.t.x, e.t.y), y = s.Y(e.t.x, e.t.y); c.textAlign = 'center'; c.textBaseline = 'middle';
  e.B.forEach((b, i) => {
    const u = s.X(b.x, b.y), v = s.Y(b.x, b.y), L = Math.hypot(x - u, y - v) || 1, r = Math.max(4, .8 * s.k()) + 2, x1 = x - (x - u) / L * r, y1 = y - (y - v) / L * r; c.strokeStyle = css(col.ink); c.lineWidth = 1.4; c.beginPath(); c.moveTo(u, v); c.lineTo(x1, y1); c.stroke(); c.lineWidth = 2; for (const [a, q] of [[u, v], [x1, y1]]) { c.beginPath(); c.moveTo(a - 3.4, q + 5.6); c.lineTo(a + 3.4, q - 5.6); c.stroke(); }
    const m = `${fmt(b.d, 2)} m`; c.font = '700 15px Archivo,Arial'; const w = c.measureText(m).width, mx = (u + x1) / 2, my = (v + y1) / 2; c.fillStyle = css(col.yol); c.beginPath(); c.roundRect(mx - w / 2 - 7, my - 13, w + 14, 26, 8); c.fill(); c.strokeStyle = css(col.ink, .4); c.lineWidth = 1; c.stroke(); c.fillStyle = css(col.ink); c.fillText(m, mx, my + 1);
    c.beginPath(); c.arc(u, v, 11, 0, 6.2832); c.fillStyle = css(col.ink); c.fill(); c.fillStyle = css(col.yol); c.font = '700 13px Archivo,Arial'; c.fillText(i ? 'B' : 'A', u, v + 1);
  });
};
export const tarmoqNom = (k: Kam['net']): string => (k === 'chiroq' ? tr('Yoritish ustuni') : k ? tr(NET[k].n) : '');
/** hozirgi chizma oq fonda PNG boʻlib ulashiladi */
export async function rejaUlash(ota: HTMLElement, nom: string, kanvas = 'canvas.bgx', zaxira = 'bogshunos'): Promise<void> {
  const cv = ota.querySelector<HTMLCanvasElement>(kanvas); if (!cv) return; const b = await new Promise<Blob | null>(r => cv.toBlob(r, 'image/png')); if (!b) { toast(tr('PNG yaratilmadi')); return; } const f = new File([b], `${nom.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '') || zaxira}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/** hovli va variant tanlash (ikkala ekranda bitta) */
export function hovliTanlov(K: Yadro, yop: () => void): HTMLElement[] {
  const H = K.H, V = H.V(), L = H.hovlilar();
  return ([V ? h('div', { class: 'tel-sr' }, h('h2', {}, tr('Variant'))) : null, V ? h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Variant') }, ...(['A', 'B', 'C'] as const).filter(k => V[k]).map(k => h('button', { type: 'button', 'data-var': k, 'aria-pressed': String(H.tanlangan() === k), onclick: () => { yop(); H.variant(k); } }, tr(V[k].name)))) : null,
    L.length ? h('div', { class: 'tel-sr' }, h('h2', {}, tr('Hovlilar'))) : null, ...L.map(q => h('button', { type: 'button', class: 'tel-qt', 'data-hovli': q.c.id, 'aria-current': String(q.shu), onclick: () => { yop(); H.hovli(q.c); } }, h('span', { class: 'm' }, h('b', {}, q.nom)), h('span', { class: 'o' }, tf('${n} ga', { n: fmt(q.c.ha, 2) })), q.shu ? svgIcon(IK.ok) : null))] as (HTMLElement | null)[]).filter((x): x is HTMLElement => !!x);
}
