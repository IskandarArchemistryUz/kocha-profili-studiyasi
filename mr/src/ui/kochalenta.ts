/**
 * Koʻcha lentasi (22.12.2026, egasi: «koʻchani oʻzini bosib, oʻsha joyda profil ochilsa — plus-minus qilib ayirib yoki razmerini
 * oʻzgartirib, funksiya qoʻshib»). Sahnada koʻcha bosilsa, uning kesimi oʻsha joyda ochiladi va koʻchaga sim bilan bogʻlanadi:
 *   tepada — Koʻchasoz chizmasi (kochasoz/kssection, bitta grafika), ostida — zonalar haqiqiy nisbatda.
 *   Zona bosiladi → «−», «+», aniq eni, turi, olib tashlash; chegara sudraladi; zona surilib oʻrni almashadi; «+» yangi zona qoʻshadi.
 * Oʻzgarish rejada shu zahoti rangli tasma boʻlib koʻrinadi, hujjatga qisqa tanaffusdan keyin yoziladi.
 * Oʻrinlar `translate` bilan beriladi (`transform` emas): bosish harakati `scale` ni shu ustiga qoʻyadi, tugma joyidan siljimaydi.
 * Hisob — core/profiltahrir (sof), simlar — ui/sim. Bu fayl hujjatni bilmaydi: hammasi LentaUy orqali (ui/editor.ts).
 */
import './kochalenta.css';
import { h, IC, svgIcon, fmt } from './dom';
import { tr, tf } from '../i18n';
import { Simlar, tinch, type Nuqta } from './sim';
import { ZONA, TAKLIF } from '../kochasoz/zonalar';
import { ksStreet, type KsStreet } from '../kochasoz/kssection';
import { ksToProfile, profileToKs } from '../kochasoz/fromMr';
import { CATS, checkProfile, type Profile } from '../core/profiles';
import { withPN } from '../core/plannorm';
import type { NormSet } from '../norms/sets';
import { QADAM, almashtir, chegara, chet, eni, jami, olib, qadam, qosh, simmetrik, sur, turSimmetrik, zonaMeyor, zonaXato, type Zona } from '../core/profiltahrir';

export interface Quti { x0: number; y0: number; x1: number; y1: number }
/** oq — koʻcha oʻqi (koʻrinadigan qismi), tut — sahnadagi tutqichlari */
export interface Iz { oq: Nuqta[]; tut: Nuqta[] }
export interface LentaUy {
  /** sahna qatlami: lenta shundan keyin turadi (yon panel va asboblar qatori — uning ustida), oʻlchami ham shundan */
  sahna: HTMLElement;
  /** kartaga ajratilgan boʻsh joy (sahna koordinatasida): panellar va asboblar qatoridan tashqari */
  maydon: () => Quti;
  /** loyihaning meʼyorlar toʻplami: kesim shu boʻyicha tekshiriladi */
  norm: () => NormSet;
  /** koʻchadagi bogʻlanish nuqtasi ekranda (sahna koordinatasida); koʻrinmasa — null */
  nuqta: () => Nuqta | null;
  /** koʻcha ekranda: karta uning oʻqini va ayniqsa tutqichlarini yopmaydigan joyga qoʻyiladi */
  iz: () => Iz;
  /** rejadagi tasmalar, oʻqdan siljishi bilan (m): yon — yoritilgan zona, toliq — hamma zona oʻz rangida (tahrir paytida); z = null — olib tashlash */
  reja: (z: { a: number; b: number; c: string }[] | null, yon: number, toliq: boolean, hammasi: boolean) => void;
  /** hujjatga yozish; bir xil kalit — tarixda bitta qadam */
  yoz: (id: string, ks: { els: Zona[]; sk: string; uk: string }, hammasi: boolean, kalit: string) => void;
  /** nuqta karta ostida qolsa — sahna shuncha suriladi, px */
  sur: (dx: number, dy: number) => void;
  andoza: () => void;
  kochasoz: () => void;
  /** shu koʻchadagi kesim chiziqlari (A–A, B–B) va keyingisining harfi; kesimQoy — koʻchaning bosilgan joyiga */
  kesim: () => { bor: { id: string; nom: string }[]; yangi: string };
  kesimQoy: () => void;
  kesimOl: (id: string) => void;
  yop: () => void;
}
export interface LentaKocha {
  id: string; nom: string; profil: Profile;
  /** shu profildagi koʻchalar soni */
  oila: number;
  /** xorijiy meʼyor toʻplami: holat — «andoza» */
  xorij: boolean;
  /** kesim teskari koʻrsatiladi: lentaning chapi ekrandagi chapga toʻgʻri keladi */
  tes: boolean;
  /** koʻchaning bosilgan joyi: profil boshidan, m — oʻsha zona tanlanadi */
  bosildi?: number;
  /** koʻcha oʻqining imzosi: oʻzgarsa (tutqich sudraldi) — karta yangi oʻqni yopmaydigan joyga oʻtadi */
  yol: string;
}

export interface Olcham { px: number; w: number; hd: number; bh: number; h: number }
const PAD = 46, HH = 44, PH = 62, ENG_TOR = 520, SIM = 40, KUT = 650;
const NS = 'http://www.w3.org/2000/svg';

/** Karta oʻlchami: chizma balandligi ekrandan, masshtab — kesim boʻsh joyga sigʻadigan qilib (px — 1 m) */
export function lentaOlcham(m: number, q: Quti): Olcham {
  const W = q.x1 - q.x0, H = q.y1 - q.y0, hd = Math.round(Math.max(78, Math.min(196, H * 0.25))), bh = hd > 120 ? 52 : 42;
  const px = Math.min(hd > 140 ? hd / 9.8 : 17, (W - 2 * PAD) / Math.max(1, m)), w = Math.round(Math.min(W, Math.max(ENG_TOR, m * px + 2 * PAD)));
  return { px, w, hd, bh, h: HH + hd + bh + PH };
}
/** a–b kesmaning toʻrtburchak ichidagi qismi, px (Liang–Barsky) */
function ichida(a: Nuqta, b: Nuqta, x0: number, y0: number, x1: number, y1: number): number {
  const dx = b[0] - a[0], dy = b[1] - a[1]; let s = 0, t = 1;
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return 0; } else if (p < 0) s = Math.max(s, q / p); else t = Math.min(t, q / p); }
  return t > s ? (t - s) * Math.hypot(dx, dy) : 0;
}
const CHET = 14, TUT = 240;
/** Karta (x, y, w × hh) koʻchani qancha yopadi: oʻqning yopilgan uzunligi, px; yopilgan har bir tutqich — yana TUT px */
export function yopiladi(x: number, y: number, w: number, hh: number, iz: Iz, dx = 0, dy = 0): number {
  const x0 = x - CHET, y0 = y - CHET, x1 = x + w + CHET, y1 = y + hh + CHET, { oq, tut } = iz; let s = 0;
  for (let m = 1; m < oq.length; m++) s += ichida([oq[m - 1][0] + dx, oq[m - 1][1] + dy], [oq[m][0] + dx, oq[m][1] + dy], x0, y0, x1, y1);
  for (const [a, b] of tut) if (a + dx > x0 && a + dx < x1 && b + dy > y0 && b + dy < y1) s += TUT;
  return s;
}
/**
 * Karta oʻrni: koʻchaning ustida, ostida yoki yonida — koʻcha eng kam yopiladigan joyda (tik koʻchada karta yonga chiqadi).
 * Joy yetmasa sahna dx, dy ga suriladi va nuqta ochiq qoladi; surish masofasi ham hisobga olinadi.
 */
