/** Gap ichidagi nom: kichik harf bilan, qisqartma oʻzicha qoladi — «Maktab» → «maktab», «MTM (bogʻcha)» → «MTM (bogʻcha)» */
export const kichik = (s: string): string => s.split(' ').map(w => (/^\(?\p{Lu}{2,}/u.test(w) ? w : w.toLowerCase())).join(' ');
