/** Telefon va planshetga umumiy roʻyxatlar: meʼyor bandlari, tayyor kesimlar, qoʻshiladigan zona turlari, yer osti tarmoqlari. */
import { h, svgIcon, toast } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { IK as IK0 } from '../../ui/telefon/qism';
import { tebran } from '../../ui/telefon/barmoq';
import { TUR, kichik, son, tus, yol, type Zona } from './chizma';
import type { Band, Guruh, Kesim, KsZona, Yadro } from './yadro';

export const IK = {
  ...IK0,
  qatlam: '<path d="M4 6h16M4 12h16M4 18h16"/><path d="M8 4v4M15 10v4M10 16v4"/>', kesim: '<path d="M3 18h18M5 18v-4h3v4M16 18V8h3v10M12 18v-6M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/>', andoza: '<path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z"/>',
  orqaga: '<path d="M9 7 4.5 11.5 9 16M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-3"/>', ochir: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', juft: '<path d="M12 4v16M8.5 8 4.5 12l4 4M15.5 8l4 4-4 4"/>', diqqat: '<path d="M12 4l9 16H3zM12 10v4M12 17v.5"/>',
  suv: '<path d="M3 7h18M6 7v4a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v3M6 11h0M18 17h0"/>', ulash: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6 11.5v7.5h12v-7.5"/>', uslub: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M12 8h6.9M12 12h8M12 16h6.9"/>',
};
export const zonaIk = (t: string): SVGSVGElement => svgIcon(`<path d="${TUR[t].ic}"/>`);
export const zonalar = (E: KsZona[]): Zona[] => E.map((e, i) => ({ id: i + 1, t: e[0], w: e[1], o: e[2] ?? {} }));
export const eniJami = (E: KsZona[]): number => Math.round(E.reduce((a, e) => a + e[1], 0) * 100) / 100;

/** koʻcha enining boʻlinishi: piyoda, yashil, velo, transport (ulush) */
export function ulush(E: Zona[]): { k: string; n: string; c: string; u: number }[] {
  const j = E.reduce((a, e) => a + e.w, 0) || 1, k = (t: string): string => (yol(t) ? 'yol' : t === 'velo' ? 'velo' : t === 'yash' || t === 'med' || t === 'ariq' || t === 'kanal' ? 'yash' : 'piy');
  return [['piy', 'Piyoda', '#d8d0bf'], ['yash', 'Yashil', '#a9c795'], ['velo', 'Velo', '#d98a78'], ['yol', 'Transport', '#aeb0b8']].map(([q, n, c]) => ({ k: q, n: tr(n), c, u: E.reduce((a, e) => a + (k(e.t) === q ? e.w : 0), 0) / j })).filter(q => q.u > 0);
}
const TARTIB = { bad: 0, warn: 1, ok: 2 }, BELGI = { bad: IK.yop, warn: IK.diqqat, ok: IK.ok };
/** bitta band: bosilsa — zonasi ochiladi; buzilgan va tuzatsa boʻladigan bandda «Tuzatish» */
export function bandQator(K: Yadro, c: Band, zonaga: ((id: number) => void) | null): HTMLElement {
  const f = K.tuzatma(c), z = K.zonaniTopish(c.n), och = zonaga && z ? () => zonaga(z.id) : null;
  return h('div', { class: 'tel-qt mq', 'data-st': c.st, ...(och ? { role: 'button', tabindex: 0, onclick: och, onkeydown: (e: Event) => { if ((e as KeyboardEvent).key === 'Enter' && e.target === e.currentTarget) och(); } } : {}) }, h('span', { class: `mb ${c.st}` }, svgIcon(BELGI[c.st])), h('span', { class: 'm' }, h('b', {}, tr(c.n)), h('small', {}, tr(c.src))),
    f ? h('button', { type: 'button', class: 'tel-tg', 'data-tuzat': '', onclick: (e: Event) => { e.stopPropagation(); f(); tebran(12); toast(tr('Tuzatildi')); } }, tr('Tuzatish')) : h('span', { class: `o${c.st === 'bad' ? ' fail' : c.st === 'warn' ? ' review' : ''}` }, tr(c.v)));
}
/** koʻcha toifasi (ShNQ) va turi (Dizayn-kod): bandlar chegarasi shu ikkisidan */
export function toifaTanlov(K: Yadro): HTMLElement[] {
  const s = K.S(), q = (l: { k: string; n: string; t: string }[], a: string, d: 'sk' | 'uk', nom: string): HTMLElement => { const el = h('div', { class: 'chtp', role: 'group', 'aria-label': nom }, ...l.map(x => h('button', { type: 'button', class: 'chcp', [`data-${d}`]: x.k, 'aria-pressed': String(x.k === a), title: tr(x.t), onclick: () => K.toifa({ [d]: x.k }) }, tr(x.n)))); requestAnimationFrame(() => { const b = el.querySelector<HTMLElement>('[aria-pressed=true]'); if (b) el.scrollLeft = b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2; }); return el; };
  const T = K.toifalar(), U = K.kochaTurlari(); return [q(T, s.sk, 'sk', tr('ShNQ toifasi')), q(U, s.uk, 'uk', tr('Dizayn-kod turi')), h('p', { class: 'tel-nt' }, [T.find(x => x.k === s.sk)?.t, U.find(x => x.k === s.uk)?.t].filter((x): x is string => !!x).map(x => tr(x)).join('. '))];
}
export const bandRoyxat = (K: Yadro, zonaga: (id: number) => void): HTMLElement[] => K.bandlar().sort((a, b) => TARTIB[a.st] - TARTIB[b.st]).map(c => bandQator(K, c, zonaga));

