/** Jamoa aʼzosining qisqa nomi, belgisi va vaqt yozuvi — telefon va planshet ekranlarida bir xil */
import { h } from '../dom';
import { tr, tf } from '../../i18n';
export const qisqa = (w: string): string => (w.includes('@') ? w.split('@')[0] : w);
const harf = (w: string): string => { const n = qisqa(w).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' '); return ((n[0]?.[0] ?? '') + (n[1]?.[0] ?? n[0]?.[1] ?? '')).toUpperCase(); };
export const odamB = (w: string, k = ''): HTMLElement => h('span', { class: `tel-od${k}`, 'aria-hidden': 'true' }, harf(w));
/** kun.oy — brauzerda til lugʻati boʻlmasa ham bir xil oʻqiladi */
const kunOy = (iso: string): string => { const d = new Date(iso), i = (n: number): string => String(n).padStart(2, '0'); return `${i(d.getDate())}.${i(d.getMonth() + 1)}`; };
export const vaqt = (iso: string): string => { const s = (Date.now() - new Date(iso).getTime()) / 1e3; return s < 60 ? tr('hozir') : s < 3600 ? tf('${n} daq oldin', { n: Math.floor(s / 60) }) : s < 86400 ? tf('${n} soat oldin', { n: Math.floor(s / 3600) }) : kunOy(iso); };
