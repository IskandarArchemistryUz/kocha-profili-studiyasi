/**
 * Render kutishi (22.12.2026, egasi tanlagan «Kolba»): tayyorlanayotgan rasmning pastki chap burchagi qogʻoz boʻlib ochiladi — ichida kolba va
 * taxminiy foiz. Natija kelgach kolba logotipga yopiladi, burchak pastga ketadi, yangi rasm avvalgisining ustidan logotip qiyaligida ochiladi.
 * Sahna har oʻzgarishda qayta chiziladi, shuning uchun holat shu yerda turadi: yangi element harakatni oʻsha lahzasidan davom ettiradi.
 */
import './kutish.css';
import { h } from '../ui/dom';
import { kolba, kolbaTugat, kolbaUlush, sokin } from '../ui/kolba';
import { RANG } from '../ui/parda';

/** sek — shu ish odatda qancha davom etadi; t0 — qachon boshlangan (performance.now), t — hozirgi rasmi qachon boshlangan: foiz Sahnada ham,
 *  Taxtada ham bir xil chiqadi va qayta kirilganda noldan boshlanmaydi; n, bitdi — toʻplamda nechta rasm va nechtasi tayyor; izoh — ekran oʻqigichga */
export interface Ish { key: string; sek: number; t0: number; t: number; n?: number; bitdi?: number; izoh: string }

/** Taxminiy ulush. Server foiz bermaydi: odatdagi vaqtning oʻzigacha tekis 90 % gacha boradi, keyin sekinlashadi, natija kelmaguncha 100 % demaydi */
export function ulushi(ms: number, sek: number, n = 1, bitdi = 0): number {
  const x = Math.max(0, ms) / (Math.max(1, sek) * 1000), u = x < 1 ? .9 * x : .9 + .09 * (1 - Math.exp((1 - x) * 1.6));
  return Math.min(.99, (Math.min(bitdi, n) + (bitdi < n ? u : 0)) / Math.max(1, n));
}

const IKI = 'cubic-bezier(.65,0,.25,1)', YOP = 460, KET = 360, OCH = 820, K = 1.645;   // K — logotip chiziqlarining qiyaligi

export class Burchak {
  readonly el: HTMLElement; yopilyapti = false;
  private s: SVGSVGElement; private b = h('b', { 'aria-hidden': 'true' }); private izoh = h('span', { class: 'vh' });
  private taymer = 0;
  /** kichik — Taxtadagi kartada; olcham — kolba balandligi (px); u — ulush oʻzgarganda (kichik rasm oʻrni ham shunga toʻladi) */
  constructor(public ish: Ish, o: { kichik?: boolean; olcham?: number } = {}, private u?: (p: number) => void) {
    this.s = kolba(RANG.ren, Math.round((o.olcham ?? (o.kichik ? 30 : 60)) / .963)); this.s.removeAttribute('width'); this.s.removeAttribute('height');
    this.el = h('div', { class: `rs-bur${o.kichik ? ' kichik' : ''}`, role: 'status' }, this.s, this.b, this.izoh);
    this.yangila(ish); this.davom(); this.taymer = window.setInterval(() => this.chiz(), 400);
  }
  yangila(ish: Ish): void {
    this.ish = ish; if (this.izoh.textContent !== ish.izoh) this.izoh.textContent = ish.izoh; this.chiz();
  }
  /** Element (qayta) qoʻyildi: CSS harakatlari boshidan emas, kelgan joyidan davom etsin */
  davom(): void { const d = `${Math.round(this.ish.t0 - performance.now())}ms`; this.el.style.setProperty('--kb-d', d); this.s.style.setProperty('--kb-d', d); }
  private chiz(): void {
    if (this.yopilyapti) return;
    const p = ulushi(performance.now() - this.ish.t, this.ish.sek, this.ish.n, this.ish.bitdi), m = `${Math.floor(p * 100)} %`;
    kolbaUlush(this.s, p); if (this.b.textContent !== m) this.b.textContent = m; this.u?.(p);
  }
  /** Ish tugadi. bor — natija keldi: kolba toʻlib, logotipga yopiladi; aks holda burchak shunchaki ketadi */
  async tugat(bor: boolean): Promise<void> {
    if (this.yopilyapti) return; clearInterval(this.taymer); this.yopilyapti = true;
    if (bor) { this.b.textContent = '100 %'; this.u?.(1); await kolbaTugat(this.s, YOP); }
    if (!sokin() && !document.hidden && this.el.isConnected) {
      for (const e of [this.s, this.b]) e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
      await this.el.animate([{ transform: 'none' }, { transform: 'translateY(101%)' }], { duration: KET, easing: IKI, fill: 'forwards' }).finished.catch(() => {});
    }
    this.el.remove();
  }
  tozala(): void { clearInterval(this.taymer); this.yopilyapti = true; this.el.remove(); }
}

