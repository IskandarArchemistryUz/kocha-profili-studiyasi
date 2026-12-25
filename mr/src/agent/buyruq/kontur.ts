/**
 * Ushlangan obyektning chizma konturi: sahna ustidagi 2D SVG. Bitta qalin chiziq (tom, koʻcha yoki daha cheti) va ingichkalari (kameraga qaragan devorlar).
 * Bosib turilganda qalamdek chiziladi, qoʻyib yuborilsa qaytib ketadi. Taklifda yangi shakl tutash, eskisi ingichka uzuq chiziq.
 * Koʻrsatkich atrofidagi halqa kontur bilan birga toʻladi va ushlangach vinoska chiqadigan nuqtaga yigʻiladi.
 */
import { bkHajmlar, chokmi } from '../../core/bkshakl';
import type { Project } from '../../core/doc';
import { frame, signedArea, type XY } from '../../core/geo';
import { bLevels } from '../../core/levels';
import { profileById, profileWidth } from '../../core/profiles';
import { tierParts } from '../../core/tiers';
import type { Manba, Ushlangan } from './nima';

export type P3 = [number, number, number];
export type Ekran = (ps: P3[]) => ({ x: number; y: number } | null)[];
export type Balandlik = (x: number, y: number) => number;
/** z0, z1 — sahna balandligida; tom — eng yuqori hajm: halqasi toʻliq koʻrinadi */
export interface Hajm { ring: XY[]; z0: number; z1: number; tom: boolean }
/** yer — yer ustida yotgan yopiq chiziqlar */
export interface Shakl { hajm: Hajm[]; yer: P3[][] }

const NS = 'http://www.w3.org/2000/svg', ORA = 14;
const kichik = (r: XY[], H: Balandlik): number => Math.min(...r.map(p => H(p[0], p[1])));
/** Yer ustidagi chiziq: relyefga yopishishi uchun har 14 m da nuqta */
function yerga(l: XY[], H: Balandlik, yopiq: boolean): P3[] {
  const out: P3[] = [], n = l.length;
  for (let i = 0; i < (yopiq ? n : n - 1); i++) { const a = l[i], b = l[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / ORA)); for (let j = 0; j < k; j++) { const x = a[0] + (b[0] - a[0]) * j / k, y = a[1] + (b[1] - a[1]) * j / k; out.push([x, y, H(x, y) + 0.35]); } }
  if (!yopiq) { const p = l[n - 1]; out.push([p[0], p[1], H(p[0], p[1]) + 0.35]); }
  return out;
}
/** Oʻqdan ikki yonga w/2: koʻcha tasmasining cheti (burchaklarda bissektrisa boʻyicha) */
export function tasma(ax: XY[], w: number): XY[] {
  const L: XY[] = [], R: XY[] = [], n = ax.length, yon = (i: number): XY => { const a = ax[i], b = ax[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; };
  for (let i = 0; i < n; i++) { const a = yon(Math.max(0, i - 1)), b = yon(Math.min(n - 2, i)), k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]), m: XY = [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; L.push([ax[i][0] + m[0] * w / 2, ax[i][1] + m[1] * w / 2]); R.push([ax[i][0] - m[0] * w / 2, ax[i][1] - m[1] * w / 2]); }
  return [...L, ...R.reverse()];
}

