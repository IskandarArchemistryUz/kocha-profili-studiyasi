/**
 * Yagona ish muhiti, 1-bosqich (01.12.2026): yuqori panelda xizmat tablari — «● Master reja ▾» yonida shu loyihaning
 * boshqa xizmatlari bitta bosishda (avval faqat menyu ichida edi). Loyiha hujjati: claude/yagona-muhit-holat.md.
 * Tablar faqat sigʻsa koʻrinadi (`fitSvcTabs`): tor ekran yoki uzun tilda yashirinadi — menyu oʻz joyida qoladi.
 * Uslub shu yerdan qoʻshiladi (ui/style.css — umumiy fayl, unga tegilmaydi).
 */
import { h } from './dom';
import { tr } from '../i18n';

export type SvcTabId = 'ks' | 'joy' | 'bg' | 'chz' | 'ren';
export interface SvcTab { id: SvcTabId; go: (from: Element) => void }
/** yorliq — vazifa nomi (egasi qarori, 01.12): qisqa, xizmat nomini bilmagan odamga tushunarli; izoh — menyudagi bilan bir xil */
export const SVC_TABS: Record<SvcTabId, { label: string; note: string; color: string; ic: string }> = {
  ks: { label: 'Koʻcha', note: 'Koʻcha kesimi, harakat va YHQ tekshiruvi', color: '#4c5bd4', ic: '<path d="M2 50h60M2 46h12v4M62 46H50v4M32 50v-4M32 42v-4M10 46V28M10 28c-6 0-6-10 0-11c6 1 6 11 0 11M54 46V28M54 28c-6 0-6-10 0-11c6 1 6 11 0 11M22 46v-7h7v7M38 46v-5h9v5"/>' },
  joy: { label: 'Tahlil', note: 'Hudud tahlili: issiqlik, shamol, narx, piyoda — shu uchastka atrofida', color: '#c0643a', ic: '<path d="M32 38l26 7-26 7-26-7zM32 26l26 7-26 7-26-7zM32 14l26 7-26 7-26-7z"/>' },
  bg: { label: 'Bogʻ', note: 'Landshaft master reja: har loyiha — oʻz bogʻi, variantlari va albomi.', color: '#4f8a3a', ic: '<path d="M4 8h56v44H4zM4 38c18 0 22-18 36-17s16 12 20 4M38 52c0-12 6-20 2-31"/><circle cx="14" cy="18" r="4"/><circle cx="22" cy="28" r="4"/><circle cx="50" cy="42" r="4"/>' },
  chz: { label: 'Albom', note: 'Taqdimot albomi va tahlil diagrammalari', color: '#8b4a9c', ic: '<path d="M8 6h48v46H8zM12 10h30v38H12zM46 10v38M16 40c6-14 14-4 22-18M48 16h6M48 22h4M48 44h6"/>' },
  ren: { label: 'Render', note: 'Shu loyiha kadrini AI bilan render qilish', color: '#c08a1e', ic: '<path d="M4 8h56v44H4zM32 8v44M8 46l10-8 10 8M18 38V24l-7 4v16M36 46l10-8 10 8M46 38V24l-7 4v16"/>' },
};
export const SVC_TAB_ORDER: SvcTabId[] = ['ks', 'joy', 'bg', 'chz', 'ren'];

const CSS = `
.svctabs{display:inline-flex;align-items:center;gap:2px;margin-left:-4px}
.svctabs[hidden]{display:none}
.svctab{all:unset;box-sizing:border-box;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;cursor:pointer;color:var(--ink-3)}
.svctab svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.svctab:hover{background:var(--fill);color:var(--c)}
.svctab:focus-visible{outline:2px solid var(--ink);outline-offset:1px}
`;
let cssOn = false;
function css(): void { if (cssOn || typeof document === 'undefined') return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

export function svcTabs(tabs: SvcTab[]): HTMLElement {
  css();
  return h('div', { class: 'svctabs', id: 'svcTabs', role: 'group', 'aria-label': tr('Shu loyihada boshqa xizmat') }, ...tabs.map(t => {
    const m = SVC_TABS[t.id], b = h('button', { class: 'svctab', type: 'button', id: `svcTab-${t.id}`, 'data-svc': t.id, 'data-svctab': t.id, style: `--c:${m.color}`, title: `${tr(m.label)} — ${tr(m.note)}`, 'aria-label': tr(m.label), onclick: (e: Event) => t.go(e.currentTarget as Element) });
    b.innerHTML = `<svg viewBox="0 0 64 60" aria-hidden="true">${m.ic}</svg>`;
    return b;
  }));
}

/** Tablar sigʻadimi: panel oʻrtasidagi boʻsh joy (spacer) `min` dan kam qolsa — yashiriladi. `min` — CI shriftlari kengroq boʻlgani uchun zaxira bilan. */
export function fitSvcTabs(top: HTMLElement, min = 48): boolean {
  const tabs = top.querySelector<HTMLElement>('#svcTabs'), sp = top.querySelector<HTMLElement>('.spacer');
  if (!tabs || !sp) return false;
  tabs.hidden = false;
  const ok = sp.getBoundingClientRect().width >= min && top.scrollWidth <= top.clientWidth + 1;
  tabs.hidden = !ok;
  return ok;
}
