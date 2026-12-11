/**
 * Toposyomka importi (08.12.2026, 1-bosqich; egasi: shaharsoz savoli — «toposyomkani yuklasam relyef qiyaliklari bilan toʻgʻri koʻtariladimi»).
 * Fayl (CSV/TXT nuqtalar yoki DXF: 3D gorizontallar, otmetka nuqtalari, otmetka yozuvlari) → nuqtalar (WGS84 + balandlik)
 * → TIN (Delaunay) → relyef toʻri: s'yomka hududida TIN qiymati, chetida plitka relyefiga silliq oʻtish.
 * Natija — oddiy `TerrainGrid`: 3D, gorizontallar, nishab, vertikal reja (10-qadam) hech oʻzgarishsiz shu toʻrdan oʻqiydi.
 * Sof funksiyalar (DOM yoʻq) — sinovda va workerda ishlaydi.
 */
import Delaunator from 'delaunator';
import type { LngLat } from './doc';
import { utmToLngLat } from './userlayers';
import type { TerrainGrid } from '../context/tiles';

/* ---------- 1. Fayl tahlili ---------- */

/** Fayldan oʻqilgan xom maʼlumot: koordinatalar fayl tizimida (a, b) — DXF da doim (sharq, shimol), CSV da ustunlar tartibida */
export interface TopoRaw {
  format: 'csv' | 'dxf';
  /** nuqtalar: [a, b, z] ketma-ket */
  pts: number[];
  /** gorizontallar va boshqa 3D chiziqlar: har biri [a, b, z] ketma-ket */
  lines: number[][];
  /** balandlik manbasi: geometriya (Z) yoki otmetka yozuvlari (DXF TEXT) */
  zFrom: 'geom' | 'text';
  /** CSV sarlavhasidan aniqlangan ustun tartibi: 'en' — sharq birinchi, 'ne' — shimol birinchi (geodezik X), null — nomaʼlum */
  order: 'en' | 'ne' | null;
  warn: string[];
}

export const TOPO_ACCEPT = '.dxf,.csv,.txt,.xyz,.pts';
/** Nuqtalar chegarasi (brauzer xotirasi va TIN tezligi) */
export const TOPO_MAX_PTS = 300_000;

