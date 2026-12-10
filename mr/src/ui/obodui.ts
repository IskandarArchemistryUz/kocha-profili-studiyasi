/**
 * 10.12 (egasi «ok», maket «Obodonlashtirish smetasi — soddalashtirilgan panel»): 11-qadamda obodonlashtirish — bitta blok.
 * Tepada jami, oraliq, 1 m² ga va qurilishdagi ulushi (odatiy 1,5–2 % bilan); rangli chiziq va 4 guruh. Guruh bosilsa — bandlari,
 * band bosilsa — toʻliq nomi, manbasi va «oʻz narxingiz» (oldin narx kitobida 9 ta maydon doim ochiq edi). TIK rejimida — faqat tepa qismi.
 * Ochiq guruh va band — shu sahifa holati (panel qayta chizilganda saqlanadi).
 */
import './obod.css';
import { h, fmt } from './dom';
import { tr, tf } from '../i18n';
import { OBOD_NORM, OBOD_SHORT, type ObodGid, type ObodGroup, type ObodSum } from '../core/obod';
import type { CostLine, CostSet, SecId, Tri } from '../core/cost';

type Cur = 'uzs' | 'usd';
export interface ObodUiIn {
  ob: ObodSum; rng: (t: Tri, c: Cur) => string; one: (v: number, c: Cur) => string;
  /** xorijda dollar kursi (narx dollarda kiritiladi), Oʻzbekistonda 0 */
  xr: number; today: string; mut: (fn: (c: CostSet) => void) => void;
  /** 4-qadamga (grunt qalinligi) */
  goSoil?: () => void;
}
let sel: ObodGid | null = null, item: string | null = null;

const monthYear = (at: string): string => { const [y, m] = at.split('-'); return m ? `${m}.${y}` : y; };
const pct = (v: number) => `${fmt(v * 100, v > 0 && v < 0.1 ? 1 : 0)} %`;

function top(I: ObodUiIn, mini = false): (HTMLElement | string)[] {
  const { ob, rng, one } = I, s = ob.share, low = s != null && s < OBOD_NORM.lo, at = (v: number) => `${Math.min(100, Math.max(0, v / OBOD_NORM.max * 100))}%`;
  const scale = (v: number) => `${fmt(v * 100, v * 100 % 1 ? 1 : 0)} %`;
  return [
    h('div', { class: 'obod-hd' }, h('span', { class: 'obod-t' }, tr('Obodonlashtirish')), h('b', { class: 'num', id: 'obodSum' }, ob.sum.hi > 0 ? one(ob.sum.mid, 'uzs') : '—')),
    mini ? '' : h('div', { class: 'obod-sub' }, h('span', {}, tf('oraliq ${r}', { r: rng(ob.sum, 'uzs') })), ob.perM2 ? h('span', { id: 'obodM2' }, `${tr('1 m² yalpi maydonga')} ${one(ob.perM2.mid, 'uzs')}`) : ''),
    s == null ? '' : h('div', { class: 'obod-share', id: 'obodShare', 'data-share': String(Math.round(s * 10000) / 100), 'data-low': String(low),
      title: tr('Odatiy ulush — qoʻshni bozor maʼlumoti (Q): obodonlashtirish qurilish byudjetining 2–3 % i, yoʻllarsiz 1,5–2 %. Asos — smeta boʻlimlari, koʻchirish va loyiha, nazorat, sotuv xarajatlarisiz.') },
      h('div', { class: 'obod-row' }, h('span', {}, tr('Qurilish xarajatidan ulushi')), h('b', { class: `num${low ? ' low' : ''}` }, pct(s))),
      h('div', { class: 'obod-gauge', role: 'img', 'aria-label': `${tr('Qurilish xarajatidan ulushi')} ${pct(s)} · ${tf('odatda ${a}–${b}', { a: scale(OBOD_NORM.lo).replace(' %', ''), b: scale(OBOD_NORM.hi) })}` },
        h('i', { class: 'band', style: `left:${at(OBOD_NORM.lo)};width:calc(${at(OBOD_NORM.hi)} - ${at(OBOD_NORM.lo)})` }), h('i', { class: `mark${low ? ' low' : ''}`, style: `left:${at(s)}` })),
      h('div', { class: 'obod-scale' }, h('span', {}, '0'), h('span', {}, tf('odatda ${a}–${b}', { a: scale(OBOD_NORM.lo).replace(' %', ''), b: scale(OBOD_NORM.hi) })), h('span', {}, scale(OBOD_NORM.max)))),
    h('div', { class: 'obod-bar', 'aria-hidden': 'true' }, ...I.ob.groups.filter(g => g.sum.mid > 0).map(g =>
      h('i', { 'data-g': g.id, class: sel && sel !== g.id ? 'dim' : '', style: `flex:${g.share} 1 0;background:${g.color}`, title: `${tr(g.n)} · ${pct(g.share)}` }))),
  ];
}

