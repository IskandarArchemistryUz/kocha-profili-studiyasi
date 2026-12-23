/**
 * «Yordamchi»: bitta maydon, vazifa yoziladi yoki aytiladi.
 * Vazifa: jumla yoki tayyor buyruq → amal → rejaning nusxasida hisob → meʼyorlar oldin/keyin → qaror odamda. Joriy reja qabul qilinmaguncha oʻzgarmaydi.
 * Savol boʻlsa, javobi shu oynaning jurnaliga yoziladi (agent/panel.ts, faqat oʻqiydi). Vazifa bilan savolni tarjimon ajratadi, alohida tugma yoʻq.
 */
import '../agent.css';
import './buyruq.css';
import { h, svgIcon, fmt } from '../../ui/dom';
import { sirkul } from '../../ui/kolba';
import { onLang, tr } from '../../i18n';
import type { AgentPanel } from '../panel';
import type { Project } from '../../core/doc';
import type { Result } from '../../norms/rules';
import type { XY } from '../../core/geo';
import type { Tur } from './yadro';
import { tanlanganga, type AmalX, type FarqX, type Kor, type Lugat, type QoidaX, type Qulf, type TaklifX } from './tur';
import { fakt, nomla, qulf, type Manba, type Ushlangan } from './nima';
import { aniqEmas, begonaSon, holatMatni, izohla } from './tushun';
import { KIRISH, SSENARIY, type Miya } from './miya';
import { qaror } from './qaror';
import { Ovoz } from './ovoz';
import type { Dvigatel } from './dvigatel';

export interface BuyruqHost {
  doc(): Project;
  /** sahnada taklif (null — joriy reja) va belgilar */
  korsat(doc: Project | null, where: Result['where'] | null, yaqin?: boolean): void;
  /** sahnada tanlangan obyektlar id si */
  tanlangan(): { bino: string[]; kocha: string[]; daha: number | null };
  tozala(): void;
  /** tanlangan obyekt ushlangandek (buyruq faqat oʻshanga berilishi uchun) va tanlovni qaytarish */
  obyekt(): Ushlangan | null;
  tanla(u: Ushlangan): void;
  manba: Manba;
  /** «oʻngga», «yuqoriga» — shu nuqtada sahnadagi qaysi yoʻnalish */
  oqlar(p: XY): Qulf['ekran'];
  /** Fasad va tom — pullik qadam sharti (muharrirda); `true` — darhol qoʻllash mumkin */
  ruxsat(amallar: AmalX[]): true | Promise<boolean>;
  /** qabul: shu eskizga (bitta qadam, Ctrl+Z) yoki yangi eskizga; yangi hujjat qaytadi */
  qabul(t: Project, yangiEskiz: boolean, nom: string): Project | null;
  eskizJoyi(): boolean;
  bekor(): void;
  /** savollarga javob beruvchi (Lab serveri yoki prototipda sahifaning Claude ulanishi); yoʻq boʻlsa null */
  maslahat(): Promise<AgentPanel | null>;
  /** «Hozir / Taklif» almashtirgichi turadigan joy */
  stage(): HTMLElement;
  /** joy tor (telefon): yozish maydonidagi izoh misolsiz */
  qisqa?(): boolean;
  /** taklif chiqdi yoki yopildi (telefon varagʻi shunga qarab tushadi) */
  taklif?(bor: boolean): void;
  onClose(): void;
}
/** Obyekt oynasidagi taklif: panelda toʻliq (jadval, hamma qoida) koʻrsatish uchun. nom — ushlangan obyekt */
export interface Kochma { matn: string; nom: string; qulf: Qulf; amallar: AmalX[]; aynan: TaklifX; mos: TaklifX | null; tur: 'aynan' | 'mos' }
interface Holati { matn: string; nom?: string; /** buyruq berilgandagi tanlov: taklif koʻrsatilganda olinadi, qarordan keyin qaytadi */ obyekt?: Ushlangan | null; amallar: AmalX[]; aynan: TaklifX; mos: TaklifX | null; tur: 'aynan' | 'mos'; kutmoqda: boolean; el: HTMLElement; hozir: boolean; belgi: string | null; /** suhbat tarixiga «koʻrsatildi» deb yozilgan */ aytildi?: boolean }