const num = (s: string): number => Number(s.trim().replace(',', '.'));
const isNum = (s: string) => /^[+-]?(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/.test(s.trim());

/** CSV / TXT: «X Y Z», «N E Z», «nom X Y Z kod» (PNEZD). Ajratgich — vergul, nuqtali vergul, tab yoki boʻsh joy */
export function parseTopoCsv(text: string): TopoRaw {
  const rows = text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  // vergul — ajratgich, agar qatorda ≥ 2 ta boʻlsa; aks holda (nuqtali vergul, tab, boʻsh joy bilan) — kasr vergul boʻlishi mumkin
  const sep = (l: string) => { if (l.includes(';')) return /;/; if (l.includes('\t')) return /\t/; const w = l.split(/\s+/); if (w.length >= 3 && w.filter(isNum).length >= 3) return /\s+/; return (l.match(/,/g)?.length ?? 0) >= 2 ? /,/ : /\s+/; };
  let order: TopoRaw['order'] = null;
  const parsed: number[][] = [];
  for (const l of rows) {
    const t = l.split(sep(l)).map(s => s.trim()).filter(s => s !== '');
    const nums = t.filter(isNum);
    if (nums.length < 3) {
      // sarlavha: «X;Y;Z», «Point,Northing,Easting,Elevation», «E N H»
      if (!parsed.length && !order) {
        const H = t.map(s => s.toLowerCase());
        const iE = H.findIndex(s => /^(e|east|easting|y|у)$/.test(s) ), iN = H.findIndex(s => /^(n|north|northing|x|х)$/.test(s));
        const iX = H.indexOf('x'), iY = H.indexOf('y');
        // «X / Y» noaniq: GIS da X — sharq, geodeziyada (Credo, Oʻzbekiston amaliyoti) X — shimol. Tartib null qoldiriladi:
        // UTM / WGS84 da ikkalasi sinab koʻriladi, mahalliy tizimda — geodezik (X shimol); foydalanuvchi «X ↔ Y» bilan almashtiradi
        if (iX >= 0 && iY >= 0) order = null;
        else if (iE >= 0 && iN >= 0 && !H.includes('x')) order = iE < iN ? 'en' : 'ne';
        if (H.some(s => /north|easting/.test(s)) && iE >= 0 && iN >= 0) order = iE < iN ? 'en' : 'ne';
      }
      continue;
    }
    parsed.push(t.map(s => (isNum(s) ? num(s) : NaN)));
  }
  // ustunlar soni rejimi: ≥ 4 son — birinchisi nuqta raqami (PNEZ), 3 — (a, b, z)
  const cnt = new Map<number, number>();
  for (const r of parsed) { const k = r.filter(Number.isFinite).length; cnt.set(k, (cnt.get(k) ?? 0) + 1); }
  const mode = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const pts: number[] = [];
  for (const r of parsed) {
    const v = r.filter(Number.isFinite);
    if (v.length < 3) continue;
    const o = mode >= 4 && v.length >= 4 && Number.isFinite(r[0]) ? 1 : 0;
    pts.push(v[o], v[o + 1], v[o + 2]);
  }
  const warn: string[] = [];
  if (parsed.length - pts.length / 3 > 0) warn.push(`${parsed.length - pts.length / 3} ta qator oʻqilmadi`);
  return { format: 'csv', pts, lines: [], zFrom: 'geom', order, warn };
}

/** DXF (ASCII): POINT, LWPOLYLINE (38 — balandlik), POLYLINE/VERTEX, LINE, 3DFACE, INSERT, SPLINE, TEXT/MTEXT (otmetka yozuvi) */
export function parseTopoDxf(text: string): TopoRaw {
  const L = text.split(/\r?\n/);
  const pairs: [number, string][] = [];
  for (let i = 0; i + 1 < L.length; i += 2) { const c = parseInt(L[i].trim(), 10); if (Number.isNaN(c)) { i -= 1; continue; } pairs.push([c, L[i + 1]]); }
  // faqat ENTITIES boʻlimi (bloklar taʼrifi — BLOCKS — takrorlanmasin)
  let s = 0, e = pairs.length;
  for (let i = 0; i < pairs.length - 1; i++) if (pairs[i][0] === 0 && pairs[i][1].trim() === 'SECTION' && pairs[i + 1][0] === 2 && pairs[i + 1][1].trim() === 'ENTITIES') { s = i + 2; break; }
  for (let i = s; i < pairs.length; i++) if (pairs[i][0] === 0 && pairs[i][1].trim() === 'ENDSEC') { e = i; break; }
  const pts: number[] = [], lines: number[][] = [], texts: number[] = [];
  let poly: { z: number; v: number[]; is3d: boolean } | null = null;
  const flushPoly = () => { if (poly && poly.v.length >= 6) lines.push(poly.v); poly = null; };
  for (let i = s; i < e;) {
    const type = pairs[i][1].trim(); let j = i + 1;
    const g: [number, string][] = [];
    while (j < e && pairs[j][0] !== 0) { g.push(pairs[j]); j++; }
    i = j;
    const f = (c: number, d = 0) => { const p = g.find(x => x[0] === c); return p ? num(p[1]) : d; };
    switch (type) {
      case 'POINT': case 'INSERT': pts.push(f(10), f(20), f(30)); break;
      case 'LINE': lines.push([f(10), f(20), f(30), f(11), f(21), f(31)]); break;
      case '3DFACE': for (const k of [0, 1, 2, 3]) pts.push(f(10 + k), f(20 + k), f(30 + k)); break;
      case 'LWPOLYLINE': {
        const z = f(38), v: number[] = []; let x: number | null = null;
        for (const [c, val] of g) { if (c === 10) x = num(val); else if (c === 20 && x != null) { v.push(x, num(val), z); x = null; } }
        if (f(70) & 1 && v.length >= 6) v.push(v[0], v[1], v[2]);
        if (v.length >= 6) lines.push(v);
        break;
      }
      case 'POLYLINE': flushPoly(); poly = { z: f(30), v: [], is3d: !!(f(70) & 8) }; break;
      case 'VERTEX': if (poly) { const p = poly as { z: number; v: number[]; is3d: boolean }; p.v.push(f(10), f(20), p.is3d || f(30) ? f(30) : p.z); } break;
      case 'SEQEND': flushPoly(); break;
      case 'SPLINE': {
        const v: number[] = []; let x: number | null = null, y: number | null = null;
        for (const [c, val] of g) { if (c === 10) x = num(val); else if (c === 20) y = num(val); else if (c === 30 && x != null && y != null) { v.push(x, y, num(val)); x = y = null; } }
        if (v.length >= 6) lines.push(v);
        break;
      }
      case 'TEXT': case 'MTEXT': {
        const raw = (g.find(x => x[0] === 1)?.[1] ?? '').replace(/\\[A-Za-z][^;]*;|[{}]/g, '').trim();
        if (/^[+-]?\d{1,4}[.,]\d{1,3}$/.test(raw)) texts.push(f(10), f(20), num(raw));
        break;
      }
    }
  }
  flushPoly();
  // geometriyada balandlik bormi (Z ≠ 0)? Yoʻq boʻlsa — otmetka yozuvlari
  const nz = (a: number[]) => { let k = 0; for (let q = 2; q < a.length; q += 3) if (a[q] !== 0) k++; return k; };
  const geomZ = nz(pts) + lines.reduce((a, l) => a + nz(l), 0);
  const warn: string[] = [];
  if (geomZ >= 10) {
    // Z = 0 boʻlgan obyektlar (bino konturlari, ramka) — relyef emas
    const P: number[] = []; for (let q = 0; q < pts.length; q += 3) if (pts[q + 2] !== 0) P.push(pts[q], pts[q + 1], pts[q + 2]);
    const Ls = lines.filter(l => nz(l) * 3 === l.length);
    return { format: 'dxf', pts: P, lines: Ls, zFrom: 'geom', order: 'en', warn };
  }
  if (texts.length >= 3) { warn.push('Geometriyada balandlik yoʻq — otmetka yozuvlari (TEXT) ishlatildi: yozuvning qoʻyilish nuqtasi = otmetka nuqtasi.'); return { format: 'dxf', pts: texts, lines: [], zFrom: 'text', order: 'en', warn }; }
  return { format: 'dxf', pts: [], lines: [], zFrom: 'geom', order: 'en', warn };
}

export function parseTopo(name: string, text: string): TopoRaw {
  const ext = (name.split('.').pop() ?? '').toLowerCase();
  if (ext === 'dxf' || /^\s*0\s*\r?\n\s*SECTION/.test(text.slice(0, 200))) return parseTopoDxf(text);
  return parseTopoCsv(text);
}

/* ---------- 2. Koordinata tizimi va joylashuv ---------- */

export type TopoCrs = 'wgs84' | `utm${number}` | 'mahalliy';
export interface TopoPlan {
  /** WGS84 dagi nuqtalar: [lng, lat, z] ketma-ket (gorizontallar zichlashtirilgan) */
  xyz: number[];
  crs: TopoCrs;
  /** ustunlar almashtirildimi (shimol birinchi) */
  swapped: boolean;
  nPts: number; nLines: number;
  zmin: number; zmax: number;
  /** nuqtalar qutisi (WGS84): [gʻarb, janub, sharq, shimol] */
  bbox: [number, number, number, number];
  /** mahalliy tizimda: s'yomka markazining fayldagi (sharq, shimol) koordinatasi — shahar xotirasi uchun */
  loc?: { e: number; n: number };
  warn: string[];
}

const latK = (lat: number) => 111_320 * Math.cos(lat * Math.PI / 180);
const KY = 111_132;
const median = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

/**
 * Xom maʼlumot → WGS84. Tizim avtomatik: graduslar yoki UTM (Oʻzbekiston zonalari va loyiha zonasi) — natija loyiha joyidan ≤ 30 km boʻlsa.
 * Topilmasa — «mahalliy» (shahar / qurilish tizimi): s'yomka markazi `anchor` ga qoʻyiladi, oʻqlar shimolga (taxminiy joylashuv).
 * swap — foydalanuvchi ustunlarni almashtirdi (CSV: X shimol / sharq).
 */
export function planTopo(raw: TopoRaw, anchor: LngLat, swap?: boolean): TopoPlan {
  const warn = [...raw.warn];
  // 2.1 balandlik boʻyicha keskin xatolar (0, 9999, −32768) — mediana ± 500 m
  const allZ: number[] = []; for (let q = 2; q < raw.pts.length; q += 3) allZ.push(raw.pts[q]); for (const l of raw.lines) for (let q = 2; q < l.length; q += 3) allZ.push(l[q]);
  // «0» — koʻpincha balandligi yozilmagan nuqta (Oʻzbekistonda sath doim > 0)
  const mz = median(allZ), okZ = (z: number) => Number.isFinite(z) && Math.abs(z - mz) <= 500 && !(z === 0 && Math.abs(mz) > 50);
  let dropped = 0;
  const pts: number[] = []; for (let q = 0; q < raw.pts.length; q += 3) { if (okZ(raw.pts[q + 2]) && Number.isFinite(raw.pts[q]) && Number.isFinite(raw.pts[q + 1])) pts.push(raw.pts[q], raw.pts[q + 1], raw.pts[q + 2]); else dropped++; }
  const lines = raw.lines.map(l => { const o: number[] = []; for (let q = 0; q < l.length; q += 3) if (okZ(l[q + 2])) o.push(l[q], l[q + 1], l[q + 2]); else dropped++; return o; }).filter(l => l.length >= 6);
  if (dropped) warn.push(`${dropped} ta nuqta balandligi keskin farq qiladi (mediana ${mz.toFixed(1)} m dan > 500 m yoki 0) — tashlandi`);
  if (pts.length / 3 + lines.reduce((a, l) => a + l.length / 3, 0) < 3) throw new Error('Faylda balandlikli nuqta yoki gorizont topilmadi (kamida 3 ta nuqta kerak)');

  // 2.2 tizimni aniqlash: fayl qutisi markazi loyiha joyiga yaqin tushadigan birinchi variant
  let A0 = Infinity, B0 = Infinity, A1 = -Infinity, B1 = -Infinity;
  const ext = (a: number, b: number) => { if (a < A0) A0 = a; if (a > A1) A1 = a; if (b < B0) B0 = b; if (b > B1) B1 = b; };
  for (let q = 0; q < pts.length; q += 3) ext(pts[q], pts[q + 1]); for (const l of lines) for (let q = 0; q < l.length; q += 3) ext(l[q], l[q + 1]);
  const ca = (A0 + A1) / 2, cb = (B0 + B1) / 2;
  const near = (p: LngLat) => Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.hypot((p[0] - anchor[0]) * latK(anchor[1]), (p[1] - anchor[1]) * KY) <= 30_000;
  const z0 = Math.min(60, Math.max(1, Math.floor((anchor[0] + 180) / 6) + 1));
  const zones = [...new Set([z0, 42, 41, z0 - 1, z0 + 1, 43, 40])].filter(z => z >= 1 && z <= 60);
  type T = { crs: TopoCrs; swapped: boolean; T: (a: number, b: number) => LngLat };
  const tries = (sw: boolean): T | null => {
    const E = sw ? cb : ca, N = sw ? ca : cb;
    if (Math.abs(E) <= 180 && Math.abs(N) <= 90 && near([E, N])) return { crs: 'wgs84', swapped: sw, T: (a, b) => (sw ? [b, a] : [a, b]) };
    if (anchor[1] >= 0) for (const z of zones) if (near(utmToLngLat(E, N, z))) return { crs: `utm${z}`, swapped: sw, T: (a, b) => (sw ? utmToLngLat(b, a, z) : utmToLngLat(a, b, z)) };
    return null;
  };
  // tartib: foydalanuvchi tanlovi → sarlavha → avval (sharq, shimol), keyin almashtirilgan
  const pref = swap != null ? swap : raw.order === 'ne';
  let t: T | null = tries(pref) ?? (swap == null ? tries(!pref) : null);
  let loc: { e: number; n: number } | undefined;
  if (!t) {
    // mahalliy tizim: CSV da sarlavhasiz — geodezik tartib (X shimol), DXF da — (sharq, shimol)
    const sw = swap != null ? swap : raw.format === 'csv' && raw.order == null ? true : raw.order === 'ne';
    const E0 = sw ? cb : ca, N0 = sw ? ca : cb, kx = latK(anchor[1]);
    loc = { e: E0, n: N0 };
    t = { crs: 'mahalliy', swapped: sw, T: (a, b) => { const e = (sw ? b : a) - E0, n = (sw ? a : b) - N0; return [anchor[0] + e / kx, anchor[1] + n / KY]; } };
    warn.push('Koordinata tizimi aniqlanmadi (WGS84 / UTM emas) — mahalliy tizim deb olindi: s\'yomka markazi uchastka markaziga qoʻyildi, burilishsiz. Joylashuv taxminiy.');
  }

  // 2.3 WGS84 ga, gorizontallar zichlashtiriladi (TIN gorizont boʻylab ketishi uchun) — har ~2 m
  const xyz: number[] = [];
  let zmin = Infinity, zmax = -Infinity, W = Infinity, S = Infinity, Ea = -Infinity, Nn = -Infinity;
  const put = (p: LngLat, z: number) => {
    xyz.push(Math.round(p[0] * 1e8) / 1e8, Math.round(p[1] * 1e8) / 1e8, Math.round(z * 1000) / 1000);
    if (z < zmin) zmin = z; if (z > zmax) zmax = z; if (p[0] < W) W = p[0]; if (p[0] > Ea) Ea = p[0]; if (p[1] < S) S = p[1]; if (p[1] > Nn) Nn = p[1];
  };
  for (let q = 0; q < pts.length; q += 3) put(t.T(pts[q], pts[q + 1]), pts[q + 2]);
  const kx = latK(anchor[1]), D = 2;
  for (const l of lines) {
    let prev: LngLat | null = null, pz = 0;
    for (let q = 0; q < l.length; q += 3) {
      const p = t.T(l[q], l[q + 1]), z = l[q + 2];
      if (prev) {
        const d = Math.hypot((p[0] - prev[0]) * kx, (p[1] - prev[1]) * KY), k = Math.min(500, Math.floor(d / D));
        for (let s = 1; s < k; s++) { const u = s / k; put([prev[0] + (p[0] - prev[0]) * u, prev[1] + (p[1] - prev[1]) * u], pz + (z - pz) * u); }
      }
      put(p, z); prev = p; pz = z;
      if (xyz.length / 3 > TOPO_MAX_PTS) break;
    }
    if (xyz.length / 3 > TOPO_MAX_PTS) { warn.push(`Nuqtalar ${TOPO_MAX_PTS.toLocaleString('ru-RU')} tadan oshdi — qolgani tashlandi`); break; }
  }
  if (t.crs !== 'mahalliy' && !near([(W + Ea) / 2, (S + Nn) / 2])) warn.push('S\'yomka loyiha joyidan uzoqda');
  return { xyz, crs: t.crs, swapped: t.swapped, nPts: pts.length / 3, nLines: lines.length, zmin, zmax, bbox: [W, S, Ea, Nn], ...(loc ? { loc } : {}), warn };
}

/* ---------- 3. Hujjatdagi tavsif ---------- */

/** Loyihada saqlanadigan tavsif; nuqtalarning oʻzi — IndexedDB da (`putLayerData(doc.id, id, …)`), hujjat yengil qoladi */
export interface TopoMeta {
  id: string;
  name: string;
  crs: TopoCrs;
  swapped: boolean;
  nPts: number; nLines: number;
  zmin: number; zmax: number;
  bbox: [number, number, number, number];
  added: string;
  /** mahalliy tizim: s'yomka markazi fayl koordinatalarida (shahar xotirasi) */
  loc?: { e: number; n: number };
  /** 11.12: foydalanuvchi joylashi (sudrash / 2 nuqta / shahar xotirasi) — bbox markazi atrofida */
  fit?: TopoFit;
}
export function cleanTopo(t: unknown): TopoMeta | null {
  const o = t as Partial<TopoMeta> | null;
  if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !/^topo_[\w-]{1,40}$/.test(o.id)) return null;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const bb = Array.isArray(o.bbox) && o.bbox.length === 4 && o.bbox.every(v => typeof v === 'number' && Number.isFinite(v)) ? o.bbox as TopoMeta['bbox'] : [0, 0, 0, 0] as TopoMeta['bbox'];
  const crs = typeof o.crs === 'string' && /^(wgs84|mahalliy|utm\d{1,2})$/.test(o.crs) ? o.crs as TopoCrs : 'mahalliy';
  const loc = o.loc && Number.isFinite(o.loc.e) && Number.isFinite(o.loc.n) ? { e: +o.loc.e, n: +o.loc.n } : null, fit = cleanFit(o.fit);
  return { id: o.id, name: String(o.name ?? '').slice(0, 120), crs, swapped: o.swapped === true, nPts: n(o.nPts), nLines: n(o.nLines), zmin: n(o.zmin), zmax: n(o.zmax), bbox: bb, added: String(o.added ?? '').slice(0, 30), ...(loc ? { loc } : {}), ...(fit ? { fit } : {}) };
}
/* ---------- 3a. Joyiga qoʻyish (11.12; egasi: «hamma ham geodezistdan UTM olib bera olmaydi — Labda toʻgʻrilash oson boʻlsin») ---------- */