function itemRow(I: ObodUiIn, l: CostLine, redraw: (focus?: string) => void): HTMLElement {
  const open = item === l.k, cu: Cur = 'uzs', soil = l.k === 'inshoot_grunt' && I.ob.soil != null ? `, ${fmt(I.ob.soil, 1)} m` : '';
  const nm = OBOD_SHORT[l.k] ? `${tr(OBOD_SHORT[l.k])}${soil}` : tr(l.n);
  const num = (ev: Event) => parseFloat((ev.target as HTMLInputElement).value.replace(',', '.'));
  return h('div', { class: 'obod-it', 'data-k': l.k, 'data-un': String(!l.sum) },
    h('button', { class: 'obod-ib', 'data-item': l.k, 'aria-expanded': String(open), onclick: () => { item = open ? null : l.k; redraw(`[data-item="${l.k}"]`); } },
      h('span', { class: 'obod-row' }, h('span', { class: 'obod-in' }, nm, l.stale ? h('span', { class: 'obod-stale', 'data-stale': l.k, title: `${tr('eskirgan')} · ${monthYear(l.at)} — ${tr('Narx 6 oydan eski — yangilang yoki oʻzingiznikini kiriting')}` }, ' ●') : ''),
        h('b', { class: 'num' }, l.sum ? I.one(l.sum.mid, cu) : '—')),
      h('span', { class: 'obod-calc' }, `${fmt(l.q, l.q < 100 ? 1 : 0)} ${tr(l.u)} × ${l.p ? I.rng(l.p, cu) : tr('narx yoʻq')}`)),
    open ? h('div', { class: 'obod-det', id: `obodDet-${l.k}` },
      h('span', {}, tr(l.n)),
      l.ref ? h('span', { class: 'obod-src', 'data-notr': '' }, `${l.ref} · ${l.at}`) : '',
      l.stale ? h('span', { class: 'chip warn', style: 'align-self:flex-start' }, `${tr('eskirgan')} · ${monthYear(l.at)}`) : '',
      h('label', { class: 'obod-own' }, h('span', {}, tr(I.xr ? 'oʻz narxingiz, $' : 'oʻz narxingiz, soʻm')),
        h('input', { type: 'number', class: 'input', id: `costP-${l.k}`, 'data-k': l.k, min: '0', step: 'any', placeholder: I.xr ? '$' : `${tr('soʻm')}/${tr(l.u)}`,
          value: l.user && l.p ? String(I.xr ? Math.round(l.p.mid / I.xr * 100) / 100 : l.p.mid) : '',
          onchange: (ev: Event) => { const v = num(ev); I.mut(c => { c.prices = { ...(c.prices ?? {}) }; if (v >= 0) c.prices[l.k] = { mid: I.xr ? v * I.xr : v, at: I.today }; else delete c.prices[l.k]; }); } }))) : '');
}

function groupRow(I: ObodUiIn, g: ObodGroup, redraw: (focus?: string) => void): HTMLElement {
  const open = sel === g.id, dim = !!sel && !open;
  return h('div', { class: `obod-g${open ? ' open' : ''}`, 'data-g': g.id },
    h('button', { class: 'obod-gb', 'data-grp': g.id, 'aria-expanded': String(open), onclick: () => { sel = open ? null : g.id; item = null; redraw(`[data-grp="${g.id}"]`); } },
      h('i', { class: `obod-dot${dim ? ' dim' : ''}`, style: `background:${g.color}`, 'aria-hidden': 'true' }),
      h('span', { class: 'obod-gn' }, h('span', {}, tr(g.n)), h('span', { class: 'obod-gs' }, g.un ? tf('${n} band narxsiz', { n: g.un }) : tr(g.sub))),
      h('span', { class: 'obod-gv' }, h('b', { class: 'num' }, g.sum.hi > 0 ? I.one(g.sum.mid, 'uzs') : '—'), h('span', {}, pct(g.share)))),
    open ? h('div', { class: 'obod-items' }, ...g.lines.map(l => itemRow(I, l, redraw)),
      g.id === 'ug' && I.goSoil && I.ob.soil != null ? h('button', { class: 'obod-go', id: 'obodSoilGo', onclick: () => I.goSoil!() }, `${tf('Grunt qalinligi — 4-qadamda (${s} m)', { s: fmt(I.ob.soil, 1) })} ›`) : '') : '');
}

/** «Batafsil hisob»: toʻliq blok (guruhlar va bandlar bilan) */
export function obodBlock(I: ObodUiIn): HTMLElement {
  if (sel && !I.ob.groups.some(g => g.id === sel)) { sel = null; item = null; }
  const build = (): HTMLElement => h('section', { class: 'obod', id: 'costSec-obod', 'aria-label': tr('Obodonlashtirish') }, ...top(I),
    h('div', { class: 'obod-gl' }, ...I.ob.groups.map(g => groupRow(I, g, redraw))));
  let el = build();
  function redraw(focus?: string): void { const n = build(); el.replaceWith(n); el = n; if (focus) (n.querySelector(focus) as HTMLElement | null)?.focus(); }
  return el;
}

/** TIK: faqat tepa qismi — jami, ulush va guruhlar chizigʻi (izoh bilan) */
export function obodMini(I: ObodUiIn): HTMLElement {
  return h('section', { class: 'obod mini', id: 'tiaObod', 'aria-label': tr('Obodonlashtirish') }, ...top(I, true),
    h('div', { class: 'obod-leg' }, ...I.ob.groups.filter(g => g.sum.mid > 0).map(g => h('span', { 'data-g': g.id }, h('i', { style: `background:${g.color}`, 'aria-hidden': 'true' }), `${tr(g.n)} ${pct(g.share)}`))));
}

/** boʻlimlar roʻyxati: obodonlashtirish qatori oʻrniga blok (roʻyxat ikkiga boʻlinadi) */
export function secsWithObod<S extends { id: SecId }>(secs: S[], row: (x: S) => HTMLElement, card: HTMLElement | null): HTMLElement[] {
  const i = card ? secs.findIndex(x => x.id === 'obod') : -1;
  if (i < 0) return [h('div', { class: 'group', id: 'costSecs' }, ...secs.map(row))];
  const a = secs.slice(0, i), b = secs.slice(i + 1);
  return [a.length ? h('div', { class: 'group', id: 'costSecs' }, ...a.map(row)) : '', card!, b.length ? h('div', { class: 'group', id: a.length ? 'costSecs2' : 'costSecs' }, ...b.map(row)) : '']
    .filter((x): x is HTMLElement => typeof x !== 'string');
}
