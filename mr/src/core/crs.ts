/**
 * Fayl koordinata tizimlari: WGS84, UTM (dunyo boʻylab) va Ukrainada — УСК-2000 ning 3° va 6° zonalari hamda 27 ta mahalliy tizim (МСК).
 * Parametrlar — EPSG v12.029: УСК-2000 ning hammasida Krasovskiy ellipsoidi, masshtab 1, shimolga siljish 0; tizimlar faqat markaziy
 * meridiani va sharqqa siljishi bilan farq qiladi. WGS 84 ga oʻtish — EPSG:5840 (24, −121, −76 m; rasmiy aniqligi 1 m).
 */
import type { LngLat } from './doc';
import { placeOf } from './place';

export type CRS = 'wgs84' | `utm${number}` | `utm${number}s` | `epsg${number}`;
type Box = readonly number[];

/** [EPSG, markaziy meridian, sharqqa siljish (m), qisqa nomi, hududi] — МСК nomlari hujjatlardagidek (ukraincha). Parametri bir xil tizimlardan (МСК-46 va 3° зона 8) birinchisi olinadi */
const UA: readonly (readonly [number, number, number, string, string?])[] = [
  [9821, 30.5, 300000, 'МСК-32', 'Київська обл.'], [9864, 30.5, 300000, 'МСК-80', 'м. Київ'],
  [9831, 34.5, 300000, 'МСК-01', 'АР Крим'], [9832, 28 + 40 / 60, 300000, 'МСК-05', 'Вінницька обл.'], [9833, 24 + 50 / 60, 300000, 'МСК-07', 'Волинська обл.'],
  [9834, 35, 300000, 'МСК-12', 'Дніпропетровська обл.'], [9835, 37.5, 300000, 'МСК-14', 'Донецька обл.'], [9836, 28.5, 300000, 'МСК-18', 'Житомирська обл.'],
  [9837, 23.5, 300000, 'МСК-21', 'Закарпатська обл.'], [9838, 36, 300000, 'МСК-23', 'Запорізька обл.'], [9839, 24.75, 300000, 'МСК-26', 'Івано-Франківська обл.'],
  [9840, 32, 300000, 'МСК-35', 'Кіровоградська обл.'], [9841, 39, 300000, 'МСК-44', 'Луганська обл.'], [9851, 24, 300000, 'МСК-46', 'Львівська обл.'],
  [9852, 31 + 50 / 60, 300000, 'МСК-48', 'Миколаївська обл.'], [9853, 30, 300000, 'МСК-51', 'Одеська обл.'], [9854, 33 + 50 / 60, 300000, 'МСК-53', 'Полтавська обл.'],
  [9855, 27, 300000, 'МСК-56', 'Рівненська обл.'], [9856, 34.5, 300000, 'МСК-59', 'Сумська обл.'], [9857, 25.5, 300000, 'МСК-61', 'Тернопільська обл.'],
  [9858, 36.5, 300000, 'МСК-63', 'Харківська обл.'], [9859, 33.5, 300000, 'МСК-65', 'Херсонська обл.'], [9860, 27, 300000, 'МСК-68', 'Хмельницька обл.'],
  [9861, 31.5, 300000, 'МСК-71', 'Черкаська обл.'], [9862, 26, 300000, 'МСК-73', 'Чернівецька обл.'], [9863, 32, 300000, 'МСК-74', 'Чернігівська обл.'],
  [9865, 33, 300000, 'МСК-85', 'м. Севастополь'],
  ...[7, 8, 9, 10, 11, 12, 13].map((z, i) => [6381 + i, z * 3, 300000, `УСК-2000, 3° зона ${z}`] as const),
  ...[4, 5, 6, 7].map((z, i) => [5562 + i, z * 6 - 3, z * 1e6 + 500000, `УСК-2000, 6° зона ${z}`] as const),
  ...[21, 27, 33, 39].map((l, i) => [5566 + i, l, 500000, `УСК-2000, 6°, ЦМ ${l}°`] as const),
];
const uaOf = (c: CRS) => (c.startsWith('epsg') ? UA.find(u => `epsg${u[0]}` === c) : undefined);
const utmOf = (c: CRS) => { const g = /^utm(\d{1,2})(s?)$/.exec(c); return g ? { zone: Number(g[1]), south: !!g[2] } : null; };