/**
 * Siljish (metr: sharq, shimol) va burilish (gradus, soat millariga teskari) — s'yomka bbox markazi atrofida.
 * Masshtab yoʻq: geodezik s'yomka metrda, faqat joyi va burchagi nomaʼlum.
 */
export interface TopoFit { dx: number; dy: number; rot: number; how: 'qol' | 'nuqta' | 'shahar'; err?: number }
export function cleanFit(f: unknown): TopoFit | null {
  const o = f as Partial<TopoFit> | null;
  if (!o || typeof o !== 'object') return null;
  const ok = (v: unknown, m: number) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m;
  if (!ok(o.dx, 50_000) || !ok(o.dy, 50_000) || !ok(o.rot, 360)) return null;
  const how = o.how === 'nuqta' || o.how === 'shahar' ? o.how : 'qol';
  const r = (v: number, k: number) => Math.round(v * k) / k;
  return { dx: r(o.dx!, 1000), dy: r(o.dy!, 1000), rot: r(o.rot!, 1e5), how, ...(ok(o.err, 1e4) ? { err: r(o.err!, 1000) } : {}) };
}
export const topoCenter = (bb: TopoMeta['bbox']): LngLat => [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
/** Bitta nuqtani joylash: asl (fit siz) WGS84 → joylangan WGS84 */
export function fitPoint(p: LngLat, c: LngLat, f: Pick<TopoFit, 'dx' | 'dy' | 'rot'>): LngLat {
  const kx = latK(c[1]), a = f.rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const x = (p[0] - c[0]) * kx, y = (p[1] - c[1]) * KY;
  return [c[0] + (x * cs - y * sn + f.dx) / kx, c[1] + (x * sn + y * cs + f.dy) / KY];
}
/** Hamma nuqtalar ([lng, lat, z] ketma-ket); fit yoʻq yoki nol — oʻsha massiv */
export function fitXyz(xyz: ArrayLike<number>, bb: TopoMeta['bbox'], f?: TopoFit | null): ArrayLike<number> {
  if (!f || (!f.dx && !f.dy && !f.rot)) return xyz;
  const c = topoCenter(bb), kx = latK(c[1]), a = f.rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), o = new Float64Array(xyz.length);
  for (let q = 0; q + 2 < xyz.length; q += 3) {
    const x = (xyz[q] - c[0]) * kx, y = (xyz[q + 1] - c[1]) * KY;
    o[q] = c[0] + (x * cs - y * sn + f.dx) / kx; o[q + 1] = c[1] + (x * sn + y * cs + f.dy) / KY; o[q + 2] = xyz[q + 2];
  }
  return o;
}
/**
 * Tayanch nuqtalar: [s'yomkadagi nuqta (asl, fit siz), xaritadagi nuqta] juftlari (≥ 2) → siljish + burilish (eng kichik kvadratlar, masshtabsiz)
 * va xato (har juft qoldigʻining oʻrtacha kvadrati, m). 1 juft — faqat siljish.
 */
