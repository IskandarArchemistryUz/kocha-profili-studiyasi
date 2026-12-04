/**
 * 04.12 (sinov 17, 45-bandlar): uchastka shahar bosh rejasining qaysi zonalariga tushadi.
 * Manba — «Shahar bosh rejasi» qatlami (context/genplan, dshk.shaffofqurilish.uz). Qatlam obyektlari IndexedDB da, hisob esa
 * workerda — shuning uchun qisqa xulosa hujjatga yoziladi (`Project.gpSite`, tarixga yozilmaydi: store.amend).
 *
 * Moslik (TALQIN — rasmiy koʻchirma emas): turar joy va ijtimoiy obyektlar uchun «Aholi yashash joyi», «Aralash foydalanish»,
 * «Rivojlanish hududi», maktab/MTM/xizmat zonalari — mos; qishloq xoʻjaligi, yashil hudud, suv, sanoat, texnik infratuzilma,
 * qabriston, muhofaza/sanitariya — mos emas; koʻcha koridori (qizil chiziq) — alohida. Strategiya «Konservatsiya» va ish turi
 * «muhofaza» — yangi qurilish uchun mos emas.
 */
import polygonClipping, { type Polygon } from 'polygon-clipping';
import type { LngLat } from './doc';
import { frame, polyArea, type XY } from './geo';

export interface GpSitePart { zona: string; strategiya?: string; ish?: string; tahrir?: string; m2: number }
export interface GpSite { /** qatlam id va obyektlar soni — eskirganini bilish uchun */ layer: string; n: number; /** uchastka imzosi */ site: string; parts: GpSitePart[]; at: string }

export type GpFit = 'ok' | 'no' | 'street' | '?';
const nk = (s: string) => s.toLowerCase().replace(/[ʻʼ'`‘’]/g, '').replace(/[^a-zа-яё0-9]+/g, ' ').trim();
/** Zona nomi va strategiya boʻyicha moslik (yangi turar joy qurilishi uchun) */
export function gpFit(p: Pick<GpSitePart, 'zona' | 'strategiya' | 'ish'>): GpFit {
  const z = nk(p.zona), s = nk(p.strategiya ?? ''), w = nk(p.ish ?? '');
  if (/qizil chiziq|kocha koridori|yol qizil/.test(z)) return 'street';
  if (/konservatsiya/.test(s) && /muhofaza/.test(w)) return 'no';
  if (/qishloq xojalig|yashil|suv |suv$|suv boy|sanoat|ishlab chiqarish|texnik infratuzilma|muhandislik|qabriston|muhofaza|sanitariya|ormon|aeroport|temir yol|harbiy|maxsus/.test(z)) return 'no';
  if (/aholi yashash|turar|aralash|rivojlanish|mtt|mtm|maktab|talim|sogliq|maishiy|savdo|xizmat|jamoat|markaz/.test(z)) return 'ok';
  return '?';
}

export const siteSig = (site: { rings: LngLat[][] } | null): string => site ? site.rings.map(r => r.map(p => `${p[0].toFixed(6)},${p[1].toFixed(6)}`).join(';')).join('|') : '';

/** Uchastka × zonalar kesishmasi (m²). `feats` — qatlam obyektlari (`p.zona`, `p.strategiya`, `p.ish_turi`, `p.tahrir`) */
export function gpSiteParts(origin: LngLat, site: { rings: LngLat[][] }, feats: { polys?: LngLat[][][]; p: Record<string, string | number | null> }[]): GpSitePart[] {
  const fr = frame(origin), S: Polygon = site.rings.map(r => r.map(fr.toLocal).map(p => [p[0], p[1]] as [number, number]));
  const acc = new Map<string, GpSitePart>();
  for (const f of feats) {
    if (!f.polys?.length) continue;
    const zona = String(f.p.zona ?? ''); if (!zona) continue;
    let m2 = 0;
    for (const poly of f.polys) {
      const P: Polygon = poly.map(r => r.map(fr.toLocal).map(p => [p[0], p[1]] as [number, number]));
      let cut: Polygon[] = []; try { cut = polygonClipping.intersection(S, P) as Polygon[]; } catch { cut = []; }
      for (const c of cut) m2 += polyArea(c.map(r => r.map(p => [p[0], p[1]] as XY)));
    }
    if (m2 < 1) continue;
    const strategiya = f.p.strategiya != null ? String(f.p.strategiya) : undefined, ish = f.p.ish_turi != null ? String(f.p.ish_turi) : undefined, tahrir = f.p.tahrir != null ? String(f.p.tahrir) : undefined;
    const k = `${zona}|${strategiya ?? ''}|${ish ?? ''}`, o = acc.get(k);
    if (o) o.m2 += m2; else acc.set(k, { zona, ...(strategiya ? { strategiya } : {}), ...(ish ? { ish } : {}), ...(tahrir ? { tahrir } : {}), m2 });
  }
  return [...acc.values()].map(p => ({ ...p, m2: Math.round(p.m2) })).sort((a, b) => b.m2 - a.m2);
}

/** Hujjatdan oʻqilganda tozalash */
export function cleanGpSite(v: unknown): GpSite | undefined {
  const o = v as GpSite | undefined;
  if (!o || typeof o !== 'object' || typeof o.layer !== 'string' || typeof o.site !== 'string' || !Array.isArray(o.parts)) return undefined;
  const parts = o.parts.filter(p => p && typeof p.zona === 'string' && typeof p.m2 === 'number' && p.m2 >= 0).slice(0, 40)
    .map(p => ({ zona: p.zona.slice(0, 120), ...(typeof p.strategiya === 'string' ? { strategiya: p.strategiya.slice(0, 80) } : {}), ...(typeof p.ish === 'string' ? { ish: p.ish.slice(0, 120) } : {}), ...(typeof p.tahrir === 'string' ? { tahrir: p.tahrir.slice(0, 20) } : {}), m2: p.m2 }));
  return { layer: o.layer, n: typeof o.n === 'number' ? o.n : 0, site: o.site, parts, at: typeof o.at === 'string' ? o.at : '' };
}

/** Xulosa: mos emas zonalar ulushi (koʻcha koridorisiz), eng katta mos emas zona */
export function gpSummary(g: GpSite | undefined, siteM2: number): { badM2: number; badShare: number; bad: GpSitePart[]; unk: GpSitePart[]; street: number } | null {
  if (!g || !g.parts.length || siteM2 <= 0) return null;
  const bad = g.parts.filter(p => gpFit(p) === 'no'), unk = g.parts.filter(p => gpFit(p) === '?');
  const badM2 = bad.reduce((t, p) => t + p.m2, 0), street = g.parts.filter(p => gpFit(p) === 'street').reduce((t, p) => t + p.m2, 0);
  return { badM2, badShare: badM2 / siteM2, bad, unk, street };
}
