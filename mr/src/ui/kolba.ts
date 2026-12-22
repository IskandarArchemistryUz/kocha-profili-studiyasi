/**
 * Archemistry yuklanish belgisi — «Kolba» (egasi 22.12.2026 da tanladi): logotip ochilib kimyo kolbasi boʻladi, tomchi tushgan sari
 * suyuqlik koʻtariladi, yana logotipga yigʻiladi. Hamma xizmatda shu bitta belgi, faqat suyuqlik rangi — xizmatniki.
 * - kolba(rang, oʻlcham) — sahifa, loyiha (ui/parda.ts), rasm yuklanishi;  - sirkul(oʻlcham) — oʻsha belgi tugma yoki qator ichida (suyuqlik — yozuv rangida);
 * - kolbaTugat(svg) — ish tugadi: istalgan lahzadan silliq logotipga yopiladi;  - kolbaUlush(svg, 0…1) — ulushi maʼlum ish: suyuqlik sathi.
 * «Harakatni kamaytirish»da belgi harakatsiz (yarim toʻla kolba). Shakli — kolba-shakl.ts, harakati — kolba.css.
 */
import './kolba.css';
import { kolbaIchi, sath } from './kolba-shakl';

const NS = 'http://www.w3.org/2000/svg';
let n = 0;
export const sokin = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** acc — suyuqlik rangi «r,g,b» (boʻsh — yozuv rangida); tez — ochilishsiz, birdan sikl (tugma va qator ichida) */
export function kolba(acc = '20,20,20', size = 84, o: { tez?: boolean } = {}): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'), k = kolbaIchi(size, `kb${++n}`);
  s.setAttribute('viewBox', '-2 -2 108 104'); s.setAttribute('width', String(size)); s.setAttribute('height', String(Math.round(size * .963)));
  s.setAttribute('class', `kolba${o.tez || k.mayda ? ' tez' : ''}${sokin() ? ' tinch' : ''}`); s.setAttribute('aria-hidden', 'true'); s.setAttribute('data-harakatsiz', '');
  s.style.cssText = `${k.style};stroke:none`;   // xizmatlarning «svg{stroke}» qoidasi belgini qalinlashtirmasin
  if (acc) { s.style.setProperty('--kb-c', acc); if (/^20,\s*20,\s*20$/.test(acc)) s.classList.add('kb-siyoh'); }
  s.innerHTML = k.ich;
  return s;
}
/** Kichik belgi: tugma yoki qator ichida, yozuv rangida. davom — joyi qayta chizilib turadigan qatorda sikl boshidan boshlanmaydi */
export const sirkul = (size = 16, davom = false): SVGSVGElement => { const s = kolba('', size, { tez: true }); s.classList.add('sirkul'); if (davom) s.style.setProperty('--kb-d', `${-Math.round(performance.now() % 3300)}ms`); return s; };
/** Kutish yozuvi: kichik kolba va matn («Hisoblanmoqda…»). id — matni oʻzgarib turadigan ichki qator (foiz) */
export function kutYoz(matn: string, id?: string): HTMLElement {
  const e = document.createElement('span'), t = document.createElement('span');
  e.className = 'kb-yoz'; t.textContent = matn; if (id) t.id = id; e.append(sirkul(16, true), t); return e;
}

/** Tugma band: ichida kichik kolba, bosib boʻlmaydi; qaytaradi — tiklash */
export function btnBusy(b: HTMLElement): () => void {
  if (b.querySelector(':scope > .sirkul')) return () => {};
  const was = (b as HTMLButtonElement).disabled, sk = sirkul(18);
  b.classList.add('kb-busy'); b.prepend(sk); (b as HTMLButtonElement).disabled = true; b.setAttribute('aria-busy', 'true');
  return () => { sk.remove(); b.classList.remove('kb-busy'); (b as HTMLButtonElement).disabled = was; b.removeAttribute('aria-busy'); };
}

/** Ulushi maʼlum ish: kolba bir marta ochiladi, suyuqlik p (0…1) ga mos sathda turadi, tomchi bir maromda tushadi */
export function kolbaUlush(s: SVGSVGElement, p: number): void { s.classList.add('tinch', 'ulush'); s.style.setProperty('--kb-y', `${sath(p)}px`); }

/** Ish tugadi: kolba qaysi lahzada boʻlsa ham oʻsha joyidan logotipga yopiladi (420 ms). Keyin svg — oddiy logotip. */
export async function kolbaTugat(s: SVGSVGElement, ms = 420): Promise<void> {
  if (sokin() || document.hidden || !s.isConnected || typeof s.animate !== 'function') { s.classList.add('tinch', 'yop', 'tez'); return; }
  // uzoq hisobdan keyin uslub vaqti eski kadrda qolgan boʻladi — yangi kadrni kutamiz, aks holda belgi orqaga sakraydi
  await new Promise(r => requestAnimationFrame(r));
  const q = (c: string): SVGElement[] => [...s.querySelectorAll<SVGElement>(c)];
  const P = q('.kb-u1,.kb-u2,.kb-t,.kb-t2,.kb-lab,.kb-su,.kb-su2,.kb-l,.kb-sp,.kb-tom,.kb-sh,.kb-b,.kb-ch,.kb-tag,.kb-lb');
  const now = P.map(e => { const c = getComputedStyle(e); return { transform: c.transform, opacity: c.opacity }; });
  // suyuqlik yopilish bilan birga toʻladi: qalin chiziq boʻsh qolmasin. Birinchi tomchi hali tushmagan boʻlsa — kolba boʻsh yopiladi, aks holda rang bir lahza miltillaydi
  const l = s.querySelector('.kb-l');
  s.style.setProperty('--kb-y', l && new DOMMatrix(getComputedStyle(l).transform).m42 > 97 ? '100px' : '51px');
  s.classList.add('tinch', 'yop', 'tez');
  const end = P.map(e => { const c = getComputedStyle(e); return { transform: c.transform, opacity: c.opacity }; });
  await Promise.all(P.map((e, i) => e.animate([now[i]!, end[i]!], { duration: ms, easing: 'cubic-bezier(.65,0,.25,1)' }).finished.catch(() => {})));
}
