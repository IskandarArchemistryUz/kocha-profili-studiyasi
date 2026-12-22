/**
 * Xizmat radiusi qamrovi: obyektlar atrofidagi radius doiralari birlashmasi — bitta chegara (22.12, albom; kod koʻrigidan keyin alohida modul).
 *  · hamma obyekt hisobga olinadi: ramkadan tashqaridagi maktab ham uchastkani qamrashi mumkin (oldin faqat koʻringanlari — chetda soxta «qamrovsiz» joy);
 *  · yarmiga boʻlib birlashtiriladi: 400 nuqtada ≈ 0,1 s (hammasi birdaniga — 3 s dan ortiq, sahifa qotardi);
 *  · natija shu obyektlar roʻyxati uchun saqlanadi — varaq qayta chizilganda qayta hisoblanmaydi.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { XY } from './geo';

const N = 48;
const disk = (p: XY, r: number): Polygon => { const q = Array.from({ length: N }, (_, i): [number, number] => [Math.round((p[0] + r * Math.cos(i / N * 2 * Math.PI)) * 100) / 100, Math.round((p[1] + r * Math.sin(i / N * 2 * Math.PI)) * 100) / 100]); return [[...q, q[0]]]; };
function birlash(P: XY[], r: number, ax: 0 | 1): MultiPolygon {
  if (P.length === 1) return [disk(P[0], r)];
  const Q = [...P].sort((a, b) => a[ax] - b[ax]), m = Q.length >> 1, k = ax ? 0 : 1;
  return polygonClipping.union(birlash(Q.slice(0, m), r, k), birlash(Q.slice(m), r, k));
}
const KESH = new WeakMap<XY[], { r: number; q: MultiPolygon | null }>();
/** birlashma (mahalliy metrda); null — hisoblab boʻlmadi (chaqiruvchi alohida doiralarni chizadi) */
export function qamrov(src: XY[], r: number): MultiPolygon | null {
  const c = KESH.get(src); if (c && c.r === r) return c.q;
  // bir metrga yaqin nuqtalar bitta hisoblanadi (bitta obyekt loyihada ham, OSM da ham boʻlishi mumkin)
  const P = [...new Map(src.map(p => [`${Math.round(p[0])},${Math.round(p[1])}`, p])).values()];
  let q: MultiPolygon | null = [];
  if (P.length) { try { q = birlash(P, r, 0); } catch { q = null; } }
  KESH.set(src, { r, q }); return q;
}
