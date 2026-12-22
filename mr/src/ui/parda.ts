/**
 * Parda — xizmat yoki loyiha ochilayotgandagi ekran (22.12.2026): toza qogʻoz, oʻrtada «Kolba» (ui/kolba.ts), suyuqligi shu xizmat rangida.
 * - chiqish: bosilgan joydan qogʻoz ekranga ochiladi, kolba darhol boshlanadi; keyingi sahifada u aynan shu lahzasidan davom etadi;
 * - kirish: sahifa tayyor boʻlishi bilan kolba logotipga yopiladi va sarlavhadagi logotip joyiga uchadi, ish maydoni ostida allaqachon ochiq;
 * - toʻgʻridan-toʻgʻri ochilganda parda faqat 0,3 s dan uzoq kutilsa koʻrinadi. Hech qachon bosishga xalaqit bermaydi (pointer-events: none).
 * Sahifa skripti (parda-sahifa.ts → public/kolba.js) va ilova moduli bitta holatni DOM orqali koʻradi: .kb-parda.
 */
import { kolba, kolbaTugat, sokin } from './kolba';

/** Suyuqlik rangi — xizmat rangi (sodda.css dagi --c bilan bir xil) */
export const RANG: Record<string, string> = {
  mr: '20,20,20', ks: '76,91,213', kt: '76,91,213', joy: '192,100,58', bg: '79,138,58', ys: '15,138,160', chz: '139,74,156', dk: '15,138,126', ren: '192,138,30', bin: '194,65,107', tr: '76,91,213',
};
const KEY = 'otish', KUT = 340;
export const tunmi = (): boolean => {
  let t: string | null = null; try { t = localStorage.getItem('mr-theme'); } catch { /* */ }
  return t === 'dark' || (t !== 'light' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);
};
export const parda = (): HTMLElement | null => document.querySelector<HTMLElement>('.kb-parda:not(.ket)');

/** yosh — kolba necha millisekunddan beri yuryapti (oldingi sahifadan davom etsa) */
function yarat(id: string, holat: 'och' | 'kut' | 'bor', yosh = 0): HTMLElement {
  parda()?.remove();
  const el = document.createElement('div'); el.className = `kb-parda ${holat}${tunmi() ? ' tun' : ''}`; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  el.dataset.t = String(Date.now() - yosh); el.dataset.id = id;
  const fon = document.createElement('div'); fon.className = 'kb-fon';
  const s = kolba(RANG[id] ?? RANG.mr, Math.round(Math.max(40, Math.min(76, innerHeight * .26))));
  s.style.setProperty('--kb-d', holat === 'kut' ? '.3s' : `${-yosh}ms`);
  el.append(fon, s); document.documentElement.append(el);   // body emas: sahifa ochilishida body oʻzi soʻnib-yonadi
  return el;
}

/** Bosilgan joydan ochiladi. from — bosilgan element */
export function pardaOch(id: string, from?: Element | null): HTMLElement {
  const el = yarat(id, 'och'), r = from?.getBoundingClientRect();
  if (r && r.width) el.style.setProperty('--kb-dan', `${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px`);
  return el;
}
/** Boshqa sahifaga oʻtishdan oldin: kolba keyingi sahifada shu lahzasidan davom etsin */
export function pardaUzat(): void { const el = parda(); if (el) try { sessionStorage.setItem(KEY, JSON.stringify({ id: el.dataset.id, t: +el.dataset.t! })); } catch { /* */ } }
/** Ochilgan sahifada: oldingi sahifadan kelgan boʻlsa davom etadi, aks holda 0,3 s dan keyin koʻrinadi */
export function pardaKel(id: string): HTMLElement {
  let o: { t: number } | null = null;
  try { o = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch { /* */ }
  const yosh = o ? Date.now() - o.t : -1;
  return yosh >= 0 && yosh < 9000 && !sokin() ? yarat(id, 'bor', yosh) : yarat(id, 'kut');
}
/** Kolba ostidagi yozuv: nom — yirik, izoh — mayda */
export function pardaYozuv(nom: string, izoh = ''): void {
  const el = parda(); if (!el) return;
  let p = el.querySelector('p'); if (!p) { p = document.createElement('p'); el.append(p); }
  p.replaceChildren(...[['b', nom], ['span', izoh]].filter(x => x[1]).map(([t, m]) => { const e = document.createElement(t!); e.textContent = m!; return e; }));
}

/** Sarlavhada koʻrinib turgan logotip (ustini boshqa oyna yopib turmagan) */
export function sarlavhaLogo(): SVGElement | null {
  for (const s of document.querySelectorAll<SVGElement>('svg.logo,svg.kb-logo,.brand svg,.eko-brand svg,.lab-brand svg,.kt-top .lg svg')) {
    if (s.closest('.kb-parda')) continue;
    const r = s.getBoundingClientRect(); if (r.height < 10 || r.height > 64 || r.top < 0 || r.top > 120 || r.left < 0 || r.right > innerWidth) continue;
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!t || t === s || s.contains(t) || t.contains(s)) return s;
  }
  return null;
}

