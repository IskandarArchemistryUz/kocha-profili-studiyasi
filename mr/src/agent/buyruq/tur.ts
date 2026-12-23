/** Panel va ishchi oqim oʻrtasidagi shakllar */
import type { Project } from '../../core/doc';
import type { Result } from '../../norms/rules';
import type { Atrof } from './asos';
import type { XY } from '../../core/geo';
import type { BinoX, DahaX, KochaX } from './holat';
import type { Jurnal, Tur } from './yadro';
export interface QoidaX { id: string; title: string; status: Result['status']; value: Result['value'] | null; unit: string; limit: string | number; digits?: number; note: string; manba: string; where: Result['where'] | null }
export interface Kor { nom: string; kpi: Record<string, number | null>; sanoq: { fail: number; review: number; pass: number; na: number }; rules: QoidaX[]; dahalar: Omit<DahaX, 'gen'>[]; kochalar: KochaX[]; binolar: BinoX[] }
export interface FarqX { id: string; tur: Tur; title: string; manba: string; oldin: QoidaX | null; keyin: QoidaX | null; joyi: string[] }
export interface TaklifX { doc: Project; k: Kor; farq: FarqX[]; jurnal: Jurnal; ozgargan: string[] }
export interface Lugat { VAZIFALAR: (readonly [string, string])[]; TIPOLOGIYALAR: (readonly [string, string])[]; PROFILLAR: (readonly [string, string, number])[]; TEKSHIRILMAYDI: (readonly [string, string, string])[] }
/** Amal shakli yadro.tekshir da tekshiriladi */
export type AmalX = Record<string, any> & { amal: string };
/** Faqat bitta obyektga beriladigan amallar: butun reja buyrugʻida ishlamaydi */
export const OBYEKT_AMAL = new Set(['sur', 'bur', 'olcham', 'devor', 'pogona', 'nusxa', 'bol', 'korinish', 'bino_funksiya', 'navbat', 'dek', 'birinchi_balandlik', 'yangi_bino', 'qizildan', 'kocha_en', 'kocha_qism', 'kocha_sur', 'kocha_ochir', 'atrof_bino', 'atrof_yol']);
/** «Buyruq» panelida: amal tanlangan obyektga tegishli — obyekt amali yoki qamrovi aytilmagan reja amali (yoʻriqnomada «qamrov yozma») */
export const tanlanganga = (a: AmalX): boolean => OBYEKT_AMAL.has(a.amal) || (['qavat', 'birinchi_qavat', 'tom', 'ochir', 'funksiya', 'joylash'].includes(a.amal) && !a.qamrov) || (a.amal === 'kocha_profili' && !a.kocha);
/** Bitta javobda tanlanganga va boshqa obyektlarga amal aralashgan: qulf ikkinchisining qamrovini almashtirib yuborardi */
export const aralash = (amallar: AmalX[], tanlangan: string[]): boolean => amallar.some(tanlanganga) && !amallar.every(a => tanlanganga(a) || (!a.qamrov?.hammasi && !a.qamrov?.daha && a.qamrov?.bino?.length === tanlangan.length && a.qamrov.bino.every((n: string) => tanlangan.includes(n))));
/**
 * Ushlangan obyekt: buyruq faqat shunga tegishli. bino, kocha — id; daha — nomi (D-3); atrof, yol — OSM id.
 * nuqta — barmoq bosgan yer nuqtasi, qavat va devor — bosilgan qavat (1 dan) va kontur qirrasi, ekran — «oʻngga», «yuqoriga» soʻzlari uchun ekran oʻqlari.
 */
export interface Qulf { bino: string[]; kocha: string[]; daha: string[]; atrof: number[]; yol: number[]; nuqta?: XY; qavat?: number; devor?: number; ekran?: { ong: XY; yuqori: XY } }
/**
 * Bosiladigan taklif. butun — avval butun bino (tutash seksiyalari bilan) ushlanadi; qosh — shu binolar ham ushlanadi; orniga — faqat shular ushlanadi;
 * davom — amallar hozirgi buyruqqa qoʻshiladi (aks holda uning oʻrniga)
 */
export interface Variant { nom: string; amallar: AmalX[]; butun?: boolean; qosh?: string[]; orniga?: string[]; davom?: boolean }
export type Savol = { t: 'bekor'; id: number } | { t: 'yukla'; id: number; doc: Project; atrof: Atrof } | { t: 'sina' | 'tekshir'; id: number; amallar: AmalX[]; qulf?: Qulf | null };
/** tez — geometriya tayyor: sahnada darrov koʻrinadi; chala — kvartira insolyatsiyasidan boshqa hamma qoida tayyor */
export type Kelgan = { t: 'bosqich'; id: number; s: string } | { t: 'joriy'; id: number; k: Kor; lugat: Lugat } | { t: 'tez'; id: number; doc: Project; ozgargan: string[]; xulosa: string[]; izoh: string[] } | { t: 'chala'; id: number; x: TaklifX } | { t: 'taklif'; id: number; x: TaklifX; moslanadi: boolean } | { t: 'mos'; id: number; x: TaklifX | null; yechim?: Variant[]; /** moslab boʻlmadi: joyning chegarasi */ chegara?: string } | { t: 'tekshirildi'; id: number } | { t: 'xato'; id: number; s: string; bizniki: boolean; variant?: Variant[] };
