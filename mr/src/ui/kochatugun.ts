/**
 * Koʻcha tugunlari (22.12.2026, egasi: «koʻcha redaktorini soddalashtirsak … baʼzilari 2–3 marta takrorlanar»). Burilish joyi, aylanma,
 * nuqta amallari va mavjud koʻchani saqlash yon panelda emas — sahnada, oʻsha joyning oʻzida.
 *   Halqa — koʻcha uchi yoki chorraha. Burilish joyi yetishmagan uch doim belgilangan, qolganlari sichqoncha yaqinlashganda koʻrinadi.
 *   Karta — bosilgan joy yonida: tanlovlar shu joyning tepadan koʻrinishi bilan, haqiqiy masshtabda (koʻchalari ham oʻziniki).
 *   Tanlov ustiga borilganda natija sahnaning oʻzida, haqiqiy kattaligida koʻrinadi; bosilganda qoʻyiladi.
 * Bu fayl hujjatni bilmaydi: hammasi TugunUy orqali (ui/editor.ts).
 */
import './kochatugun.css';
import { h, IC, svgIcon } from './dom';
import { tr } from '../i18n';
import { tinch, type Nuqta } from './sim';
import type { Quti } from './kochalenta';

/** Mahalliy metr: x — sharq, y — shimol */
export type Joy = readonly [number, number];
export interface Tugun {
  id: string;
  /** ekrandagi oʻrni (sahna koordinatasida), px; koʻrinmasa — null */
  n: Nuqta | null;
  /** halqa radiusi, px */
  r: number;
  /** burilish joyi yoʻq: doim belgilanadi */
  kam: boolean;
  nom: string;
}
/** Tepadan koʻrinish: tashqi chegara, qatnov qismi, orolcha (tugunga nisbatan, m) */
export interface Shakl { tash: Joy[]; qat: Joy[]; orol?: Joy[]; boyoq?: boolean }
export interface Tanlov { k: string; nom: string; olch?: string; shakl?: Shakl }
/** Tugun yaqinidagi koʻcha: oʻqi (tugunga nisbatan, m), umumiy eni va qatnov qismi */
export interface Yol { l: Joy[]; w: number; q: number }
export interface Amal { k: string; nom: string; title?: string; belgi?: string; yoq?: boolean; id?: string; asosiy?: boolean }
export interface Karta {
  id: string;
  tur: 'uch' | 'jn' | 'nuqta' | 'osm';
  nom: string; izoh?: string; title?: string;
  /** tanlovlar: data-ek — koʻcha uchi, data-rk — aylanma */
  kalit?: 'ek' | 'rk'; tanlov?: Tanlov[]; joriy?: string; yollar?: Yol[];
  /** tanlangan nuqta amallari (data-vop) va oddiy tugmalar */
  nuqta?: Amal[]; amal?: Amal[];
  transit?: { value: string; label: string; options: Record<string,string> };
  priority?: { labels: string[]; signals: { at: Joy; flow: string }[] };
  alerts?: string[];
}
export interface Soya { kontur?: Joy[][]; yangi?: Joy[][]; yoq?: Joy[][] }
export interface TugunUy {
  sahna: HTMLElement;
  /** rejadagi chiziq (m) ekranda (sahna koordinatasida), px; kamera ortida qolgan qismi yoʻq */
  ekran: (l: Joy[]) => Nuqta[];
  tugunlar: () => Tugun[];
  /** kartaga ajratilgan boʻsh joy (sahna koordinatasida) */
  maydon: () => Quti;
  karta: () => Karta | null;
  /** karta bogʻlangan nuqta, halqa va eng katta tanlov radiusi (karta uni yopmaydi), yaqinidagi koʻcha oʻqlari, px */
  langar: () => { n: Nuqta; r: number; keng?: number; oq: Nuqta[][] } | null;
  /** tanlov yoki amal ustiga borildi: qoʻyiladigan shakl, yangi oʻq yoki olib tashlanadigan qism (rejada, m) */
  soya: (k: string) => Soya | null;
  och: (id: string) => void;
  tanla: (k: string) => void;
  amal: (k: string) => void;
  yop: () => void;
}