/** Sarlavhadagi xizmat belgisiga xabar (public/sodda.css): 0 — kolba uchib kelyapti, joyi boʻsh tursin; 1 — qoʻndi, qalin chizigʻi xizmat materialidan yigʻilsin */
let kirT = 0;
function kir(h: '0' | '1'): void {
  const R = document.documentElement; R.dataset.kir = h; clearTimeout(kirT);
  if (h === '1') kirT = window.setTimeout(() => { delete R.dataset.kir; }, 700);   // harakat 0,6 s; uzoqroq tursa, sarlavha qayta chizilganda belgi ikkinchi marta yigʻilardi
}

/** Tayyor: kolba logotipga yopiladi → sarlavhadagi joyiga uchadi, qogʻoz soʻnadi. Hali koʻrinmagan boʻlsa — izsiz olinadi */
export function pardaYop(): void {
  const el = parda(); if (!el) return;
  const yosh = Date.now() - +el.dataset.t!, s = el.querySelector<SVGSVGElement>('.kolba')!, fon = el.querySelector<HTMLElement>('.kb-fon')!;
  el.classList.add('ket'); el.setAttribute('aria-hidden', 'true');
  if (el.classList.contains('kut') && yosh < KUT) { el.remove(); kir('1'); return; }
  const olib = (): void => { el.remove(); kir('1'); }, xavf = setTimeout(olib, 2500);   // animatsiya uzilib qolsa ham ekranda turib qolmaydi
  if (sokin() || document.hidden) { clearTimeout(xavf); olib(); return; }
  kir('0');
  void kolbaTugat(s, yosh < 1100 ? 240 : 420).then(() => {
    const L = sarlavhaLogo(), a = s.getBoundingClientRect(), u = a.width / 108, o = { duration: 560, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' as const };
    fon.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 60, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
    if (!L) return s.animate([{ opacity: 1 }, { opacity: 0 }], { ...o, duration: 300 }).finished;
    const b = L.getBoundingClientRect(), k = b.height / 100 / u;
    L.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 555 });   // sarlavhadagi logotip oʻrni — uchib kelayotgani uchun boʻsh
    return s.animate([{ transform: 'none' }, { transform: `translate(${b.left - a.left - 2 * u * k}px,${b.top - a.top - 2 * u * k}px) scale(${k})` }], o).finished;
  }).catch(() => {}).then(() => { clearTimeout(xavf); olib(); });
}

/** Ikki kadr oʻtgach (yangi koʻrinish chizilgach) yopiladi */
export const pardaKadr = (): void => { requestAnimationFrame(() => requestAnimationFrame(pardaYop)); };

/** Loyiha ochilishi: parda bor boʻlsa oʻshaning yozuvi, boʻlmasa 0,3 s dan keyin yangisi. Qaytaradi — yopish */
export function pardaLoyiha(izoh: string, id = 'mr'): { nom(n: string): Promise<void>; yop(): void } {
  if (!parda()) yarat(id, 'kut');
  parda()!.dataset.band = '1'; pardaYozuv('', izoh);
  // nom chizilib ulgursin: shundan keyin hisob asosiy oqimni band qiladi, kolba esa kompozitorda yuraveradi
  return { nom: n => { pardaYozuv(n, izoh); return new Promise(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); })); }); }, yop: pardaYop };
}