const X = '<path d="M6 6l12 12M18 6L6 18"/>', SEND = '<path d="M5 12h14M13 6l6 6-6 6"/>';
export const KPI: [string, string, number][] = [['gfa', 'Umumiy maydon, m²', 0], ['umn', 'UMN, uchastka', 2], ['umnMax', 'UMN, eng zich daha', 2], ['apt', 'Xonadon', 0], ['pop', 'Aholi', 0], ['density', 'Zichlik, kishi/ga', 0], ['parkProv', 'Avtoturargoh, joy', 0], ['parkReq', 'Kerakli joy', 0], ['green', 'Koʻkalam, %', 1], ['school', 'Maktab, oʻrin', 0], ['mtm', 'MTM, oʻrin', 0]];
const GURUH: [Tur, string][] = [['yangi', 'Yangi chetlanish'], ['yomon', 'Oldin ham bor edi, kuchaydi'], ['korib', 'Koʻrib chiqish kerak'], ['tuzaldi', 'Tuzaldi']];
export const XATO: Record<string, string> = { not_granted: 'Claude ga murojaat uchun ruxsat berilmadi. Tayyor buyruqlar ruxsatsiz ham ishlaydi.', rate_limited: 'Claude hozir band yoki limit tugagan. Birozdan keyin qayta yuboring.', insufficient: 'Tanga yetmaydi.', offline: 'Server bilan aloqa yoʻq. Tayyor buyruqlar serversiz ham ishlaydi.' };
export const qiymat = (r: QoidaX | null): string => !r ? 'yoʻq edi' : typeof r.value === 'number' ? `${fmt(r.value, r.digits ?? (Math.abs(r.value) < 20 && !Number.isInteger(r.value) ? 2 : 0))} ${r.unit}`.trim() : r.status === 'pass' ? 'bajarilgan' : r.status === 'na' ? 'tegishli emas' : String(r.value ?? 'aniqlash kerak');
/** Meʼyor qiymati «bajarilgan / jami» boʻlgan qoidalar (yongʻin yoʻli: 25 / 33 bino): chegara — jami soni, talab emas */
export const jami = (r: QoidaX | null): boolean => !!r && (r.unit === 'bino' || r.unit === 'kvartal') && typeof r.value === 'number' && /^[1-9]\d*$/.test(String(r.limit));
export const bosh = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** Savol qaysi ssenariy bilan beriladi: audit xulosasi va brief bilan solishtirish uzunroq, narxi ham boshqa (tasdiq bilan) */
const savolTuri = (s: string): string => /(^|[^\p{L}])(audit|аудит)(?!or|ор)/iu.test(s) ? 'mr.audit' : /(^|[^\p{L}])(brief|brif|бриф)(?!ing|инг)/iu.test(s) ? 'mr.brief' : 'mr.ask';
/** Tarjima qilingan matnni qisqartiradi: avval qisqartirilsa, yarim gap lugʻatdan topilmaydi */
const qisqa = (s: string): string => { const t = s.replace(/\s+/g, ' ').trim(); return t.length <= 170 ? t : `${t.slice(0, t.slice(0, 170).lastIndexOf(' '))} …`; };

export class BuyruqPanel {
  readonly el: HTMLElement;
  private log = h('div', { class: 'ag-log', 'aria-live': 'polite' });
  private matn = h('textarea', { class: 'ag-in', id: 'bqMatn', rows: 2, maxlength: 2000, 'aria-label': tr('Vazifa yoki savol') }) as HTMLTextAreaElement;
  private ovoz: Ovoz;
  private eslatma = h('span', { class: 't-small ag-free' }, 'Avval nusxada sinaladi');
  private m: AgentPanel | null = null;
  /** savolga javob yozilyapti */
  private sorov = false;
  private yubor = h('button', { class: 'btn btn-primary', id: 'bqYubor', type: 'button', onclick: () => this.yuborish() }) as HTMLButtonElement;
  private tan = h('div', { class: 'bq-tan', id: 'bqTan', hidden: true });
  private quti: HTMLElement;
  private pill: HTMLElement | null = null;
  private kirish: HTMLElement | null = null;
  /** hisobni shu yerda uzish */
  private uz: (() => void) | null = null;
  /** davom etayotgan ish; passiv — birinchi ochilishdagi reja oʻqilishi (yuborishga toʻsqinlik qilmaydi) */
  private band: { el: HTMLElement; ac: AbortController; passiv: boolean } | null = null;
  private t: Holati | null = null;
  private qoyildi: { doc: Project; el: HTMLElement } | null = null;
  private yangilash = 0;

  private get k(): Kor | null { return this.d.k; }
  private get L(): Lugat | null { return this.d.L; }
  private get miya(): Miya | null | undefined { return this.d.miya; }
  private get suhbat(): string[] { return this.d.suhbat; }

