/**
 * Hisob davomidagi meʼyorlar toʻplami (19.12.2026, egasi: «kvartira ichki rejasi va seysmik cheklovlar DBN boʻyicha»).
 * Reja generatori (sectionplan, aptplan, chainplan, axes) chuqur sof funksiyalardan iborat — toʻplam har biriga parametr qilib uzatilmaydi:
 * kirish nuqtasi withPN(set, fn) bilan ochadi, ichkaridagi qiymat tanlovlari pnUA() ni oʻqiydi. Faqat sinxron hisob; finally — har doim
 * avvalgisiga qaytadi. withPN chaqirilmasa — 'UZ': Oʻzbekiston va xalqaro andoza hisobi avvalgidek (ikkisi ham shu yoʻldan yuradi).
 */
import type { NormSet } from '../norms/sets';
let cur: NormSet = 'UZ';
export const planNorm = (): NormSet => cur;
export const pnUA = (): boolean => cur === 'UA';
const subs: ((ua: boolean) => void)[] = [];
/** Modul oʻz qiymatlarini (yoʻlak eni, zina eni, maydonlar) toʻplam almashganda yangilaydi; darhol bir marta ham chaqirilmaydi — sukut UZ */
export function onPN(cb: (ua: boolean) => void): void { subs.push(cb); if (cur === 'UA') cb(true); }
function setPN(v: NormSet): void { const was = cur === 'UA', now = v === 'UA'; cur = v; if (was !== now) for (const f of subs) f(now); }
export function withPN<T>(set: NormSet | undefined, fn: () => T): T { const p = cur; setPN(set ?? 'UZ'); try { return fn(); } finally { setPN(p); } }
/** Binoning shartli balandligi chegarasi, m: ShNQ — 28; ДБН В.2.2-15:2019, 8.10, 8.13 — 26,5 (undan balandda tutunsiz zina) */
export let TALL_H = 28;
onPN(ua => { TALL_H = ua ? 26.5 : 28; });
/** Baland deb hisoblanadimi: ShNQ — 28 m va undan baland; DBN — 26,5 m dan baland */
export const isTall = (topZ: number): boolean => cur === 'UA' ? topZ > 26.5 + 1e-6 : topZ >= 28 - 1e-6;
/**
 * 24.12.2026: 9* ball zonasi (QMQ 2.01.03-19, 1.1-band; core/seiszona). Hujjatda ball 9 boʻlib turadi, 3.1-jadvalda esa 9* — alohida ustun.
 * Toʻplam kabi har funksiyaga parametr qilib uzatilmaydi: faol loyihada Store qoʻyadi (seiszona.syncZone), alohida hisobda — inZone(doc, fn):
 * kvartira rejasi, meʼyor qoidalari, normfix, sahna. Qoʻyilmasa — oddiy 9 ball.
 */
let star = false;
export const pnStar = (): boolean => star;
export const setStar = (v: boolean): void => { star = v; };
/** Kesh kalitiga qoʻshimcha: UA va 9* dan boshqasida boʻsh — eski kalitlar oʻzgarmaydi */
export const pnKey = (): string => (cur === 'UA' ? '|UA' : star ? '|9*' : '');
