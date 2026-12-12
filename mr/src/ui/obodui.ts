/**
 * 10.12 (egasi «ok», maket «Obodonlashtirish smetasi — soddalashtirilgan panel»): 11-qadamda obodonlashtirish — bitta blok.
 * Tepada jami, oraliq, 1 m² ga va qurilishdagi ulushi (odatiy 1,5–2 % bilan); rangli chiziq va 4 guruh. Guruh bosilsa — bandlari,
 * band bosilsa — toʻliq nomi, manbasi va «oʻz narxingiz» (oldin narx kitobida 9 ta maydon doim ochiq edi). TIK rejimida — faqat tepa qismi.
 * Ochiq guruh va band — shu sahifa holati (panel qayta chizilganda saqlanadi).
 */
import './obod.css';
import { h, fmt } from './dom';
import { sw } from './controls';
import { tr, tf } from '../i18n';
import { OBOD_NORM, OBOD_SHORT, type ObodGid, type ObodGroup, type ObodSum } from '../core/obod';
import { SOCIAL_KEYS, type CostLine, type CostSec, type CostSet, type Estimate, type SecId, type SocialKey, type Tri } from '../core/cost';

type Cur = 'uzs' | 'usd';
/** smeta panelidan: formatlash, kurs va saqlash */
export interface CostUiIn {
  rng: (t: Tri, c: Cur) => string; one: (v: number, c: Cur) => string;
  /** xorijda dollar kursi (narx dollarda kiritiladi), Oʻzbekistonda 0 */
  xr: number; today: string; mut: (fn: (c: CostSet) => void) => void;
}
export interface ObodUiIn extends CostUiIn {
  ob: ObodSum;
  /** 4-qadamga (grunt qalinligi) */
  goSoil?: () => void;
  /** 11.12: tanlangan guruh (yoki null) — rejada boʻyash uchun; blok chizilganda ham chaqiriladi */
  onSel?: (g: ObodGroup | null) => void;
}
/** ochiq obod guruhi, ochiq boʻlim (obodsiz) va ochiq band — sahifa holati */
let sel: ObodGid | null = null, sec: SecId | null = null, item: string | null = null;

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

function itemRow(I: CostUiIn, l: CostLine, redraw: (focus?: string) => void, soilM: number | null = null): HTMLElement {
  const open = item === l.k, cu: Cur = 'uzs', soil = l.k === 'inshoot_grunt' && soilM != null ? `, ${fmt(soilM, 1)} m` : '';
  // qisqa nom: obod — oʻz roʻyxati; boshqalar — toʻliq nomning « — » gacha qismi (toʻliq nomi band ochilganda)
  const full = tr(l.n), nm = OBOD_SHORT[l.k] ? `${tr(OBOD_SHORT[l.k])}${soil}` : full.split(' — ')[0];
  const num = (ev: Event) => parseFloat((ev.target as HTMLInputElement).value.replace(',', '.'));
  return h('div', { class: 'obod-it', 'data-k': l.k, 'data-un': String(!l.sum) },
    h('button', { class: 'obod-ib', 'data-item': l.k, 'aria-expanded': String(open), onclick: () => { item = open ? null : l.k; redraw(`[data-item="${l.k}"]`); } },
      h('span', { class: 'obod-row' }, h('span', { class: 'obod-in' }, nm, l.stale ? h('span', { class: 'obod-stale', 'data-stale': l.k, title: `${tr('eskirgan')} · ${monthYear(l.at)} — ${tr('Narx 6 oydan eski — yangilang yoki oʻzingiznikini kiriting')}` }, ' ●') : ''),
        h('b', { class: 'num' }, l.sum ? I.one(l.sum.mid, cu) : '—')),
      h('span', { class: 'obod-calc' }, `${fmt(l.q, l.q < 100 ? 1 : 0)} ${tr(l.u)} × ${l.p ? I.rng(l.p, cu) : tr('narx yoʻq')}`)),
    open ? h('div', { class: 'obod-det', id: `costDet-${l.k}` },
      nm !== full ? h('span', {}, full) : '',
      l.ref ? h('span', { class: 'obod-src', 'data-notr': '' }, `${l.ref} · ${l.at}`) : '',
      l.stale ? h('span', { class: 'chip warn', style: 'align-self:flex-start' }, `${tr('eskirgan')} · ${monthYear(l.at)}`) : '',
      h('label', { class: 'obod-own' }, h('span', {}, tr(I.xr ? 'oʻz narxingiz, $' : 'oʻz narxingiz, soʻm')),
        h('input', { type: 'number', class: 'input', id: `costP-${l.k}`, 'data-k': l.k, min: '0', step: 'any', placeholder: I.xr ? '$' : tr(l.u).length <= 5 ? `${tr('soʻm')}/${tr(l.u)}` : tr('soʻm'),
          value: l.user && l.p ? String(I.xr ? Math.round(l.p.mid / I.xr * 100) / 100 : l.p.mid) : '',
          onchange: (ev: Event) => { const v = num(ev); I.mut(c => { c.prices = { ...(c.prices ?? {}) }; if (v >= 0) c.prices[l.k] = { mid: I.xr ? v * I.xr : v, at: I.today }; else delete c.prices[l.k]; }); } })),
      // ijtimoiy obyekt — kim toʻlaydi
      (SOCIAL_KEYS as string[]).includes(l.k) ? h('div', { class: 'obod-own' }, h('span', {}, tr('Byudjet hisobidan')),
        sw({ id: `costPay-${l.k}`, label: `${full} — ${tr('Byudjet hisobidan')}`, on: l.payer === 'byudjet', onchange: v => I.mut(c => { c.payer = { ...(c.payer ?? {}) }; if (v) c.payer[l.k as SocialKey] = 'byudjet'; else delete c.payer[l.k as SocialKey]; if (!Object.keys(c.payer).length) delete c.payer; }) })) : '') : '');
}

