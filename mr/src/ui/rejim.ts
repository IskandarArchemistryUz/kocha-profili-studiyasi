/**
 * Master reja rejimlari (19.12.2026, egasi — qabul testi mr/tests/e2e/ishga_tushirish.spec.ts):
 * «Tezkor TIA» va «Dastlabki master reja» — 13 qadamdan kerakli qismi; «Toʻliq loyiha» doim bir bosishda.
 * Rejim faqat koʻrinish: hisob (TIK, meʼyor) oʻzgarmaydi. Tanlov loyiha boʻyicha saqlanadi (shu brauzer).
 * Rejimsiz (eski) loyihalar — toʻliq, #rejim chiqmaydi.
 */
import { h } from './dom';
import { tr, tf } from '../i18n';

export type Rejim = 'feas' | 'tez' | 'toliq';
export const REJIM_STEPS: Record<Exclude<Rejim, 'toliq'>, string[]> = {
  feas: ['uchastka', 'parsel', 'hajm', 'iqtisod', 'tekshiruv', 'eksport'],
  tez: ['uchastka', 'kocha', 'parsel', 'yashil', 'hajm', 'quyosh', 'tekshiruv', 'eksport'],
};
export const REJIM_NAME: Record<Rejim, string> = { feas: 'Tezkor TIA', tez: 'Dastlabki master reja', toliq: 'Toʻliq loyiha' };

const KEY = (id: string) => `mr-rejim:${id}`, KEY0 = (id: string) => `mr-rejim0:${id}`;
export function getRejim(id: string): Rejim | null {
  try { const v = localStorage.getItem(KEY(id)); return v === 'feas' || v === 'tez' || v === 'toliq' ? v : null; } catch { return null; }
}
/** birinchi tanlangan qisqa rejim — «Toʻliq» dan qaytish uchun */
export function firstRejim(id: string): Exclude<Rejim, 'toliq'> | null {
  try { const v = localStorage.getItem(KEY0(id)); return v === 'feas' || v === 'tez' ? v : null; } catch { return null; }
}
export function setRejim(id: string, r: Rejim): void {
  try { localStorage.setItem(KEY(id), r); if (r !== 'toliq') localStorage.setItem(KEY0(id), r); } catch { /* xotira yoʻq — rejim faqat shu ochilishda */ }
}
/** qadam shu rejimda koʻrinadimi */
export function stepIn(r: Rejim | null, step: string): boolean {
  return !r || r === 'toliq' || REJIM_STEPS[r].includes(step);
}

const CSS = `
.rejim{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0 2px;font-size:12px;color:var(--ink-2)}
.rejim b{font-weight:600;color:var(--ink)}
.rejim button{all:unset;cursor:pointer;padding:3px 8px;border-radius:999px;border:1px solid var(--line);font-size:12px;color:var(--ink-2)}
.rejim button:hover{color:var(--ink);border-color:var(--ink-3)}
.rejim button:focus-visible{outline:2px solid var(--ink);outline-offset:1px}
`;
let cssOn = false;
function css(): void { if (cssOn) return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

/** Qadam panelining boshidagi rejim yorligʻi: «Tezkor TIA · 6 qadam [Toʻliq loyiha]» yoki «Toʻliq loyiha [Tezkor TIA ga qaytish]» */
export function rejimEl(id: string, onChange: () => void): HTMLElement | '' {
  const r = getRejim(id); if (!r) return '';
  css();
  const back = firstRejim(id);
  return h('span', { class: 'rejim', id: 'rejim', 'data-rejim': r },
    h('b', {}, tr(REJIM_NAME[r])),
    r !== 'toliq' ? h('span', {}, tf('${n} qadam', { n: REJIM_STEPS[r].length })) : '',
    r !== 'toliq'
      ? h('button', { type: 'button', id: 'rejimToliq', title: tr('Barcha 13 qadam'), onclick: () => { setRejim(id, 'toliq'); onChange(); } }, tr('Toʻliq loyiha'))
      : back ? h('button', { type: 'button', id: 'rejimQisqa', onclick: () => { setRejim(id, back); onChange(); } }, tr(REJIM_NAME[back])) : '');
}
