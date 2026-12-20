/**
 * 20.12.2026 (egasi: yangi loyihada avval hudud, keyin norma): «Yangi loyiha» menyusidagi hudud tanlovi.
 * Toʻplam qoʻlda qotirilmaydi (`normSet` yozilmaydi): loyiha markazi hudud poytaxtiga qoʻyiladi va meʼyor joy boʻyicha
 * aniqlanadi (core/projnorm) — uchastka keyin boshqa davlatga koʻchirilsa, meʼyor ham ergashadi.
 */
import type { Project, LngLat } from './doc';

export type Hudud = 'UZ' | 'UA' | 'boshqa';
/** Hudud, menyudagi nomi, qoʻllanadigan toʻplam nomi, boshlangʻich markaz (null — oʻzgarmaydi yoki dunyo xaritasidan tanlanadi) */
export const HUDUDLAR: readonly { k: Hudud; name: string; norm: string; at: LngLat | null }[] = [
  { k: 'UZ', name: 'Oʻzbekiston', norm: 'Oʻzbekiston · ShNQ', at: null },
  { k: 'UA', name: 'Ukraina', norm: 'Ukraina · DBN', at: [30.5234, 50.4501] },   // Kiyev markazi (Maydon Nezalejnosti)
  { k: 'boshqa', name: 'Boshqa davlat', norm: 'Joy boʻyicha aniqlanadi', at: null },
];
export const isHudud = (v: unknown): v is Hudud => HUDUDLAR.some(x => x.k === v);
/** Yangi loyihani tanlangan hududga qoʻyish */
export function withHudud(p: Project, k: Hudud): Project {
  const at = HUDUDLAR.find(x => x.k === k)?.at;
  return at ? { ...p, origin: [at[0], at[1]] } : p;
}