export function fitFromPairs(pairs: [LngLat, LngLat][], bb: TopoMeta['bbox']): TopoFit & { res: number[] } {
  const c = topoCenter(bb), kx = latK(c[1]);
  const P = pairs.map(([a]) => [(a[0] - c[0]) * kx, (a[1] - c[1]) * KY]), Q = pairs.map(([, b]) => [(b[0] - c[0]) * kx, (b[1] - c[1]) * KY]);
  const n = P.length; if (!n) return { dx: 0, dy: 0, rot: 0, how: 'nuqta', res: [] };
  const mp = [P.reduce((s, p) => s + p[0], 0) / n, P.reduce((s, p) => s + p[1], 0) / n], mq = [Q.reduce((s, p) => s + p[0], 0) / n, Q.reduce((s, p) => s + p[1], 0) / n];
  let sxx = 0, sxy = 0;
  for (let k = 0; k < n; k++) { const ax = P[k][0] - mp[0], ay = P[k][1] - mp[1], bx = Q[k][0] - mq[0], by = Q[k][1] - mq[1]; sxx += ax * bx + ay * by; sxy += ax * by - ay * bx; }
  const a = n > 1 ? Math.atan2(sxy, sxx) : 0, cs = Math.cos(a), sn = Math.sin(a);
  // q = R·p + t  →  t = mq − R·mp
  const dx = mq[0] - (mp[0] * cs - mp[1] * sn), dy = mq[1] - (mp[0] * sn + mp[1] * cs);
  const res = P.map((p, k) => Math.hypot(p[0] * cs - p[1] * sn + dx - Q[k][0], p[0] * sn + p[1] * cs + dy - Q[k][1]));
  const err = n > 2 ? Math.sqrt(res.reduce((s, r) => s + r * r, 0) / (n - 2)) : 0;
  return { dx, dy, rot: a * 180 / Math.PI, how: 'nuqta', err, res };
}

