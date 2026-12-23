/**
 * 22.12.2026 («Mijozga taqdimot», 1-bosqich): bir koʻrinishdan ikkinchisiga uchish yoʻli.
 * Kamera binoga kirmaydi, daraxt ichidan oʻtmaydi; yaqin joyga past, uzoqqa tomlar ustidan boradi; 2,2–5,4 soniya.
 * Yoʻl — kub egri chiziq: tutqichlari turlicha nomzodlar sanaladi, toʻsiqsizlaridan eng qisqasi olinadi.
 * Sahna oʻqlari: x — sharq, y — balandlik, z = −shimol.
 */
import { Vector3 } from 'three';
import type { Prism } from '../core/sun';
import { AKSO_PIT, AKSO_YAW, type Hajm, type Joy, type Nuqta } from './joylar';

/** Kamera holati. tv — kadr yarim balandligi (tangens), sy — tik siljish (ikki nuqtali perspektiva), uz — aksonometriya masofasi (0 — oddiy) */
export interface Hol { p: Vector3; yaw: number; pit: number; tv: number; sy: number; uz: number; /** uchib chiqish / kirish yoʻnalishi */ chiq?: Vector3; /** yuqoridan qaraydigan koʻrinish */ baland?: boolean }
export interface Yol { /** davomiyligi, soniya */ T: number; /** t — vaqt ulushi 0…1 */ at(t: number): Hol }

const cheg = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v)), PI2 = Math.PI * 2;
export const silliq = (a: number, b: number, v: number): number => { const t = cheg((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Burchak farqi −π…π */
export const qisqa = (d: number): number => { d = (d + Math.PI) % PI2; if (d < 0) d += PI2; return d - Math.PI; };
export const sahnaga = ([x, y, h]: Nuqta): Vector3 => new Vector3(x, h, -y);
/** Qarash yoʻnalishi: burilish (yaw) va egilishdan (pit) */
export const yonalish = (yaw: number, pit: number): Vector3 => new Vector3(-Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit));

/** Aksonometriya: uz — kamera masofasi, katta boʻlgan sari parallel proyeksiyaga yaqin */
export function aksoHol(j: Joy, uz = j.akso!.uz): Hol {
  return { p: sahnaga(j.akso!.markaz).addScaledVector(yonalish(AKSO_YAW, AKSO_PIT), -uz), yaw: AKSO_YAW, pit: AKSO_PIT, tv: j.akso!.s / uz, sy: 0, uz, baland: true };
}
/** Koʻrinish kamerasi. Kadr — Labdagi «Kadr» bilan bir xil ulush (0,92) */
export function joyHol(j: Joy): Hol {
  if (j.akso) return aksoHol(j);
  const p = sahnaga(j.p), d = sahnaga(j.t).sub(p), gor = Math.hypot(d.x, d.z), yaw = Math.atan2(-d.x, -d.z), tv = 0.92 * 12 / j.obj, chiq = j.chiq && sahnaga(j.chiq), baland = j.id === 'qush' || j.id === 'dron';
  return j.ikki ? { p, yaw, pit: 0, tv, sy: cheg(d.y / gor, -36 / j.obj, 36 / j.obj), uz: 0, chiq, baland } : { p, yaw, pit: Math.atan2(d.y, gor), tv, sy: 0, uz: 0, chiq, baland };
}

/** Toʻsiqlar: binolar hajmi, daraxt tojlari (sahna oʻqlarida), yer sathi va loyiha atrofidagi mavjud binolar (120 metrgacha) */
export class Tosiq {
  private b: (Hajm & { x0: number; x1: number; y0: number; y1: number })[];
  /** loyihaning eng baland tomi */ readonly tepa: number;
  constructor(binolar: Hajm[], private daraxt: { x: number; h: number; z: number; r: number }[] = [], private H: (x: number, y: number) => number = () => 0, atrof: Prism[] = []) {
    const quti = (b: Hajm) => { const xs = b.r.map(p => p[0]), ys = b.r.map(p => p[1]); return { ...b, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }, l = binolar.map(quti);
    const x0 = Math.min(...l.map(b => b.x0)) - 120, x1 = Math.max(...l.map(b => b.x1)) + 120, y0 = Math.min(...l.map(b => b.y0)) - 120, y1 = Math.max(...l.map(b => b.y1)) + 120;
    this.b = [...l, ...atrof.map(q => quti({ id: '', r: q.ring, asos: -1e3, tepa: q.top })).filter(b => b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1)];
    this.tepa = Math.max(0, ...binolar.map(b => b.tepa));
  }
  /** Nuqta binoga m metrdan yaqinmi */
  bino(v: Vector3, m: number): boolean {
    const x = v.x, y = -v.z;
    for (const b of this.b) {
      if (v.y > b.tepa + m || v.y < b.asos - m || x < b.x0 - m || x > b.x1 + m || y < b.y0 - m || y > b.y1 + m) continue;
      let ich = false; const r = b.r;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [ax, ay] = r[j], [bx, by] = r[i]; if ((by > y) !== (ay > y) && x < (ax - bx) * (y - by) / (ay - by) + bx) ich = !ich;
        const ux = bx - ax, uy = by - ay, t = cheg(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1), 0, 1); if (Math.hypot(x - ax - ux * t, y - ay - uy * t) < m) return true;
      }
      if (ich) return true;
    }
    return false;
  }
  /** Yerga tegib qoladi (tepalik) */
  yer(v: Vector3): boolean { return v.y < this.H(v.x, -v.z) + 0.9; }
  toj(v: Vector3, m = 0.6): boolean { for (const d of this.daraxt) { const x = v.x - d.x, y = v.y - d.h, z = v.z - d.z, r = d.r + m; if (x * x + y * y + z * z < r * r) return true; } return false; }
}

const kub = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number, o = new Vector3()): Vector3 => { const s = 1 - t; return o.set(0, 0, 0).addScaledVector(a, s * s * s).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t * t * t); };
/** Tekis qoʻzgʻalish, uzoq va yumshoq toʻxtash */
const yumsh = (t: number): number => 1 - Math.pow(1 - Math.pow(t, 1.75), 2.7);

