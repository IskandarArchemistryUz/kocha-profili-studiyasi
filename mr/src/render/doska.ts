/**
 * Render — Taxta (22.12.2026): asos rasmlar va ulardan olingan natijalar daraxti.
 *   Taxta bir marta yaratiladi va yashab turadi: tugun qayta chizilmaydi, yangi joyiga prujina bilan suriladi, simlar u bilan birga yuradi.
 *   Yangi amal (tugmalar yelpigʻichi → tavsif → kutilayotgan rasm) daraxtda oʻz oʻrnini oladi: boshqa rasmni yopmaydi, atrofidagilar surilib joy beradi,
 *   bosilgan rasm esa ekranda qimirlamaydi (kamera birga suriladi).
 *   Bu fayl faqat koʻrinish: maʼlumot va amallar — main.ts da (Model va Ish).
 */
import { h, svgIcon } from '../ui/dom';
import { tr } from '../i18n';
import { Simlar, prujina, tinch, type Nuqta, type Sim } from '../ui/sim';

export interface Tugun { id: string; tur: 'base' | 'res' | 'vid'; ota: string; img: string; nom: string; izoh: string; title: string; nisbat?: number; raqam?: number; faol?: boolean }
/** Birinchi tugun — asos (ota = ''), qolganining otasi — asos yoki boshqa natija. Aka-ukalar tartibi — roʻyxat tartibi */
export interface Qator { id: string; tugun: Tugun[]; yorliq?: string }
export interface Qoshma { key: string; ota: string; tur: 'amal' | 'yozuv' | 'kutish'; el: HTMLElement; w: number; h: number; yana?: string[] }
export interface Model { qator: Qator[]; qoshma: Qoshma[]; tanlov: string; /** tanlangan rasm ostidagi qator (Sahnada, Asos qilish, Batafsil) */ bar: HTMLElement | null; faolQator: string; film: string[] | null; bosh: HTMLElement | null; ustki: HTMLElement[]; pastki: number }
export interface Ish { bos(id: string): void; ikki(id: string): void; port(id: string, ustida: string): void; boshJoy(): void; tortsaBoladi(): boolean }

export const BW = 260, RW = 220, RH = 124, CAP = 30, BAR = 36;
const GX = 92, GY = 22, QG = 44, P = 28;
export interface Joy { x: number; y: number; w: number; h: number; lang: number }   // lang — sim ulanadigan balandlik (yuqori chetdan)
type Cam = { cx: number; cy: number; k: number };
type Quti = [number, number, number, number];

const rasmH = (t: Tugun): number => (t.tur === 'base' ? Math.round(BW * Math.max(.42, Math.min(.72, t.nisbat || 9 / 16))) : RH);
/** Joylashuv: hosila — otasining oʻngida; ota birinchi bolasi bilan bir chiziqda, shuning uchun asosiy sim tekis chiqadi */
export function joyla(qator: Qator[], qoshma: Pick<Qoshma, 'key' | 'ota' | 'tur' | 'w' | 'h'>[], tanlov = ''): { joy: Map<string, Joy>; blok: Map<string, Quti>; quti: Quti } {
  interface B { items: [string, Joy][]; lang: number; h: number }
  const joy = new Map<string, Joy>(), blok = new Map<string, Quti>(); let y = 0, W = BW;
  const ustma = (kids: B[]): { items: [string, Joy][]; h: number } => { let oy = 0; const items: [string, Joy][] = []; for (const k of kids) { for (const [id, j] of k.items) items.push([id, { ...j, y: j.y + oy }]); oy += k.h + GY; } return { items, h: kids.length ? oy - GY : 0 }; };
  for (const q of qator) {
    const bor = new Set(q.tugun.map(t => t.id)), bola = new Map<string, Tugun[]>(), ildiz: Tugun[] = [];
    for (const t of q.tugun) { if (t.ota && bor.has(t.ota)) { if (!bola.has(t.ota)) bola.set(t.ota, []); bola.get(t.ota)!.push(t); } else ildiz.push(t); }
    const shox = (t: Tugun, x: number): B => {
      const w = t.tur === 'base' ? BW : RW, rh = rasmH(t), nx = x + w + GX;
      const kids: B[] = qoshma.filter(k => k.ota === t.id).map(k => { const lang = k.tur === 'kutish' ? RH / 2 : k.h / 2; return { items: [[k.key, { x: nx, y: 0, w: k.w, h: k.h, lang }]] as [string, Joy][], lang, h: k.tur === 'kutish' ? RH + CAP : k.h }; });
      for (const c of bola.get(t.id) ?? []) kids.push(shox(c, nx));
      const u = ustma(kids), lang = kids.length ? kids[0].lang : rh / 2, y0 = lang - rh / 2, up = Math.max(0, -y0);
      for (const i of u.items) i[1].y += up;
      return { items: [[t.id, { x, y: y0 + up, w, h: rh, lang: rh / 2 }], ...u.items], lang: lang + up, h: Math.max(u.h + up, y0 + up + rh + CAP + (t.id === tanlov ? BAR : 0)) };
    };
    const u = ustma(ildiz.map(t => shox(t, 0))), y0 = y + (q.yorliq ? 26 : 0); let x1 = 0;
    for (const [id, j] of u.items) { j.y += y0; joy.set(id, j); x1 = Math.max(x1, j.x + j.w); }
    blok.set(q.id, [0, y0, x1, y0 + u.h]); W = Math.max(W, x1); y = y0 + u.h + QG;
  }
  return { joy, blok, quti: [0, 0, W, Math.max(1, y - QG)] };
}

