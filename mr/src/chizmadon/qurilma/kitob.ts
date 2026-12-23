/**
 * Varaqlar kitobi: varaq chap chetidan bukilib ochiladi, kattalashtirilganda bitta kamera. Uzoqdagi varaq — tayyor surat (umumiy.ts), ochiq
 * turgan varaq va keyingisi — toʻliq vektor chizma: qancha yaqinlashtirilsa ham aniq.
 */
import { h } from '../../ui/dom';
import { yur } from '../../ui/telefon/qism';
import { barmoq, type Barmoq, type Nq } from '../../ui/telefon/barmoq';
import { chek, type ChzHost, type Suratlar } from './umumiy';
import type { Quti } from './bolak';

const SW = 1000;
export type Joy = [number, number, number, number];   // chap, tepa, en, boʻy
export interface Kamera { x: number; y: number; k: number }
export interface KitobO {
  /** butun varaq turadigan joy va oʻqish oynasi, px */ joy(): Joy; oqJoy(): Joy;
  /** joriy varaqning boʻlaklari */ bolaklar(): Quti[];
  ozgardi(i: number): void; surildi(p: number): void; kam?(): void; /** varaq elementi yangilandi: nishonlar shu yerda qoʻyiladi */ bezak(e: HTMLElement, i: number): void;
  /** vektor chizma qoʻyildi */ chizildi?(i: number): void;
  teg(b: number, u: Nq, p: Nq): void; ikki(b: number): void; uzun?(u: Nq): void; yon(d: 1 | -1): void; kirdi(): void; chiqdi(): void;
  /** planshet: surishni ekranning oʻzi oladi (parda, boʻlak) */ bos?(p: Nq): void; sur?(dx: number, dy: number): boolean; qoy?(s: boolean): boolean; qalam?: Barmoq['qalam'];
}
export interface Kitob {
  el: HTMLElement; st: HTMLElement; p(): number; joriy(): number; qoy(x: number): void; bor(i: number, ms?: number, tugadi?: () => void): void;
  C(): Kamera; uch(T: Kamera, ms?: number, tugadi?: () => void): void; butun(): Kamera; blokka(i: number, ms?: number): void; chiq(ms?: number): void; oqish(): boolean; tanB(): number;
  nuqta(u: number, v: number): [number, number]; ichida(x: number, y: number): [number, number]; varaq(): HTMLElement | null; chizma(): SVGSVGElement | null; boy(): number;
  kursat(b: Quti | null): void; yangila(): void; suratKeldi(i: number): void; olcha(): void; dispose(): void;
}
export function kitob(ota: HTMLElement, H: ChzHost, S: Suratlar, o: KitobO): Kitob {
  const st = h('div', { class: 'kts' }), el = h('div', { class: 'ktb' }, st), bl = h('div', { class: 'kbl', hidden: true }); st.append(bl); ota.append(el);
  interface V { e: HTMLElement; cv: HTMLCanvasElement; t: HTMLElement; im: string; sur: unknown }
  const P = new Map<number, V>(); let p = 0, joriyI = -1, C: Kamera = { x: 0, y: 0, k: 0.39 }, oq = false, tanB = -1, tP = (): void => undefined, tC = (): void => undefined, yonga = 0, ort = 0, ct = 0, tirik = true;
  const n = (): number => H.soni(), joriy = (): number => chek(Math.round(p), 0, Math.max(0, n() - 1)), SH = (): number => { const v = H.varaq(joriy()); return v ? SW * v.h / v.w : 707; };

  function yarat(i: number): V {
    const cv = h('canvas', { class: 'kvp', 'aria-hidden': 'true' }), t = h('div', { class: 'kvt' }), e = h('div', { class: 'kvr', 'data-varaq': i }, cv, t, h('i', { class: 'kso' })), v: V = { e, cv, t, im: '', sur: null };
    P.set(i, v); st.append(e); surat(i, v); o.bezak(e, i); return v;
  }
  function surat(i: number, v: V): void { const m = H.varaq(i); v.e.style.aspectRatio = `${m.w}/${m.h}`; const s = S.ol(i); if (!s || v.sur === s) return; v.sur = s; v.cv.width = s.cv.width; v.cv.height = s.cv.height; v.cv.getContext('2d')!.drawImage(s.cv, 0, 0); }
  /** toʻliq chizma: joriy varaq, tinchigach keyingisi; qolganlarida xotira boʻshatiladi */
  function chizma(i: number): void {
    const v = P.get(i); if (!v || i >= n()) return; const im = H.imzo(i); if (v.im === im) return; v.im = im;
    v.t.innerHTML = H.svg(i, `q${i}`); const s = v.t.firstElementChild; s?.removeAttribute('width'); s?.removeAttribute('height'); v.e.classList.add('toliq'); o.chizildi?.(i);
  }
  function tinch(): void { clearTimeout(ct); ct = window.setTimeout(() => { if (!tirik) return; const i = joriy(); chizma(i); ct = window.setTimeout(() => { if (tirik && joriy() === i) chizma(i + 1); }, 260); }, 90); }

  function qoy(x: number): void {
    const N = n(); if (!N) { P.forEach(v => v.e.remove()); P.clear(); return; }
    p = chek(x, -0.22, N - 0.78); const i = Math.floor(chek(p, 0, N - 1)), f = p < 0 ? 0 : p - i;
    for (const k of [...P.keys()]) if (k < i - 1 || k > i + 2 || k >= N) { P.get(k)!.e.remove(); P.delete(k); }
    for (let j = Math.max(0, i - 1); j <= Math.min(N - 1, i + 2); j++) {
      const v = P.get(j) ?? yarat(j), t = j < i ? 1 : j === i ? f : 0, s = v.e.style; s.zIndex = String(100 - j); s.visibility = t >= 0.999 ? 'hidden' : ''; s.transform = t > 0 ? `perspective(2400px) rotateY(${(-112 * t).toFixed(2)}deg)` : ''; s.opacity = t > 0.82 ? String((1 - t) / 0.18) : '';
      v.e.querySelector<HTMLElement>('.kso')!.style.opacity = j === i + 1 ? String(f > 0 ? (1 - f) * 0.5 : 0) : j === i ? String(f * 0.42) : '0';
    }
    st.style.setProperty('--ort', p < 0 ? `${-p * 60}px` : '0px');
    const q = joriy(); if (q !== joriyI) { joriyI = q; bl.hidden = true; tanB = -1; o.ozgardi(q); } tinch(); o.surildi(p);
  }
  function bor(i: number, ms?: number, tugadi?: () => void): void { tP(); const a = p, b = chek(i, 0, n() - 1); tP = yur(ms ?? Math.min(1500, 300 + 90 * Math.abs(b - a)), t => qoy(a + (b - a) * t), tugadi); }

  /* ---------- kamera ---------- */
  function kam(): void { st.style.transform = `translate(${C.x.toFixed(2)}px,${C.y.toFixed(2)}px) scale(${C.k.toFixed(5)})`; st.style.setProperty('--ik', String(1 / C.k)); o.kam?.(); }
  function sig(b: Quti, j: Joy, ki = 0): Kamera { const bw = (b[2] - b[0]) * SW, bh = (b[3] - b[1]) * SH(); let k = Math.min(j[2] / bw, j[3] / bh); if (ki) k = Math.min(j[3] / bh, k * ki); return { k, x: j[0] + (j[2] - bw * k) / 2 - b[0] * SW * k, y: j[1] + (j[3] - bh * k) / 2 - b[1] * SH() * k }; }
  function uch(T: Kamera, ms = 480, tugadi?: () => void): void { tC(); const a = { ...C }; tC = yur(ms, t => { C.k = a.k * (T.k / a.k) ** t; const q = Math.abs(T.k - a.k) < 1e-6 ? t : (C.k - a.k) / (T.k - a.k); C.x = a.x + (T.x - a.x) * q; C.y = a.y + (T.y - a.y) * q; kam(); }, tugadi); }
  const butun = (): Kamera => sig([0, 0, 1, 1], o.joy()), kattami = (): boolean => oq || C.k > butun().k * 1.03;
  function blokka(i: number, ms?: number): void { const b = o.bolaklar()[i]; if (!b) return; chizma(joriy()); tanB = i; oq = true; uch(sig(b, o.oqJoy()), ms); }
  function chiq(ms = 440): void { oq = false; tanB = -1; uch(butun(), ms); }
  const ichida = (x: number, y: number): [number, number] => [(x - C.x) / C.k / SW, (y - C.y) / C.k / SH()], nuqta = (u: number, v: number): [number, number] => [C.x + u * SW * C.k, C.y + v * SH() * C.k];
  const top = (u: number, v: number): number => { let e = -1, m = 9; o.bolaklar().forEach((b, i) => { if (u >= b[0] - 0.008 && u <= b[2] + 0.008 && v >= b[1] - 0.01 && v <= b[3] + 0.01) { const s = (b[2] - b[0]) * (b[3] - b[1]); if (s < m) { m = s; e = i; } } }); return e; };
  /** varaq ekrandan chiqib ketmaydi */
  function chegara(ms: number): void { const j = o.oqJoy(), w = SW * C.k, b = SH() * C.k, T = { k: C.k, x: w <= j[2] ? j[0] + (j[2] - w) / 2 : chek(C.x, j[0] + j[2] - w - 12, j[0] + 12), y: b <= j[3] ? j[1] + (j[3] - b) / 2 : chek(C.y, j[1] + j[3] - b - 12, j[1] + 12) }; if (Math.abs(T.x - C.x) + Math.abs(T.y - C.y) > 0.5) uch(T, ms); }

  barmoq(el, {
    qalam: o.qalam,
    bos: q => { tC(); tP(); yonga = 0; ort = 0; o.bos?.(q); },
    sur: (dx, dy) => {
      if (o.sur?.(dx, dy)) return;
      if (kattami()) { C.x += dx; C.y += dy; const j = o.oqJoy(), b = tanB >= 0 ? o.bolaklar()[tanB] ?? [0, 0, 1, 1] : [0, 0, 1, 1], w = SW * C.k, x0 = C.x + b[0] * w, x1 = C.x + b[2] * w; if ((x1 < j[0] + j[2] - 6 && dx < 0) || (x0 > j[0] + 6 && dx > 0)) ort -= dx; kam(); return; }
      if (!yonga) yonga = Math.abs(dx) >= Math.abs(dy) ? 1 : 2; if (yonga === 1) qoy(p - dx / (o.joy()[2] * 0.82));
    },
    qoy: (vx, vy, s) => {
      if (o.qoy?.(s)) return; if (!s) { if (!kattami() && Math.abs(p - Math.round(p)) > 0.001) bor(joriy(), 260); return; }
      if (kattami()) { if (oq && tanB >= 0 && (Math.abs(ort) > 46 || (Math.abs(vx) > 0.9 && Math.abs(ort) > 8))) { o.yon(ort > 0 ? 1 : -1); return; } uch({ k: C.k, x: C.x + vx * 120, y: C.y + vy * 120 }, 300, () => chegara(220)); return; }
      bor(Math.abs(vx) > 0.35 ? (vx < 0 ? Math.ceil(p) : Math.floor(p)) : Math.round(p), 340);
    },
    teg: q => { const u = ichida(q.x, q.y); o.teg(top(u[0], u[1]), { x: u[0], y: u[1] }, q); }, ikki: q => { const u = ichida(q.x, q.y); o.ikki(top(u[0], u[1])); },
    uzun: o.uzun ? q => { const u = ichida(q.x, q.y); if (u[0] > 0 && u[0] < 1 && u[1] > 0 && u[1] < 1) o.uzun!({ x: u[0], y: u[1] }); } : undefined,
    chim: g => { tC(); const b = butun().k, k = chek(C.k * g.k, b * 0.82, Math.max(7, b * 9)), r = k / C.k; C.x = g.x + g.dx - (g.x - C.x) * r; C.y = g.y + g.dy - (g.y - C.y) * r; C.k = k; kam(); if (!oq && k > b * 1.12) { oq = true; tanB = -1; chizma(joriy()); o.kirdi(); } },
    chimT: () => { if (C.k < butun().k * 1.08) { const edi = oq; chiq(260); if (edi) o.chiqdi(); } else chegara(220); },
  });
  C = butun(); kam();
  return {
    el, st, qoy, bor, p: () => p, joriy, C: () => C, uch, butun, blokka, chiq, oqish: () => oq, tanB: () => tanB, nuqta, ichida, boy: SH,
    varaq: () => P.get(joriy())?.e ?? null, chizma: () => P.get(joriy())?.t.querySelector('svg') ?? null,
    kursat: b => { bl.hidden = !b; if (b) bl.style.cssText = `left:${b[0] * SW}px;top:${b[1] * SH()}px;width:${(b[2] - b[0]) * SW}px;height:${(b[3] - b[1]) * SH()}px`; },
    yangila: () => { joriyI = -1; P.forEach((v, i) => { if (i < n()) { surat(i, v); if (v.im && v.im !== H.imzo(i)) { v.im = ''; if (i === joriy() || i === joriy() + 1) chizma(i); else { v.t.replaceChildren(); v.e.classList.remove('toliq'); } } o.bezak(v.e, i); } }); qoy(p); },
    suratKeldi: i => { const v = P.get(i); if (v) surat(i, v); },
    olcha: () => { tC(); const b = tanB >= 0 ? o.bolaklar()[tanB] : null; C = oq && b ? sig(b, o.oqJoy()) : butun(); if (!b) oq = false; kam(); },
    dispose: () => { tirik = false; clearTimeout(ct); tP(); tC(); el.remove(); },
  };
}
