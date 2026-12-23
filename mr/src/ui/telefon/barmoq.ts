/**
 * Rasm va chizma ustidagi hamma barmoq harakati bitta joyda (23.12.2026): bosish, surish, ikki barmoq, uzoq bosish, gʻildirak, qalam.
 * qism.ts dagi `imo` bitta barmoq uchun; bu yerda yaqinlashtirish barmoqlar ostidagi nuqtaga nisbatan, qalam yozayotganda kaft sezilmaydi.
 * Nuqta — element ichida, px.
 */
export interface Nq { x: number; y: number }
export interface Chim { k: number; x: number; y: number; dx: number; dy: number }
export interface Barmoq {
  bos?(p: Nq): void; sur?(dx: number, dy: number, p: Nq): void; qoy?(vx: number, vy: number, surildi: boolean): void;
  teg?(p: Nq): void; ikki?(p: Nq): void; uzun?(p: Nq): void; chim?(g: Chim): void; chimT?(): void;
  qalam?: { bos(p: Nq): void; sur(p: Nq): void; qoy(): void };
}
export const tebran = (ms = 8): void => { try { navigator.vibrate?.(ms); } catch { /* */ } };

export function barmoq(el: HTMLElement, o: Barmoq): void {
  const P = new Map<number, Nq>(); let x0 = 0, y0 = 0, s = false, kop = false, uz = 0, otT = 0, ot: Nq = { x: 0, y: 0 }, V: [number, number, number][] = [], C: { d: number; x: number; y: number } | null = null, qal = -1, gT = 0;
  const nq = (e: { clientX: number; clientY: number }): Nq => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const ikkita = (): { d: number; x: number; y: number } => { const [a, b] = [...P.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  /** uzoq bosish: sahifa band boʻlib taymer kechiksa, navbatda turgan surish hodisalari avval kelsin (aks holda surish «uzoq bosish» boʻlib qoladi) */
  const uzunKut = (p: Nq, ms: number): void => { const t0 = performance.now(); uz = window.setTimeout(() => { if (performance.now() - t0 > ms + 50) { uzunKut(p, 120); return; } if (!s && P.size === 1) { P.clear(); tebran(12); o.uzun!(p); } }, ms); };
  el.addEventListener('pointerdown', e => {
    if (e.button > 0) return; const p = nq(e); try { el.setPointerCapture(e.pointerId); } catch { /* */ }
    if (o.qalam && e.pointerType === 'pen') { if (qal < 0) { qal = e.pointerId; o.qalam.bos(p); } return; }
    if (qal >= 0 || P.size > 1) return;
    P.set(e.pointerId, p); clearTimeout(uz);
    if (P.size === 1) { x0 = p.x; y0 = p.y; s = kop = false; V = [[e.timeStamp, p.x, p.y]]; o.bos?.(p); if (o.uzun) uzunKut(p, 480); }
    else { s = kop = true; C = ikkita(); }
  });
  el.addEventListener('pointermove', e => {
    if (qal === e.pointerId) { const l = e.getCoalescedEvents?.() ?? []; for (const q of l.length ? l : [e]) o.qalam!.sur(nq(q)); return; }
    const a = P.get(e.pointerId); if (!a) return; const p = nq(e); let dx = p.x - a.x, dy = p.y - a.y;
    if (P.size > 1 && C) { P.set(e.pointerId, p); const n = ikkita(); o.chim?.({ k: n.d / (C.d || 1), x: n.x, y: n.y, dx: n.x - C.x, dy: n.y - C.y }); C = n; return; }
    if (!s) { if (Math.hypot(p.x - x0, p.y - y0) < (e.pointerType === 'mouse' ? 4 : 9)) return; s = true; clearTimeout(uz); dx = p.x - x0; dy = p.y - y0; }
    P.set(e.pointerId, p); V.push([e.timeStamp, p.x, p.y]); if (V.length > 6) V.shift(); o.sur?.(dx, dy, p);
  });
  const t = (e: PointerEvent): void => {
    if (qal === e.pointerId) { qal = -1; o.qalam!.qoy(); return; }
    const p = P.get(e.pointerId); if (!p) return; const n = P.size; P.delete(e.pointerId); clearTimeout(uz);
    if (n > 1) { C = null; const q = [...P.values()][0]; V = [[e.timeStamp, q.x, q.y]]; return; }
    const a = V[0], z = V[V.length - 1], dt = Math.max(16, z[0] - a[0]), tur = kop || e.timeStamp - z[0] > 70;
    o.qoy?.(tur ? 0 : (z[1] - a[1]) / dt, tur ? 0 : (z[2] - a[2]) / dt, s);
    if (kop) { o.chimT?.(); return; }
    if (s || e.type !== 'pointerup') return;
    if (o.ikki && e.timeStamp - otT < 300 && Math.hypot(p.x - ot.x, p.y - ot.y) < 26) { otT = 0; o.ikki(p); } else { otT = e.timeStamp; ot = p; o.teg?.(p); }
  };
  el.addEventListener('pointerup', t); el.addEventListener('pointercancel', t);
  if (o.chim) el.addEventListener('wheel', e => { e.preventDefault(); const d = Math.max(-90, Math.min(90, e.deltaY * (e.deltaMode ? 16 : 1))); o.chim!({ k: Math.exp(-d * (e.ctrlKey ? .012 : .0024)), ...nq(e), dx: 0, dy: 0 }); clearTimeout(gT); gT = window.setTimeout(() => o.chimT?.(), 160); }, { passive: false });
  if (o.uzun) el.addEventListener('contextmenu', e => e.preventDefault());
}
