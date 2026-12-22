/**
 * 18.12 (albom, egasi kanvasi): yangi uslubdagi albom sahifalari «Loyiha albomi» (ketma-ket) maketida qaysi tartibda keladi.
 * Yengil modul — autolayout.ts shu yerdan oladi (albom sahifalari modullari yuklanmaydi).
 *   muqova (render + nom, koʻrsatkichlar, qurilish izi, mundarija) → Qisqa xulosa → Hudud va iqlim → Joylashuv → Huquqiy rejim →
 *   rejalar, aksonometriya, kesimlar, tahlil, jadvallar, renderlar, boshqa tayyor varaqlar →
 *   Hovli → Koʻchalar → Quyosh → Ijtimoiy → Pul oqimi → Sezgirlik → Kvartira → Koʻrsatkichlar → Meʼyorlar (oxirida).
 */
/** muqovaning pastki qismi (nom, koʻrsatkichlar, qurilish izi, mundarija) — faqat «Loyiha albomi»da, render bilan bitta varaqda */
export const MUQOVA_ID = 'p:page:a:muq';
/** «Qisqa xulosa» — muqovadan keyin darhol */
export const XULOSA_ID = 'p:page:a:xul';
/** «Hudud va iqlim» — davlat, viloyat va tuman bir-birining ichiga tushadigan xaritalar, quyosh, pasport, xulosa (22.12); yoqilgan boʻlsa,
 *  eski hudud varagʻidagi alohida materiallar (joylashuv xaritalari, quyosh yoʻli, pasport, xulosa) shu sahifa ichida hisoblanadi */
export const HUDUD_ID = 'p:page:a:hud';
/** hudud varagʻidan keyin, rejalardan oldin */
const OLDIN = ['p:page:a:joy', 'p:page:a:huq'];
/** boshqa tayyor varaqlardan keyin (kanvas tartibi) */
const KEYIN = ['p:page:a:hovli', 'p:page:a:kocha', 'p:page:a:quyosh', 'p:page:a:ijt', 'p:page:a:pul', 'p:page:a:sezgir', 'p:page:a:kv', 'p:page:a:tik', 'p:page:a:mey'];

/** seqRank uchun: albom sahifasining oʻrni (rejalar — 1, tayyor varaqlar — 8); albom sahifasi boʻlmasa — null */
export function albomRank(id: string): number | null {
  const a = OLDIN.indexOf(id);
  if (a >= 0) return 0.2 + a * 0.1;
  const b = KEYIN.indexOf(id);
  return b >= 0 ? 8.1 + b * 0.05 : null;
}
