/**
 * Qurilma turi (23.12.2026, egasi: telefon va planshet uchun alohida ekran).
 * Telefon — koʻrish, tekshirish, javob berish; planshet — ish; kompyuter — toʻliq tahrir (avvalgidek).
 * Belgi — asosiy koʻrsatkich barmoqmi: sichqonchali kichik oyna kompyuter boʻlib qoladi.
 */
import { isDesktop } from '../desktop';

export type Qurilma = 'telefon' | 'planshet' | 'kompyuter';
const KALIT = 'lab-qurilma';

export function qurilmaTuri(q: { w: number; h: number; barmoq: boolean; param: string | null; tanlov: string | null; desktop: boolean }): Qurilma {
  if (q.param === 'telefon' || q.param === 'planshet' || q.param === 'kompyuter') return q.param;
  if (q.desktop || !q.barmoq || q.tanlov === 'toliq') return 'kompyuter';
  return Math.min(q.w, q.h) < 600 ? 'telefon' : 'planshet';
}
export function qurilma(): Qurilma {
  let tanlov: string | null = null; try { tanlov = localStorage.getItem(KALIT); } catch { /* */ }
  return qurilmaTuri({ w: innerWidth, h: innerHeight, barmoq: matchMedia('(pointer:coarse)').matches, param: new URLSearchParams(location.search).get('qurilma'), tanlov, desktop: isDesktop() });
}
/** «Toʻliq koʻrinish» — kompyuterdagi ekran shu qurilmada ham; yana bosilsa qaytadi */
export function toliqTanla(b: boolean): void { try { if (b) localStorage.setItem(KALIT, 'toliq'); else localStorage.removeItem(KALIT); } catch { /* */ } }
export function toliqmi(): boolean { try { return localStorage.getItem(KALIT) === 'toliq'; } catch { return false; } }