/** Film yigʻishda hamma rasm toʻrga teriladi: ekranga eng katta oʻlchamda sigʻadigan ustunlar soni bilan. natija — film yaratilayotganda oʻng tomonda uning oʻrni: tanlangan kadrlardan simlar shunga yigʻiladi */
export function panjara(ids: string[], W: number, H: number, natija = ''): { joy: Map<string, Joy>; blok: Map<string, Quti>; quti: Quti } {
  const n = ids.length, gx = 26, gy = 14, hh = RH + CAP, yon = natija ? GX + RW : 0; let ust = 1, eng = 0;
  for (let c = 1; c <= n; c++) { const s = Math.ceil(n / c), k = Math.min(1, (W - 2 * P) / (c * RW + (c - 1) * gx + yon), (H - 2 * P) / (s * hh + (s - 1) * gy)); if (k > eng + 1e-6) { eng = k; ust = c; } }
  const joy = new Map<string, Joy>(); ids.forEach((id, i) => joy.set(id, { x: (i % ust) * (RW + gx), y: Math.floor(i / ust) * (hh + gy), w: RW, h: RH, lang: RH / 2 }));
  const s = Math.ceil(n / ust), w = Math.max(1, ust * RW + (ust - 1) * gx), h = Math.max(1, s * hh + (s - 1) * gy);
  if (natija) joy.set(natija, { x: w + GX, y: (h - hh) / 2, w: RW, h: RH, lang: RH / 2 });
  return { joy, blok: new Map(), quti: [0, 0, w + yon, h] };
}

interface T { t: Tugun; el: HTMLElement; bt: HTMLButtonElement; img: HTMLImageElement; cp: HTMLElement; port: HTMLButtonElement; x: { x: number; v: number }; y: { x: number; v: number }; j: Joy }
interface Q { q: Qoshma; el: HTMLElement; ich: HTMLElement | null; x: { x: number; v: number }; y: { x: number; v: number }; j: Joy; qat: { el: HTMLElement; cy: number; s: { x: number; v: number }; kech: number }[]; chiq: boolean; nur: (() => void) | null }
const PLUS = '<path d="M12 5v14M5 12h14"/>', PLAY = '<path d="M8 5.5l10.5 6.5L8 18.5z"/>';

export class Doska {
  readonly el: HTMLElement; readonly sim: Simlar;
  private dunyo = h('div', { class: 'rs-world' }); private ustki = h('div', { class: 'rs-ustki' });
  private tg = new Map<string, T>(); private qs = new Map<string, Q>(); private yor = new Map<string, HTMLElement>();
  private cam: Cam = { cx: 0, cy: 0, k: 1 }; private uch: { dan: Cam; ga: Cam; t: number; dav: number } | null = null;
  private m: Model | null = null; private J = joyla([], []);
  private tushgan: { ota: string; x: number; y: number } | null = null;
  private moslandi = false; private ustida = ''; private surildi = false; private bosildi = { id: '', t: 0 }; private W = 0; private H = 0;

  constructor(private ish: Ish) {
    this.el = h('div', { class: 'rs-board', id: 'rsBoard' });
    this.sim = new Simlar(this.el, 'rs-wires');
    this.el.append(this.sim.past, this.sim.svg, this.dunyo, this.sim.ust, this.ustki);
    this.sim.oldin = dt => this.qadam(dt);
    new ResizeObserver(() => { const w = this.el.clientWidth, H = this.el.clientHeight; if (!w || !H || (w === this.W && H === this.H)) return; const birinchi = !this.W; this.W = w; this.H = H; if (birinchi || !this.moslandi) this.ochilish(); else if (this.m?.film) { this.sync(this.m); this.sigdirish(true); } else this.joylash(); }).observe(this.el);
    this.boshqaruv();
  }

