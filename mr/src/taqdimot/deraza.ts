/**
 * 22.12.2026 (egasi, «Mijozga taqdimot», 2-bosqich): istalgan deraza oldidan manzara.
 * Derazalar chizilgan devorlardan olinadi (model.ts): mijoz ekranda qaysi derazani bossa, oʻsha ochiladi.
 * Xona va mebel chizilmaydi (egasi qarori, 22.12): ular Binokorda.
 * Sof modul. Koordinatalar — mahalliy metr: [x (sharq), y (shimol), h (balandlik)]; sahna oʻqlari: x — sharq, y — balandlik, z = −shimol.
 */
import type { Plane, Vector3 } from 'three';
import type { Project } from '../core/doc';
import { centroid, frame, type XY } from '../core/geo';
import { bLevels } from '../core/levels';
import { pointIn } from '../core/plan';
import { isSlant } from '../core/slant';
import { tierParts } from '../core/tiers';
import type { Prism } from '../core/sun';
import { qiyaTom, type Hajm, type Nuqta } from './joylar';
import type { Devor, Qism, Toj } from './model';

/** Bitta deraza */
export interface Oyna {
  bino: string; /** yerdan, 1 dan (stilobat qavatlari bilan) */ qavat: number;
  /** devor yuzasida, derazaning oʻrtasi, pol sathida */ p: Nuqta; /** qaragan tomoni */ n: XY; /** qavat balandligi */ h: number;
  /** chizilgan oyna: eni, pastki va ustki cheti poldan, m */ en: number; past: number; ust: number;
}
type Yer = (x: number, y: number) => number;
/** Nur yoʻlidagi hajm; qiya tomning uchburchaklari alohida (oʻrta qismi balandroq, chetidan orqasi koʻrinadi) */
interface Tosqich { r: XY[]; z0: number; z1: number; c: XY; R: number; tom: number[] }

/** Kamera poldan shuncha baland — tik turgan odam koʻzi */
export const KOZ = 1.6;
/** Roʻparasi shundan yaqin devor bilan toʻsilgan deraza ochilmaydi */
const OCHIQ = 3;

/** Har pogʻona alohida hajm: kamera terrasa ustidan oʻta oladi, nur pastki pogʻona ustidan koʻradi. Qiya kesilgan binoda pogʻonalar usti qiya yuza bilan
 *  yopilgan — u bitta toʻliq hajm */
export function pogonalar(doc: Project, H: Yer = () => 0): Hajm[] {
  const L = frame(doc.origin).toLocal, S = doc.settings;
  return doc.buildings.filter(b => b.floors > 0 && b.footprint.length > 2).flatMap(b => {
    const r = b.footprint.map(L), g = Math.min(...r.map(p => H(p[0], p[1]))), V = bLevels(S, b), l = tierParts(r, b.floors, isSlant(b.slant) && b.slant.mode !== 'pogona' ? undefined : b.tiers), tom = qiyaTom(l[l.length - 1].ring, b, S.floorHeight), f1 = tom?.f ?? b.floors;
    return l.filter(t => t.f0 < f1).map(t => { const eng = tom && t.f1 >= f1 ? { tom } : null; return { id: b.id, r: t.ring, asos: g + V.at(t.f0), tepa: g + V.at(Math.min(t.f1, f1)) + (eng?.tom.h ?? 0), ...eng }; });
  });
}