/* ——— sof hisob ——— */
/** Kartaning oʻrni: nuqtaning oʻngida, chapida, ostida yoki ustida — boʻsh joyga sigʻadigan va koʻchani eng kam yopadigan joy. G — nuqtadan kartagacha, px */
export function kartaJoy(n: Nuqta, G: number, w: number, hh: number, q: Quti, oq: Nuqta[][] = []): { x: number; y: number; t: 'ong' | 'chap' | 'past' | 'ust' } {
  const qis = (v: number, a: number, b: number): number => Math.max(a, Math.min(Math.max(a, b), v));
  let eng: { x: number; y: number; t: 'ong' | 'chap' | 'past' | 'ust' } = { x: q.x0, y: q.y0, t: 'ong' }, narx = Infinity;
  for (const [t, x0, y0, b] of [['ong', n[0] + G, n[1] - hh / 2, 0], ['chap', n[0] - G - w, n[1] - hh / 2, 6], ['past', n[0] - w / 2, n[1] + G, 10], ['ust', n[0] - w / 2, n[1] - G - hh, 14]] as const) {
    const x = qis(x0, q.x0, q.x1 - w), y = qis(y0, q.y0, q.y1 - hh), yon = t === 'ong' || t === 'chap';
    // asosiy yoʻnalishda siqilsa — karta nuqtani yopadi (qimmat), koʻndalangiga siljish — arzon
    const N = b + Math.abs(yon ? x - x0 : y - y0) * 12 + Math.abs(yon ? y - y0 : x - x0) * .15 + oq.reduce((s, l) => s + yopiq(l, x - 6, y - 6, x + w + 6, y + hh + 6), 0) * .8;
    if (N < narx - 1e-6) { narx = N; eng = { x: Math.round(x), y: Math.round(y), t }; }
  }
  return eng;
}
/** Siniq chiziqning toʻrtburchak ichidagi uzunligi, px */
function yopiq(l: Nuqta[], x0: number, y0: number, x1: number, y1: number): number {
  let s = 0;
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], dx = b[0] - a[0], dy = b[1] - a[1]; let u = 0, v = 1, bor = true;
    for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) { if (Math.abs(p) < 1e-9) { if (q < 0) bor = false; } else if (p < 0) u = Math.max(u, q / p); else v = Math.min(v, q / p); }
    if (bor && v > u) s += (v - u) * Math.hypot(dx, dy);
  }
  return s;
}
/** Tugundan chiqadigan yoʻnalishlar: oʻqning uchi tugunda boʻlsa — bitta, oʻrtasidan oʻtsa — ikkita */
export function yonalishlar(yollar: Yol[]): Joy[] {
  const out: Joy[] = [];
  for (const { l } of yollar) {
    let bd = Infinity, u: Joy = [1, 0], bosh = false, oxir = false;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue;
      const t = Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / (L * L))), d = Math.hypot(a[0] + dx * t, a[1] + dy * t);
      if (d < bd - 1e-6) { bd = d; u = [dx / L, dy / L]; bosh = i === 1 && Math.hypot(a[0], a[1]) < 3; oxir = i === l.length - 1 && Math.hypot(b[0], b[1]) < 3; }
    }
    if (bd > 3) continue;
    if (!oxir) out.push(u); if (!bosh) out.push([-u[0], -u[1]]);
  }
  return out;
}
/** d yoʻnalishida (tashqariga) a m, undan oʻngga b m */
const uz = (d: Joy, a: number, b: number): Joy => [d[0] * a + d[1] * b, d[1] * a - d[0] * b];
const yoy = (c: Joy, r: number, a0: number, a1: number, n = 26): Joy[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as Joy; });
const YON = 60;
/** Berk uchdagi avtomobil izi: kirib, shu joyda burilib, qaytib chiqadi (oʻng tomonlama harakat). d — koʻcha uchidan tashqariga */
export function uchIzi(k: string, d: Joy, q: number): Joy[] {
  const s = Math.max(1.2, Math.min(2.6, q / 4)), A = Math.atan2(d[1], d[0]);
  if (k === 'aylana' || k === 'maydon') {
    const m = k === 'aylana' ? -6 : 7, R = k === 'aylana' ? 9.5 : 6.5, t = Math.asin(s / R), c = uz(d, m, 0);
    return [uz(d, -YON, s), ...yoy(c, R, A + Math.PI + t, A + 3 * Math.PI - t), uz(d, -YON, -s)];
  }
  if (k === 'T') return [uz(d, -YON, s), uz(d, -7, s), uz(d, -3.4, s + 1.2), uz(d, -2, 4.4), uz(d, -2, -4.4), uz(d, -3.4, -s - 1.2), uz(d, -7, -s), uz(d, -YON, -s)];
  return [uz(d, -YON, s), uz(d, -1.5, s)];
}
/** Chorrahada chapga burilish izi; r — aylana boʻylab yurish radiusi (0 — oddiy chorraha) */
export function chorrahaIzi(sh: Joy[], q: number, r: number): Joy[] {
  if (sh.length < 2) return [];
  const s = Math.max(1.2, Math.min(2.6, q / 4)), a = (d: Joy): number => Math.atan2(d[1], d[0]), T = 2 * Math.PI, mod = (v: number): number => ((v % T) + T) % T;
  // kirgan yoʻnalishdan soat miliga teskari ~270° dagi koʻcha — chapga burilish
  let i = 0, j = 1, bd = Infinity;
  sh.forEach((p, x) => sh.forEach((v, y) => { if (x === y) return; const f = Math.abs(mod(a(v) - a(p)) - T * .75) + x * .01; if (f < bd) { bd = f; i = x; j = y; } }));
  const A = sh[i], B = sh[j];
  // kirish: A boʻylab markazga (oʻng tomonda), chiqish: B boʻylab tashqariga
  const kir = uz(A, YON, -s), chiq = uz(B, YON, s);
  if (r <= 0) { const p = uz(A, s + 3, -s), v = uz(B, s + 3, s), m: Joy = [0, 0]; return [kir, p, ...Array.from({ length: 9 }, (_, k) => { const t = (k + 1) / 10, w = 1 - t; return [w * w * p[0] + 2 * w * t * m[0] + t * t * v[0], w * w * p[1] + 2 * w * t * m[1] + t * t * v[1]] as Joy; }), v, chiq]; }
  const t = Math.asin(Math.min(.9, s / r)), a0 = a(A) + t; let a1 = a(B) - t; while (a1 <= a0) a1 += T;
  return [kir, ...yoy([0, 0], r, a0, a1), chiq];
}

