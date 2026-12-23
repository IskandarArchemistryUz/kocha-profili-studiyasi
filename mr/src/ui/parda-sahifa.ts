/**
 * Har sahifada birinchi ishlaydigan skript (scripts/kolba-yig.mjs → public/kolba.js, defer): parda ilova yuklanishidan oldin chiqadi.
 * 1. Kirish: sahifa yuklanguncha kolba; sarlavha chizilgach pardaYop().  2. Chiqish: xizmatga olib boradigan har havola — parda bilan.
 * Desktop ilovada har xizmat oʻz oynasida ochiladi, shuning uchun u yerda faqat kirish ishlaydi.
 */
import './kolba.css';
import { isDesktop } from './desktop';
import { kutYoz, sokin } from './kolba';
import { RANG, parda, pardaKel, pardaOch, pardaUzat, pardaYop, sarlavhaLogo } from './parda';

const D = document, sd = D.documentElement.dataset.sd ?? '', W = window as unknown as { KOLBA?: boolean; labKut?: (matn: string) => string };
/** Havola qaysi xizmatga olib boradi: data-svc, boʻlmasa — manzilidan. Shu sahifaning ichidagi va xizmat boʻlmagan havolalar — null */
function xizmati(a: HTMLAnchorElement): string | null {
  const h = a.getAttribute('href') ?? '', u = new URL(h, location.href);
  if (!/^(https?|file|tauri):$/.test(u.protocol) || u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return null;
  const s = a.dataset.svc; if (s && RANG[s]) return s;
  const m = /(kochasoz|joyshunos|bogshunos|render|binokor|dizaynkod|tarmoq)\.html$/.exec(u.pathname)?.[1];
  if (m) return ({ kochasoz: 'ks', joyshunos: 'joy', bogshunos: 'bg', render: 'ren', binokor: 'bin', dizaynkod: 'dk', tarmoq: 'kt' } as Record<string, string>)[m] ?? null;
  if (/\/yershunos\//.test(u.pathname)) return 'ys';
  return /\/app\/(index\.html)?$/.test(u.pathname) || a.matches('.mr-back') ? /chizmadon/.test(u.hash) ? 'chz' : 'mr' : null;
}
/** Sarlavha chizilgan, lekin ataylab yashirilgan (Joyshunos, egasi 24.11: panel kursor yaqinlashganda chiqadi): logotip ekranda yoʻq, sahifa esa tayyor */
const yashirin = (): boolean => D.documentElement.matches('.top-ah:not(.top-ah-show)') && !!D.querySelector('.top-ah-tab');
if (!W.KOLBA) {
  W.KOLBA = true;
  W.labKut = matn => kutYoz(matn).outerHTML;   // yigʻilmaydigan sahifalar (dizaynkod-joy.html) — kutish yozuvi HTML matn boʻlib
  if (sd) {
    pardaKel(sd === 'mr' && /chizmadon/.test(location.hash) ? 'chz' : sd);
    const bosh = performance.now();
    const kuzat = (): void => {
      const p = parda(); if (!p || p.dataset.band) return;   // band — loyiha ochilyapti: parda endi oʻshaniki, u oʻzi yopadi
      if (sarlavhaLogo() || D.querySelector('.pw,#launcher,.tr-top,#ownerPage,.rt,.bgtl:not(.kutda),.bgpl:not(.kutda),.joytl:not(.kutda),.joypl:not(.kutda),.bktl:not(.kutda),.bkpl:not(.kutda),#joyQayta') || yashirin()) { requestAnimationFrame(() => requestAnimationFrame(() => { if (!p.dataset.band) pardaYop(); })); return; }
      if (performance.now() - bosh > 9000) { pardaYop(); return; }   // sahifa ochilmadi: xato yozuvi parda ostida qolmasin
      requestAnimationFrame(kuzat);
    };
    requestAnimationFrame(kuzat);
  }
  // orqaga qaytilganda (bfcache) sahifa pardasi bilan qolib ketmasin
  addEventListener('pageshow', e => { if ((e as PageTransitionEvent).persisted) D.querySelectorAll('.kb-parda').forEach(x => x.remove()); });
  D.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || isDesktop() || sokin()) return;
    const a = (e.target as Element | null)?.closest?.('a[href]');
    if (!(a instanceof HTMLAnchorElement) || a.target === '_blank' || a.hasAttribute('download') || a.getAttribute('aria-current') === 'page') return;
    const id = xizmati(a), h = a.href; if (!id) return;
    e.preventDefault(); pardaOch(id, a); pardaUzat(); setTimeout(() => { location.href = h; }, 400);
  });
}