/** Hujjatdagi binolarning shakli (id boʻyicha) */
export function binoShakl(doc: Project, ids: Iterable<string>, H: Balandlik): Shakl {
  const fr = frame(doc.origin), S = new Set(ids), hajm: Hajm[] = [];
  for (const b of doc.buildings) { if (!S.has(b.id)) continue; const r = b.footprint.map(fr.toLocal) as XY[], g = kichik(r, H), L = bLevels(doc.settings, b), ps = bkHajmlar(b, r) ?? tierParts(r, b.floors, b.tiers).map(p => ({ ring: p.ring, z0: L.at(p.f0), z1: L.at(p.f1) })); ps.forEach((p, i) => hajm.push({ ring: p.ring, z0: g + p.z0, z1: g + p.z1, tom: i === ps.length - 1 })); }
  return { hajm, yer: [] };
}
export function kochaShakl(doc: Project, ids: Iterable<string>, H: Balandlik): Shakl {
  const fr = frame(doc.origin), S = new Set(ids); return { hajm: [], yer: doc.streets.filter(s => S.has(s.id)).map(s => yerga(tasma(s.axis.map(fr.toLocal) as XY[], profileWidth(profileById(s.profile))), H, true)) };
}
export function shakl(doc: Project, u: Ushlangan, m: Manba, H: Balandlik): Shakl {
  if (u.tur === 'bino') return binoShakl(doc, u.ids as string[], H);
  if (u.tur === 'kocha') return kochaShakl(doc, u.ids as string[], H);
  if (u.tur === 'daha') return { hajm: [], yer: m.dahalar().filter(d => u.ids.includes(d.nom)).map(d => yerga(d.ring, H, true)) };
  if (u.tur === 'atrof') return { hajm: u.ids.flatMap(id => { const b = m.bino(id as number); if (!b) return []; const g = kichik(b.ring, H); return [{ ring: b.ring, z0: g, z1: g + b.h, tom: true }]; }), yer: [] };
  return { hajm: [], yer: u.ids.flatMap(id => { const y = m.yol(id as number); return y ? [yerga(tasma(y.pts, y.en), H, true)] : []; }) };
}
export const dahaShakl = (r: XY[][], H: Balandlik): Shakl => ({ hajm: [], yer: r.map(x => yerga(x, H, true)) });
export const qosh = (...s: Shakl[]): Shakl => ({ hajm: s.flatMap(x => x.hajm), yer: s.flatMap(x => x.yer) });

type Q = { x: number; y: number } | null;
const s1 = (v: number): string => v.toFixed(1);
function yol(q: Q[], yopiq = false): string { let s = '', bor = false; for (const p of q) { if (!p) { bor = false; continue; } s += `${bor ? 'L' : 'M'}${s1(p.x)} ${s1(p.y)}`; bor = true; } return yopiq && q.every(Boolean) && q.length > 2 ? `${s}Z` : s; }
const yuza = (q: Q[]): number => { let a = 0; for (let i = 0; i < q.length; i++) { const p = q[i], r = q[(i + 1) % q.length]; if (!p || !r) return 0; a += p.x * r.y - r.x * p.y; } return a / 2; };
/** Haqiqiy burchakmi: yoysimon devorning mayda burilishlarida (25° gacha) tik chiziq chizilmaydi */
const burchak = (c: XY[], i: number): boolean => { const n = c.length, a = c[(i + n - 1) % n], b = c[i], d = c[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - b[0], d[1] - b[1]], l = Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]); return !l || Math.abs(u[0] * v[1] - u[1] * v[0]) / l > 0.42 || u[0] * v[0] + u[1] * v[1] < 0; };
/** qalin — asosiy kontur, nozik — kameraga qaragan devorlar; nuqta — ekrandagi hamma nuqtalar (karta shularni yopmasin) */
export function chizma(s: Shakl, ekran: Ekran): { qalin: string; nozik: string; nuqta: { x: number; y: number }[] } {
  let qalin = '', nozik = ''; const nuqta: { x: number; y: number }[] = [], ol = (q: Q[]): Q[] => { for (const p of q) if (p) nuqta.push(p); return q; };
  for (const r of s.yer) qalin += yol(ol(ekran(r)), true);
  for (const h of s.hajm) {
    const c = signedArea(h.ring) >= 0 ? h.ring : [...h.ring].reverse(), n = c.length, ust = ol(ekran(c.map(p => [p[0], p[1], h.z1] as P3))), past = ol(ekran(c.map(p => [p[0], p[1], h.z0] as P3)));
    // tashqaridan qaralganda devor chap past → oʻng past → oʻng yuqori tartibida: ekranda (y pastga) manfiy yuza
    const chok = c.map((_, i) => chokmi(c, i, 0.03)), old = c.map((_, i) => !chok[i] && yuza([past[i], past[(i + 1) % n], ust[(i + 1) % n], ust[i]]) < -0.5), tepadan = yuza(ust) < 0;
    if (h.tom && tepadan) qalin += chok.some(Boolean) ? c.map((_, i) => (chok[i] ? '' : yol([ust[i], ust[(i + 1) % n]]))).join('') : yol(ust, true); else for (let i = 0; i < n; i++) if (old[i]) qalin += yol([ust[i], ust[(i + 1) % n]]);
    for (let i = 0; i < n; i++) { if (!old[i]) continue; if (!old[(i - 1 + n) % n]) nozik += yol([ust[i], past[i]]); const j = (i + 1) % n; nozik += yol(!old[j] || burchak(c, j) ? [past[i], past[j], ust[j]] : [past[i], past[j]]); }
  }
  return { qalin, nozik, nuqta };
}

