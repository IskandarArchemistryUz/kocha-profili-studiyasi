/**
 * Bogʻshunos — har hududning oʻz holati (22.12.2026, egasi: «Hovlidagi besh xato»).
 * Tahrirlar, kesim chiziqlari, aksonometriyalar va texnik shart nuqtalari hudud koordinata boshiga nisbatan metrda yozilgan: boshqa hovlida ular
 * begona joyga tushadi. Shuning uchun hudud almashganda joriy holat roʻyxatga olinadi, qaytilganda esa joyi boʻyicha topiladi (blok raqami boʻyicha
 * emas: Master rejaga blok qoʻshilsa, raqam boshqa hovliga oʻtib ketadi). Har variantning tahrirlari ham alohida, faol variant bitta.
 */
import { frame } from '../core/geo';
import type { LngLat } from '../core/doc';
import type { AksoReq } from './akso';
import type { Prog } from './dastur';
import type { Edit } from './edits';
import type { BgSite, BgTu, XY } from './types';

export type VarId = 'A' | 'B' | 'C';
/** hududga bogʻliq holat: chosen — faol variant, edits — uning tahrirlari, ed — qolgan variantlarniki */
export interface Own { chosen: VarId; edits?: Edit[]; ed?: Partial<Record<VarId, Edit[]>>; prog?: Prog; kl?: { name: string; a: XY; b: XY }[]; akso?: (AksoReq & { title: string })[]; tu?: BgTu[] }
/** roʻyxatdagi (hozir ochilmagan) hudud: oʻz chegarasi, koordinata boshi va sozlamalari bilan */
export interface Hudud extends Own { site: BgSite & { src?: string } }

/** manba turi: hovli bilan uning butun bloki markazi ustma-ust tushadi, lekin ular boshqa hudud */
const kind = (src?: string) => /^(MR \w+|OSM)/.exec(src ?? '')?.[1] ?? '';
/** ogʻirlik markazi va maydoni (uchlar oʻrtachasi emas: burchakdagi yoy nuqtalari uni oʻnlab metrga surardi) */
function center(r: XY[]): { p: XY; a: number } { let a = 0, x = 0, y = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }); return a ? { p: [x / (3 * a), y / (3 * a)], a: Math.abs(a) / 2 } : { p: r[0], a: 0 }; }

/** halqalar roʻyxatidan oʻsha hudud indeksi: turi bir xil, markazi ≤ 25 m (katta bogʻda — enining choragi) siljigan; bir nechtasidan eng yaqini; yoʻq boʻlsa −1 */
function topIdx(L: { src?: string; ring: LngLat[] }[], src: string | undefined, ring: LngLat[]): number {
  const F = frame(ring[0]), mk = (r: LngLat[]) => center(r.map(p => F.toLocal(p) as XY)), c = mk(ring); let i = -1, best = Math.max(25, 0.25 * Math.sqrt(c.a));
  L.forEach((h, j) => { if (kind(h.src) !== kind(src)) return; const { p } = mk(h.ring), d = Math.hypot(p[0] - c.p[0], p[1] - c.p[1]); if (d <= best) { best = d; i = j; } });
  return i;
}
const geo = (s: Hudud['site']): LngLat[] => { const F = frame(s.origin); return s.boundary.map(p => F.toGeo(p) as LngLat); };

/**
 * Hududga oʻtish: joriy hudud holati roʻyxatga olinadi, yangisiniki (avval ochilgan boʻlsa) roʻyxatdan qaytadi.
 * o — koordinata boshi: qaytilgan hududda eskisi saqlanadi, shunda chegarasi oʻzgarsa ham tahrirlar joyidan siljimaydi; eski — uning avvalgi sozlamalari.
 */
export function almash(S: Own & { site: Hudud['site'] | null; hud?: Hudud[] }, src: string | undefined, ring: LngLat[]): { o: LngLat; eski: Hudud['site'] | null; own: Own & { hud: Hudud[] } } {
  const hud = [...(S.hud ?? [])], n = ring.length;
  if (S.site) hud.push({ site: S.site, chosen: S.chosen, edits: S.edits, ed: S.ed, prog: S.prog, kl: S.kl, akso: S.akso, tu: S.tu });
  const i = topIdx(hud.map(h => ({ src: h.site.src, ring: geo(h.site) })), src, ring), h = i >= 0 ? hud.splice(i, 1)[0] : null;
  return { o: h?.site.origin ?? [+(ring.reduce((a, p) => a + p[0], 0) / n).toFixed(7), +(ring.reduce((a, p) => a + p[1], 0) / n).toFixed(7)], eski: h?.site ?? null, own: { chosen: h?.chosen ?? S.chosen, edits: h?.edits ?? [], ed: h?.ed, prog: h?.prog, kl: h?.kl, akso: h?.akso, tu: h?.tu, hud } };
}
/** Saqlangan hududning Master rejadagi hozirgi nomzodi (joyi boʻyicha); hovli endi yoʻq boʻlsa — null */
export const topish = <T extends { id: string; ring: LngLat[] }>(L: T[], s: Hudud['site']): T | null => L[topIdx(L.map(c => ({ src: `MR ${c.id}`, ring: c.ring })), s.src, geo(s))] ?? null;

/** Faol variantni almashtirish: joriy variant tahrirlari saqlanadi, yangisiniki ochiladi */
export function pickVar(S: Own, k: VarId): Pick<Own, 'chosen' | 'edits' | 'ed'> {
  if (k === S.chosen) return { chosen: k, edits: S.edits, ed: S.ed };
  const { [k]: edits = [], ...ed } = { ...S.ed, [S.chosen]: S.edits ?? [] } as Partial<Record<VarId, Edit[]>>;
  return { chosen: k, edits, ed };
}
/** variantning tahrirlari (faol boʻlsa ham, boʻlmasa ham) */
export const editsOf = (S: Own, k: VarId): Edit[] => (k === S.chosen ? S.edits : S.ed?.[k]) ?? [];
