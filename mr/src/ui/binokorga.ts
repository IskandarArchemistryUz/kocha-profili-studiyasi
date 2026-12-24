/**
 * Binoni Binokorda ochish va qaytgan natijani oʻqish: brauzer xotirasidagi yozuvlar (24.12.2026). Hisob — core/binokor.ts.
 *   mr@<bino loyihasi>          — paket, Master reja → Binokor
 *   mr-oxirgi@<bino loyihasi>   — oxirgi almashuv, Binokor yozadi
 *   binokor-3@<bino loyihasi>   — Binokordagi toʻliq loyiha
 *   bkn.<bino loyihasi>@<loyiha> — natija, Binokor → Master reja: oʻqilgach oʻchadi
 *   bk.<bino loyihasi>@<loyiha>  — toʻliq loyihaning nusxasi: Master reja loyihasi bilan bulutga ketadi (storage/svcstate.ts) va boshqa qurilmada ham ochiladi
 */
import type { Building, Project } from '../core/doc';
import { bkNatija, bkPaket, type BkNatija, type BkPaket } from '../core/binokor';
import { binoRejasi } from '../core/apartments';
import { mark, tf } from '../i18n';
import { fmt } from './dom';

const HOLAT = 'binokor-3', PAKET = 'mr', OXIRGI = 'mr-oxirgi', KIR = 'bkn.', NUSXA = 'bk.';
const oqi = (k: string): any => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
/** toʻliq loyihaning xeshi — Binokordagi bilan bir xil (public/binokor/mrulash.js, izi) */
export function loyihaIzi(S: unknown): string { const t = JSON.stringify(S); let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return `${h.toString(36)}.${t.length.toString(36)}`; }

/** Loyiha bilan kelgan nusxa bu qurilmadagidan yangi boʻlsa yoki bu yerda hali yoʻq boʻlsa — shu tiklanadi. Qaytarilmagan tahrir ustiga yozilmaydi */
function nusxadan(p: string, sid: string): void {
  const n = oqi(`${NUSXA}${sid}@${p}`); if (!n?.S || !n.ox || !(n.ox.t > 0)) return;
  const bor = oqi(`${HOLAT}@${sid}`), ox = oqi(`${OXIRGI}@${sid}`); if (bor?.S && (!ox || ox.t >= n.ox.t || loyihaIzi(bor.S) !== ox.iz)) return;
  localStorage.setItem(`${HOLAT}@${sid}`, JSON.stringify({ S: n.S, f: n.f, fasad: n.fasad })); localStorage.setItem(`${OXIRGI}@${sid}`, JSON.stringify(n.ox));
}
/** Paketni yozadi va Binokor loyihasining kodini qaytaradi. Binoni ochib boʻlmasa null; xotira toʻlgan boʻlsa — xato */
export function binokorgaYoz(doc: Project, b: Building, nom: string): string | null {
  const q = bkPaket(doc, b, binoRejasi(doc, b.id), nom, Date.now()); if (!q) return null;
  nusxadan(doc.id, q.id); const ox = oqi(`${OXIRGI}@${q.id}`); if (ox?.t >= q.t) q.t = ox.t + 1;   // boshqa qurilmaning soati oldinda boʻlsa ham paket yangi hisoblansin
  localStorage.setItem(`${PAKET}@${q.id}`, JSON.stringify(q)); return q.id;
}
/** Qaytgan natijalar, eskisidan yangisiga; oʻqilgani oʻchadi */
export function binokordanOl(p: string): BkNatija[] {
  const K: string[] = [], R: BkNatija[] = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith(KIR) && k.endsWith(`@${p}`)) K.push(k); } for (const k of K) { const n = bkNatija(oqi(k)); localStorage.removeItem(k); if (n && n.p === p) R.push(n); } } catch { /* xotira yopiq */ }
  return R.sort((a, b) => a.t - b.t);
}
/** Bino oxirgi marta Binokorga qanday yuborilgani: oʻlchami, maydoni va xonadonlari — solishtirish uchun */
export const yuborilgani = (sid: string): Pick<BkPaket, 'um' | 'xon' | 'L' | 'B' | 'n' | 't'> | null => { const q = oqi(`${PAKET}@${sid}`); return q && [q.um, q.xon, q.L, q.B, q.n, q.t].every(v => typeof v === 'number') ? q : null; };
/** Qaytgan binoda nima oʻzgargani bitta gapda, tanlangan tilda. e — Binokorga yuborilgandagi holati (yuborilgani), z — hozirgisi; reja — qavat rejasi ham tahrirlangan */
export function qaytdiMatni(e: ReturnType<typeof yuborilgani>, z: { L: number; B: number; n: number; um: number; xon: number }, reja: boolean): string {
  const f = (v: number) => fmt(v), olch = (q: { L: number; B: number }) => `${fmt(q.L / 1000, 1)} × ${fmt(q.B / 1000, 1)}`, Q: [string, Record<string, string>][] = [];
  if (e && (Math.abs(e.L - z.L) > 20 || Math.abs(e.B - z.B) > 20)) Q.push(['oʻlchami ${a} → ${b} m', { a: olch(e), b: olch(z) }]);
  if (e && e.n !== z.n) Q.push(['qavat ${a} → ${b}', { a: f(e.n), b: f(z.n) }]);
  if (e && e.um !== z.um) Q.push(['maydon ${a} → ${b} m²', { a: f(e.um), b: f(z.um) }]);
  if (e && z.xon && e.xon !== z.xon) Q.push(['xonadon ${a} → ${b}', { a: f(e.xon), b: f(z.xon) }]);
  if (reja) Q.push(['qavat rejasi yangilandi', {}]);
  if (!Q.length) return z.xon ? tf('Koʻrinishi yangilandi. Maydon ${a} m², ${b} xonadon, oʻzgarmadi.', { a: f(z.um), b: f(z.xon) }) : tf('Koʻrinishi yangilandi. Maydon ${a} m², oʻzgarmadi.', { a: f(z.um) });
  const gap = (L: string[]) => { const t = L.join(', '); return `${t[0].toUpperCase()}${t.slice(1)}.`; };
  return mark(gap(Q.map(([k, v]) => tf(k, v))), () => gap(Q.map(([k, v]) => k.replace(/\$\{(\w)\}/g, (_m, x: string) => v[x]))));
}
/** `storage` hodisasi shu loyihaga natija keltirdimi (ilovada Master reja oʻz oynasida ochiq turadi) */
export const binokordanmi = (e: StorageEvent, p: string): boolean => !!e.newValue && !!e.key && e.key.startsWith(KIR) && e.key.endsWith(`@${p}`);
