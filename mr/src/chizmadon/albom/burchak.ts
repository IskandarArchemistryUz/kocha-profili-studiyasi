/**
 * Albom rejalarining burchagi (22.12). Egasi: «komponovkani yirikroq qilish kerak … kichik masshtabda katta obyektlarda deyarli bir nimani
 * ilgʻash qiyin». Choʻzilgan uchastka varaqqa qiya tushsa, reja varaqning uzun tomoni boʻylab buriladi va keyingi yirikroq standart
 * masshtabga sigʻadi (69 ga, 1 070 × 1 235 m: 1:7 500 → 1:5 000).
 * GOST 21.508, rejalarni joylash bandi: hudud chegarasining uzun tomoni varaqning uzun tomoni boʻylab, shimol tepada; shimoldan ogʻish chapga yoki oʻngga 90° gacha ruxsat.
 */
import type { XY } from '../../core/geo';
import { STD_SCALES } from '../model';
import { INK, n2, tx } from './uslub';

/** Shartli belgilar ustunidan qolgan reja ramkasi (A3 yotiq, mm) va uchastka atrofidagi hoshiya — katta tomonining ulushi (editor.ts mapOnly bilan bir xil) */
const RAMKA_W = 327, RAMKA_H = 225, HOSHIYA = 0.08;

/** Nuqtani reja burchagiga burish (metr: x — oʻngga, y — tepaga); 0 — oʻzgarmaydi */
export function burgich(deg: number): (p: XY) => XY {
  if (!deg) return p => p;
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  return p => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c];
}

/** Albom sahifasidagi shimol strelkasi (markazi x, y): reja burilgan boʻlsa — haqiqiy shimolga qaraydi, «Sh» yozuvi strelka uchida, tik */
export function strelka(x: number, y: number, deg: number, tr: (s: string) => string): string {
  const a = deg * Math.PI / 180;
  return `<path d="M0 -9L4.5 5L0 2L-4.5 5Z" transform="translate(${n2(x)} ${n2(y)})${deg ? ` rotate(${n2(deg)})` : ''}" fill="${INK}"/>`
    + tx(x + Math.sin(a) * 16, y - Math.cos(a) * 15 + 2.8, tr('Sh'), { fs: 8, w: 600, a: 'middle' });
}

/** Burchak burilganda uchastka egallaydigan joy (m); burchak — sheetSvg rot (daraja, musbat — soat strelkasi boʻylab) */
export function burilganOlcham(ring: XY[], deg: number): [number, number] {
  const B = burgich(deg);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const p of ring) { const [u, v] = B(p); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  return [u1 - u0, v1 - v0];
}

/** Barcha rejalar uchun bitta burchak (daraja): faqat standart masshtab yiriklashsa buriladi, aks holda 0 — shimol tepada */
export function rejaBurchagi(ring: XY[] | null | undefined): number {
  if (!ring || ring.length < 3) return 0;
  const k = (deg: number) => { const [w, h] = burilganOlcham(ring, deg), m = HOSHIYA * Math.max(w, h, 1e-6); return Math.min(RAMKA_W / (w + m), RAMKA_H / (h + m)); };   // mm / m
  const std = (q: number) => STD_SCALES.find(s => s >= 1000 / q) ?? Infinity;
  const A = Array.from({ length: 37 }, (_, i) => (i - 18) * 5).map(deg => ({ deg, k: k(deg) }));
  const best = Math.max(...A.map(a => a.k));
  if (std(best) >= std(k(0))) return 0;
  // eng yirik holatdan 3 % dan ortiq kichik boʻlmagan burchaklardan shimolga eng yaqini
  return A.filter(a => a.k >= best * 0.97 && std(a.k) === std(best)).reduce((m, a) => (Math.abs(a.deg) < Math.abs(m.deg) ? a : m)).deg;
}
