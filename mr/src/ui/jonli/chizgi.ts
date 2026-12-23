/**
 * Oʻrgatuvchi chizmalar chizuvchisi (22.12.2026): tanishtiruv oynalari va tugma izohlaridagi harakat shu yerda chiziladi.
 * Uslub — Labning «oq nozik chizma»si: oq hajm, tomida qalin qora kontur, soch chiziqli koʻcha, och yashil daraxt;
 * eʼtibor kerak boʻlgan bitta narsa esa logotipdagidek bitta qalin chiziq bilan ajraladi, umumiy qiyalik — 58,6°.
 * Har kadr vaqtning sof funksiyasi: bir xil soniyada har doim bir xil rasm chiqadi, shuning uchun toʻxtatish, qaytarish va sinash oson.
 * Koordinata — metr (x sharqqa, y shimolga, z tepaga); kamera rejadan aksonometriyaga va perspektivaga uzluksiz oʻtadi.
 */
export type P2 = [number, number];
export type RGB = [number, number, number];

const RAD = Math.PI / 180;
/** Qavat balandligi, m */
export const QV = 3.3;
/** Umumiy qiyalik (logotip): har bir metrga 1,638 m */
export const TG = Math.tan(58.6 * RAD);

export const c01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
/** t ning a…b oraligʻidagi ulushi, 0…1 */
export const orq = (t: number, a: number, b: number): number => c01((t - a) / (b - a));
export const ora = (a: number, b: number, t: number): number => a + (b - a) * t;
/** sekinlashib tugaydi */
export const yum = (t: number): number => 1 - (1 - c01(t)) ** 3;
/** sekin boshlanib sekin tugaydi */
export const ikki = (t: number): number => { t = c01(t); return t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
/** sal oshib qaytadi */
export const yay = (t: number): number => { t = c01(t) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; };

const hx = (h: string): RGB => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
/** [kunduz, tun] — bosh sahifadagi jonli chizma (js/chizma.js) bilan bitta palitra */
const PAL = {
  ink: ['141414', 'f2f1ee'], qogoz: ['fafaf8', '1d1d1c'], taxta: ['ffffff', '232322'], yon: ['e9e8e4', '121212'],
  yol: ['f1f0ed', '2c2c2b'], piyoda: ['fafaf8', '262625'], maysa: ['e6eee1', '1f2a1c'], maydon: ['f4e3d9', '3b2a20'], sport: ['d9e8d3', '27402a'],
  tom: ['ffffff', '343433'], yoruq: ['ffffff', '2f2f2e'], soya: ['ebeae6', '1d1d1c'], oyna: ['141414', 'f2f1ee'],
  toj: ['d3e3cb', '2a4322'], tojc: ['4f8a3a', '86b973'], suv: ['d5e9ed', '17343b'], suvc: ['0f8aa0', '3fb4c8'],
  quyosh: ['c08a1e', 'f0bd55'], xato: ['b23a2e', 'ef7d70'], ok: ['2b7449', '6cc08f'], kocha: ['4c5bd4', '8b96f0'],
} as const;
export type Rang = keyof typeof PAL;
export const aralash = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, a = 1): string => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, a).toFixed(3)})`);

/** el = 90 — reja, 34 atrofida — aksonometriya; p = 1 — toʻliq perspektiva (koʻzgacha D metr) */
export interface Kam { cx: number; cy: number; cz?: number; k: number; th: number; el: number; p?: number; D?: number; ox?: number; oy?: number }
export const kamOra = (a: Kam, b: Kam, t: number): Kam => {
  const f = (n: keyof Kam, d = 0): number => ora(a[n] ?? d, b[n] ?? d, t);
  return { cx: f('cx'), cy: f('cy'), cz: f('cz'), k: a.k * (b.k / a.k) ** t, th: f('th'), el: f('el'), p: f('p'), D: f('D', 300), ox: f('ox', .5), oy: f('oy', .5) };
};

export interface Qirra { a: P2; b: P2; L: number; ux: number; uy: number; nx: number; ny: number; nb: number }
/** tur: uy — derazali loyiha binosi, atrof — mavjud qoʻshni (och, detalsiz) */
export interface Bino { i: number; r: P2[]; f: number; tur: 'uy' | 'atrof'; e: Qirra[]; cx: number; cy: number; R: number; lift: P2[] | null; usl: number }
export interface Daraxt { x: number; y: number; r: number; z: number }

const ichida = (r: P2[], x: number, y: number): boolean => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };
const yuza2 = (r: P2[]): number => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
export const yuza = (r: P2[]): number => Math.abs(yuza2(r)) / 2;
/** toʻrtburchak: (x, y) — chap past burchak, bur — burilish, gradus */
export const tort = (x: number, y: number, w: number, h: number, bur = 0): P2[] => {
  const c = Math.cos(bur * RAD), s = Math.sin(bur * RAD);
  return ([[0, 0], [w, 0], [w, h], [0, h]] as P2[]).map(p => [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c]);
};
export function bino(r: P2[], f: number, o: { tur?: Bino['tur']; lift?: boolean; usl?: number } = {}): Bino {
  if (yuza2(r) < 0) r = [...r].reverse();
  const n = r.length, cx = r.reduce((s, p) => s + p[0], 0) / n, cy = r.reduce((s, p) => s + p[1], 0) / n;
  const e = r.map((a, i): Qirra => { const b = r[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; return { a, b, L, ux, uy, nx: uy, ny: -ux, nb: -1 }; });
  const u = e[0];   // lift shaxtasi — birinchi qirraga parallel kichik quti
  const lift = o.lift === false || o.tur === 'atrof' ? null : ([[-3.4, -2], [2.2, -2], [2.2, 2], [-3.4, 2]] as P2[]).map((p): P2 => [cx + p[0] * u.ux - p[1] * u.uy, cy + p[0] * u.uy + p[1] * u.ux]);
  return { i: 0, r, f, tur: o.tur ?? 'uy', e, cx, cy, R: Math.max(...r.map(p => Math.hypot(p[0] - cx, p[1] - cy))), lift, usl: o.usl ?? 0 };
}
/** Tutash seksiyalarni topadi: umumiy devor chizilmaydi, tomdagi chok ingichka boʻladi */
export function bogla(B: Bino[]): Bino[] {
  B.forEach((b, i) => { b.i = i; });
  for (const b of B) for (const q of b.e) { const x = (q.a[0] + q.b[0]) / 2 + q.nx * .6, y = (q.a[1] + q.b[1]) / 2 + q.ny * .6; q.nb = B.findIndex(m => m !== b && ichida(m.r, x, y)); }
  return B;
}

export interface Hajm { h: number; al?: number; q?: number; der?: number; raqam?: boolean; usl?: number; rang?: Rang; ulush?: number; lift?: boolean; tan?: number; H?: (i: number) => number }
export interface Yoz { o?: 'l' | 'c' | 'r'; px?: number; w?: number; mono?: boolean; rang?: Rang; al?: number; fon?: boolean }

export class Chizgi {
  readonly c: CanvasRenderingContext2D;
  W = 0; H = 0; tun = false; r = {} as Record<Rang, RGB>;
  /** quyosh yoʻnalishi: [sharq, shimol, tepa] */
  sv: [number, number, number] = [-.42, -.62, .66];
  k = 1; ct = 1; st = 0; sp = 1; cp = 0; p = 0;
  private cx = 0; private cy = 0; private cz = 0; private D = 300; private ox = 0; private oy = 0; private dpr = 1;
  constructor(readonly cv: HTMLCanvasElement) { this.c = cv.getContext('2d')!; }

  olcham(W: number, H: number, dpr: number): void { this.W = W; this.H = H; this.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } }
  boshla(tun: boolean): void {
    this.tun = tun; for (const n of Object.keys(PAL) as Rang[]) this.r[n] = hx(PAL[n][tun ? 1 : 0]);
    const { c } = this; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalAlpha = 1; c.setLineDash([]); c.fillStyle = css(this.r.qogoz); c.fillRect(0, 0, this.W, this.H);
    c.lineJoin = 'miter'; c.miterLimit = 4; c.lineCap = 'butt'; this.sv = [-.42, -.62, .66];
  }
  kam(m: Kam): void {
    this.ct = Math.cos(m.th * RAD); this.st = Math.sin(m.th * RAD); this.sp = Math.sin(m.el * RAD); this.cp = m.el > 89.6 ? 0 : Math.cos(m.el * RAD);
    this.k = m.k; this.cx = m.cx; this.cy = m.cy; this.cz = m.cz ?? 0; this.p = m.p ?? 0; this.D = m.D ?? 300; this.ox = this.W * (m.ox ?? .5); this.oy = this.H * (m.oy ?? .5);
  }
  /** metrdan ekranga */
  n(x: number, y: number, z = 0): P2 {
    const dx = x - this.cx, dy = y - this.cy, u = dx * this.ct + dy * this.st, v = -dx * this.st + dy * this.ct, h = z - this.cz;
    const w = this.p > .001 ? Math.max(.12, 1 + this.p * (v * this.cp - h * this.sp) / this.D) : 1;
    return [this.ox + this.k * u / w, this.oy - this.k * (v * this.sp + h * this.cp) / w];
  }
  /** (x, y) atrofida R metr va h balandlikdagi narsa kadrga tushadimi; tushmasa, chizib vaqt ketkazilmaydi */
  kadrda(x: number, y: number, R: number, h: number): boolean {
    if (this.p > .001) {   // perspektiva: orqada qolgani va yon tomonda qolgani
      const dx = x - this.cx, dy = y - this.cy, u = dx * this.ct + dy * this.st, v = -dx * this.st + dy * this.ct, uz = 1 + this.p * ((v + R) * this.cp + this.cz * this.sp) / this.D, yq = Math.max(.12, 1 + this.p * ((v - R) * this.cp - (h - this.cz) * this.sp) / this.D);
      return uz > .12 && this.ox + this.k * Math.min((u - R) / yq, (u - R) / uz) < this.W + 4 && this.ox + this.k * Math.max((u + R) / yq, (u + R) / uz) > -4;
    }
    const a = this.n(x, y), z = this.n(x, y, h), q = R * this.k + 4;
    return a[0] + q > 0 && a[0] - q < this.W && Math.max(a[1], z[1]) + q > 0 && Math.min(a[1], z[1]) - q < this.H;
  }
  /** kattaroq — uzoqroq */
  uzoq(x: number, y: number): number { return -(x - this.cx) * this.st + (y - this.cy) * this.ct; }
  private oldi(e: Qirra): boolean {
    const v = -e.nx * this.st + e.ny * this.ct; if (this.p < .02) return v < -.02;
    const dx = (e.a[0] + e.b[0]) / 2 - this.cx, dy = (e.a[1] + e.b[1]) / 2 - this.cy, u0 = e.nx * this.ct + e.ny * this.st;
    return u0 * -(dx * this.ct + dy * this.st) + v * (-this.D * this.cp / this.p - (-dx * this.st + dy * this.ct)) > .02;
  }
  rang(n: Rang | RGB, a = 1): string { return css(typeof n === 'string' ? this.r[n] : n, a); }

  /* ——— yoʻllar ——— */
  yol(r: readonly P2[], z = 0, yop = true): void { r.forEach((p, i) => { const q = this.n(p[0], p[1], z); if (i) this.c.lineTo(q[0], q[1]); else this.c.moveTo(q[0], q[1]); }); if (yop) this.c.closePath(); }
  soha(r: readonly P2[], f: Rang | RGB | null, o: { a?: number; c?: Rang; ca?: number; w?: number; z?: number } = {}): void {
    const { c } = this; c.beginPath(); this.yol(r, o.z ?? 0); if (f) { c.fillStyle = this.rang(f, o.a ?? 1); c.fill(); }
    if (o.c) { c.strokeStyle = this.rang(o.c, o.ca ?? 1); c.lineWidth = o.w ?? .7; c.stroke(); }
  }
  /** Siniq chiziqning [t0, t1] ulushi — qalam yurgandek chiziladi; oxirgi nuqtasini ekranda qaytaradi */
  qalam(P: readonly P2[], t1: number, o: { t0?: number; w?: number; c?: Rang; a?: number; z?: number; uzuq?: number[]; dum?: boolean } = {}): P2 {
    const { c } = this, S = P.map(p => this.n(p[0], p[1], o.z ?? 0)), d = S.slice(1).map((p, i) => Math.hypot(p[0] - S[i][0], p[1] - S[i][1])), L = d.reduce((s, v) => s + v, 0);
    const a = L * c01(o.t0 ?? 0), b = L * c01(t1); let s = 0, uch = S[0]; if (b - a < .05) return uch;
    c.save(); c.beginPath(); c.lineCap = o.dum ? 'round' : 'butt'; c.lineJoin = 'round';
    for (let i = 0; i < d.length; i++) {
      const x = Math.max(a, s), y = Math.min(b, s + d[i]);
      if (y > x && d[i] > 0) { const q0 = (x - s) / d[i], q1 = (y - s) / d[i], A = S[i], B = S[i + 1]; if (x === a || i === 0) c.moveTo(A[0] + (B[0] - A[0]) * q0, A[1] + (B[1] - A[1]) * q0); uch = [A[0] + (B[0] - A[0]) * q1, A[1] + (B[1] - A[1]) * q1]; c.lineTo(uch[0], uch[1]); }
      s += d[i];
    }
    c.strokeStyle = this.rang(o.c ?? 'ink', o.a ?? 1); c.lineWidth = o.w ?? .8; if (o.uzuq) c.setLineDash(o.uzuq); c.stroke(); c.restore(); return uch;
  }
  /** 58,6° shtrix: soha ustidan chapdan oʻngga yurib chiqadi */
  shtrix(r: readonly P2[], t: number, o: { q?: number; c?: Rang; a?: number; w?: number; z?: number } = {}): void {
    if (t <= 0) return; const { c } = this, S = r.map(p => this.n(p[0], p[1], o.z ?? 0)), x0 = Math.min(...S.map(p => p[0])), x1 = Math.max(...S.map(p => p[0])), y0 = Math.min(...S.map(p => p[1])), y1 = Math.max(...S.map(p => p[1])), h = y1 - y0, en = h / TG, q = o.q ?? 7;
    c.save(); c.beginPath(); this.yol(r, o.z ?? 0); c.clip(); c.beginPath(); const oxir = ora(x0 - en, x1, c01(t));
    for (let x = x0 - en; x <= oxir; x += q) { c.moveTo(x, y1); c.lineTo(x + en, y0); }
    c.strokeStyle = this.rang(o.c ?? 'ink', o.a ?? .32); c.lineWidth = o.w ?? .7; c.stroke(); c.restore();
  }

  /* ——— hajm ——— */
  private devor(e: Qirra, u0: number, z0: number, u1: number, z1: number): void {
    const A = this.n(e.a[0] + e.ux * u0, e.a[1] + e.uy * u0, z0), B = this.n(e.a[0] + e.ux * u1, e.a[1] + e.uy * u1, z0), C = this.n(e.a[0] + e.ux * u1, e.a[1] + e.uy * u1, z1), D = this.n(e.a[0] + e.ux * u0, e.a[1] + e.uy * u0, z1);
    this.c.moveTo(A[0], A[1]); this.c.lineTo(B[0], B[1]); this.c.lineTo(C[0], C[1]); this.c.lineTo(D[0], D[1]); this.c.closePath();
  }
  /** Bitta seksiya. q — tom konturi qalinligi, ulush — derazalar pastdan yuqoriga qancha qismi chizilgan */
  hajm(b: Bino, o: Hajm): void {
    const { h } = o; if (h < .05) return; const { c, r } = this, al = o.al ?? 1, atrof = b.tur === 'atrof', ink = o.rang ?? 'ink', usl = o.usl ?? b.usl, F = Math.max(1, Math.round(h / QV));
    if (this.cp > .02) for (const e of b.r.length > 4 ? [...b.e].sort((p, q) => this.uzoq((q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2) - this.uzoq((p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2)) : b.e) {   // ichki burchakli shaklda uzoq devor avval
      if (!this.oldi(e)) continue; const zn = e.nb >= 0 && o.H ? Math.max(0, Math.min(h, o.H(e.nb))) : 0; if (zn >= h - .05) continue;
      const L = c01((e.nx * this.sv[0] + e.ny * this.sv[1]) * 1.6), dev = aralash(r.soya, r.yoruq, L);
      c.beginPath(); this.devor(e, 0, zn, e.L, h); c.fillStyle = css(aralash(r.qogoz, dev, al)); c.fill();
      if (!atrof && e.L > 5) this.deraza(e, F, h, zn, L, al, usl, o.ulush ?? 1);
      c.beginPath(); this.devor(e, 0, zn, e.L, h); c.strokeStyle = this.rang(ink, (atrof ? .3 : .62) * al); c.lineWidth = atrof ? .6 : .75; c.stroke();
    }
    if (this.p > .02 && h > this.cz + this.D * this.sp / this.p) {   // koʻz tomdan pastda: tomning oʻzi koʻrinmaydi, faqat old devorlarning yuqori qirrasi
      c.beginPath(); for (const e of b.e) if (this.oldi(e)) { const A = this.n(e.a[0], e.a[1], h), B = this.n(e.b[0], e.b[1], h); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); } c.lineCap = 'round'; c.strokeStyle = this.rang(ink, atrof ? .38 * al : al); c.lineWidth = o.q ?? (atrof ? .6 : 1.6); c.stroke(); c.lineCap = 'butt'; return;
    }
    c.beginPath(); this.yol(b.r, h); c.fillStyle = css(aralash(r.qogoz, r.tom, al)); c.fill();
    c.beginPath(); const chok: Qirra[] = [];
    for (const e of b.e) { if (e.nb >= 0 && o.H && Math.abs(o.H(e.nb) - h) < .05) { chok.push(e); continue; } const A = this.n(e.a[0], e.a[1], h), B = this.n(e.b[0], e.b[1], h); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); }
    c.lineCap = 'round'; c.strokeStyle = this.rang(ink, atrof ? .38 * al : al); c.lineWidth = o.q ?? (atrof ? .6 : 1.3); c.stroke();
    if (chok.length) { c.beginPath(); for (const e of chok) { const A = this.n(e.a[0], e.a[1], h), B = this.n(e.b[0], e.b[1], h); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); } c.strokeStyle = this.rang(ink, .3 * al); c.lineWidth = .6; c.stroke(); }
    if (o.tan) { c.beginPath(); this.yol(b.r, h); if (this.cp > .02) for (const e of b.e) if (this.oldi(e)) this.devor(e, 0, 0, e.L, h); c.strokeStyle = this.rang(ink, o.tan * al); c.lineWidth = 1.6; c.stroke(); c.beginPath(); this.yol(b.r, h); c.lineWidth = 2.8; c.stroke(); }
    c.lineCap = 'butt';
    if (b.lift && o.lift !== false && this.k > .8 && this.cp > .02) this.quti(b.lift, h, h + 2.6, .7 * al);
    if (o.raqam && b.tur === 'uy') { const m = b.lift && o.lift !== false ? this.n(b.cx + b.e[0].ux * 6.5, b.cy + b.e[0].uy * 6.5, h) : this.n(b.cx, b.cy, h); this.yoz(String(F), m[0], m[1], { px: Math.min(13, Math.max(8.5, 5.2 * this.k)), w: 600, al: al * .85 }); }
  }
  private deraza(e: Qirra, F: number, h: number, zn: number, L: number, al: number, usl: number, ulush: number): void {
    const { c } = this, N = Math.max(1, Math.round(e.L / 3.3)), s = e.L / N, en = s * (usl === 1 ? .86 : usl === 2 ? .3 : .42), px = en * this.k * Math.abs(e.ux * this.ct + e.uy * this.st), tugal = F * c01(ulush);
    const a = (this.tun ? .34 : .3 - .1 * L) * al, qv = h / F;
    if (px < 1.15) {   // juda kichik — faqat qavat chiziqlari
      c.beginPath(); for (let j = 1; j < F; j++) { const z = j * qv; if (z < zn || j > tugal) continue; const A = this.n(e.a[0], e.a[1], z), B = this.n(e.b[0], e.b[1], z); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); }
      c.strokeStyle = this.rang('oyna', a * .8); c.lineWidth = .5; c.stroke(); return;
    }
    c.beginPath();
    for (let j = 0; j < F; j++) { const zb = (j + (j ? .3 : .16)) * qv; if (zb < zn || j >= tugal) continue; for (let i = 0; i < N; i++) this.devor(e, (i + .5) * s - en / 2, zb, (i + .5) * s + en / 2, (j + (usl === 1 ? .72 : .8)) * qv); }
    c.fillStyle = this.rang('oyna', a); c.fill();
    if (usl === 2) {   // balkonlar: har ikkinchi oʻqda qalin tekis plita
      c.beginPath(); for (let j = 1; j < F; j++) { const z = j * qv; if (z < zn || j >= tugal) continue; for (let i = 0; i < N; i += 2) this.devor(e, i * s + .3, z - .1, (i + 1) * s - .3, z + 1); }
      c.fillStyle = this.rang('ink', .82 * al); c.fill();
    }
  }
  quti(r: readonly P2[], z0: number, z1: number, al: number): void {
    const { c } = this, b = r.map((p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L; return { a: p, b: q, L, ux, uy, nx: uy, ny: -ux, nb: -1 } as Qirra; });
    for (const e of b) { if (!this.oldi(e)) continue; c.beginPath(); this.devor(e, 0, z0, e.L, z1); c.fillStyle = css(aralash(this.r.soya, this.r.yoruq, c01((e.nx * this.sv[0] + e.ny * this.sv[1]) * 1.6))); c.fill(); c.strokeStyle = this.rang('ink', al * .8); c.lineWidth = .55; c.stroke(); }
    this.soha(r, 'tom', { c: 'ink', ca: al, w: .65, z: z1 });
  }
  /** Yerga tushgan soya yoʻli (bir nechta hajm bitta fill bilan qoplanadi) */
  soyaYol(r: readonly P2[], h: number): void {
    const s: P2 = [-this.sv[0] / this.sv[2] * h, -this.sv[1] / this.sv[2] * h], S = r.map((p): P2 => [p[0] + s[0], p[1] + s[1]]); this.yol(r); this.yol(S);
    r.forEach((a, i) => { const j = (i + 1) % r.length, b = r[j], o = (b[0] - a[0]) * s[1] - (b[1] - a[1]) * s[0]; this.yol(o > 0 ? [a, b, S[j], S[i]] : [a, S[i], S[j], b]); });
  }
  soyalar(B: readonly { r: P2[]; h: number }[], a = 1, kes?: readonly P2[]): void {
    const { c } = this; c.save(); if (kes) { c.beginPath(); this.yol(kes); c.clip(); } c.beginPath(); for (const b of B) if (b.h > .3) this.soyaYol(b.r, b.h); c.fillStyle = this.tun ? `rgba(0,0,0,${.36 * a})` : `rgba(20,20,20,${.09 * a})`; c.fill(); c.restore();
  }
  daraxt(t: Daraxt, g = 1, al = 1): void {
    if (g < .03) return; const { c } = this, a = this.n(t.x, t.y), b = this.n(t.x, t.y, t.z * g), d = this.p > .02 ? Math.hypot(...this.farq(t.x, t.y, t.z)) : 1, r = Math.max(.4, t.r * g * this.k * d);
    if (this.cp > .05) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.strokeStyle = this.rang('ink', .6 * al); c.lineWidth = .7; c.stroke(); }
    c.beginPath(); c.arc(b[0], b[1], r, 0, 6.2832); c.fillStyle = css(aralash(this.r.qogoz, this.r.toj, al)); c.fill(); c.strokeStyle = this.rang('tojc', .85 * al); c.lineWidth = .7; c.stroke();
  }
  /** perspektivada shu nuqtadagi 1 m necha marta kichraygan */
  private farq(x: number, y: number, z: number): P2 { const A = this.n(x, y, z), B = this.n(x + this.ct, y + this.st, z); return [(B[0] - A[0]) / this.k, (B[1] - A[1]) / this.k]; }

  /* ——— yozuv, oʻlcham, kursor ——— */
  yoz(s: string, x: number, y: number, o: Yoz = {}): number {
    const { c } = this, px = o.px ?? 10.5; c.save(); c.font = `${o.w ?? 500} ${px}px ${o.mono ? '"IBM Plex Mono",ui-monospace,monospace' : 'Archivo,"Golos Text",system-ui,sans-serif'}`; c.textAlign = o.o === 'l' ? 'left' : o.o === 'r' ? 'right' : 'center'; c.textBaseline = 'middle';
    const w = c.measureText(s).width; if (o.fon) { const l = o.o === 'l' ? x : o.o === 'r' ? x - w : x - w / 2; c.fillStyle = this.rang('qogoz', .94 * (o.al ?? 1)); c.beginPath(); c.roundRect(l - 4, y - px * .78, w + 8, px * 1.56, 3); c.fill(); }
    c.fillStyle = this.rang(o.rang ?? 'ink', o.al ?? 1); c.fillText(s, x, y + px * .04); c.restore(); return w;
  }
  /** Oʻlcham chizigʻi: uchlarida 58,6° kertik, oʻrtasida son; a, b — ekran nuqtalari */
  chizgich(a: P2, b: P2, s: string, t = 1, o: { c?: Rang; w?: number; al?: number; yon?: P2 } = {}): void {
    if (t <= 0) return; const { c } = this, q: P2 = [ora(a[0], b[0], yum(t)), ora(a[1], b[1], yum(t))], rn = o.c ?? 'ink', kr = 4.2, dx = kr / Math.hypot(1, TG), dy = dx * TG;
    c.save(); c.globalAlpha *= o.al ?? 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(q[0], q[1]); c.strokeStyle = this.rang(rn); c.lineWidth = o.w ?? .9; c.stroke();
    c.beginPath(); for (const p of [a, q]) { c.moveTo(p[0] - dx, p[1] + dy); c.lineTo(p[0] + dx, p[1] - dy); } c.lineWidth = 1.9; c.stroke(); c.restore();
    if (s) this.yoz(s, (a[0] + q[0]) / 2 + (o.yon?.[0] ?? 0), (a[1] + q[1]) / 2 + (o.yon?.[1] ?? 0), { mono: true, px: 10.5, w: 500, rang: rn, fon: true, al: c01(t * 3) * (o.al ?? 1) });
  }
  /** Vinoska: nuqtadan 58,6° chiziq, keyin gorizontal tokcha va ustida yozuv */
  vinoska(p: P2, s: string, t: number, o: { h?: number; en?: number; yon?: 1 | -1; w?: number; rang?: Rang } = {}): void {
    if (t <= 0) return; const { c } = this, y = o.yon ?? 1, h = o.h ?? 26, a = yum(orq(t, 0, .5)), b = yum(orq(t, .4, .9)), q: P2 = [p[0] + y * h * a / TG, p[1] - h * a]; c.save(); c.font = `${o.w ?? 600} 10.5px Archivo,"Golos Text",system-ui,sans-serif`; const en = o.en ?? c.measureText(s).width + 6;
    c.beginPath(); c.arc(p[0], p[1], 2, 0, 6.2832); c.fillStyle = this.rang(o.rang ?? 'ink'); c.fill(); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); if (b > 0) c.lineTo(q[0] + y * en * b, q[1]); c.strokeStyle = this.rang(o.rang ?? 'ink'); c.lineWidth = .9; c.lineJoin = 'miter'; c.stroke(); c.restore();
    if (s && b > .5) this.yoz(s, q[0] + y * 3, q[1] - 9, { o: y > 0 ? 'l' : 'r', w: o.w ?? 600, al: orq(b, .5, 1), rang: o.rang, fon: true });
  }
  /** Sichqoncha koʻrsatkichi; bos: 0…1 — bosish toʻlqini */
  kursor(p: P2, bos = 0, al = 1): void {
    if (al <= 0) return; const { c } = this; c.save(); c.globalAlpha = al;
    if (bos > 0 && bos < 1) { c.beginPath(); c.arc(p[0], p[1], 3 + 11 * yum(bos), 0, 6.2832); c.strokeStyle = this.rang('ink', 1 - bos); c.lineWidth = 1.4; c.stroke(); }
    const s = bos > 0 && bos < .4 ? .9 : 1; c.translate(p[0], p[1]); c.scale(s, s); c.beginPath(); ([[0, 0], [0, 14.2], [3.5, 11.2], [5.9, 16.4], [8.2, 15.3], [5.8, 10.3], [10.3, 9.9]] as P2[]).forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath();
    c.fillStyle = this.rang('ink'); c.fill(); c.strokeStyle = this.rang('qogoz'); c.lineWidth = 1.3; c.lineJoin = 'round'; c.stroke(); c.restore();
  }
  /** Chizish xochi: chizma asbobi yoqilganda kursor shunday */
  xoch(p: P2, bos = 0, al = 1): void {
    if (al <= 0) return; const { c } = this; c.save(); c.globalAlpha = al; c.strokeStyle = this.rang('ink'); c.lineWidth = 1.1; c.beginPath(); c.moveTo(p[0] - 10, p[1]); c.lineTo(p[0] - 3, p[1]); c.moveTo(p[0] + 3, p[1]); c.lineTo(p[0] + 10, p[1]); c.moveTo(p[0], p[1] - 10); c.lineTo(p[0], p[1] - 3); c.moveTo(p[0], p[1] + 3); c.lineTo(p[0], p[1] + 10); c.stroke();
    if (bos > 0 && bos < 1) { c.beginPath(); c.arc(p[0], p[1], 3 + 10 * yum(bos), 0, 6.2832); c.globalAlpha = al * (1 - bos); c.stroke(); } c.restore();
  }
  /** Qalam bilan bir harakatda chizilgan belgi */
  belgi(p: P2, o: number, t: number, w = 3, rn: Rang = 'ink'): void {
    if (t <= 0) return; const { c } = this, P: P2[] = [[-.95 * o, .02 * o], [-.28 * o, .7 * o], [-.28 * o + 1.62 * o / TG * 1.12, .7 * o - 1.62 * o]]; const L1 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), L2 = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]), s = (L1 + L2) * c01(t), a = Math.min(1, s / L1), b = c01((s - L1) / L2);
    c.save(); c.translate(p[0], p[1]); c.beginPath(); c.moveTo(P[0][0], P[0][1]); c.lineTo(ora(P[0][0], P[1][0], a), ora(P[0][1], P[1][1], a)); if (b > 0) c.lineTo(ora(P[1][0], P[2][0], b), ora(P[1][1], P[2][1], b)); c.strokeStyle = this.rang(rn); c.lineWidth = w; c.lineJoin = 'miter'; c.stroke(); c.restore();
  }
}