/* ——— rasmlar ——— */
const NS = 'http://www.w3.org/2000/svg', TW = 66, TH = 48;
const yolD = (l: Nuqta[], yop = false): string => l.length ? `M${l.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}${yop ? 'Z' : ''}` : '';
/** Hamma tanlov sigʻadigan bitta markaz va masshtab: rasmlar oʻzaro solishtiriladi */
function korinish(k: Karta): { c: Joy; s: number } {
  const P: Joy[] = [[0, 0], ...(k.tanlov ?? []).flatMap(t => t.shakl?.tash ?? [])], ch = (i: 0 | 1): [number, number] => [Math.min(...P.map(p => p[i])), Math.max(...P.map(p => p[i]))], [x0, x1] = ch(0), [y0, y1] = ch(1);
  return { c: [(x0 + x1) / 2, (y0 + y1) / 2], s: Math.min((TW - 6) / Math.max(24, x1 - x0), (TH - 6) / Math.max(24, y1 - y0)) };
}
/** Tanlov rasmi: shu tugunning oʻzi, tepadan, haqiqiy nisbatda. Yoʻnalishi ham rejadagidek (shimol tepada) */
function rasm(k: Karta, t: Tanlov, { c, s }: { c: Joy; s: number }): SVGSVGElement {
  const uch = k.tur === 'uch', yol = k.yollar ?? [], sh = yonalishlar(yol), q = Math.max(3.5, ...yol.map(y => y.q)), d: Joy = uch && sh[0] ? [-sh[0][0], -sh[0][1]] : [1, 0];
  const P = (p: Joy): Nuqta => [TW / 2 + (p[0] - c[0]) * s, TH / 2 - (p[1] - c[1]) * s];
  const el = document.createElementNS(NS, 'svg'); el.setAttribute('viewBox', `0 0 ${TW} ${TH}`); el.setAttribute('aria-hidden', 'true');
  const p = (cls: string, dd: string, w?: number): void => { if (!dd) return; const e = document.createElementNS(NS, 'path'); e.setAttribute('class', cls); e.setAttribute('d', dd); if (w) e.setAttribute('stroke-width', w.toFixed(2)); if (/^kt-[im]/.test(cls)) e.setAttribute('pathLength', '1'); el.append(e); };
  for (const y of yol) p('kt-t', yolD(y.l.map(P)), y.w * s);
  if (t.shakl) p('kt-t kt-f', yolD(t.shakl.tash.map(P), true));
  for (const y of yol) if (y.q > 0) p('kt-q', yolD(y.l.map(P)), y.q * s);
  if (t.shakl) { p('kt-q kt-f', yolD(t.shakl.qat.map(P), true)); if (t.shakl.orol) p(t.shakl.boyoq ? 'kt-o kt-b' : 'kt-o', yolD(t.shakl.orol.map(P), true)); }
  const R = t.shakl?.orol ? (Math.hypot(...t.shakl.qat[0]) + Math.hypot(...t.shakl.orol[0])) / 2 : 0, iz = yolD((uch ? uchIzi(t.k, d, q) : chorrahaIzi(sh, q, R)).map(P));
  p('kt-i', iz); p('kt-m', iz);
  return el;
}
/** Nuqta amallari belgisi: qora — qoladi, uzuq — olib tashlanadi */
const VOP: Record<string, string> = {
  del: '<path class="yoq" d="M4 15L15 5L26 15"/><path d="M4 15H26"/><path d="M12.6 2.6l4.8 4.8M17.4 2.6l-4.8 4.8"/>',
  cutHead: '<path class="yoq" d="M4 10H13"/><path d="M15 10H26"/><circle cx="15" cy="10" r="2.4"/>',
  cutTail: '<path d="M4 10H15"/><path class="yoq" d="M17 10H26"/><circle cx="15" cy="10" r="2.4"/>',
  dropSeg: '<path d="M2 10H9M21 10H28"/><path class="yoq" d="M11.5 10H19"/><circle cx="9" cy="10" r="2.4"/><circle cx="21" cy="10" r="2.4"/>',
  split: '<path d="M3 10H11.5M18.5 10H27"/><path class="yoq" d="M15 2.5V17.5"/>',
};

