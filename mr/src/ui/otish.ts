/**
 * Boʻlimga oʻtish: ilova ichidan chaqiriladigan qismi. Koʻrinishi — bitta parda (ui/parda.ts): qogʻoz va «Kolba».
 * Havolalarni va sahifaga kirishni public/kolba.js (ui/parda-sahifa.ts) oʻzi tutadi — hamma sahifada bir xil.
 */
import { isDesktop, openSvc, type DeskSvc } from './desktop';
import { sokin } from './kolba';
import { parda, pardaKadr, pardaOch, pardaUzat } from './parda';

export type OtId = 'mr' | 'ks' | 'kt' | 'joy' | 'bg' | 'ys' | 'chz' | 'dk' | 'ren' | 'bin';

/** Xizmatga oʻtish: from — bosilgan element (parda shu joydan ochiladi). href — '#...' boʻlsa sahifa ichida */
export function otishTo(id: OtId, href: string, from?: Element | null): void {
  // 19.12 (desktop ilova): har xizmat oʻz oynasida — joriy oyna joyida qoladi, oʻtish pardasi kerak emas
  if (isDesktop() && !href.startsWith('#')) { openSvc(id as DeskSvc, href); return; }
  if (sokin()) { location.href = href; return; }
  const el = pardaOch(id, from); if (!href.startsWith('#')) pardaUzat();
  setTimeout(() => {
    location.href = href;
    // sahifa ichida: loyiha ochilsa, pardani oʻsha ochilish yopadi (pardaLoyiha); aks holda yangi koʻrinish chizilgach
    if (href.startsWith('#')) setTimeout(() => { if (parda() === el && !el.dataset.band) pardaKadr(); }, 60);
  }, 400);
}

/** Ish topshirib oʻtish (varaq, model, kesim): desktop ilovada ham shu oynaning oʻzida qoladi */
export const otishShu = (id: OtId, href: string, from?: Element | null): void => { if (isDesktop()) location.href = href; else otishTo(id, href, from); };

/** Sahifa ichidagi oʻtish (masalan, Master reja → Chizmadon): parda ochiladi, fn bajariladi, kolba yangi sarlavhaga uchadi */
export function otishRun(id: OtId, fn: () => void, from?: Element | null): void {
  if (sokin()) { fn(); return; }
  pardaOch(id, from);
  setTimeout(() => { try { fn(); } finally { pardaKadr(); } }, 400);
}
