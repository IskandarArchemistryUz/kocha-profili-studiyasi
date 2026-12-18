/**
 * Albom faylidagi tashqi SVG/rasm manbalarini zararsizlantirish (xavfsizlik auditi G2, 18.12).
 * Albom JSON fayldan, ulashilgan loyihadan yoki boshqa foydalanuvchidan kelishi mumkin, xarita SVG si esa
 * sahifaga innerHTML bilan qoʻyiladi — shuning uchun skript, hodisa atributlari va tashqi havolalar olib tashlanadi.
 * Lab oʻzi yasagan bosh reja / reja SVG lari (path, rect, text, pattern, clipPath, image data:…) oʻzgarmaydi.
 */

/** mazmuni bilan butunlay olib tashlanadigan elementlar */
const DROP_WITH_BODY = /<\s*(script|foreignObject|iframe|object|embed|noscript|template|handler|listener)\b[\s\S]*?<\s*\/\s*\1\s*>/gi;
/** faqat tegi olib tashlanadigan (mazmuni qoladigan yoki yopilmagan) xavfli elementlar */
const DROP_TAG = /<\s*\/?\s*(script|foreignObject|iframe|object|embed|noscript|template|handler|listener|a|set|animate|animateMotion|animateTransform|animateColor|discard|base|meta|link)\b[^>]*>/gi;
/** <!DOCTYPE …>, <!ENTITY …>, <![CDATA[ … ]]>, izohlar va <?xml …?> */
const DECL = /<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<![^>]*>|<\?[\s\S]*?\?>/g;
/** on…= hodisa atributlari (boʻshliq yoki «/» dan keyin) */
const ON_ATTR = /([\s/])on[a-z][\w.:-]*\s*=\s*("[^"]*"|'[^']*'|[^\s>]*)/gi;
/** href / xlink:href / src: faqat ichki (#…) yoki data:image raster */
const LINK_ATTR = /([\s/])((?:xlink:)?href|src)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]*))/gi;
const OK_LINK = /^\s*(#|data:image\/(png|jpe?g|webp|gif|avif);)/i;
/** CSS: @import va tashqi url(…) */
const CSS_IMPORT = /@import[^;]*;?/gi;
const CSS_URL = /url\(\s*(['"]?)(?!#|data:image\/(png|jpe?g|webp|gif|avif);)[^)]*\)/gi;

/** Tashqi SVG boʻlagini zararsizlantiradi (oʻzgarmaguncha takrorlanadi — ichma-ich hiyla uchun). */
export function safeSvg(svg: string): string {
  let s = String(svg ?? ''), prev = '';
  for (let i = 0; i < 8 && s !== prev; i++) {
    prev = s;
    s = s.replace(DECL, '').replace(DROP_WITH_BODY, '').replace(DROP_TAG, '').replace(ON_ATTR, '$1')
      .replace(LINK_ATTR, (m, sep: string, _n: string, _q: string, a?: string, b?: string, c?: string) => (OK_LINK.test(a ?? b ?? c ?? '') ? m : sep))
      .replace(CSS_IMPORT, '').replace(CSS_URL, 'none').replace(/javascript\s*:/gi, '');
  }
  return s;
}

/** Rasm manbasi (<image href>): faqat data:image/…, blob: yoki https:, qoʻshtirnoq/teg belgilarisiz. */
export function safeSrc(src: unknown): string | undefined {
  if (typeof src !== 'string') return undefined;
  const v = src.trim();
  if (!/^(data:image\/[\w.+-]+[;,]|blob:https?:|https:\/\/)/i.test(v) || /["<>`]/.test(v)) return undefined;
  return v;
}

/** Atribut qiymatiga qoʻyiladigan uslub satri (rang, shrift nomi …): xavfli belgilarsiz. */
export const safeAttr = (v: string): boolean => v.length <= 200 && !/["'<>&`]/.test(v);

/** Element / qatlam / varaq ID si: id="…" va url(#…) ichida xavfsiz. */
export const safeId = (v: unknown): v is string => typeof v === 'string' && /^[\w.:-]{1,80}$/.test(v);