/* ---------- hisob ---------- */
const WGS = { a: 6378137, f: 1 / 298.257223563 }, KRASS = { a: 6378245, f: 1 / 298.3 };
/** Koʻndalang Merkator → [markaziy meridiandan farq, kenglik], gradus — Snyder formulasi; mm aniqlikda. x — markaziy meridiandan, y — ekvatordan, m */
function tmInverse(x: number, y: number, k0: number, { a, f }: typeof WGS): LngLat {
  const e2 = f * (2 - f), ep2 = e2 / (1 - e2), M = y / k0;
  const mu = M / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const C1 = ep2 * Math.cos(p) ** 2, T1 = Math.tan(p) ** 2, N1 = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), R1 = a * (1 - e2) / (1 - e2 * Math.sin(p) ** 2) ** 1.5, D = x / (N1 * k0);
  const lat = p - (N1 * Math.tan(p) / R1) * (D ** 2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * ep2 - 3 * C1 ** 2) * D ** 6 / 720);
  const lon = (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * ep2 + 24 * T1 ** 2) * D ** 5 / 120) / Math.cos(p);
  return [lon * 180 / Math.PI, lat * 180 / Math.PI];
}
/** УСК-2000 (Krasovskiy) → WGS 84: uch oʻlchamli toʻgʻri burchakli koordinatalar orqali, balandlik 0 */
function ucsToWgs(lng: number, lat: number): LngLat {
  const r = Math.PI / 180, e2 = KRASS.f * (2 - KRASS.f), N = KRASS.a / Math.sqrt(1 - e2 * Math.sin(lat * r) ** 2);
  const X = N * Math.cos(lat * r) * Math.cos(lng * r) + 24, Y = N * Math.cos(lat * r) * Math.sin(lng * r) - 121, Z = N * (1 - e2) * Math.sin(lat * r) - 76;
  const b = WGS.a * (1 - WGS.f), E2 = WGS.f * (2 - WGS.f), P = Math.hypot(X, Y), t = Math.atan2(Z * WGS.a, P * b);   // Bouring formulasi
  return [Math.atan2(Y, X) / r, Math.atan2(Z + E2 / (1 - E2) * b * Math.sin(t) ** 3, P - E2 * WGS.a * Math.cos(t) ** 3) / r];
}
/** UTM (WGS84, shimoliy yarim shar) → [uzunlik, kenglik] */
export function utmToLngLat(E: number, N: number, zone: number): LngLat { const q = tmInverse(E - 500000, N, 0.9996, WGS); return [q[0] + (zone * 6 - 183), q[1]]; }

/** Tizimdan [uzunlik, kenglik] ga oʻtkazuvchi (WGS84) */
export function toLngLat(c: CRS): (q: readonly number[]) => LngLat {
  const u = uaOf(c), t = utmOf(c);
  if (u) return q => { const g = tmInverse(q[0] - u[2], q[1], 1, KRASS); return ucsToWgs(g[0] + u[1], g[1]); };
  if (t) return q => utmToLngLat(q[0], t.south ? q[1] - 10_000_000 : q[1], t.zone);
  return q => [q[0], q[1]];
}

/* ---------- nom va fayldagi yozuv ---------- */
/** «WGS84», «UTM 42N», «UTM 56S», «МСК-32 (EPSG:9821)» */
export function crsLabel(c: CRS): string {
  const u = uaOf(c), t = utmOf(c);
  return u ? `${u[3]} (EPSG:${u[0]})` : t ? `UTM ${t.zone}${t.south ? 'S' : 'N'}` : 'WGS84';
}
/** Matndagi EPSG kodi yoki «UTM zone 33N»; kod boʻlsa-yu tizim Labda boʻlmasa — null */
export function crsFromText(t: string): CRS | null {
  const m = /EPSG[:/]+(?:[\d.]*[:/]+)?(\d{4,5})\b/i.exec(t), code = m ? Number(m[1]) : 0;
  if (code === 4326) return 'wgs84';
  if (UA.some(u => u[0] === code)) return `epsg${code}`;
  const z = code % 100;
  if ((code - z === 32600 || code - z === 32700) && z >= 1 && z <= 60) return code < 32700 ? `utm${z}` : `utm${z}s`;
  const u = /UTM[ _]?zone[ _]?(\d{1,2})\s*([NS])\b/i.exec(t), uz = u ? Number(u[1]) : 0;
  return uz >= 1 && uz <= 60 ? (u![2].toUpperCase() === 'S' ? `utm${uz}s` : `utm${uz}`) : null;
}

