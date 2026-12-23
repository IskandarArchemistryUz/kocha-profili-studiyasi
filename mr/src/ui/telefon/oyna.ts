/** Pastdan chiqadigan kichik oyna (izoh, imzo, menyu): balandligi mazmuniga teng, pastga tortilsa yoki tashqarisi bosilsa yopiladi */
import { h } from '../dom';
import { tr } from '../../i18n';
import { imo, yur } from './qism';
export type Bolalar = (Node | null | false)[];
export interface Oyna { och(b: Bolalar, yopildi?: () => void): void; yop(): void; ochiq(): boolean }
export function oyna(ota: HTMLElement): Oyna {
  let el: HTMLElement | null = null, yopildi: (() => void) | undefined;
  function yop(): void { const e = el, f = yopildi; if (!e) return; el = null; yopildi = undefined; e.classList.add('ketdi'); e.inert = true; const q = e.lastElementChild as HTMLElement, B = q.offsetHeight, y0 = new DOMMatrix(getComputedStyle(q).transform).m42; yur(200, t => { q.style.transform = `translateY(${y0 + (B - y0) * t}px)`; }, () => e.remove()); f?.(); }
  return {
    ochiq: () => !!el, yop,
    och: (b, f) => {
      yop(); yopildi = f; const ds = h('button', { type: 'button', class: 'tel-dst', 'aria-label': tr('Yopish') }), tn = h('div', { class: 'choy-t' }, ...b.filter((x): x is Node => !!x)), q = h('div', { class: 'choy', role: 'dialog', 'aria-modal': 'true' }, ds, tn); let y = 0;
      el = h('div', { class: 'choy-f', onclick: (e: Event) => { if (e.target === e.currentTarget) yop(); } }, q);
      imo(ds, { sur: (_, dy) => { y = Math.max(0, y + dy); q.style.transform = `translateY(${y}px)`; }, qoy: (_, vy, s) => { if (!s) return; if (y > 70 || vy > 0.5) yop(); else { const a = y; y = 0; yur(180, t => { q.style.transform = `translateY(${a * (1 - t)}px)`; }); } }, teg: yop });
      el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); yop(); } }); ota.append(el);
    },
  };
}
