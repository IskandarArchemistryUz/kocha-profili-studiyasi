/**
 * 08.12 (jonli sinov, 10-qadam): Yangi Toshkent hududi — joydan avtomatik aniqlash.
 * Muammo: Yangi Toshkentdagi uchastka stat.uz boʻyicha «Yuqorichirchiq tumani» (1727…) deb aniqlanardi — sotuv narxi viloyat markazidan
 * (Angren, 7,1 mln soʻm/m²), moliya −25,7 % zarar koʻrsatardi. Yangi Toshkentning stat.uz kodi hali yoʻq, `chizmadon/uz-geo.json` da
 * chegarasi ham yoʻq — shuning uchun chegara shu yerda alohida.
 *
 * Manba (M): OpenStreetMap, relation 17389398 «Yangi Toshkent Tumani» (admin_level 6, start_date 2024, ota — Toshkent shahri),
 * v5, 21.05.2026. © OpenStreetMap hissadorlari, ODbL. Toʻliq chegara 202 nuqta, 19 633,9 ga; bu yerda Duglas–Pekker (0,0007°)
 * bilan soddalashtirilgan — 44 nuqta, 19 624,4 ga (−0,05 %), chetdan eng katta chetlanish ≈ 62 m.
 */
import type { LngLat } from './doc';

export const YT_OSM = { rel: 17389398, v: 5, at: '2026-05-21', ha: 19633.9 };

/** soddalashtirilgan tashqi halqa [lon, lat] (yopiq: birinchi = oxirgi) */
export const YT_RING: LngLat[] = [[69.28678,41.16883],[69.29888,41.17619],[69.35359,41.21735],[69.39235,41.24244],[69.39342,41.24463],[69.39208,41.24771],[69.37441,41.26201],[69.3778,41.26511],[69.37993,41.27015],[69.38356,41.26956],[69.38654,41.27328],[69.42483,41.30332],[69.43025,41.30884],[69.43477,41.31073],[69.44963,41.32082],[69.45946,41.31787],[69.48223,41.31511],[69.49165,41.31287],[69.49964,41.30819],[69.51878,41.30538],[69.52041,41.30296],[69.52569,41.3028],[69.52383,41.29578],[69.52463,41.28477],[69.52164,41.27214],[69.51367,41.25603],[69.50899,41.24324],[69.50809,41.23129],[69.50882,41.22528],[69.50523,41.21104],[69.48304,41.18631],[69.48114,41.18078],[69.47743,41.17564],[69.46881,41.16877],[69.46193,41.16977],[69.46011,41.16764],[69.45509,41.16646],[69.45419,41.16331],[69.44374,41.16286],[69.42924,41.15773],[69.42559,41.1597],[69.33547,41.16266],[69.32235,41.16775],[69.28678,41.16883]];

const BB = YT_RING.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [180, 90, -180, -90]);

/** Nuqta (uchastka markazi yoki loyiha joyi) Yangi Toshkent chegarasi ichidami */
export function inYangiToshkent(lng: number, lat: number): boolean {
  if (!(lng >= BB[0] && lng <= BB[2] && lat >= BB[1] && lat <= BB[3])) return false;
  let c = false;
  for (let i = 0, j = YT_RING.length - 1; i < YT_RING.length; j = i++) {
    const [xi, yi] = YT_RING[i], [xj, yj] = YT_RING[j];
    if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
