/**
 * Panelda obyekt tanlab turib aytilgan qisqa gap — AI siz (agent/buyruq/oddiy), obyekt oynasidagi kabi.
 * Faqat bitta ish qiladi: gap aniq tanlanganning oʻziga aytilganmi. Shubha boʻlsa null — jumlani AI oʻqiydi.
 */
import { oddiy, tozala, type Nima } from './oddiy';
import { OBYEKT_AMAL, type AmalX } from './tur';

/** Butun reja yoki koʻp obyektni anglatadigan soʻzlar (oddiy.ts bularni maʼnosiz deb oʻtkazib yuboradi) */
const KOP = /\b(hamma|hammasi\w*|barcha\w*|har bir\w*|butun (reja|loyiha)\w*|loyiha\w*|binolar\w*|uylar\w*|dahalar\w*|kochalar\w*|vse|vseh|doma|zdaniya)\b/;
/** Tanlanganni koʻrsatadigan soʻzlar: ular bilan koʻplik ham tanlanganlar haqida */
const SHU = /\b(tanlangan\w*|tanlagan|belgilangan\w*|belgilagan|shu|bu|mana|ushbu|vibrann\w*|videlenn\w*|etot|etu|eti)\b/;

/** Toʻliq tushunilgan, ikkinchi oʻqilishi yoʻq va faqat obyekt amallaridan iborat gap; boshqasi — null */
export function tezOqish(matn: string, q: Nima): AmalX[] | null {
  const s = tozala(matn); if (KOP.test(s) && !SHU.test(s)) return null;
  const r = oddiy(matn, q); return r && 'amallar' in r && !r.yoki?.length && r.amallar.every(a => OBYEKT_AMAL.has(a.amal)) ? r.amallar : null;
}