const p = (c: string, uzun = true): SVGPathElement => { const e = document.createElementNS(NS, 'path'); e.setAttribute('class', c); if (uzun) e.setAttribute('pathLength', '1'); return e; };
const aylana = (c: string): SVGCircleElement => { const e = document.createElementNS(NS, 'circle'); e.setAttribute('class', c); return e; };
/** Halqa radiusi: barmoq ostida koʻrinishi uchun kattaroq */
const HALQA = 21, HALQA_B = 40;
export class Kontur {
  readonly el = document.createElementNS(NS, 'svg');
  private eskiP = p('kt-e', false);
  private fon = p('kt-f'); private fon2 = p('kt-f n'); private qal = p('kt-q'); private noz = p('kt-n');
  private hal = document.createElementNS(NS, 'g'); private hal0 = document.createElementNS(NS, 'g'); private yoy = aylana('kt-y');
  private s: Shakl | null = null; private eski: Shakl | null = null; private t = 0;
  /** ekrandagi nuqtalar: karta joyini tanlash uchun */
  nuqta: { x: number; y: number }[] = [];
  constructor(private ekran: Ekran) { this.el.setAttribute('class', 'kt'); this.el.setAttribute('aria-hidden', 'true'); this.yoy.setAttribute('pathLength', '1'); this.yoy.setAttribute('transform', 'rotate(-90)'); this.hal.setAttribute('class', 'kt-h'); this.hal0.append(aylana('kt-hf'), aylana('kt-hi'), this.yoy); this.hal.append(this.hal0); this.el.append(this.eskiP, this.fon, this.fon2, this.noz, this.qal, this.hal); }
  /** Kutish: kontur ms ichida chizilib boʻladi; joy (sahnaga nisbatan) berilsa, oʻsha yerda halqa ham toʻladi */
  chiz(s: Shakl, ms: number, joy: { x: number; y: number; barmoq: boolean } | null = null): void {
    this.hal.style.display = joy ? '' : 'none'; if (joy) { this.hal.setAttribute('transform', `translate(${s1(joy.x)} ${s1(joy.y)})`); for (const c of this.hal0.children) c.setAttribute('r', String(joy.barmoq ? HALQA_B : HALQA)); }
    clearTimeout(this.t); this.s = s; this.eski = null; this.el.classList.remove('on', 'tayyor'); this.yangila(); this.el.style.setProperty('--ms', `${ms}ms`); void this.el.getBoundingClientRect(); this.el.classList.add('on');
    this.t = window.setTimeout(() => this.el.classList.add('tayyor'), ms);
  }
  /** Kutish bekor boʻldi: chiziq qaytib ketadi */
  qayt(): void { clearTimeout(this.t); this.el.classList.remove('on', 'tayyor'); this.t = window.setTimeout(() => { this.s = null; this.yangila(); }, 180); }
  /** Harakatsiz: ushlangan obyekt yoki taklif; eski — uzuq chiziq */
  koz(s: Shakl | null, eski: Shakl | null = null): void { clearTimeout(this.t); this.s = s; this.eski = eski; this.el.classList.toggle('on', !!s); this.el.classList.toggle('tayyor', !!s); this.yangila(); }
  /** Kamera oʻzgardi */
  yangila(): void {
    const c = this.s ? chizma(this.s, this.ekran) : null, e = this.eski ? chizma(this.eski, this.ekran) : null; this.nuqta = c?.nuqta ?? [];
    for (const [x, d] of [[this.fon, c?.qalin], [this.qal, c?.qalin], [this.fon2, c?.nozik], [this.noz, c?.nozik], [this.eskiP, e ? e.qalin + e.nozik : '']] as const) x.setAttribute('d', d ?? '');
  }
}
