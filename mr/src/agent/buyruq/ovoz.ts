/**
 * Mikrofon: vazifani yozish oʻrniga aytish. «Yordamchi» va obyekt oynasida bittadan.
 * Bosilsa tinglaydi, aytilgani maydonga jonli yoziladi. Yana bosilsa, Enter yoki gap oxirida «yubor» deyilsa — joʻnaydi; Esc — bekor, maydondagi avvalgi matn qaytadi.
 * Tinglash oʻzi uzilsa, aytilgani maydonda qoladi va joʻnamaydi. Nutqni kim tanishi — public/ovoz-manba.js (Binokor bilan bitta fayl).
 * Desktop ilova, iPhone va Firefox da matnga Lab serveri aylantiradi: u yerda matn jonli emas, tugatilgach keladi va hisobga kirish kerak.
 */
import './ovoz.css';
import { h, svgIcon } from '../../ui/dom';
import { getLang, tr } from '../../i18n';
import { onAuth } from '../../account/session';
import { yuborsiz } from './qaror';

interface Oluvchi { jonli(t: string): void; oxir(t: string): void; tugadi(sabab: string): void; tugayapti(): void }
interface Usul { id: string; til: string; jonli: boolean; boshla(o: Oluvchi): Promise<void>; toxta(): Promise<void>; bekor(): Promise<void> }
interface Manbalar { tayyor: Promise<void>; yangila(): Promise<void>; usullar(til: string): Usul[]; qosh(a: string, b: string): string; ruxsatOlindi(): boolean }
export interface OvozUy {
  id: string; maydon: HTMLInputElement | HTMLTextAreaElement; yubor(): void;
  /** mikrofon paydo boʻldi yoki yoʻqoldi, izohi almashdi */
  ozgardi(bor: boolean): void;
}

const MIK = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>', KUT = 4000, JIM = 'Ovoz eshitilmadi, yana bir marta bosib gapiring';
const YOQILMADI: Record<string, string> = {
  not_granted: 'Mikrofonga ruxsat berilmadi, yozib yuboring', mikrofon: 'Mikrofon topilmadi, yozib yuboring', unavailable: 'Bu yerda ovoz ishlamaydi, yozib yuboring',
  rate_limited: 'Ovoz xizmati band, bir daqiqadan keyin urinib koʻring', no_gesture: 'Mikrofonni yana bir marta bosing', dismissed: '', stopped: '',
  limit: 'Bugungi ovoz vaqti tugadi, yozib yuboring', aloqa: 'Internet uzildi, yana bir marta bosib ayting', upstream_error: 'Ovoz tanilmadi, yana bir marta bosib koʻring',
};
const barmoq = (): boolean => matchMedia('(pointer:coarse)').matches;
let yuk: Promise<Manbalar | null> | null = null;
const manbalar = (): Promise<Manbalar | null> => yuk ??= new Promise(ok => {
  const s = document.createElement('script'), bor = () => { const M = (window as unknown as { OVM?: Manbalar }).OVM ?? null; if (M) onAuth(() => void M.yangila()); ok(M); }; s.src = './ovoz-manba.js'; s.onload = bor; s.onerror = bor; document.head.append(s);
});

export class Ovoz {
  readonly el: HTMLButtonElement;
  /** Nega yoqilmadi yoki toʻxtadi: maydon ostida bitta satr */
  readonly izoh = h('p', { class: 'ovz-iz', role: 'status' });
  private M: Manbalar | null = null;
  private hol: '' | 'yoqilmoqda' | 'tinglayapti' | 'tugayapti' = '';
  /** nechanchi tinglash: eskisidan kechikib kelgan matn va javob tashlanadi */
  private nav = 0; private usul: Usul | null = null;
  /** maydonda yozilgani, gapning aniq qismi va hali oʻzgarishi mumkin boʻlgan qismi */
  private asos = ''; private aniq = ''; private taxmin = ''; /** gap oxirida «yubor» deyildi */ private aytildi = false;
  private yozuv = '';

  constructor(private o: OvozUy) {
    this.el = h('button', { class: 'ovz', id: o.id, type: 'button', hidden: true, onclick: () => { if (this.hol) void this.tugat(); else void this.boshla(); } }, svgIcon(MIK)) as HTMLButtonElement;
    this.qoy(''); this.yangila();
    void manbalar().then(async M => { await M?.tayyor; this.M = M; if (M?.ruxsatOlindi()) this.ayt('Mikrofonga ruxsat berildi, tugmasini yana bir marta bosing'); this.yangila(); });
  }
  /** Tinglanyapti: maydondagini tugat() yuboradi */
  get band(): boolean { return !!this.hol; }
  private get bor(): boolean { return !!this.M?.usullar(getLang()).length; }
  /** Shu yerda, shu tilda ovoz bormi */
  yangila(): void { if (this.hol) return; this.el.hidden = !this.bor; this.o.ozgardi(!this.el.hidden); }
  ayt(s: string): void { if (this.izoh.textContent === s) return; this.izoh.textContent = s; this.o.ozgardi(!this.el.hidden); }

