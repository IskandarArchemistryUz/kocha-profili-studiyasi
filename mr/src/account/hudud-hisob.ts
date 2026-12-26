/* Foydalanish xaritasi hisobi: server qatorlari (oy × hudud × nima) → davr va hudud boʻyicha yigʻindi. DOM yoʻq (sinov: tests/unit/hudud.test.ts) */
import type { OwnerHudud, HududTur } from './session';

/** oy — «2026-12», chorak — toʻrt oylik «2026/2» (0, 1, 2), yil — «2026» */
export type Davr = 'oy' | 'chorak' | 'yil';
export interface Jami { loyiha: number; tanga: Map<string, number>; fayl: Map<string, number> }

export const davrKaliti = (d: Davr, oy: string): string => (d === 'oy' ? oy : d === 'yil' ? oy.slice(0, 4) : `${oy.slice(0, 4)}/${Math.floor((+oy.slice(5) - 1) / 4)}`);
const keyingiOy = (oy: string): string => { const y = +oy.slice(0, 4), m = +oy.slice(5); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };
/** Birinchi yozuvdan joriy oygacha uzluksiz oylar (boʻsh oy ham koʻrinadi) */
export function oylar(x: OwnerHudud): string[] {
  const out = [[...x.hudud, ...x.jami].reduce((a, r) => (r.oy < a ? r.oy : a), x.oy)];
  while (out[out.length - 1] < x.oy) out.push(keyingiOy(out[out.length - 1]));
  return out;
}
export const davrlar = (d: Davr, oy: string[]): string[] => [...new Set(oy.map(o => davrKaliti(d, o)))];

const yangi = (): Jami => ({ loyiha: 0, tanga: new Map(), fayl: new Map() });
const qosh = (j: Jami, r: { tur: HududTur; nima: string; soni: number; tanga: number }, k = 1): void => {
  if (r.tur === 'loyiha') { j.loyiha += k * r.soni; return; }
  const m = j[r.tur]; m.set(r.nima, (m.get(r.nima) ?? 0) + k * (r.tur === 'tanga' ? r.tanga : r.soni));
};
/** Hudud oʻz ichidagilar bilan: «Uzbekistan» ga hamma viloyat va tumanlar kiradi */
export const ichida = (h: string, hudud: string): boolean => h === hudud || h.startsWith(hudud + '|');
export function yigindi(x: OwnerHudud, hududlar: string[], d: Davr, kalit: string): Jami {
  const j = yangi();
  for (const r of x.hudud) if (davrKaliti(d, r.oy) === kalit && hududlar.some(h => ichida(r.h, h))) qosh(j, r);
  return j;
}
/** Hududi nomaʼlum sarf va fayllar: umumiy hisobdan hududga yozilganlari ayiriladi (manfiy boʻlmaydi) */
export function nomalum(x: OwnerHudud, d: Davr, kalit: string): Jami {
  const j = yangi();
  for (const r of x.jami) if (davrKaliti(d, r.oy) === kalit) qosh(j, r);
  for (const r of x.hudud) if (r.tur !== 'loyiha' && davrKaliti(d, r.oy) === kalit) qosh(j, r, -1);
  for (const m of [j.tanga, j.fayl]) for (const [k, v] of m) if (v <= 0) m.delete(k);
  return j;
}
export function birlashtir(...js: Jami[]): Jami {
  const o = yangi();
  for (const j of js) { o.loyiha += j.loyiha; for (const t of ['tanga', 'fayl'] as const) for (const [k, v] of j[t]) o[t].set(k, (o[t].get(k) ?? 0) + v); }
  return o;
}
const sum = (m: Map<string, number>): number => [...m.values()].reduce((a, b) => a + b, 0);
export const soni = (j: Jami, t: HududTur): number => (t === 'loyiha' ? j.loyiha : sum(j[t]));
/** Rang pogʻonalari chegarasi: 5 ta, katta farqda logarifmik (bitta yirik hudud qolganini oqartirib yubormasin) */
export function pogonalar(max: number, tekis = false): number[] {
  if (tekis || max < 12) { const q = Math.max(1, Math.ceil(max / 5)); return [1, 2, 3, 4, 5].map(i => i * q); }
  return [1, 2, 3, 4, 5].map(i => (i === 5 ? max : Math.round(max ** (i / 5))));
}
export const rang = (v: number, p: number[]): number => (v > 0 ? p.findIndex(t => v <= t) + 1 : 0);
