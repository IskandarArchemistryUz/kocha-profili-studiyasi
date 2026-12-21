/**
 * Bogʻshunos meʼyorlari toʻplam boʻyicha. Ukraina (site.ua): faqat ДБН Б.2.2-12:2019 — табл. 6.4, 8.2, п. 8.2.4, 8.2.5;
 * DBN da son yoʻq joyda null («DBN boʻyicha tekshirilmaydi») — Oʻzbekiston qiymati hech qachon oʻrnini bosmaydi.
 */
import type { BgSite } from './types';
import { MIN_HA, Q501 } from './analyze';
import { H4, type H4K } from './dastur';
import { NOT_DBN, UA_GREEN } from '../core/uanum';
import { UA_PLAY_NORM } from '../core/landscape';

const B = 'ДБН Б.2.2-12:2019';
type Kind = BgSite['kind'];
/** табл. 8.2: міські парки 65, районні 60, сади і сквери 75, лісопарки 80 % */
export const UA_PARK_GREEN: Record<Kind, number> = { shahar: 65, tuman: 60, turarjoy: 75, xiyobon: 75, ormon: 80 };
/** п. 8.2.5: парки 2 га, сади 1,5 га, сквери 0,05 га; лісопарк — son yoʻq */
export const UA_PARK_HA: Record<Kind, number | null> = { shahar: 2, tuman: 2, turarjoy: 1.5, xiyobon: 0.05, ormon: null };
/** п. 8.2.4, осіб/га: міські парки 100, районні 70, лісопарки 15; сади і сквери — son yoʻq */
export const UA_PARK_Q: Record<Kind, number | null> = { shahar: 100, tuman: 70, turarjoy: null, xiyobon: null, ormon: 15 };

export interface ParkNorm {
  ua: boolean; green: number; greenSrc: string; minHa: number | null; minSrc: string; q: number | null; qSrc: string;
  /** hovli maydonchalari, m²/kishi; null — toʻplamda son yoʻq */
  play: Record<H4K, number | null>; playSum: number; playSrc: string; playTab: string; tree: string; mgn: string; none: string;
}
const sum = (p: Record<H4K, number | null>): number => (p.bolalar ?? 0) + (p.kattalar ?? 0) + (p.sport ?? 0) + (p.xojalik ?? 0);
export function parkNorm(s: Pick<BgSite, 'kind' | 'rekonstruksiya' | 'ua'>, hovli: boolean): ParkNorm {
  if (s.ua) {
    const play = { bolalar: UA_PLAY_NORM.bolalar, kattalar: UA_PLAY_NORM.kattalar, sport: UA_PLAY_NORM.sport, xojalik: null };
    return { ua: true, green: hovli ? UA_GREEN : UA_PARK_GREEN[s.kind], greenSrc: `${B}, табл. 8.2`, minHa: UA_PARK_HA[s.kind], minSrc: `${B}, п. 8.2.5`,
      q: hovli ? null : UA_PARK_Q[s.kind], qSrc: `${B}, п. 8.2.4`, play, playSum: sum(play), playSrc: `${B}, табл. 6.4`, playTab: 'табл. 6.4',
      tree: `${B}, п. 8.2.5`, mgn: 'ДБН В.2.2-40:2018, п. 5.1.5', none: NOT_DBN };
  }
  return { ua: false, green: hovli ? 30 : 70, greenSrc: hovli ? 'ShNQ 2.07.01-23, 86-band' : 'ShNQ 2.07.01-23, 491-band', minHa: MIN_HA[s.kind] * (s.rekonstruksiya ? 0.8 : 1), minSrc: 'ShNQ 2.07.01-23, 490-band',
    q: Q501[s.kind], qSrc: 'ShNQ 2.07.01-23, 501-band', play: H4, playSum: sum(H4), playSrc: 'ShNQ 2.07.01-23, 89-band, 4-jadval', playTab: '4-jadval', tree: 'ShNQ 2.07.01-23, 480-band', mgn: 'ShNQ 2.07.02-24', none: '' };
}
