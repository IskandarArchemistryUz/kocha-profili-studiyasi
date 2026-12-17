/**
 * «Reja» guruhi (17.12, egasi: «bosh reja va kadastrni Joyshunosga ham… faqat bor joylarini koʻrsatadi»):
 * shahar bosh rejasi zonalari va qizil chiziqlar (dshk.shaffofqurilish.uz) va yer uchastkalari (open.ngis.uz).
 * Yuklovchilar — Master reja bilan umumiy (context/genplan.ts, context/kadastr.ts); bu faylda — xarita obyektlari, nuqta xulosasi va afsona.
 * Maʼlumot uchun, rasmiy koʻchirma emas.
 */
import type { LngLat } from '../core/doc';
import { gpCat, gpLabel, type GpZone } from '../context/genplan';
import { kdTurar, KD_TURI_COLORS, KD_YAKKA, KD_KOP, KD_NOTURAR, KD_QX, KD_ZAXIRA, KD_SUV, KD_ORMON, KD_MUHOFAZA, type KdParcel } from '../context/kadastr';
import { gpFit, type GpFit } from '../core/gpsite';

/** Uchastkalar — markazdan shu masofagacha (katta radiusda shaharda oʻn minglab uchastka: xarita va yuklash ogʻirlashadi) */
export const RJ_KD_R = 1000;

