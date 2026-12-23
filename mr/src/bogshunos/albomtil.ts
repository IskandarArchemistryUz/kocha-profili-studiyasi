/**
 * Bogʻshunos · albom tili (22.12.2026, 3-bosqich «Albom va smeta»): varaqlar oʻzbek, rus va ingliz tillarida.
 *
 * Koddagi yozuv — oʻzbekcha asl nusxa. Lugʻat (albomtil.json) kaliti — shu yozuv, sonlar oʻrnida «#»: «Oʻrtacha # soat» → [ruscha, inglizcha].
 * Tarjimada sonlar shu tartibda qaytadi; tartib boshqacha boʻlsa «{2}» (ikkinchi son) yoziladi. Inglizchada oʻnlik vergul nuqtaga, minglik oraliq vergulga oʻtadi:
 * «12 500,5» → «12,500.5», foiz belgisi songa yopishadi. Yozuv butun holda topilmasa ajratgichlar boʻyicha boʻlaklanadi
 * (« · », « — », «: », «, » …), har boʻlak alohida izlanadi — shuning uchun roʻyxatlar («Pergola, Urna») ham tarjima boʻladi.
 * Tarjima matn qatorlarga boʻlinishidan OLDIN qilinadi (varaq.ts: para, jadval, belgilar …), aks holda boʻlingan qator lugʻatda topilmaydi.
 * Atoqli nom va lotincha tur nomi — asl(): tarjima qilinmaydi; yozuv ichida kelsa lugʻat kalitida «@» boʻladi: «Metro «@», # m».
 */
import LUGAT from './albomtil.json';

export type AlbomTil = 'uz' | 'ru' | 'en';
const NB = '\u2060', NT = '\u2063';   // koʻrinmas belgilar: «tarjima qilinmasin» boshi va oxiri
const L = LUGAT as unknown as Record<string, [string, string]>, YOQ = new Set<string>();
let TIL: AlbomTil = 'uz';

/** Interfeys tilidan albom tili: oʻzbek va rus — oʻzi, qolgan hamma til — ingliz */
export const albomTili = (t: string): AlbomTil => (t === 'uz' || t === 'ru' ? t : 'en');
export const hozirgiTil = (): AlbomTil => TIL;
/** Shimol belgisi: ruscha varaqda «С» */
export const SHIMOL = (): string => (TIL === 'ru' ? 'С' : 'N');
/** f ichida chizilgan hamma yozuv t tilida chiqadi */
export function tilBilan<R>(t: AlbomTil, f: () => R): R { const e = TIL; TIL = t; try { return f(); } finally { TIL = e; } }
/** Lugʻatda topilmagan yozuvlar (sinov uchun): oʻqilgach roʻyxat tozalanadi */
export const yoqlar = (): string[] => { const o = [...YOQ]; YOQ.clear(); return o; };
/** Tarjima qilinmaydigan yozuv: hudud va shaxs nomi, lotincha nom, tarjima qilib boʻlingan matn */
export const asl = (s: string): string => (TIL === 'uz' || !s ? s : NB + belgisiz(s) + NT);
/** Tarjima qilingan va qayta tarjima qilinmaydigan yozuv: eni oldindan oʻlchanadigan joylar uchun */
export const soz = (s: string): string => asl(tarj(s));
export const belgisiz = (s: string): string => (s.includes(NB) ? s.replace(/[\u2060\u2063]/g, '') : s);

