/**
 * Simlar (22.12.2026): bogʻlanishni koʻrsatadigan jonli chiziqlar — bitta dvigatel. Renderda rasm, natija va tugmalar orasida
 * (Taxta, Sahna, boshlash ekrani), Master rejada koʻcha va uning profil lentasi orasida.
 *   Chiziq — SVG (masshtabdan qatʼi nazar 1 px siyoh), yorugʻlik — ustidagi kanvas.
 *   Effektlar: chizilish (ulanganda), yigʻilish (uzilganda), nur (ustiga borganda bir marta, render ketayotganda uzluksiz),
 *   choʻzilish (ulagich tortilganda sim qayishqoq), halqa (ulangan joydan taxta nuqtalari boʻylab tarqaladi).
 *   Sikl faqat harakat bor paytda aylanadi; «harakatni kamaytirish»da hammasi oxirgi holatida turadi.
 */
export type Nuqta = readonly [number, number];
/** tik — uchlari tik yoʻnalgan (tugmadan oynaga); sil — uchlari yangi joyga sakramaydi, qayishib boradi */
export interface Sim { id: string; a: Nuqta; b: Nuqta; cls?: string; kech?: number; tik?: boolean; sil?: boolean }
/** kes — pastki chap burchakdan kesilgan joy [eni, boʻyi] (kutish burchagi): nur uni aylanib oʻtadi */
export interface Ramka { x: number; y: number; w: number; h: number; r: number; kes?: readonly [number, number] | null }

const NS = 'http://www.w3.org/2000/svg';
const MQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const tinch = (): boolean => !!MQ?.matches;

const CHIZ_MS = 380, YIG_MS = 200, TEZ = 620, DUM = 96;   // nur tezligi px/s, dumi px
interface Prujina { x: number; v: number }
/** Yarim oshkora Eyler: qattiqlik k, soʻnish c. Harakat tugagan boʻlsa — false */
export function prujina(p: Prujina, ga: number, k: number, c: number, dt: number, aniq = .1): boolean {
  p.v += (-k * (p.x - ga) - c * p.v) * dt; p.x += p.v * dt;
  if (Math.abs(p.x - ga) < aniq && Math.abs(p.v) < aniq * 10) { p.x = ga; p.v = 0; return false; }
  return true;
}
const silliq = (t: number): number => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

interface Ip { s: Sim; el: SVGPathElement; d: number; boshi: number; ketdi: boolean; tit: Prujina; egri: number[]; yangi: boolean; u: number[] }
interface Nur { yol: string[]; ramka?: () => Ramka | null; t0: number; davom: boolean; tugadi?: () => void }
interface Yol { p: number[]; s: number[]; yop: boolean[] }   // nuqtalar (x,y ketma-ket), yigʻma masofa, koʻrinmas boʻlak (rasm orqasidan oʻtadi)

/** a → b: ikkala uchida gorizontal chiqadigan silliq egri chiziq (qoʻshimcha tebranish bilan) */
export function egri(a: Nuqta, b: Nuqta, tit = 0, tik = false): number[] {
  if (tik) { const m = (b[1] - a[1]) * .55; return [a[0], a[1], a[0], a[1] + m, b[0], b[1] - m, b[0], b[1]]; }
  const dx = b[0] - a[0], m = dx > 0 ? Math.max(14, dx * .52) : Math.min(150, 40 - dx * .45);
  return [a[0], a[1], a[0] + m, a[1] + tit, b[0] - m, b[1] + tit, b[0], b[1]];
}
const D = (e: number[]): string => `M${e[0].toFixed(1)} ${e[1].toFixed(1)}C${e[2].toFixed(1)} ${e[3].toFixed(1)} ${e[4].toFixed(1)} ${e[5].toFixed(1)} ${e[6].toFixed(1)} ${e[7].toFixed(1)}`;