export function lentaJoy(n: Nuqta | null, w: number, hh: number, q: Quti, iz: Iz = { oq: [], tut: [] }): { x: number; y: number; dx: number; dy: number } {
  const qis = (v: number, a: number, b: number): number => Math.max(a, Math.min(Math.max(a, b), v));
  if (!n) return { x: Math.round((q.x0 + q.x1 - w) / 2), y: q.y0, dx: 0, dy: 0 };
  let eng = { x: Math.round(qis(n[0] - w / 2, q.x0, q.x1 - w)), y: q.y0, dx: 0, dy: 0 }, narx = Infinity;
  // o: 1 — ustida / ostida, 0 — oʻngida / chapida; t: karta nuqtadan oldin yoki keyin; b — teng joylarda qaysi biri afzal
  for (const [o, t, b] of [[1, -1, 0], [1, 1, 12], [0, 1, 24], [0, -1, 28]] as const) {
    const A = o ? q.y0 : q.x0, B = o ? q.y1 : q.x1, L = o ? hh : w, ochiq = B - A - L; if (ochiq < 0) continue;
    const uz = Math.min(SIM, Math.max(12, ochiq * .6)), p = qis(n[o], A + 8, B - 8), k0 = t < 0 ? p - uz - L : p + uz, k = qis(k0, A, B - L);
    const e = 1 - o, C = e ? q.y0 : q.x0, D = e ? q.y1 : q.x1, K = e ? hh : w, c = qis(n[e], C + 24, D - 24), s = p - n[o] + k - k0, r = c - n[e], dx = o ? r : s, dy = o ? s : r;
    for (const v of [c - K / 2, c - K + 64, c - 64, C, D - K]) {
      const kk = qis(v, C, D - K), x = Math.round(o ? kk : k), y = Math.round(o ? k : kk);
      const N = yopiladi(x, y, w, hh, iz, dx, dy) + b + Math.abs(kk + K / 2 - c) * .04 + Math.hypot(dx, dy) * .35; if (N < narx - 1e-6) { narx = N; eng = { x, y, dx, dy }; }
    }
  }
  return eng;
}
/** Yangi roʻyxatdagi zonalarga eski belgilarni topish: tur ketma-ketligi boʻyicha eng uzun umumiy qism — qolgan zona joyida suriladi, yangisi paydo boʻladi */
export function mosla(eski: Zona[], ids: string[], yangi: Zona[], id: () => string): string[] {
  const n = eski.length, m = yangi.length, L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  const ball = (i: number, j: number): number => (eski[i][0] === yangi[j][0] ? 1 + (Math.abs(eski[i][1] - yangi[j][1]) < .011 ? .4 : 0) : 0);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) { const b = ball(i, j); L[i][j] = Math.max(L[i + 1][j], L[i][j + 1], b ? b + L[i + 1][j + 1] : 0); }
  const out: string[] = []; let i = 0, j = 0;
  while (j < m) {
    const b = i < n ? ball(i, j) : 0;
    if (b && Math.abs(L[i][j] - (b + L[i + 1][j + 1])) < 1e-9) { out.push(ids[i]); i++; j++; }
    else if (i < n && L[i + 1][j] >= L[i][j + 1]) i++;
    else { out.push(id()); j++; }
  }
  return out;
}

/** 2 · 2,5 · 2,25 */
export const son = (w: number): string => { const a = Math.round(w * 100); return fmt(a / 100, a % 100 === 0 ? 0 : a % 10 === 0 ? 1 : 2); };
const OQ: Record<string, string> = {
  jufti: '<path d="M12 4v16M8.5 8L4.5 12l4 4M15.5 8l4 4-4 4"/>', tashqari: '<path d="M8 16L17 7M9.5 7H17v7.5"/>', minus: '<path d="M6 12h12"/>', plus: '<path d="M12 6v12M6 12h12"/>', past: '<path d="M7 10l5 5 5-5"/>',
};
const belgi = (tur: string): SVGSVGElement => svgIcon(`<path d="${ZONA[tur]?.ic ?? ''}"/>`);

interface Bolak { b: HTMLButtonElement; ic: HTMLElement; nm: HTMLElement; v: HTMLElement; g: SVGGElement; o: SVGGElement; i: SVGGElement; san: string; tur: string }
type Tortish = { tur: 'chegara'; i: number; x: number; z: Zona[] } | { tur: 'chet'; yon: 1 | -1; x: number; z: Zona[]; kx: number } | { tur: 'zona'; i: number; x: number; ids: string[]; z: Zona[]; boshi: number; ketdi: boolean };

export class KochaLenta {
  readonly el: HTMLElement;
  private readonly karta: HTMLElement;
  private readonly nom = h('b', { class: 'kl-nom' });
  private readonly profB = h('button', { type: 'button', class: 'kl-prof', id: 'klProf', 'data-ktab': 'prof', title: tr('Boshqa profil tanlash'), onclick: () => { this.hozir(); this.uy.andoza(); } });
  private readonly dor = h('button', { type: 'button', class: 'kl-dor', id: 'klDor', 'aria-pressed': false, title: tr('Shu profildagi barcha koʻchalar birga oʻzgaradi'), onclick: () => this.doira(!this.hammasi) });
  private readonly jamiEl = h('span', { class: 'kl-jami num', id: 'klJami' });
  private readonly hol = h('button', { type: 'button', class: 'kl-hol', id: 'klHol', 'aria-expanded': false, onclick: () => this.holat() });
  private readonly holOyna = h('div', { class: 'kl-hro', id: 'klHro', hidden: true });
  private readonly simB: HTMLButtonElement;
  private readonly svg = document.createElementNS(NS, 'svg');
  private readonly zs = document.createElementNS(NS, 'g');
  private readonly qizil = [0, 1].map(() => h('i', { class: 'kl-qz' }));
  private readonly bq = h('div', { class: 'kl-b', role: 'group', 'aria-label': tr('Koʻcha profili') });
  private readonly qoshB: HTMLButtonElement;
  /** kesim chiziqlari: varaqlardagi «Koʻcha profili A–A» shu yerdan qoʻyiladi */
  private readonly kes = h('div', { class: 'kl-kes', id: 'cutCard', role: 'group', 'aria-label': tr('Kesim chizigʻi') });
  private readonly past = h('div', { class: 'kl-p' });
  private readonly nq = h('i', { class: 'kl-nq' });
  private readonly sim: Simlar; private readonly ich: Simlar;
  private readonly pill: { el: HTMLElement; tur: HTMLButtonElement; nm: HTMLElement; ic: HTMLElement; inp: HTMLInputElement; iz: HTMLElement; kam: HTMLButtonElement; olib: HTMLButtonElement };
  private readonly pal = h('div', { class: 'kl-pal', id: 'klPal', role: 'group' });