const SON = /\d{1,3}(?:[ \u00a0]\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g, NOM = /\u2060([^\u2063]*)\u2063/g, BIR = new RegExp(`\u2060[^\u2063]*\u2063|${SON.source}`, 'g');
/** Son joriy til yozuvida: inglizchada «12 500,5» → «12,500.5» */
const son = (m: string): string => (TIL === 'en' ? m.replace(',', '.').replace(/[ \u00a0]/g, ',') : m);
/** Lugʻatga tushmaydigan yozuv (faqat son va belgi yoki topilmagan ibora): nomlar tegilmaydi, sonlar joriy til yozuviga oʻtadi */
const xom = (s: string): string => s.replace(BIR, m => (m[0] === NB ? belgisiz(m) : son(m)));
/** Lugʻat kaliti: sonlar «#», atoqli nomlar «@» bilan almashtirilgan yozuv */
export const kalit = (s: string): string => s.replace(NOM, '@').replace(SON, '#');
/** Andozaga sonlar (#), nomlar (@) yoki tartib raqami boʻyicha ({2}) qoʻyiladi */
const qoy = (t: string, n: string[], m: string[], h: string[]): string => { let i = 0, j = 0; return t.replace(/#|@|\{(\d+)\}/g, (c, k?: string) => (k ? h[+k - 1] : c === '@' ? m[j++] : n[i++]) ?? ''); };
const bosh = (s: string, f: (c: string) => string): string => f(s.charAt(0)) + s.slice(1);
const AJR = [' · ', ' — ', '; ', '. ', ': ', ', ', ' + ', ' / ', '–'];
/** Gap oxiridagi nuqta: «табл. 6.4», «дод. И.1», «п. 15.3.1» dagi qisqartma nuqtasi gapni boʻlmaydi */
const GAP = /(?<!табл|дод|[ ,(]п)\. /;

const ESDA: Record<string, Map<string, string | null>> = { ru: new Map(), en: new Map() };
function izla(s: string): string | null {
  if (!L[s] && !/\p{L}/u.test(s.replace(NOM, ''))) return xom(s);
  const E = ESDA[TIL], e = E.get(s); if (e !== undefined) return e;
  const r = izla0(s); if (E.size > 20000) E.clear(); E.set(s, r); return r;
}
function izla0(s: string): string | null {
  const h = (s.match(BIR) ?? []).map(xom), nm = [...s.matchAll(NOM)].map(x => x[1]), n = (s.replace(NOM, '').match(SON) ?? []).map(son), k = kalit(s), j = TIL === 'ru' ? 0 : 1, q = (t: string) => qoy(t, n, nm, h);
  if (L[k]) return q(L[k][j]);
  const kich = L[bosh(k, c => c.toLowerCase())]; if (kich) return bosh(q(kich[j]), c => c.toUpperCase());
  const kat = L[bosh(k, c => c.toUpperCase())]; if (kat) return bosh(q(kat[j]), c => c.toLowerCase());
  for (const a of AJR) { if (!s.includes(a)) continue; const p = s.split(a === '. ' ? GAP : a); if (p.length < 2 || p.some(x => (x.match(/\u2060/g)?.length ?? 0) !== (x.match(/\u2063/g)?.length ?? 0))) continue; const t = p.map(izla); if (t.every(x => x != null)) return t.reduce((x, y) => x + (a[0] === '.' && x!.endsWith('.') ? ' ' : a) + y); }
  const o = /^(.*\S) \(([^()]+)\)([.*†]?)$/.exec(s); if (o) { const x = izla(o[1]), y = izla(o[2]); if (x != null && y != null) return `${x} (${y})${o[3]}`; }
  const m = /^(.+?)([.*†!]+)$/.exec(s); if (m) { const x = izla(m[1]); if (x != null) return x + (x.endsWith('.') ? m[2].replace(/^\./, '') : m[2]); }
  const b = /^(\s+)(\S.*)$/.exec(s); if (b) { const x = izla(b[2]); if (x != null) return b[1] + x; }   // jadvaldagi ichki satr surilgan boʻladi
  return /^[A-Z]{1,4}(?: [\d.:-]+)?$/.test(s) ? s : null;   // shartli harf (N, P, WC) va standart raqami (EN 1176) — hamma tilda bir xil
}
/** Yozuvni joriy albom tiliga oʻgiradi; oʻzbekchada oʻzi qaytadi */
export function tarj(s: string): string {
  if (TIL === 'uz' || !s) return s;
  const r = izla(s); if (r == null) YOQ.add(s);
  const o = r ?? xom(s); return TIL === 'en' ? o.replace(/(\d) %/g, '$1%') : o;
}
/** Tayyor SVG boʻlagi (kesim, aksonometriya) ichidagi yozuvlar: har <text> butun holda tarjima qilinadi */
export function tarjSvg(g: string): string {
  if (TIL === 'uz') return g;
  const och = (s: string) => s.replace(/&(lt|gt|quot|amp);/g, (_, k: string) => ({ lt: '<', gt: '>', quot: '"', amp: '&' }[k]!)), yop = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  return g.replace(/(<text\b[^>]*>)([^<]+)(<\/text>)/g, (_, a: string, t: string, b: string) => a + yop(t === 'N' ? SHIMOL() : tarj(och(t))) + b);   // aksonometriyadagi yakka «N» — shimol
}
