/**
 * Uzun izoh — 2 qator + «Batafsil» (02.12, egasi: «ortiqcha maʼlumotni koʻpaytirmasdan yashirish»).
 * Qadam panelidagi oddiy izohlar (`.t-small`, `.note` — ogohlantirish va xato emas) 160 belgidan uzun boʻlsa,
 * ikki qatorda qisqartiriladi; matn DOMda toʻliq qoladi. «Batafsil» bosilgan izoh shu sessiyada ochiq turadi.
 * Ichida tugma, havola yoki maydon bor izohlarga tegilmaydi.
 */
import { h } from './dom';
import { tr } from '../i18n';

const SEL = '.t-small, .note:not(.warn):not(.bad):not(.ok)';

export function clampLong(root: HTMLElement, opened: Set<string>, min = 160): void {
  for (const el of root.querySelectorAll<HTMLElement>(SEL)) {
    const t = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (t.length < min || el.querySelector('button, a, input, select, textarea, details')) continue;
    const key = t.slice(0, 120);
    if (opened.has(key)) continue;
    el.classList.add('clamp');
    const b = h('button', { type: 'button', class: 'linkbtn clamp-more', 'aria-expanded': false,
      onclick: () => { opened.add(key); el.classList.remove('clamp'); b.remove(); } }, tr('Batafsil'));
    el.after(b);
  }
}
