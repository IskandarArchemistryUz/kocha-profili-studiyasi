/**
 * Harakatlar ichidagi yozuvlar 10 tilda. Interfeysda bor soʻz (koʻrinish nomi, koʻrsatkich, menyu qatori) interfeysning oʻz tarjimasidan olinadi,
 * qolgani — ./soz.json da (qiymat — [en, ru, es, pt, fr, az, uk, tr, kk]). Bir soʻz ikki maʼnoda kelsa, kalitda «|» dan keyin maʼnosi yoziladi:
 * «Reja|guruh» — qadamlar guruhi, «Reja» — koʻrinish turi.
 */
import { getLang, tr } from '../../i18n';
import SOZ from './soz.json';

const TIL = ['en', 'ru', 'es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'];
export function soz(s: string): string {
  const uz = s.split('|')[0], v = (SOZ as Record<string, string[]>)[s], l = getLang();
  return !v ? tr(uz) : l === 'uz' ? uz : v[TIL.indexOf(l)] || v[0];
}
