/** Gapirib boshqarish: gap oxiridagi «yubor» va taklifga javob. AI siz oʻqiladi, shuning uchun faqat butun soʻz toʻgʻri kelganda. */
import { tozala } from './oddiy';

const YUBOR = /(?:^|[\s,.;:!?]+)(?:yubor(?:ing)?|jo[ʻʼ‘’'`´]?nat(?:ing)?|юбор(?:инг)?|жўнат(?:инг)?|отправь(?:те)?|отправляй)[\s,.;:!?]*$/i;
/** «… yubor»: undan oldingi matn; boshqa gapda — null */
export const yuborsiz = (gap: string): string | null => YUBOR.test(gap) ? gap.replace(YUBOR, '').trim() : null;

const QOLLA = /^(ha )?(qolla(ng|sin|yman|ymiz)?|qabul( qil(ing|dim|aman|amiz)?)?|primeni(t|te)?)$/, RAD = /^(yoq )?(rad( et(ing|aman|amiz)?)?|bekor( qil(ing|aman|amiz)?)?|kerak emas|otmeni(t|te)?|otmena)$/;
/** Taklifga javob. «Ha», «mayli» yetarli emas: reja faqat aniq aytilganda oʻzgaradi */
export function qaror(gap: string): 'qolla' | 'rad' | null { const s = tozala(gap).replace(/[\s,.;:!?]+/g, ' ').trim(); return QOLLA.test(s) ? 'qolla' : RAD.test(s) ? 'rad' : null; }
