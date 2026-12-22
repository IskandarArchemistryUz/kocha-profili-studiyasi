/**
 * Koʻcha profili — bitta karta va bitta tanlov (22.12.2026, egasi: «profillar qismida juda koʻp variantlar koʻpligi uchun chalkash»).
 * Avval profil besh joyda har xil tanlanardi (yorliq, toʻrdagi uchta roʻyxat, tanlangan koʻcha). Endi hamma joyda bitta qator:
 * nomi, kengligi va haqiqiy nisbatdagi tasmasi; bosilsa — bitta «narvon». Narvonda profillar bitta masshtabda, koʻcha oʻqi boʻyicha
 * tekislangan: 8 m va 70 m yonma-yon koʻrinadi. Hujjatni bilmaydi — ui/editor.ts beradi. Rang va chizma — Koʻchasozniki; Koʻchasozning
 * oʻzidagi «Tayyor kesimlar» ham shu qatorlar (boards/b.html, klasslari bir xil).
 */
import './profiltanlov.css';
import { h, IC, svgIcon, fmt } from './dom';
import { tr, tf } from '../i18n';
import { ZONA } from '../kochasoz/zonalar';
import { ksStreet } from '../kochasoz/kssection';
import { profileToKs } from '../kochasoz/fromMr';
import { siluet, siluetYollar, SILUET_H } from '../kochasoz/siluet';
import { CATS, checkProfile, profileWidth, type Profile } from '../core/profiles';
import { withPN } from '../core/plannorm';
import type { NormSet } from '../norms/sets';

const NS = 'http://www.w3.org/2000/svg', PAST = '<path d="M7 10l5 5 5-5"/>', IZLA = '<circle cx="11" cy="11" r="6"/><path d="M15.5 15.5L20 20"/>';
/** 2 · 2,5 · 2,25 */
export const son = (w: number): string => { const a = Math.round(w * 100); return fmt(a / 100, a % 100 === 0 ? 0 : a % 10 === 0 ? 1 : 2); };
export const eniM = (p: Profile): string => `${son(profileWidth(p))} m`;
const zonalar = (p: Profile): [string, number][] => profileToKs(p, p.name).els.map(e => [e[0], e[1]]);

/** Profilning haqiqiy nisbatdagi tasmasi: zonalar oʻz rangida; eni — `masshtab` (1 m = shuncha foiz) */
export function tasma(p: Profile, masshtab: number): HTMLElement {
  return h('span', { class: 'pf-t', 'aria-hidden': 'true', style: `width:${(profileWidth(p) * masshtab).toFixed(2)}%` }, ...zonalar(p).map(([t, w]) => h('i', { style: `flex-grow:${w.toFixed(2)};background:${ZONA[t]?.c ?? '#ccc'}` })));
}

/** Narvon qatorining surati: siluetlar (daraxt, mashina, odam) va ostida zonalar tasmasi — ikkalasi bitta masshtabda */
function surat(p: Profile, masshtab: number): HTMLElement {
  const s = siluet(profileToKs(p, p.name).els), svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'pf-s'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('viewBox', `0 ${-SILUET_H} ${s.w} ${SILUET_H}`); svg.setAttribute('style', `width:${(s.w * masshtab).toFixed(2)}%`);
  svg.innerHTML = siluetYollar(s).map(([k, d]) => `<path class="${k}" d="${d}"/>`).join('');
  const t = h('span', { class: 'pf-tw' }); t.append(svg, tasma(p, masshtab)); return t;
}

/** Tanlangan profil qatori: bosilsa — narvon ochiladi. `yorliq` — qaysi koʻchalar uchun ekani (toʻrda) */
export function profilQator(p: Profile, o: { id?: string; yorliq?: string; ktab?: boolean; tasma?: boolean; onclick: () => void }): HTMLButtonElement {
  return h('button', { type: 'button', class: 'pf-q', id: o.id ?? null, 'data-ktab': o.ktab ? 'prof' : null, 'aria-haspopup': 'listbox', title: tr('Boshqa profil tanlash'), onclick: o.onclick },
    o.yorliq ? h('span', { class: 'pf-y' }, o.yorliq) : '', h('b', {}, p.name), h('span', { class: 'num' }, eniM(p)), svgIcon(PAST), o.tasma ? h('span', { class: 'pf-tw' }, tasma(p, 100 / 48)) : '');
}