function groupRow(I: ObodUiIn, g: ObodGroup, redraw: (focus?: string) => void): HTMLElement {
  const open = sel === g.id, dim = !!sel && !open;
  return h('div', { class: `obod-g${open ? ' open' : ''}`, 'data-g': g.id, 'data-ks': g.lines.map(l => l.k).join(' '), 'data-unks': g.lines.filter(l => !l.sum).map(l => l.k).join(' ') },
    h('button', { class: 'obod-gb', 'data-grp': g.id, 'aria-expanded': String(open), onclick: () => { sel = open ? null : g.id; item = null; redraw(`[data-grp="${g.id}"]`); } },
      h('i', { class: `obod-dot${dim ? ' dim' : ''}`, style: `background:${g.color}`, 'aria-hidden': 'true' }),
      h('span', { class: 'obod-gn' }, h('span', {}, tr(g.n)), h('span', { class: 'obod-gs' }, g.un ? tf('${n} band narxsiz', { n: g.un }) : tr(g.sub))),
      h('span', { class: 'obod-gv' }, h('b', { class: 'num' }, g.sum.hi > 0 ? I.one(g.sum.mid, 'uzs') : '—'), h('span', {}, pct(g.share))),
      h('i', { class: 'csec-chev', 'aria-hidden': 'true' })),
    open ? h('div', { class: 'obod-items' }, ...g.lines.map(l => itemRow(I, l, redraw, I.ob.soil)),
      g.id === 'ug' && I.goSoil && I.ob.soil != null ? h('button', { class: 'obod-go', id: 'obodSoilGo', onclick: () => I.goSoil!() }, `${tf('Grunt qalinligi — 4-qadamda (${s} m)', { s: fmt(I.ob.soil, 1) })} ›`) : '') : '');
}

/** «Batafsil hisob»: toʻliq blok (guruhlar va bandlar bilan) */
export function obodBlock(I: ObodUiIn): HTMLElement {
  if (sel && !I.ob.groups.some(g => g.id === sel)) { sel = null; item = null; }
  const build = (): HTMLElement => h('section', { class: 'obod', id: 'costSec-obod', 'aria-label': tr('Obodonlashtirish') }, ...top(I),
    h('div', { class: 'obod-gl' }, ...I.ob.groups.map(g => groupRow(I, g, redraw))));
  const pick = () => I.onSel?.(I.ob.groups.find(g => g.id === sel) ?? null);
  let el = build(); pick();
  function redraw(focus?: string): void { const n = build(); el.replaceWith(n); el = n; pick(); if (focus) (n.querySelector(focus) as HTMLElement | null)?.focus(); }
  return el;
}