/* ---------- nuqta ichida ---------- */
const inRing = (p: LngLat, r: LngLat[]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const inPolys = (p: LngLat, polys: LngLat[][][]): boolean => polys.some(poly => poly[0] && inRing(p, poly[0]) && !poly.slice(1).some(h => inRing(p, h)));
const kxy = (c: LngLat): [number, number] => [111_320 * Math.cos(c[1] * Math.PI / 180), 111_132];
/** Nuqtadan koʻpburchaklar chegarasigacha eng qisqa masofa, m */
function edgeDist(p: LngLat, polys: LngLat[][][]): number {
  const [kx, ky] = kxy(p); let d = Infinity;
  for (const poly of polys) for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const ax = (r[j][0] - p[0]) * kx, ay = (r[j][1] - p[1]) * ky, bx = (r[i][0] - p[0]) * kx, by = (r[i][1] - p[1]) * ky, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0; d = Math.min(d, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return d;
}

export interface RejaSum {
  /** nuqta turgan zona (koʻcha koridori emas); koridor ichida boʻlsa — null va street = true */
  zone: GpZone | null; street: boolean;
  /** eng yaqin qizil chiziqqacha, m (koridor yoʻq — null) */
  redM: number | null;
  /** yangi qurilish uchun moslik — Master rejadagi talqin (gpsite.ts) */
  fit: GpFit | null;
  nZones: number; nRed: number;
}
export function rejaSum(zones: GpZone[], c: LngLat): RejaSum {
  const red = zones.filter(z => z.street), others = zones.filter(z => !z.street);
  const street = red.some(z => inPolys(c, z.polys)), zone = street ? null : others.find(z => inPolys(c, z.polys)) ?? null;
  const redM = red.length ? (street ? 0 : Math.min(...red.map(z => edgeDist(c, z.polys)))) : null;
  const fit = street ? 'street' : zone ? gpFit({ zona: gpCat(zone), strategiya: zone.strategy, ish: zone.work }) : null;
  return { zone, street, redM: redM == null ? null : Math.round(redM), fit, nZones: others.length, nRed: red.length };
}
export const parcelAt = (ps: KdParcel[], c: LngLat): KdParcel | null => ps.find(p => inPolys(c, p.polys)) ?? null;

/** Uchastkalar soni turi boʻyicha: turar / noturar va har turi */
export function kdCounts(ps: KdParcel[]): { n: number; turar: number; by: [string, number][] } {
  const m = new Map<string, number>(); for (const p of ps) m.set(p.turi, (m.get(p.turi) ?? 0) + 1);
  return { n: ps.length, turar: ps.filter(p => kdTurar(p.turi)).length, by: KD_ORDER.filter(t => m.has(t)).map(t => [t, m.get(t)!]) };
}
export const KD_ORDER = [KD_YAKKA, KD_KOP, KD_NOTURAR, KD_QX, KD_ZAXIRA, KD_SUV, KD_ORMON, KD_MUHOFAZA];

/* ---------- ranglar ---------- */
export type GpStyle = 'funksiya' | 'strategiya' | 'qavat';
export type KdStyle = 'turi' | 'kontur' | 'toifa';
export const GP_STRAT: [string, string, string][] = [['konservatsiya', '#4f7a9a', 'Konservatsiya'], ['rekonstruksiya', '#e0913a', 'Rekonstruksiya'], ['renovatsiya', '#c2416b', 'Renovatsiya']];
export const GP_NONE = '#c9c5bd';
export const GP_FLOORS: [number, string, string][] = [[2, '#f3e6c4', '1–2'], [5, '#e9bd76', '3–5'], [9, '#d48443', '6–9'], [16, '#a9502a', '10–16'], [Infinity, '#6b2a17', '17+']];
export const floorsCol = (f?: number): string => (f && f > 0 ? GP_FLOORS.find(([t]) => f <= t)![1] : GP_NONE);
export const stratCol = (s?: string): string => GP_STRAT.find(([k]) => (s ?? '').toLowerCase().startsWith(k))?.[1] ?? GP_NONE;
export function zoneCol(z: GpZone, st: GpStyle): string { return st === 'strategiya' ? stratCol(z.strategy) : st === 'qavat' ? floorsCol(z.floors) : z.color; }
const hex = (n: number | undefined): string => `#${(n ?? 0x999999).toString(16).padStart(6, '0')}`;
export const KD_TOIFA_COL: Record<string, string> = {
  'Aholi punktlarining yerlari': '#E9A23B', 'Sanoat, transport, aloqa, mudofaa va boshqa maqsadlarga moʻljallangan yerlar': '#5B7DB1', 'Qishloq xoʻjaligiga moʻljallangan yerlar': '#C8B45A',
  'Tabiatni muhofaza qilish, dam olish va meros yerlari': '#C75C8A', 'Oʻrmon fondi yerlari': '#3F8A4F', 'Suv fondi yerlari': '#4FA3D1', 'Zaxira yerlar': '#B5AA97',
};
export function parcelCol(p: KdParcel, st: KdStyle): string { return st === 'toifa' ? KD_TOIFA_COL[p.toifa] ?? '#9a978f' : hex(KD_TURI_COLORS[p.turi]); }

/* ---------- xarita obyektlari (GeoJSON) ---------- */
type Feat = { type: 'Feature'; properties: Record<string, string | number | boolean>; geometry: { type: 'MultiPolygon'; coordinates: LngLat[][][] } };
const closed = (polys: LngLat[][][]): LngLat[][][] => polys.map(poly => poly.map(r => (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ? [...r, r[0]] : r)));
/** Zonalar: `col` — tanlangan uslub rangi, `red` — koʻcha koridori, `i` — tartib raqami (tanlash uchun) */
export function gpFeatures(zones: GpZone[], st: GpStyle): Feat[] {
  return zones.map((z, i) => ({ type: 'Feature', properties: { i, red: z.street, col: z.street ? '#e60000' : zoneCol(z, st) }, geometry: { type: 'MultiPolygon', coordinates: closed(z.polys) } }));
}
export function kdFeatures(ps: KdParcel[], st: KdStyle): Feat[] {
  return ps.map((p, i) => ({ type: 'Feature', properties: { i, col: parcelCol(p, st) }, geometry: { type: 'MultiPolygon', coordinates: closed(p.polys) } }));
}

/* ---------- afsona ---------- */
/** Bosh reja afsonasi: funksiya — hududdagi zonalar (maydoni boʻyicha, koʻpi bilan 9 ta); strategiya va qavat — doimiy shkala */
export function gpLegend(zones: GpZone[], st: GpStyle): [string, string][] {
  if (st === 'strategiya') return [...GP_STRAT.map(([, c, n]) => [c, n] as [string, string]), [GP_NONE, 'Koʻrsatilmagan']];
  if (st === 'qavat') return [...GP_FLOORS.map(([, c, n]) => [c, n] as [string, string]), [GP_NONE, 'Belgilanmagan']];
  const m = new Map<string, { c: string; a: number }>();
  for (const z of zones) { if (z.street) continue; const n = gpCat(z), a = (z.ha ?? 0) || 1, o = m.get(n); if (o) o.a += a; else m.set(n, { c: z.color, a }); }
  return [...m.entries()].sort((a, b) => b[1].a - a[1].a).slice(0, 9).map(([n, v]) => [v.c, n]);
}
export const strLabel = (s?: string): string => (s ? gpLabel(s) : '');