  private k!: LentaKocha; private z: Zona[] = []; private ids: string[] = []; private tan = 0; private simm = true; private hammasi = false;
  private sk = ''; private uk = '';
  private o: Olcham = { px: 20, w: ENG_TOR, hd: 160, bh: 52, h: 300 }; private x = 0; private y = 0; private qolda = false;
  private bl = new Map<string, Bolak>(); private ch: HTMLElement[] = [];
  private arvoh: { z: Zona[]; ids: string[]; yangi: Set<string> } | null = null; private palT: 'qosh' | 'tur' | null = null;
  private palX = 0; private korT = '';
  private sana = 0; private tortish: Tortish | null = null; private tortRaf = 0;
  /** hujjatda oxirgi koʻrilgan holat; shu oʻzgarsa — lenta undan oladi */
  private hujjat = ''; private kut: ReturnType<typeof setTimeout> | null = null; private kalit = ''; private kalitT = 0; private kalitN = 0;
  private chizT: ReturnType<typeof setTimeout> | null = null; private chizN = 0; private art: { s: KsStreet; z: Zona[]; ids: string[] } | null = null;
  private simBor = false; private simTik = true; private ochiq = false; private joyS = ''; private yol = ''; private kuzatuv: ResizeObserver | null = null;

  constructor(private uy: LentaUy) {
    const ib = (id: string, nomi: string, ic: string, fn: () => void): HTMLButtonElement => h('button', { type: 'button', class: 'kl-ib', id, title: tr(nomi), 'aria-label': tr(nomi), onclick: fn }, svgIcon(ic));
    this.simB = ib('klSim', 'Ikki tomon birga', OQ.jufti, () => { this.simm = !this.simm; this.chiz(); });
    this.qoshB = h('button', { type: 'button', class: 'kl-q', id: 'klQosh', title: tr('Zona qoʻshish'), 'aria-label': tr('Zona qoʻshish'), 'aria-expanded': false, onclick: () => this.palitra(this.palT === 'qosh' ? null : 'qosh') }, svgIcon(OQ.plus));
    this.svg.setAttribute('class', 'kl-svg'); this.svg.setAttribute('aria-hidden', 'true'); this.svg.append(this.zs);
    this.pill = this.pillQur();
    this.past.append(this.pill.el, this.pal);
    const sar = h('div', { class: 'kl-h' }, h('span', { class: 'kl-ch1' }, this.nom, this.profB), this.dor, h('span', { class: 'sp' }), this.jamiEl, this.hol, this.simB,
      ib('stKs', 'Koʻchasozda tahrirlash', OQ.tashqari, () => { this.hozir(); this.uy.kochasoz(); }), ib('klX', 'Yopish', IC.x, () => this.uy.yop()));
    this.karta = h('div', { class: 'kl-k', id: 'klKarta', role: 'dialog', 'aria-label': tr('Koʻcha profili') });
    this.ich = new Simlar(this.karta, 'kl-isim');
    this.karta.append(this.ich.svg, sar, this.holOyna, h('div', { class: 'kl-y' }, this.svg), this.kes, ...this.qizil, this.bq, this.past);
    this.bq.append(this.qoshB);
    this.el = h('div', { class: 'klen', id: 'kochaLenta' });
    this.sim = new Simlar(this.el, 'kl-sim');
    this.el.append(this.sim.past, this.sim.svg, this.sim.ust, this.nq, this.karta);
    this.el.addEventListener('keydown', e => this.tugma(e));
    this.surish(sar);
  }

