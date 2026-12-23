/** Hamma varaqni Labning 9 bandi boʻyicha tekshirish: surat tayyor boʻlgan varaq navbat bilan hisoblanadi, natija mazmun oʻzgarguncha saqlanadi */
import { h, svgIcon } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import type { Check9 } from '../check';
import { IK, type ChzHost, type Suratlar } from './umumiy';
/** xato topilganda band nomi oʻrniga xatoning oʻzi yoziladi */
const XATO: Record<number, string> = { 1: 'Boʻsh katak bor', 2: 'Ayrim material joylanmadi', 3: 'Bitta varaqda 7 tadan koʻp rang', 4: 'Asos tahlildan toʻqroq', 5: 'Toifalar rangi juda yaqin', 6: 'Shartli belgilar yoʻq', 7: 'Kulrangda ranglar qoʻshilib ketadi', 8: 'Qizil rang bor, xavfni bildiradimi?', 9: 'Kuchli rang ikkitadan koʻp' };
export interface Band { id: number; nom: string; x: number[] }
export interface Tekshiruvchi { boshla(): void; keldi(i: number): void; yangila(): void; tayyor(): number; varaq(i: number): Check9[] | null; bandlar(): Band[]; dispose(): void }
export function tekshiruvchi(H: ChzHost, S: Suratlar, ozgardi: () => void): Tekshiruvchi {
  const M = new Map<string, Check9[]>(); let on = false, t = 0, tirik = true;
  const k = (i: number): string => `${H.varaq(i).kalit}|${H.imzo(i)}`, ol = (i: number): Check9[] | null => (i < H.soni() ? M.get(k(i)) ?? null : null);
  function yur(): void {
    clearTimeout(t); if (!on || !tirik) return;
    t = window.setTimeout(() => { const n = H.soni(); let q = 0, b = performance.now(); for (let i = 0; i < n; i++) { const s = S.ol(i); if (!s || M.has(k(i))) continue; M.set(k(i), H.tekshir(i, s.ulush)); q++; if (performance.now() - b > 24) break; } if (q) { ozgardi(); yur(); } }, 30);
  }
  return {
    boshla: () => { if (!on) { on = true; yur(); } }, keldi: () => yur(), yangila: () => yur(), varaq: ol, tayyor: () => { let n = 0; for (let i = 0; i < H.soni(); i++) if (ol(i)) n++; return n; },
    bandlar: () => { const o = new Map<number, Band>(); for (let i = 0; i < H.soni(); i++) for (const c of ol(i) ?? []) { const b = o.get(c.id) ?? { id: c.id, nom: c.title, x: [] }; if (c.st === 'f' || c.st === 'w') { b.x.push(i); b.nom = tr(XATO[c.id] ?? c.title); } o.set(c.id, b); } return [...o.values()].sort((a, b) => +!a.x.length - +!b.x.length || a.id - b.id); },
    dispose: () => { tirik = false; clearTimeout(t); },
  };
}

/** tekshiruv roʻyxati: telefonda pastda, planshetda yon panelda */
export function tekshirPan(o: { H: ChzHost; T: Tekshiruvchi; joriy(): number; bor(i: number): void; kul(v: boolean): void; belgi(x: number[]): void }): { chiz(pan: HTMLElement, tepa?: HTMLElement): void; kulrang(v: boolean): void; rang(): void } {
  const { H, T } = o, rq = h('div', { class: 'chrq' }), kl = h('button', { type: 'button', class: 'chkl', id: 'chzKul', role: 'switch', 'aria-checked': 'false', onclick: () => kulrang(!kul) }, h('span', {}, tr('Kulrang chop etilgandek')), h('i', { class: 'chsw' })); let kul = false;
  function kulrang(v: boolean): void { kul = v; o.kul(v); kl.setAttribute('aria-checked', String(v)); }
  function chiz(pan: HTMLElement, tepa?: HTMLElement): void {
    T.boshla(); const R = T.bandlar(), n = H.soni(), t = T.tayyor(), y = pan.scrollTop;
    pan.replaceChildren(...(tepa ? [tepa] : []), kl, rq, h('div', { class: 'chtek', 'aria-busy': String(t < n) }, ...R.map(q => h('button', { type: 'button', class: 'tel-qt', 'data-band': q.id, 'data-n': q.x.length, onclick: () => { if (!q.x.length) return; o.belgi(q.x); if (q.id === 7) kulrang(true); const p = o.joriy(); o.bor(q.x.find(i => i > p) ?? q.x[0]); } }, h('i', { class: `chh${q.x.length ? ' yoq' : ''}` }, svgIcon(q.x.length ? IK.diqqat : IK.ok)), h('span', { class: 'm' }, h('b', {}, q.nom)), h('span', { class: 'o' }, q.x.length ? tf('${n} varaq', { n: q.x.length }) : t < n ? `${t} / ${n}` : ''))))); pan.scrollTop = y; rang();
  }
  function rang(): void { const c = T.varaq(o.joriy()), tn = c?.find(q => q.id === 3)?.sw ?? [], ju = c?.find(q => q.id === 7)?.sw; rq.replaceChildren(h('div', { class: 'chrg' }, ...[...new Set([...tn, ...(ju ?? [])])].map(x => h('i', { class: ju?.includes(x) ? 'ay' : '', style: `background:${x}` }))), h('span', { class: 'tel-nt' }, !c ? tr('hisoblanmoqda…') : ju ? tr('Belgilangan ikki rang kulrangda bir xil') : tn.length ? tr('Kulrangda ham farqlanadi') : tr('Rangsiz varaq'))); }
  return { chiz, kulrang, rang };
}
