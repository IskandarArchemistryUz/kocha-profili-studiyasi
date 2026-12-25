/** 25.12: brauzer 3D (WebGL) ocholmasa. Oldin muharrir yarim yigʻilgan holda qolardi: ekran boʻsh, tugmalar bosilsa
 *  «reading 'setView'», «reading 'flush'» xatolari chiqardi. Endi oʻrniga sababi va chorasi yozilgan oyna. */
import { h } from './dom';
import { tr } from '../i18n';

export const glXatomi = (e: unknown): boolean => /creating WebGL context/i.test((e as Error | undefined)?.message ?? '');

export function glYoq(root: HTMLElement): void {
  root.replaceChildren(h('div', { id: 'glYoq', class: 'glyoq', role: 'alert' },
    h('h1', {}, tr('3D sahna ochilmadi')),
    h('p', {}, tr('Brauzer videokartadan foydalana olmadi. Loyihangizga tegilmadi, u joyida.')),
    h('p', { class: 'glyoq-iz' }, tr('Qayta urinib koʻring. Yordam bermasa, ortiqcha oynalarni yoping va brauzerni qayta ishga tushiring, keyin brauzer sozlamalarida «Apparat tezlatish» yoqilganini tekshiring.')),
    h('div', { class: 'glyoq-t' },
      h('button', { class: 'btn primary', id: 'glQayta', type: 'button', onclick: () => location.reload() }, tr('Qayta urinish')),   // toʻliq qayta yuklash: Chrome bloklagan 3D ruxsati ham shunda tiklanadi
      h('a', { class: 'btn', href: '#/' }, tr('Loyihalarim')))));
}