/** TIK: faqat tepa qismi — jami, ulush va guruhlar chizigʻi (izoh bilan) */
export function obodMini(I: ObodUiIn): HTMLElement {
  return h('section', { class: 'obod mini', id: 'tiaObod', 'aria-label': tr('Obodonlashtirish') }, ...top(I, true),
    h('div', { class: 'obod-leg' }, ...I.ob.groups.filter(g => g.sum.mid > 0).map(g => h('span', { 'data-g': g.id }, h('i', { style: `background:${g.color}`, 'aria-hidden': 'true' }), `${tr(g.n)} ${pct(g.share)}`))));
}

/** 10.12 (egasi: «qolganlari unday emas?» → hamma boʻlimda bir xil): boʻlim qatori bosilsa — bandlari, band bosilsa — manba va oʻz narxi.
 *  Bitta bandli boʻlim ochilganda band ham ochiq. Obodonlashtirish qatori oʻrnida — blok (roʻyxat ikkiga boʻlinadi) */
function secGroup(C: CostUiIn, e: Estimate, secs: CostSec[], id: string, redraw: (focus?: string) => void): HTMLElement {
  return h('div', { class: 'group csecs', id }, ...secs.map(x => {
    const ls = e.lines.filter(l => l.sec === x.id), open = sec === x.id;
    // data-ks / data-unks — boʻlim bandlari va narxsiz bandlar (sinov va yordamchi vositalar uchun)
    return h('div', { class: `csec${open ? ' open' : ''}`, id: `costSec-${x.id}`, 'data-sec': x.id, 'data-ks': ls.map(l => l.k).join(' '), 'data-unks': ls.filter(l => !l.sum).map(l => l.k).join(' ') },
      h('button', { class: 'csec-b', 'data-secb': x.id, 'aria-expanded': String(open), onclick: () => { sec = open ? null : x.id; item = !open && ls.length === 1 ? ls[0].k : null; redraw(`[data-secb="${x.id}"]`); } },
        h('span', { class: 'k' }, tr(x.name), h('span', { class: 'sub' }, x.un ? tf('${n} band narxsiz', { n: x.un }) : tf('${n} band', { n: ls.length }))),
        h('b', { class: 'num' }, x.n > x.un ? C.one(x.sum.mid, 'uzs') : '—'),
        h('i', { class: 'csec-chev', 'aria-hidden': 'true' })),
      open ? h('div', { class: 'csec-items' }, ...ls.map(l => itemRow(C, l, redraw))) : '');
  }));
}
export function secList(C: CostUiIn, e: Estimate, card: HTMLElement | null): HTMLElement[] {
  if (sec && !e.secs.some(x => x.id === sec && x.id !== 'obod')) sec = null;
  const i = card ? e.secs.findIndex(x => x.id === 'obod') : -1;
  const parts: [CostSec[], string][] = i < 0 ? [[e.secs, 'costSecs']] : [[e.secs.slice(0, i), 'costSecs'], [e.secs.slice(i + 1), i > 0 ? 'costSecs2' : 'costSecs']];
  const live = parts.filter(([ss]) => ss.length);
  // ikkala roʻyxat bitta holatda: biri ochilsa, ikkinchisidagi ochiq boʻlim yopiladi
  let els = live.map(([ss, id]) => secGroup(C, e, ss, id, redraw));
  function redraw(focus?: string): void {
    const n = live.map(([ss, id]) => secGroup(C, e, ss, id, redraw)); els.forEach((el, j) => el.replaceWith(n[j])); els = n;
    if (focus) for (const el of n) { const f = el.querySelector(focus) as HTMLElement | null; if (f) { f.focus(); break; } }
  }
  if (i < 0) return els;
  return i > 0 ? [els[0], card!, ...els.slice(1)] : [card!, ...els];
}
