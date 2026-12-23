/**
 * Master reja planshetda (23.12.2026, egasi: «Ilova kodini boshlasa boʻladi»). Asos — tasdiqlangan prototip.
 * Planshet — ish: muharrirning oʻzi, faqat boshqacha joylashgan. Barmoq chizmani suradi, qalam chizadi;
 * qadamlar bitta ustunda (barmoq bilan suriladi), panel oʻngda yoki chap qoʻl uchun chapda, tik holatda pastda.
 * Raqamlar — muharrirning oʻz hisobidan. Hamma asbob joyida: kam ishlatiladiganlari «⋯» ichida.
 */
import '../telefon/telefon.css';
import './planshet.css';
import { h, svgIcon, fmt, toast } from '../dom';
import { tr } from '../../i18n';
import { sokin } from '../kolba';
import { frame, type XY } from '../../core/geo';
import { bLevels } from '../../core/levels';
import type { Building, Project } from '../../core/doc';
import type { Computed } from '../../workers/compute';
import type { Scene3D } from '../../scene/scene';
import { logoSvg } from '../logo';
import { IK, ib, chizgich, yur } from '../telefon/qism';
import { tani } from './siyoh';

export interface PlanshetHost {
  root: HTMLElement; stage: HTMLElement; host: HTMLElement; rail: HTMLElement; scene: Scene3D;
  /** muharrirning oʻz tugmalari: tepa chiziqqa va «⋯» ga koʻchiriladi */
  top: HTMLElement; seg: HTMLElement; name: HTMLElement; save: HTMLElement;
  doc(): Project; last(): Computed | null; zichlik(): string | undefined; mosEmas(): number;
  qadam(): string; qadamga(id: string): void; panelOchiq(): boolean;
  tanlangan(): Building | null; qavat(id: string, n: number, kalit: string): void;
  bekor(): void; bekormi(): boolean;
  /** qalam shu joyda boshqa ish qilyapti: chizish asbobi, tutqich yoki tanlangan bino */
  band(x: number, y: number): boolean;
  kocha(o: XY[]): void; chegara(r: XY[]): void; izoh(p: XY): void; izohlar(): void;
  meyorlar(): void; raqamlar(): void; chiqish(): void; toliq(): void;
}
export interface Planshet { /** hisob — raqamlar ham yangilansin */ yangila(hisob?: boolean): void; kuzat(): void; readonly qalamda: boolean; dispose(): void }

const UST = 52, QAD = 60, YON = 312, PAST = 340, CHAP = 'lab-chapqol', NS = 'http://www.w3.org/2000/svg';
const QALAM = '<path d="M4 20l1.2-4.6L16.4 4.2a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z"/><path d="M14 6.6l3.4 3.4"/>', BEKOR = '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', UY = '<path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/>';
const oqi = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const yoz = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* */ } };