/* ---------- loyiha joyiga qarab ---------- */
/** Nuqtaning UTM zonasi (Norvegiya/Svalbard istisnolarisiz) */
export const utmZoneOf = (lng: number): number => Math.min(60, Math.max(1, Math.floor((lng + 180) / 6) + 1));
export const inUkraine = (o: LngLat): boolean => placeOf(o[0], o[1]).country === 'UA';
const around = (o: LngLat): CRS[] => { const z = utmZoneOf(o[0]); return [z - 1, z, z + 1].filter(v => v >= 1 && v <= 60).map(v => (o[1] < 0 ? `utm${v}s` : `utm${v}`) as CRS); };
/** Metrdagi fayl uchun ehtimoliy tizimlar */
const candidates = (o: LngLat): CRS[] => inUkraine(o) ? ['utm35', 'utm36', 'utm37', 'utm34', ...UA.map(u => `epsg${u[0]}` as CRS)]
  : placeOf(o[0], o[1]).country === 'UZ' ? ['utm42', 'utm41', 'utm43', 'utm40'] : around(o);
/** Nuqtadan qutigacha masofa, km (ichida boʻlsa — 0) */
export function kmToBox(o: LngLat, b: Box): number {
  const dx = Math.max(b[0] - o[0], 0, o[0] - b[2]) * 111.32 * Math.cos(o[1] * Math.PI / 180), dy = Math.max(b[1] - o[1], 0, o[1] - b[3]) * 111.2;
  return Math.hypot(dx, dy);
}
/** Bundan uzoqqa tushgan fayl — tizim notoʻgʻri boʻlishi mumkin (egasi, 22.12.2026) */
export const CRS_FAR_KM = 5;
/**
 * Kodsiz metrli fayl (quti: [gʻarb, janub, sharq, shimol], m): qaysi tizimda loyihaga eng yaqin tushadi (teng boʻlsa — markazi yaqini).
 * sure — boshqa hech bir tizim uni loyiha yaqinidagi boshqa joyga qoʻymaydi (katta qatlam bir nechta tizimda loyihani qoplashi mumkin).
 */
export function guessCrs(box: Box, origin: LngLat): { crs: CRS; km: number; sure: boolean } {
  const L = candidates(origin).map(crs => {
    const T = toLngLat(crs), a = T([box[0], box[1]]), b = T([box[2], box[3]]), c: LngLat = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], at = [...c, ...c];
    return { crs, c, km: kmToBox(origin, [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]), mid: kmToBox(origin, at) };
  }).filter(x => Number.isFinite(x.km) && Number.isFinite(x.mid)).sort((x, y) => x.km - y.km || x.mid - y.mid), g = L[0];
  if (!g) return { crs: 'wgs84', km: Infinity, sure: false };
  return { crs: g.crs, km: g.km, sure: g.km <= CRS_FAR_KM && !L.some(x => x.km <= CRS_FAR_KM && kmToBox(g.c, [...x.c, ...x.c]) > 0.1) };
}
/** Import oynasidagi roʻyxat: WGS84, soʻng loyiha joyiga mos tizimlar */
export function crsChoices(origin: LngLat): { id: CRS; name: string }[] {
  const wgs = { id: 'wgs84' as CRS, name: 'WGS84 (uzunlik/kenglik)' }, utm = (c: CRS) => ({ id: c, name: `${crsLabel(c)} (EPSG:${c.endsWith('s') ? 327 : 326}${String(utmOf(c)!.zone).padStart(2, '0')})` });
  if (placeOf(origin[0], origin[1]).country === 'UZ') return [wgs, { id: 'utm41', name: 'UTM 41N (EPSG:32641) — 60–66° sharq' }, { id: 'utm42', name: 'UTM 42N (EPSG:32642) — 66–72° sharq' }];
  return inUkraine(origin) ? [wgs, ...(['utm35', 'utm36', 'utm37'] as CRS[]).map(utm), ...UA.map(u => ({ id: `epsg${u[0]}` as CRS, name: `${u[3]}${u[4] ? ` · ${u[4]}` : ''} (EPSG:${u[0]})` }))]
    : [wgs, ...around(origin).map(utm)];
}
