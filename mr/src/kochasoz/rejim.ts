/**
 * Koʻchasoz rejim tanlovi (19.12.2026, egasi — qabul testi mr/tests/e2e/ishga_tushirish.spec.ts):
 * `kochasoz.html?rejim=kesim` — toʻgʻridan-toʻgʻri Kesim; `?rejim=tanlov` — «Nima qilasiz?» oynasi.
 * Saytda Tarmoq va Chorraha «beta» belgisi bilan; desktopda Chorraha va Koʻcha muhiti yoʻq (egasi 19.12).
 */
import { h } from '../ui/dom';
import { tr } from '../i18n';
import { isDesktop } from '../ui/desktop';

export type KsRejim = 'kesim' | 'tarmoq' | 'chorraha';
export const ksRejimQ = (): string | null => { try { return new URLSearchParams(location.search).get('rejim'); } catch { return null; } };
/** desktopda koʻrinmaydigan rejim tugmalari (A–E): C Chorraha, D Koʻcha muhiti */
export const DESK_HIDDEN_MODES = new Set(['C', 'D']);

const CSS = `
#ksRejim{position:fixed;inset:0;z-index:80;display:grid;place-items:center;background:color-mix(in srgb,var(--bg,#f2f1ee) 70%,transparent);backdrop-filter:blur(6px)}
#ksRejim .box{background:var(--surface,#fff);border:1px solid var(--line);border-radius:16px;padding:20px;width:min(520px,92vw);display:flex;flex-direction:column;gap:10px}
#ksRejim h2{margin:0 0 4px;font-size:18px}
#ksRejim button{all:unset;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border:1px solid var(--line);border-radius:12px}
#ksRejim button:hover{border-color:#4c5bd4}
#ksRejim button:focus-visible{outline:2px solid var(--ink);outline-offset:1px}
#ksRejim button span{font-size:12px;color:var(--ink-2)}
#ksRejim .beta{font:500 10px/1 ui-monospace,monospace;text-transform:uppercase;padding:3px 6px;border-radius:999px;background:var(--fill);color:var(--ink-2)}
`;

export function ksRejimTanlov(pick: (r: KsRejim) => void): void {
  const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
  const items: [KsRejim, string, string, boolean][] = [
    ['kesim', 'Koʻcha kesimi', 'Boʻlaklar, daraxtlar, trotuar va ShNQ nazorati', false],
    ['tarmoq', 'Koʻchalar tarmogʻi', 'Xaritada koʻchalarni chizish', true],
    ...(isDesktop() ? [] : [['chorraha', 'Chorraha', 'Harakat modeli bilan', true] as [KsRejim, string, string, boolean]]),
  ];
  const ov = h('div', { id: 'ksRejim', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ksRejimT' },
    h('div', { class: 'box' }, h('h2', { id: 'ksRejimT' }, tr('Nima qilasiz?')),
      ...items.map(([k, t, d, beta]) => h('button', { type: 'button', 'data-rejim': k, onclick: () => { ov.remove(); pick(k); } },
        h('div', {}, h('b', {}, tr(t)), h('br'), h('span', {}, tr(d))), beta ? h('em', { class: 'beta' }, 'beta') : ''))));
  document.body.append(ov);
}