export function planshet(H: PlanshetHost): Planshet {
  const S = H.scene, c = S.renderer.domElement, og: (() => void)[] = [];
  const ting = <K extends keyof WindowEventMap>(el: EventTarget, t: K | string, f: (e: never) => void, o?: AddEventListenerOptions | boolean): void => { el.addEventListener(t, f as EventListener, o); og.push(() => el.removeEventListener(t, f as EventListener, o)); };
  let chap = oqi(CHAP) === '1', qalam = false, tirik = true;
  const tik = (): boolean => innerHeight > innerWidth;
  document.documentElement.classList.add('plan-html');

  /* ---------- tepa chiziq ---------- */
  const son = (id: string, t: string): [HTMLElement, HTMLElement] => { const b = h('b', { 'data-son': id }, '—'); return [h('span', {}, b, ' ', t), b]; };
  const [aptE, apt] = son('apt', tr('xonadon')), [gfaE, gfa] = son('gfa', tr('ming m²')), [zichE, zich] = son('zich', tr('m²/ga'));
  const raqam = h('button', { type: 'button', class: 'pl-raqam', id: 'plRaqam', 'aria-label': tr('Barcha koʻrsatkichlar'), onclick: H.raqamlar }, aptE, gfaE, zichE);
  const mosN = h('b', { 'data-son': 'mos' }, '—'), mos = h('button', { type: 'button', class: 'pl-mos', id: 'plMeyor', onclick: H.meyorlar }, mosN, ' ', tr('mos emas'));
  const bekor = ib(BEKOR, tr('Bekor qilish (Ctrl+Z)'), H.bekor, { id: 'plBekor' }), qal = ib(QALAM, tr('Qalam'), () => qalamQoy(!qalam), { id: 'plQalam', 'aria-pressed': 'false' });
  const yana = h('div', { class: 'pl-yana', hidden: true, role: 'dialog', 'aria-label': tr('Yana') }), yanaB = ib(IK.nuqta, tr('Yana'), () => yanaQoy(yana.hidden), { id: 'plYana', 'aria-expanded': 'false' });
  const ol = (s: string): HTMLElement | null => H.top.querySelector<HTMLElement>(s);
  const ust = h('div', { class: 'pl-ust' },
    h('button', { type: 'button', class: 'pl-logo', id: 'plLoyihalar', 'aria-label': tr('Loyihalar'), title: tr('Loyihalar'), onclick: H.chiqish }, logoSvg(24)),
    h('div', { class: 'pl-nom' }, H.name, H.save), h('div', { class: 'pl-orta' }, raqam, mos),
    bekor, qal, ib(IK.savol, tr('Izohlar va dahalar'), H.izohlar, { id: 'plIzoh' }), ol('.ibx'), yanaB, ol('#prefPop'));
  const qator = (matn: string, el: HTMLElement | null): HTMLElement | null => el && h('div', { class: 'pl-yq' }, matn ? h('span', {}, matn) : null, el);
  const chapB = h('button', { type: 'button', class: 'pl-yt', id: 'plChap', role: 'switch', 'aria-checked': String(chap), onclick: () => { chap = !chap; yoz(CHAP, chap ? '1' : '0'); chapB.setAttribute('aria-checked', String(chap)); yanaQoy(false); joylash(); uy(420); } }, h('span', {}, tr('Panel chapda')), h('i', { class: 'pl-kalit' }));
  yana.append(...[qator('', ol('#svcPop')), qator('', ol('#agentBtn, .agbtn')), qator('', ol('#presPop')), qator('', ol('#teamPop')), qator(tr('Kamera'), ol('.camb')), qator('', ol('#eskizPop')), qator('', ol('#acctBox')), chapB,
    h('button', { type: 'button', class: 'pl-yt', id: 'plToliq', onclick: H.toliq }, h('span', {}, tr('Toʻliq koʻrinish')), svgIcon(IK.ekran))].filter((x): x is HTMLElement => !!x));
  function yanaQoy(b: boolean): void { yana.hidden = !b; yanaB.setAttribute('aria-expanded', String(b)); }
  ting(document, 'pointerdown', (e: PointerEvent) => { if (!yana.hidden && !yana.contains(e.target as Node) && !yanaB.contains(e.target as Node) && !(e.target as Element).closest?.('.pop')) yanaQoy(false); }, true);
  ting(yana, 'click', (e: MouseEvent) => { if ((e.target as Element).closest('#agentBtn,.agbtn,.pl-yt')) yanaQoy(false); });
  ting(document, 'click', (e: MouseEvent) => { if (!yana.hidden && (e.target as Element).closest?.('.pop .mi')) yanaQoy(false); }, true);

  /* ---------- qadamlar ustuni: bosish — oʻsha qadam, surish — nomi chiqib, qoʻyib yuborilganda ochiladi ---------- */
  const ch = h('i', { class: 'pl-ch', 'aria-hidden': 'true' }), qn = h('span', { class: 'pl-qn', 'aria-hidden': 'true' });
  const QB = (): HTMLElement[] => [...H.rail.querySelectorAll<HTMLElement>('[data-step]')];
  const yaqin = (x: number, y: number): HTMLElement | undefined => { const t = tik(); let m: HTMLElement | undefined, bd = Infinity; for (const b of QB()) { const r = b.getBoundingClientRect(), d = Math.abs(t ? r.left + r.width / 2 - x : r.top + r.height / 2 - y); if (d < bd) { bd = d; m = b; } } return m; };
  let q0: { id: number; x: number; y: number; s: boolean; b?: HTMLElement } | null = null, yut = false, ozim = false, yutT = 0;
  function ustunChiz(b?: HTMLElement): void {
    const B = QB(), j = b ?? B.find(x => x.getAttribute('aria-current') === 'step'), i = j ? B.indexOf(j) : -1, t = tik(), R = H.rail.getBoundingClientRect(); if (i < 0 || !R.width) return;
    B.forEach((x, k) => { x.classList.toggle('pl-bor', k <= i); x.classList.toggle('pl-shu', k === i); });
    const r = j!.getBoundingClientRect(), k = t ? (r.right - R.left) / R.width : (r.bottom - R.top) / R.height;
    ch.style.transform = t ? `scaleX(${k})` : `scaleY(${k})`; qn.classList.toggle('bor', !!b);
    if (b) { qn.textContent = (b.getAttribute('aria-label') ?? '').replace(/^\d+\.\s*/, '').split(' — ')[0]; qn.style.cssText = t ? `left:${Math.min(innerWidth - 90, Math.max(90, r.left + r.width / 2))}px` : `top:${r.top + r.height / 2}px`; }
  }
  ting(H.rail, 'pointerdown', (e: PointerEvent) => { if (q0 || e.button > 0) return; yut = false; q0 = { id: e.pointerId, x: e.clientX, y: e.clientY, s: false }; });
  ting(window, 'pointermove', (e: PointerEvent) => { if (!q0 || e.pointerId !== q0.id) return; if (!q0.s) { if (Math.hypot(e.clientX - q0.x, e.clientY - q0.y) < 9) return; q0.s = true; try { H.rail.setPointerCapture(e.pointerId); } catch { /* */ } } const b = yaqin(e.clientX, e.clientY); if (b && b !== q0.b) { if (q0.b && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(4); q0.b = b; ustunChiz(b); } });
  const qoyib = (e: PointerEvent): void => { if (!q0 || e.pointerId !== q0.id) return; const q = q0; q0 = null; if (e.type !== 'pointerup' && !q.s) return;
    // bosish ham shu yerda: hisob tugab ustun qayta chizilsa, brauzerning «click» hodisasi yoʻqolib qolardi
    if (!q.s) { ozim = true; yaqin(e.clientX, e.clientY)?.click(); ozim = false; }
    yut = true; clearTimeout(yutT); yutT = window.setTimeout(() => { yut = false; }, 350); if (!q.s) return; qn.classList.remove('bor'); if (e.type === 'pointerup' && q.b?.dataset.step && q.b.dataset.step !== H.qadam()) H.qadamga(q.b.dataset.step); ustunChiz(); };
  ting(window, 'pointerup', qoyib); ting(window, 'pointercancel', qoyib);
  ting(H.rail, 'click', (e: MouseEvent) => { if (yut && !ozim) { e.stopPropagation(); e.preventDefault(); yut = false; } }, true);

  /* ---------- joylashuv: ochiq joy va chizmani unga sigʻdirish ---------- */
  function joylash(): void {
    const t = tik(), p = H.panelOchiq(), R = H.root.classList; R.toggle('pl-tik', t); R.toggle('pl-chap', chap && !t); R.toggle('pl-yopiq', !p); document.documentElement.classList.toggle('pl-chapda', chap && !t); document.documentElement.classList.toggle('pl-tikda', t);
    const y = p ? YON : 0, I = t ? { left: 0, right: 0, bottom: QAD + (p ? PAST : 0) } : { left: chap ? y : QAD, right: chap ? QAD : y, bottom: 0 };
    S.viewInset = { ...I, top: UST }; for (const [k, v] of Object.entries(I)) H.root.style.setProperty(`--o-${k}`, `${v}px`);
  }
  const nuqtalar = (): [number, number, number][] => { const d = H.doc(), f = frame(d.origin), z = S.mode === 'plan' ? 0 : 24, r = (d.site?.rings[0] ?? []).map(p => f.toLocal(p)); return r.flatMap(p => { const g = S.H(p[0], p[1]); return (z ? [[p[0], p[1], g], [p[0], p[1], g + z]] : [[p[0], p[1], g]]) as [number, number, number][]; }); };
  function uy(ms = 520): void { const P = nuqtalar(); if (P.length && S.mode !== 'persp') S.sigdir(P, sokin() ? 0 : ms, 0.05); else S.frameDoc(H.doc()); }
  const uyB = ib(UY, tr('Loyihani koʻrsatish'), () => uy(), { id: 'plUy' });
  let rt = 0; ting(window, 'resize', () => { clearTimeout(rt); rt = window.setTimeout(() => { if (!tirik) return; const t = H.root.classList.contains('pl-tik'); joylash(); ustunChiz(); if (t !== tik()) uy(420); }, 120); });

  /* ---------- qalam ---------- */
  const siy = document.createElementNS(NS, 'svg'); siy.setAttribute('class', 'pl-siyoh'); siy.setAttribute('aria-hidden', 'true');
  let j: { id: number; E: XY[]; P: XY[]; el: SVGPathElement } | null = null; const bosilgan = new Set<number>();
  const yol = (E: XY[]): string => E.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  function qalamQoy(b: boolean): void { qalam = b; qal.setAttribute('aria-pressed', String(b)); H.root.classList.toggle('pl-qalam', b); if (b) toast(H.qadam() === 'kocha' ? tr('Chiziq torting: yangi koʻcha chiqadi') : tr('Joyni aylantirib chizing: izoh ochiladi')); }
  function och(el: SVGPathElement, ms = 420): void { yur(ms, e => { el.style.opacity = String(1 - e); }, () => el.remove()); }
  function tashla(): void { if (!j) return; j.el.remove(); j = null; S.setOrbit(true); }
  ting(c, 'pointerdown', (e: PointerEvent) => {
    bosilgan.add(e.pointerId); if (j) { tashla(); return; }   // ikkinchi barmoq — chizish emas, surish
    if (bosilgan.size > 1 || e.button > 0 || !(qalam || e.pointerType === 'pen') || H.band(e.clientX, e.clientY)) return;
    const p = S.pick(e.clientX, e.clientY); if (!p) return; const r = c.getBoundingClientRect(), el = document.createElementNS(NS, 'path'); siy.append(el);
    j = { id: e.pointerId, E: [[e.clientX - r.left, e.clientY - r.top]], P: [p], el }; S.setOrbit(false); try { c.setPointerCapture(e.pointerId); } catch { /* */ }
  }, true);
  ting(c, 'pointermove', (e: PointerEvent) => {
    if (!j || e.pointerId !== j.id) return; const r = c.getBoundingClientRect();
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const x = q.clientX - r.left, y = q.clientY - r.top, z = j.E[j.E.length - 1]; if (Math.hypot(x - z[0], y - z[1]) < 2) continue; const p = S.pick(q.clientX, q.clientY); if (!p) continue; j.E.push([x, y]); j.P.push(p); }
    j.el.setAttribute('d', yol(j.E));
  }, true);
  const tugat = (e: PointerEvent): void => {
    bosilgan.delete(e.pointerId); if (!j || e.pointerId !== j.id) return; const s = j; j = null; S.setOrbit(true);
    if (e.type !== 'pointerup' || s.E.length < 3) { s.el.remove(); return; }
    const t = tani(s.P), d = H.doc(), q = H.qadam();
    if (t?.tur === 'halqa') { s.el.classList.add('halqa'); s.el.setAttribute('d', yol(s.E) + 'Z'); och(s.el, 900); navigator.vibrate?.(10); if (q === 'uchastka' && !d.site) H.chegara(t.r); else H.izoh(t.m); return; }
    och(s.el); if (t && q === 'kocha' && d.site) { navigator.vibrate?.(10); H.kocha(t.o); } else if (t) toast(tr('Koʻcha 2-qadamda chiziladi. Izoh uchun joyni aylantiring'));
  };
  ting(window, 'pointerup', tugat); ting(window, 'pointercancel', tugat);

  /* ---------- tanlangan binoning qavat chizgʻichi ---------- */
  const qvt = h('div', { class: 'pl-qvt', hidden: true }); let qb = '', qf = 0, tortish = '';
  function qvtYangi(): void {
    const b = H.tanlangan(); if (!b || b.floors < 1) { qvt.hidden = true; qb = ''; return; }
    if (qb !== b.id || qf !== b.floors) { if (tortish === b.id && qb === b.id) { qf = b.floors; } else { qb = b.id; qf = b.floors;
      const id = b.id; let kalit = ''; qvt.replaceChildren(chizgich({ min: 1, max: Math.max(25, b.floors + 5), v: b.floors, nom: tr('Qavat'), birlik: tr('qavat'), id: 'plQavat', tik: true, ozgar: (n, oxirgi) => { tortish = oxirgi ? '' : id; kalit ||= `pl-${id}-${Date.now()}`; if (H.doc().buildings.find(x => x.id === id)?.floors !== n) { qf = n; H.qavat(id, n, kalit); } if (oxirgi) kalit = ''; } })); } }
    qvt.hidden = false; qvtJoy();
  }
  function qvtJoy(): void {
    const b = qvt.hidden ? null : H.tanlangan(); if (!b) return; const d = H.doc(), f = frame(d.origin), L = bLevels(d.settings, b), r = c.getBoundingClientRect(), I = S.viewInset; let x1 = -Infinity, x0 = Infinity, y0 = Infinity, y1 = -Infinity;
    for (const g of b.footprint) { const p = f.toLocal(g), z = S.H(p[0], p[1]) + L.z0; for (const u of [z, z + L.h]) { const s = S.toScreen(p[0], p[1], u); x0 = Math.min(x0, s.x - r.left); x1 = Math.max(x1, s.x - r.left); y0 = Math.min(y0, s.y - r.top); y1 = Math.max(y1, s.y - r.top); } }
    const W = 72, Q = 216, o = r.width - I.right - W - 10; let x = x1 + 14; if (x > o) x = x0 - W - 14;
    qvt.style.transform = `translate(${Math.round(Math.max(I.left + 10, Math.min(o, x)))}px,${Math.round(Math.max(UST + 10, Math.min(r.height - (I.bottom ?? 0) - Q - 10, (y0 + y1) / 2 - Q / 2)))}px)`;
  }

  H.stage.append(ust, ch, qn, yana, H.seg, uyB); H.host.append(siy, qvt); uyB.classList.add('pl-uy'); H.seg.classList.add('pl-seg');
  S.barmoq = true; joylash(); uy(0);

  let ochiqP = H.panelOchiq();
  function yangila(hisob = false): void {
    if (!tirik) return; if (ochiqP !== H.panelOchiq()) { ochiqP = !ochiqP; joylash(); }
    const L = H.last(); if (L && hisob) { const k = H.mosEmas(); apt.textContent = fmt(L.d.apartments); gfa.textContent = fmt(L.d.gfa / 1000, 1); zich.textContent = fmt(L.d.housingDensity); zich.classList.toggle('yomon', H.zichlik() === 'fail'); mosN.textContent = String(k); mosN.classList.toggle('yomon', k > 0); }
    bekor.toggleAttribute('disabled', !H.bekormi()); if (!q0?.s) ustunChiz(); qvtYangi();
  }
  yangila(true);
  return { yangila, kuzat: qvtJoy, get qalamda() { return qalam; }, dispose: () => { tirik = false; og.forEach(f => f()); document.documentElement.classList.remove('plan-html', 'pl-chapda', 'pl-tikda'); clearTimeout(rt); S.barmoq = false; S.viewInset = { left: 0, right: 0 }; } };
}
