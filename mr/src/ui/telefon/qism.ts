/** Telefon va planshet ekranlarining umumiy qismlari: surish, varaq, chizgʻich, pastki qator. Kutubxonasiz; harakat faqat foydalanuvchi amaliga javob. */
import { h, svgIcon } from '../dom';
import { sokin } from '../kolba';
import { tr } from '../../i18n';

const chek = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const IK = {
  reja: '<path d="M4 5l5-2 6 2 5-2v16l-5 2-6-2-5 2zM9 3v16M15 5v16"/>', savol: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', meyor: '<path d="M3 15L15 3l6 6L9 21zM7 11l2 2M10 8l3 3M13 5l2 2"/>', raqam: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
  yordam: '<path d="M5 7l5 5-5 5M12 18h7"/>',
  hajm: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>', yop: '<path d="M6 6l12 12M18 6L6 18"/>', chap: '<path d="M14 6l-6 6 6 6"/>', ong: '<path d="M9 6l6 6-6 6"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', yubor: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  korsat: '<path d="M8 5.500l10.500 6.500L8 18.500z"/>', qatlam: '<path d="M12 3.500l8.500 4.500-8.500 4.500L3.500 8zM3.500 12l8.500 4.500 8.500-4.500M3.500 16l8.500 4.500 8.500-4.500"/>',
  qosh: '<path d="M12 5v14M5 12h14"/>', nuqta: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', ekran: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  odamlar: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.6-6 6-6s6 2.4 6 6M16 5.2a3.2 3.2 0 010 5.6M17.5 14.4c2.1.7 3.5 2.7 3.5 5.6"/>', odam: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-4 3-6.4 7-6.4s7 2.4 7 6.4"/>', oy: '<path d="M20 14.5A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.5z"/>', quyosh: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>', qayta: '<path d="M5 12a7 7 0 107-7H7M10 2L7 5l3 3"/>', farq: '<path d="M8 4L4 8l4 4M4 8h12M16 12l4 4-4 4M20 16H8"/>',
};
export const ib = (ik: string, nom: string, fn: () => void, x: Record<string, string> = {}): HTMLButtonElement => h('button', { type: 'button', class: 'tel-ib', 'aria-label': nom, title: nom, onclick: fn, ...x }, svgIcon(ik));

/** 0…1 yurgizish; qaytaradi — toʻxtatish */
export function yur(ms: number, fn: (e: number) => void, tugadi?: () => void): () => void {
  if (sokin() || ms <= 0) { fn(1); tugadi?.(); return () => undefined; }
  let t0 = 0, tirik = true; const q = (t: number): void => { if (!tirik) return; t0 ||= t; const x = Math.min(1, (t - t0) / ms); fn(1 - (1 - x) ** 3); if (x < 1) requestAnimationFrame(q); else tugadi?.(); };
  requestAnimationFrame(q); return () => { tirik = false; };
}
interface Imo { bos?(): void; sur?(dx: number, dy: number): void; qoy?(vx: number, vy: number, surildi: boolean): void; teg?(e: PointerEvent): void }
/** Bitta barmoq: bosish va surish (tezligi bilan) */
export function imo(el: HTMLElement, o: Imo): void {
  let id = -1, x = 0, y = 0, x0 = 0, y0 = 0, s = false, V: [number, number, number][] = [];
  el.addEventListener('pointerdown', e => { if (id >= 0 || e.button > 0) return; id = e.pointerId; x = x0 = e.clientX; y = y0 = e.clientY; s = false; V = [[e.timeStamp, x, y]]; try { el.setPointerCapture(id); } catch { /* */ } o.bos?.(); });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (!s && Math.hypot(e.clientX - x0, e.clientY - y0) < 7) return; s = true; o.sur?.(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; V.push([e.timeStamp, x, y]); if (V.length > 6) V.shift(); });
  const t = (e: PointerEvent): void => { if (e.pointerId !== id) return; id = -1; const a = V[0], z = V[V.length - 1], dt = Math.max(16, z[0] - a[0]), tur = e.timeStamp - z[0] > 70; o.qoy?.(tur ? 0 : (z[1] - a[1]) / dt, tur ? 0 : (z[2] - a[2]) / dt, s); if (!s && e.type === 'pointerup') o.teg?.(e); };
  el.addEventListener('pointerup', t); el.addEventListener('pointercancel', t);
}

