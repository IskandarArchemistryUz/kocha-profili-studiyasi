/**
 * Bosib ushlab turish (22.12, egasi: «koʻchani ushlab turib, uni Koʻchasozga oʻtkazib tahrirlash mumkinmi»).
 * Bosilgandan 0,18 s keyin `nishon` soʻraladi: u yozuv qaytarsa — halqa chiqadi, 0,62 s da toʻladi va `tugadi` chaqiriladi.
 * Qoʻl 6 px dan koʻp surilsa, koʻtarilsa, ikkinchi barmoq tegsa, gʻildirak aylansa yoki Esc bosilsa — bekor: sahna avvalgidek
 * aylanadi, qisqa bosish avvalgidek tanlaydi.
 */
import './ushlash.css';
import { h } from './dom';

export const CHIQISH = 180, TOLISH = 620, SURILISH = 6;

export function ushlash(e: PointerEvent, nishon: () => string | null, tugadi: () => void): void {
  const x = e.clientX, y = e.clientY, barmoq = e.pointerType === 'touch';
  let el: HTMLElement | null = null, tol = 0;
  const chiq = window.setTimeout(() => {
    const yozuv = nishon(); if (yozuv == null) { bekor(); return; }
    el = h('div', { class: `ushlash${barmoq ? ' barmoq' : x > innerWidth - 260 ? ' chap' : ''}`, 'aria-hidden': 'true', style: `left:${x}px;top:${y}px;--ush-t:${TOLISH - CHIQISH}ms` });
    el.innerHTML = '<svg viewBox="0 0 56 56"><circle class="ush-iz" cx="28" cy="28" r="22"/><circle class="ush-yoy" cx="28" cy="28" r="22" pathLength="1"/></svg>';
    el.append(h('span', {}, yozuv)); document.body.append(el);
    tol = window.setTimeout(() => { yop('boldi', 240); tugadi(); }, TOLISH - CHIQISH);
  }, CHIQISH);
  function yop(holat: 'boldi' | 'bekor', ms: number): void {
    clearTimeout(chiq); clearTimeout(tol);
    removeEventListener('pointermove', surildi, true); removeEventListener('keydown', tugma, true);
    for (const t of BEKOR) removeEventListener(t, bekor, true);
    const q = el; el = null; if (q) { q.classList.add(holat); setTimeout(() => q.remove(), ms); }
  }
  function bekor(): void { yop('bekor', 140); }
  function surildi(ev: PointerEvent): void { if (Math.hypot(ev.clientX - x, ev.clientY - y) > SURILISH) bekor(); }
  function tugma(ev: KeyboardEvent): void { if (ev.key === 'Escape' && el) { ev.stopPropagation(); bekor(); } }
  addEventListener('pointermove', surildi, true); addEventListener('keydown', tugma, true);
  for (const t of BEKOR) addEventListener(t, bekor, true);
}
const BEKOR = ['pointerup', 'pointercancel', 'pointerdown', 'wheel', 'blur'] as const;
