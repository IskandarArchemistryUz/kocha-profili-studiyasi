/**
 * 22.12.2026 (egasi, «Mijozga taqdimot», 2-bosqich): deraza oldidagi boshqaruv — soat, fasl, quyosh tushadigan vaqt va qavat.
 * Faqat koʻrsatadi va xabar beradi: kamera va yorugʻlik index.ts da.
 */
import { h } from '../ui/dom';
import { tf, tr } from '../i18n';
import type { Oyna } from './deraza';
import { FASLLAR, soat, yozuvga, type Fasl, type Quyosh } from './quyosh';

export interface ManzaraAmal { /** foydalanuvchi soatni surdi, daqiqa */ vaqt(d: number): void; fasl(f: Fasl): void; qavat(o: Oyna): void }

export class Manzara {
  /** Matn panelidagi boʻlim */ readonly kunlik: HTMLElement;
  /** Sahna ustidagi qavatlar */ readonly qavatlar: HTMLElement;
  private soatB = h('b', { class: 'tq-soat-son' });
  private slayder: HTMLInputElement;
  private quyoshli = h('div', { class: 'tq-soat-yol' });
  private izoh = h('p', { class: 'tq-soat-izoh', 'data-t': 'quyosh' });
  private fasllar: [Fasl, HTMLButtonElement][];
  private royxat = h('div', { class: 'tq-shisha' });
  /** Shu deraza ustidagi va ostidagilari, pastdan yuqoriga */ ustun: Oyna[] = [];
  private i = -1;

  constructor(private q: Quyosh, private a: ManzaraAmal) {
    const nom: Record<Fasl, string> = { qish: tr('Qish'), bahor: tr('Bahor'), yoz: tr('Yoz') };
    this.fasllar = FASLLAR.map(f => [f, h('button', { type: 'button', 'aria-label': `${nom[f]}, ${q.sana(f)}`, onclick: () => a.fasl(f) }, nom[f])]);
    this.slayder = h('input', { type: 'range', class: 'rin', 'data-t': 'soat', min: q.dan, max: q.gacha, step: 5, 'aria-label': tr('Soat'), oninput: () => a.vaqt(+this.slayder.value) });
    this.kunlik = h('div', { class: 'tq-kunlik', 'data-t': 'kunlik', hidden: true }, h('div', { class: 'tq-kunlik-bosh' }, this.soatB, h('div', { class: 'tq-fasl', 'data-t': 'fasl', role: 'group', 'aria-label': tr('Fasl') }, ...this.fasllar.map(x => x[1]))),
      h('div', { class: 'tq-soat' }, this.quyoshli, this.slayder), this.izoh);
    this.qavatlar = h('div', { class: 'tq-qavatlar', 'data-t': 'qavatlar', role: 'group', 'aria-label': tr('Qavat'), hidden: true }, h('span', {}, tr('Qavat')), this.royxat);
    new ResizeObserver(() => this.sigdir()).observe(this.royxat);   // telefon burildi yoki brauzer paneli yigʻildi
  }

  /** Deraza yoki fasl almashdi: quyosh vaqti va qavatlar roʻyxati */
  och(o: Oyna, ustun: Oyna[], f: Fasl): void {
    const l = this.q.oraliqlar(o, f), foiz = (d: number): string => `${((d - this.q.dan) / (this.q.gacha - this.q.dan) * 100).toFixed(2)}%`;
    this.izoh.textContent = l.length ? tf('${sana}: quyosh ${l} tushadi', { sana: this.q.sana(f), l: yozuvga(l).map(([a, b]) => tf('${a} dan ${b} gacha', { a: soat(a), b: soat(b) })).join(', ') }) : tf('${sana}: quyosh toʻgʻridan-toʻgʻri tushmaydi', { sana: this.q.sana(f) });
    this.quyoshli.replaceChildren(...l.map(([a, b]) => { const e = h('i', {}); e.style.left = foiz(a); e.style.right = `calc(100% - ${foiz(b)})`; return e; }));
    for (const [k, b] of this.fasllar) b.setAttribute('aria-pressed', String(k === f));
    const i = ustun.findIndex(x => x.qavat === o.qavat); if (ustun.length !== this.ustun.length || ustun.some((x, k) => x !== this.ustun[k])) this.royxat.replaceChildren(...[...ustun].reverse().map(x => h('button', { type: 'button', 'aria-label': tf('${q}-qavat', { q: x.qavat }), onclick: () => this.a.qavat(x) }, String(x.qavat))));
    this.ustun = ustun; this.i = i; const L = this.royxat; [...L.children].forEach((b, k) => b.setAttribute('aria-pressed', String(ustun.length - 1 - k === i)));
    this.qavatlar.hidden = ustun.length < 2; this.sigdir();
  }
  /** Tanlangan qavat roʻyxatda koʻrinib turadi; hammasi sigʻmasa, roʻyxat cheti xiralashadi */
  private sigdir(): void { const L = this.royxat, b = L.children[this.ustun.length - 1 - this.i] as HTMLElement | undefined; if (b) L.scrollTop = b.offsetTop - (L.clientHeight - b.offsetHeight) / 2; L.classList.toggle('uzun', L.scrollHeight > L.clientHeight + 2); }
  /** Soat: yozuv va slayder */
  vaqt(d: number): void { const s = soat(d); this.soatB.textContent = s; this.slayder.value = String(Math.round(d)); this.slayder.setAttribute('aria-valuetext', s); }
  /** Bir qavat yuqoriga (1) yoki pastga (−1) */
  yonidagi(n: 1 | -1): Oyna | null { return this.ustun[this.i + n] ?? null; }
}