/**
 * Shahar xotirasi: mahalliy tizim butun shahar uchun bitta. Bir marta joylangan s'yomkadan tizimning WGS84 ga bogʻlanishi olinadi:
 * fayl koordinatasi (e, n) → [lng, lat] (burilish bilan). Keyingi s'yomka shu tizimda (≤ 40 km) — avtomatik joylanadi.
 * Saqlanadi faqat shu bogʻlanish (4 ta raqam), s'yomka emas.
 */
export interface CityFit { e: number; n: number; lng: number; lat: number; rot: number; at: string; name?: string }
/** Joylangan s'yomkadan bogʻlanish (mahalliy tizim va fit boʻlsa) */
export function cityFitOf(t: TopoMeta): CityFit | null {
  if (t.crs !== 'mahalliy' || !t.loc || !t.fit) return null;
  const c = fitPoint(topoCenter(t.bbox), topoCenter(t.bbox), t.fit);
  return { e: t.loc.e, n: t.loc.n, lng: c[0], lat: c[1], rot: t.fit.rot, at: new Date().toISOString().slice(0, 10) };
}
/** Yangi s'yomka uchun xotiradan fit: eng yaqin bogʻlanish (fayl koordinatalarida ≤ 40 km), boʻlmasa null */
export function fitFromCity(t: Pick<TopoMeta, 'crs' | 'loc' | 'bbox'>, mem: CityFit[]): (TopoFit & { src: CityFit }) | null {
  if (t.crs !== 'mahalliy' || !t.loc) return null;
  let best: CityFit | null = null, bd = 40_000;
  for (const m of mem) { const d = Math.hypot(m.e - t.loc.e, m.n - t.loc.n); if (d < bd) { bd = d; best = m; } }
  if (!best) return null;
  // bogʻlanish: s'yomka markazining (e, n) farqi burilgan holda xotiradagi nuqtadan surilgan joy
  const a = best.rot * Math.PI / 180, de = t.loc.e - best.e, dn = t.loc.n - best.n;
  const kx = latK(best.lat), target: LngLat = [best.lng + (de * Math.cos(a) - dn * Math.sin(a)) / kx, best.lat + (de * Math.sin(a) + dn * Math.cos(a)) / KY];
  const c = topoCenter(t.bbox), kc = latK(c[1]);
  return { dx: (target[0] - c[0]) * kc, dy: (target[1] - c[1]) * KY, rot: best.rot, how: 'shahar', src: best };
}

