/**
 * Eskizlar menyusi (09.12.2026, egasi tasdiqlagan prototip «Master reja — eskizlar»): yuqori panelda loyiha nomi yonidagi tugma
 * va uning roʻyxati — har eskizning kichik rejasi, oxirgi koʻrsatkichlari, asosiy belgisi; «Joriydan nusxa» va «Toza eskiz».
 * Hisob va saqlash — core/eskiz.ts; bu fayl faqat koʻrinish.
 */
import './eskiz.css';
import { h, fmt, toast, svgIcon } from './dom';
import { tr, tf } from '../i18n';
import type { EskizKpi, Project } from '../core/doc';
import { thumbData, thumbSvg } from '../core/projthumb';
import { addEskiz, switchEskiz, renameEskiz, setBaseEskiz, deleteEskiz, eskizRows, ESKIZ_MAX } from '../core/eskiz';

export interface EskizHost {
  doc(): Project;
  /** yangi hujjatni qoʻllash (tarixda bitta qadam) */
  apply(next: Project, label: string): void;
  /** joriy eskizning oxirgi hisobi */
  kpi(): EskizKpi | undefined;
  close(): void;
  /** 10.12: sahna pastidagi kartalar va solishtirish */
  cards?: () => void;
}

const STAR = '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>';
const PEN = '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>';
const BIN = '<path d="M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3"/>';

/** Tugma ichi: harf + nom (+ «asosiy») + soni */
export function paintEskizBtn(b: HTMLElement, doc: Project): void {
  const rows = eskizRows(doc), a = rows.find(r => r.active) ?? rows[0];
  b.replaceChildren(
    h('i', { class: 'eskl' }, a.letter),
    h('span', { class: 'eskn' }, rows.length > 1 ? a.name : tr('Eskizlar')),
    ...(rows.length > 1 ? [h('small', {}, `${rows.findIndex(r => r.active) + 1}/${rows.length}`)] : []),
    svgIcon('<path d="M6 9l6 6 6-6"/>'));
  b.title = rows.length > 1 ? tf('Eskiz: ${n} · jami ${k} ta', { n: a.name, k: rows.length }) : tr('Eskizlar: bitta uchastkada bir nechta bosh reja varianti');
}

function kpiLine(k: EskizKpi | undefined, nb: number): string {
  const p: string[] = [];
  if (k?.gfa) p.push(`${fmt(k.gfa)} m²`);
  if (k?.umn) p.push(`${tr('UMN')} ${fmt(k.umn, 2)}`);
  p.push(tf('${n} bino', { n: nb }));
  return p.join(' · ');
}

export function eskizMenu(host: EskizHost): HTMLElement {
  const doc = host.doc(), rows = eskizRows(doc), live = host.kpi();
  const go = (fn: () => Project, label: string) => { try { const n = fn(); if (n !== host.doc()) host.apply({ ...n, updated: new Date().toISOString() }, label); host.close(); } catch (e) { toast((e as Error).message); } };
  const thumbOf = (i: number): HTMLElement => {
    const r = rows[i], e = doc.eskizlar?.find(x => x.id === r.id);
    const src = r.active || !e?.data ? doc : { site: doc.site, buildings: (e.data.buildings ?? []) as Project['buildings'], streets: (e.data.streets ?? []) as Project['streets'] };
    const t = (() => { try { return thumbData(src); } catch { return null; } })();
    const el = h('span', { class: 'esk-th', 'aria-hidden': 'true' });
    if (t) el.innerHTML = thumbSvg(t);   // faqat sonlardan quriladi (core/projthumb)
    return el;
  };
  const list = h('div', { class: 'esk-list' }, ...rows.map((r, i) => {
    const k = r.active ? live ?? r.kpi : r.kpi;
    const fail = k?.fail;
    return h('div', { class: 'esk-row', 'data-on': r.active ? '' : undefined },
      h('button', { class: 'esk-open', 'aria-current': r.active ? 'true' : undefined, title: r.active ? tr('Shu eskizda ishlayapsiz') : tr('Shu eskizga oʻtish'),
        onclick: () => { if (!r.active && r.id) go(() => switchEskiz(host.doc(), r.id, live), tf('Eskizga oʻtish: ${n}', { n: r.name })); } },
        thumbOf(i),
        h('span', { class: 'esk-tx' },
          h('b', {}, `${r.letter} · ${r.name}`, ...(r.base && rows.length > 1 ? [h('em', {}, tr('asosiy'))] : [])),
          h('span', { class: 'esk-k' }, kpiLine(k, r.buildings)),
          ...(fail != null && r.buildings > 0 ? [h('span', { class: 'esk-n', 'data-s': fail > 0 ? 'fail' : 'pass' }, fail > 0 ? tf('${n} ta meʼyor mos emas', { n: fail }) : tr('Meʼyorlar mos'))] : []))),
      ...(rows.length > 1 ? [
        h('button', { class: 'ib sm esk-star', 'aria-pressed': r.base, 'aria-label': tr('Asosiy qilish'), title: tr('Asosiy eskiz: loyiha ochilganda va ulashilgan havolada shu eskiz ochiladi'), onclick: () => go(() => setBaseEskiz(host.doc(), r.id), tr('Asosiy eskiz')) }, svgIcon(STAR)),
        h('button', { class: 'ib sm', 'aria-label': tr('Nomini oʻzgartirish'), title: tr('Nomini oʻzgartirish'), onclick: () => { const n = prompt(tr('Eskiz nomi'), r.name); if (n != null) go(() => renameEskiz(host.doc(), r.id, n), tr('Eskiz nomi')); } }, svgIcon(PEN)),
        h('button', { class: 'ib sm esk-del', disabled: r.active, 'aria-label': tr('Eskizni oʻchirish'), title: r.active ? tr('Ochiq eskizni oʻchirib boʻlmaydi — avval boshqasiga oʻting') : tr('Eskizni oʻchirish'),
          onclick: () => { if (confirm(tf('«${n}» eskizi oʻchirilsinmi? «Bekor qilish» bilan qaytarsa boʻladi.', { n: r.name }))) go(() => deleteEskiz(host.doc(), r.id), tr('Eskizni oʻchirish')); } }, svgIcon(BIN))] : []));
  }));
  const full = rows.length >= ESKIZ_MAX;
  return h('div', { class: 'esk-menu' },
    h('div', { class: 'esk-cap' }, tr('Eskizlar'), h('span', {}, tr('1-qadam (joy, uchastka, atrof) hammasida umumiy'))),
    list,
    h('div', { class: 'esk-add' },
      h('button', { class: 'btn', id: 'eskCopy', disabled: full, onclick: () => go(() => addEskiz(host.doc(), 'nusxa', live), tr('Yangi eskiz (nusxa)')) }, tr('+ Joriydan nusxa')),
      h('button', { class: 'btn', id: 'eskNew', disabled: full, onclick: () => go(() => addEskiz(host.doc(), 'toza', live), tr('Yangi eskiz (toza)')) }, tr('+ Toza eskiz'))),
    ...(host.cards && rows.length > 1 ? [h('button', { class: 'btn esk-cards', id: 'eskCards', onclick: () => { host.close(); host.cards!(); } }, tr('Kartalar va solishtirish'))] : []),
    h('p', { class: 'esk-note' }, full ? tf('Eskizlar ${n} tagacha', { n: ESKIZ_MAX }) : tr('Nusxa — joriy eskizning hammasi: koʻchalar, dahalar, binolar, sozlamalar. Toza — faqat uchastka va atrof. Bir eskizdagi oʻzgarish boshqasiga tegmaydi.')));
}