  constructor(private o: BuyruqHost, private d: Dvigatel) {
    this.matn.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.yuborish(); } });
    this.ovoz = new Ovoz({ id: 'bqOvoz', maydon: this.matn, yubor: () => this.yuborish(), ozgardi: bor => { this.matn.placeholder = tr(this.o.qisqa?.() ? (bor ? 'Vazifani yozing yoki ayting' : 'Vazifani yozing') : bor ? 'Vazifani yozing yoki ayting, masalan: binolar 9 qavatdan oshmasin' : 'Vazifani yozing, masalan: binolar 9 qavatdan oshmasin'); } });
    this.quti = h('div', { class: 'ag-box' }, this.matn, h('div', { class: 'row ag-row' }, this.eslatma, this.ovoz.el, this.yubor));
    this.el = h('section', { class: 'agentp bq', id: 'buyruqPanel', 'aria-label': 'Yordamchi', hidden: true },
      h('div', { class: 'ag-head' }, h('div', { class: 'ag-title' }, h('span', { class: 't-title' }, 'Yordamchi'),
        h('div', { class: 't-small' }, 'Vazifa bering yoki savol soʻrang. Reja faqat tasdiqlasangiz oʻzgaradi.')),
        h('button', { class: 'ib sm ag-x', id: 'bqYop', type: 'button', 'aria-label': 'Yopish', onclick: () => this.close() }, svgIcon(X))),
      this.log, h('div', { class: 'ag-foot' }, this.tan, this.quti, this.ovoz.izoh));
    this.tugma();
  }

  /* ---------- ochish, yopish, hujjat oʻzgarishi ---------- */
  get isOpen(): boolean { return !this.el.hidden; }
  /** qarorni kutayotgan taklif bor (sahnada koʻrinmasa ham) */
  get kutilmoqda(): boolean { return !!this.t; }
  /** taklif sahnada koʻrinib turibdi — muharrir bosishlarni qabul qilmaydi */
  get korinmoqda(): boolean { return !!this.t && !this.t.hozir; }
  open(): void { this.el.hidden = false; this.ovoz.yangila(); void this.ulan(); void this.tayyorla(); this.tanlov(); if (this.t) this.sahna(); if (!matchMedia('(pointer:coarse)').matches) setTimeout(() => this.matn.focus(), 30); }
  close(): void { this.ovoz.bekor(); if (this.t && !this.t.hozir) { this.t.hozir = true; this.sahna(); this.kart(); this.qaytar(this.t.obyekt); } this.pill?.remove(); this.pill = null; this.el.hidden = true; this.o.onClose(); }
  toggle(): void { if (this.isOpen) this.close(); else this.open(); }
  dispose(): void { this.tilUz(); this.ovoz.bekor(); clearTimeout(this.yangilash); this.uz?.(); this.m?.toxtat(); this.pill?.remove(); this.el.remove(); }
  /** Reja oʻzgardi (qoʻlda tahrir, Ctrl+Z, boshqa eskiz): taklif endi eski rejaga tegishli */
  changed(): void {
    const doc = this.o.doc(); if (this.qoyildi && this.qoyildi.doc !== doc) { this.qoyildi.el.querySelector('button')?.remove(); this.qoyildi = null; }
    if (this.d.doc === doc) return;   // hisob shu rejaniki (qoʻllagach darhol qaytarilsa ham)
    if (this.t) this.yop('Reja oʻzgardi, taklif eskirdi', false);
    clearTimeout(this.yangilash); if (this.isOpen) this.yangilash = window.setTimeout(() => void this.tayyorla(), 1200);
  }
  /** Sahnada tanlov almashdi */
  tanlov(): void {
    const n = this.nomlar(); this.tan.hidden = !n.length;
    this.tan.replaceChildren(...(n.length ? [h('span', {}, 'Tanlangan'), h('b', {}, n.length > 6 ? `${n.length} ta bino` : n.join(', ')), h('button', { class: 'ib sm ag-x', type: 'button', 'aria-label': 'Tanlovni tozalash', onclick: () => this.o.tozala() }, svgIcon(X))] : []));
    if (this.kirish?.isConnected && !this.t) this.kirishChiz();
  }
  /** Taklif sahnada koʻrinayotganda tanlov olinadi; foydalanuvchi boshqa narsa tanlamagan boʻlsa, qaytariladi */
  private qaytar(u?: Ushlangan | null): void { const s = this.o.tanlangan(); if (u && !s.bino.length && !s.kocha.length && s.daha == null) this.o.tanla(u); }
  private nomlar(): string[] {
    const k = this.k; if (!k) return []; const s = this.o.tanlangan(), b = new Set(s.bino);
    if (b.size) return k.binolar.filter(x => b.has(x.id)).map(x => x.nom);
    if (s.kocha.length) return k.kochalar.filter(x => s.kocha.includes(x.id)).map(x => x.nom);
    return s.daha != null ? k.dahalar.filter(d => d.i === s.daha).map(d => d.nom) : [];
  }

  /** Joriy reja hisobi yangi boʻlsin; birinchi ochilishda tayyor buyruqlar chiqadi */
  private async tayyorla(): Promise<boolean> {
    const yuk = !this.k && !this.band ? this.ishBoshla('Reja va meʼyorlar oʻqilmoqda', true) : null;
    try { await this.d.tayyorla(); } catch (e) { this.xato((e as Error).message); return false; } finally { if (yuk && this.band?.ac === yuk) this.ishTugat(); }
    if (!this.t) { if (!this.log.childElementCount) { this.kirish = h('div', { class: 'bq-kir' }); this.log.append(this.kirish); } this.tanlov(); if (this.kirish?.isConnected) this.kirishChiz(); }
    return true;
  }

  /* ---------- band holati ---------- */
  private ishBoshla(s: string, passiv = false): AbortController {
    if (!passiv) this.ovoz.bekor(); this.ishTugat(); const ac = new AbortController(), el = h('div', { class: 'ag-steps bq-ish', role: 'status' }, sirkul(16, true), h('span', {}, s)); this.log.append(el); this.band = { el, ac, passiv }; this.tugma(); this.past(el); return ac;
  }
  private ishTugat(): void { this.band?.el.remove(); this.band = null; this.tugma(); }
  private toxtat(): void { if (this.sorov) return void this.m?.toxtat(); const b = this.band; if (!b) return; b.ac.abort(); this.uz?.(); this.uz = null; this.ishTugat(); if (this.t?.kutmoqda) { this.t.kutmoqda = false; this.kart(); } this.eslat('Toʻxtatildi, reja oʻzgarmadi.'); }
  private tugma(): void {
    const b = !!this.band && !this.band.passiv, band = b || this.sorov, n = this.narx(); this.el.toggleAttribute('data-band', b);
    this.yubor.replaceChildren(band ? 'Toʻxtatish' : n ? `Yuborish · ${n}` : 'Yuborish', ...(band ? [] : [svgIcon(SEND)]));
    this.log.querySelectorAll<HTMLButtonElement>('[data-kut]').forEach(x => { x.disabled = b; });
    this.ovoz.el.disabled = band;
  }
  /** Yuborish tugmasidagi narx: buyruq (server) yoki savol */
  private narx(): string {
    if (this.miya) return this.miya.tanga ? this.m?.narx(SSENARIY) || `${this.miya.tanga} tanga` : '';
    return this.m?.narx('mr.ask') ?? '';
  }

  /* ---------- savol ---------- */
  private ula(m: AgentPanel | null): void { if (!m || this.m) return; this.m = m; m.joyga(this.log, KIRISH); this.kvota(); this.narxYangila(); }
  private narxYangila(): void { void this.m?.yangila().then(() => this.kvota()); }
  /** Haftalik bepul vazifa va savollar soni */
  private kvota(): void { const f = this.m?.bepul(); this.eslatma.replaceChildren(...(f ? [f[0], ' ', h('b', {}, f[1])] : ['Avval nusxada sinaladi'])); this.tugma(); }
  /** Savolga javob shu jurnalga yoziladi, kutilayotgan taklif joyida qoladi. false — berilmadi (kirilmadi yoki narxi maʼqul boʻlmadi) */
  async sora(savol: string, scenario = 'mr.ask', savolsiz = false): Promise<boolean> {
    this.ula(this.m ?? await this.o.maslahat()); const m = this.m; if (!m || this.sorov) return false;
    this.kirish?.remove(); this.kirish = null; this.sorov = true; this.tugma();
    try { return await m.ask(savol, scenario, savolsiz); } finally { this.sorov = false; this.tugma(); this.narxYangila(); }
  }
  private past(e: HTMLElement): void { requestAnimationFrame(() => { this.log.scrollTop = e.offsetTop - this.log.offsetTop - 8; }); }
  private eslat(s: string): void { const e = h('div', { class: 'ag-note' }, s); this.log.append(e); this.past(e); }
  private xato(s: string): void { const e = h('div', { class: 'ag-note warn', role: 'alert' }, nomla(s)); this.log.append(e); this.past(e); }

  /* ---------- tayyor buyruqlar (modelsiz) ---------- */
  private tayyor(): [string, AmalX[]][] {
    const k = this.k; if (!k) return []; const n = this.nomlar();
    if (n.length && n[0][0] === 'B') { const q = { bino: n }, s = n.length > 1 ? 'Tanlanganlar' : n[0]; return [[`${s}: 1 qavat qoʻsh`, [{ amal: 'qavat', qamrov: q, tur: 'farq', n: 1 }]], [`${s}: 2 qavat olib tashla`, [{ amal: 'qavat', qamrov: q, tur: 'farq', n: -2 }]], [`${s}: birinchi qavat savdo boʻlsin`, [{ amal: 'birinchi_qavat', qamrov: q, vazifa: 'savdo' }]], [`${s}: tomning 40 % i yashil`, [{ amal: 'tom', qamrov: q, yashil: 40 }]]]; }
    if (n.length && n[0][0] === 'K') { const s = k.kochalar.find(x => x.nom === n[0])!, K = nomla(s.nom); return [[`${K} ni 20 metrli turar joy koʻchasi qil`, [{ amal: 'kocha_profili', kocha: [s.nom], profil: 'turar-20' }]], [`${K} boʻyida birinchi qavatlar savdo boʻlsin`, [{ amal: 'birinchi_qavat', qamrov: { kocha: [s.nom] }, vazifa: 'savdo' }]], [`${K} boʻyi 7 qavatdan oshmasin`, [{ amal: 'qavat', qamrov: { kocha: [s.nom] }, tur: 'kopi', n: 7 }]]]; }
    if (n.length) { const q = { daha: n }; return [[`${n[0]} 9 qavatdan oshmasin`, [{ amal: 'qavat', qamrov: q, tur: 'kopi', n: 9 }]], [`${n[0]} ga 16 qavatgacha minoralar joyla`, [{ amal: 'joylash', qamrov: q, tipologiya: 'minora', maxQavat: 16 }]], [`${n[0]} ni maktab qil`, [{ amal: 'funksiya', qamrov: q, vazifa: 'maktab' }]], [`${n[0]}: boshqa variant koʻrsat`, [{ amal: 'joylash', qamrov: q, boshqaVariant: true }]]]; }
    const D = k.dahalar.filter(x => x.bino.length && !['mtm', 'maktab'].includes(x.vazifa)).sort((a, b) => b.ga - a.ga), s = k.kochalar[0], mx = Math.max(0, ...k.binolar.map(b => b.qavat)); if (!D.length) return [];
    const m = D[Math.min(2, D.length - 1)], c = Math.max(3, mx - 4);
    return [[`Binolar ${c} qavatdan oshmasin`, [{ amal: 'qavat', qamrov: { hammasi: true }, tur: 'kopi', n: c }]], ['Shimol tomonga 3 qavat qoʻsh', [{ amal: 'qavat', qamrov: { tomon: 'shimol' }, tur: 'farq', n: 3 }]],
      ...(s ? [[`${nomla(s.nom)} boʻyida birinchi qavatlar savdo boʻlsin`, [{ amal: 'birinchi_qavat', qamrov: { kocha: [s.nom] }, vazifa: 'savdo' }]] as [string, AmalX[]], [`${nomla(s.nom)} ni 20 metrli turar joy koʻchasi qil`, [{ amal: 'kocha_profili', kocha: [s.nom], profil: s.profil === 'turar-20' ? 'mahalla-15' : 'turar-20' }]] as [string, AmalX[]]] : []),
      [`${m.nom} ni maktab qil`, [{ amal: 'funksiya', qamrov: { daha: [m.nom] }, vazifa: 'maktab' }]], ['Meʼyordan chetlanishlarni tuzat', [{ amal: 'meyor_tuzat', qoida: ['hammasi'] }]]];
  }
  private kirishChiz(): void {
    const n = this.nomlar(), T = this.tayyor();
    this.kirish!.replaceChildren(T.length ? h('div', { class: 't-small' }, n.length ? 'Tanlangan obyekt uchun' : 'Tayyor buyruqlar. Sahnada bino, daha yoki koʻchani tanlasangiz, roʻyxat shunga moslashadi.') : h('div', { class: 'ag-intro' }, 'Rejada hali bino yoʻq. Avval «Hajmlar» qadamida binolarni joylang, keyin buyruq bering.'),
      ...T.map(([s, a]) => { const b = h('button', { class: 'bq-tay', type: 'button', 'data-kut': '', onclick: () => void this.ber(s, a) }, s) as HTMLButtonElement; b.disabled = !!this.band; return b; }), ...(T.length ? [h('div', { class: 't-small' }, this.ishora(n))] : []));
  }
  private ishora(n: string[]): string {
    if (!n.length) return 'Bitta obyektga buyruq berish uchun uni sahnada tanlang yoki bosib turing.';
    if (!this.miya || n[0][0] === 'D') return '';
    return n[0][0] === 'K' ? 'Shu koʻchaning oʻzi haqida ham yozishingiz mumkin: masalan, «velo yoʻlak qoʻsh».' : `${n.length > 1 ? 'Tanlanganlar' : 'Shu bino'} haqida ham yozishingiz mumkin: masalan, «fasadi qizil gʻisht boʻlsin».`;
  }

  /* ---------- buyruq ---------- */
  private async ulan(): Promise<void> {
    const [, m] = await Promise.all([this.d.ulan(), this.o.maslahat()]); this.ula(m); this.tugma();
    this.quti.hidden = !this.miya && !this.m; this.el.querySelector('.bq-yoq')?.remove();
    if (!this.miya) this.quti.after(h('div', { class: 't-small bq-yoq', 'data-izohsiz': '' }, this.m ? 'Erkin jumla bilan hozircha faqat savol berish mumkin; oʻzgartirish uchun tayyor buyruqni tanlang.' : 'Erkin jumla yozish Lab serveri ulanganda ishlaydi. Tayyor buyruqlar serversiz ishlaydi.'));
    else if (this.k && this.kirish?.isConnected && !this.t) this.kirishChiz();
  }
  private yuborish(): void {
    if (this.ovoz.band) { void this.ovoz.tugat(); return; }
    if (this.sorov || (this.band && !this.band.passiv)) { this.toxtat(); return; } const s = this.matn.value.trim(); if (!s) { this.matn.focus(); return; } this.matn.value = ''; this.ovoz.ayt('');
    const q = qaror(s); if (q) this.qarorQil(q); else void this.erkin(s);
  }
  /** Taklifga yozib yoki aytib berilgan javob: tugmalari bilan bir xil */
  private qarorQil(q: 'qolla' | 'rad'): void {
    if (this.t) { if (q === 'qolla') this.qabul(false); else { this.yop('Rad etildi'); this.kirishQayt(); } }
    else if (q === 'rad' && this.qoyildi) this.o.bekor();
    else this.eslat('Hozir taklif yoʻq, avval vazifa bering.');
  }
  private yopKirish(): void { if (this.t) this.yop('Rad etildi'); this.kirish?.remove(); this.kirish = null; }
  private dedim(s: string): HTMLElement { const e = h('div', { class: 'ag-q' }, s); this.log.append(e); return e; }
  private aytib(a: AmalX[]): string { return a.map(x => { try { return bosh(nomla(izohla(x, this.L!, this.k!.rules))); } catch { return 'nomaʼlum amal'; } }).join('; '); }

  /** Tayyor amal(lar)ni sinash */
  async ber(matn: string, amallar: AmalX[]): Promise<void> { if (this.band) return; this.yopKirish(); this.dedim(matn); await this.sina(matn, amallar); }
  private async sina(matn: string, amallar: AmalX[]): Promise<void> {
    if (this.t) this.yop('Rad etildi');   // yangi buyruq oldingi taklifning oʻrnini oladi
    // tanlangan obyekt haqidagi amal faqat oʻshanga: obyekt oynasidagidek qulf bilan (boshqa narsa oʻzgarsa, hisob rad etadi)
    const u = this.o.obyekt(), f = u && amallar.some(tanlanganga) ? fakt(this.o.doc(), u, this.o.manba) : null, q = f ? qulf(u!, this.o.oqlar(u!.nuqta)) : null;
    const ac = this.ishBoshla('Rejaning nusxasida hisoblanmoqda'); if (!await this.tayyorla() || ac.signal.aborted) { if (!ac.signal.aborted) this.ishTugat(); return; }
    this.uz = this.d.sina(amallar, q, m => {
      if (ac.signal.aborted) return;
      if (m.t === 'bosqich') { const s = this.band?.el.querySelector('span'); if (s) s.textContent = m.s; }
      else if (m.t === 'xato') { this.ishTugat(); const e = h('div', { class: 'ag-note warn', role: 'alert' }, h('b', {}, this.aytib(amallar)), m.bizniki ? nomla(m.s) : 'Hisobda xato chiqdi, reja oʻzgarmadi.'); this.log.append(e); this.past(e); this.suhbat.push(`${matn} → bajarilmadi: ${m.s}`); this.kirishQayt(); }
      else if (m.t === 'taklif') {
        this.t = { matn, nom: f?.nom, obyekt: u, amallar, aynan: m.x, mos: null, tur: 'aynan', kutmoqda: m.moslanadi, el: h('div', { class: 'bq-kart' }), hozir: false, belgi: null }; this.log.append(this.t.el);
        if (m.moslanadi) { const s = this.band?.el; if (s) { this.log.append(s); (s.querySelector('span') as HTMLElement).textContent = 'Meʼyorga mos varianti izlanmoqda'; } } else this.ishTugat();
        this.kart(); this.sahna(); this.past(this.t.el);
      } else if (m.t === 'mos' && this.t) { this.t.kutmoqda = false; this.t.mos = m.x; if (m.x) this.t.tur = 'mos'; this.t.belgi = null; this.ishTugat(); this.kart(); this.sahna(); this.past(this.t.el); }
    });
  }
  private kirishQayt(): void { this.kirish = h('div', { class: 'bq-kir' }); this.log.append(this.kirish); this.kirishChiz(); }

  /** Ushlangandek obyekt nomlari (taklif koʻrinib turganda sahnada tanlov yoʻq) */
  private nomlarU(u: Ushlangan | null): string[] {
    const k = this.k; if (!k || !u) return []; const s = new Set(u.ids.map(String));
    return u.tur === 'bino' ? k.binolar.filter(x => s.has(x.id)).map(x => x.nom) : u.tur === 'kocha' ? k.kochalar.filter(x => s.has(x.id)).map(x => x.nom) : u.tur === 'daha' ? k.dahalar.filter(d => s.has(d.nom)).map(d => d.nom) : [];
  }
  private async erkin(matn: string): Promise<void> {
    // savolmi yoki buyruqmi — tarjimon aytadi, shuning uchun kutilayotgan taklif hozircha bekor qilinmaydi
    const u = this.o.obyekt() ?? this.t?.obyekt ?? null, f = u ? fakt(this.o.doc(), u, this.o.manba) : null;
    if (!this.miya && !f) { if (!await this.sora(matn, savolTuri(matn))) this.matn.value ||= matn; return; }
    this.kirish?.remove(); this.kirish = null; const gap = this.dedim(matn), ac = this.ishBoshla('Buyruq oʻqilmoqda');
    try {
      // tanlangan obyektga aytilgan aniq qisqa gap AI siz oʻqiladi — obyekt oynasidagidek
      if (f) { const a = (await import('./tanlov')).tezOqish(matn, f.nima); if (ac.signal.aborted) return; if (a) { this.ishTugat(); return void this.sina(matn, a); } }
      if (!this.miya) { this.ishTugat(); return void this.sora(matn, savolTuri(matn), true); }
      if (!await this.tayyorla()) return this.ishTugat(); if (ac.signal.aborted) return;
      if (this.t && !this.t.aytildi) { this.t.aytildi = true; this.suhbat.push(`${this.t.matn} → taklif koʻrsatilgan, hali qoʻllanmagan`); }
      const j = await this.d.tushun(matn, ac.signal, this.nomlar().length ? this.nomlar() : this.nomlarU(u), null, f ? qulf(u!, this.o.oqlar(u!.nuqta)) : null, !!this.m); if (ac.signal.aborted) return; this.ishTugat();
      if (j.turi === 'maslahat') { this.suhbat.push(`${matn} → maslahatchi javob beradi`); return void this.sora(matn, savolTuri(matn), true); }
      if (j.turi === 'buyruq') return void this.sina(matn, j.amallar);
      if (j.turi === 'savol') { const e = h('div', { class: 'bq-kir' }, h('b', {}, nomla(j.savol)), ...j.variantlar.map(v => h('button', { class: 'bq-tay', type: 'button', 'data-kut': '', title: this.aytib(v.amallar), onclick: () => void this.ber(nomla(v.nom), v.amallar) }, nomla(v.nom)))); this.log.append(e); this.past(e); }
      else if (j.turi === 'javob') { const b = begonaSon(j.matn, holatMatni(this.k!, this.L!)); this.log.append(h('div', { class: 'ag-ans' }, nomla(j.matn))); if (b.length) this.xato(`Bu sonlar loyiha hisobida topilmadi: ${b.join(', ')}`); }
      else this.eslat(nomla(j.sabab));
      this.suhbat.push(`${matn} → ${j.turi === 'savol' ? `savol berildi: ${j.savol}` : j.turi}`);
    } catch (e) {
      if (ac.signal.aborted) return; this.ishTugat(); const c = (e as { code?: string }).code ?? '';
      if (c === 'kirish') { gap.remove(); this.matn.value ||= matn; if (!this.log.childElementCount) this.kirishQayt(); return; }   // kirish oynasi yopildi: gap maydonda qoladi
      this.xato(XATO[c] ?? (c === 'shakl' || c === 'qoida' ? aniqEmas((e as Error).message) : 'Model javob bermadi. Qayta yuboring.')); this.matn.value ||= matn;
    }
  }
  /** Obyekt oynasidagi taklif shu yerda davom etadi: jadval, hamma qoida, yangi eskiz */
  ol(x: Kochma): void {
    if (this.band) this.toxtat(); if (this.t) this.yop('Rad etildi'); this.kirish?.remove(); this.kirish = null; this.dedim(`${nomla(x.nom)}: ${x.matn}`);
    this.t = { matn: x.matn, nom: x.nom, amallar: x.amallar, aynan: x.aynan, mos: x.mos, tur: x.tur, kutmoqda: false, el: h('div', { class: 'bq-kart' }), hozir: false, belgi: null };
    this.log.append(this.t.el); this.kart(); this.sahna(); this.past(this.t.el);
  }

  /* ---------- taklif: sahna ---------- */
  private get x(): TaklifX | null { return this.t && (this.t.tur === 'mos' && this.t.mos ? this.t.mos : this.t.aynan); }
  /** Natija qatorlari qismlab tarjima qilinadi, sahna yozuvi esa rasm: til almashsa ikkalasi qayta chiziladi */
  private readonly tilUz = onLang(() => { if (this.t && this.x) { this.kart(); this.sahna(); } });
  /** Oʻzgargan binolar yashil kontur va yozuv bilan (koʻp boʻlsa — daha boʻyicha bitta yozuv). Yozuv sahnada rasm boʻladi, shuning uchun shu yerda tarjima qilinadi */
  private belgilar(x: TaklifX): NonNullable<Result['where']> {
    const eski = new Map(this.k!.binolar.map(b => [b.id, b])), S = new Set(x.ozgargan), bs = x.k.binolar.filter(b => S.has(b.id)), labels: { at: XY; text: string }[] = [];
    if (bs.length <= 10) for (const b of bs) { const a = eski.get(b.id); labels.push({ at: b.c, text: !a ? tr(`${b.qavat} qavat`) : a.qavat !== b.qavat ? `${a.qavat} → ${tr(`${b.qavat} qavat`)}` : tr(a.noturar !== b.noturar ? (b.noturar ? 'pastki qavat noturar' : 'pastki qavat turar') : 'oʻzgardi') }); }
    else for (const d of x.k.dahalar) { const n = bs.filter(b => b.daha === d.nom), o = n.map(b => eski.get(b.id)?.qavat).filter((v): v is number => v != null), or = (v: number[]) => { const a = Math.min(...v), b = Math.max(...v); return a === b ? `${a}` : `${a}–${b}`; }; if (n.length) labels.push({ at: d.c, text: `${d.nom}: ${o.length === n.length && or(o) !== or(n.map(b => b.qavat)) ? `${or(o)} → ` : ''}${tr(`${or(n.map(b => b.qavat))} qavat`)}` }); }
    return { need: { rings: bs.map(b => b.ring), labels } };
  }
  private sahna(yaqin = false): void {
    const t = this.t, x = this.x; this.pillChiz(); if (!t || !x || t.hozir) return this.o.korsat(null, null);
    const f = t.belgi ? x.farq.find(q => q.id === t.belgi) : null; this.o.korsat(x.doc, f?.keyin?.where ?? this.belgilar(x), yaqin);
  }
  private pillChiz(): void {
    this.pill?.remove(); this.pill = null; const t = this.t; if (this.isOpen) this.o.taklif?.(!!t); if (!t || !this.isOpen) return;
    const s = (v: boolean, nom: string) => h('button', { type: 'button', 'aria-pressed': t.hozir === v, 'data-kor': v ? 'hozir' : 'taklif', onclick: () => { t.hozir = v; this.sahna(); } }, nom);
    this.pill = h('div', { class: 'bq-pill glassbar', id: 'bqPill' }, h('div', { class: 'seg sm', role: 'group', 'aria-label': 'Sahnada' }, s(true, 'Hozir'), s(false, 'Taklif'))); this.o.stage().append(this.pill);
  }

  /* ---------- taklif: karta ---------- */
  private yop(sabab: string, qaytar = true): void { const t = this.t; if (!t) return; this.t = null; if (t.kutmoqda) { this.uz?.(); this.uz = null; this.ishTugat(); } t.el.replaceWith(h('div', { class: 'ag-note' }, h('b', {}, sabab), this.aytib(t.amallar))); this.suhbat.push(`${t.matn} → ${sabab.toLowerCase()}`); this.pillChiz(); this.o.korsat(null, null); if (qaytar) this.qaytar(t.obyekt); }
  private qator(tur: Tur, f: FarqX): HTMLElement {
    const r = f.keyin, o = f.oldin, n0 = o?.where?.bids?.length ?? 0, n1 = f.joyi.length; const J = jami(o) || jami(r), jm = (z: QoidaX | null) => jami(z) ? `${z!.value} / ${z!.limit} ${z!.unit}` : qiymat(z); let a = J ? jm(o) : qiymat(o), b = J ? jm(r) : qiymat(r); if (!J && a === b && n0 !== n1) { a = `${n0} bino`; b = `${n1} bino`; } a = nomla(a); b = nomla(b);
    const tl = (z: QoidaX | null) => z && z.limit !== '' ? String(z.limit) : '', t0 = tl(o), t1 = tl(r), w = r?.where, bor = !!(w && (w.bids?.length || w.segs?.length || w.rings?.length || w.pts?.length)), on = this.t!.belgi === f.id;
    const ich = [h('b', {}, f.title), h('span', {}, `${J ? 'mos: ' : ''}${a} → ${b}`, t1 && !J ? h('em', {}, ` talab ${t0 && t0 !== t1 && o!.status !== 'na' ? `${t0} edi, ${t1} boʻldi` : t1}`) : ''), ...(['yangi', 'korib'].includes(tur) && r?.note ? [h('span', { class: 't-small' }, qisqa(nomla(r.note)))] : []), h('span', { class: 't-small' }, f.manba)];
    return bor ? h('button', { class: 'bq-q', type: 'button', 'data-q': f.id, 'aria-pressed': on, title: 'Joyini sahnada koʻrsatish', onclick: () => { const t = this.t!; t.belgi = on ? null : f.id; t.hozir = false; this.sahna(!on); this.kart(); } }, ...ich) : h('div', { class: 'bq-q', 'data-q': f.id }, ...ich);
  }
  private kart(): void {
    const t = this.t, x = this.x; if (!t || !x) return; const n = (y: TaklifX, q: Tur) => y.farq.filter(z => z.tur === q).length, yn = n(x, 'yangi'), k = this.k!;
    const roy = (s: string, xs: string[]) => xs.length ? h('details', { class: 'bq-d' }, h('summary', {}, `${s}: ${xs.length}`), h('ul', {}, ...xs.map(z => h('li', {}, z)))) : '';
    const rows = KPI.flatMap(([id, nom, d]) => { const a = k.kpi[id], b = x.k.kpi[id], df = (b ?? 0) - (a ?? 0); return (a == null && b == null) || Math.abs(df) < 0.5 / 10 ** d ? [] : [h('tr', {}, h('td', {}, nom), h('td', {}, fmt(a ?? 0, d)), h('td', {}, fmt(b ?? 0, d)), h('td', {}, `${df > 0 ? '+' : '−'}${fmt(Math.abs(df), d)}`))]; });
    const izoh = [...new Set(x.jurnal.izoh)].map(nomla), teg = new Set(x.farq.filter(z => z.tur !== 'ozgardi').map(z => z.id)), qol = x.k.rules.filter(r => r.status === 'fail' && !teg.has(r.id));
    const tan = (q: 'mos' | 'aynan', nom: string) => { const c = n(q === 'mos' ? t.mos! : t.aynan, 'yangi'); return h('button', { type: 'button', 'data-v': q, 'aria-pressed': t.tur === q, onclick: () => { t.tur = q; t.belgi = null; this.sahna(); this.kart(); } }, h('b', {}, nom), h('span', {}, c ? `${c} ta yangi chetlanish` : 'yangi chetlanish yoʻq')); };
    t.el.replaceChildren(
      h('ul', { class: 'bq-am' }, ...t.amallar.map(a => h('li', {}, nomla(t.nom ? `${t.nom}: ${izohla(a, this.L!, k.rules)}` : bosh(izohla(a, this.L!, k.rules)))))),
      t.mos ? h('div', { class: 'bq-var', role: 'group', 'aria-label': 'Variant' }, tan('mos', 'Meʼyorga moslangan'), tan('aynan', 'Aynan buyruqdagidek')) : yn && !t.kutmoqda ? h('div', { class: 't-small' }, 'Buyruqni saqlab, chetlanishni kamaytiradigan variant topilmadi.') : '',
      izoh.length ? h('ul', { class: 'bq-iz' }, ...izoh.slice(0, 4).map(s => h('li', {}, s))) : '', izoh.length > 4 ? roy('Yana izoh', izoh.slice(4)) : '',
      rows.length ? h('table', { class: 'bq-t' }, h('thead', {}, h('tr', {}, ...['', 'Hozir', 'Taklif', 'Farq'].map(s => h('th', {}, s)))), h('tbody', {}, ...rows)) : h('div', { class: 't-small' }, 'Asosiy koʻrsatkichlar oʻzgarmadi.'),
      ...GURUH.map(([q, nom]) => { const F = x.farq.filter(z => z.tur === q); return F.length ? h('div', { class: 'bq-g', 'data-tur': q }, h('div', { class: 'bq-gh' }, `${nom}: ${F.length}`), ...F.map(z => this.qator(q, z))) : ''; }),
      !yn && !n(x, 'yomon') ? h('div', { class: 'bq-ok' }, 'Yangi chetlanish yoʻq.') : '',
      roy('Yaxshilandi', x.farq.filter(z => z.tur === 'yaxshi').map(z => `${nomla(z.title)}: ${nomla(qiymat(z.oldin))} → ${nomla(qiymat(z.keyin))}`)), roy('Avvaldan bor va oʻzgarmagan chetlanish', qol.map(r => `${nomla(r.title)}: ${nomla(qiymat(r))}${r.limit !== '' ? `, ${tr(`talab ${r.limit}`)}` : ''}. ${nomla(r.manba)}`)), roy('Qabul qilingach tekshiriladigan talablar', this.L!.TEKSHIRILMAYDI.map(z => `${nomla(z[0])} (${nomla(z[1])}): ${nomla(z[2])}`)),
      h('div', { class: 'bq-tug' }, h('button', { class: 'btn btn-primary', id: 'bqQabul', type: 'button', 'data-kut': '', onclick: () => this.qabul(false) }, 'Qoʻllash', yn ? h('span', { class: 'bq-uz' }, `, ${yn} ta yangi chetlanish bilan`) : ''),
        h('button', { class: 'btn', id: 'bqEskiz', type: 'button', 'data-kut': '', disabled: !this.o.eskizJoyi(), title: this.o.eskizJoyi() ? 'Hozirgi eskiz oʻzgarmaydi' : 'Eskizlar soni toʻlgan: avval bittasini oʻchiring', onclick: () => this.qabul(true) }, 'Yangi eskizga'),
        h('button', { class: 'btn btn-ghost', id: 'bqRad', type: 'button', onclick: () => { this.yop('Rad etildi'); this.kirishQayt(); } }, 'Rad etish')));
    this.tugma(); if (!this.o.eskizJoyi()) (t.el.querySelector('#bqEskiz') as HTMLButtonElement).disabled = true;
  }
  /** Pullik qadam oynasi ochiq: ikkinchi bosish kutadi */
  private ruxsatda = false;
  private qabul(yangi: boolean): void {
    const t = this.t, x = this.x; if (!t || !x || this.band || this.ruxsatda) return;
    const r = this.o.ruxsat(t.amallar);
    if (r === true) return this.qoy(t, x, yangi);
    this.ruxsatda = true; void r.then(ok => { this.ruxsatda = false; if (ok && this.t === t && this.x === x) this.qoy(t, x, yangi); });
  }
  private qoy(t: Holati, x: TaklifX, yangi: boolean): void {
    const nom = `${t.nom ? `${nomla(t.nom)}: ` : ''}${this.aytib(t.amallar)}`; this.t = null; this.pillChiz(); this.o.korsat(null, null);
    const doc = this.o.qabul(x.doc, yangi, nom.length > 60 ? `${nom.slice(0, 57)}…` : nom); if (!doc) { this.t = t; this.sahna(); return; }
    this.suhbat.push(`${t.matn} → qabul qilindi: ${JSON.stringify(t.amallar)}`);
    const el = h('div', { class: 'ag-note' }, h('b', {}, yangi ? 'Yangi eskizga qoʻyildi' : 'Qoʻllandi'), `${nom}${t.tur === 'mos' ? '. Meʼyorga moslangan variant.' : ''}`, h('button', { class: 'btn btn-sm', type: 'button', onclick: () => this.o.bekor() }, 'Bekor qilish'));
    t.el.replaceWith(el); this.qoyildi = { doc, el }; this.qaytar(t.obyekt); this.kirishQayt(); clearTimeout(this.yangilash); void this.tayyorla();
  }
}