export class KochaTugun {
  /** halqalar va soya: sahna ustida, bosishni oʻtkazib yuboradi */
  readonly el = h('div', { class: 'ktg', id: 'kochaTugun' });
  readonly oyna = h('div', { class: 'ktk', id: 'tugunKarta', role: 'dialog', hidden: true });
  private readonly svg = document.createElementNS(NS, 'svg');
  private readonly yol: Record<'osm' | 'reja' | 'bosh' | 'kontur' | 'yangi' | 'yoq' | 'tayoq', SVGPathElement>;
  /** bitta umumiy halqa: sichqoncha ostidagi yoki kartasi ochiq tugunda; klaviaturada — kursor (strelkalar bilan tugundan tugunga) */
  private readonly yq = h('button', { type: 'button', class: 'ktg-y', id: 'tugunYur' });
  private readonly yz = h('span', { class: 'ktg-n', 'aria-hidden': 'true' });
  private kam = new Map<string, HTMLElement>(); private kl: string | null = null;
  private kir: { el: HTMLElement; id: string }[] = [];
  private bor = false; private ust: string | null = null; private kz: { x: number; y: number } | null = null; private raf = 0; private yozT = 0;
  private signalMap = document.createElementNS(NS, 'g');
  private priority?: Karta['priority'];
  private phase = 0;
  private san = ''; private soyaK: string | null = null; private o = { w: 0, h: 0 }; private yopT = 0; private kuzatuv: ResizeObserver | null = null; private qayt = false; private korsatildi = false;

  constructor(private uy: TugunUy) {
    this.svg.setAttribute('class', 'ktg-s'); this.svg.setAttribute('aria-hidden', 'true');
    const p = (c: string): SVGPathElement => { const e = document.createElementNS(NS, 'path'); e.setAttribute('class', c); this.svg.append(e); return e; };
    this.yol = { osm: p('ktg-r bosh'), reja: p('ktg-r'), bosh: p('ktg-r bosh'), kontur: p('ktg-k'), yangi: p('ktg-g'), yoq: p('ktg-o'), tayoq: p('ktg-t') };
    this.svg.append(this.signalMap);
    this.el.append(this.svg, this.yq, this.yz);
    this.oyna.addEventListener('keydown', e => this.tugma(e));
    this.yq.addEventListener('click', () => { if (this.kl) { this.qayt = true; this.uy.och(this.kl); requestAnimationFrame(() => this.fokus()); } });
    this.yq.addEventListener('keydown', e => this.kursor(e));
    this.yq.addEventListener('focus', () => this.belgila()); this.yq.addEventListener('blur', () => this.belgila());
    // tanlov ustiga borilganda — sahnada haqiqiy kattaligi
    this.oyna.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') this.soya((e.target as HTMLElement).closest<HTMLElement>('[data-k]')?.dataset.k ?? null); });
    this.oyna.addEventListener('pointerleave', () => this.soya(null));
    this.oyna.addEventListener('focusin', e => { const t = e.target as HTMLElement; this.soya(t.matches(':focus-visible') ? t.closest<HTMLElement>('[data-k]')?.dataset.k ?? null : null); });
    this.oyna.addEventListener('focusout', () => this.soya(null));
  }