let oxirgi = '';
/** Kesim rasmi: koʻcha lentasidagi bilan bir xil koʻrinish (zonalar haqiqiy nisbatda, ustida Koʻchasoz chizmasi), faqat boshqaruvsiz.
 *  Profil almashganda chizma yerdan oʻsib chiqadi; panel shunchaki qayta chizilsa — harakatsiz */
export function kesimRasm(p: Profile, W = 300, H = 124): SVGSVGElement {
  const bh = 20, hd = H - bh, z = zonalar(p), J = profileWidth(p) || 1, px = Math.min((hd - 6) / 9.8, (W - 28) / J), X0 = (W - J * px) / 2;
  const svg = document.createElementNS(NS, 'svg'), mk = (t: string, a: Record<string, string | number>): SVGElement => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, String(a[k])); return e; };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', oxirgi === p.id ? 'pf-r' : 'pf-r kir'); svg.style.setProperty('--yer', `${hd}px`); oxirgi = p.id; svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${p.name}, ${eniM(p)}`);
  const ust = mk('g', { class: 'pf-ust' }); let x = X0;
  svg.append(ust);
  for (const [t, w] of z) {
    svg.append(mk('rect', { x: x.toFixed(2), y: hd, width: (w * px).toFixed(2), height: bh, fill: ZONA[t]?.c ?? '#ccc' }));
    const s = son(w); if (w * px > s.length * 5.2 + 3) { const e = mk('text', { x: (x + w * px / 2).toFixed(2), y: hd + bh / 2 + 3.4, 'text-anchor': 'middle' }); e.textContent = s; svg.append(e); }
    x += w * px;
  }
  svg.append(mk('path', { class: 'pf-yer', d: `M0 ${hd + .5}H${W}` }), mk('path', { class: 'pf-qz', d: `M${X0.toFixed(2)} 8V${H}M${x.toFixed(2)} 8V${H}` }));
  void ksStreet(p).then(s => { if (!s) return; const m = px / s.px; ust.innerHTML = `<g transform="translate(${X0.toFixed(2)} ${hd}) scale(${m.toFixed(5)}) translate(${(-s.x0).toFixed(2)} ${(-s.G).toFixed(2)})">${s.zona.map(q => q.ust).join('')}</g>`; }, () => { /* chizma boʻlmasa — zonalar oʻzi qoladi */ });
  return svg;
}

/** Profil kartasi: kesim (bosilsa — kattalashadi) va ostida qaysi koʻcha ekani, profil nomi (bosilsa — narvon) */
export function profilKarta(p: Profile, o: { yorliq: string; katta: () => void; tanla: () => void }): HTMLElement {
  return h('div', { class: 'pf-k' }, h('button', { type: 'button', class: 'pf-kr', id: 'secBig', title: tr('Kattalashtirish'), 'aria-label': `${o.yorliq}: ${p.name}. ${tr('Kattalashtirish')}`, onclick: o.katta }, kesimRasm(p)),
    profilQator(p, { ktab: true, yorliq: o.yorliq, onclick: o.tanla }));
}

