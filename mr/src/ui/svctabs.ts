/**
 * Yagona ish muhiti, 1-bosqich (01.12.2026): yuqori panelda xizmat tablari — «● Master reja ▾» yonida shu loyihaning
 * boshqa xizmatlari bitta bosishda (avval faqat menyu ichida edi). Loyiha hujjati: claude/yagona-muhit-holat.md.
 * Tablar faqat sigʻsa koʻrinadi (`fitSvcTabs`): tor ekran yoki uzun tilda yashirinadi — menyu oʻz joyida qoladi.
 * Uslub shu yerdan qoʻshiladi (ui/style.css — umumiy fayl, unga tegilmaydi).
 * 22.12: belgilar oʻrniga boshqa xizmatlardagi nuqtalar, toʻplam va tartib ham bir xil (ui/xizmatlar.ts).
 */
import { h } from './dom';
import { tr } from '../i18n';
import { xizmatlar, mrXizmatlar, type XizmatId } from './xizmatlar';

export type SvcTabId = Exclude<XizmatId, 'mr'>;
export interface SvcTab { id: SvcTabId; go: (from: Element) => void }
/** yorliq — vazifa nomi (egasi qarori, 01.12): qisqa, xizmat nomini bilmagan odamga tushunarli; izoh — menyudagi bilan bir xil.
 *  Ekranda nuqta tagida xizmat nomi chiqadi — hamma xizmat sarlavhasida bir xil (ui/xizmatlar.ts, public/sodda.css) */
export const SVC_TABS: Record<SvcTabId, { label: string; note: string }> = {
  ks: { label: 'Koʻcha', note: 'Koʻcha kesimi, harakat va YHQ tekshiruvi' },
  joy: { label: 'Tahlil', note: 'Hudud tahlili: issiqlik, shamol, narx, piyoda — shu uchastka atrofida' },
  bin: { label: 'Bino', note: 'Bitta bino: fasad, reja, kesim va chizma varaqlari — oʻz loyihalarida' },
  bg: { label: 'Bogʻ', note: 'Landshaft master reja: har loyiha — oʻz bogʻi, variantlari va albomi.' },
  ys: { label: 'Yershunos', note: 'Butun Oʻzbekiston xaritasi: relyef, toshqin, jala va iqlim' },
  chz: { label: 'Albom', note: 'Taqdimot albomi va tahlil diagrammalari' },
  dk: { label: 'Dizayn-kod', note: 'Peshlavha va koʻcha yozuvlari — Toshkent dizayn-kodi' },
  ren: { label: 'Render', note: 'Shu loyiha kadrini AI bilan render qilish' },
};
/** tartib va toʻplam — ui/xizmatlar.ts (Master reja sarlavhasi: Dizayn-kod va Yershunossiz) */
export const svcTabOrder = (): SvcTabId[] => mrXizmatlar().map(x => x.id).filter((id): id is SvcTabId => id !== 'mr');

const CSS = `
.svctabs{display:inline-flex;align-items:center}
.svctabs[hidden]{display:none}
.svctab{all:unset;box-sizing:border-box;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;cursor:pointer}
.svctab i{width:8px;height:8px;border-radius:4px}
.svctab:focus-visible{outline:2px solid var(--ink);outline-offset:1px}
`;
let cssOn = false;
function css(): void { if (cssOn || typeof document === 'undefined') return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

export function svcTabs(tabs: SvcTab[]): HTMLElement {
  css();
  const X = new Map(xizmatlar().map(x => [x.id, x]));
  return h('div', { class: 'svctabs', id: 'svcTabs', role: 'group', 'aria-label': tr('Shu loyihada boshqa xizmat') }, ...tabs.map(t => {
    const m = SVC_TABS[t.id], x = X.get(t.id);
    return h('button', { class: 'svctab', type: 'button', id: `svcTab-${t.id}`, 'data-svc': t.id, 'data-svctab': t.id, 'data-nm': tr(x?.name ?? m.label), title: `${tr(m.label)} — ${tr(m.note)}`, 'aria-label': tr(m.label), onclick: (e: Event) => t.go(e.currentTarget as Element) },
      h('i', { style: `background:${x?.color ?? 'currentColor'}` }));
  }));
}

/**
 * Tablar sigʻadimi: panel oʻrtasidagi boʻsh joy (spacer) `min` dan kam qolsa, avval sarlavha zichlanadi (`.zich`, public/sodda.css:
 * loyiha nomi va oraliqlar qisqaradi) — nuqtalar qatori hamma xizmatda koʻrinib tursin; baribir sigʻmasa, yashiriladi (nom yonidagi
 * menyu qoladi). `min` — CI shriftlari kengroq boʻlgani uchun zaxira bilan; zich holatda ham kamida 16 px boʻsh joy qoladi.
 */
export function fitSvcTabs(top: HTMLElement, min = 48): boolean {
  const tabs = top.querySelector<HTMLElement>('#svcTabs'), sp = top.querySelector<HTMLElement>('.spacer');
  if (!tabs || !sp) return false;
  const sigdi = (m: number): boolean => sp.getBoundingClientRect().width >= m && top.scrollWidth <= top.clientWidth + 1;
  tabs.hidden = false; top.classList.remove('zich');
  let ok = sigdi(min);
  if (!ok) { top.classList.add('zich'); ok = sigdi(16); }
  if (!ok) top.classList.remove('zich');
  tabs.hidden = !ok;
  return ok;
}
