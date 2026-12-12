/**
 * 11.12 (albom tekshiruvi 6–8, egasi 14:14): mijoz albomida meʼyor bandlariga havolalar («(29-jadval)», «(п. 667)», «(table 4)» …)
 * sukutda koʻrinmaydi — varaqdagi «Meʼyor havolalari» bezagi yoqilsa qoladi. Ichki izohlar (TALQIN — talqin) har doim olib tashlanadi.
 * Tarjimadan KEYIN, tayyor SVG matnlariga qoʻllanadi (10 tilning hammasi uchun naqshlar); data-notr tegidagi matnga (loyiha nomi) tegmaydi.
 */
const NUM = String.raw`\d+(?:\s*[,–-]\s*\d+)*`;
/** havola boʻlagi: «29-jadval», «666, 669-band», «п. 92», «пп. 666, 669», «табл. 29», «cl. 417», «Table 29», «29-кесте», «417-тармақ», «92-ci bənd», «md. 417» … */
const REF = new RegExp(String.raw`(?:(?:ShNQ|ШНК|SHNQ)\s+)?(?:` + [
  `${NUM}-(?:band|jadval|jad\\.|тармақ|кесте)`,
  `${NUM}-(?:ci|cu|cü|cı|ü|u|i|ı)\\s+(?:bənd|cədvəl)`,
  `(?:п|пп|табл|cl|art|apdo|ap|md)\\.\\s*${NUM}`,
  `(?:table|tableau|tabla|tabela|tablo|cədvəl|madde|item|ponto|bənd)\\s+${NUM}`,
].join('|') + `)`, 'iu');
const TALQIN = String.raw`(?:TALQIN|ТОЛКОВАНИЕ|INTERPRETATION|TƏFSİR|INTERPRÉTATION|INTERPRETACIÓN|INTERPRETAÇÃO|ТҮСІНДІРМЕ|ТЛУМАЧЕННЯ|YORUM)`;
const TQ = new RegExp(String.raw`\s*[;,]?\s*${TALQIN}(?:\s*[—:-][^;)]*)?`, 'gu');
const WHOLE = new RegExp(String.raw`^\s*${REF.source}\s*$`, 'iu');
/** «moratoriy» (daraxtlar) — huquqiy izoh, mijoz albomida kerak emas (egasi 11.12, 7-band) — har doim olib tashlanadi */
const MORA_SRC = '(?:moratoriy|moratoriya|moratorium|мораторий|moratoire|moratoria|moratória|мораторій|moratoryum)';
const MORA = new RegExp(`^\\s*${MORA_SRC}\\s*$`, 'iu');
const TQ1 = new RegExp(TALQIN, 'u');
const REF1 = new RegExp(REF.source, 'iu'), MORA1 = new RegExp(MORA_SRC, 'iu');
/** qavs ichidagi roʻyxatdan bitta boʻlakni (havola yoki moratoriy) — ajratuvchisi bilan — olib tashlash */
const dropPart = (x: string, src: string) => x.replace(new RegExp(`(^|[;,])\\s*${src}\\s*(?=[;,]|$)`, 'giu'), '$1');

/** Bitta matndan: qavs ichidagi havola boʻlaklarini olib tashlaydi (boshqa boʻlaklar qoladi: «(п. 87, ≤ 30 %)» → «(≤ 30 %)»).
 *  Havolasi yoʻq qavslarga tegmaydi («(1,5 m)», «(0 %)», «(HAND)»). */
export function stripRefs(s: string, keepRefs = false): string {
  let t = s.replace(/(\s*)\(([^()]*)\)/g, (m, sp: string, inner: string) => {
    if (!TQ1.test(inner) && !MORA1.test(inner) && !(REF1.test(inner) && !keepRefs)) return m;
    let x = dropPart(inner.replace(TQ, ''), MORA_SRC);
    if (!keepRefs) x = dropPart(x, REF.source);
    x = x.replace(/^[\s;,]+|[\s;,]+$/g, '').replace(/\s*([;,])(?:\s*[;,])+\s*/g, '$1 ').trim();
    return x ? `${sp}(${x})` : '';
  });
  t = t.replace(TQ, '');   // qavssiz talqin izohi
  if (MORA.test(t) || (!keepRefs && WHOLE.test(t))) return '';   // matn faqat moratoriy yoki havoladan iborat (jadval katagi)
  return t === s ? s : t.replace(/\s{2,}/g, ' ').replace(/\s+([),.])/g, '$1');
}

/** Tayyor SVG ning matn tugunlari (data-notr tegidagilardan tashqari) */
export function stripNormRefs(svg: string, keepRefs = false): string {
  return svg.replace(/(<[^<>]*)>([^<>]*\p{L}[^<>]*)</gu, (m, tag: string, t: string) => (tag.includes('data-notr') ? m : `${tag}>${stripRefs(t, keepRefs)}<`));
}