/** Nur (p dan d yoʻnalishda) toʻsiqqa necha metrda kiradi; a dan yaqini va chek dan uzogʻi hisobga olinmaydi, tegmasa — Infinity */
function kirish(t: Tosqich, p: Nuqta, d: Nuqta, a: number, chek: number): number {
  const [px, py, pz] = p, [dx, dy, dz] = d, g = Math.hypot(dx, dy), cx = t.c[0] - px, cy = t.c[1] - py; if (g < 1e-6 || Math.abs(cx * dy - cy * dx) > t.R * g) return Infinity;
  const orta = (cx * dx + cy * dy) / (g * g), yarim = t.R / g; if (orta + yarim < a || orta - yarim > chek) return Infinity;
  let eng = Infinity, v0 = a, v1 = chek;
  if (Math.abs(dz) < 1e-9) { if (pz <= t.z0 || pz >= t.z1) v1 = -1; } else { const q = (t.z0 - pz) / dz, w = (t.z1 - pz) / dz; v0 = Math.max(v0, Math.min(q, w)); v1 = Math.min(v1, Math.max(q, w)); }
  if (v1 > v0) {
    const k: number[] = [];
    for (let i = 0, j = t.r.length - 1; i < t.r.length; j = i++) {
      const [ax, ay] = t.r[j], [bx, by] = t.r[i], s0 = dx * (ay - py) - dy * (ax - px), s1 = dx * (by - py) - dy * (bx - px); if (s0 >= 0 === s1 >= 0) continue;
      const u = s0 / (s0 - s1), x = ax + (bx - ax) * u - px, y = ay + (by - ay) * u - py; k.push((x * dx + y * dy) / (g * g));
    }
    k.sort((x, y) => x - y); for (let i = 0; i + 1 < k.length; i += 2) { const s = Math.max(v0, k[i]); if (Math.min(v1, k[i + 1]) - s > 1e-3) { eng = s; break; } }
  }
  for (let i = 0; i + 8 < t.tom.length; i += 9) { const s = uchburchak(t.tom, i, p, d); if (s > a && s < chek && s < eng) eng = s; }
  return eng;
}
/** Nur va uchburchak (T dagi i-oʻrindan 9 son): masofa */
function uchburchak(T: number[], i: number, p: Nuqta, d: Nuqta): number {
  const e = [T[i + 3] - T[i], T[i + 4] - T[i + 1], T[i + 5] - T[i + 2]], f = [T[i + 6] - T[i], T[i + 7] - T[i + 1], T[i + 8] - T[i + 2]], h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], m = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(m) < 1e-9) return Infinity;
  const s = [p[0] - T[i], p[1] - T[i + 1], p[2] - T[i + 2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / m; if (u < 0 || u > 1) return Infinity;
  const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / m; return v < 0 || u + v > 1 ? Infinity : (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / m;
}

export interface DerazaManba {
  /** derazali devorlar (yengilModel) */ devor: Devor[]; /** yer sathi */ H?: Yer; /** loyihadan tashqari binolar */ atrof?: Prism[]; /** daraxt tojlari */ toj?: Toj[]; /** model qismlari: balkon va quyosh toʻsgichlari shulardan */ jism?: Qism[];
}
export class Derazalar {
  private pol = new Map<string, { z0: number; l: number[] }>();
  private tosiq: Tosqich[];
  private devor: Devor[];
  private quti: Float32Array[] | null = null;
  readonly H: Yer;
  constructor(private doc: Project, private m: DerazaManba) {
    const H = this.H = m.H ?? (() => 0), L = frame(doc.origin).toLocal, reja = new Map<string, XY[]>();
    for (const b of doc.buildings) { const r = b.footprint.map(L), g = Math.min(...r.map(p => H(p[0], p[1]))), V = bLevels(doc.settings, b); reja.set(b.id, r); this.pol.set(b.id, { z0: b.z0 ?? 0, l: Array.from({ length: b.floors + 1 }, (_, f) => g + V.at(f)) }); }
    // tayyor oynalar reja uchlari tartibida chizilgan: ichkariga qarab qolgan normal tashqariga buriladi
    this.devor = m.devor.map(v => (v.tayyor && reja.has(v.bino) && pointIn([(v.a[0] + v.b[0]) / 2 + v.n[0] * 0.3, (v.a[1] + v.b[1]) / 2 + v.n[1] * 0.3], [reja.get(v.bino)!]) ? { ...v, n: [-v.n[0], -v.n[1]] } : v));
    const t = (r: XY[], z0: number, z1: number, tom: number[] = []): Tosqich => { const c = centroid(r); return { r, z0, z1, c, R: Math.max(...r.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))) + 0.01, tom }; };
    this.tosiq = [...pogonalar(doc, H).map(h => t(h.r, h.asos, h.tepa - (h.tom?.h ?? 0), h.tom?.uch.map((v, i) => (i % 3 === 2 ? v + h.tepa - h.tom!.h : v)))), ...(m.atrof ?? []).map(q => t(q.ring, -1e3, q.top))];
  }
  /** Nur yoʻlidagi birinchi binogacha masofa */
  private nur(p: Nuqta, d: Nuqta, a: number, chek: number): number { let s = Infinity; for (const t of this.tosiq) s = Math.min(s, kirish(t, p, d, a, Math.min(chek, s))); return s; }

  /** Devordagi i-deraza, f-qavat */
  private oyna(v: Devor, i: number, f: number): Oyna {
    const q = this.pol.get(v.bino)!, pol = q.l[f], t = (i + 0.5) / v.k, L = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]), fh = this.doc.settings.floorHeight;
    // rasmdagi qator devor ostidan boshlab har qavat balandligida takrorlanadi: baland 1-qavatda ham oyna chizilgan joyida belgilanadi
    const s = (v.tayyor ? v.z0 : v.z0 + Math.round((pol - v.z0) / fh) * fh) - pol;
    return { bino: v.bino, qavat: q.z0 + f + 1, p: [v.a[0] + (v.b[0] - v.a[0]) * t, v.a[1] + (v.b[1] - v.a[1]) * t, pol], n: v.n, h: q.l[f + 1] - pol, en: v.oyna.w * L / v.k, past: s + v.oyna.sill, ust: s + v.oyna.head };
  }
  /** Devor boʻlagidagi qavatlar */
  private qavatlar(v: Devor): number[] {
    const l = this.pol.get(v.bino)?.l; if (!l) return []; if (v.tayyor) { let f = -1; while (f + 2 < l.length && l[f + 1] <= v.z0 + 0.05) f++; return f < 0 ? [] : [f]; }
    return l.slice(0, -1).flatMap((z, f) => (z >= v.z0 - 0.1 && l[f + 1] <= v.z1 + 0.1 ? [f] : []));
  }
  /** Oldi ochiqmi: tutash bino yoki tor oraliqqa qaragan deraza manzara bermaydi */
  private ochiq(o: Oyna): boolean { return this.nur([o.p[0] + o.n[0] * 0.05, o.p[1] + o.n[1] * 0.05, o.p[2] + KOZ], [o.n[0], o.n[1], 0], 0, OCHIQ) === Infinity; }

  /** Ekranda bosilgan nuqta: nur (sahna oʻqlarida) qaysi derazaga tushadi. kes — bino kesimi: olib tashlangan tomoni hisobga olinmaydi */
  tanla(bosh: Vector3, yon: Vector3, kes?: Plane): Oyna | null {
    const p: Nuqta = [bosh.x, -bosh.z, bosh.y], d: Nuqta = [yon.x, -yon.z, yon.y]; let a = 0, chek = 1e5;
    if (kes) { const k = kes.distanceToPoint(bosh), q = kes.normal.dot(yon), t = -k / q; if (k < 0) { if (q <= 1e-9) return null; a = t; } else if (q < -1e-9) chek = t; }
    let eng: { v: Devor; t: number; u: number; z: number } | null = null;
    for (const v of this.devor) {
      const q = d[0] * v.n[0] + d[1] * v.n[1]; if (q > -1e-4) continue; const t = ((v.a[0] - p[0]) * v.n[0] + (v.a[1] - p[1]) * v.n[1]) / q; if (t < a || t > (eng?.t ?? chek)) continue;
      const z = p[2] + d[2] * t; if (z < v.z0 || z > v.z1) continue; const ex = v.b[0] - v.a[0], ey = v.b[1] - v.a[1], u = ((p[0] + d[0] * t - v.a[0]) * ex + (p[1] + d[1] * t - v.a[1]) * ey) / (ex * ex + ey * ey); if (u >= 0 && u <= 1) eng = { v, t, u, z };
    }
    if (!eng || this.nur(p, d, a, eng.t - 0.06) < Infinity) return null;
    const { v, u, z } = eng, l = this.qavatlar(v), pol = this.pol.get(v.bino)!.l, f = v.tayyor ? l[0] : l.find(f => z >= pol[f] - 1e-6 && z < pol[f + 1]); if (f === undefined) return null;
    const o = this.oyna(v, Math.min(v.k - 1, Math.floor(u * v.k)), f); return this.ochiq(o) ? o : null;
  }
  /** Shu qavatdagi, shu tomonga qaragan derazalar, `at` ga yaqinidan boshlab. chek — rejada shundan uzogʻi olinmaydi */
  private qator(bino: string, qavat: number, at: XY, n: XY, chek = Infinity): { o: Oyna; m: number }[] {
    const f = qavat - 1 - (this.pol.get(bino)?.z0 ?? 0), l: { o: Oyna; m: number }[] = [];
    for (const v of this.devor) if (v.bino === bino && v.n[0] * n[0] + v.n[1] * n[1] > 0.98 && this.qavatlar(v).includes(f)) for (let i = 0; i < v.k; i++) { const o = this.oyna(v, i, f), m = Math.hypot(o.p[0] - at[0], o.p[1] - at[1]); if (m <= chek) l.push({ o, m }); }
    return l.sort((x, y) => x.m - y.m);
  }
  /** Ulardan eng yaqin ochigʻi */
  yaqin(bino: string, qavat: number, at: XY, n: XY, chek?: number): Oyna | null { return this.qator(bino, qavat, at, n, chek).find(x => this.ochiq(x.o))?.o ?? null; }
  /** Taqdimot oʻzi ochadigan deraza: eng yaqini, lekin oldini yaqin daraxt toʻssa — 15 metrgacha yonrogʻi */
  manzarali(bino: string, qavat: number, at: XY, n: XY): Oyna | null {
    let eng: Oyna | null = null, b = Infinity;
    for (const { o, m } of this.qator(bino, qavat, at, n)) { if (eng && m > 15) break; const s = this.tosilgan(o) + m * 0.0013; if (s < b && this.ochiq(o)) { eng = o; b = s; } }
    return eng;
  }
  /** Yaqin daraxt tojlari manzaraning qancha qismini yopadi (kadr oʻrtasidan 45° gacha, 30 metrgacha) */
  private tosilgan(o: Oyna): number {
    let s = 0; for (const t of this.m.toj ?? []) { const x = t.x - o.p[0], y = -t.z - o.p[1], a = x * o.n[0] + y * o.n[1], yon = Math.abs(y * o.n[0] - x * o.n[1]); if (a > 0.5 && yon < a && a < 30) s += Math.min(1, t.r / Math.hypot(a, yon, t.h - o.p[2] - KOZ)) ** 2; }
    return s;
  }
  /** Oʻsha derazaning ustidagi va ostidagilari — qavatlar roʻyxati, pastdan yuqoriga */
  ustun(o: Oyna): Oyna[] {
    const q = this.pol.get(o.bino)!; return q.l.slice(0, -1).flatMap((_, f) => { const qavat = q.z0 + f + 1, x = qavat === o.qavat ? o : this.yaqin(o.bino, qavat, [o.p[0], o.p[1]], o.n, 8); return x ? [x] : []; });
  }

  /** Balkon, lodjiya yoki quyosh toʻsgichi devordan qancha chiqqan: kamera undan ozgina tashqarida turadi, m */
  chet(o: Oyna): number {
    this.quti ??= (this.m.jism ?? []).flatMap(q => { if (!q.nusxa) return []; q.geo.computeBoundingBox(); const b = q.geo.boundingBox!; return b.min.x > -0.51 && b.max.x < 0.51 && b.max.x > 0.49 && b.max.y > 0.49 && b.max.z > 0.49 ? [q.nusxa.mat.subarray(0, q.nusxa.soni * 16)] : []; });
    let d = 0; const [px, py, pz] = o.p, [nx, ny] = o.n;
    for (const M of this.quti) for (let k = 0; k < M.length; k += 16) {
      const x = M[k + 12] - px, y = -M[k + 14] - py, z = M[k + 13] - pz, yarim = (ex: number, ey: number, ez: number): number => (Math.abs(M[k] * ex - M[k + 2] * ey + M[k + 1] * ez) + Math.abs(M[k + 4] * ex - M[k + 6] * ey + M[k + 5] * ez) + Math.abs(M[k + 8] * ex - M[k + 10] * ey + M[k + 9] * ez)) / 2;
      const hz = yarim(0, 0, 1); if (z + hz < 0.2 || z - hz > 2.6) continue; const s = x * nx + y * ny, hn = yarim(nx, ny, 0); if (s - hn < -0.5 || s + hn > 2.2 || s + hn <= d) continue;
      if (Math.abs(-x * ny + y * nx) - yarim(-ny, nx, 0) < o.en / 2 + 0.4) d = s + hn;
    }
    return Math.max(0.5, d + 0.15);
  }
  /** Roʻparadagi binogacha, koʻz balandligida, m; 200 metrgacha bino boʻlmasa — null */
  qarshi(o: Oyna): number | null {
    let s = Infinity; for (const g of [-12, -6, 0, 6, 12]) { const c = Math.cos(g * Math.PI / 180), w = Math.sin(g * Math.PI / 180); s = Math.min(s, this.nur([o.p[0], o.p[1], o.p[2] + KOZ], [o.n[0] * c - o.n[1] * w, o.n[1] * c + o.n[0] * w, 0], 0.05, 200)); }
    return s < Infinity ? s : null;
  }
  /** Shu derazadan nechta daraxt koʻrinadi: 120 metrgacha, bino toʻsmagan */
  daraxt(o: Oyna): number {
    const e: Nuqta = [o.p[0] + o.n[0] * 0.5, o.p[1] + o.n[1] * 0.5, o.p[2] + KOZ]; let n = 0;
    for (const t of this.m.toj ?? []) {
      const x = t.x - e[0], y = -t.z - e[1], z = t.h - e[2], g = Math.hypot(x, y), m = Math.hypot(g, z); if (g > 120 || g < 0.1 || x * o.n[0] + y * o.n[1] < g * 0.342 || -z > g * 1.73) continue;   // qiya qaraganda 70° gacha, pastga 60° gacha
      if (this.nur(e, [x / m, y / m, z / m], 0, m - t.r) === Infinity) n++;
    }
    return n;
  }
}
