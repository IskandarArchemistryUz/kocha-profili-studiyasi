/**
 * Obyektni bosib turish: 120 ms da obyekt topiladi va konturi chizila boshlaydi, 450 ms da ushlanadi. Undan oldin qoʻyib yuborilsa — oddiy bosish,
 * surilsa — oddiy sudrash yoki kamera. Hodisalar toʻxtatilmaydi: kamera boshqaruvi shu canvas da va oʻz pointerup ini koʻrishi shart.
 */
import type { Ushlangan } from './nima';
export const TOPISH = 120, USHLASH = 450;
export interface UshlaUy {
  /** Hozir ushlash mumkinmi (asbob ochiq emas, tutqich bosilmagan …) */
  mumkin(e: PointerEvent): boolean;
  top(x: number, y: number): Ushlangan | null;
  /** Obyekt topildi: kontur va joy (ekrandagi nuqta) atrofidagi halqa ms ichida chizilsin; null — kutish bekor */
  kut(u: Ushlangan | null, ms: number, joy?: { x: number; y: number; barmoq: boolean }): void;
  ushladi(u: Ushlangan, joy: { x: number; y: number; barmoq: boolean }): void;
  /** Shu bosishda tahrir sudrashi tayyor turibdimi (tanlangan bino, tutqich): boʻlsa sichqonchaning 1 px dan uzun surilishi sudrashga oʻtadi */
  sudraladi(): boolean;
}
export class Ushla {
  private b: { id: number; x: number; y: number; barmoq: boolean; u: Ushlangan | null; otdi: boolean } | null = null;
  private t = 0;
  constructor(private uy: UshlaUy) {}
  /** pointerdown */
  bos(e: PointerEvent): void {
    if (this.b && !this.b.otdi) this.bekor(); if (this.b || !e.isPrimary || e.button !== 0 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || !this.uy.mumkin(e)) return;
    const b = this.b = { id: e.pointerId, x: e.clientX, y: e.clientY, barmoq: e.pointerType === 'touch', u: null as Ushlangan | null, otdi: false as boolean };
    this.t = window.setTimeout(() => {
      if (this.b !== b) return; b.u = this.uy.top(b.x, b.y); if (!b.u) { this.b = null; return; } this.uy.kut(b.u, USHLASH - TOPISH, b);
      this.t = window.setTimeout(() => { if (this.b !== b) return; b.otdi = true; this.uy.ushladi(b.u!, b); }, USHLASH - TOPISH);
    }, TOPISH);
  }
  /** pointermove. true — harakat shu yerda yutildi: qoʻl titrashi binoni surmaydi, ushlangandan keyin kamera aylanmaydi */
  yur(e: PointerEvent): boolean {
    const b = this.b; if (!b || e.pointerId !== b.id) return false; if (b.otdi) return true;
    const chek = b.barmoq ? 10 : e.pointerType === 'mouse' && this.uy.sudraladi() ? 1 : 5;   // tanlangan binoni aniq surish 1–2 px boʻladi (0,5–1 m)
    if (Math.hypot(e.clientX - b.x, e.clientY - b.y) > chek) { this.bekor(); return false; }
    return true;
  }
  /** pointerup. true — bu bosish emas, ushlash edi */
  qoy(e: PointerEvent): boolean { const b = this.b; if (!b || e.pointerId !== b.id) return false; if (b.otdi) { this.b = null; return true; } this.bekor(); return false; }
  /** Gʻildirak, ikkinchi barmoq, asbob almashishi */
  bekor(): void { clearTimeout(this.t); const b = this.b; this.b = null; if (b?.u && !b.otdi) this.uy.kut(null, 0); }
  get ushlab(): boolean { return !!this.b?.otdi; }
}