  /* ---------- tinglash ---------- */
  /** Birinchi urinish bosishning oʻzida boshlanadi: mikrofonga ruxsat faqat shunda soʻraladi */
  private async boshla(): Promise<void> {
    const M = this.M; if (!M || this.band) return; const n = ++this.nav, shu = () => n === this.nav, f = this.o.maydon;
    this.ayt(''); this.asos = f.value; this.aniq = this.taxmin = ''; this.aytildi = false; this.yozuv = f.placeholder; this.qoy('yoqilmoqda');
    const o: Oluvchi = { jonli: t => { if (shu()) { this.taxmin = t; this.yoz(); } }, oxir: t => { if (shu()) this.keldi(t); }, tugadi: s => { if (shu()) this.uzildi(s); }, tugayapti: () => { if (shu()) this.qoy('tugayapti'); } };
    let kod = 'unavailable';
    for (const u of M.usullar(getLang())) {
      this.usul = u;
      try { await u.boshla(o); } catch (e) { if (!shu()) return; kod = (e as { code?: string }).code ?? ''; if (kod === 'unavailable') continue; break; }
      if (!shu()) void u.bekor().catch(() => undefined); else if (this.hol === 'yoqilmoqda') this.qoy('tinglayapti');   // yoqilguncha bekor qilingan boʻlsa, darhol oʻchadi
      return;
    }
    this.yakun(); this.sabab(kod);
  }
  private keldi(t: string): void {
    this.taxmin = ''; this.aniq = this.M!.qosh(this.aniq, t); const y = yuborsiz(this.aniq); if (y != null) { this.aniq = y; this.aytildi = true; } this.yoz();
    if (y != null && this.hol !== 'tugayapti') { this.hol = 'tinglayapti'; void this.tugat(); }
  }
  /** Tugatib yuborish. Jonli matnda oxirgi soʻzlar koʻpi bilan 4 soniya kutiladi, koʻrinib turgani joʻnaydi; serverda matnning oʻzi kutiladi (chegarasi modulda) */
  async tugat(): Promise<void> {
    if (this.hol === 'yoqilmoqda') return this.bekor(); if (this.hol !== 'tinglayapti') return;
    const n = this.nav, u = this.usul!; let kod = 'jim'; this.qoy('tugayapti');
    const t = u.toxta().catch(e => { kod = (e as { code?: string })?.code ?? 'upstream_error'; }); await (u.jonli ? Promise.race([t, new Promise(ok => setTimeout(ok, KUT))]) : t); if (n !== this.nav) return;
    const bor = this.gap || this.aytildi; this.yakun(); if (bor) this.o.yubor(); else this.sabab(kod);
  }
  /** Oʻzi toʻxtadi: xizmat uzildi, jimlik yoki vaqt chegarasi. Yuborish odamda qoladi */
  private uzildi(sabab: string): void {
    const gap = this.gap; this.yakun();
    if (sabab === 'unavailable' && !gap && this.bor) void this.boshla(); else if (gap) this.ayt('Tinglash toʻxtadi, aytilgani maydonda qoldi'); else this.sabab(YOQILMADI[sabab] || sabab === 'login' ? sabab : 'jim');
  }
  private sabab(kod: string): void { if (kod === 'login') void this.kir(); else this.ayt(kod === 'jim' ? JIM : YOQILMADI[kod] ?? YOQILMADI.upstream_error); }
  /** Serverda tanish hisob bilan ishlaydi (kunlik vaqt hisobga beriladi). Kirgach mikrofonni odam oʻzi yana bosadi: ruxsat bosishda soʻraladi */
  private async kir(): Promise<void> {
    const { loginDialog } = await import('../../account/login'); if (!await loginDialog('Ovoz bilan aytish uchun hisobga kiring. Hisob bepul.')) return;
    await this.M?.yangila(); this.yangila(); this.ayt(YOQILMADI.no_gesture);
  }
  /** Bekor qilish: maydondagi avvalgi matn qaytadi, mikrofon oʻchadi, yozib olingani hech qayerga yuborilmaydi */
  bekor(): void { if (!this.hol) return; const u = this.usul; this.aniq = this.taxmin = ''; this.yoz(); this.yakun(); void u?.bekor().catch(() => undefined); }
  private yakun(): void { this.nav++; this.usul = null; this.qoy(''); this.yangila(); }

  /* ---------- maydon va tugma ---------- */
  private get gap(): boolean { return !!(this.aniq || this.taxmin).trim(); }
  private yoz(): void { const f = this.o.maydon, q = this.M!.qosh; f.value = q(this.asos, q(this.aniq, this.taxmin)); f.scrollTop = f.scrollHeight; f.scrollLeft = f.scrollWidth; f.dispatchEvent(new Event('input', { bubbles: true })); }
  private readonly esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.bekor(); } };
  private qoy(hol: Ovoz['hol']): void {
    const almashdi = !hol !== !this.hol, f = this.o.maydon, nom = tr(hol ? 'Tugatib yuborish' : 'Gapirib aytish'); this.hol = hol;
    this.el.setAttribute('aria-pressed', String(!!hol)); this.el.dataset.hol = hol; this.el.title = nom; this.el.setAttribute('aria-label', nom);
    if (hol) f.placeholder = tr(hol === 'yoqilmoqda' ? 'Mikrofon yoqilyapti…' : hol === 'tugayapti' ? 'Yozuvga aylantirilyapti…' : this.usul?.jonli === false ? 'Gapiring, tugagach yana bosing…' : this.usul?.til === 'ru' && getLang() !== 'ru' ? 'Ruscha tinglayapman…' : 'Tinglayapman…');
    if (!almashdi) return;
    f.readOnly = !!hol; if (!hol) f.placeholder = this.yozuv; if (hol) addEventListener('keydown', this.esc, true); else removeEventListener('keydown', this.esc, true);
    if (barmoq()) { if (hol) f.blur(); } else if (this.el.offsetParent) f.focus({ preventScroll: true });   // telefonda klaviatura yopiladi, kompyuterda Enter maydonda ishlaydi
  }
}