export const topoCrsLabel = (c: TopoCrs): string => (c === 'wgs84' ? 'WGS84' : c === 'mahalliy' ? 'mahalliy' : `UTM ${c.slice(3)}N`);

/* ---------- 4. TIN → relyef toʻri ---------- */

export interface TopoStats {
  id: string;
  /** TIN qoplagan maydon, ga */
  ha: number;
  /** yangi toʻr qadami, m */
  step: number;
  /** TIN uchburchaklari */
  tris: number;
  /** s'yomka va plitka relyefi farqi (mediana, m) — balandlik tizimi farqi yoki plitka xatosi */
  dz: number;
}
/** Relyef toʻri qadami s'yomka bilan: toʻr ~600 × 600 dan oshmasin, plitka qadamidan yirik boʻlmasin */
export const topoStep = (radius: number, base: number): number => {
  for (const s of [2, 2.5, 4, 5]) if (s < base && 2 * radius / s <= 600) return s;
  return base;
};

/**
 * Plitka toʻri + s'yomka nuqtalari (WGS84 [lng, lat, z]) → yangi toʻr.
 * - toʻr qadami maydaroq (topoStep), plitka qiymatlari bilinear qayta olinadi;
 * - TIN (Delaunay) ichida — TIN balandligi; chetdan uzun uchburchaklar «tozalanadi» (botiq chegarani koʻprik qilmasin);
 * - tashqarida `band` m gacha farq silliq soʻnadi (balandlik tizimi farqi zinapoya boʻlmasin).
 */