export function yol(A: Hol, B: Hol, tosiq: Tosiq): Yol {
  const a = A.p, d = B.p, uz = a.distanceTo(d), oraga = d.clone().sub(a).setY(0);
  if (uz < 0.05) return { T: qisqa(B.yaw - A.yaw) ** 2 + (B.pit - A.pit) ** 2 > 1e-4 ? 0.8 : 0, at: t => { const s = silliq(0, 1, t); return { p: d.clone(), yaw: A.yaw + qisqa(B.yaw - A.yaw) * s, pit: A.pit + (B.pit - A.pit) * s, tv: A.tv + (B.tv - A.tv) * s, sy: A.sy + (B.sy - A.sy) * s, uz: 0 }; } };
  const tutqich = (h: Hol, boshqa: Vector3, teskari: boolean): Vector3[] => {
    if (h.chiq) return [h.chiq.clone().normalize()];
    if (h.baland) return [boshqa.clone().normalize().multiplyScalar(0.8)];
    const old = yonalish(h.yaw, 0), yon = new Vector3(old.z, 0, -old.x), l = [new Vector3(0, 0.01, 0), old.clone().negate(), yon, yon.clone().negate()];
    if (!teskari) l.push(old); return l;
  };
  type Nomzod = { narx: number; b: Vector3; c: Vector3; xato: number };
  let eng: Nomzod | null = null; const v = new Vector3(), N = 60, past0 = Math.min(a.y, d.y) - 0.45;
  const sina = (kotar: number[]): void => {
    const ulush = uz < 60 ? [0.3, 0.55] : [0.22, 0.4];
    for (const qa of tutqich(A, oraga, false)) for (const qb of tutqich(B, oraga.clone().negate(), true)) for (const K of kotar) for (const u of ulush) {
      const La = A.chiq ? cheg(uz * 0.35, 9, 26) : uz * u, Lb = B.chiq ? cheg(uz * 0.35, 9, 26) : uz * u, b = a.clone().addScaledVector(qa, La), c = d.clone().addScaledVector(qb, Lb);
      if (!A.baland) b.y += K; if (!B.baland) c.y += A.baland ? K * 0.8 + 6 : K;
      let narx = K * 0.5, xato = 0, ox = a.x, oy = a.y, oz = a.z;
      for (let i = 1; i < N; i++) {
        kub(a, b, c, d, i / N, v); narx += Math.hypot(v.x - ox, v.y - oy, v.z - oz); ox = v.x; oy = v.y; oz = v.z; if (eng && narx >= eng.narx) break;
        const da = v.distanceTo(a), db = v.distanceTo(d); if (v.y < past0 || tosiq.yer(v)) narx += 200;
        if (tosiq.bino(v, Math.min(1.8, da * 0.3, db * 0.3))) { narx += 4000; xato++; } else if (da > 3 && db > 3 && tosiq.bino(v, Math.min(6.5, da * 0.3, db * 0.3))) narx += 2.6;
        if (da > 1.5 && db > 1.5 && tosiq.toj(v)) narx += 9;
      }
      if (!eng || narx < eng.narx) eng = { narx, b, c, xato };
    }
  };
  sina([0, 1.5, 4, 8, 13, 20, 30, 42, 58, 78]);
  if (eng!.xato) sina([110, 150, 210, 300].map(k => k + tosiq.tepa * 0.5));   // baland yoki zich qurilish: undan ham yuqoridan
  const { b, c } = eng!, M = 160, uzl = new Float64Array(M + 1), o = a.clone(); for (let i = 1; i <= M; i++) { kub(a, b, c, d, i / M, v); uzl[i] = uzl[i - 1] + v.distanceTo(o); o.copy(v); }
  // yoʻl boʻylab teng taqsim: tezlik sakramaydi
  const jam = uzl[M], ulushT = (s: number): number => { const x = s * jam; let l = 0, r = M; while (r - l > 1) { const m = (l + r) >> 1; if (uzl[m] <= x) l = m; else r = m; } return (l + (x - uzl[l]) / (uzl[r] - uzl[l] || 1)) / M; };
  // qarash: yoʻl oʻrtasida boriladigan joyga, oxirida koʻrinish kadriga
  const yB = A.yaw + qisqa(B.yaw - A.yaw), orta = kub(a, b, c, d, ulushT(0.5)), nish = d.clone().addScaledVector(yonalish(B.yaw, 0), B.baland ? B.p.y * 0.8 : 18); nish.y = B.baland ? B.p.y * 0.2 : Math.min(d.y, 6);
  const q = nish.sub(orta), gor = Math.hypot(q.x, q.z), sr = (A.yaw + yB) / 2; let yM = gor < 4 ? sr : sr + cheg(qisqa(Math.atan2(-q.x, -q.z) - sr), -1.7, 1.7), pM = gor < 1 ? (A.pit + B.pit) / 2 : cheg(Math.atan2(q.y, gor), -1.1, 0.1);
  if (jam < 26) { yM = sr; pM = (A.pit + B.pit) / 2; }
  const kv = (x: number, m: number, y: number, t: number) => { const s = 1 - t; return x * s * s + 2 * m * s * t + y * t * t; };
  return {
    T: cheg(1.3 + 0.22 * Math.sqrt(jam) + 0.42 * Math.abs(yB - A.yaw), 2.2, 5.4),
    at: t => { const s = yumsh(cheg(t, 0, 1)); return { p: kub(a, b, c, d, ulushT(s)), yaw: kv(A.yaw, yM, yB, s), pit: kv(A.pit, pM, B.pit, s), tv: Math.exp(Math.log(A.tv) * (1 - s) + Math.log(B.tv) * s), sy: A.sy * (1 - s) + B.sy * s, uz: 0 }; },
  };
}

/** Derazadan derazaga, bitta fasadda (boshqa qavat yoki yonidagi deraza): kamera devordan 1,7 m uzoqlashadi, balkon plitasi va toʻsiqni aylanib oʻtadi, soʻng yaqinlashadi */
export function siljish(A: Hol, B: Hol): Yol {
  const a = A.p, uz = a.distanceTo(B.p), n = yonalish(B.yaw, 0), dy = qisqa(B.yaw - A.yaw), or = (x: number, y: number, s: number): number => x + (y - x) * s;
  return {
    T: cheg(0.55 + uz * 0.1, 0.6, 2.4),
    at: t => { const s = silliq(0, 1, t), p = a.clone().lerp(B.p, s); return { p: p.addScaledVector(n, 1.7 * silliq(0, 1.2, uz * s) * silliq(0, 1.2, uz * (1 - s))), yaw: A.yaw + dy * s, pit: or(A.pit, B.pit, s), tv: or(A.tv, B.tv, s), sy: or(A.sy, B.sy, s), uz: 0 }; },
  };
}
