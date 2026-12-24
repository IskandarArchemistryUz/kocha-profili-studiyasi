/**
 * Obyekt oynasi: bino, koʻcha, daha yoki atrofdagi obyekt bosib turilsa, yonida shu obyektga buyruq beriladigan varaq ochiladi.
 * Koʻrinishi — chizmadagi vinoska: obyektdan 58,6° qiya chiziq chiqadi va varaq oʻrtasidan oʻtadi; ustida — obyekt va buyruq, ostida — natija.
 * Buyruq faqat ushlangan obyektga tegishli (Qulf); natija sahnada nusxada koʻrinadi, reja «Qoʻllash» bosilgandagina oʻzgaradi.
 */
import './quti.css';
import { fmt, h, svgIcon } from '../../ui/dom';
import { kutYoz } from '../../ui/kolba';
import type { Project } from '../../core/doc';
import type { Result } from '../../norms/rules';
import type { XY } from '../../core/geo';
import type { Dvigatel } from './dvigatel';
import { binoShakl, dahaShakl, kochaShakl, qosh, shakl, type Balandlik, type Ekran, type Kontur, type P3, type Shakl } from './kontur';
import { fakt, nomla, qulf, type Fakt, type Manba, type Ushlangan } from './nima';
import { boshqasi, oddiy, type ObTur } from './oddiy';
import { bosh, jami, qiymat, XATO, type Kochma } from './panel';
import { Ovoz } from './ovoz';
import { qaror } from './qaror';
import { ulash } from './qabul';
import type { AmalX, FarqX, Kelgan, Qulf, TaklifX, Variant } from './tur';
import { aniqEmas, begonaSon, holatMatni } from './tushun';
import { frame } from '../../core/geo';
export { Ishora, ishoraKerak, ishoraOrgandi } from './ishora';

type Child = Node | string | null | false;
export interface Joy { x0: number; y0: number; x1: number; y1: number }
export interface QutiUy {
  sahna: HTMLElement; manba: Manba; H: Balandlik; ekran: Ekran; kontur: Kontur;
  doc(): Project;
  /** Sahnaning panel va tugmalardan boʻsh qismi, sahnaga nisbatan */
  maydon(): Joy;
  sur(x: number, y: number, dx: number, dy: number): void;
  /** Ekranning oʻng va yuqori tomoni yerda qayoqqa toʻgʻri keladi: «oʻngga sur» uchun */
  oqlar(p: XY): Qulf['ekran'];
  korsat(doc: Project | null, where: Result['where'] | null, yaqin?: boolean): void;
  /** Fasad va tom — pullik qadam sharti (muharrirda); `true` — darhol qoʻllash mumkin */
  ruxsat(amallar: AmalX[]): true | Promise<boolean>;
  qabul(t: Project, nom: string): Project | null;
  bekor(): void;
  /** Obyekt boshqa xizmatda ham tahrirlansa (koʻcha — Koʻchasozda): tayyor buyruqlar oldidagi tugma; id — xizmat (data-svc), och — oyna shu nuqtadan ochiladi */
  xizmat(u: Ushlangan): { id: string; nom: string; och(x: number, y: number): void } | null;
  toliq(x: Kochma): void;
  yopildi(): void;
}
interface Buyruq { matn: string; amallar: AmalX[] }
interface Taklif { doc: Project; aynanDoc: Project; mosDoc: Project | null; matn: { xulosa: string[]; izoh: string[] }; aynan: TaklifX | null; mos: TaklifX | null; tur: 'aynan' | 'mos'; tegdi: boolean; yechim: Variant[]; chegara?: string }
interface Gap { tur: 'xato' | 'savol' | 'javob'; matn: string; variant: Variant[] }

const X = '<path d="M6 6l12 12M18 6L6 18"/>', OQ = '<path d="M5 12h14M13 6l6 6-6 6"/>', NS = 'http://www.w3.org/2000/svg', KEN = 344, OCHIQ = 26, QIYA = 1.638, ENG_KOP = 12;
const NIMANI: Record<ObTur, string> = { bino: 'binoni', kocha: 'koʻchani', daha: 'dahani', atrof: 'mavjud binoni', yol: 'mavjud yoʻlni' };
const NIMAGA: Record<ObTur, string> = { bino: 'binoga', kocha: 'koʻchaga', daha: 'dahaga', atrof: 'mavjud binoga', yol: 'mavjud yoʻlga' };
const MISOL: Record<ObTur, string> = { bino: 'Masalan: 3 m shimolga sur', kocha: 'Masalan: 4 polosali qil', daha: 'Masalan: 5 qavatdan oshmasin', atrof: 'Masalan: saqla', yol: 'Masalan: loyihaga ol' };
const tel = (): boolean => innerWidth <= 760, qis = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const segD = (p: XY, a: XY, b: XY): { d: number; q: XY } => { const dx = b[0] - a[0], dy = b[1] - a[1], t = qis(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), q: XY = [a[0] + dx * t, a[1] + dy * t]; return { d: Math.hypot(p[0] - q[0], p[1] - q[1]), q }; };
const yaqin = (p: XY, l: XY[], yopiq: boolean): { d: number; q: XY } => { let r = { d: Infinity, q: l[0] }; for (let i = 0; i < l.length - (yopiq ? 0 : 1); i++) { const s = segD(p, l[i], l[(i + 1) % l.length]); if (s.d < r.d) r = s; } return r; };
const ichida = (p: XY, r: XY[]): boolean => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; };

export class ObyektQuti {
  readonly el: HTMLElement;
  private sim = document.createElementNS(NS, 'path'); private nq = h('i', { class: 'oq-nq' });
  private nom = h('b'); private izoh = h('span', { class: 'oq-iz' }); private butunB: HTMLButtonElement; private tay = h('div', { class: 'oq-t' });
  private inp = h('input', { class: 'oq-i', id: 'oqMatn', type: 'text', maxlength: 300, autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'Buyruq' }) as HTMLInputElement;
  private ovoz: Ovoz; private yubB: HTMLButtonElement; private ust: HTMLElement; private past = h('div', { class: 'oq-p', id: 'oqNatija', 'aria-live': 'polite' }); private karta: HTMLElement;

