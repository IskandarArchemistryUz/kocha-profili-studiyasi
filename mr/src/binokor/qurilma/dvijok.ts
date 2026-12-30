/** Binokor dvijogi: kompyuterdagi sahifaning oʻz fayllari (public/binokor/). Nusxa yoʻq: tartib va mazmun belgisi binokor.html dan olinadi, u yangilansa bu yerda ham yangilanadi. */
import type { Dv, Holat, Ombor, Uch } from './model';
export const FAYL = 'fasad-lugat lugat til loyiha namuna material modul katalog zina mebel jihoz joylash tomlar chekin oqlar yoydevor tashqiyoy burchak qiyshiq egri qism model tarkib qobiq karkas fasad-ulagich fasadulash kesim uch chizma olcham kesimchizma kesimoyna ichkari ushla varaq tekis nusxa mrulash buyruq'.split(' ');
export const NOM = 'BP CH QB QM MRU KTL NX MT US UCH TS VR TIL LY analyze TYPES'.split(' ');
export interface Loyiha { id: string | null; boshqada: string | null; och(): { d: Record<string, unknown> | null; nom: string }; chetga(): void; saqla(d: unknown, nom: string): boolean; rasm(u: string): unknown }
export type Dvijok = Dv & { LY: Loyiha };
/** sahifadagi skriptlardan dvijokka keragi, oʻz tartibida */
export function manzillar(html: string): string[] {
  const kerak = new Set(['binokor-yadro.js', 'binokor-korinish.js', ...FAYL.map(f => `binokor/${f}.js`)]), L = [...html.matchAll(/<script[^>]*\bsrc="\.\/([^"?]+)([^"]*)"/g)].filter(m => kerak.has(m[1]));
  if (L.length !== kerak.size) throw new Error('dvijok'); return L.map(m => `./${m[1]}${m[2]}`);
}
let ish: Promise<Dvijok> | null = null;
/** bir marta yuklanadi; internet uzilsa, qayta urinish mumkin (yuklangan fayl ikkinchi marta qoʻyilmaydi) */
export function yukla(): Promise<Dvijok> { return ish ??= boshla().catch(e => { ish = null; throw e; }); }
const bor = new Set<string>();
async function boshla(): Promise<Dvijok> {
  const W = window as unknown as { BINOKOR?: Dvijok }; if (W.BINOKOR) return W.BINOKOR;
  const r = await fetch('./binokor.html'); if (!r.ok) throw new Error('dvijok'); const L = manzillar(await r.text());
  for (const u of L) if (!bor.has(u)) { const k = document.createElement('link'); k.rel = 'preload'; k.as = 'script'; k.href = u; document.head.append(k); }
  for (const u of L) if (!bor.has(u)) { await new Promise<void>((ok, yoq) => { const s = document.createElement('script'); s.src = u; s.onload = () => ok(); s.onerror = () => { s.remove(); yoq(new Error('dvijok')); }; document.head.append(s); }); bor.add(u); }
  const s = document.createElement('script'); s.textContent = `window.BINOKOR = { ${NOM.join(', ')} };`; document.head.append(s); const E = (window as unknown as { BINOKOR?: Dvijok }).BINOKOR; if (!E) throw new Error('dvijok');
  if (!E.LY.id) { location.replace(E.LY.boshqada ?? './binokor.html'); return new Promise(() => undefined); }   // eski yozuv toʻliq muharrirniki
  return E;
}
/** loyihalar sahifasidagi karta rasmi: sahifadan chiqishda, bino oʻzgargan boʻlsa */
export function kartaRasmi(E: Dvijok, S: () => Holat, U: Uch): void {
  let oxirgi: Holat | null = null; const ol = (): void => { const K = S(); if (U.tekis || K === oxirgi) return; oxirgi = K; try { U.chiz(K); [480, 360].some(w => E.LY.rasm(U.varaqBurchak(w, w * .56 | 0, 'burchak').u)); } catch { /* rasmsiz ham ishlaydi */ } };
  addEventListener('pagehide', ol); document.addEventListener('visibilitychange', () => { if (document.hidden) ol(); });
}
/** ochiq loyihaning xotirasi: kompyuterdagi Binokor bilan bitta */
export const ombori = (E: Dvijok): Ombor => ({ och: () => E.LY.och(), chetga: () => E.LY.chetga(), saqla: (d, nom) => E.LY.saqla(d, nom) });
/** tayyor koʻrinish rasmi: bitta qatorli rasm tasmasidan i-chisi */
export const rasmcha = (fayl: 'fasad' | 'deraza', i: number, n: number): string => `background-image:url(./binokor/rasm/${fayl}.webp);background-size:${n * 100}% 100%;background-position:${n > 1 ? i / (n - 1) * 100 : 0}% 0`;