  /* ——— maʼlumot → tugunlar, simlar ——— */
  sync(m: Model, langar = ''): void {
    const film0 = !!this.m?.film, birinchi = !this.tg.size, almashdi = !birinchi && film0 !== !!m.film; this.m = m;
    this.ustki.replaceChildren(...m.ustki, ...(m.bosh ? [m.bosh] : [])); if (m.pastki) m.pastki = this.ustki.querySelector<HTMLElement>('.rs-film')?.offsetHeight || m.pastki;
    const kut = m.film ? m.qoshma.find(q => q.tur === 'kutish')?.key ?? '' : '', kutdi = !!kut && !this.qs.has(kut);
    const eski = this.J, J = this.J = m.film ? panjara(m.qator.flatMap(q => q.tugun.map(t => t.id)), this.W, this.H - m.pastki, kut) : joyla(m.qator, m.qoshma, m.bar ? m.tanlov : ''), tez = tinch();
    if (almashdi) langar = '';
    // langar: bosilgan rasm ekranda qimirlamasin — hamma tugun va kamera birga suriladi, qolgani oʻz joyiga oqadi
    const l0 = eski.joy.get(langar), l1 = J.joy.get(langar);
    if (l0 && l1 && (l0.x !== l1.x || l0.y !== l1.y)) {
      const dx = l1.x - l0.x, dy = l1.y - l0.y;
      for (const o of [...this.tg.values(), ...this.qs.values()]) { o.x.x += dx; o.y.x += dy; }
      for (const c of [this.cam, this.uch?.dan, this.uch?.ga]) if (c) { c.cx += dx; c.cy += dy; }
      if (this.tushgan) { this.tushgan.x += dx; this.tushgan.y += dy; }
    }
    const tartib: HTMLElement[] = [], bor = new Set<string>(), sims: Sim[] = [], yangilar: string[] = [];
    m.qator.forEach((q, qi) => q.tugun.forEach((t, i) => {
      const j = J.joy.get(t.id)!; bor.add(t.id);
      let o = this.tg.get(t.id);
      if (!o) { o = this.tugun(t, j); this.tg.set(t.id, o); if (!birinchi) yangilar.push(t.id); }
      o.j = j; if (tez || birinchi) { o.x = { x: j.x, v: 0 }; o.y = { x: j.y, v: 0 }; }
      this.yangila(o, t, m); tartib.push(o.el);
      if (t.ota && !m.film) sims.push({ id: t.id, a: [0, 0], b: [0, 0], cls: this.J.joy.has(t.ota) && t.ota !== q.tugun[0].id ? 'd' : '', kech: birinchi ? this.kech(q, i, qi) : 0 });
    }));
    for (const [id, o] of this.tg) if (!bor.has(id)) { this.tg.delete(id); this.ket(o.el); }
    // qoʻshmalar: amal yelpigʻichi, tavsif, kutilayotgan rasm
    const kalit = new Set(m.qoshma.map(q => q.key));
    for (const [k, q] of this.qs) if (!kalit.has(k)) this.qoshmaOl(k, q, yangilar.length > 0 && q.q.tur === 'kutish');
    for (const k of m.qoshma) { const j = J.joy.get(k.key); if (!j) continue; this.qoshma(k, j); tartib.push(this.qs.get(k.key)!.el); }
    tartib.forEach((el, i) => { if (this.dunyo.children[i] !== el) this.dunyo.insertBefore(el, this.dunyo.children[i] ?? null); });
    // qator yorliqlari («Boshqa natijalar»)
    for (const q of m.qator) { const e = this.yor.get(q.id); if (!q.yorliq) { e?.remove(); this.yor.delete(q.id); continue; } const b = J.blok.get(q.id)!, x = e ?? h('span', { class: 'rs-rowlbl' }); x.textContent = q.yorliq; x.style.translate = `0 ${b[1] - 26}px`; if (!e) { this.yor.set(q.id, x); this.dunyo.append(x); } }
    for (const [id, e] of this.yor) if (!m.qator.some(q => q.id === id)) { e.remove(); this.yor.delete(id); }
    this.el.classList.toggle('filming', !!m.film); this.el.classList.toggle('amalda', m.qoshma.some(q => q.tur !== 'kutish'));
    this.foiz();
    this.simUch(sims); this.sim.set(sims, birinchi && !this.W);
    if (this.W && !this.moslandi && this.tg.size) this.ochilish(); else this.joylash();
    if ((almashdi || kutdi) && this.W) this.ga(m.film ? this.sigdir(J.quti, .2) : this.boshKor());
    this.yorit(this.ustida);
    for (const id of yangilar) this.keldi(id);
    this.sim.uygot();
  }
  private kech(q: Qator, i: number, qi: number): number { let d = 0, id = q.tugun[i].ota; while (id) { d++; id = q.tugun.find(t => t.id === id)?.ota ?? ''; } return Math.max(0, d - 1) * 230 + Math.min(6, qi) * 70 + 160; }