/** Pastdan chiqadigan varaq. nuqta — balandliklar: px yoki ekran ulushi */
export interface Varaq { el: HTMLElement; vq: HTMLElement; qoy(bolalar: (Node | null | false)[], nuqta: number[], i?: number): void; /** mazmunni joyida yangilash: balandlik va oʻqilgan joy saqlanadi */ almash(bolalar: (Node | null | false)[]): void; bor(i: number): void; bal(): number; dispose(): void }
export function varaq(ota: HTMLElement, past: number, surildi: (b: number, qolda: boolean) => void): Varaq {
  const tn = h('div', { class: 'tel-tn' }), ds = h('button', { type: 'button', class: 'tel-dst', 'aria-label': tr('Varaq balandligi') }), vq = h('div', { class: 'tel-vq' }, ds, tn), el = h('div', { class: 'tel-varaq' }, vq);
  ota.append(el); let N = [92], T = [92], y = 0, joy = 0, qolda = false, tox = (): void => undefined;
  const olcha = (): void => { const B = ota.clientHeight - past; T = N.map(n => (n <= 1 ? Math.round(B * n) : n)); vq.style.height = `${T[T.length - 1]}px`; };
  const qoy = (b: number): void => { y = b; vq.style.transform = `translateY(${T[T.length - 1] - b}px)`; tn.style.paddingBottom = `${Math.max(20, T[T.length - 1] - b + 20)}px`; ota.style.setProperty('--vq', `${b}px`); surildi(b, qolda); };
  const bor = (i: number, ms = 320): void => { olcha(); joy = chek(i, 0, T.length - 1); const a = y, b = T[joy]; tox(); tox = yur(ms, e => qoy(a + (b - a) * e)); };
  const tashla = (vy: number): void => { const u = y - vy * 190; let m = 0; T.forEach((q, i) => { if (Math.abs(q - u) < Math.abs(T[m] - u)) m = i; }); bor(m, 280); };
  const tort = (dy: number): void => qoy(chek(y - dy, Math.min(T[0], 60), T[T.length - 1]));
  imo(ds, { bos: () => { tox(); qolda = true; }, sur: (_, dy) => tort(dy), qoy: (_, vy, s) => { if (s) tashla(vy); }, teg: () => bor(joy >= T.length - 1 ? 0 : joy + 1) });
  ds.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); qolda = true; bor(joy >= T.length - 1 ? 0 : joy + 1); } });
  // mazmun tepada turganda pastga tortilsa, varaqning oʻzi tushadi
  let ty = 0, ush = false;
  tn.addEventListener('touchstart', e => { ty = e.touches[0].clientY; ush = false; }, { passive: true });
  tn.addEventListener('touchmove', e => { const d = e.touches[0].clientY - ty; if (!ush && tn.scrollTop <= 0 && d > 8 && !(e.target as Element).closest('.tel-cz,.tel-qator,.ag-log,textarea')) ush = true; if (ush) { qolda = true; if (e.cancelable) e.preventDefault(); tort(d); ty = e.touches[0].clientY; } }, { passive: false });
  tn.addEventListener('touchend', () => { if (ush) { ush = false; tashla(0); } });
  const ro = new ResizeObserver(() => { olcha(); tox(); qoy(T[Math.min(joy, T.length - 1)]); }); ro.observe(ota);
  return { el, vq, bor: i => { qolda = false; bor(i); }, bal: () => y, dispose: () => { tox(); ro.disconnect(); }, qoy: (b, n, i = 0) => { qolda = false; N = n; tn.replaceChildren(...b.filter((k): k is Node => !!k)); tn.scrollTop = 0; bor(i); }, almash: b => { const t = tn.scrollTop; tn.replaceChildren(...b.filter((k): k is Node => !!k)); tn.scrollTop = t; } };
}