export interface NarvonUy {
  /** profil nima uchun tanlanyapti: «Koʻcha 2», «Yangi koʻcha», «Asosiy koʻchalar» */
  kim: string;
  /** loyihaning meʼyorlar toʻplami */
  norm: NormSet;
  guruhlar: { id: string; nom: string; roy: Profile[] }[];
  joriy: string;
  /** panel qayta chizilganda ham saqlanadigan holat; kir — endi ochildi (tasmalar bir marta yoyiladi, tanlangani koʻrinadigan joyga keladi) */
  hol: { q: string; ochiq: Set<string>; kir: boolean };
  tanla: (p: Profile) => void;
  yop: () => void;
}
/** «Narvon»: hamma profil bitta masshtabda. Loyihadagi va asosiylari ochiq, qolgani guruhlarda yigʻilgan; qidiruvda — faqat topilgani */
export function narvon(u: NarvonUy): HTMLElement {
  const keng = Math.max(...u.guruhlar.flatMap(g => g.roy.map(profileWidth)), 1), roy = h('div', { class: 'pf-roy' }), kir = u.hol.kir; u.hol.kir = false;
  if (kir) { const g = u.guruhlar.find(q => q.roy.some(p => p.id === u.joriy)); if (g) u.hol.ochiq.add(g.id); }
  const inp = h('input', { type: 'search', id: 'profQ', autocomplete: 'off', placeholder: tr('Profil qidirish'), value: u.hol.q, 'aria-label': tr('Profil qidirish') });
  const qator = (p: Profile, i: number): HTMLElement => { const n = withPN(u.norm, () => checkProfile(p)).length;
    return h('button', { type: 'button', class: 'pf-n', role: 'option', 'data-prof': p.id, 'aria-selected': p.id === u.joriy, style: `--d:${Math.min(i, 9) * 22}ms`, title: `${tr(CATS[p.cat].name)} · ${p.note}${n ? ` · ${tf('${n} ta chetlanish', { n })}` : ''}`, onclick: () => u.tanla(p) },
      h('b', {}, p.name), n ? h('i', { class: 'pf-x', 'aria-label': tf('${n} ta chetlanish', { n }) }) : '', h('span', { class: 'num' }, `${fmt(profileWidth(p), profileWidth(p) % 1 ? 1 : 0)} m`), surat(p, 100 / keng)); };
  /** yoy — shu guruh (yoki hammasi) tasmalari yoyilib chiqadi */
  const chiz = (yoy: string | boolean = false): void => {
    const q = u.hol.q.trim().toLowerCase(), mos = (p: Profile): boolean => [p.name, p.note, CATS[p.cat].name].some(t => t.toLowerCase().includes(q)); let bor = 0;
    roy.replaceChildren(...u.guruhlar.flatMap(g => {
      const L = [...(q ? g.roy.filter(mos) : g.roy)].sort((a, b) => profileWidth(a) - profileWidth(b)); if (!L.length) return []; bor += L.length; const och = !!q || u.hol.ochiq.has(g.id);
      return [h('button', { type: 'button', class: 'pf-g', 'data-pgrp': g.id, 'aria-expanded': och, disabled: !!q, onclick: () => { if (och) u.hol.ochiq.delete(g.id); else u.hol.ochiq.add(g.id); chiz(g.id); roy.querySelector<HTMLElement>(`[data-pgrp="${g.id}"]`)?.focus(); } }, h('span', {}, g.nom), h('span', { class: 'num' }, String(L.length)), svgIcon(PAST)),
        ...(och ? [h('div', { class: yoy === true || yoy === g.id ? 'pf-l kir' : 'pf-l', role: 'listbox', 'aria-label': g.nom }, ...L.map(qator))] : [])];
    }));
    if (!bor) roy.append(h('div', { class: 'empty' }, h('span', {}, tr('Hech narsa topilmadi'))));
  };
  inp.addEventListener('input', () => { u.hol.q = inp.value; chiz(); });
  chiz(kir);
  if (kir) requestAnimationFrame(() => roy.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
  return h('div', { class: 'pf-w', id: 'profNarvon', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); u.yop(); } } }, h('div', { class: 'pf-h' }, h('b', {}, u.kim), h('button', { type: 'button', class: 'ib sm', id: 'profX', title: tr('Yopish'), 'aria-label': tr('Yopish'), onclick: u.yop }, svgIcon(IC.x))),
    h('label', { class: 'pf-i' }, svgIcon(IZLA), inp), roy);
}