export function mergeTopo(base: TerrainGrid, xyz: ArrayLike<number>, id: string, band = 50): TerrainGrid & { topo: TopoStats } {
  const c = base.center, kx = latK(c[1]), R = base.radius;
  // 4.1 mahalliy metrlarga, takrorlar (0,2 m) tashlanadi
  const seen = new Set<string>(), X: number[] = [], Y: number[] = [], Z: number[] = [];
  for (let q = 0; q + 2 < xyz.length; q += 3) {
    const x = (xyz[q] - c[0]) * kx, y = (xyz[q + 1] - c[1]) * KY;
    if (Math.abs(x) > R || Math.abs(y) > R) continue;
    const k = `${Math.round(x * 5)},${Math.round(y * 5)}`; if (seen.has(k)) continue; seen.add(k);
    X.push(x); Y.push(y); Z.push(xyz[q + 2]);
  }
  const s = topoStep(R, base.step), n = Math.round(2 * R / s) + 1;
  // 4.2 plitka relyefi yangi qadamda
  const h = new Float32Array(n * n), bn = base.n, bs = base.step, B = base.h;
  const bAt = (x: number, y: number) => {
    const fx = Math.max(0, Math.min(bn - 1, (x + R) / bs)), fy = Math.max(0, Math.min(bn - 1, (y + R) / bs));
    const i = Math.min(bn - 2, Math.floor(fx)), j = Math.min(bn - 2, Math.floor(fy)), u = fx - i, v = fy - j;
    return B[j * bn + i] * (1 - u) * (1 - v) + B[j * bn + i + 1] * u * (1 - v) + B[(j + 1) * bn + i] * (1 - u) * v + B[(j + 1) * bn + i + 1] * u * v;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = bAt(-R + i * s, -R + j * s);
  const stats: TopoStats = { id, ha: 0, step: s, tris: 0, dz: 0 };
  if (X.length < 3) return finish(base, h, n, s, stats);

  // 4.3 TIN
  const coords = new Float64Array(X.length * 2); for (let k = 0; k < X.length; k++) { coords[2 * k] = X[k]; coords[2 * k + 1] = Y[k]; }
  let d: Delaunator<Float64Array>;
  try { d = new Delaunator(coords); } catch { return finish(base, h, n, s, stats); }
  const T = d.triangles, HE = d.halfedges, nt = T.length / 3;
  const len = (e: number) => { const a = T[e], b = T[e % 3 === 2 ? e - 2 : e + 1]; return Math.hypot(X[a] - X[b], Y[a] - Y[b]); };
  const lens: number[] = []; for (let e = 0; e < T.length; e += 7) lens.push(len(e));
  const Lmax = Math.max(80, 5 * median(lens));
  const dead = new Uint8Array(nt), queue: number[] = [];
  for (let e = 0; e < T.length; e++) if (HE[e] < 0) queue.push(Math.floor(e / 3));
  while (queue.length) {
    const t = queue.pop()!; if (dead[t]) continue;
    const big = Math.max(len(3 * t), len(3 * t + 1), len(3 * t + 2)) > Lmax;
    if (!big) continue;
    dead[t] = 1;
    for (let k = 0; k < 3; k++) { const o = HE[3 * t + k]; if (o >= 0) { const nb = Math.floor(o / 3); if (!dead[nb]) queue.push(nb); } }
  }
  // 4.4 uchburchaklarni toʻrga chizish (baritsentrik)
  const inside = new Uint8Array(n * n), diff: number[] = [];
  let area = 0;
  for (let t = 0; t < nt; t++) {
    if (dead[t]) continue;
    const a = T[3 * t], b = T[3 * t + 1], cc = T[3 * t + 2];
    const ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[cc], cy = Y[cc];
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-9) continue;
    area += Math.abs(det) / 2; stats.tris++;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) + R) / s)), i1 = Math.min(n - 1, Math.floor((Math.max(ax, bx, cx) + R) / s));
    const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) + R) / s)), j1 = Math.min(n - 1, Math.floor((Math.max(ay, by, cy) + R) / s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = -R + i * s, y = -R + j * s;
      const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det, l3 = 1 - l1 - l2;
      if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
      const k = j * n + i, v = l1 * Z[a] + l2 * Z[b] + l3 * Z[cc];
      if (!inside[k] && diff.length < 200_000) diff.push(v - h[k]);
      inside[k] = 1; h[k] = v;
    }
  }
  stats.ha = area / 1e4; stats.dz = Math.round(median(diff) * 100) / 100;
  // 4.5 chetda silliq oʻtish: eng yaqin ichki katakdagi farq (TIN − plitka) masofa bilan soʻnadi (ikki oʻtishli chamfer)
  const delta = new Float32Array(n * n), dist = new Float32Array(n * n).fill(Infinity);
  for (let k = 0; k < n * n; k++) if (inside[k]) { delta[k] = h[k] - bAt(-R + (k % n) * s, -R + Math.floor(k / n) * s); dist[k] = 0; }
  const D1 = s, D2 = s * Math.SQRT2;
  const relax = (k: number, o: number, w: number) => { if (dist[o] + w < dist[k]) { dist[k] = dist[o] + w; delta[k] = delta[o]; } };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (i > 0) relax(k, k - 1, D1); if (j > 0) { relax(k, k - n, D1); if (i > 0) relax(k, k - n - 1, D2); if (i < n - 1) relax(k, k - n + 1, D2); } }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; if (i < n - 1) relax(k, k + 1, D1); if (j < n - 1) { relax(k, k + n, D1); if (i < n - 1) relax(k, k + n + 1, D2); if (i > 0) relax(k, k + n - 1, D2); } }
  for (let k = 0; k < n * n; k++) {
    if (inside[k] || !(dist[k] < band)) continue;
    const u = 1 - dist[k] / band, w = u * u * (3 - 2 * u);
    h[k] += delta[k] * w;
  }
  return finish(base, h, n, s, stats);
}

function finish(base: TerrainGrid, h: Float32Array, n: number, step: number, topo: TopoStats): TerrainGrid & { topo: TopoStats } {
  let min = Infinity, max = -Infinity; for (let k = 0; k < h.length; k++) { const v = h[k]; if (v < min) min = v; if (v > max) max = v; }
  return { ...base, n, step, h, min, max, topo };
}
