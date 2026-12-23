/**
 * Xizmatlar qatori — hamma xizmat sarlavhasida bir xil (22.12.2026, egasi: «bir xil koʻrinishga keltirib olaylik»):
 * shu toʻplam, shu tartib, shu nuqtalar. Joriysi nomi bilan, qolganining nomi ustiga borganda chiqadi (public/sodda.css).
 * Tartib — bosh sahifadagi nuqtali menyuniki (index.html · nav.dots), boshida Master reja.
 * Statik sahifalarda xuddi shu roʻyxat: js/eko.js (Dizayn-kod), public/yershunos/index.html va public/binokor.html.
 */
import { h } from './dom';
import { tr } from '../i18n';
import { ctxProject, svcLinks } from '../core/projctx';
import { isDesktop } from './desktop';

export type XizmatId = 'mr' | 'ks' | 'joy' | 'bin' | 'bg' | 'ys' | 'chz' | 'dk' | 'ren';
export interface Xizmat { id: XizmatId; name: string; color: string }
const XIZMATLAR: readonly Xizmat[] = [
  { id: 'mr', name: 'Master reja', color: 'var(--svc-mr)' },
  { id: 'ks', name: 'Koʻchasoz', color: 'var(--svc-ks)' },
  { id: 'joy', name: 'Joyshunos', color: 'var(--svc-joy)' },
  { id: 'bin', name: 'Binokor', color: '#c2416b' },
  { id: 'bg', name: 'Bogʻshunos', color: 'var(--svc-bg)' },
  { id: 'ys', name: 'Yershunos', color: '#0f8aa0' },
  { id: 'chz', name: 'Chizmadon', color: 'var(--svc-chz)' },
  { id: 'dk', name: 'Dizayn-kod', color: 'var(--svc-dk)' },
  { id: 'ren', name: 'Render', color: 'var(--svc-ren)' },
];
/**
 * 23.12 (egasi): Dizayn-kod takomillashtirilguncha saytda yashirin — qatorda, menyuda va kartalarda yoʻq; sahifasi manzili bilan ochilaveradi.
 * Desktop ilovada Yershunos ham yoʻq (egasi, 19.12).
 */
export const xizmatlar = (): readonly Xizmat[] => XIZMATLAR.filter(x => x.id !== 'dk' && !(isDesktop() && x.id === 'ys'));
/** Master reja sarlavhasi va menyusi: undan Yershunosga ham oʻtilmaydi (egasi, 23.12) — Yershunos butun mamlakat xaritasi, loyihaga bogʻlanmagan */
export const mrXizmatlar = (): readonly Xizmat[] => xizmatlar().filter(x => x.id !== 'ys');

/**
 * `p` — loyiha id si (sukut: manzildagi ?p=). `go` berilsa (Chizmadon: avval saqlash kerak), oddiy bosishda havola oʻrniga shu
 * chaqiriladi; havolaning oʻzi qoladi — Ctrl yoki oʻrta tugma bilan yangi varaqda ochiladi.
 */
export function xizmatlarNav(cur: XizmatId, o: { p?: string | null; go?: (id: XizmatId, from: Element) => void } = {}): HTMLElement {
  const L = svcLinks(o.p === undefined ? ctxProject() : o.p), go = o.go;
  return h('nav', { class: 'svc', 'aria-label': tr('Xizmatlar') }, ...xizmatlar().map(x => h('a', {
    href: L[x.id], class: x.id === cur ? 'on' : '', 'aria-current': x.id === cur ? 'page' : null, 'data-svc': x.id, 'data-nm': tr(x.name),
    ...(go ? { onclick: (e: MouseEvent) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (x.id !== cur) go(x.id, e.currentTarget as Element); } } : {}),
  }, h('i', { style: `background:${x.color}` }), tr(x.name))));
}