export class Simlar {
  /** Chiziqlar qatlami (rasmlar ostida), halqa qatlami (eng ostida) va nur qatlami (ustida) — joyini chaqiruvchi tanlaydi */
  readonly svg = document.createElementNS(NS, 'svg');
  readonly past = document.createElement('canvas');
  readonly ust = document.createElement('canvas');
  /** Har kadrda chaqiriladi (Taxta tugunlari prujinasi); true — harakat davom etyapti */
  oldin: ((dt: number) => boolean) | null = null;
  /** Taxta nuqtalari: birinchi nuqta va oraliq (halqa shu nuqtalarda tarqaladi) */
  tor: { x: number; y: number; q: number } | null = null;
  private ip = new Map<string, Ip>();
  private nurlar: Nur[] = [];
  private halqalar: { x: number; y: number; t0: number; r: number }[] = [];
  private qol: { a: Nuqta; e: [number, number]; ga: [number, number]; p: Prujina[]; el: SVGPathElement; qayt: boolean } | null = null;
  private raf = 0; private avval = 0; private rang = '192,138,30'; private W = 0; private H = 0; private dpr = 1;
  private ro: ResizeObserver | null = null;

  constructor(private uy: HTMLElement, cls: string) {
    this.svg.setAttribute('class', cls); this.svg.setAttribute('aria-hidden', 'true');
    this.past.className = 'rs-past'; this.ust.className = 'rs-ust';
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(() => this.olcham()); this.ro.observe(uy); }
  }
  private olcham(): void {
    this.W = this.uy.clientWidth; this.H = this.uy.clientHeight; this.dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [this.past, this.ust]) c.width = c.height = 0;   // keyingi nurda kerakli oʻlchamda ochiladi
  }
  private kanvas(c: HTMLCanvasElement): CanvasRenderingContext2D | null {
    if (!this.W) this.olcham();
    const w = Math.round(this.W * this.dpr), h = Math.round(this.H * this.dpr);
    if (!w || !h) return null;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d'); if (!g) return null;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.W, this.H); return g;
  }

  /** Simlar roʻyxati: yangisi chiziladi, qolgani joyida, roʻyxatda yoʻgʻi yigʻilib oʻchadi */
  set(list: Sim[], darhol = false): void {
    const bor = new Set<string>(), hozir = performance.now(), tez = darhol || tinch();
    for (const s of list) {
      bor.add(s.id); let q = this.ip.get(s.id);
      if (!q) {
        const el = document.createElementNS(NS, 'path'); el.setAttribute('pathLength', '1'); this.svg.append(el);
        q = { s, el, d: tez ? 1 : 0, boshi: hozir + (s.kech ?? 0), ketdi: false, tit: { x: 0, v: 0 }, egri: [], yangi: true, u: [...s.a, ...s.b] }; this.ip.set(s.id, q);
      } else if (q.ketdi) { q.ketdi = false; q.boshi = hozir - silliqTers(q.d) * CHIZ_MS; }
      if (!s.sil || tez) q.u = [...s.a, ...s.b]; else if (Math.hypot(q.u[0] - s.a[0], q.u[1] - s.a[1], q.u[2] - s.b[0], q.u[3] - s.b[1]) > 24) q.tit.v += 120;
      q.s = s; q.el.setAttribute('class', `${s.cls ?? ''}${q.el.classList.contains('yon') ? ' yon' : ''}`.trim()); q.yangi = true;
    }
    for (const [id, q] of this.ip) if (!bor.has(id)) { if (tez) { q.el.remove(); this.ip.delete(id); } else if (!q.ketdi) { q.ketdi = true; q.boshi = hozir; } }
    this.uygot(true);
  }
  /** Bitta sim uchlarini siljitish (Taxta har kadrda chaqiradi) */
  joy(id: string, a: Nuqta, b: Nuqta): void { const q = this.ip.get(id); if (!q) return; const s = q.s; if (s.a[0] === a[0] && s.a[1] === a[1] && s.b[0] === b[0] && s.b[1] === b[1]) return; q.s = { ...s, a, b }; q.u = [...a, ...b]; q.yangi = true; }
  /** Simni qaytadan chizish (Taxta ochilganda) */
  qayta(id: string, kech: number): void { const q = this.ip.get(id); if (q && !q.ketdi && !tinch()) { q.d = 0; q.boshi = performance.now() + kech; q.yangi = true; this.uygot(true); } }
  /** Yoritilgan simlar: faqat shu roʻyxat toʻq boʻladi */
  yorit(ids: Iterable<string>): void { const y = new Set(ids); for (const [id, q] of this.ip) q.el.classList.toggle('yon', y.has(id)); }
  /** Tor titrashi: sim tortib qoʻyib yuborilgandek tebranadi */
  chert(id: string, kuch = 240): void { const q = this.ip.get(id); if (q && !tinch()) { q.tit.v += kuch; this.uygot(); } }

  /** Nur: berilgan simlar boʻylab oʻtadi; ramka — oxirida shu toʻrtburchak chetini aylanadi; davom — toʻxtatilguncha */
  nur(yol: string[], o: { ramka?: () => Ramka | null; davom?: boolean; tugadi?: () => void } = {}): () => void {
    if (tinch() || !yol.length) { o.tugadi?.(); return () => {}; }
    const n: Nur = { yol, ramka: o.ramka, t0: performance.now(), davom: !!o.davom, tugadi: o.tugadi };
    this.nurlar.push(n); if (this.nurlar.length > 14) this.nurlar.shift();
    this.uygot(); return () => { n.davom = false; n.t0 = Math.min(n.t0, performance.now()); this.nurlar = this.nurlar.filter(x => x !== n); this.uygot(); };
  }
  halqa(x: number, y: number, r = 150): void { if (tinch()) return; this.halqalar.push({ x, y, t0: performance.now(), r }); this.uygot(); }

  /* ——— ulagichdan tortilayotgan sim ——— */
  tort(a: Nuqta, e: Nuqta): void {
    this.tortTugat();
    const el = document.createElementNS(NS, 'path'); el.setAttribute('class', 'nw tmp'); this.svg.append(el);
    const c = egri(a, e); this.qol = { a, e: [e[0], e[1]], ga: [e[0], e[1]], p: [c[2], c[3], c[4], c[5]].map(x => ({ x, v: 0 })), el, qayt: false }; this.uygot(true);
  }
  tortSur(e: Nuqta): void { if (this.qol) { this.qol.ga = [e[0], e[1]]; this.uygot(); } }
  /** qayt — sim lenta kabi ulagichga yigʻiladi; aks holda darhol olinadi (oʻrniga yangi simlar chiqadi). Oxirgi uchini qaytaradi */
  tortTugat(qayt = false): Nuqta | null {
    const q = this.qol; if (!q) return null; const e: Nuqta = [q.e[0], q.e[1]];
    if (qayt && !tinch()) { q.qayt = true; q.ga = [q.a[0], q.a[1]]; this.uygot(); return e; }
    q.el.remove(); this.qol = null; return e;
  }

  tugat(): void { cancelAnimationFrame(this.raf); this.raf = 0; this.ro?.disconnect(); }
  /** Siklni uygototadi; darhol — chiziqlar shu zahoti joyiga qoʻyiladi (kadr kutilmaydi) */
  uygot(darhol = false): void {
    if (darhol) this.chizSim(performance.now());
    if (!this.raf) { this.avval = 0; this.rang = getComputedStyle(this.uy).getPropertyValue('--nur').trim() || this.rang; this.raf = requestAnimationFrame(t => this.kadr(t)); }
  }
  private kadr(t: number): void {
    this.raf = 0; const dt = this.avval ? Math.min(.034, (t - this.avval) / 1000) : .016; this.avval = t;
    let har = !!this.oldin?.(dt);
    for (const q of this.ip.values()) {
      if (q.tit.x || q.tit.v) { prujina(q.tit, 0, 900, 9, dt); q.yangi = true; har = true; }
      if (q.s.sil) { const g = [...q.s.a, ...q.s.b], k = 1 - Math.exp(-dt * 13); for (let i = 0; i < 4; i++) { const d = g[i] - q.u[i]; if (!d) continue; q.u[i] = Math.abs(d) < .4 ? g[i] : q.u[i] + d * k; q.yangi = true; har = true; } }
    }
    if (this.qol) har = this.chizQol(this.qol, dt) || har;
    har = this.chizSim(performance.now()) || har;
    har = this.chizNur(performance.now()) || har;
    if (har && !this.raf) this.raf = requestAnimationFrame(x => this.kadr(x));
  }
  private chizSim(hozir: number): boolean {
    let har = false;
    for (const [id, q] of this.ip) {
      const d0 = q.d;
      if (q.ketdi) { q.d = Math.max(0, Math.min(q.d, 1 - (hozir - q.boshi) / YIG_MS)); if (q.d <= 0) { q.el.remove(); this.ip.delete(id); continue; } har = true; }
      else if (q.d < 1) { const k = (hozir - q.boshi) / CHIZ_MS; q.d = k <= 0 ? 0 : k >= 1 ? 1 : silliq(k); har = q.d < 1 || har; }
      if (q.d !== d0 || q.yangi) { if (q.d >= 1) q.el.removeAttribute('stroke-dasharray'); else q.el.setAttribute('stroke-dasharray', `${q.d.toFixed(4)} 2`); q.el.style.visibility = q.d <= 0 ? 'hidden' : ''; }
      if (q.yangi) { q.egri = egri([q.u[0], q.u[1]], [q.u[2], q.u[3]], q.tit.x, q.s.tik); q.el.setAttribute('d', D(q.egri)); q.yangi = false; }
    }
    return har;
  }
  private chizQol(q: NonNullable<typeof this.qol>, dt: number): boolean {
    const K = q.qayt ? .34 : .55; let har = false;
    for (const i of [0, 1] as const) { const d = q.ga[i] - q.e[i]; if (Math.abs(d) > .3) { q.e[i] += d * (1 - (1 - K) ** (dt * 60)); har = true; } else q.e[i] = q.ga[i]; }
    const c = egri(q.a, q.e), ga = [c[2], c[3], c[4], c[5]];
    for (let s = 0; s < 2; s++) q.p.forEach((p, i) => { har = prujina(p, ga[i], 300, 15, dt / 2) || har; });
    q.el.setAttribute('d', D([q.a[0], q.a[1], q.p[0].x, q.p[1].x, q.p[2].x, q.p[3].x, q.e[0], q.e[1]]));
    if (q.qayt && Math.hypot(q.e[0] - q.a[0], q.e[1] - q.a[1]) < 6) { q.el.remove(); this.qol = null; }
    return har;
  }

  /* ——— nur ——— */
  private yol(n: Nur): Yol[] {
    const Y: Yol = { p: [], s: [], yop: [] };
    const qosh = (x: number, y: number, yop = false): void => {
      const k = Y.p.length; if (!k) { Y.p.push(x, y); Y.s.push(0); Y.yop.push(yop); return; }
      Y.s.push(Y.s[Y.s.length - 1] + Math.hypot(x - Y.p[k - 2], y - Y.p[k - 1]) * (yop ? .3 : 1)); Y.p.push(x, y); Y.yop.push(yop);
    };
    for (const id of n.yol) {
      const e = this.ip.get(id)?.egri; if (!e?.length) continue;
      const N = Math.max(8, Math.min(34, Math.round(Math.hypot(e[6] - e[0], e[7] - e[1]) / 9)));
      for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; qosh(a * e[0] + b * e[2] + c * e[4] + d * e[6], a * e[1] + b * e[3] + c * e[5] + d * e[7], !i && !!Y.p.length); }
    }
    const R = n.ramka?.(); if (!R || !Y.p.length) return Y.p.length ? [Y] : [];
    // ramka: nur chap oʻrtadan ikkiga ajralib, oʻng oʻrtada uchrashadi
    return [-1, 1].map(b => {
      const q: Yol = { p: [...Y.p], s: [...Y.s], yop: [...Y.yop] }, cy = R.y + R.h / 2, yy = b < 0 ? R.y : R.y + R.h, r = R.r;
      const ek = (x: number, y: number): void => { const k = q.p.length; q.s.push(q.s[q.s.length - 1] + Math.hypot(x - q.p[k - 2], y - q.p[k - 1])); q.p.push(x, y); q.yop.push(false); };
      let x0 = R.x + r;
      if (b > 0 && R.kes) {
        const [kw, kh] = R.kes, yk = yy - kh; x0 = R.x + kw; ek(R.x, cy); ek(R.x, yk); ek(x0 - r, yk);
        for (let i = 1; i <= 5; i++) { const t = i / 5 * Math.PI / 2; ek(x0 - r + r * Math.sin(t), yk + r - r * Math.cos(t)); }
        ek(x0, yy);
      } else {
        ek(R.x, cy); ek(R.x, (cy + yy - b * r) / 2); ek(R.x, yy - b * r);
        for (let i = 1; i <= 5; i++) { const t = i / 5 * Math.PI / 2; ek(R.x + r - r * Math.cos(t), yy - b * r + b * r * Math.sin(t)); }
      }
      for (let i = 1; i <= 12; i++) ek(x0 + (R.x + R.w - r - x0) * i / 12, yy);
      for (let i = 1; i <= 5; i++) { const t = i / 5 * Math.PI / 2; ek(R.x + R.w - r + r * Math.sin(t), yy - b * r + b * r * Math.cos(t)); }
      ek(R.x + R.w, (cy + yy - b * r) / 2); ek(R.x + R.w, cy);
      return q;
    });
  }
  private chizNur(hozir: number): boolean {
    if (this.halqalar.length) {
      const g = this.kanvas(this.past);
      this.halqalar = this.halqalar.filter(q => { const p = (hozir - q.t0) / 760; if (g && p < 1) this.halqaChiz(g, q.x, q.y, q.r * (1 - (1 - p) ** 2), 1 - p); return p < 1; });
      if (!this.halqalar.length) this.past.width = this.past.height = 0;
    }
    if (!this.nurlar.length) { if (this.ust.width) this.ust.width = this.ust.height = 0; return !!this.halqalar.length; }
    const g = this.kanvas(this.ust); if (!g) return true;
    g.lineCap = 'round';
    this.nurlar = this.nurlar.filter(n => {
      const ys = this.yol(n); if (!ys.length) return n.davom;
      const L = ys[0].s[ys[0].s.length - 1], jami = L + DUM; let s = (hozir - n.t0) / 1000 * TEZ * (L > 900 ? L / 900 : 1);
      if (s > jami) { if (!n.davom) { n.tugadi?.(); return false; } s %= jami + 130; if (s > jami) return true; }
      for (const y of ys) this.kometa(g, y, s);
      return true;
    });
    return true;
  }
  /** Dumi ingichkalashib soʻnadigan yorugʻlik; koʻrinmas boʻlakda (rasm orqasida) chizilmaydi */
  private kometa(g: CanvasRenderingContext2D, y: Yol, s: number): void {
    const a0 = s - DUM; let bx = 0, by = 0, bosh = false;
    for (let i = 1; i < y.s.length; i++) {
      const s0 = y.s[i - 1], s1 = y.s[i]; if (s1 <= a0 || s0 >= s || y.yop[i] || s1 === s0) continue;
      const f0 = Math.max(0, (a0 - s0) / (s1 - s0)), f1 = Math.min(1, (s - s0) / (s1 - s0)), k = i * 2;
      const x0 = y.p[k - 2] + (y.p[k] - y.p[k - 2]) * f0, y0 = y.p[k - 1] + (y.p[k + 1] - y.p[k - 1]) * f0, x1 = y.p[k - 2] + (y.p[k] - y.p[k - 2]) * f1, y1 = y.p[k - 1] + (y.p[k + 1] - y.p[k - 1]) * f1;
      const t = Math.min(1, Math.max(0, (Math.min(s1, s) - a0) / DUM));
      g.strokeStyle = `rgba(${this.rang},${(t ** 1.7).toFixed(3)})`; g.lineWidth = .8 + 1.9 * t; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      if (s <= s1) { bx = x1; by = y1; bosh = true; }
    }
    if (!bosh) return;
    const q = g.createRadialGradient(bx, by, 0, bx, by, 11); q.addColorStop(0, `rgba(${this.rang},.42)`); q.addColorStop(1, `rgba(${this.rang},0)`);
    g.fillStyle = q; g.beginPath(); g.arc(bx, by, 11, 0, 7); g.fill();
    g.fillStyle = `rgb(${this.rang})`; g.beginPath(); g.arc(bx, by, 2.5, 0, 7); g.fill();
  }
  private halqaChiz(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
    const T = this.tor;
    if (!T) { g.strokeStyle = `rgba(${this.rang},${(a * .7).toFixed(3)})`; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); return; }
    const E = 26, x0 = T.x + Math.ceil((x - r - E - T.x) / T.q) * T.q, y0 = T.y + Math.ceil((y - r - E - T.y) / T.q) * T.q;
    for (let py = y0; py < y + r + E; py += T.q) for (let px = x0; px < x + r + E; px += T.q) {
      const k = Math.exp(-(((Math.hypot(px - x, py - y) - r) / E) ** 2)) * a; if (k < .04) continue;
      g.fillStyle = `rgba(${this.rang},${Math.min(1, k * 1.15).toFixed(3)})`; g.beginPath(); g.arc(px, py, .8 + 2.1 * k, 0, 7); g.fill();
    }
  }
}
/** silliq() ning teskarisi: yarim chizilgan sim uzilishdan qaytsa — oʻsha joyidan davom etadi */
function silliqTers(d: number): number { return d < .5 ? Math.cbrt(d / 4) : 1 - Math.cbrt((1 - d) / 4); }