/** Chizgʻich: tasma suriladi, nina joyida turadi */
export function chizgich(o: { min: number; max: number; v: number; nom: string; birlik: string; id: string; /** tik chizgʻich: tepaga — koʻproq (planshetda bino yonida) */ tik?: boolean; /** bir birlik eni, px (sukut 34) */ kat?: number; /** nechta birlikda bir marta raqam yoziladi */ har?: number; /** nechta birlikda bir marta chiziqcha qoʻyiladi (sukut 1) */ bel?: number; /** meʼyor oraligʻi: tasmada yashil chiziq */ me?: [number, number]; yoz?(v: number): string; ozgar(v: number, oxirgi: boolean): void }): HTMLElement {
  const KAT = o.kat ?? 34, har = o.har ?? 1, bel = o.bel ?? 1, yoz = o.yoz ?? String, T = !!o.tik, sn = h('div', { class: 'tel-cz-son' }), tas = h('div', { class: 'tel-cz-tas', 'aria-hidden': 'true' }), el = h('div', { class: `tel-cz${T ? ' tik' : ''}`, 'aria-orientation': T ? 'vertical' : 'horizontal', role: 'slider', tabindex: 0, 'data-cz': o.id, 'aria-label': o.nom, 'aria-valuemin': o.min, 'aria-valuemax': o.max }, sn, h('div', { class: 'tel-cz-oyna' }, tas), h('i', { class: 'tel-cz-nina' }));
  if (o.me && !T) { const a = Math.max(o.min, o.me[0]), b = Math.min(o.max, o.me[1]); if (b > a) tas.append(h('i', { class: 'me', style: `left:${(a - o.min) * KAT}px;width:${(b - a) * KAT}px` })); }
  for (let i = o.min; i <= o.max; i++) if (!(i % bel)) tas.append(h('span', { style: `${T ? 'top' : 'left'}:${(T ? o.max - i : i - o.min) * KAT}px`, class: i % har ? 'mayda' : '' }, i % har ? '' : yoz(i)));
  let v = o.v, ox = o.v, joy = o.v, tegildi = false, tox = (): void => undefined;
  const chiz = (): void => { const k = tegildi ? Math.round(v) : v; tas.style.transform = T ? `translateY(${-(o.max - v) * KAT}px)` : `translateX(${-(v - o.min) * KAT}px)`; sn.replaceChildren(yoz(k), h('small', {}, o.birlik)); el.setAttribute('aria-valuenow', String(k)); el.setAttribute('aria-valuetext', `${yoz(k)} ${o.birlik}`.trim()); };
  const qoy = (x: number): void => { tegildi = true; v = chek(x, o.min, o.max); chiz(); const k = Math.round(v); if (k !== ox) { ox = k; navigator.userActivation?.hasBeenActive && navigator.vibrate?.(3); o.ozgar(k, false); } };
  const bor = (x: number, ms = 240): void => { tox(); const a = v, b = joy = chek(Math.round(x), o.min, o.max); tox = yur(ms, e => qoy(a + (b - a) * e), () => o.ozgar(b, true)); };
  imo(el, { bos: () => tox(), sur: (dx, dy) => qoy(v + (T ? dy : -dx) / KAT), qoy: (vx, vy, s) => { const u = T ? -vy : vx; if (s) bor(v - u * 170 / KAT, 200 + Math.min(400, Math.abs(u) * 260)); }, teg: e => { const r = el.getBoundingClientRect(); bor(v + (T ? r.top + 40 + (r.height - 40) / 2 - e.clientY : e.clientX - r.left - r.width / 2) / KAT); } });
  el.addEventListener('keydown', e => { const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 } as Record<string, number>)[e.key]; if (d) { e.preventDefault(); bor(joy + d, 120); } });
  chiz(); return el;
}
/** Surib tasdiqlash: tasodifan bosilmaydi */
export function surib(matn: string, id: string, tugadi: () => void): HTMLElement {
  const to = h('i', { class: 'to' }), tt = h('span', { class: 'tt' }, svgIcon(IK.ong)), e = h('div', { class: 'tel-sur', id, role: 'button', tabindex: 0, 'aria-label': matn }, to, h('b', {}, matn), tt); let x = 0, bitdi = false;
  const M = (): number => e.clientWidth - 56, q = (v: number): void => { x = chek(v, 0, M()); tt.style.transform = `translateX(${x}px)`; to.style.transform = `scaleX(${x > 1 ? (x + 56) / e.clientWidth : 0})`; e.classList.toggle('yarim', x > M() * .45); };
  const tam = (): void => { if (bitdi) return; bitdi = true; const a = x; yur(200, t => q(a + (M() - a) * t), () => { tt.replaceChildren(svgIcon(IK.ok)); navigator.vibrate?.(18); tugadi(); }); };
  imo(e, { sur: dx => { if (!bitdi) q(x + dx); }, qoy: (vx, _, s) => { if (bitdi || !s) return; if (x > M() * .72 || vx > .9) tam(); else { const a = x; yur(240, t => q(a * (1 - t))); } } });
  e.addEventListener('keydown', k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); tam(); } }); return e;
}
