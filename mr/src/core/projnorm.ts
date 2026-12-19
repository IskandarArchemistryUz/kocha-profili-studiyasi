/**
 * Loyihaning meʼyorlar toʻplami — bitta manba (muharrir, varaqlar, eskizlar, qavat rejasi shu yerdan oʻqiydi).
 * 19.12.2026 (egasi: eski loyihalar oʻzi DBN ga oʻtib ketmasin): Ukrainadagi avval saqlangan va toʻplami qoʻlda tanlanmagan loyiha
 * avvalgidek xalqaro andozada qoladi (uaOffer — «DBN ga oʻtish» taklifi). Yangi loyihada `normV` bor — joy boʻyicha DBN.
 */
import type { Project } from './doc';
import type { NormSet } from '../norms/sets';
import { placeOf } from './place';

type D = { origin: Project['origin']; settings: Pick<Project['settings'], 'normSet' | 'normV'> };
/** DBN toʻplami chiqishidan oldin saqlangan, toʻplami tanlanmagan Ukraina loyihasi */
export const uaOffer = (d: D): boolean => d.settings.normSet === undefined && d.settings.normV === undefined && placeOf(d.origin[0], d.origin[1]).norms === 'UA';
/** Amaldagi toʻplam: qoʻlda tanlangani, boʻlmasa joy boʻyicha */
export const projNorm = (d: D): NormSet => d.settings.normSet ?? (uaOffer(d) ? 'intl' : placeOf(d.origin[0], d.origin[1]).norms);