  /* ——— ochish, yangilash, yopish ——— */
  /** Koʻcha tanlandi yoki hujjat oʻzgardi. Oʻzimiz yozgan oʻzgarish qaytib kelsa — hech narsa qayta chizilmaydi */
  koz(k: LentaKocha): void {
    const boshqa = !this.ochiq || this.k.id !== k.id;
    if (boshqa && this.ochiq) this.hozir();
    this.k = k;
    const ks = profileToKs(k.profil, k.profil.name), z = k.tes ? [...ks.els].reverse() : ks.els, sig = this.imzo(k.profil);
    this.sk = ks.sk; this.uk = ks.uk;
    if (boshqa) { this.hammasi = false; this.simm = simmetrik(z); this.tan = k.bosildi == null ? 0 : this.joydagi(z, k.bosildi); this.qolda = false; this.palitra(null, false); }
    const yol = k.yol !== this.yol; this.yol = k.yol;
    this.kesChiz();
    if (!boshqa) { this.sigdir(); if (yol) this.oqYangi(); }   // yon panel ochilgan yoki yopilgan, koʻcha oʻqi surilgan boʻlishi mumkin
    if (sig === this.hujjat && !boshqa) { this.sarlavha(); return; }
    this.hujjat = sig;
    if (boshqa || JSON.stringify(this.z) !== JSON.stringify(z)) {
      if (this.kut) { clearTimeout(this.kut); this.kut = null; }
      this.ids = mosla(this.z, this.ids, z, this.yid); this.z = z; this.tan = Math.min(this.tan, z.length - 1); if (!turSimmetrik(z)) this.simm = false;
      if (boshqa) this.moslash(); else this.qaytaSig();
    }
    if (!this.ochiq) { this.ochiq = true; this.uy.sahna.after(this.el); this.tingla(); if (typeof ResizeObserver !== 'undefined') { this.kuzatuv = new ResizeObserver(() => requestAnimationFrame(() => this.sigdir())); this.kuzatuv.observe(this.uy.sahna); } this.joyla(); this.chiz(true); this.kirish(); } else { if (boshqa) this.joyla(); this.chiz(); }
    this.chizma(0); this.reja(this.z, this.tan, false);
  }
  /** Bir vaqtda bitta karta: nuqta yoki chorraha kartasi ochiq ekan — lenta koʻrinmay kutadi */
  yashir(b: boolean): void { this.el.classList.toggle('kutib', b); }
  private kesS = '';
  private kesChiz(): void {
    const q = this.uy.kesim(), s = JSON.stringify(q); if (s === this.kesS) return; this.kesS = s; const ol = tr('Kesimni oʻchirish'), qoy = tr('Kesim chizigʻini qoʻyish');
    this.kes.replaceChildren(...q.bor.map(c => h('button', { type: 'button', class: 'kl-a', 'data-cut': c.id, title: ol, 'aria-label': `${ol}: ${c.nom}–${c.nom}`, onclick: () => this.uy.kesimOl(c.id) }, h('span', {}, `${c.nom}–${c.nom}`), svgIcon(IC.x))),
      h('button', { type: 'button', class: 'kl-a yangi', id: 'cutAdd', title: qoy, 'aria-label': `${qoy}: ${q.yangi}–${q.yangi}`, onclick: () => this.uy.kesimQoy() }, svgIcon(OQ.plus), h('span', {}, `${q.yangi}–${q.yangi}`)));
  }
  /** Koʻcha yana bosildi: oʻsha joydagi zona tanlanadi */
  bosildi(m: number): void { if (this.ochiq) this.tanla(this.joydagi(this.z, m)); }
  /** Profil boshidan m masofadagi zona (ekrandagi tartibda) */
  private joydagi(z: Zona[], m: number): number { let x = this.k.tes ? jami(z) - m : m; const i = z.findIndex(e => (x -= e[1]) <= 0); return i < 0 ? z.length - 1 : i; }
  private imzo(p: Profile): string { return JSON.stringify([this.k.id, profileToKs(p, p.name).els]); }
  /** Hujjatdagi tartibda (lenta teskari koʻrsatilsa — qaytariladi) */
  private asl(z = this.z): Zona[] { return this.k.tes ? [...z].reverse() : z; }
  /** Rejadagi tasmalar */
  private reja(z: Zona[], yon: number, toliq: boolean): void { let x = -jami(z) / 2; this.uy.reja(this.asl(z).map(e => ({ a: x, b: x += e[1], c: ZONA[e[0]]?.c ?? '#cccccc' })), this.k.tes ? z.length - 1 - yon : yon, toliq, this.hammasi); }
  get kochaId(): string { return this.k?.id ?? ''; }
  /** Kutilayotgan oʻzgarish bor boʻlsa — darhol yoziladi (yopish, bekor qilish, boshqa koʻcha oldidan) */
  hozir(): void { if (!this.kut) return; clearTimeout(this.kut); this.kut = null; this.yozish(); }
  yopil(): void {
    this.hozir(); this.ochiq = false; this.tingla(true); if (this.bandT) clearTimeout(this.bandT); this.kuzatuv?.disconnect(); this.uy.reja(null, -1, false, false);
    if (this.chizT) clearTimeout(this.chizT); this.chizN++; cancelAnimationFrame(this.tortRaf);
    const e = this.el; e.classList.add('ketdi');
    setTimeout(() => { this.sim.tugat(); this.ich.tugat(); e.remove(); }, tinch() ? 0 : 160);
  }
  /**
   * Sahnada sudralmoqda (tutqich, kamera): karta shaffoflashadi va yoʻl beradi. Koʻcha oʻqi oʻzgargan boʻlsa, qoʻl toʻxtaguncha
   * (KUT ms) shu holatda kutadi — ketma-ket sudrashda karta tutqich ustiga qaytib turmaydi; kartaning oʻzi bosilsa — darhol uygʻonadi.
   */
  private bandX: Nuqta | null = null; private band = false; private bandJoy = false; private bandT: ReturnType<typeof setTimeout> | null = null; private yut = false;
  private readonly bandTut = (e: PointerEvent): void => {
    if (e.type === 'pointerdown') {
      this.bandX = null; if (!this.uy.sahna.contains(e.target as Node)) return;
      if (this.bandT) { clearTimeout(this.bandT); this.bandT = null; if (this.kartada(e)) { this.yut = true; e.stopPropagation(); e.preventDefault(); this.uygon(false); return; } }
      this.bandX = [e.clientX, e.clientY]; return;
    }
    if (e.type === 'pointermove') { if (this.bandX && !this.band && e.buttons && Math.hypot(e.clientX - this.bandX[0], e.clientY - this.bandX[1]) > 5) { this.band = true; this.el.classList.add('band'); } return; }
    if (this.yut) { this.yut = false; e.stopPropagation(); return; }
    this.bandX = null; if (!this.band) return; if (!this.bandJoy) { this.uygon(true); return; }
    if (this.bandT) clearTimeout(this.bandT); this.bandT = setTimeout(() => this.uygon(true), KUT);
  };
  /** Bosilgan joy — karta ustimi (tutqich ustida boʻlsa — tutqich ustun) */
  private kartada(e: PointerEvent): boolean {
    const b = this.karta.getBoundingClientRect(), s = this.uy.sahna.getBoundingClientRect(), x = e.clientX, y = e.clientY;
    return x > b.left && x < b.right && y > b.top && y < b.bottom && !this.uy.iz().tut.some(t => Math.hypot(t[0] + s.left - x, t[1] + s.top - y) < 16);
  }
  private uygon(joy: boolean): void { this.bandT = null; this.band = false; this.el.classList.remove('band'); if (this.bandJoy) { this.bandJoy = false; if (joy) requestAnimationFrame(() => { if (this.ochiq) this.oqYangi(); }); } }
  private tingla(yoq = false): void { for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) if (yoq) window.removeEventListener(t, this.bandTut, true); else window.addEventListener(t, this.bandTut, true); }
  /** Kamera yoki oyna oʻzgardi: karta joyida, faqat sim koʻcha ortidan boradi */
  kuzat(): void {
    if (!this.ochiq) return;
    const n = this.uy.nuqta(), ichida = n && n[0] > this.x - 6 && n[0] < this.x + this.o.w + 6 && n[1] > this.y - 6 && n[1] < this.y + this.o.h + 6;
    const bor = !!n && !ichida; this.nq.classList.toggle('yoq', !bor);
    if (n) this.nq.style.translate = `${n[0].toFixed(1)}px ${n[1].toFixed(1)}px`;
    if (!bor) { if (this.simBor) { this.simBor = false; this.sim.set([]); } return; }
    const [a, b, tik] = this.uchlar(n);
    if (!this.simBor || tik !== this.simTik) { this.simBor = true; this.simTik = tik; this.sim.set([{ id: 's', a, b, tik }]); } else { this.sim.joy('s', a, b); this.sim.uygot(true); }
  }
  /** Oyna oʻlchami yoki yon panel oʻzgardi: boʻsh joy boshqacha boʻlsa — karta qayta joylanadi */
  sigdir(): void { if (!this.ochiq || this.tortish || JSON.stringify(this.uy.maydon()) === this.joyS) return; this.moslash(); this.joyla(); this.chiz(); }

  private yid = (): string => `z${++this.sana}`;
  /** Sim uchlari: nuqta kartaning qaysi tomonida boʻlsa — oʻsha chetidan (yonidan — gorizontal, ustidan yoki ostidan — tik) */
  private uchlar(n: Nuqta): [Nuqta, Nuqta, boolean] {
    const { x, y } = this, { w, h: b } = this.o, qis = (v: number, p: number, q: number): number => Math.max(p, Math.min(q, v));
    const ux = Math.max(x - n[0], n[0] - x - w, 0), uy = Math.max(y - n[1], n[1] - y - b, 0);
    if (ux > uy) { const c: Nuqta = [n[0] < x ? x : x + w, qis(n[1], y + 40, y + b - 40)]; return n[0] < x ? [n, c, false] : [c, n, false]; }
    return [[qis(n[0], x + 60, x + w - 60), n[1] > y + b / 2 ? y + b : y], n, true];
  }
  /** Koʻcha oʻqi oʻzgardi: karta uni yopib qoʻygan va sezilarli yaxshiroq joy bor boʻlsa — oʻsha yerga oʻtadi */
  private oqYangi(): void {
    if (this.tortish) return; if (this.band) { this.bandJoy = true; this.kuzat(); return; }
    const iz = this.uy.iz(), { w, h: b } = this.o, hoz = yopiladi(this.x, this.y, w, b, iz);
    if (!this.qolda && hoz > TUT / 3) { const j = lentaJoy(this.uy.nuqta(), w, b, this.uy.maydon(), iz); if (hoz - yopiladi(j.x, j.y, w, b, iz, j.dx, j.dy) > TUT / 4) { this.x = j.x; this.y = j.y; if (Math.hypot(j.dx, j.dy) > 2) this.uy.sur(j.dx, j.dy); this.ornat(); } }
    this.kuzat();
  }
  /** Koʻrinish almashdi (Reja, Aksonometriya, Perspektiva): koʻcha ekranda boshqa joyda — karta yoniga qaytadi */
  qayta(): void { this.qolda = false; requestAnimationFrame(() => requestAnimationFrame(() => { if (this.ochiq && !this.tortish) this.joyla(); })); }   // kamera kadr chizilgach yangilanadi
  private moslash(): void { const m = this.uy.maydon(); this.joyS = JSON.stringify(m); this.o = lentaOlcham(jami(this.z), m); }
  private joyla(): void {
    const n = this.uy.nuqta(), m = this.uy.maydon(), j = lentaJoy(n, this.o.w, this.o.h, m, this.uy.iz());
    if (this.qolda) { this.x = Math.max(m.x0, Math.min(m.x1 - this.o.w, this.x)); this.y = Math.max(m.y0, Math.min(m.y1 - this.o.h, this.y)); }
    else { this.x = j.x; this.y = j.y; if (Math.hypot(j.dx, j.dy) > 2) this.uy.sur(j.dx, j.dy); }
    this.ornat(); this.kuzat();
  }
  private ornat(): void { Object.assign(this.karta.style, { translate: `${this.x}px ${this.y}px`, width: `${this.o.w}px`, height: `${this.o.h}px` }); }

  /* ——— chizish ——— */
  private profil(z = this.z): Profile { return ksToProfile({ els: z, sk: this.sk, uk: this.uk }, this.k.profil, this.k.profil.id, this.k.profil.name); }
  /** Ekrandagi zonalar: palitrada tur ustiga borilganda — oldindan koʻrinish, aks holda joriy holat */
  private get korinish(): { z: Zona[]; ids: string[] } { return this.arvoh ?? { z: this.z, ids: this.ids }; }
  private sarlavha(z = this.z): void {
    const p = this.profil(z), n = withPN(this.uy.norm(), () => checkProfile(p)).length;
    this.nom.textContent = this.k.nom; this.profB.replaceChildren(h('span', {}, p.name.replace(` — ${this.k.nom}`, '')), svgIcon(OQ.past));
    this.jamiEl.textContent = `${son(jami(z))} m`;
    this.hol.dataset.s = n ? 'xato' : 'ok'; const t = n ? tf('${n} ta chetlanish', { n }) : tr(this.k.xorij ? 'Andozaga mos' : 'Meʼyorga mos'); this.hol.replaceChildren(h('i'), h('span', {}, n ? t : '')); this.hol.title = t; this.hol.setAttribute('aria-label', t);
    if (!this.holOyna.hidden) this.holChiz(p);
    this.simB.setAttribute('aria-pressed', String(this.simm)); this.simB.disabled = !turSimmetrik(z);
    this.dor.hidden = this.k.oila < 2; this.dor.setAttribute('aria-pressed', String(this.hammasi)); this.dor.textContent = tf('Hammasi · ${n}', { n: this.k.oila });
  }
  private bolak(id: string, e: Zona): Bolak {
    let q = this.bl.get(id);
    if (!q) {
      const mk = (): SVGGElement => document.createElementNS(NS, 'g'), g = mk(), o = mk(), i = mk(); o.setAttribute('class', 'kl-o'); o.append(i); g.append(o); this.zs.append(g);
      const ic = h('span', { class: 'kl-ic' }), nm = h('span', { class: 'kl-n' }), v = h('span', { class: 'kl-v num' });
      const b = h('button', { type: 'button', class: 'kl-z' }, ic, nm, v);
      b.addEventListener('pointerdown', ev => this.zonaTort(ev, id));
      b.addEventListener('click', () => this.tanla(this.ids.indexOf(id)));
      b.addEventListener('pointerenter', () => { if (!this.tortish && !this.arvoh) this.reja(this.z, this.ids.indexOf(id), !!this.kut); });
      b.addEventListener('pointerleave', () => { if (!this.tortish && !this.arvoh) this.reja(this.z, this.tan, !!this.kut); });
      this.bq.insertBefore(b, this.qoshB); q = { b, ic, nm, v, g, o, i, san: '', tur: '' }; this.bl.set(id, q);
    }
    if (q.tur !== e[0]) { q.tur = e[0]; const t = ZONA[e[0]]; q.ic.replaceChildren(belgi(e[0])); q.nm.textContent = tr(t?.s ?? e[0]); q.b.style.setProperty('--z', t?.c ?? '#ddd'); q.b.dataset.tur = e[0]; }
    return q;
  }
  /** Zonalar, chegaralar va boshqaruvni joylashtirish. tez — harakatsiz (ochilishda va sudrash paytida) */
  private chiz(tez = false): void {
    const { z, ids } = this.korinish, o = this.o, J = jami(z), xato = zonaXato(this.k.profil.cat, z), X0 = (o.w - J * o.px) / 2;
    this.el.classList.toggle('tez', tez); if (tez) void this.karta.offsetWidth;
    this.karta.style.setProperty('--hd', `${o.hd}px`); this.karta.style.setProperty('--bh', `${o.bh}px`);
    this.svg.setAttribute('width', String(o.w)); this.svg.setAttribute('height', String(o.hd + 2));
    const bor = new Set(ids), yoq = new Set(ids.filter(id => !this.bl.has(id))); let x = X0;
    z.forEach((e, i) => this.bolak(ids[i], e)); this.tartibla(ids);
    z.forEach((e, i) => {
      const id = ids[i], yangi = yoq.has(id), q = this.bl.get(id)!, w = e[1] * o.px, s = son(e[1]);
      if (yangi && !tez) { q.b.style.transition = q.g.style.transition = 'none'; q.b.style.translate = `${(x + w / 2).toFixed(1)}px`; q.b.style.width = '0px'; q.g.style.transform = `translate(${(x + w / 2).toFixed(1)}px,${o.hd}px)`; void q.b.offsetWidth; q.b.style.transition = q.g.style.transition = ''; }
      q.b.style.translate = `${x.toFixed(2)}px`; q.b.style.width = `${w.toFixed(2)}px`; q.g.style.transform = `translate(${(x + w / 2).toFixed(2)}px,${o.hd}px)`;
      q.v.textContent = s; q.b.setAttribute('aria-label', `${tr(ZONA[e[0]]?.n ?? e[0])}, ${s} m`); q.b.title = tr(ZONA[e[0]]?.n ?? e[0]);
      const tan = !this.arvoh && i === this.tan; q.b.setAttribute('aria-pressed', String(tan)); q.b.classList.toggle('arvoh', !!this.arvoh?.yangi.has(id)); q.b.classList.toggle('xato', xato[i]); q.b.dataset.i = String(i);
      q.nm.hidden = o.bh < 50 || w < q.nm.textContent!.length * 5.9 + 10; q.v.hidden = w < s.length * 6.3 + 5; q.ic.hidden = w < 19;
      this.bizArt(q, id, e); x += w;
    });
    for (const [id, q] of this.bl) if (!bor.has(id)) { this.bl.delete(id); q.b.disabled = true; q.b.style.width = '0px'; q.b.classList.add('ketdi'); q.o.classList.add('ketdi'); const el = [q.b, q.g]; setTimeout(() => el.forEach(e => e.remove()), tez || tinch() ? 0 : 240); }
    // chegara tutqichlari: 0 va n — qizil chiziqlar, oraligʻi — zonalar orasi
    while (this.ch.length < z.length + 1) this.ch.push(this.tutqich(this.ch.length));
    x = X0; this.ch.forEach((c, i) => { const chet = i === 0 || i === z.length; c.hidden = i > z.length || !!this.arvoh; if (c.hidden) return; c.style.translate = `${x.toFixed(2)}px`; c.classList.toggle('chet', chet); c.title = tr(chet ? 'Qizil chiziqni surish' : 'Chegarani surish'); if (i < z.length) x += z[i][1] * o.px; });
    this.qizil.forEach((q, i) => { q.style.translate = `${(i ? X0 + J * o.px : X0).toFixed(2)}px`; });
    this.qoshB.style.translate = `${Math.min(o.w - 34, X0 + J * o.px + 9).toFixed(1)}px`;
    this.sarlavha(z); this.pillYangi(X0, tez);
    if (tez) requestAnimationFrame(() => { if (!this.tortish) this.el.classList.remove('tez'); });
  }
  /** Tugmalar ketma-ketligi ekrandagidek (Tab va ekran oʻquvchi uchun); faqat joyi oʻzgargani koʻchiriladi, sudrash paytida — keyin */
  private tartibla(ids: string[]): void {
    if (this.tortish) return; let ref = this.bq.firstElementChild;
    for (const id of ids) { const b = this.bl.get(id)!.b; while (ref?.classList.contains('ketdi')) ref = ref.nextElementSibling; if (ref === b) ref = b.nextElementSibling; else this.bq.insertBefore(b, ref); }
  }
  /** Zona ustidagi chizma (daraxt, odam, mashina): tayyor chizmadan olinadi, masshtabi — joriy */
  private bizArt(q: Bolak, id: string, e: Zona): void {
    const A = this.art, k = A ? A.ids.indexOf(id) : -1;
    if (!A || k < 0 || A.z[k][0] !== e[0]) { if (q.san) { q.san = ''; q.i.innerHTML = ''; } return; }
    const oldin = A.z.slice(0, k).reduce((a, x) => a + x[1], 0), c = A.s.x0 + (oldin + A.z[k][1] / 2) * A.s.px, m = this.o.px / A.s.px, san = A.s.zona[k]?.ust ?? '';
    q.i.setAttribute('transform', `scale(${m.toFixed(5)}) translate(${(-c).toFixed(2)} ${(-A.s.G).toFixed(2)})`);
    if (san !== q.san) { const osdi = !q.san && !!san; q.i.innerHTML = san; q.san = san; if (osdi && !tinch() && this.ochiq) { q.o.classList.remove('osdi'); void q.b.offsetWidth; q.o.classList.add('osdi'); } }
  }
  /** Koʻchasoz chizmasini yangilash: 25–40 ms, shuning uchun tahrir toʻxtagach */
  private chizma(ms = 70): void {
    if (this.chizT) clearTimeout(this.chizT);
    this.chizT = setTimeout(() => {
      this.chizT = null; const n = ++this.chizN, z = this.z, ids = this.ids;
      void ksStreet(this.profil(z)).then(s => { if (n !== this.chizN || !s || !this.ochiq) return; this.art = { s, z, ids }; const A = this.korinish; A.z.forEach((e, i) => { const q = this.bl.get(A.ids[i]); if (q) this.bizArt(q, A.ids[i], e); }); }, () => { /* chizma boʻlmasa — zonalar oʻzi qoladi */ });
    }, ms);
  }
  /** Ochilish: zonalar oʻqdan ikki tomonga yoyiladi, ustidagilar yerdan oʻsib chiqadi, sim koʻchaga tushadi */
  private kirish(): void {
    if (tinch()) return;
    this.el.classList.add('kir'); const n = this.ids.length;
    this.ids.forEach((id, i) => { const q = this.bl.get(id); if (!q) return; const d = Math.abs(i - (n - 1) / 2); q.b.style.setProperty('--d', `${Math.round(120 + d * 38)}ms`); q.o.style.setProperty('--d', `${Math.round(260 + d * 60)}ms`); });
    setTimeout(() => { this.el.classList.remove('kir'); for (const q of this.bl.values()) q.o.style.removeProperty('--d'); }, 1500);
  }

  /* ——— boshqaruv (tanlangan zona ostida) ——— */
  private pillQur(): KochaLenta['pill'] {
    const ic = h('span', { class: 'kl-ic' }), nm = h('span', {}), iz = h('span', { class: 'kl-iz num', id: 'klIz' });
    const tur = h('button', { type: 'button', class: 'kl-tur', id: 'klTur', title: tr('Turini almashtirish'), 'aria-expanded': false, onclick: () => this.palitra(this.palT === 'tur' ? null : 'tur') }, ic, nm, svgIcon(OQ.past));
    const inp = h('input', { class: 'kl-w num', id: 'klEni', inputmode: 'decimal', autocomplete: 'off', 'aria-label': tr('Eni, m') });
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('change', () => { const v = parseFloat(inp.value.replace(',', '.')); if (Number.isFinite(v)) this.ozgar(eni(this.z, this.tan, v, this.simm), `eni${this.tan}`); inp.value = son(this.z[this.tan][1]); });
    const kam = h('button', { type: 'button', class: 'kl-pm', id: 'klKam', title: tr('Enini kamaytirish'), 'aria-label': tr('Enini kamaytirish'), onclick: () => this.pm(-1) }, svgIcon(OQ.minus));
    const kop = h('button', { type: 'button', class: 'kl-pm', id: 'klKop', title: tr('Enini oshirish'), 'aria-label': tr('Enini oshirish'), onclick: () => this.pm(1) }, svgIcon(OQ.plus));
    const del = h('button', { type: 'button', class: 'kl-ib', id: 'klOlib', title: tr('Olib tashlash'), 'aria-label': tr('Olib tashlash'), onclick: () => this.olish() }, svgIcon(IC.trash));
    return { el: h('div', { class: 'kl-pl', id: 'klPill' }, tur, kam, h('label', { class: 'kl-wq' }, inp, h('span', {}, 'm')), kop, iz, del), tur, nm, ic, inp, iz, kam, olib: del };
  }
  private pillYangi(X0: number, tez: boolean): void {
    const e = this.z[this.tan]; if (!e) return; const p = this.pill, t = ZONA[e[0]], m = zonaMeyor(this.k.profil.cat, e[0]), xato = zonaXato(this.k.profil.cat, this.z)[this.tan];
    if (p.tur.dataset.tur !== e[0]) { p.tur.dataset.tur = e[0]; p.ic.replaceChildren(belgi(e[0])); p.nm.textContent = tr(t?.n ?? e[0]); }
    if (document.activeElement !== p.inp) p.inp.value = son(e[1]);
    p.iz.textContent = xato ? (m.kop != null && m.kam != null ? `${son(m.kam)}–${son(m.kop)}` : m.kam != null ? `≥ ${son(m.kam)}` : `≤ ${son(m.kop ?? 0)}`) : ''; p.el.classList.toggle('xato', !!xato); p.olib.disabled = this.z.length < 2;
    const chap = X0 + this.z.slice(0, this.tan).reduce((a, x) => a + x[1], 0) * this.o.px, zx = this.palT === 'qosh' ? Math.min(this.o.w - 34, X0 + jami(this.arvoh?.z ?? this.z) * this.o.px + 9) + 13 : chap + e[1] * this.o.px / 2;
    // oldindan koʻrishda palitra joyida turadi (aks holda ustiga borilgan belgi sichqoncha ostidan qochadi) — faqat sim uchi ergashadi
    const el = this.palT ? this.pal : p.el, w = el.offsetWidth, x = this.arvoh ? this.palX : Math.max(8, Math.min(this.o.w - w - 8, zx - w / 2)); if (this.palT) this.palX = x; el.style.translate = `${x.toFixed(1)}px`;
    const y0 = HH + this.o.hd + (this.palT === 'qosh' ? this.o.bh / 2 + 13 : this.o.bh), y1 = HH + this.o.hd + this.o.bh + 14;
    this.ich.set([{ id: 't', a: [zx, y0], b: [Math.max(x + 18, Math.min(x + w - 18, zx)), y1], tik: true, sil: !tez }], tez);
  }
  private tanla(i: number): void { if (i < 0 || !this.z[i]) return; this.tan = i; if (this.palT === 'qosh') this.palitra(null, false); this.chiz(); this.reja(this.z, i, !!this.kut); }
  private pm(y: 1 | -1): void { this.ozgar(qadam(this.z, this.tan, y, this.simm), `eni${this.tan}`); this.el.querySelector(y > 0 ? '#klKop' : '#klKam')?.animate?.([{ scale: '.86' }, { scale: '1' }], { duration: tinch() ? 0 : 220, easing: 'cubic-bezier(.34,1.56,.64,1)' }); }
  private olish(): void { const n = olib(this.z, this.tan, this.simm); if (n === this.z || !n.length) return; const t = Math.min(this.tan, n.length - 1); this.ozgar(n, '', undefined, t); }

  /** Zonalar palitrasi: «+» — yangi zona, pilldagi nom — turini almashtirish. Ustiga borilganda natija oldindan koʻrinadi */
  private palitra(t: 'qosh' | 'tur' | null, chiz = true): void {
    this.palT = t; this.arvoh = null; this.korT = ''; this.past.classList.toggle('pal', !!t); this.qoshB.setAttribute('aria-expanded', String(t === 'qosh')); this.pill?.tur.setAttribute('aria-expanded', String(t === 'tur'));
    if (t) {
      const joriy = this.z[this.tan]?.[0], roy = [...new Set<string>([...TAKLIF, ...(t === 'tur' ? ['front'] : [])])].filter(x => t === 'qosh' || x !== joriy);
      this.pal.style.setProperty('--n', String(roy.length)); this.pal.setAttribute('aria-label', tr(t === 'qosh' ? 'Zona qoʻshish' : 'Turini almashtirish'));
      this.pal.replaceChildren(...roy.map((x, i) => h('button', { type: 'button', class: 'kl-t', 'data-qosh': x, style: `--z:${ZONA[x].c};--d:${i * 22}ms`, title: tr(ZONA[x].n), onpointermove: (e: PointerEvent) => { if (e.pointerType !== 'touch') this.korsat(x); }, onpointerleave: () => this.korsat(null), onfocus: (e: FocusEvent) => { if ((e.target as HTMLElement).matches(':focus-visible')) this.korsat(x); }, onblur: () => this.korsat(null), onclick: () => this.palTanla(x) }, h('i', {}, belgi(x)), h('span', {}, tr(ZONA[x].s)))));
    }
    if (chiz && this.ochiq) this.chiz();
  }
  private natija(x: string): { z: Zona[]; i: number; yangi: number[] } { return this.palT === 'tur' ? { ...almashtir(this.z, this.tan, x, this.simm), yangi: [] } : qosh(this.z, x, this.tan, this.simm); }
  private korsat(x: string | null): void {
    if ((x ?? '') === this.korT) return; this.korT = x ?? '';
    if (!x) { if (this.arvoh) { this.arvoh = null; this.chiz(); this.reja(this.z, this.tan, !!this.kut); } return; }
    const r = this.natija(x), ids = this.idlar(r), eski = new Set(this.ids); this.arvoh = { z: r.z, ids, yangi: new Set(ids.filter(i => !eski.has(i))) }; this.chiz(); this.reja(r.z, r.i, true);
  }
  private idlar(r: { z: Zona[]; yangi: number[] }): string[] {
    if (!r.yangi.length) return mosla(this.z, this.ids, r.z, this.yid);
    let k = 0; const Y = new Set(r.yangi); return r.z.map((_, i) => (Y.has(i) ? this.yid() : this.ids[k++]));
  }
  private palTanla(x: string): void {
    const r = this.natija(x), ids = this.arvoh && this.arvoh.z.length === r.z.length ? this.arvoh.ids : this.idlar(r); this.arvoh = null;
    this.palitra(null, false); this.ozgar(r.z, '', ids, r.i);
  }

  /* ——— oʻzgarish ——— */
  /** kalit — ketma-ket bir xil amal (masalan, «+» besh marta) tarixda bitta qadam boʻladi */
  private ozgar(z: Zona[], kalit = '', ids?: string[], tan?: number): void {
    if (z === this.z || JSON.stringify(z) === JSON.stringify(this.z)) { this.chiz(); return; }
    this.ids = ids ?? (z.length === this.z.length ? this.ids : mosla(this.z, this.ids, z, this.yid)); this.z = z; if (tan != null) this.tan = tan;
    if (!turSimmetrik(z)) this.simm = false;
    const hz = performance.now(); if (!kalit || kalit !== this.kalit || hz - this.kalitT > 1500) this.kalitN++; this.kalit = kalit; this.kalitT = hz;
    if (!this.tortish) this.qaytaSig(); this.chiz(!!this.tortish); this.chizma(); this.reja(z, this.tan, true);
    if (this.kut) clearTimeout(this.kut); this.kut = this.tortish ? null : setTimeout(() => { this.kut = null; this.yozish(); }, 320);
  }
  private yozish(): void {
    this.hujjat = this.imzo(this.profil(this.asl()));
    this.uy.yoz(this.k.id, { els: this.asl(), sk: this.sk, uk: this.uk }, this.hammasi, `lenta-${this.k.id}-${this.kalitN}`);
    this.reja(this.z, this.tan, false);
    const n = this.uy.nuqta(); if (this.simBor && n) this.sim.nur(['s'], { tugadi: () => { const m = this.uy.nuqta(); if (m && this.ochiq) this.sim.halqa(m[0], m[1], 46); } });
  }
  private doira(v: boolean): void { if (this.hammasi === v) return; this.hozir(); this.hammasi = v; this.sarlavha(); this.reja(this.z, this.tan, false); if (v) { this.kalitN++; this.kalit = ''; this.yozish(); } }
  /** Kesim kartaga sigʻmay qolsa yoki juda torayib ketsa — masshtab qayta tanlanadi, karta oʻrtasi joyida qoladi */
  private qaytaSig(): void {
    const m = this.uy.maydon(), n = lentaOlcham(jami(this.z), m), eski = this.o; if (Math.abs(n.px - eski.px) < .05 && n.w === eski.w) return;
    this.o = n; this.x = Math.round(Math.max(m.x0, Math.min(m.x1 - n.w, this.x + (eski.w - n.w) / 2))); this.ornat(); this.kuzat();
  }

  /* ——— sudrash ——— */
  private tutqich(i: number): HTMLElement {
    const c = h('i', { class: 'kl-c', 'data-c': i }); this.bq.append(c);
    c.addEventListener('pointerdown', e => {
      if (e.button) return; e.preventDefault(); e.stopPropagation(); this.palitra(null, false); const n = this.z.length;
      this.tortish = i === 0 || i === n ? { tur: 'chet', yon: i === 0 ? -1 : 1, x: e.clientX, z: this.z, kx: this.x } : { tur: 'chegara', i: i - 1, x: e.clientX, z: this.z };
      this.tortBosh(e, c);
    });
    return c;
  }
  private zonaTort(e: PointerEvent, id: string): void {
    if (e.button || this.arvoh) return; const i = this.ids.indexOf(id); if (i < 0) return;
    this.tortish = { tur: 'zona', i, x: e.clientX, ids: this.ids, z: this.z, boshi: 0, ketdi: false }; this.tortBosh(e, this.bl.get(id)!.b);
  }
  private tortBosh(e: PointerEvent, el: HTMLElement): void {
    const zona = this.tortish!.tur === 'zona'; let oxir: PointerEvent = e;
    if (!zona) { el.setPointerCapture(e.pointerId); this.el.classList.add('tortmoqda'); el.classList.add('on'); }
    const yur = (ev: PointerEvent): void => { oxir = ev; if (!this.tortRaf) this.tortRaf = requestAnimationFrame(() => { this.tortRaf = 0; this.tortYur(oxir, el); }); };
    const tugat = (): void => {
      window.removeEventListener('pointermove', yur); window.removeEventListener('pointerup', tugat); window.removeEventListener('pointercancel', tugat);
      if (this.tortRaf) { cancelAnimationFrame(this.tortRaf); this.tortRaf = 0; this.tortYur(oxir, el); }
      const t = this.tortish; this.tortish = null; this.el.classList.remove('tortmoqda', 'tez'); el.classList.remove('on', 'suz');
      if (!t || (t.tur === 'zona' && !t.ketdi)) return;
      if (t.z === this.z) { this.chiz(); return; }
      this.kalitN++; this.kalit = ''; this.qaytaSig(); this.chiz(); this.chizma(); this.kut = setTimeout(() => { this.kut = null; this.yozish(); }, 120);
    };
    window.addEventListener('pointermove', yur); window.addEventListener('pointerup', tugat); window.addEventListener('pointercancel', tugat);
  }
  private tortYur(e: PointerEvent, el: HTMLElement): void {
    const t = this.tortish; if (!t) return; const dx = e.clientX - t.x, q = e.shiftKey ? .05 : QADAM, o = this.o;
    if (t.tur === 'chegara') { this.ozgar(chegara(t.z, t.i, dx / o.px, this.simm, q)); return; }
    if (t.tur === 'chet') {
      const z = chet(t.z, t.yon, dx / o.px * t.yon, this.simm, q), d = (jami(z) - jami(t.z)) * o.px;
      // karta kesim bilan kengayadi; simmetriya oʻchiq boʻlsa — narigi chet joyida qoladi
      const w = Math.round(Math.max(ENG_TOR, jami(z) * o.px + 2 * PAD)); this.x = t.kx + (this.simm ? 0 : t.yon * d / 2) + (Math.round(Math.max(ENG_TOR, jami(t.z) * o.px + 2 * PAD)) - w) / 2; this.o = { ...o, w }; this.ornat(); this.ozgar(z); this.kuzat(); return;
    }
    if (!t.ketdi) { if (Math.abs(dx) < 6) return; t.ketdi = true; t.x = e.clientX; el.setPointerCapture(e.pointerId); this.palitra(null, false); this.tan = t.i; this.el.classList.add('tortmoqda'); el.classList.add('suz'); this.chiz(); }
    // zona sichqoncha ortidan boradi, oʻrtasi qoʻshnisining oʻrtasidan oʻtganda joy almashadi
    const id = t.ids[t.i], X0 = (o.w - jami(this.z) * o.px) / 2, joyi = (k: number): number => X0 + this.z.slice(0, k).reduce((a, x) => a + x[1], 0) * o.px;
    if (!t.boshi) t.boshi = joyi(t.i); const x = t.boshi + (e.clientX - t.x); let i = this.ids.indexOf(id); const w = this.z[i][1] * o.px;
    for (let n = 0; n < this.z.length; n++) {
      const y: 1 | -1 | 0 = i < this.z.length - 1 && x + w / 2 > joyi(i + 1) + this.z[i + 1][1] * o.px / 2 ? 1 : i > 0 && x + w / 2 < joyi(i - 1) + this.z[i - 1][1] * o.px / 2 ? -1 : 0; if (!y) break;
      const r = sur(this.z, i, y, this.simm); if (r.z === this.z) break;
      const ids = [...this.ids], k = i + y; if (this.simm) { const a = ids.length - 1 - i, b = ids.length - 1 - k; [ids[a], ids[b]] = [ids[b], ids[a]]; } [ids[i], ids[k]] = [ids[k], ids[i]];
      this.z = r.z; this.ids = ids; this.tan = i = r.i; this.reja(this.z, this.tan, true); this.chiz();
    }
    const B = this.bl.get(id)!; B.b.style.translate = `${x.toFixed(1)}px`; B.g.style.transform = `translate(${(x + w / 2).toFixed(1)}px,${o.hd}px)`;
  }
  /** Kartani sarlavhasidan surish */
  private surish(el: HTMLElement): void {
    el.addEventListener('pointerdown', e => {
      if (e.button || (e.target as HTMLElement).closest('button')) return; const x0 = e.clientX - this.x, y0 = e.clientY - this.y; el.setPointerCapture(e.pointerId); this.el.classList.add('suriladi');
      const yur = (ev: PointerEvent): void => { const m = this.uy.maydon(); this.qolda = true; this.x = Math.max(m.x0 - 8, Math.min(m.x1 + 8 - this.o.w, ev.clientX - x0)); this.y = Math.max(m.y0 - 8, Math.min(m.y1 + 8 - this.o.h, ev.clientY - y0)); this.ornat(); this.kuzat(); };
      const tugat = (): void => { this.el.classList.remove('suriladi'); el.removeEventListener('pointermove', yur); el.removeEventListener('pointerup', tugat); el.removeEventListener('pointercancel', tugat); };
      el.addEventListener('pointermove', yur); el.addEventListener('pointerup', tugat); el.addEventListener('pointercancel', tugat);
    });
  }

  /* ——— meʼyor va klaviatura ——— */
  private holat(): void { const y = this.holOyna.hidden; this.holOyna.hidden = !y; this.hol.setAttribute('aria-expanded', String(y)); if (y) this.holChiz(this.profil()); }
  private holChiz(p: Profile): void {
    const L = withPN(this.uy.norm(), () => checkProfile(p));
    this.holOyna.replaceChildren(...(L.length ? L.map(x => h('div', {}, h('b', {}, x.what), h('span', { class: 'num' }, String(x.value)), h('span', { class: 'num m' }, String(x.norm)))) : [h('div', { class: 'ok' }, h('b', {}, this.hol.title), svgIcon(IC.check))]), h('div', {}, h('b', {}, tr(CATS[p.cat].name)), h('span', { class: 'm' }, tr(CATS[p.cat].clause))));
  }
  private tugma(e: KeyboardEvent): void {
    const yoz = (e.target as HTMLElement).matches('input'), k = e.key; if (e.ctrlKey || e.metaKey || e.altKey) { if (k.toLowerCase() === 'z') this.hozir(); return; }
    if (yoz && k === 'Enter') { (e.target as HTMLInputElement).blur(); e.stopPropagation(); return; }
    let ish: (() => void) | null = null;
    if (k === 'Escape') ish = () => { if (!this.holOyna.hidden) this.holat(); else if (this.palT) this.palitra(null); else if (yoz) { this.pill.inp.value = son(this.z[this.tan][1]); this.pill.inp.blur(); } else this.uy.yop(); };
    else if (k === 'ArrowUp' || (!yoz && (k === '+' || k === '='))) ish = () => { this.pill.inp.blur(); this.pm(1); };
    else if (k === 'ArrowDown' || (!yoz && k === '-')) ish = () => { this.pill.inp.blur(); this.pm(-1); };
    else if (!yoz && (k === 'ArrowLeft' || k === 'ArrowRight')) ish = () => { const i = Math.max(0, Math.min(this.z.length - 1, this.tan + (k === 'ArrowLeft' ? -1 : 1))); this.tanla(i); this.bl.get(this.ids[i])?.b.focus(); };
    else if (!yoz && (k === 'Delete' || k === 'Backspace')) ish = () => { this.olish(); this.bl.get(this.ids[this.tan])?.b.focus(); };
    if (!ish) { if (yoz) e.stopPropagation(); return; }
    e.preventDefault(); e.stopPropagation(); ish();
  }
}