  private tugun(t: Tugun, j: Joy): T {
    const img = h('img', { alt: '', draggable: 'false', decoding: 'async' }) as HTMLImageElement, cp = h('span', { class: 'cp' });
    const bt = h('button', { type: 'button', 'data-node': t.id, onclick: () => { if (this.surildi) return; this.bosildi = { id: t.id, t: performance.now() }; this.ish.bos(t.id); } }, h('span', { class: 'im' }, img), cp) as HTMLButtonElement;
    const port = h('button', { type: 'button', class: 'rs-port', 'data-port': t.id, title: tr('Tortib yoki bosib — yangi amal: render, animatsiya…'), 'aria-label': tr('Yangi amal qoʻshish'), onclick: (e: MouseEvent) => { if (!e.detail) this.ish.port(t.id, ''); } }, svgIcon(PLUS)) as HTMLButtonElement;
    const el = h('div', { class: 'rs-tg', onpointerenter: () => this.ustiga(t.id), onpointerleave: () => this.ustiga('') }, bt, port);
    return { t, el, bt, img, cp, port, x: { x: j.x, v: 0 }, y: { x: j.y, v: 0 }, j };
  }
  private yangila(o: T, t: Tugun, m: Model): void {
    const eski = o.t; o.t = t;
    o.bt.className = `rs-node ${t.tur === 'base' ? 'base' : t.tur === 'vid' ? 'res vid' : 'res'}${(m.film ? t.raqam : t.faol || t.id === m.tanlov) ? ' on' : ''}`; o.bt.title = t.title;
    if (o.img.getAttribute('src') !== t.img) o.img.src = t.img;
    const w = `${o.j.w}px`, rh = `${o.j.h}px`; if (o.el.style.width !== w) o.el.style.width = w; if (o.el.style.getPropertyValue('--rh') !== rh) o.el.style.setProperty('--rh', rh);
    if (!o.cp.childNodes.length || eski.nom !== t.nom || eski.izoh !== t.izoh) o.cp.replaceChildren(h('b', {}, t.nom), h('span', {}, t.izoh));
    const im = o.bt.firstElementChild!; if (t.tur === 'vid' && !im.querySelector('.pl')) im.append(h('i', { class: 'pl' }, svgIcon(PLAY)));
    const br = o.el.querySelector('.rs-nbar'), bq = t.id === m.tanlov ? m.bar : null; if (br !== bq) { if (br) br.remove(); if (bq) o.el.append(bq); }
    const n = o.el.querySelector('.rs-fnum'); if (t.raqam) { if (n) n.textContent = String(t.raqam); else o.el.append(h('span', { class: 'rs-fnum' }, String(t.raqam))); } else n?.remove();
    if (m.film) o.port.remove(); else if (!o.port.isConnected) o.bt.after(o.port);
    o.port.classList.toggle('on', m.qoshma.some(q => q.ota === t.id));
  }
  private ket(el: HTMLElement): void { if (tinch()) { el.remove(); return; } el.style.pointerEvents = 'none'; el.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); el.animate([{ opacity: 1 }, { opacity: 0, scale: '.94' }], { duration: 180, easing: 'ease-in', fill: 'forwards' }).onfinish = () => el.remove(); }
  /** Yangi natija: sim ulangan joydan halqa tarqaladi, rasm oʻsha tomondan ochiladi */
  private keldi(id: string): void {
    const o = this.tg.get(id); if (!o || tinch()) return;
    o.el.classList.add('ochil'); setTimeout(() => o.el.classList.remove('ochil'), 1100);
    const [x, y] = this.ekran(o.x.x, o.y.x + o.j.lang); this.sim.halqa(x, y); if (o.t.ota) this.sim.chert(id);
  }

  private qoshma(k: Qoshma, j: Joy): void {
    let o = this.qs.get(k.key); const yangi = !o;
    if (!o) {
      const p = this.portJoy(k.ota) ?? [j.x, j.y + j.lang], t = this.tushgan?.ota === k.ota ? this.tushgan : null, x0 = t ? t.x : p[0] + 26, y0 = (t ? t.y : p[1]) - j.lang;
      o = { q: k, el: h('div', { class: 'rs-qosh' }), ich: null, x: { x: x0, v: 0 }, y: { x: y0, v: 0 }, j, qat: [], chiq: false, nur: null }; this.qs.set(k.key, o); if (t) this.tushgan = null;
    }
    const turi = o.q.tur, was = o.ich; o.q = k; o.j = j;
    o.el.style.width = `${j.w}px`; o.el.style.height = `${k.tur === 'kutish' ? RH : j.h}px`; o.el.dataset.tur = k.tur;
    if (was !== k.el) {
      const ta = was?.querySelector('textarea'), fok = !!ta && document.activeElement === ta, s = ta ? [ta.selectionStart, ta.selectionEnd] as const : null;
      if (was) was.replaceWith(k.el); else o.el.append(k.el); o.ich = k.el;
      const tb = k.el.querySelector('textarea'); if (fok && tb && s) { tb.focus({ preventScroll: true }); tb.setSelectionRange(s[0], s[1]); }
      const qs = [...k.el.querySelectorAll<HTMLElement>('[data-sim]')], s0 = !yangi && turi === k.tur ? o.qat : [];
      o.qat = k.tur === 'amal' ? qs.map((el, i) => ({ el, cy: 0, s: s0[i]?.s ?? { x: tinch() ? 1 : 0, v: 0 }, kech: s0[i] ? 0 : .03 * i })) : [];
      qs.forEach((el, i) => { el.onpointerenter = () => this.qatorUstida(o!, i); el.onpointerleave = () => this.yorit(this.ustida); });
      if (!yangi && turi !== k.tur) k.el.classList.add('kir');
    }
    if (tinch()) { o.x.x = j.x; o.y.x = j.y; }
    if (k.tur === 'kutish') { if (!o.nur) { const q = o, yon = (k.yana ?? []).map(y => this.sim.nur([`${k.key}+${y}`], { davom: true })), asosiy = this.sim.nur([...this.avlod(k.ota), k.key], { davom: true, ramka: () => { const [x, y] = this.ekran(q.x.x, q.y.x), z = this.cam.k; const e = q.ich?.querySelector<HTMLElement>('.rs-bur'); return { x, y, w: q.j.w * z, h: RH * z, r: 12 * z, kes: e ? [e.offsetWidth * z, e.offsetHeight * z] : null }; } }); o.nur = () => { asosiy(); for (const f of yon) f(); }; } }
    else { o.nur?.(); o.nur = null; }
  }
  private qoshmaOl(key: string, q: Q, darhol: boolean): void {
    q.nur?.(); q.nur = null; this.qs.delete(key);
    if (darhol || tinch()) { q.el.remove(); return; }
    this.ket(q.el);
  }
  private qatorUstida(q: Q, i: number): void { const id = `${q.q.key}/${i}`; this.sim.yorit([...this.avlod(q.q.ota), id]); this.sim.nur([id]); }

  /* ——— geometriya ——— */
  private ekran(x: number, y: number): [number, number] { const c = this.cam; return [(x - c.cx) * c.k + this.W / 2, (y - c.cy) * c.k + this.H / 2]; }
  private dunyoda(cx: number, cy: number): [number, number] { const r = this.el.getBoundingClientRect(), c = this.cam; return [(cx - r.left - this.W / 2) / c.k + c.cx, (cy - r.top - this.H / 2) / c.k + c.cy]; }
  private portJoy(id: string): [number, number] | null { const o = this.tg.get(id); return o ? [o.x.x + o.j.w, o.y.x + o.j.lang] : null; }
  /** Asosdan shu tugungacha boʻlgan simlar */
  private avlod(id: string): string[] { const r: string[] = []; for (let o = this.tg.get(id); o && o.t.ota && r.length < 40; o = this.tg.get(o.t.ota)) r.unshift(o.t.id); return r; }
  /** Simlar roʻyxatiga qoʻshmalarnikini qoʻshadi va uchlarini hisoblaydi */
  private simUch(list: Sim[]): void {
    for (const [k, q] of this.qs) {
      if (q.qat.length) q.qat.forEach((_, i) => list.push({ id: `${k}/${i}`, a: [0, 0], b: [0, 0], cls: 'nw' })); else list.push({ id: k, a: [0, 0], b: [0, 0], cls: 'nw' });
      for (const y of q.q.yana ?? []) if (this.tg.has(y)) list.push({ id: `${k}+${y}`, a: [0, 0], b: [0, 0], cls: 'nw' });
    }
    for (const s of list) { const u = this.uchlar(s.id); if (u) { s.a = u[0]; s.b = u[1]; } }
  }
  private uchlar(id: string): [Nuqta, Nuqta] | null {
    const o = this.tg.get(id); if (o) { const p = this.portJoy(o.t.ota); return p ? [this.ekran(...p), this.ekran(o.x.x, o.y.x + o.j.lang)] : null; }
    const m = /^(.*?)(?:\/(\d+)|\+(.+))?$/.exec(id), q = m && this.qs.get(m[1]); if (!q) return null;
    const p = this.portJoy(m[3] || q.q.ota); if (!p) return null;
    if (m[2] != null) { const r = q.qat[+m[2]]; if (!r) return null; return [this.ekran(...p), this.ekran(q.x.x - 2, q.y.x + r.cy + (q.j.h / 2 - r.cy) * (1 - r.s.x))]; }
    return [this.ekran(...p), this.ekran(q.x.x, q.y.x + q.j.lang)];
  }

  /* ——— harakat ——— */
  private qadam(dt: number): boolean {
    let har = false;
    for (const o of this.tg.values()) { har = prujina(o.x, o.j.x, 190, 25, dt) || har; har = prujina(o.y, o.j.y, 190, 25, dt) || har; }
    for (const q of this.qs.values()) {
      har = prujina(q.x, q.j.x, 170, 19, dt) || har; har = prujina(q.y, q.j.y, 170, 19, dt) || har;
      for (const r of q.qat) { if (r.kech > 0) { r.kech -= dt; har = true; continue; } har = prujina(r.s, 1, 210, 17, dt, .004) || har; }
    }
    const u = this.uch; if (u) { u.t += dt * 1000; const t = Math.min(1, u.t / u.dav), e = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, k = Math.exp(Math.log(u.dan.k) + (Math.log(u.ga.k) - Math.log(u.dan.k)) * e); this.cam = { cx: u.dan.cx + (u.ga.cx - u.dan.cx) * e, cy: u.dan.cy + (u.ga.cy - u.dan.cy) * e, k }; if (t >= 1) this.uch = null; har = true; }
    this.joylash(); return har;
  }
  private joylash(): void {
    if (!this.W) return; const c = this.cam, [ox, oy] = this.ekran(0, 0);
    this.dunyo.style.transform = `translate(${ox.toFixed(2)}px,${oy.toFixed(2)}px) scale(${c.k.toFixed(4)})`;
    this.dunyo.style.setProperty('--pk', String(Math.max(1, Math.min(2.4, 1 / c.k)).toFixed(3)));
    let q = 22 * c.k; while (q < 15) q *= 2; this.el.style.setProperty('--tq', `${q}px`); this.el.style.setProperty('--tx', `${ox % q}px`); this.el.style.setProperty('--ty', `${oy % q}px`);
    this.sim.tor = { x: ox % q + q / 2, y: oy % q + q / 2, q };
    for (const o of this.tg.values()) o.el.style.translate = `${o.x.x.toFixed(2)}px ${o.y.x.toFixed(2)}px`;
    for (const o of this.qs.values()) {
      o.el.style.translate = `${o.x.x.toFixed(2)}px ${o.y.x.toFixed(2)}px`;
      for (const r of o.qat) { if (!r.cy) r.cy = r.el.offsetTop + r.el.offsetHeight / 2; const s = r.s.x; r.el.style.translate = s === 1 ? '' : `${(-14 * (1 - s)).toFixed(1)}px ${((o.j.h / 2 - r.cy) * (1 - s)).toFixed(1)}px`; r.el.style.opacity = s >= 1 ? '' : Math.max(0, s).toFixed(3); }
    }
    for (const id of this.simIds()) { const u = this.uchlar(id); if (u) this.sim.joy(id, u[0], u[1]); }
    this.foiz();
  }
  private *simIds(): Iterable<string> {
    if (!this.m?.film) for (const o of this.tg.values()) if (o.t.ota) yield o.t.id;
    for (const [k, q] of this.qs) { if (q.qat.length) for (let i = 0; i < q.qat.length; i++) yield `${k}/${i}`; else yield k; for (const y of q.q.yana ?? []) yield `${k}+${y}`; }
  }
  private foiz(): void { const p = this.ustki.querySelector('.rs-zoom .n'); const t = `${Math.round(this.cam.k * 100)} %`; if (p && p.textContent !== t) p.textContent = t; }

  /* ——— kamera ——— */
  private ga(c: Cam, tez = false): void { if (tez || tinch()) { this.cam = c; this.uch = null; this.joylash(); } else { const d = Math.hypot(c.cx - this.cam.cx, c.cy - this.cam.cy) * c.k + Math.abs(Math.log(c.k / this.cam.k)) * 400; if (d < 1) return; this.uch = { dan: { ...this.cam }, ga: c, t: 0, dav: Math.min(620, 260 + d * .6) }; } this.sim.uygot(); }
  private sigdir(b: Quti, kMin: number, kMax = 1): Cam {
    const H = this.H - (this.m?.pastki ?? 0), k = Math.max(kMin, Math.min(kMax, (this.W - 2 * P) / (b[2] - b[0]), (H - 2 * P) / (b[3] - b[1])));
    const w = (this.W - 2 * P) / k, hh = (H - 2 * P) / k, dy = (this.m?.pastki ?? 0) / 2 / k;
    return { k, cx: b[2] - b[0] > w ? b[0] + w / 2 : (b[0] + b[2]) / 2, cy: (b[3] - b[1] > hh ? b[1] + hh / 2 : (b[1] + b[3]) / 2) + dy };
  }
  /** Butun taxta sigʻadigan qilib */
  sigdirish(tez = false): void { if (this.tg.size) this.ga(this.sigdir(this.J.quti, .2), tez); }
  /** Ochilganda: hammasi oʻqiladigan boʻlib sigʻsa — hammasi, aks holda faol asos daraxti */
  private ochilish(): void {
    if (!this.W || !this.tg.size || !this.m) return; this.moslandi = true;
    this.ga(this.boshKor(), true); this.kirish();
  }
  private boshKor(): Cam { const hamma = this.sigdir(this.J.quti, .2), b = this.J.blok.get(this.m!.faolQator); return hamma.k >= .72 || !b ? hamma : this.sigdir(b, .72); }
  /** Ochilish harakati: rasmlar asosdan boshlab chiqadi, sim yetib borgan rasm koʻrinadi */
  kirish(): void {
    if (tinch() || !this.m) return;
    this.m.qator.forEach((q, qi) => q.tugun.forEach((t, i) => {
      const o = this.tg.get(t.id); if (!o) return; const k = t.ota ? this.kech(q, i, qi) + 200 : Math.min(6, qi) * 70;
      if (t.ota) this.sim.qayta(t.id, k - 200);
      o.el.animate([{ opacity: 0, scale: '.95' }, { opacity: 1, scale: '1' }], { duration: 360, delay: k, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    }));
  }
  /** Yangi oʻrin koʻrinsin: kerak boʻlsa yaqinlashadi va eng kam suriladi; bosilgan rasm joyida qoladi */
  korsat(ids: string[], kMin = .92): void {
    const j = ids.map(i => this.J.joy.get(i)).filter((x): x is Joy => !!x); if (!j.length || !this.W) return;
    const b: Quti = [Math.min(...j.map(q => q.x)), Math.min(...j.map(q => q.y)), Math.max(...j.map(q => q.x + q.w)), Math.max(...j.map(q => q.y + q.h + (q.lang === q.h / 2 && q.w === RW ? CAP : 0)))];
    const c = { ...(this.uch?.ga ?? this.cam) }, H = this.H - (this.m?.pastki ?? 0), k = Math.min(Math.max(c.k, kMin), Math.max(.5, Math.min((this.W - 2 * P) / (b[2] - b[0]), (H - 2 * P) / (b[3] - b[1]))));
    const px = j[0].x + j[0].w, py = j[0].y + j[0].lang; let cx = px - (px - c.cx) * c.k / k, cy = py - (py - c.cy) * c.k / k;
    const w = (this.W / 2 - P) / k, u = (this.H / 2 - P) / k, d = (H - this.H / 2 - P) / k;
    if (b[2] > cx + w) cx = b[2] - w; if (b[0] < cx - w) cx = b[0] + w; if (b[3] > cy + d) cy = b[3] - d; if (b[1] < cy - u) cy = b[1] + u;
    this.ga({ cx, cy, k });
  }
  masshtab(f: number, x = this.W / 2, y = this.H / 2): void {
    const c = this.uch ? this.uch.ga : this.cam, k = Math.max(.2, Math.min(2.5, c.k * f)), wx = (x - this.W / 2) / c.k + c.cx, wy = (y - this.H / 2) / c.k + c.cy;
    this.uch = null; this.cam = { k, cx: wx - (x - this.W / 2) / k, cy: wy - (y - this.H / 2) / k }; this.joylash(); this.sim.uygot(true);
  }
  /** Rasm ekranda qayerda (Sahnaga uchib oʻtish uchun) */
  rasmRect(id: string): DOMRect | null { const o = this.tg.get(id); return o?.el.isConnected ? o.img.getBoundingClientRect() : null; }
  rasmEl(id: string): HTMLElement | null { return this.tg.get(id)?.img ?? null; }

  /* ——— yoritish ——— */
  /** Asosdan tanlangan rasmgacha boʻlgan yoʻl, ochiq karta yoki kutilayotgan natija boʻlsa — unga ham */
  private yorit(id: string): void { const t = id || this.m?.tanlov || '', y = this.avlod(t); for (const [k, q] of this.qs) if (q.q.tur !== 'amal' && (q.q.ota === t || !id)) { y.push(k, ...(q.q.yana ?? []).map(z => `${k}+${z}`)); if (q.q.ota !== t) y.push(...this.avlod(q.q.ota)); } this.sim.yorit(y); }
  private ustiga(id: string): void { if (this.ustida === id) return; this.ustida = id; this.yorit(id); if (id && !this.surish && !this.sim_) { const y = this.avlod(id); if (y.length) this.sim.nur(y); } }

  /* ——— sichqoncha ——— */
  private surish: { x: number; y: number; cx: number; cy: number; yur: boolean; bosh: boolean } | null = null;
  private sim_: { id: string; x: number; y: number; yur: boolean; ustida: string } | null = null;
  private boshqaruv(): void {
    const el = this.el;
    /* 23.12 planshet: ikki barmoq — yaqinlashtirish va surish, barmoqlar ostidagi nuqta joyida qoladi. Tutish bosqichida, bitta barmoq amallaridan oldin */
    const B = new Map<number, [number, number]>(); let ik: { d: number; x: number; y: number } | null = null;
    const ikkita = (): { d: number; x: number; y: number } => { const [a, b] = [...B.values()], r = el.getBoundingClientRect(); return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2 - r.left, y: (a[1] + b[1]) / 2 - r.top }; };
    el.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || (e.target as HTMLElement).closest('.rs-ustki>*')) return; B.set(e.pointerId, [e.clientX, e.clientY]); if (B.size !== 2) return; this.surish = null; if (this.sim_) { this.sim_ = null; this.sim.tortTugat(true); el.classList.remove('wiring'); } this.surildi = true; ik = ikkita(); }, true);
    el.addEventListener('pointermove', e => { if (!B.has(e.pointerId)) return; B.set(e.pointerId, [e.clientX, e.clientY]); if (!ik || B.size !== 2) return; e.stopImmediatePropagation(); const n = ikkita(); this.masshtab(n.d / ik.d, ik.x, ik.y); this.cam = { ...this.cam, cx: this.cam.cx - (n.x - ik.x) / this.cam.k, cy: this.cam.cy - (n.y - ik.y) / this.cam.k }; this.joylash(); this.sim.uygot(true); ik = n; }, true);
    for (const t of ['pointerup', 'pointercancel'] as const) window.addEventListener(t, e => { B.delete((e as PointerEvent).pointerId); if (B.size < 2) ik = null; }, true);
    el.onpointerdown = e => {
      if (ik) return;
      if (e.button > 1) return; const t = e.target as HTMLElement, p = t.closest<HTMLElement>('.rs-port'); this.surildi = false;
      if (p && e.button === 0) {
        if (!this.ish.tortsaBoladi()) return; e.preventDefault(); const id = p.dataset.port!, j = this.portJoy(id); if (!j) return;
        this.sim_ = { id, x: e.clientX, y: e.clientY, yur: false, ustida: '' }; el.setPointerCapture(e.pointerId); el.classList.add('wiring'); const a = this.ekran(...j); this.sim.tort(a, a); return;
      }
      if (t.closest('.rs-ustki>*,.rs-qosh,.rs-nbar')) return;
      this.surish = { x: e.clientX, y: e.clientY, cx: this.cam.cx, cy: this.cam.cy, yur: false, bosh: !t.closest('.rs-node') };
    };
    el.onpointermove = e => {
      const s = this.sim_; if (s) {
        if (!s.yur && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 6) s.yur = true;
        const n = s.yur ? this.ostida(e.clientX, e.clientY, s.id) : ''; if (n !== s.ustida) { this.tg.get(s.ustida)?.el.classList.remove('nishon'); this.tg.get(n)?.el.classList.add('nishon'); s.ustida = n; }
        const o = this.tg.get(n), r = el.getBoundingClientRect(); this.sim.tortSur(o ? this.ekran(o.x.x, o.y.x + o.j.lang) : [e.clientX - r.left, e.clientY - r.top]); return;
      }
      const d = this.surish; if (!d) return;
      if (!d.yur) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return; d.yur = true; this.surildi = true; this.uch = null; d.cx = this.cam.cx; d.cy = this.cam.cy; d.x = e.clientX; d.y = e.clientY; el.setPointerCapture(e.pointerId); el.classList.add('drag'); }
      this.cam = { ...this.cam, cx: d.cx - (e.clientX - d.x) / this.cam.k, cy: d.cy - (e.clientY - d.y) / this.cam.k }; this.joylash(); this.sim.uygot(true);
    };
    el.onpointerup = el.onpointercancel = e => {
      const s = this.sim_; if (s) {
        this.sim_ = null; el.classList.remove('wiring'); this.tg.get(s.ustida)?.el.classList.remove('nishon');
        if (e.type !== 'pointerup') { this.sim.tortTugat(true); return; }
        this.sim.tortTugat(); if (s.yur) { const [x, y] = this.dunyoda(e.clientX, e.clientY); this.tushgan = { ota: s.id, x, y }; const r = el.getBoundingClientRect(); this.sim.halqa(e.clientX - r.left, e.clientY - r.top, 120); }
        this.ish.port(s.id, s.ustida); this.tushgan = null; return;
      }
      const d = this.surish; this.surish = null; el.classList.remove('drag');
      if (d && !d.yur && d.bosh && e.type === 'pointerup') this.ish.boshJoy();
    };
    // klaviatura: ekrandan tashqaridagi tugmaga oʻtilsa, kamera oʻsha yerga boradi
    el.addEventListener('focusin', e => { const t = e.target as HTMLElement; if (!t.matches(':focus-visible')) return; const x = t.closest('.rs-tg') ? [...this.tg].find(([, o]) => o.el.contains(t))?.[0] : [...this.qs].find(([, o]) => o.el.contains(t))?.[0]; if (x) this.korsat([x], Math.min(1, this.cam.k)); });
    // ikki marta bosish: birinchi bosishda rasm surilib ketgan boʻlishi mumkin — oxirgi bosilgan rasm hisobga olinadi
    el.addEventListener('dblclick', e => { if ((e.target as HTMLElement).closest('.rs-ustki>*,.rs-qosh,.rs-port,.rs-nbar')) return; if (performance.now() - this.bosildi.t < 700) this.ish.ikki(this.bosildi.id); });
    el.addEventListener('wheel', e => { if ((e.target as HTMLElement).closest('.rs-ustki>*')) return; e.preventDefault(); const r = el.getBoundingClientRect(); this.masshtab(Math.exp(-Math.max(-240, Math.min(240, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY)) * (e.ctrlKey ? .01 : .0015)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  }
  /** Sim ustiga olib kelingan boshqa rasm (videodan tashqari) */
  private ostida(x: number, y: number, dan: string): string {
    const [wx, wy] = this.dunyoda(x, y);
    for (const o of this.tg.values()) if (o.t.id !== dan && o.t.tur !== 'vid' && wx > o.x.x - 14 && wx < o.x.x + o.j.w && wy > o.y.x && wy < o.y.x + o.j.h) return o.t.id;
    return '';
  }
}