/** Sahna: burchak va natijaning ochilishi */
export class Kutish {
  private b: Burchak | null = null;
  /** yangi natija: eski — oldin koʻringan rasm; t0 = 0 — toʻliq rasm hali yuklanmoqda */
  private o: { id: string; eski: string; t0: number } | null = null;
  private frame: HTMLElement | null = null; private rasm: HTMLElement | null = null; private ish: Ish | null = null;
  constructor(private u?: (p: number) => void) {}
  /** Burchak oʻlchami [eni, boʻyi] — yorugʻlik ramka boʻylab yurganda uni aylanib oʻtadi */
  olcham(): [number, number] | null { const e = this.b?.el; return e?.isConnected && !this.b!.yopilyapti ? [e.offsetWidth, e.offsetHeight] : null; }

  /** Sahna chizilganda. id — koʻrinib turgan rasm; eski — shu rasm hozirgina keldi, undan oldin nima koʻringan edi */
  qoy(frame: HTMLElement, rasm: HTMLElement, id: string, ish: Ish | null, eski = ''): void {
    this.frame = frame; this.rasm = rasm; this.ish = ish;
    if (this.o && this.o.id !== id) this.o = null;   // boshqa rasm tanlandi
    if (eski && !sokin() && !document.hidden) {
      this.o = { id, eski, t0: 0 }; const o = this.o;
      void Promise.race([tayyor(rasm), new Promise(r => setTimeout(r, 6000))]).then(() => { if (this.o === o) { o.t0 = performance.now() + (this.b && !this.b.yopilyapti && !this.ish ? YOP + 200 : 0); this.yur(); } });
    }
    if (ish) { if (!this.b || this.b.yopilyapti || this.b.ish.key !== ish.key) { this.b?.tozala(); this.b = new Burchak(ish, { olcham: 80 }, this.u); } else this.b.yangila(ish); }
    if (this.b) { frame.append(this.b.el); this.b.davom(); }
    this.yur();
  }
  /** Sahna chizilmadi yoki unda boshqa rasm (Taxta, boshlash ekrani): ish davom etadi, faqat burchagi yoʻq */
  yoq(): void { this.frame = this.rasm = null; this.ish = null; this.o = null; this.b?.tozala(); this.b = null; }

  private yur(): void {
    const { o, frame, rasm } = this;
    if (o && frame && rasm) {
      if (!frame.querySelector('.rs-eski')) frame.prepend(h('img', { class: 'ren-img rs-eski', src: o.eski, alt: '' }));
      if (!o.t0) rasm.style.visibility = 'hidden';
      else {
        rasm.style.visibility = '';
        const q = Math.round(frame.clientHeight / K / Math.max(1, frame.clientWidth) * 100);
        const a = rasm.animate([{ clipPath: `polygon(0 0,${-q}% 0,0 100%,0 100%)` }, { clipPath: `polygon(0 0,100% 0,${100 + q}% 100%,0 100%)` }], { duration: OCH, easing: IKI, fill: 'backwards', delay: Math.max(0, o.t0 - performance.now()) });
        const otdi = performance.now() - o.t0; if (otdi > 0) a.currentTime = otdi;
        a.finished.then(() => { if (this.o === o && this.rasm === rasm) { this.o = null; frame.querySelector('.rs-eski')?.remove(); } }).catch(() => {});
      }
    }
    const kut = !!o && !o.t0;   // yangi rasm yuklanguncha burchak turadi
    if (this.b && !this.ish && !kut && !this.b.yopilyapti) { const b = this.b; void b.tugat(!!o).then(() => { if (this.b === b) this.b = null; }); }
  }
}
/** Rasm yoki video koʻrsatishga tayyor */
function tayyor(e: HTMLElement): Promise<unknown> {
  if (e instanceof HTMLVideoElement) return e.readyState >= 2 ? Promise.resolve() : new Promise(r => { e.addEventListener('loadeddata', r, { once: true }); e.addEventListener('error', r, { once: true }); });
  const im = e instanceof HTMLImageElement ? e : e.querySelector('img');
  return im?.decode ? im.decode().catch(() => {}) : Promise.resolve();
}
