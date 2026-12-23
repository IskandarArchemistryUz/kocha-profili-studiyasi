/**
 * 22.12.2026 (egasi, «Mijozga taqdimot», 1- va 2-bosqich): loyihani mijozga koʻrsatish oynasi.
 * Koʻrinishdan koʻrinishga uchib oʻtiladi, atrofga qaraladi, tayyor render 3D model ustiga tushadi. Istalgan deraza bosilsa, oʻsha joydan manzara va
 * kun davomidagi quyosh koʻrinadi (xona chizilmaydi). Loyiha hujjatiga ham, Lab sahnasiga ham hech narsa yozilmaydi: oyna yopilganda muharrir avvalgi holatida qoladi. Server va internet kerak emas.
 */
import { Vector3 } from 'three';
import type { Project } from '../core/doc';
import { deriveMemo } from '../core/derive';
import type { XY } from '../core/geo';
import type { Scene3D } from '../scene/scene';
import { download, h, IC, svgIcon, toast, uiTurn } from '../ui/dom';
import { kolba, kolbaUlush } from '../ui/kolba';
import { tr } from '../i18n';
import { Derazalar, pogonalar, type Oyna } from './deraza';
import { eshiklar } from './eshik';
import { Harakat } from './harakat';
import { derazaJoyi, hajmlar, joylar, kesimUzoq, raqamlar, yaxlit, type Hajm, type Joy, type JoyId } from './joylar';
import { Manzara } from './manzara';
import { yengilModel, yerKesimi, type Qism } from './model';
import { aksoHol, joyHol, sahnaga, siljish, silliq, Tosiq, yol, type Hol, type Yol } from './parvoz';
import { nurga, ODATIY, Quyosh, yoruglik, type Fasl } from './quyosh';
import { Renderlar } from './rasm';
import { Reja, rejaModel, tegadi, type Quti } from './reja';
import { AKSO_UZOQ, moslash, TaqSahna, type Orin, type Qarash } from './sahna';
import './taqdimot.css';

export interface TaqdimotOl { doc: Project; scene: Pick<Scene3D, 'taqdimotga' | 'setRoofBoxes'> }

const cheg = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v)), ora = (a: number, b: number, t: number): number => a + (b - a) * t;
const yumshoq = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
const NOL = { ox: 0, oy: 0, dy: 0, dp: 0, zum: 1 };
const ayni = (a: Oyna, b: Oyna): boolean => a.bino === b.bino && a.qavat === b.qavat && Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 0.1;
/** Deraza oldida kadr chetlari fasad tekisligidan shuncha oʻtadi, xolos: orqadagi devorga burilib ketilmaydi */
const CHET = 97 * Math.PI / 180;
/** Deraza yaqin koʻrinadigan joylar: bosish mumkinligi shu yerda aytiladi. Oqshom yorugʻligi bor koʻrinishlar. Oʻzi yurganda ikkitasida koʻrsatiladi (qolganida oqshomgi render qoʻyilgan boʻlsa) */
const YERDA: JoyId[] = ['kocha', 'detal', 'kirish', 'hovli'], OQSHOM: JoyId[] = ['dron', 'kocha', 'detal', 'kirish', 'hovli', 'balkon'], OQSHOM_AVTO: JoyId[] = ['kocha', 'balkon'];
const BELGI = {
  chap: '<path d="M14.5 6l-6 6 6 6"/>', ong: '<path d="M9.5 6l6 6-6 6"/>', ijro: '<path d="M8.5 5.8v12.4l10-6.2z"/>', tox: '<path d="M8.5 6v12M15.5 6v12"/>', parda: '<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>',
  toliq: '<path d="M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4"/>', katak: '<rect x="4" y="5" width="7" height="6" rx="1.4"/><rect x="13" y="5" width="7" height="6" rx="1.4"/><rect x="4" y="13" width="7" height="6" rx="1.4"/><rect x="13" y="13" width="7" height="6" rx="1.4"/>', rasm: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M4 16l4.6-4.4 3.6 3.4 2.6-2.4 5 4.4"/><circle cx="15.6" cy="9.2" r="1.3"/>',
};
const belgi = (d: string, sinf = ''): SVGSVGElement => { const s = svgIcon(d); if (sinf) s.setAttribute('class', sinf); return s; };

let ochiq: Taqdimot | null = null;
/** Taqdimotni ochish. Bir vaqtda bitta oyna */
export async function taqdimotOch(o: TaqdimotOl, dan: JoyId = 'qush'): Promise<void> { if (ochiq) return; ochiq = new Taqdimot(o); await ochiq.boshla(dan); }

class Taqdimot {
  private yopildi = false;
  private joy!: Joy[];
  private sah!: TaqSahna;
  private tosiq!: Tosiq;
  private reja!: Reja;
  private ren: Renderlar;
  private der!: Derazalar;
  private quyosh!: Quyosh;
  private man!: Manzara;
  private hr = new Harakat(() => this.chiz());
  private pin: { e: HTMLButtonElement; v: Vector3; eni: number }[] = [];
  /** Sahna ustidagi panel va tugmalar egallagan joylar, px: nomlar ularning ostiga kirmaydi */
  private ustki: Quti[] | null = null;
  private R = 100;
  /** i — koʻrinish, nav — borish raqami (eskirgan borish toʻxtaydi), hol — kamera, u va v — atrofga qarash (tangens), sil — kameraning ozgina yonga siljishi,
   *  orin — kadrning ekrandagi oʻrni (moslash), yaqin — foydalanuvchi yaqinlashtirgani (1 — kadrning oʻzi) */
  private S = { i: -1, kech: false, nav: 0, uchmoqda: true, hol: null as Hol | null, q: { ...NOL }, u: 0, v: 0, sil: 0, orin: { ox: 0, oy: 0, zum: 1 } as Orin, yaqin: 1, kes: { j: null as Joy | null, s: 0 }, tun: 0, parda: 1, avto: false, birinchi: true, faol: [] as JoyId[], render: false,
    /** bosib ochilgan deraza; yoʻlakdagi koʻrinish (i) kutib turadi, «Orqaga» unga qaytaradi */ d: null as Joy | null, /** oxirgi ikki deraza: ulardan tashqariga uchib chiqiladi */ izi: [] as Joy[],
    fasl: 'bahor' as Fasl, vaqt: 720, /** soatni foydalanuvchi oʻzi tanlagan */ qol: false, /** kun boʻyi koʻrsatilyapti */ kun: false, nur: ODATIY.clone(), /** quyosh gardishi */ gar: 0, /** derazani bosish mumkinligi aytildi */ aytildi: false };
  /** Hozirgi (yoki borilayotgan) koʻrinish */
  private get hozir(): Joy { return this.S.d ?? this.joy[this.S.i]; }
  private kam = matchMedia('(prefers-reduced-motion: reduce)');
  private el: ReturnType<Taqdimot['tuz']>;
  private oldingiFokus = document.activeElement === document.body ? null : document.activeElement as HTMLElement | null;
  private orqa: HTMLElement[] = [];
  private olchov: ResizeObserver | null = null;
  private xabarT: ReturnType<typeof setTimeout> | undefined;

  constructor(private o: TaqdimotOl) {
    this.ren = new Renderlar(o.doc.id); this.el = this.tuz();
    for (const e of document.body.children) if (e instanceof HTMLElement && !e.inert) { e.inert = true; this.orqa.push(e); }
    document.body.append(this.el.ildiz); addEventListener('keydown', this.tugma, true); addEventListener('keyup', this.tugmaQoyildi, true); addEventListener('hashchange', this.yop); document.addEventListener('fullscreenchange', this.toliqChiz);
  }