  /** Hujjat, tanlov yoki panel oʻzgardi */
  yangila(): void {
    if (!this.bor) {
      this.bor = true; this.uy.sahna.after(this.el, this.oyna);
      if (typeof ResizeObserver !== 'undefined') { this.kuzatuv = new ResizeObserver(() => requestAnimationFrame(() => this.kuzat())); this.kuzatuv.observe(this.uy.sahna); }
      this.halqalar(); if (!this.korsatildi) { this.korsatildi = true; this.kirish(); }
    } else this.halqalar();
    this.kartaChiz(); this.kuzat();
  }
  /** Boshqa qadam yoki asbob: hammasi olinadi */
  yopil(): void {
    if (!this.bor) return; this.bor = false; cancelAnimationFrame(this.raf); this.raf = 0; clearTimeout(this.yopT); clearTimeout(this.yozT); this.kuzatuv?.disconnect(); this.kuzatuv = null;
    this.phase = 0; this.signalMap.replaceChildren(); this.uy.sahna.removeAttribute('data-tugun'); this.el.remove(); this.oyna.remove(); this.oyna.hidden = true; this.san = ''; this.ust = null; this.reja(null); this.kam.forEach(b => b.remove()); this.kam.clear(); this.kir = [];
  }

  /* ——— halqalar ——— */
  private halqalar(): void {
    const T = this.uy.tugunlar(), bor = new Set<string>();
    for (const t of T) {
      if (!t.kam) continue; bor.add(t.id);
      let b = this.kam.get(t.id);
      if (!b) { b = h('span', { class: 'ktg-h', 'data-tg': t.id, 'aria-hidden': 'true' }, h('i')); this.kam.set(t.id, b); this.el.append(b); }
    }
    for (const [id, b] of this.kam) if (!bor.has(id)) { this.kam.delete(id); b.classList.add('ketdi'); setTimeout(() => b.remove(), tinch() ? 0 : 260); }
    // klaviatura: kursor turgan tugun yoʻqolsa — birinchisiga; tugun boʻlmasa Tab bu yerda toʻxtamaydi
    const k = T.find(t => t.id === this.kl) ?? T[0]; this.kl = k?.id ?? null; this.yq.tabIndex = k ? 0 : -1; this.yq.setAttribute('aria-label', k?.nom ?? '');
  }
  /** Qadamga kirilganda hamma tugun bir marta koʻrinib oʻtadi: qayerni bosish mumkinligi shundan bilinadi */
  private kirish(): void {
    const T = this.uy.tugunlar(); if (tinch() || T.length > 60) return;
    T.filter(t => !t.kam && t.n).forEach((t, i) => { const el = h('i', { class: 'ktg-b', style: `--d:${Math.min(600, i * 34)}ms` }); this.kir.push({ el, id: t.id }); this.el.append(el); });
    if (this.kir.length) setTimeout(() => { this.kir.forEach(q => q.el.remove()); this.kir = []; }, 2300);
  }
  private qoy(el: HTMLElement, t: { n: Nuqta | null; r: number }): void {
    el.style.display = t.n ? '' : 'none'; if (!t.n) return;
    el.style.translate = `${t.n[0].toFixed(1)}px ${t.n[1].toFixed(1)}px`; el.style.setProperty('--r', `${t.r.toFixed(1)}px`);
  }
  /** Kamera yoki oyna oʻzgardi: halqalar va karta joyi */
  kuzat(): void {
    if (!this.bor) return; const T = this.uy.tugunlar(), J = new Map(T.map(t => [t.id, t]));
    for (const [id, b] of this.kam) { const t = J.get(id); if (t) this.qoy(b, t); }
    for (const q of this.kir) { const t = J.get(q.id); if (t) this.qoy(q.el, t); }
    this.kartaJoyla(); if (this.soyaK != null) this.soya(this.soyaK, true); if (this.tor) this.rejaChiz(); this.belgila();
  }
  /** Ekrandagi nuqtaga (sahna koordinatasida) yaqin tugun */
  topish(x: number, y: number): string | null {
    let id: string | null = null, bd = Infinity;
    if (this.bor) for (const t of this.uy.tugunlar()) { if (!t.n) continue; const d = Math.hypot(t.n[0] - x, t.n[1] - y); if (d <= t.r + 3 && d < bd) { bd = d; id = t.id; } }
    return id;
  }
  /** Sichqoncha sahnada yurmoqda (null — sahnadan chiqdi yoki tugma bosib turilibdi) */
  yur(x: number | null, y = 0): void { this.kz = x == null ? null : { x, y }; if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.belgila(); }); }
  private belgila(): void {
    const ochiq = !this.oyna.hidden, id = this.kz ? this.topish(this.kz.x, this.kz.y) : this.yq.matches(':focus-visible') ? this.kl : null, L = ochiq ? this.uy.langar() : null, t = id ? this.uy.tugunlar().find(q => q.id === id) : undefined;
    // karta ochiq — halqa oʻsha joyda turadi; aks holda — sichqoncha ostidagi tugunda
    if (L) this.qoy(this.yq, L); else if (t) this.qoy(this.yq, t);
    this.yq.classList.toggle('bor', !!L || !!t); this.yq.classList.toggle('on', !!L);
    if (id === this.ust) return; this.ust = id; clearTimeout(this.yozT); this.yz.classList.remove('bor');
    this.uy.sahna.toggleAttribute('data-tugun', !!id);
    if (t && !ochiq) this.yozT = window.setTimeout(() => { if (this.ust !== t.id || !t.n) return; this.yz.textContent = t.nom; this.yz.classList.toggle('chap', t.n[0] > this.uy.maydon().x1 - 190); this.yz.style.translate = `${t.n[0].toFixed(1)}px ${t.n[1].toFixed(1)}px`; this.yz.style.setProperty('--r', `${t.r.toFixed(1)}px`); this.yz.classList.add('bor'); }, 160);
  }

  /* ——— karta ——— */
  private kartaChiz(): void {
    const k = this.uy.karta(), o = this.oyna;
    if (!k) { if (!o.hidden) this.kartaYop(); return; }
    const san = JSON.stringify([k.id, k.transit, k.priority, k.alerts, k.tanlov?.map(t => t.k), k.nuqta?.map(a => [a.k, a.yoq]), k.amal?.map(a => [a.k, a.nom]), k.nom, k.izoh, k.yollar]), yangi = o.hidden || o.dataset.id !== k.id;
    // tanlovdan keyin karta oʻzi yopiladi; panelning kechikkan qayta chizilishi buni bekor qilmaydi, boshqa joyning kartasi — qiladi
    if (yangi) { clearTimeout(this.yopT); this.yopT = 0; }
    if (san !== this.san) {
      this.san = san; const f = o.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.k : undefined;
      o.dataset.id = k.id; o.dataset.t = k.tur; o.setAttribute('aria-label', k.nom);
      const nom = h('b', { class: 'ktk-n' }, k.nom);
      const bosh = h('header', { title: k.title ?? null }, nom, k.izoh ? h('span', { class: 'ktk-i num' }, k.izoh) : '', h('span', { class: 'ktk-s' }), h('button', { type: 'button', class: 'ktk-x', id: 'tugunX', title: `${tr('Yopish')} (Esc)`, 'aria-label': tr('Yopish'), onclick: () => this.yopish() }, svgIcon(IC.x)));
      const qism: HTMLElement[] = [bosh];
      const K = korinish(k);
      if (k.tanlov) qism.push(h('div', { class: 'ktk-q', role: 'group', 'aria-label': k.nom, 'data-harakatsiz': '' }, ...k.tanlov.map((t, i) => { const r = rasm(k, t, K); return h('button', { type: 'button', class: 'ktk-t', [`data-${k.kalit}`]: t.k, 'data-k': t.k, style: `--d:${i * 40}ms`, onclick: () => this.tanlandi(t.k) }, r as unknown as HTMLElement, h('span', {}, t.nom), t.olch ? h('span', { class: 'num' }, t.olch) : ''); })));
      // nuqta amallari: belgi qaysi qism qolib, qaysi biri ketishini koʻrsatadi; nomi — sarlavhada
      if (k.nuqta) qism.push(h('div', { class: 'ktk-v', id: 'vtxOps', role: 'group', 'aria-label': k.nom, 'data-harakatsiz': '' }, ...k.nuqta.map(a => { const b = h('button', { type: 'button', class: 'ktk-a', 'data-vop': a.k, 'data-k': a.k, disabled: a.yoq, title: a.nom, 'aria-label': a.nom, onclick: () => this.uy.amal(a.k) }); b.innerHTML = `<svg viewBox="0 0 30 20" aria-hidden="true">${VOP[a.k] ?? ''}</svg>`; const yoz = (t: string) => (): void => { nom.textContent = t; }; for (const e of ['pointerenter', 'focus']) b.addEventListener(e, yoz(a.nom)); for (const e of ['pointerleave', 'blur']) b.addEventListener(e, yoz(k.nom)); return b; })));
      if (k.transit) {
        const t = k.transit;
        const menu = h('select', { id: 'roundTransit', 'aria-label': t.label,
          onchange: (ev: Event) => this.uy.amal('transit-' + (ev.target as HTMLSelectElement).value) },
          ...Object.entries(t.options).map(([value,name]) => h('option', { value }, name)));
        menu.value = t.value;
        qism.push(h('label', { class: 'ktk-b ktk-transit' }, h('span', {}, t.label), menu));
      }
      this.phase = 0;
      this.priority = k.priority;
      if (k.priority?.signals.length && !k.alerts?.length) {
        const labels = k.priority.labels;
        const select = h('select', { id: 'roundPhase', 'aria-label': labels[0],
          onchange: (ev: Event) => { this.phase = +(ev.target as HTMLSelectElement).value; this.signals(); } },
          ...labels.map((label,i) => h('option', { value: String(i) }, i ? i + ' · ' + label : label)));
        qism.push(h('label', { class: 'ktk-b ktk-transit' }, select));
      }
      for (const message of k.alerts ?? []) qism.push(h('div', { class: 'ktk-warn', role: 'status' }, message));
      if (k.amal) qism.push(h('div', { class: 'ktk-b' }, ...k.amal.map(a => h('button', { type: 'button', class: a.belgi ? 'ktk-ib' : a.asosiy ? 'btn btn-sm btn-primary' : 'btn btn-sm', id: a.id ?? null, 'data-k': a.k, title: a.title ?? a.nom, 'aria-label': a.belgi ? a.nom : null, disabled: a.yoq, onclick: () => this.uy.amal(a.k) }, a.belgi ? svgIcon(a.belgi) : a.nom))));
      o.replaceChildren(...qism); if (f != null) o.querySelector<HTMLElement>(`[data-k="${f}"]`)?.focus();
    }
    o.querySelectorAll<HTMLElement>('.ktk-t').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.k ?? '') === (k.joriy ?? ''))));
    if (yangi) { this.soyaK = null; this.soyaChiz(null); o.hidden = false; this.o = { w: o.offsetWidth, h: o.offsetHeight }; o.classList.remove('kir'); void o.offsetWidth; o.classList.add('kir'); } else this.o = { w: o.offsetWidth, h: o.offsetHeight };
    this.yz.classList.remove('bor');
  }
  /** Faqat ochiq kartadagi eskiz: yashil belgi — oʻtish, qizil — kutish.
   * Ikkala tozalash bosqichida yangi kirishlar toʻxtatiladi. */
  private signals(): void {
    const g = this.signalMap;
    g.replaceChildren();
    if (!this.phase || !this.priority || this.oyna.hidden || this.oyna.classList.contains('yoq')) return;
    for (const { at, flow } of this.priority.signals) {
      const p = this.uy.ekran([at])[0];
      if (!p) continue;
      const go = flow === 'transit' ? this.phase === 3 : this.phase === 1;
      const lamp = document.createElementNS(NS, 'g');
      lamp.setAttribute('transform', 'translate(' + p[0] + ',' + p[1] + ')');
      lamp.dataset.flow = flow; lamp.dataset.state = go ? 'go' : 'stop';
      const circle = document.createElementNS(NS, 'circle'), mark = document.createElementNS(NS, 'path');
      circle.setAttribute('r', '7'); circle.setAttribute('fill', go ? '#14784c' : '#b8372f');
      mark.setAttribute('d', go ? 'M-3 0l2 2 4-4' : 'M-3 0H3');
      lamp.append(circle, mark); g.append(lamp);
    }
  }
  private kartaJoyla(): void {
    const L = this.oyna.hidden ? null : this.uy.langar(), o = this.oyna; this.yol.osm.setAttribute('d', L && o.dataset.t === 'osm' ? L.oq.map(l => yolD(l)).join('') : '');
    o.classList.toggle('yoq', !L); this.signals(); if (!L) { this.yol.tayoq.setAttribute('d', ''); return; }
    // Ochilgan karta uzel va ustuvorlik belgilarini imkon qadar toʻsmasin.
    const extent = (this.priority?.signals ?? []).map(t => this.uy.ekran([t.at])[0])
      .filter(p => p).map(p => Math.hypot(p[0]-L.n[0], p[1]-L.n[1])+16);
    const gap = Math.max(L.r + 18, Math.min(110, (L.keng ?? 0) + 12), ...extent);
    const { w, h: hh } = this.o, j = kartaJoy(L.n, gap, w, hh, this.uy.maydon(), L.oq), qis = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
    o.style.translate = `${j.x}px ${j.y}px`; o.dataset.y = j.t;
    const yon = j.t === 'ong' || j.t === 'chap', cx = qis(L.n[0], j.x + 18, j.x + w - 18), cy = qis(L.n[1], j.y + 18, j.y + hh - 18);
    o.style.transformOrigin = yon ? `${j.t === 'ong' ? 0 : w}px ${cy - j.y}px` : `${cx - j.x}px ${j.t === 'past' ? 0 : hh}px`;
    // tayoq: halqa chetidan kartagacha
    const B: Nuqta = yon ? [j.t === 'ong' ? j.x : j.x + w, cy] : [cx, j.t === 'past' ? j.y : j.y + hh], d = Math.hypot(B[0] - L.n[0], B[1] - L.n[1]) || 1, u: Nuqta = [(B[0] - L.n[0]) / d, (B[1] - L.n[1]) / d];
    this.yol.tayoq.setAttribute('d', d > L.r + 2 ? yolD([[L.n[0] + u[0] * L.r, L.n[1] + u[1] * L.r], B]) : '');
  }
  private kartaYop(): void {
    const o = this.oyna; this.san = ''; this.soyaK = null; this.soyaChiz(null); const f = o.contains(document.activeElement); o.hidden = true; o.replaceChildren(); delete o.dataset.id; this.kartaJoyla();
    if (f && this.qayt) this.yq.focus({ preventScroll: true }); this.qayt = false; this.belgila();
  }
  private yopish(): void { clearTimeout(this.yopT); this.yopT = 0; this.uy.yop(); }
  /** Tanlov qoʻyiladi, halqa bir marta tarqaladi va karta yopiladi */
  private tanlandi(k: string): void {
    this.soya(null); this.uy.tanla(k); if (!tinch()) { this.yq.classList.remove('urdi'); void this.yq.offsetWidth; this.yq.classList.add('urdi'); setTimeout(() => this.yq.classList.remove('urdi'), 520); }
    clearTimeout(this.yopT); this.yopT = window.setTimeout(() => this.yopish(), tinch() ? 0 : 260);
  }
  private soya(k: string | null, majbur = false): void { if (k === this.soyaK && !majbur) return; this.soyaK = k; this.soyaChiz(k == null ? null : this.uy.soya(k)); }
  private soyaChiz(s: Soya | null): void {
    const d = (l: Joy[][] | undefined, yop = false): string => (l ?? []).map(q => yolD(this.uy.ekran(q), yop)).join('');
    this.yol.kontur.setAttribute('d', d(s?.kontur, true)); this.yol.yangi.setAttribute('d', d(s?.yangi)); this.yol.yoq.setAttribute('d', d(s?.yoq));
  }
  /** Toʻr tanlovi ustiga borildi: uning koʻchalari sahnada (asosiysi qalinroq); null — olib tashlash */
  reja(L: { l: Joy[]; asosiy: boolean }[] | null): void { this.tor = L; this.rejaChiz(); }
  private tor: { l: Joy[]; asosiy: boolean }[] | null = null;
  private rejaChiz(): void {
    const d = (a: boolean): string => (this.tor ?? []).filter(q => q.asosiy === a).map(q => yolD(this.uy.ekran(q.l))).join('');
    this.yol.reja.setAttribute('d', d(false)); this.yol.bosh.setAttribute('d', d(true));
  }
  /** Kursor strelka yoʻnalishidagi eng yaqin tugunga oʻtadi */
  private kursor(e: KeyboardEvent): void {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, Nuqta>)[e.key]; if (!d) return;
    e.preventDefault(); e.stopPropagation();
    const T = this.uy.tugunlar(), k = T.find(t => t.id === this.kl); if (!k?.n) return; let eng: Tugun | null = null, bd = Infinity;
    for (const t of T) { if (t === k || !t.n) continue; const x = t.n[0] - k.n[0], y = t.n[1] - k.n[1], u = x * d[0] + y * d[1], v = Math.abs(x * d[1] - y * d[0]); if (u < 4) continue; const q = u + v * 2.2; if (q < bd) { bd = q; eng = t; } }
    if (eng) { this.kl = eng.id; this.yq.setAttribute('aria-label', eng.nom); this.belgila(); }
  }
  /** Klaviatura bilan ochilganda: joriy tanlov */
  private fokus(): void { (this.oyna.querySelector<HTMLElement>('.ktk-t[aria-pressed=true]') ?? this.oyna.querySelector<HTMLElement>('.ktk-t,.ktk-a:not(:disabled),.ktk-b button'))?.focus(); }
  private tugma(e: KeyboardEvent): void {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.yopish(); return; }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const b = [...this.oyna.querySelectorAll<HTMLButtonElement>('[data-k]:not(:disabled)')], i = b.indexOf(document.activeElement as HTMLButtonElement); if (i < 0) return;
    e.preventDefault(); e.stopPropagation(); b[(i + (e.key === 'ArrowLeft' ? -1 : 1) + b.length) % b.length].focus();
  }
}
