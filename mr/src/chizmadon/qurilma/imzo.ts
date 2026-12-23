/** Barmoq yoki qalam bilan imzo: 320 × 130 birlikdagi chiziqlar */
import { h } from '../../ui/dom';
import { tr } from '../../i18n';
import type { Nuqta } from './umumiy';
const NS = 'http://www.w3.org/2000/svg';
const yoz = (n: number): string => n.toFixed(1);
export const yol = (l: Nuqta[]): string => l.map((p, i) => `${i ? 'L' : 'M'}${yoz(p[0])} ${yoz(p[1])}`).join('');
export function imzoSvg(S: Nuqta[][], sinf = ''): SVGSVGElement { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 320 130'); if (sinf) s.setAttribute('class', sinf); for (const l of S) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', yol(l)); s.append(p); } return s; }
export function imzoMaydon(ozgar: (S: Nuqta[][]) => void): { el: HTMLElement; S: Nuqta[][]; tozala(): void } {
  const S: Nuqta[][] = [], s = imzoSvg([]), el = h('div', { class: 'chimz', role: 'img', 'aria-label': tr('Imzo') }, s, h('i'), h('span', {}, tr('Shu yerga imzo chizing'))); let id = -1, p: SVGPathElement | null = null;
  const nq = (e: PointerEvent): Nuqta => { const r = el.getBoundingClientRect(); return [Math.min(318, Math.max(2, (e.clientX - r.left) * 320 / r.width)), Math.min(128, Math.max(2, (e.clientY - r.top) * 130 / r.height))]; };
  el.addEventListener('pointerdown', e => { e.stopPropagation(); if (id >= 0) return; id = e.pointerId; try { el.setPointerCapture(id); } catch { /* */ } S.push([nq(e)]); p = document.createElementNS(NS, 'path'); s.append(p); el.classList.add('bor'); });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const l = S[S.length - 1]; for (const q of e.getCoalescedEvents?.() ?? [e]) l.push(nq(q)); p!.setAttribute('d', yol(l)); });
  const t = (e: PointerEvent): void => { if (e.pointerId !== id) return; id = -1; if (S[S.length - 1].length < 3) { S.pop(); p!.remove(); } ozgar(S); };
  el.addEventListener('pointerup', t); el.addEventListener('pointercancel', t);
  return { el, S, tozala: () => { S.length = 0; s.replaceChildren(); el.classList.remove('bor'); ozgar(S); } };
}