  /* ---------- oyna tuzilishi ---------- */
  private tuz() {
    const b = (sinf: string, nom: string | null, bos: () => void, ...ich: (Node | string)[]): HTMLButtonElement => h('button', { type: 'button', class: sinf, 'aria-label': nom, onclick: bos }, ...ich);
    const tuval = h('canvas', { class: 'tq-tuval', 'data-t': 'tuval', tabindex: 0, 'aria-label': tr('Loyiha koʻrinishi. Atrofga qarash uchun suring.') }), pinlar = h('div', { class: 'tq-pinlar', 'data-t': 'pinlar' });
    const pardaQol = h('button', { type: 'button', class: 'tq-parda-qol', 'data-t': 'pardaQol', role: 'slider', 'aria-label': tr('Render va model nisbati'), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 100 }, belgi(BELGI.parda), h('b', {}));
    const parda = h('div', { class: 'tq-parda ong', 'data-t': 'parda', hidden: true }, h('span', { class: 'tq-parda-chiziq' }), h('span', { class: 'tq-parda-yozuv chap' }, tr('Render')), h('span', { class: 'tq-parda-yozuv ong' }, tr('Model')), pardaQol);
    const qaytish = h('button', { type: 'button', class: 'tq-qaytish tq-shisha', hidden: true, onclick: () => this.kadrgaQayt() }, tr('Kadrga qaytish'));
    const tanlov = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), chet = document.createElementNS('http://www.w3.org/2000/svg', 'polygon'); tanlov.setAttribute('class', 'tq-tanlov'); tanlov.setAttribute('aria-hidden', 'true'); tanlov.append(chet);
    const sahna = h('div', { class: 'tq-sahna' }, tuval, tanlov, pinlar, parda, qaytish);
    const yolak = h('nav', { class: 'tq-yolak', 'data-harakatsiz': '', 'data-t': 'yolak', 'aria-label': tr('Koʻrinishlar') }), nom = h('p', { class: 'tq-nom tq-shisha', 'data-t': 'nom', 'data-notr': '' }, this.o.doc.name);
    const sarlavha = h('h2', { 'data-t': 'sarlavha' }), izoh = h('p', { class: 'tq-izoh', 'data-t': 'izoh' }), raqam = h('dl', { class: 'tq-raqam', 'data-t': 'raqam', hidden: true });
    const kunB = [tr('Kunduzi'), tr('Oqshom')].map((m, k) => h('button', { type: 'button', onclick: () => { this.avtoYoq(); this.bor(this.S.i, !!k); } }, m)), kun = h('div', { class: 'tq-kun', role: 'group', 'aria-label': tr('Kun vaqti'), hidden: true }, ...kunB);
    const oldingi = b('tq-dum', tr('Oldingi koʻrinish'), () => this.bor(this.S.i - 1), belgi(BELGI.chap)), keyingiNom = h('span', {}), keyingi = h('button', { type: 'button', class: 'tq-t asosiy tq-keyingi', 'data-t': 'keyingi', onclick: () => this.keyingi() }, keyingiNom, belgi(BELGI.ong));
    const avto = b('tq-dum tq-avto', tr('Oʻzi yursin'), () => this.avtoBos(), belgi(BELGI.ijro, 'ijro'), belgi(BELGI.tox, 'tox')), sanoq = b('tq-sanoq', tr('Barcha koʻrinishlar'), () => this.hammasiOch()), royxat = h('button', { type: 'button', class: 'tq-t tq-royxat', onclick: () => this.hammasiOch() }, belgi(BELGI.katak), h('span', {}, tr('Koʻrinishlar')));
    const reja = h('aside', { class: 'tq-reja tq-shisha', 'data-t': 'reja', 'data-savol': tr('Qayerga boramiz?') }, b('tq-reja-yop tq-dum', tr('Rejani kichraytirish'), () => reja.classList.remove('katta'), svgIcon(IC.x)));
    const render = h('button', { type: 'button', class: 'tq-t', 'data-t': 'render', 'aria-label': tr('Render'), 'aria-expanded': false, onclick: () => this.oynaQoy(oyna.hidden) }, belgi(BELGI.rasm), h('span', {}, tr('Render')));
    const toliq = h('button', { type: 'button', class: 'tq-t ikon', 'aria-label': tr('Toʻliq ekran'), hidden: !document.fullscreenEnabled, onclick: () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => {}); } }, belgi(BELGI.toliq));
    // muallif oynasi: kadrni yuklab olish, tayyor renderni qoʻyish
    const fayl = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', 'data-t': 'renderFayl', hidden: true, 'aria-label': tr('Tayyor renderni qoʻyish'), onchange: () => { const f = fayl.files?.[0]; fayl.value = ''; if (f) void this.renderQoy(f); } });
    const kadrOl = h('button', { type: 'button', class: 'tq-t', 'data-t': 'kadrOl', onclick: () => void this.kadrOl() }, tr('Kadrni yuklab olish')), qoy = h('button', { type: 'button', class: 'tq-t asosiy', onclick: () => fayl.click() }, tr('Tayyor renderni qoʻyish')), ol = h('button', { type: 'button', class: 'tq-t', onclick: () => void this.renderOl() }, tr('Renderni olib tashlash'));
    const oynaNom = h('h3', {}), oyna = h('div', { class: 'tq-oyna tq-shisha', role: 'group', 'aria-label': tr('Render'), hidden: true }, oynaNom, h('p', {}, tr('Kadrni yuklab oling va undan render tayyorlang. Tayyor rasmni shu yerga qoʻysangiz, u 3D model ustiga aniq tushadi.')), kadrOl, qoy, ol, fayl);
    const hammasiIch = h('div', { class: 'tq-hammasi-ich' }), hammasi = h('div', { class: 'tq-hammasi', role: 'dialog', 'aria-label': tr('Barcha koʻrinishlar'), hidden: true }, b('tq-dum', tr('Roʻyxatni yopish'), () => this.hammasiYop(), svgIcon(IC.x)), hammasiIch);
    const xabar = h('div', { class: 'tq-xabar tq-shisha', role: 'status', hidden: true }), yuklashK = kolba(), yuklash = h('div', { class: 'tq-yuklash' }, yuklashK, h('p', {}, this.o.doc.name));   // 22.12: hamma xizmatdagi yuklanish belgisi — «Kolba», sathi ish ulushiga teng
    const yop = b('tq-dum tq-yop', tr('Yopish'), this.yop, svgIcon(IC.x)), amallar = h('div', { class: 'tq-amallar' }, royxat, render, toliq);
    const boshqaruv = h('div', { class: 'tq-boshqaruv' }, oldingi, keyingi, avto, sanoq), varaq = h('section', { class: 'tq-varaq tq-shisha' }, h('div', { class: 'tq-matn', 'aria-live': 'polite' }, sarlavha, izoh, kun, raqam), boshqaruv);
    const ildiz = h('div', { class: 'tq', 'data-t': 'taqdimot', role: 'dialog', 'aria-modal': true, 'aria-label': tr('Mijozga koʻrsatish') }, sahna, h('header', { class: 'tq-tepa' }, yolak, nom),
      h('div', { class: 'tq-past' }, varaq, reja, amallar), yop, oyna, hammasi, xabar, yuklash);
    return { ildiz, sahna, nom, chet, boshqaruv, varaq, amallar, yop, tuval, pinlar, parda, pardaQol, qaytish, yolak, sarlavha, izoh, raqam, kun, kunB, oldingi, keyingi, keyingiNom, avto, sanoq, reja, render, toliq, oyna, oynaNom, kadrOl, ol, hammasi, hammasiIch, xabar, yuklash, yuklashK };
  }

  /* ---------- ochilish va yopilish ---------- */
  async boshla(dan: JoyId): Promise<void> {
    const { doc, scene } = this.o, foiz = (n: number): void => kolbaUlush(this.el.yuklashK, n / 100);
    try {
      foiz(15); await uiTurn(); if (this.yopildi) return;
      const D = deriveMemo(doc); scene.setRoofBoxes(doc, D.roofBoxes);   // zina va lift ustqurmalari sahnaga fondagi hisobdan keyin tushadi: u tugamagan boʻlsa ham model toʻliq chiqsin
      const A = scene.taqdimotga(m => {
        const { qismlar, toj, devor } = yengilModel(m.loyiha, m.atrof, m.relyef), deraza = new Derazalar(doc, { devor, H: m.H, atrof: m.bino, toj, jism: qismlar });
        const joy = joylar(doc, { H: m.H, daraxt: m.daraxt, podyezd: m.podyezd, quyosh: m.quyosh, hovli: { maysa: D.yardGreen, daraxt: D.yardTrees }, deraza }), hj = hajmlar(doc, m.H);
        const old = joy.filter(j => j.old || j.kesim).map((j): [Joy, Qism[]] => { const o = j.old, g = o ? m.old({ at: o.at, n: o.n, y: o.y - m.H(o.at[0], o.at[1]), w: o.w, d: o.d, z0: o.z0 }) : m.kesim(j.kesim!); return [j, yengilModel(j.kesim ? [g, yerKesimi(j.kesim, m.H)] : [g]).qismlar]; });
        return { qismlar: [...qismlar, ...eshiklar(m.podyezd, hj, m.H)], toj, joy, old, hj, H: m.H, deraza, pogona: pogonalar(doc, m.H), atrof: m.bino, prizma: m.prizma };
      });
      foiz(45); this.joy = A.joy; this.R = radius(A.hj); this.tosiq = new Tosiq(A.pogona, A.toj, A.H, A.atrof); this.der = A.deraza; this.quyosh = new Quyosh(doc.origin, A.prizma);
      const kes = A.joy.find(j => j.kesim); this.sah = new TaqSahna(this.el.tuval, A, { markaz: markaz(A.hj), R: this.R, H: A.H, past: Math.min(0, ...pastSath(A.qismlar)), kichik: innerWidth < 900, kesimUzoq: kes && kesimUzoq(kes) + 1 }); for (const [j, q] of A.old) this.sah.oldQoy(j, q);
      this.olcham(); await this.ren.och(A.joy.map(j => j.id)); foiz(70); await this.sah.tayyorla(); if (this.yopildi) return; foiz(100);
      for (const r of raqamlar(D)) this.el.raqam.append(h('div', {}, h('dt', {}, r.nom), h('dd', {}, r.son)));
      A.joy.forEach((j, i) => this.el.yolak.append(h('button', { type: 'button', 'aria-label': j.nom, title: j.nom, onclick: () => this.bor(i) }, h('i', {}))));
      this.reja = new Reja(this.el.reja, rejaModel(doc), A.joy, tr('Loyiha rejasi'), i => { this.el.reja.classList.remove('katta'); this.bor(i); });
      this.man = new Manzara(this.quyosh, { vaqt: d => this.vaqtTanla(d), fasl: f => this.faslTanla(f), qavat: o => this.derazaga(o) }); this.el.boshqaruv.before(this.man.kunlik); this.el.sahna.append(this.man.qavatlar);
      this.pinTuz(); this.imo(); this.pardaQoy(1); this.olchov = new ResizeObserver(() => this.olcham()); this.olchov.observe(this.el.sahna);
      // birinchi koʻrinish: loyiha uzoqdan ochiladi
      const i = Math.max(0, A.joy.findIndex(j => j.id === dan)), q = joyHol(A.joy[i]), k = cheg(this.R / 210, 0.35, 2.2); this.S.hol = { ...q, p: q.p.clone().add(new Vector3(-120, 95, 130).multiplyScalar(k)), yaw: q.yaw - 0.42, pit: q.pit - 0.06 };
      this.chiz(); this.el.yuklash.classList.add('ketdi'); setTimeout(() => this.el.yuklash.remove(), 700);
      this.el.tuval.addEventListener('webglcontextrestored', () => { const id = this.joy[Math.max(0, this.S.i)].id; this.yop(); void taqdimotOch(this.o, id); });   // telefon fonda turganda grafika xotirasi olib qoʻyiladi
      this.el.tuval.focus({ preventScroll: true }); Object.assign(window, { __taq: { holat: () => this.holat(), ekranda: (x: number, y: number, z: number) => this.sah.ekranda(new Vector3(x, z, -y)) } }); this.bor(i);
    } catch (e) { console.error(e); this.yop(); toast(tr('Taqdimot ochilmadi. Sahifani yangilab, yana urinib koʻring.')); }
  }
  private yop = (): void => {
    if (this.yopildi) return; this.yopildi = true; ochiq = null; this.S.nav++; this.hr.yop(); this.olchov?.disconnect(); clearTimeout(this.xabarT); delete (window as { __taq?: unknown }).__taq;
    removeEventListener('keydown', this.tugma, true); removeEventListener('keyup', this.tugmaQoyildi, true); removeEventListener('hashchange', this.yop); document.removeEventListener('fullscreenchange', this.toliqChiz);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); for (const e of this.orqa) e.inert = false; this.el.ildiz.remove(); this.sah?.yop(); (this.oldingiFokus?.isConnected ? this.oldingiFokus : document.getElementById('presPop'))?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  };
  private olcham(): void {
    const q = this.el.sahna.getBoundingClientRect(); if (!q.width || !q.height || !this.sah) return; this.sah.olcham(q.width, q.height); this.ustki = null; this.pin.forEach(p => { p.eni = 0; }); if (!this.S.hol) return;
    if (!this.S.uchmoqda) { this.S.orin = this.orin(this.hozir); if (Math.abs(this.S.q.dy) < 0.01) this.S.u = this.markaz(this.S.hol, this.hozir); this.qarash(); } this.chiz();
  }
  /** Sinov va kuzatuv uchun: kamera qayerda, qaysi koʻrinish ochiq, harakat tugadimi */
  private holat() {
    const { S, joy } = this, p = S.hol!.p, j = joy[S.i] ?? null, o = this.hozir?.oyna; return { joy: j?.id ?? null, joylar: joy.map(x => ({ id: x.id, nom: x.nom })), band: S.uchmoqda || this.hr.bormi('yol') || this.hr.bormi('qayt'), x: p.x, y: -p.z, h: p.y, yaw: ((-(S.hol!.yaw + S.q.dy) * 180 / Math.PI) % 360 + 360) % 360, render: S.render, oyna: o ? { bino: o.bino, qavat: o.qavat } : null, soat: S.vaqt, fasl: S.fasl };
  }

  /* ---------- chizish ---------- */
  private chiz(): void {
    const { S, sah } = this; if (!S.hol || this.yopildi) return; const q: Qarash = { ...S.hol, ...S.q }; if (S.sil) q.p = this.siljigan();
    sah.chiz(q, { kesim: S.kes.s > 0 && S.kes.j ? { j: S.kes.j, s: S.kes.s } : null, tun: S.tun, parda: S.parda, faol: S.faol, quyosh: S.nur, gardish: S.gar }); this.reja.yangila(sah.iz(q), [q.p.x, -q.p.z, q.p.y], S.uchmoqda || S.d ? -1 : S.i); this.pinlar(); this.korsat();
  }
  private siljigan(): Vector3 { const { hol, sil } = this.S; return hol!.p.clone().add(new Vector3(Math.cos(hol!.yaw) * sil, 0, -Math.sin(hol!.yaw) * sil)); }

  /* ---------- atrofga qarash ---------- */
  /** u, v dan: avval render kadri ichida suriladi, kadr tugagach kamera buriladi va model koʻrinadi */
  private qarash(): void {
    const { S } = this, hol = S.hol!; S.q.zum = S.orin.zum * S.yaqin; const k = this.sah.kadr({ ...hol, zum: S.q.zum }); S.v = cheg(S.v, -k.oy - 1.2 - hol.pit, k.oy + 1.1 - hol.pit);
    if (this.hozir.oyna) { const s = S.orin.ox * hol.tv; S.u = cheg(S.u, Math.atan(k.hw + k.ox - s) - k.ox - CHET, CHET + k.ox - Math.atan(k.hw + k.ox + s)); }
    const ox = cheg(S.u, -k.ox, k.ox), oy = cheg(S.v, -k.oy, k.oy); S.q.ox = S.orin.ox * hol.tv + ox; S.q.dy = ox - S.u; S.q.oy = S.orin.oy * hol.tv + oy; S.q.dp = S.v - oy;
    this.el.qaytish.hidden = S.uchmoqda || !(Math.abs(S.q.dy) / k.hw + Math.abs(S.q.dp) / k.hh > 0.06 || S.yaqin < 0.97); this.hr.sora();
  }
  private get tikmi(): boolean { return innerWidth <= innerHeight; }
  /** Tik ekranda kadrning qaysi qismi markazda turadi */
  private markaz(hol: Hol, j?: Joy): number { return this.tikmi && j ? j.tik * this.sah.kadr({ ...hol }).ox : 0; }
  /** Kadrning ekrandagi oʻrni: panellar egallagan joyga qarab. Aksonometriya va deraza renderi ekranni toʻldirib turadi */
  private orin(j: Joy): Orin {
    const { el, sah } = this; if ((j.akso || j.oyna) && this.rend(j, false)) return { ox: 0, oy: 0, zum: 1 }; if (this.tikmi) return moslash(j, sah.eni, sah.boyi, 0.2);
    const q = el.sahna.getBoundingClientRect(), v = el.varaq.getBoundingClientRect(), tepa = Math.min(v.top, el.reja.getBoundingClientRect().top); return moslash(j, sah.eni, sah.boyi, cheg((q.bottom - tepa + 14) / q.height, 0, 0.5), cheg((v.right - q.left + 14) / q.width, 0, 0.5));
  }
  /** Kadr yangi oʻrniga ohista suriladi (render qoʻyilganda yoki olinganda) */
  private orinla(): void { const { S } = this, a = S.orin, b = this.orin(this.hozir); if (a.ox !== b.ox || a.zum !== b.zum) void this.hr.yur('qayt', this.vaqt(0.6), t => { const s = yumshoq(t); S.orin = { ox: ora(a.ox, b.ox, s), oy: b.oy, zum: ora(a.zum, b.zum, s) }; this.qarash(); }); }
  /** Hozirgi koʻrinishning toʻliq holati: parvoz shu yerdan boshlanadi */
  private joriy(): Hol & { ox: number; oy: number } {
    const { S } = this, x = S.hol!; return { p: S.sil ? this.siljigan() : x.p.clone(), yaw: x.yaw + S.q.dy, pit: cheg(x.pit + S.q.dp, -1.4, 1.3), tv: x.tv * S.q.zum, sy: x.sy, uz: x.uz, ox: S.q.ox, oy: S.q.oy, baland: x.p.y > this.tosiq.tepa + 5 };
  }
  private kadrgaQayt(): void {
    const { S } = this, u0 = S.u, v0 = S.v, z0 = S.yaqin, u1 = this.markaz(S.hol!, this.hozir); this.hr.toxta('inersiya', 'qayt'); void this.hr.yur('qayt', this.vaqt(0.6), t => { const s = yumshoq(t); S.u = ora(u0, u1, s); S.v = ora(v0, 0, s); S.yaqin = ora(z0, 1, s); this.qarash(); });
  }
  private vaqt(t: number): number { return this.kam.matches ? 0 : t; }

  /* ---------- parvoz ---------- */
  /** Koʻrinishga borish; joyida turib faqat kun vaqti almashsa — yorugʻlik oʻzgaradi */
  private bor(i: number, kech = false): void {
    const { S, joy } = this; if (this.yopildi) return; i = cheg(i, 0, joy.length - 1); const j = joy[i]; kech = kech && OQSHOM.includes(j.id);
    const joyida = S.i === i && !S.d && !S.uchmoqda && Math.abs(S.q.dy) + Math.abs(S.q.dp) < 0.02; if (joyida && kech === S.kech) return;
    this.toxtat(); S.i = i; S.kech = kech; S.d = null; if (!S.faol.includes(j.id)) S.faol.push(j.id);
    if (j.oyna) this.derazaQoy(j.oyna); void (joyida ? this.kunAlmash(j, kech) : this.uch(j, kech)); this.panel();
  }
  /** Yangi joyga borishdan oldin: hamma harakat toʻxtaydi, suzuvchi oyna yopiladi */
  private toxtat(): void { this.S.nav++; this.hr.toxta('yol', 'ush', 'inersiya', 'parda', 'qayt', 'kun', 'nur'); this.oynaQoy(false); this.S.render = false; this.sichqon = null; }
  /** Istalgan deraza oldiga: bosilgani yoki shu yerdagi boshqa qavat. Yoʻlakdagi koʻrinishning oʻz derazasi boʻlsa — oʻsha koʻrinish */
  private derazaga(o: Oyna): void {
    const { S } = this, asl = this.joy[S.i].oyna, hoz = this.hozir.oyna; if (this.yopildi || hoz && ayni(hoz, o)) return; this.avtoYoq(); if (asl && ayni(asl, o)) return this.bor(S.i, S.kech);
    const j = derazaJoyi(o, this.der); this.toxtat(); S.d = j; S.izi = [...S.izi, j].slice(-2); S.aytildi = true; this.derazaQoy(o); void this.uch(j, false); this.panel();
  }
  /** Bosilgan derazadan avvalgi koʻrinishga */
  private orqaga(): void { this.bor(this.S.i, this.S.kech); }
  /** Uchish yoʻli: bitta fasadda, oraliq ochiq boʻlsa — toʻgʻridan-toʻgʻri, boʻlmasa toʻsiqlarni aylanib */
  private yoli(A: Hol, B: Hol, j: Joy): Yol {
    if (j.oyna) {
      const [nx, ny] = j.oyna.n, x = A.p.x - B.p.x, y = B.p.z - A.p.z, old = x * nx + y * ny; if (old > -0.4 && old < 5 && Math.abs(x * ny - y * nx) < 14) { const q = siljish(A, B); let toza = true; for (let k = 1; k < 34 && toza; k++) toza = !this.tosiq.bino(q.at(k / 34).p, 0.15); if (toza) return q; }
    }
    return yol(A, B, this.tosiq);
  }
  /** Perspektiva ↔ aksonometriya: kamera uzoqlashgan sari kadr torayadi (tv kamayadi). Surilishlar ham shunga mutanosib: loyiha ekranda joyidan siljimaydi. yaqin — 1 / masofa */
  private tekisla(j: Joy, yaqin: number): void {
    const { S } = this, eski = S.hol!.tv, n = (S.hol = aksoHol(j, 1 / yaqin)).tv / eski, q = S.q; S.u *= n; S.v *= n; q.ox *= n; q.oy *= n; q.dy *= n; q.dp *= n;
  }
  /** Eski joydan chiqish: kesim yopiladi, aksonometriya perspektivaga qaytadi. Toʻxtatilsa — false */
  private async joydanChiq(): Promise<boolean> {
    const { S, hr } = this, uya = this.sah.uy;
    if (S.kes.s > 0) { const s0 = S.kes.s, u = uya[0], k0 = u.kuch; if (!await hr.yur('yol', this.vaqt(0.7), t => { S.kes.s = s0 * (1 - yumshoq(t)); u.kuch = k0 * (1 - silliq(0, 0.5, t)); })) return false; S.kes = { j: null, s: 0 }; }
    if (S.hol!.uz) { const a = this.joy.find(x => x.akso)!, k0 = 1 / S.hol!.uz, k1 = 1 / a.akso!.uz; if (!await hr.yur('yol', this.vaqt(0.8), t => this.tekisla(a, ora(k0, k1, yumshoq(t))))) return false; }
    return true;
  }
  private async uch(j: Joy, kech: boolean): Promise<void> {
    const { S, sah, hr, joy } = this, nav = S.nav, shu = (): boolean => nav === S.nav; S.uchmoqda = true; this.el.qaytish.hidden = true; this.pardaKor();
    if (sah.ogirlik(1) > sah.ogirlik(0)) sah.almash(); const kalit = Renderlar.kalit(j.id, kech), bor = this.rend(j, kech), ozi = bor && sah.uy[0].kalit === kalit; if (sah.uy[1].kalit !== kalit) sah.bosat(1);
    // render parvoz davomida yuklanadi; kech qolsa, model ustida keyinroq ochiladi
    let yetdi = false; const yuk = !bor ? null : ozi ? sah.uy[0] : this.renderOch(1, j, kech, shu).then(u => { if (u && !j.kesim && !yetdi) u.kuch = 1; return u; });
    if (!await this.joydanChiq()) return;
    const A = this.joriy(), B: Hol = j.akso ? { ...aksoHol(j), uz: 0 } : joyHol(j), yonida = [...joy, ...S.izi].find(x => x.chiq && sahnaga(x.p).distanceTo(A.p) < 1.2); A.uz = 0; if (yonida) A.chiq = sahnaga(yonida.chiq!);
    const orin = this.orin(j), y = this.yoli(A, { ...B, tv: B.tv * orin.zum }, j), ox = this.markaz(B, j), eski = sah.uy[0], k0 = eski.kuch, yorit = this.yoritish(j, kech), T = this.vaqt(S.birinchi ? 3.4 : y.T); S.birinchi = false; S.sil = 0; S.u = S.v = 0;
    if (!await hr.yur('yol', T, t => { const s = silliq(0, 1, t); S.hol = y.at(t); S.q = { ...NOL, ox: ora(A.ox, ox + orin.ox * B.tv, s), oy: ora(A.oy, orin.oy * B.tv, s) }; yorit(silliq(0.05, 0.6, t)); if (!ozi) eski.kuch = k0 * (1 - silliq(0.55, 1, t)); })) return;
    S.hol = { ...B, chiq: undefined }; S.orin = orin; S.yaqin = 1; S.u = ox; this.qarash(); yetdi = true;
    // yetib kelish: bino kesiladi yoki perspektiva tekislanadi
    if (j.kesim) { S.kes = { j, s: 0 }; if (!await hr.yur('yol', this.vaqt(1.5), t => { S.kes.s = yumshoq(t); })) return; }
    if (j.akso) { const a = j.akso.uz; if (!await hr.yur('yol', this.vaqt(1.2), t => this.tekisla(j, ora(1 / a, 1 / (a * AKSO_UZOQ), yumshoq(t))))) return; }
    const u = await yuk; if (!shu()) return; if (u && u.kuch < 1 && !await this.ochil(u)) return;
    if (!ozi) { if (u) sah.almash(); else sah.bosat(0); sah.bosat(1); }
    S.uchmoqda = false; S.faol = [j.id]; S.render = !!u; this.qarash(); this.pardaKor(); this.oldindan(); void this.yetdi();
    if (!S.aytildi && !S.avto && YERDA.includes(j.id)) { S.aytildi = true; this.xabar(tr('Istalgan derazani bosing: undan koʻrinadigan manzara ochiladi'), 5000); }
  }
  /** Render ustiga ohista ochiladi */
  private ochil(u: { kuch: number }): Promise<boolean> { const k0 = u.kuch; return this.hr.yur('yol', this.vaqt(0.7), t => { u.kuch = ora(k0, 1, yumshoq(t)); }); }
  private async renderOch(n: 0 | 1, j: Joy, kech: boolean, shu: () => boolean) { const k = Renderlar.kalit(j.id, kech), t = await this.sah.rasm(k, () => this.ren.oqi(j.id, kech)); return t && shu() ? this.sah.uyala(n, j, k, t) : null; }
  /** Kunduzi va oqshom: joy oʻsha, yorugʻlik almashadi */
  private async kunAlmash(j: Joy, kech: boolean): Promise<void> {
    const { S, sah } = this, nav = S.nav, u = this.ren.bor(j.id, kech) ? await this.renderOch(1, j, kech, () => nav === S.nav) : null; if (nav !== S.nav) return; const t0 = S.tun, eski = sah.uy[0], k0 = eski.kuch;
    if (!await this.hr.yur('yol', this.vaqt(1.3), t => { const e = yumshoq(t); if (u) u.kuch = e; else eski.kuch = k0 * (1 - e); S.tun = ora(t0, +kech, e); })) return;
    if (u) sah.almash(); else sah.bosat(0); sah.bosat(1); S.render = !!u; this.pardaKor(); void this.yetdi();
  }
  /** Keyingi koʻrinishlar renderi oldindan ochib qoʻyiladi */
  private oldindan(): void { for (const [i, kech] of [[this.S.i + 1, false], [this.S.i + 2, false], [this.S.i, true]] as const) { const j = this.joy[i]; if (j && this.ren.bor(j.id, kech)) void this.sah.rasm(Renderlar.kalit(j.id, kech), () => this.ren.oqi(j.id, kech)); } }
  private keyingi(): void { if (this.S.d) return this.orqaga(); this.bor(this.S.i === this.joy.length - 1 ? 0 : this.S.i + 1); }

  /** Tayyor render bormi: faqat yoʻlakdagi koʻrinishlarda, bosib ochilgan derazada yoʻq */
  private rend(j: Joy, kech: boolean): boolean { return j !== this.S.d && this.ren.bor(j.id, kech); }

  /* ---------- deraza oldida: quyosh, soat, fasl ---------- */
  /** Koʻrinishdagi yorugʻlik: deraza oldida — tanlangan kun va soatdagi quyosh, qolganida odatiy */
  private yorug(j: Joy, kech: boolean): { nur: Vector3; gar: number; tun: number } {
    if (!j.oyna) return { nur: ODATIY, gar: 0, tun: +kech }; const { alt, az } = this.quyosh.joyi(this.S.fasl, this.S.vaqt), nur = nurga(alt, az); return { nur, gar: 1, tun: yoruglik(nur).tun };
  }
  /** Hozirgi yorugʻlikdan yangisiga ohista oʻtish: qaytargan funksiya 0…1 da chaqiriladi */
  private yoritish(j: Joy, kech: boolean): (e: number) => void {
    const { S } = this, a = { nur: S.nur.clone(), gar: S.gar, tun: S.tun };
    return e => { const b = this.yorug(j, kech), v = a.nur.clone().multiplyScalar(1 - e).addScaledVector(b.nur, e); S.nur = v.lengthSq() > 0.01 ? v.normalize() : b.nur.clone(); S.gar = ora(a.gar, b.gar, e); S.tun = ora(a.tun, b.tun, e); };
  }
  /** Yangi deraza: quyosh vaqti va qavatlar yangilanadi. Soatni foydalanuvchi tanlamagan boʻlsa — quyosh tushib turgan payt */
  private derazaQoy(o: Oyna): void {
    const { S, man, quyosh } = this; if (!S.qol) S.vaqt = quyosh.boshi(o, S.fasl); man.och(o, man.ustun.includes(o) ? man.ustun : this.der.ustun(o), S.fasl); man.vaqt(S.vaqt);
  }
  private soatga(d: number): void { this.S.vaqt = d; this.man.vaqt(d); this.yoritish(this.hozir, false)(1); this.hr.sora(); }
  private vaqtTanla(d: number): void { this.avtoYoq(); this.hr.toxta('kun', 'nur'); this.S.qol = true; this.soatga(d); this.modelga(); }
  private faslTanla(f: Fasl): void {
    const { S, hr } = this, j = this.hozir; if (f === S.fasl) return; this.avtoYoq(); hr.toxta('kun', 'nur'); S.fasl = f; this.derazaQoy(j.oyna!); this.modelga(); if (!S.uchmoqda) void hr.yur('nur', this.vaqt(0.7), (y => t => y(yumshoq(t)))(this.yoritish(j, false)));
  }
  /** Quyosh faqat modelda oʻzgaradi: render ochilib, model koʻrinadi */
  private modelga(): void { const { S, hr } = this, p0 = S.parda; if (S.render && p0 > 0 && !hr.bormi('parda')) void hr.yur('parda', this.vaqt(0.5), t => this.pardaQoy(ora(p0, 0, yumshoq(t)))); }
  /** Kun boʻyi: quyosh tongga qaytadi, botguncha yuradi, soʻng avvalgi soatga. Oxirigacha borsa — true */
  private async kunYur(guruh: 'kun' | 'ush', yurdi?: (t: number) => void): Promise<boolean> {
    const { S, hr, quyosh } = this, v0 = S.vaqt, [a, b] = quyosh.kun(S.fasl), dan = Math.max(quyosh.dan, a - 10), gacha = Math.min(quyosh.gacha, b + 25), yur = (T: number, x: number, y: number, e: (t: number) => number, f?: (t: number) => void): Promise<boolean> => hr.yur(guruh, T, t => { this.soatga(ora(x, y, e(t))); f?.(t); });
    if (!await yur(0.9, v0, dan, yumshoq) || !await yur(9, dan, gacha, t => t, yurdi)) return false; if (guruh === 'ush') { S.vaqt = v0; return true; } return yur(1.2, gacha, v0, yumshoq);
  }
  /** Bosib ochilgan derazada ▶: kun boshlanadi yoki toʻxtaydi */
  private async kunBos(): Promise<void> { const { S } = this; if (S.kun) return this.hr.toxta('kun'); if (S.uchmoqda || this.kam.matches) return; this.hr.toxta('nur'); S.kun = true; this.panel(); await this.kunYur('kun'); S.kun = false; this.panel(); }

  /* ---------- oʻzi yurishi ---------- */
  private async yetdi(): Promise<void> {
    const { S, joy } = this; if (!S.avto) return; const nav = S.nav, j = joy[S.i], kech = OQSHOM_AVTO.includes(j.id) || this.ren.bor(j.id, true), T = S.kech ? 4.4 : cheg(3 + j.matn.length * 0.034, 5, 8), u0 = S.u, l0 = S.sil;
    const yurdi = (t: number): void => { this.el.yolak.style.setProperty('--u', String(S.kech ? 0.6 + t * 0.4 : t * (kech ? 0.6 : 1))); };
    if (j.oyna && !S.render && !this.kam.matches) { if (await this.kunYur('ush', yurdi) && nav === S.nav && S.avto) this.bor(S.i + 1); return; }   // deraza oldida kun oʻtadi
    // tik ekranda kadr boʻylab ohista suriladi, yotiq ekranda kamera ozgina yonga siljiydi
    const chet = this.tikmi && !j.akso ? this.sah.kadr({ ...S.hol! }).ox * 0.82 * (u0 > 0 ? -1 : 1) : null, amp = this.kam.matches || j.akso ? 0 : j.yaqin * 0.045;
    if (!await this.hr.yur('ush', T, t => { yurdi(t); const e = (1 - Math.cos(Math.PI * t)) / 2; if (chet !== null && !this.kam.matches) { S.u = ora(u0, chet, e); this.qarash(); } else S.sil = ora(l0, l0 > amp / 2 ? 0 : amp, e); }) || nav !== S.nav || !S.avto) return;
    if (kech && !S.kech) this.bor(S.i, true); else if (S.i < joy.length - 1) this.bor(S.i + 1); else this.avtoYoq();
  }
  private avtoYoq(): void { if (!this.S.avto) return; this.S.avto = false; this.hr.toxta('ush'); this.panel(); }
  private avtoBos(): void { const { S } = this; if (S.d) return void this.kunBos(); if (S.avto) return this.avtoYoq(); S.avto = true; if (!S.uchmoqda && S.i === this.joy.length - 1) return this.bor(0); this.panel(); if (!S.uchmoqda) void this.yetdi(); }

  /* ---------- matn paneli ---------- */
  private panel(): void {
    const { S, joy, el, man } = this, j = this.hozir, n = joy.length, oxiri = S.i === n - 1, oqshom = OQSHOM.includes(j.id), oyna = !!j.oyna, d = !!S.d, yuradi = d ? S.kun : S.avto; el.sarlavha.textContent = yaxlit(j.nom); el.izoh.textContent = yaxlit(j.matn); el.izoh.hidden = !!j.akso; el.raqam.hidden = !j.akso;
    el.kun.hidden = !oqshom; el.ildiz.classList.toggle('oqshomli', oqshom); el.kunB.forEach((b, k) => b.setAttribute('aria-pressed', String(!!k === S.kech)));
    el.ildiz.classList.toggle('derazada', oyna); man.kunlik.hidden = !oyna; man.qavatlar.hidden = !oyna || man.ustun.length < 2; el.render.hidden = el.sanoq.hidden = d; el.avto.hidden = d && this.kam.matches;
    el.keyingiNom.textContent = d ? tr('Orqaga') : oxiri ? tr('Boshidan') : joy[S.i + 1].qisqa; el.keyingi.classList.toggle('oxiri', oxiri && !d); el.keyingi.classList.toggle('orqaga', d); el.oldingi.style.display = S.i && !d ? '' : 'none'; el.sanoq.textContent = `${S.i + 1} / ${n}`;
    el.avto.setAttribute('aria-pressed', String(yuradi)); el.avto.setAttribute('aria-label', yuradi ? tr('Toʻxtatish') : d ? tr('Quyoshni kun boʻyi koʻrsatish') : tr('Oʻzi yursin'));
    el.yolak.style.setProperty('--u', '0'); [...el.yolak.children].forEach((x, i) => { x.className = i < S.i ? 'otgan' : i === S.i ? 'joriy' + (S.avto ? ' avto' : '') : ''; x.setAttribute('aria-current', String(i === S.i)); });
    el.oynaNom.textContent = oqshom ? `${j.nom}, ${S.kech ? tr('oqshom') : tr('kunduzi')}` : j.nom; el.ol.hidden = !this.ren.bor(j.id, S.kech);
  }
  private xabar(m: string, ms = 3200): void { const x = this.el.xabar; x.textContent = m; x.hidden = false; clearTimeout(this.xabarT); this.xabarT = setTimeout(() => { x.hidden = true; }, ms); }
  private toliqChiz = (): void => { this.el.toliq.setAttribute('aria-label', document.fullscreenElement ? tr('Toʻliq ekrandan chiqish') : tr('Toʻliq ekran')); };

  /* ---------- sahna ustidagi nomlar: yuqoridan qaraganda pastdagi koʻrinishlar ---------- */
  private pinTuz(): void {
    const { joy, el, tosiq } = this, past = (j: Joy): boolean => !j.akso && j.p[2] < Math.min(45, tosiq.tepa + 12);
    this.pin = joy.flatMap((j, i) => { if (!past(j)) return []; const e = h('button', { type: 'button', class: 'tq-pin', tabindex: -1, onclick: () => this.bor(i) }, h('b', {}, j.qisqa)); el.pinlar.append(e); return [{ e, v: sahnaga(j.kesim ? j.t : [j.p[0], j.p[1], j.p[2] + 3.4]), eni: 0 }]; });
  }
  private pinlar(): void {
    const { S, sah, el } = this, j = this.hozir, yoq = S.uchmoqda || S.avto || !j || !(j.id === 'qush' || j.id === 'dron'); el.pinlar.classList.toggle('yoq', yoq);
    if (yoq) this.ustki = null; else if (!this.ustki) { const t = el.tuval.getBoundingClientRect(); this.ustki = [el.nom, el.amallar, el.yop, el.varaq, el.kun, el.reja, el.oyna].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => ({ x0: r.left - t.left - 6, x1: r.right - t.left + 6, y0: r.top - t.top - 6, y1: r.bottom - t.top + 6 })); }
    const band = [...this.ustki ?? []];
    for (const p of this.pin) {
      const c = yoq ? null : sah.ekranda(p.v); if (c) p.eni ||= p.e.offsetWidth; const w = p.eni / 2 + 3, q = c && { x0: c[0] - w, x1: c[0] + w, y0: c[1] - 53, y1: c[1] - 15 }, bor = !!q && q.x0 > 0 && q.x1 < sah.eni && q.y0 > 20 && q.y1 < sah.boyi && !band.some(b => tegadi(b, q));
      if (bor) band.push(q!); p.e.classList.toggle('bor', bor); p.e.tabIndex = bor ? 0 : -1; if (c) p.e.style.transform = `translate(${(c[0] - p.eni / 2).toFixed(1)}px, ${(c[1] - 50).toFixed(1)}px)`;
    }
  }

  /* ---------- suratga tegish: surish, yaqinlashtirish, parda ---------- */
  private imo(): void {
    const { S, sah, hr, el } = this, t = el.tuval, bar = new Map<number, { x: number; y: number }>(), chek = (e: PointerEvent): number => (e.pointerType === 'mouse' ? 6 : 10); let yurdi = 0, tez = 0, oxirgi = 0, kop = false;
    const siljit = (dx: number, dy: number): void => { const k = sah.kadr({ ...S.hol!, ...S.q }); S.u -= dx * 2 * k.hw / sah.eni; S.v += dy * 2 * k.hh / sah.boyi; this.qarash(); };
    const yaqin = (kop: number, x: number, y: number): void => { const z = cheg(S.yaqin * kop, 0.3, 1), olch = (y: number): ReturnType<TaqSahna['kadr']> => sah.kadr({ ...S.hol!, zum: S.orin.zum * y }), a = olch(S.yaqin), b = olch(z); if (z === S.yaqin) return; S.yaqin = z; S.u += (x / sah.eni * 2 - 1) * (a.hw - b.hw); S.v += (1 - y / sah.boyi * 2) * (a.hh - b.hh); this.qarash(); };
    t.addEventListener('pointerdown', e => { t.setPointerCapture(e.pointerId); bar.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (bar.size === 1) { yurdi = tez = 0; kop = false; hr.toxta('inersiya', 'qayt'); } else kop = true; });
    t.addEventListener('pointermove', e => {
      const p = bar.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') this.sichqonda(e.offsetX, e.offsetY); return; } const q = t.getBoundingClientRect(), l = [...bar.values()], d0 = l.length === 2 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0, dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; yurdi += Math.abs(dx) + Math.abs(dy);
      if (S.uchmoqda || yurdi < chek(e)) return; this.avtoYoq(); this.sichqon = null;
      if (l.length === 2) { yaqin(d0 / (Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) || 1), (l[0].x + l[1].x) / 2 - q.left, (l[0].y + l[1].y) / 2 - q.top); return; }
      t.classList.add('ushlangan'); siljit(dx, dy); const n = performance.now(); tez = ora(tez, dx / Math.max(8, n - oxirgi) * 16, 0.5); oxirgi = n;
    });
    const qoy = (e: PointerEvent): void => {
      if (!bar.delete(e.pointerId)) return; t.classList.remove('ushlangan');
      if (!bar.size && !S.uchmoqda && Math.abs(tez) > 2 && performance.now() - oxirgi < 60 && !this.kam.matches) { const v0 = tez; let u0 = 0; void hr.yur('inersiya', 0.7, u => { const s = 1 - (1 - u) ** 3; siljit(v0 * 14 * (s - u0), 0); u0 = s; }); }
    };
    t.addEventListener('pointerup', e => { const bosish = bar.size === 1 && !kop && yurdi < chek(e) && !S.uchmoqda; qoy(e); if (bosish) { const q = t.getBoundingClientRect(), o = this.derazaTop(e.clientX - q.left, e.clientY - q.top, e.pointerType !== 'mouse'); if (o) this.derazaga(o); } });
    t.addEventListener('pointercancel', qoy); t.addEventListener('pointerleave', () => { this.sichqon = null; this.korsat(); });
    t.addEventListener('wheel', e => { e.preventDefault(); if (S.uchmoqda) return; this.avtoYoq(); const q = t.getBoundingClientRect(); yaqin(Math.exp(cheg(e.deltaY, -120, 120) * 0.0016), e.clientX - q.left, e.clientY - q.top); }, { passive: false });
    const g = el.pardaQol; let ush = false; g.addEventListener('pointerdown', e => { ush = true; g.setPointerCapture(e.pointerId); this.avtoYoq(); if (S.parda >= 0.995) this.pardaQoy(0.94); });
    g.addEventListener('pointermove', e => { if (ush) { const q = t.getBoundingClientRect(); this.pardaQoy((e.clientX - q.left) / q.width); } }); for (const n of ['pointerup', 'pointercancel'] as const) g.addEventListener(n, () => { ush = false; });
    // tik telefonda reja avval kattalashadi, keyin joy tanlanadi
    el.reja.addEventListener('click', e => { if (this.tikmi && innerWidth < 700 && !el.reja.classList.contains('katta')) { e.stopPropagation(); el.reja.classList.add('katta'); } }, true);
    el.ildiz.addEventListener('pointerdown', e => { const n = e.target as Node; if (!el.oyna.hidden && !el.oyna.contains(n) && !el.render.contains(n)) this.oynaQoy(false); });
  }
  /** Ekrandagi nuqtada qaysi deraza bor. keng — barmoq uchun: ostida boʻlmasa, 24 pikselgacha atrofidan */
  private derazaTop(x: number, y: number, keng = false): Oyna | null {
    const top = (a: number, b: number): Oyna | null => { const n = this.sah.nur(a, b); return this.der.tanla(n.bosh, n.yon, n.kes); }; let o = top(x, y); if (o || !keng) return o;
    for (const r of [12, 24]) for (let k = 0; k < 8 && !o; k++) o = top(x + Math.cos(k * Math.PI / 4) * r, y + Math.sin(k * Math.PI / 4) * r); return o;
  }
  /** Sichqoncha turgan joy: ostidagi derazaning cheti belgilanadi. 3D sahna qayta chizilmaydi */
  private sichqon: [number, number] | null = null;
  private belgiKadr = 0;
  private sichqonda(x: number, y: number): void { this.sichqon = [x, y]; this.belgiKadr ||= requestAnimationFrame(() => { this.belgiKadr = 0; if (!this.yopildi) this.korsat(); }); }
  private korsat(): void {
    const { S, el, sah, sichqon: q } = this, o = q && !S.uchmoqda && !S.avto ? this.derazaTop(...q) : null, e = o && o.en / 2; let l: ([number, number] | null)[] = [];
    if (o) l = ([[-1, o.past], [1, o.past], [1, o.ust], [-1, o.ust]] as const).map(([k, z]) => sah.ekranda(new Vector3(o.p[0] - o.n[1] * e! * k + o.n[0] * 0.04, o.p[2] + z, -(o.p[1] + o.n[0] * e! * k + o.n[1] * 0.04)))); const bor = l.length > 0 && l.every(p => p);
    el.chet.setAttribute('points', bor ? l.map(p => p!.map(v => v.toFixed(1)).join(',')).join(' ') : ''); el.tuval.classList.toggle('derazali', bor);
  }
  /** 0 — faqat model, 1 — faqat render */
  private pardaQoy(v: number): void {
    const { S, el } = this; S.parda = v < 0.045 ? 0 : v > 0.955 ? 1 : v; el.parda.style.setProperty('--x', String(S.parda)); el.parda.classList.toggle('ong', S.parda === 1); el.parda.classList.toggle('chap', S.parda === 0);
    el.pardaQol.setAttribute('aria-valuenow', String(Math.round(S.parda * 100))); el.pardaQol.lastElementChild!.textContent = S.parda === 0 ? tr('Render') : tr('Model'); this.hr.sora();
  }
  /** Parda faqat render qoʻyilgan koʻrinishda. Yangi joyda render yana toʻliq ochiladi */
  private pardaKor(): void {
    const { S, el } = this; el.parda.hidden = S.uchmoqda || !S.render; if (!S.uchmoqda || S.parda === 1) return; const p0 = S.parda; void this.hr.yur('parda', this.vaqt(0.5), t => this.pardaQoy(t < 1 ? ora(p0, 0.95, yumshoq(t)) : 1));
  }

  /* ---------- muallif oynasi: render ---------- */
  private oynaQoy(ha: boolean): void { if (this.el.oyna.hidden === ha) { this.ustki = null; this.hr.sora(); } this.el.oyna.hidden = !ha; this.el.render.setAttribute('aria-expanded', String(ha)); if (ha) this.avtoYoq(); }
  private async kadrOl(): Promise<void> {
    const b = this.el.kadrOl, j = this.joy[this.S.i]; b.disabled = true;
    try { download(`${this.o.doc.name} - ${j.nom}.png`.replace(/[\\/:*?"<>|]+/g, ' '), await this.sah.toza(j), 'image/png', 'mr.png'); } catch (e) { console.error(e); this.xabar(tr('Kadr tayyorlanmadi, yana urinib koʻring')); } finally { b.disabled = false; }
  }
  private async renderQoy(fayl: Blob): Promise<void> {
    const { S, sah } = this, j = this.joy[S.i], kech = S.kech, k = Renderlar.kalit(j.id, kech); this.oynaQoy(false); let kesildi = false;
    try { ({ kesildi } = await this.ren.qoy(j.id, kech, fayl, innerWidth < 900 ? 2048 : 2560)); } catch (e) { this.xabar((e as DOMException)?.name === 'QuotaExceededError' ? tr('Brauzer xotirasida joy qolmagan, render saqlanmadi') : tr('Rasm ochilmadi. PNG, JPG yoki WebP rasm qoʻying')); return; }
    if (this.yopildi) return; sah.rasmUnut(k); this.panel(); const shu = (): boolean => !this.yopildi && this.hozir === j && S.kech === kech && !S.uchmoqda; if (!shu()) return;
    const u = await this.renderOch(1, j, kech, shu); if (!u) return; this.pardaQoy(1); this.orinla(); if (!await this.ochil(u) || !shu()) return;
    sah.almash(); sah.bosat(1); S.render = true; this.pardaKor(); this.hr.sora(); this.xabar(kesildi ? tr('Render qoʻyildi. Rasm nisbati 16:9 emas, chetlari kesildi') : tr('Render shu koʻrinishga qoʻyildi'));
  }
  private async renderOl(): Promise<void> {
    const { S, sah } = this, j = this.joy[S.i], kech = S.kech, u = sah.uy[0], k0 = u.kuch; this.oynaQoy(false); await this.ren.ol(j.id, kech).catch(() => {}); if (this.yopildi) return; this.panel(); if (S.uchmoqda || this.hozir !== j) return;
    S.render = false; this.pardaKor(); this.pardaQoy(1); this.orinla(); if (await this.hr.yur('yol', this.vaqt(0.5), t => { u.kuch = k0 * (1 - t); })) { sah.rasmUnut(Renderlar.kalit(j.id, kech)); this.hr.sora(); }
  }

  /* ---------- barcha koʻrinishlar ---------- */
  private hammasiOch(): void {
    const { S, joy, el } = this; this.avtoYoq(); el.hammasiIch.replaceChildren(); el.hammasi.hidden = false; const navbat: (() => void)[] = [];
    joy.forEach((j, i) => { for (const kech of this.ren.bor(j.id, true) ? [false, true] : [false]) {
      const joyi = h('i', {}), b = h('button', { type: 'button', 'aria-current': i === S.i && kech === S.kech, onclick: () => { this.hammasiYop(); this.bor(i, kech); } }, joyi, h('span', {}, kech ? `${j.nom}, ${tr('oqshom')}` : j.nom)); el.hammasiIch.append(b);
      if (this.ren.bor(j.id, kech)) void this.ren.oqi(j.id, kech).then(r => { if (!r) return; const u = URL.createObjectURL(r); joyi.replaceWith(h('img', { src: u, alt: '', onload: () => URL.revokeObjectURL(u) })); }); else navbat.push(() => joyi.replaceWith(this.sah.kichik(j, +kech)));
    } });
    const bitta = (): void => { if (this.yopildi || el.hammasi.hidden) return; navbat.shift()?.(); if (navbat.length) requestAnimationFrame(bitta); }; requestAnimationFrame(bitta); (el.hammasi.firstElementChild as HTMLElement).focus();
  }
  private hammasiYop(): void { this.el.hammasi.hidden = true; this.el.hammasiIch.replaceChildren(); this.el.sanoq.focus({ preventScroll: true }); }

  /* ---------- klaviatura: muharrir tugmalari ishlamaydi (Delete, Ctrl+Z, P …) ---------- */
  private tolov(): boolean { return !!document.querySelector('.kd'); }   // yuklab olish oynasi ochiq: tugmalar uniki
  private tugmaQoyildi = (e: KeyboardEvent): void => { if (!this.tolov()) e.stopPropagation(); };
  private tugma = (e: KeyboardEvent): void => {
    if (this.tolov()) return; e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return; const { S, el } = this, n = e.target as HTMLElement;
    if (n === el.pardaQol) { const v = { ArrowLeft: S.parda - 0.05, ArrowRight: S.parda + 0.05, Home: 0, End: 1 }[e.key]; if (v !== undefined) { e.preventDefault(); this.pardaQoy(v); return; } }
    if (e.key === 'Escape') { e.preventDefault(); if (!el.hammasi.hidden) this.hammasiYop(); else if (!el.oyna.hidden) this.oynaQoy(false); else if (el.reja.classList.contains('katta')) el.reja.classList.remove('katta'); else if (S.d) this.orqaga(); else this.yop(); return; }
    if (!this.reja || !el.hammasi.hidden || n instanceof HTMLInputElement) return;   // soat slayderida tugmalar uniki
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && this.hozir.oyna) { e.preventDefault(); const o = this.man.yonidagi(e.key === 'ArrowUp' ? 1 : -1); if (o) this.derazaga(o); return; }
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); if (S.i < this.joy.length - 1) this.bor(S.i + 1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); if (S.d) this.orqaga(); else this.bor(S.i - 1); } else if (e.key === ' ' && !n.closest('button')) { e.preventDefault(); this.avtoBos(); }
  };
}

/* ---------- loyiha oʻlchamlari ---------- */
const chegara = (hj: Hajm[]): [number, number, number, number] => { const l = hj.flatMap(b => b.r), x = l.map(p => p[0]), y = l.map(p => p[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; };
const markaz = (hj: Hajm[]): XY => { const [a, b, c, d] = chegara(hj); return [(a + b) / 2, (c + d) / 2]; };
const radius = (hj: Hajm[]): number => { const [a, b, c, d] = chegara(hj); return Math.hypot(b - a, d - c) / 2 + 20; };
/** Atrofdagi yer yuzalarining eng past sathi: cheksiz tekis yer shundan yuqoriga chiqmaydi */
const pastSath = (q: Qism[]): number[] => q.filter(x => x.atrof && x.yuza === 'tashqi').map(x => { x.geo.computeBoundingBox(); const b = x.geo.boundingBox!.clone(); if (x.joy) b.applyMatrix4(x.joy); return b.min.y; });
