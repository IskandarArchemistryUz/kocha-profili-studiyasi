/**
 * «Buyruq» koʻrinadimi: butun reja paneli va obyektni bosib turib buyruq berish oynasi.
 * 23.12.2026: sukut boʻyicha oʻchiq. Matni hozircha faqat oʻzbekcha, erkin jumla uchun AI serverda yoʻq, kvartira insolyatsiyasi esa unda tangasiz hisoblanadi;
 * qachon va qanday chiqishini egasi hal qiladi. Prototipda va sinovlarda localStorage `lab-buyruq` = 1 bilan yoqiladi.
 * Oʻchiq holatda ham koʻchani bosib turish ishlaydi: Koʻchasoz toʻgʻridan-toʻgʻri shu koʻcha bilan ochiladi (ui/editor.ts, ksXizmat).
 */
export const buyruqYoqiq = (): boolean => { try { return localStorage.getItem('lab-buyruq') === '1'; } catch { return false; } };
