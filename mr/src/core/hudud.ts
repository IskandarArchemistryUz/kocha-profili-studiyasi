/**
 * 20.12.2026 (egasi: «Joy va uchastka» qadamida avval davlat, keyin norma): 1-qadam boshidagi davlat tanlovi.
 * Toʻplam qotirilmaydi (`normSet` yozilmaydi): loyiha markazi davlat poytaxtiga koʻchadi va meʼyor joy boʻyicha
 * aniqlanadi (core/projnorm) — joy keyin boshqa davlatga oʻzgarsa, meʼyor ham ergashadi.
 */
import { DEFAULT_ORIGIN, type LngLat } from './doc';
import { placeOf } from './place';

export type Hudud = 'UZ' | 'UA' | 'boshqa';
/** Davlat, nomi va boshlangʻich markaz (null — dunyo xaritasidan tanlanadi) */
export const HUDUDLAR: readonly { k: Hudud; name: string; at: LngLat | null }[] = [
  { k: 'UZ', name: 'Oʻzbekiston', at: DEFAULT_ORIGIN },
  { k: 'UA', name: 'Ukraina', at: [30.5234, 50.4501] },   // Kiyev markazi (Maydon Nezalejnosti)
  { k: 'boshqa', name: 'Boshqa davlat', at: null },
];
/** Loyiha markazi qaysi davlatda */
export function hududOf(o: LngLat): Hudud { const c = placeOf(o[0], o[1]).country; return c === 'UZ' || c === 'UA' ? c : 'boshqa'; }