  private u: Ushlangan | null = null; private f: Fakt | null = null;
  private B: Buyruq[] = []; private T: Taklif | null = null; private zaxira: { B: Buyruq[]; T: Taklif | null } | null = null;
  private gap: Gap | null = null; private yoki: Variant[] = []; private qoyildi: { doc: Project; matn: string; bosh?: string } | null = null;
  private hisob = false; private bosqich = ''; private nav = 0; private uz: (() => void) | null = null; private ac: AbortController | null = null; private ozim = false; private belgi: string | null = null;
  /** ushlangan paytdagi shakl: taklifda uzuq chiziq bilan qoladi */
  private asl: Shakl | null = null;
  private x = 0; private y = 0; private chap = false; private joylandi = false; private qolda = false; private kutT = 0;

  constructor(private uy: QutiUy, private d: Dvigatel) {
    this.yubB = h('button', { class: 'oq-ib', id: 'oqYubor', type: 'submit', 'aria-label': 'Yuborish', title: 'Yuborish (Enter)' }, svgIcon(OQ)) as HTMLButtonElement;
    this.ovoz = new Ovoz({ id: 'oqOvoz', maydon: this.inp, yubor: () => this.yubor(), ozgardi: () => this.joyla() });
    this.butunB = h('button', { class: 'oq-b', id: 'oqButun', type: 'button', 'aria-pressed': 'false', onclick: () => this.butun() }) as HTMLButtonElement;
    this.butunB.addEventListener('pointerenter', () => { if (!this.T && this.f?.butun.length && this.u) this.uy.kontur.koz(binoShakl(this.uy.doc(), this.f.butun, this.uy.H)); }); this.butunB.addEventListener('pointerleave', () => { if (!this.T) this.kontur(); });
    const bosh = h('div', { class: 'oq-h' }, h('div', {}, h('p', { class: 'oq-no' }, this.nom, this.butunB), this.izoh), h('button', { class: 'oq-ib', id: 'oqYop', type: 'button', 'aria-label': 'Yopish', title: 'Yopish (Esc)', onclick: () => this.yop() }, svgIcon(X)));
    bosh.addEventListener('pointerdown', e => this.sudra(e));
    this.ust = h('div', { class: 'oq-u' }, bosh, this.tay, h('form', { class: 'oq-f', onsubmit: (e: Event) => { e.preventDefault(); this.yubor(); } }, this.inp, this.ovoz.el, this.yubB), this.ovoz.izoh);
    this.karta = h('section', { class: 'oq-k', role: 'dialog', 'aria-label': 'Obyektga buyruq' }, this.ust, h('div', { class: 'oq-c', 'aria-hidden': 'true' }), this.past);
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'oq-s'); svg.setAttribute('aria-hidden', 'true'); this.sim.setAttribute('pathLength', '1'); svg.append(this.sim);
    this.el = h('div', { class: 'oq', id: 'obyektQuti' }, svg, this.nq, this.karta);
    this.inp.addEventListener('input', () => this.yubB.classList.toggle('bor', !!this.inp.value.trim()));
    this.karta.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.qaytar(); }
      else if (e.key === 'Enter' && e.target === this.inp && !this.inp.value.trim() && this.toza && this.xizB && !this.ovoz.band) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.xizB.click(); }   // hali buyruq berilmagan: Enter — birinchi tugma
      else if (this.ortga(e) && !this.inp.value) { e.preventDefault(); e.stopPropagation(); if (this.T || this.hisob) this.rad(); else this.uy.bekor(); }
    });
  }

  /* ---------- ochish va yopish ---------- */
  get ochiq(): boolean { return !!this.u; }
  /** Sahnada taklif turibdi: muharrir bosishlarni qabul qilmaydi, faqat kamera va bosib turish */
  get korinmoqda(): boolean { return !!this.T; }
  get obyekt(): Ushlangan | null { return this.u; }
  /** true — oldingi obyektning qoʻllanmagan taklifi olib tashlandi */
  och(u: Ushlangan, barmoq = false): boolean {
    this.ovoz.bekor(); const bor = this.tashla(), f = fakt(this.uy.doc(), u, this.uy.manba); if (!f) { if (this.u) this.yop(); return bor; }
    this.u = u; this.f = f; this.qoyildi = null; this.gap = null; this.joylandi = false; this.qolda = false; this.inp.value = ''; this.yubB.classList.remove('bor'); this.ovoz.ayt(''); this.ovoz.yangila(); this.kontur(true);
    if (!this.el.isConnected) { this.uy.sahna.after(this.el); this.tingla(); }
    this.karta.setAttribute('aria-label', `${nomla(f.nom)} uchun buyruq`); this.ustChiz(); this.pastChiz(); this.el.classList.remove('kir', 'ket'); void this.el.offsetWidth; this.el.classList.add('kir');
    if (!barmoq) this.inp.focus({ preventScroll: true });
    void this.d.tayyorla().catch(() => undefined); void this.d.ulan(); return bor;
  }
  /** Obyekt boshqa xizmatda tahrirlanib qaytdi: natija allaqachon qoʻyilgan, oyna nima oʻzgarganini aytadi va bekor qilishni taklif qiladi */
  natija(u: Ushlangan, bosh: string, matn: string): void { this.och(u, true); if (!this.u) return; this.qoyildi = { doc: this.uy.doc(), matn, bosh }; this.ustChiz(); this.pastChiz(); }
  /** Shift + bosish: bir turdagi obyekt qoʻshiladi yoki olinadi */
  qoshil(v: Ushlangan | null): boolean {
    const u = this.u; if (!u || !v || v.tur !== u.tur || this.T) return false; const bor = v.ids.every(id => u.ids.includes(id)), ids = bor ? u.ids.filter(id => !v.ids.includes(id)) : [...new Set([...u.ids, ...v.ids])]; if (!ids.length) return true;
    this.u = { ...u, ids, qavat: undefined, devor: undefined }; this.yangila(); return true;
  }
  /** sahna — panel oʻz qoʻliga oldi, tozalanmaydi */
  yop(sahna = true): void {
    if (!this.u) return; this.ovoz.bekor(); this.uzil(); const bor = !!this.T; this.B = []; this.T = null; this.u = null; this.f = null; this.asl = null; this.tingla(true); clearTimeout(this.kutT);
    if (sahna && bor) this.uy.korsat(null, null); this.uy.kontur.qayt(); this.el.classList.remove('kir'); this.el.classList.add('ket');
    setTimeout(() => { if (!this.u) this.el.remove(); }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 170); this.uy.yopildi();
  }
  dispose(): void { this.ovoz.bekor(); this.uzil(); this.tingla(true); this.el.remove(); }
  private uzil(): void { this.nav++; this.uz?.(); this.uz = null; this.ac?.abort(); this.ac = null; this.hisob = false; this.bosqich = ''; }
  /** Taklifdan voz kechish: sahna joriy rejaga qaytadi */
  private tashla(): boolean { this.uzil(); const bor = !!this.T; this.B = []; this.T = null; this.zaxira = null; this.yoki = []; this.belgi = null; if (bor) this.uy.korsat(null, null); return bor; }
  private rad(): void { const m = this.B.map(b => b.matn).join('; '); if (this.tashla()) this.d.suhbat.push(`${this.f?.nom}: ${m} → rad etildi`); this.gap = null; this.kontur(); this.pastChiz(); this.inp.focus({ preventScroll: true }); }
  /** Esc: avval hisob va taklif, keyin oyna */
  private qaytar(): void { if (this.hisob || this.T || this.gap) this.rad(); else this.yop(); }
  private ortga(e: KeyboardEvent): boolean { return (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.code === 'KeyZ' || e.key.toLowerCase() === 'z'); }
  /** Oynadan tashqaridagi tugma (fokus boshqa joyda boʻlganda). true — ishlatildi */
  tugma(e: KeyboardEvent): boolean { if (!this.u) return false; if (e.key === 'Enter' && this.ovoz.band) { void this.ovoz.tugat(); return true; } if (e.key === 'Escape') { this.qaytar(); return true; } if (e.key === 'Enter' && this.T && !this.hisob) { this.qolla(); return true; } if (this.ortga(e) && (this.T || this.hisob)) { this.rad(); return true; } return (e.key === 'Delete' || e.key === 'Backspace') && !!this.T; }

  /** Reja oʻzgardi: qoʻlda tahrir, Ctrl+Z, qoʻllash, boshqa eskiz */
  changed(): void {
    if (!this.u || this.ozim) return; const bor = !!this.T || this.hisob; this.uzil(); this.B = []; this.T = null; this.yoki = []; this.belgi = null; const doc = this.uy.doc(); if (this.qoyildi && this.qoyildi.doc !== doc) this.qoyildi = null;
    this.gap = bor ? { tur: 'xato', matn: 'Reja oʻzgardi, taklif eskirdi. Buyruqni qayta bering.', variant: [] } : null; this.yangila();
  }
  private yangila(): void {
    const u = this.u; if (!u) return; const doc = this.uy.doc(); let f = fakt(doc, u, this.uy.manba);
    if (!f) { if (!this.qoyildi) { this.yop(); return; } this.f = { ...this.f!, izoh: 'rejadan olib tashlandi', tayyor: [], butun: [] }; f = null; } else this.f = f;
    this.el.classList.toggle('yoq', !f); this.ustChiz(); this.kontur(); this.pastChiz(); void this.d.tayyorla().catch(() => undefined);
  }

  /* ---------- yuqori qism: obyekt va buyruq ---------- */
  private xizB: HTMLButtonElement | null = null;
  /** Obyekt endi ushlandi, hali hech qanday buyruq berilmagan */
  private get toza(): boolean { return !this.T && !this.hisob && !this.gap && !this.qoyildi; }
  private ustChiz(): void {
    const f = this.f!, u = this.u!, tur = u.tur, hammasi = tur === 'bino' && u.ids.length > 1 && !f.butun.length && !!this.bitta; this.nom.textContent = nomla(f.nom); this.izoh.textContent = f.izoh; this.inp.placeholder = MISOL[tur];
    this.butunB.hidden = !(f.butun.length || hammasi); this.butunB.setAttribute('aria-pressed', String(hammasi)); this.butunB.textContent = `${f.butun.length && u.ids.length > 1 ? 'Butun binolar' : 'Butun bino'}, ${hammasi ? u.ids.length : f.butun.length} seksiya`;
    const x = f.butun.length && (tur !== 'bino' || u.ids.length > 1) ? null : this.uy.xizmat(u);
    this.xizB = x && h('button', { type: 'button', class: 'oq-q x', id: 'oqXizmat', 'data-svc': x.id, title: this.toza ? `${x.nom} (Enter)` : x.nom, onclick: (e: MouseEvent) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); this.yop(); x.och(b.left + b.width / 2, b.top + b.height / 2); } }, h('i', { class: 'bl', style: `--rang:var(--svc-${x.id})`, 'aria-hidden': 'true' }), x.nom) as HTMLButtonElement;
    this.tay.replaceChildren(...(this.xizB ? [this.xizB] : []),
      ...f.tayyor.map(s => h('button', { type: 'button', class: 'oq-q', onclick: () => void this.matnBer(s) }, s)));
  }
  /** «Butun bino» yoqilganda bitta seksiyaga qaytish uchun */
  private bitta: Ushlangan | null = null;
  private butun(): void {
    const u = this.u, f = this.f; if (!u || !f) return; if (this.T || this.hisob) this.tashla();
    if (f.butun.length) { this.bitta = u; this.u = { ...u, ids: f.butun, qavat: undefined, devor: undefined }; } else if (this.bitta) { this.u = this.bitta; this.bitta = null; } this.gap = null; this.yangila(); if (!tel()) this.inp.focus({ preventScroll: true });
  }
  private yubor(): void {
    if (this.ovoz.band) { void this.ovoz.tugat(); return; } const s = this.inp.value.trim(); if (!s) { if (this.T && !this.hisob) this.qolla(); else this.inp.focus(); return; }
    this.inp.value = ''; this.yubB.classList.remove('bor'); this.ovoz.ayt(''); const q = qaror(s); if (q) this.qarorQil(q); else void this.matnBer(s);
  }
  /** Taklifga yozib yoki aytib berilgan javob: tugmalari bilan bir xil */
  private qarorQil(q: 'qolla' | 'rad'): void {
    if (q === 'rad' && (this.T || this.hisob)) this.rad(); else if (q === 'rad' && this.qoyildi) this.uy.bekor();
    else if (!this.T) this.ayt('xato', 'Hozir taklif yoʻq, avval vazifa bering.'); else if (this.tayyormi) this.qolla(); else this.ayt('xato', 'Hisob tugamadi, birozdan keyin qoʻllang.');
  }

  /* ---------- buyruq ---------- */
  private ayt(tur: Gap['tur'], matn: string, variant: Variant[] = []): void { this.gap = { tur, matn, variant }; this.pastChiz(); }
  /** Matn → amal: avval oddiy soʻzlar (darrov, AI siz), boʻlmasa AI */
  async matnBer(matn: string): Promise<void> {
    const u = this.u, f = this.f; if (!u || !f) return; this.gap = null; this.qoyildi = null; const r = oddiy(matn, f.nima);
    if (r && 'amallar' in r) return this.ber(matn, r.amallar, r.yoki);
    if (r) return this.ayt('savol', r.savol, r.variant);
    const b = boshqasi(matn, f.nima); if (b) return u.tur === 'atrof' && b !== 'kocha' ? this.mavjud() : this.ayt('xato', `Bu buyruq ${NIMAGA[b]} tegishli. Avval ${NIMANI[b]} bosib turing, keyin qayta ayting.`);
    this.uzil(); const n = this.nav, ac = this.ac = new AbortController(); this.hisob = true; this.bosqich = 'Buyruq oʻqilmoqda'; this.pastChiz();
    try {
      const [m] = await Promise.all([this.d.ulan(), this.d.tayyorla()]); if (n !== this.nav) return;
      if (!m) { this.hisob = false; return this.ayt('xato', `Bu jumla tushunarsiz. Qisqaroq ayting: «${f.tayyor[0]}» yoki «${MISOL[u.tur].slice(9)}».`); }
      const j = await this.d.tushun(matn, ac.signal, [], this.qulf()); if (n !== this.nav) return; this.hisob = false; this.ac = null;
      if (j.turi === 'buyruq') return this.ber(matn, j.amallar);
      this.d.suhbat.push(`${f.nom}: ${matn} → ${j.turi === 'savol' ? `savol berildi: ${j.savol}` : j.turi}`);
      if (j.turi === 'savol') this.ayt('savol', j.savol, j.variantlar.map(v => ({ nom: v.nom, amallar: v.amallar, davom: true })));
      else if (j.turi === 'javob') { const b = begonaSon(j.matn, holatMatni(this.d.k!, this.d.L!)); this.ayt('javob', b.length ? `${j.matn} (Diqqat, bu sonlar loyiha hisobida topilmadi: ${b.join(', ')})` : j.matn); }
      else if (j.turi === 'imkonsiz') this.ayt('xato', j.sabab);
    } catch (e) { if (n !== this.nav || ac.signal.aborted) return; this.hisob = false; const c = (e as { code?: string }).code ?? ''; this.inp.value ||= matn; this.yubB.classList.add('bor'); if (c === 'kirish') return this.pastChiz(); this.ayt('xato', XATO[c] ?? (c === 'shakl' || c === 'qoida' ? aniqEmas((e as Error).message) : 'AI javob bermadi. Qayta yuboring yoki tayyor buyruqni bosing.')); }
  }
  /** Mavjud binoga loyiha binosining buyrugʻi aytildi: nima mumkinligi aytiladi */
  private mavjud(): void {
    const ich = (this.u!.ids as number[]).some(id => this.uy.manba.bino(id)?.ichida), v = (nom: string, ish: string): Variant => ({ nom, amallar: [{ amal: 'atrof_bino', ish }] });
    this.ayt('xato', ich ? 'Bu bino loyihaniki emas, xaritadagi mavjud bino: uni saqlash yoki buzish mumkin. Qavati, joyi va rangi faqat loyiha binosida oʻzgaradi.' : 'Bu bino uchastkadan tashqarida, loyiha uni oʻzgartirmaydi. Vazifasini belgilash yoki xaritadan olib tashlash mumkin.', ich ? [v('Saqla', 'saqla'), v('Buz', 'buz')] : [v('Turar joy', 'turar'), v('Noturar bino', 'noturar'), v('Olib tashla', 'olib')]);
  }
  /** Yangi buyruq oldingisiga qoʻshiladi (almash — oxirgisining oʻrniga) */
  private ber(matn: string, amallar: AmalX[], yoki: Variant[] = [], almash = false): void {
    const eski = almash ? this.B.slice(0, -1) : this.B; if (eski.reduce((t, b) => t + b.amallar.length, 0) + amallar.length > ENG_KOP) return this.ayt('xato', 'Bitta taklifda koʻpi bilan 12 ta amal boʻladi. Avval hozirgisini qoʻllang.');
    if (!this.hisob) this.zaxira = { B: this.B, T: this.T }; this.B = [...eski, { matn, amallar }]; this.yoki = yoki; this.gap = null; this.qoyildi = null; void this.hisobla();
  }
  /** Bosilgan taklif: savolga javob, sigʻmagan buyruqning yechimi yoki boshqacha tushunish */
  private variant(v: Variant, xatodan = false): void {
    const u = this.u!, f = this.f!; if (v.butun && f.butun.length) { this.bitta = u; this.u = { ...u, ids: f.butun, qavat: undefined, devor: undefined }; } else if (v.orniga?.length) this.u = { ...u, ids: v.orniga, qavat: undefined, devor: undefined }; else if (v.qosh?.length) this.u = { ...u, qosh: [...new Set([...(u.qosh ?? []), ...v.qosh])] };
    if (v.butun || v.orniga) { const g = fakt(this.uy.doc(), this.u!, this.uy.manba); if (g) { this.f = g; this.ustChiz(); } } this.ber(v.nom, v.amallar, [], !xatodan && !v.davom && this.B.length > 0);
  }
  private olib(i: number): void { this.B = this.B.filter((_, k) => k !== i); this.yoki = []; if (this.B.length) void this.hisobla(); else this.rad(); }
  private qulf(): Qulf { const u = this.u!; return qulf(u, this.uy.oqlar(u.nuqta)); }

  private async hisobla(): Promise<void> {
    this.uzil(); const n = this.nav; this.hisob = true; this.belgi = null; this.pastChiz();
    try { await this.d.tayyorla(); } catch (e) { if (n === this.nav) { this.hisob = false; this.B = []; this.ayt('xato', (e as Error).message); } return; }
    if (n !== this.nav) return; this.uz = this.d.sina(this.B.flatMap(b => b.amallar), this.qulf(), m => { if (n === this.nav) this.keldi(m); });
  }
  private keldi(m: Kelgan): void {
    const joriy = this.uy.doc();
    if (m.t === 'bosqich') { this.bosqich = m.s; const e = this.past.querySelector('.oq-hol .kb-yoz > span'); if (e) e.textContent = m.s; return; }
    if (m.t === 'xato') {
      this.hisob = false; this.uz = null; const z = this.zaxira, b = this.B[this.B.length - 1]; this.d.suhbat.push(`${this.f!.nom}: ${b?.matn} → bajarilmadi: ${m.s}`); this.B = z?.T ? z.B : []; this.T = z?.T ?? null; if (!this.T) this.uy.korsat(null, null); else this.uy.korsat(this.T.doc, null); this.kontur();
      return this.ayt('xato', m.bizniki ? m.s : 'Hisobda xato chiqdi, reja oʻzgarmadi.', m.variant ?? []);
    }
    if (m.t === 'tez') { const doc = ulash(joriy, m.doc); this.T = { doc, aynanDoc: doc, mosDoc: null, matn: { xulosa: m.xulosa, izoh: m.izoh }, aynan: null, mos: null, tur: 'aynan', tegdi: false, yechim: [] }; this.sahna(); this.pastChiz(); return; }
    const T = this.T; if (!T) return;
    if (m.t === 'chala' || m.t === 'taklif') { const d = ulash(T.aynanDoc, m.x.doc), farqli = (Object.keys(d) as (keyof Project)[]).some(k => d[k] !== T.aynanDoc[k]); T.aynan = m.x; if (farqli) { T.aynanDoc = d; T.doc = d; this.sahna(); } if (m.t === 'taklif' && !m.moslanadi) { this.hisob = false; this.uz = null; } this.toliqmi = m.t === 'taklif'; if (m.t === 'taklif' && m.moslanadi) this.bosqich = 'Meʼyorga mos oʻlchami izlanmoqda'; }
    else if (m.t === 'mos') { this.hisob = false; this.uz = null; T.yechim = m.yechim ?? []; T.chegara = m.chegara; if (m.x) { T.mos = m.x; T.mosDoc = ulash(T.aynanDoc, m.x.doc); if (!T.tegdi) { T.tur = 'mos'; T.doc = T.mosDoc; this.belgi = null; this.sahna(); } } }
    this.pastChiz();
  }
  /** Hamma qoida hisoblangan: «Qoʻllash» ochiladi, moslash hali davom etayotgan boʻlsa ham */
  private toliqmi = false;
  private get tayyormi(): boolean { return !!this.T?.aynan && (!this.hisob || this.toliqmi); }
  private get t(): TaklifX | null { const T = this.T; return T ? (T.tur === 'mos' && T.mos ? T.mos : T.aynan) : null; }
  private tanla(tur: 'aynan' | 'mos'): void { const T = this.T; if (!T || (tur === 'mos' && !T.mosDoc)) return; T.tegdi = true; if (T.tur === tur) return; T.tur = tur; T.doc = tur === 'mos' ? T.mosDoc! : T.aynanDoc; this.belgi = null; this.sahna(); this.pastChiz(); }
  /** Pullik qadam oynasi ochiq: ikkinchi bosish kutadi */
  private ruxsatda = false;
  private qolla(): void {
    const T = this.T, x = this.t; if (!T || !x || !this.tayyormi || this.ruxsatda) return;
    const r = this.uy.ruxsat(this.B.flatMap(b => b.amallar));
    if (r === true) return this.qoy(T, x);
    this.ruxsatda = true; void r.then(ok => { this.ruxsatda = false; if (ok && this.T === T && this.t === x) this.qoy(T, x); });
  }
  private qoy(T: Taklif, x: TaklifX): void {
    const f = this.f, u = this.u; if (!f || !u) return; const matn = this.xulosa(x.jurnal.xulosa).join('; '), aytilgan = this.B.map(b => b.matn).join('; '), eskiId = new Set(this.uy.doc().buildings.map(b => b.id)); this.uzil();
    this.uy.korsat(null, null); this.ozim = true; let doc: Project | null = null; try { doc = this.uy.qabul(T.doc, `${nomla(f.nom)}: ${matn}`.slice(0, 90)); } finally { this.ozim = false; }
    if (!doc) { this.uy.korsat(T.doc, null); return; } this.d.suhbat.push(`${f.nom}: ${aytilgan} → qabul qilindi`); this.B = []; this.T = null; this.yoki = []; this.gap = null; this.belgi = null; this.qoyildi = { doc, matn };
    // boʻlingan yoki qayta qurilgan bino: ushlangani yoʻqolsa, oʻrniga chiqqanlari ushlanadi
    if (u.tur === 'bino') { const bor = new Set(doc.buildings.map(b => b.id)), qol = u.ids.filter(id => bor.has(id as string)), yangi = x.ozgargan.filter(id => bor.has(id) && !eskiId.has(id)); this.u = { ...u, qosh: undefined, ids: qol.length ? qol : yangi.length ? yangi : u.ids, ...(qol.length ? {} : { qavat: undefined, devor: undefined }) }; }
    if (u.tur === 'yol') { const s = doc.streets.find(s => s.osm != null && u.ids.includes(s.osm)); if (s) this.u = { ...u, tur: 'kocha', ids: [s.id] }; }
    this.yangila(); if (!tel()) this.inp.focus({ preventScroll: true });
  }

  /* ---------- sahna: taklif va kontur ---------- */
  /** Boshqa obyektni bosib turish oxirigacha bormadi: oʻzining konturi qaytadi */
  qayta(): void { this.kontur(); }
  private sahna(where: Result['where'] | null = null, yaq = false): void { this.uy.korsat(this.T?.doc ?? null, where, yaq); this.kontur(); }
  private kontur(yangi = false): void {
    const u = this.u; if (!u) return; const { manba, H, kontur } = this.uy, doc = this.uy.doc(), T = this.T;
    if (!T) { this.asl = shakl(doc, u, manba, H); kontur.koz(this.asl); if (!yangi) this.kuzat(); return; }
    const D = T.doc, eb = new Map(doc.buildings.map(b => [b.id, b])), yb = new Map(D.buildings.map(b => [b.id, b])), shu = new Set(u.ids), joy = (a: Project['buildings'][number], b: Project['buildings'][number]) => a.footprint !== b.footprint && JSON.stringify(a.footprint) !== JSON.stringify(b.footprint) || a.floors !== b.floors || a.z0 !== b.z0 || JSON.stringify(a.tiers) !== JSON.stringify(b.tiers);
    const oz = D.buildings.filter(b => { const a = eb.get(b.id); return !a || joy(a, b); }).map(b => b.id), eski = doc.buildings.filter(a => { const b = yb.get(a.id); return !b || joy(a, b); }).map(a => a.id), kop = oz.length > 40;
    const es = new Set(doc.streets), ys = D.streets.filter(s => !es.has(s) || shu.has(s.id)).map(s => s.id);
    let yn: Shakl, es2: Shakl | null = null;
    if (u.tur === 'daha') { const r = T.aynan ? (this.t!.k.dahalar.filter(d => shu.has(d.nom)).map(d => d.ring)) : manba.dahalar().filter(d => shu.has(d.nom)).map(d => d.ring); yn = kop ? dahaShakl(r, H) : qosh(dahaShakl(r, H), binoShakl(D, oz, H)); }
    else if (u.tur === 'kocha') { yn = qosh(kochaShakl(D, ys, H), binoShakl(D, kop ? [] : oz, H)); es2 = this.asl; }
    else { yn = qosh(binoShakl(D, new Set([...(u.tur === 'bino' ? (u.ids as string[]) : []), ...(kop ? [] : oz)]), H), kochaShakl(D, ys, H), u.tur === 'bino' ? { hajm: [], yer: [] } : this.asl ?? { hajm: [], yer: [] }); es2 = binoShakl(doc, kop ? [] : eski, H); }
    kontur.koz(yn, es2); this.kuzat();
  }
  /** Vinoska uchi: bosilgan joy obyektda qolgan boʻlsa — oʻsha, aks holda obyektning oʻrtasi */
  private uchi(): P3 | null {
    const u = this.u; if (!u) return null; const { manba, H } = this.uy, p = u.nuqta, yer = (q: XY): P3 => [q[0], q[1], H(q[0], q[1]) + 0.4], orta = (r: XY[]): XY => [r.reduce((t, q) => t + q[0], 0) / r.length, r.reduce((t, q) => t + q[1], 0) / r.length], D = this.T?.doc ?? this.uy.doc(), fr = frame(D.origin);
    if (u.tur === 'bino') { const s = binoShakl(D, u.ids as string[], H).hajm; if (!s.length) return u.qavat == null ? yer(p) : [p[0], p[1], u.z]; const b = s.find(x => ichida(p, x.ring) || yaqin(p, x.ring, true).d < 1); if (b) { const t = Math.max(...s.filter(x => ichida(p, x.ring) || yaqin(p, x.ring, true).d < 1).map(x => x.z1)); return [p[0], p[1], Math.min(u.z, t)]; } const t = s.filter(x => x.tom)[0] ?? s[0], c = orta(t.ring); return [c[0], c[1], t.z1]; }
    if (u.tur === 'kocha') { const s = D.streets.find(x => u.ids.includes(x.id)); return s ? yer(yaqin(p, s.axis.map(fr.toLocal) as XY[], false).q) : yer(p); }
    if (u.tur === 'yol') { const y = manba.yol(u.ids[0] as number); return y ? yer(yaqin(p, y.pts, false).q) : yer(p); }
    if (u.tur === 'atrof') { const b = manba.bino(u.ids[0] as number); return b ? [p[0], p[1], Math.max(u.z, H(p[0], p[1]))] : yer(p); }
    return yer(p);
  }

  /* ---------- pastki qism: natija ---------- */
  private xulosa(xs: string[]): string[] { const n = nomla(this.f?.nom ?? ''), re = new RegExp(`^${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(:|\\s)\\s*`); return xs.map(s => bosh(nomla(s).replace(re, ''))); }
  private kpi(x: TaklifX): string[] {
    const a = this.d.k!.kpi, b = x.k.kpi, d = (id: string, k = 0) => { const v = (b[id] ?? 0) - (a[id] ?? 0); return Math.abs(v) < 0.5 / 10 ** k ? 0 : v; }, s = (v: number, k = 0) => `${v > 0 ? '+' : '−'}${fmt(Math.abs(v), k)}`, g = d('gfa'), ap = d('apt'), u = d('umn', 2), y = d('green', 1), j = d('parkReq');
    return [g ? `${s(g)} m² maydon` : '', ap ? `${s(ap)} xonadon` : '', u ? `UMN ${fmt(a.umn ?? 0, 2)} → ${fmt(b.umn ?? 0, 2)}` : '', y ? `koʻkalam ${fmt(a.green ?? 0, 1)} → ${fmt(b.green ?? 0, 1)} %` : '', !g && j ? `${s(j)} avtoturargoh joyi` : ''].filter(Boolean).slice(0, 3);
  }
  private qoida(z: FarqX, yomon = false): HTMLElement {
    const r = z.keyin!, w = r.where, bor = !!(w && (w.bids?.length || w.segs?.length || w.rings?.length || w.pts?.length)), J = jami(r), v0 = J ? `${r.value} / ${r.limit} ${r.unit}` : qiymat(r), v = yomon && !J && typeof z.oldin?.value === 'number' && z.oldin.value !== r.value ? `${qiymat(z.oldin).replace(r.unit, '').trim()} → ${v0}` : v0, ich: Child[] = [h('span', {}, yomon ? `Avval ham bor edi, kuchaydi: ${z.title}` : z.title), h('b', {}, v), !J && r.limit !== '' ? h('em', {}, `talab ${r.limit}`) : null];
    return bor ? h('button', { type: 'button', class: 'oq-r', 'data-q': z.id, 'aria-pressed': this.belgi === z.id, title: 'Joyini sahnada koʻrsatish', onclick: () => { const on = this.belgi !== z.id; this.belgi = on ? z.id : null; this.sahna(on ? w : null, on); this.pastChiz(); } }, ...ich) : h('div', { class: 'oq-r', 'data-q': z.id }, ...ich);
  }
  private vars(xs: Variant[], xatodan = false): HTMLElement | null { return xs.length ? h('div', { class: 'oq-t v' }, ...xs.slice(0, 5).map(v => h('button', { type: 'button', class: 'oq-q', onclick: () => this.variant(v, xatodan) }, nomla(v.nom)))) : null; }
  private pastChiz(): void {
    const T = this.T, x = this.t, g = this.gap, q: Child[] = [], fokus = this.past.contains(document.activeElement);
    if (this.B.length > 1) q.push(h('ul', { class: 'oq-l' }, ...this.B.map((b, i) => h('li', {}, h('span', {}, nomla(b.matn)), h('button', { type: 'button', class: 'oq-ib s', 'aria-label': `«${nomla(b.matn)}» ni olib tashlash`, onclick: () => this.olib(i) }, svgIcon(X))))));
    if (T) {
      const yn = x?.farq.filter(z => z.tur === 'yangi') ?? [], ym = x?.farq.filter(z => z.tur === 'yomon') ?? [], xs = this.xulosa(x?.jurnal.xulosa ?? T.matn.xulosa), iz = [...new Set(x?.jurnal.izoh ?? T.matn.izoh)].map(nomla), c = this.uy.doc(), eb = new Set(c.buildings), es = new Set(c.streets), nb = T.doc.buildings.filter(b => eb.has(b)).length, ns = T.doc.streets.filter(s => es.has(s)).length, k = x ? this.kpi(x) : [];
      if (T.mos) q.push(h('div', { class: 'oq-v', role: 'group', 'aria-label': 'Variant' }, ...(['mos', 'aynan'] as const).map(v => h('button', { type: 'button', 'data-v': v, 'aria-pressed': T.tur === v, onclick: () => this.tanla(v) }, v === 'aynan' ? 'Aynan aytilgandek' : T.mos!.farq.some(z => z.tur === 'yangi') ? 'Meʼyorga yaqinroq' : 'Meʼyorga mos'))));
      q.push(...xs.slice(0, 4).map(s => h('p', { class: 'oq-x' }, s)), ...(xs.length > 4 ? [h('p', { class: 'oq-m' }, `va yana ${xs.length - 4} ta oʻzgarish`)] : []), ...iz.slice(0, 2).map(s => h('p', { class: 'oq-m' }, s.length > 190 ? `${s.slice(0, s.lastIndexOf(' ', 188))} …` : s)));
      if (k.length) q.push(h('p', { class: 'oq-n' }, ...k.map(s => h('span', {}, s))));
      if (x) {
        if (yn.length) q.push(h('div', { class: 'oq-g' }, h('p', { class: 'oq-y' }, yn.length === 1 ? 'Meʼyordan chetlanish chiqdi' : `Meʼyordan ${yn.length} ta chetlanish chiqdi`), ...yn.slice(0, 2).map(z => this.qoida(z)))); else if (this.tayyormi) q.push(h('p', { class: 'oq-ok' }, 'Yangi chetlanish yoʻq'));
        if (ym.length) q.push(h('div', { class: 'oq-g' }, ...ym.slice(0, 1).map(z => this.qoida(z, true)), ...(ym.length > 1 ? [h('p', { class: 'oq-m' }, `va yana ${ym.length - 1} ta`)] : [])));
        if (!this.hisob && yn.length) { if (T.chegara) q.push(h('p', { class: 'oq-m' }, nomla(T.chegara))); if (T.yechim.length) q.push(h('p', { class: 'oq-m' }, 'Yechim'), this.vars(T.yechim)); else if (!T.mos && !T.chegara) q.push(h('p', { class: 'oq-m' }, 'Buyruqni saqlab, meʼyorga moslab boʻlmadi.')); }
      }
      if (this.yoki.length) q.push(h('p', { class: 'oq-m' }, 'Yoki shunday demoqchimidingiz'), this.vars(this.yoki));
      if (x) q.push(h('p', { class: 'oq-m' }, `Boshqa ${nb} bino${ns ? ` va ${ns} koʻcha` : ''} oʻzgarmadi`));
    }
    if (g) q.push(h('p', { class: g.tur === 'xato' ? 'oq-e' : g.tur === 'savol' ? 'oq-x' : 'oq-j', ...(g.tur === 'xato' ? { role: 'alert' } : {}) }, nomla(g.matn)), this.vars(g.variant, true));
    if (this.qoyildi && !T && !g) q.push(h('p', { class: 'oq-d' }, h('span', {}, h('b', {}, `${this.qoyildi.bosh ?? 'Qoʻllandi'}. `), this.qoyildi.matn), h('button', { type: 'button', class: 'oq-a', id: 'oqBekor', onclick: () => this.uy.bekor() }, 'Bekor qilish')));
    if (this.hisob) q.push(h('p', { class: 'oq-m oq-hol' }, kutYoz(this.bosqich || 'Hisoblanmoqda')));   // hamma kutish belgisi — kolba
    if (T) q.push(h('div', { class: 'oq-w' }, h('button', { type: 'button', class: 'oq-bt a', id: 'oqQabul', disabled: !this.tayyormi, title: 'Rejaga qoʻllash (Enter)', onclick: () => this.qolla() }, 'Qoʻllash'), h('button', { type: 'button', class: 'oq-bt', id: 'oqRad', title: 'Rad etish (Esc)', onclick: () => this.rad() }, 'Rad etish'), h('button', { type: 'button', class: 'oq-a', id: 'oqToliq', disabled: !T.aynan || this.hisob, onclick: () => this.batafsil() }, 'Batafsil')));
    this.past.replaceChildren(...q.filter((e): e is Node | string => !!e)); this.karta.toggleAttribute('data-past', q.some(Boolean)); this.karta.toggleAttribute('data-taklif', !!T);
    if (fokus && !tel()) this.inp.focus({ preventScroll: true }); this.joyla();
  }
  private batafsil(): void { const T = this.T, f = this.f; if (!T?.aynan || !f || this.hisob) return; const k: Kochma = { matn: this.B.map(b => b.matn).join('; '), nom: f.nom, qulf: this.qulf(), amallar: this.B.flatMap(b => b.amallar), aynan: { ...T.aynan, doc: T.aynanDoc }, mos: T.mos && T.mosDoc ? { ...T.mos, doc: T.mosDoc } : null, tur: T.tur }; this.yop(false); this.uy.toliq(k); }

  /* ---------- joyi va vinoska ---------- */
  private uchE(): { x: number; y: number } | null { const p = this.uchi(); return p && this.uy.ekran([p])[0]; }
  private joyla(): void {
    const k = this.karta; if (!this.u || !this.el.isConnected) return; const t = tel(); this.el.classList.toggle('tel', t); if (t) { k.style.translate = ''; k.style.maxHeight = ''; if (!this.joylandi) { this.joylandi = true; this.telSur(); } this.kuzat(); return; }
    const m = this.uy.maydon(); k.style.maxHeight = `${Math.max(200, m.y1 - m.y0)}px`; const b = k.offsetHeight, ustB = this.ust.offsetHeight;
    if (!this.joylandi) {
      this.joylandi = true; const a = this.uchE() ?? { x: (m.x0 + m.x1) / 2, y: (m.y0 + m.y1) / 2 }, keng = this.u.tur === 'bino' || this.u.tur === 'atrof' ? 170 : 46, xs = this.uy.kontur.nuqta.map(p => p.x).filter(v => Math.abs(v - a.x) <= keng), l = Math.min(a.x - 14, ...xs), r = Math.max(a.x + 14, ...xs);
      const ong = m.x1 - r - OCHIQ - KEN, chap = l - m.x0 - OCHIQ - KEN; let dx = 0; this.chap = ong < 0 && chap >= 0 ? true : ong >= 0 && chap < 0 ? false : ong < 0 ? l - m.x0 > m.x1 - r : a.x > m.x0 + (m.x1 - m.x0) * .58;
      if (this.chap) { this.x = Math.max(m.x0, l - OCHIQ - KEN); dx = Math.max(0, this.x + KEN + OCHIQ - l); dx = Math.min(dx, Math.max(0, m.x1 - r - 10)); } else { this.x = Math.min(m.x1 - KEN, r + OCHIQ); dx = -Math.max(0, r + OCHIQ - this.x); dx = -Math.min(-dx, Math.max(0, l - m.x0 - 10)); }
      const ax = a.x + dx, oraliq = this.chap ? ax - this.x - KEN : this.x - ax; this.y = a.y - Math.min(Math.max(0, oraliq) * QIYA * .6, 78) - ustB; if (Math.abs(dx) > 2) this.uy.sur(a.x, a.y, dx, 0);
    }
    this.x = qis(this.x, m.x0, Math.max(m.x0, m.x1 - KEN)); const y = qis(this.y, m.y0, Math.max(m.y0, m.y1 - b)); if (this.qolda) this.y = y; k.style.translate = `${Math.round(this.x)}px ${Math.round(y)}px`; this.yy = y; this.kuzat();
  }
  private yy = 0;
  /** Telefon: varaq pastda; obyekt uning ostida qolsa — sahna yuqoriga suriladi */
  private telSur(): void { const a = this.uchE(), s = this.uy.sahna.getBoundingClientRect(); if (!a) return; const chek = s.height - Math.max(300, this.karta.offsetHeight) - 70; if (a.y > chek) this.uy.sur(a.x, a.y, 0, Math.max(chek, 90) - a.y); }
  /** Kamera oʻzgardi: varaq joyida, vinoska obyekt ortidan boradi */
  kuzat(): void {
    if (!this.u) return; const a = this.uchE(), t = this.el.classList.contains('tel'), S = this.uy.sahna.getBoundingClientRect(), k = this.karta.getBoundingClientRect(), x0 = t ? k.left - S.left : this.x, y0 = t ? k.top - S.top : this.yy, w = t ? k.width : KEN, b = k.height;
    const ichi = a && a.x > x0 - 4 && a.x < x0 + w + 4 && a.y > y0 - 4 && a.y < y0 + b + 4, bor = !!a && !ichi && a.x > -40 && a.y > -40 && a.x < S.width + 40 && a.y < S.height + 40; this.el.classList.toggle('simsiz', !bor);
    if (!bor) { if (ichi && !t && !this.qolda) this.qaytaJoy(); return; } this.nq.style.translate = `${a.x.toFixed(1)}px ${a.y.toFixed(1)}px`;
    if (t) { const dy = y0 - a.y, kx = qis(a.x + (a.x < S.width / 2 ? 1 : -1) * Math.abs(dy) / QIYA, x0 + 20, x0 + w - 20); this.sim.setAttribute('d', `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${kx.toFixed(1)} ${y0.toFixed(1)}`); return; }
    const y = y0 + this.ust.offsetHeight + .75, ong = a.x > x0 + w / 2, chet = ong ? x0 + w : x0, yon = ong ? -1 : 1, kx = a.x + yon * Math.abs(y - a.y) / QIYA, ost = a.x > x0 && a.x < x0 + w; this.chap = ong; this.karta.style.setProperty('--tomon', ong ? '100%' : '0%');
    if (ost) { const past = a.y > y0 + b; this.sim.setAttribute('d', `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${a.x.toFixed(1)} ${(past ? y0 + b : y0).toFixed(1)}`); return; }
    this.sim.setAttribute('d', `M${a.x.toFixed(1)} ${a.y.toFixed(1)}${(chet - kx) * yon > 6 ? `L${kx.toFixed(1)} ${y.toFixed(1)}` : ''}L${chet.toFixed(1)} ${y.toFixed(1)}`);
  }
  /** Obyekt varaq ostida qoldi: kamera toʻxtagach yonidan yangi joy topiladi */
  private qaytaJoy(): void { clearTimeout(this.kutT); this.kutT = window.setTimeout(() => { if (this.u && !this.band && this.el.classList.contains('simsiz')) { this.joylandi = false; this.joyla(); } }, 320); }
  /** Oyna yoki yon panel oʻlchami oʻzgardi */
  sigdir(): void { this.joyla(); }

  private bx: { x: number; y: number } | null = null; private band = false;
  /** Kamera sudralayotganda varaq shaffoflashadi */
  private readonly tut = (e: PointerEvent): void => {
    if (e.type === 'pointerdown') { this.bx = this.uy.sahna.contains(e.target as Node) ? { x: e.clientX, y: e.clientY } : null; return; }
    if (e.type === 'pointermove') { if (this.bx && !this.band && e.buttons && Math.hypot(e.clientX - this.bx.x, e.clientY - this.bx.y) > 5) { this.band = true; this.el.classList.add('band'); } return; }
    this.bx = null; if (this.band) { this.band = false; this.el.classList.remove('band'); this.kuzat(); }
  };
  private readonly oyna = (): void => this.sigdir();
  private tingla(yoq = false): void { for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) if (yoq) window.removeEventListener(t, this.tut, true); else window.addEventListener(t, this.tut, true); if (yoq) window.removeEventListener('resize', this.oyna); else window.addEventListener('resize', this.oyna); }
  /** Sarlavhasidan ushlab, varaqni boshqa joyga olish */
  private sudra(e: PointerEvent): void {
    if (e.button !== 0 || tel() || (e.target as HTMLElement).closest('button')) return; e.preventDefault(); const el = e.currentTarget as HTMLElement, dx = e.clientX - this.x, dy = e.clientY - this.yy; el.setPointerCapture(e.pointerId); this.el.classList.add('sudra');
    const yur = (v: PointerEvent) => { this.qolda = true; this.x = v.clientX - dx; this.y = v.clientY - dy; this.joyla(); }, tugat = () => { el.removeEventListener('pointermove', yur); el.removeEventListener('pointerup', tugat); el.removeEventListener('pointercancel', tugat); this.el.classList.remove('sudra'); };
    el.addEventListener('pointermove', yur); el.addEventListener('pointerup', tugat); el.addEventListener('pointercancel', tugat);
  }
}