/** guruhlar qatori va shu guruhdagi kesimlar, hammasi bitta masshtabda */
export function kesimlar(K: Yadro, w: number, g: string | null, almash: (g: string) => void, tanlandi: () => void): HTMLElement[] {
  const G = K.guruhlar(), s = K.S(), shu = G.find(q => q.id === g) ?? G.find(q => q.roy.some(k => K.tanlangan(q.id, k))) ?? G[0];
  const qator = h('div', { class: 'chtp', role: 'group', 'aria-label': tr('Tayyor kesimlar') }, ...G.map(q => h('button', { type: 'button', class: 'chcp', 'data-g': q.id, 'aria-pressed': String(q === shu), onclick: () => almash(q.id) }, tr(q.n)))); void s;
  requestAnimationFrame(() => { const b = qator.querySelector<HTMLElement>('[aria-pressed=true]'); if (b) qator.scrollLeft = b.offsetLeft - (qator.clientWidth - b.offsetWidth) / 2; });
  return [qator, kesimRoyxat(K, shu, w, tanlandi)];
}
export function kesimRoyxat(K: Yadro, G: Guruh, w: number, tanlandi: () => void): HTMLElement {
  const k = Math.min(9, w / Math.max(1, ...G.roy.map(q => eniJami(q[2])))), b = Math.max(34, 4.3 * k + 16);
  return h('div', { class: 'kand' }, ...G.roy.map((q: Kesim) => h('button', { type: 'button', 'aria-current': String(K.tanlangan(G.id, q)), onclick: () => { K.kesimOl(G.id, q); tebran(8); tanlandi(); } }, kichik(zonalar(q[2]), k, w, b), h('span', {}, h('b', {}, tr(q[0])), q[7] && q[7] > 1 ? h('small', {}, tf('${n} ta koʻcha', { n: q[7] })) : null, h('em', {}, `${son(eniJami(q[2]))} m`)))));
}
/** «Nima qoʻshamiz?»: 12 tur */
export const turlar = (tanla: (t: string) => void): HTMLElement => h('div', { class: 'ztur' }, ...Object.keys(TUR).map(t => h('button', { type: 'button', 'data-tur': t, onclick: () => tanla(t) }, h('i', { style: `background:${tus(TUR[t].c)}` }, zonaIk(t)), tr(TUR[t].s))));
export const quvurRoy = (K: Yadro): HTMLElement | null => { const l = K.quvurlar(); return l.length ? h('div', { class: 'trm' }, ...l.map(q => h('div', {}, h('i', { style: `border-color:${tus(q.c)}` }), h('span', {}, tr(q.n)), h('b', {}, `−${son(q.d)} m`)))) : null; };
