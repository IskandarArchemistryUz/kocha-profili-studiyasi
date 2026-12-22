/** Taklifni qabul qilish: faqat eskizga xos maydonlar olinadi, joyga bogʻliq (umumiy) sozlamalar joriy hujjatniki qoladi */
import { addEskiz, ESKIZ_KEYS, ESKIZ_MAX, SHARED_SETTINGS } from '../../core/eskiz';
import type { EskizKpi, Project } from '../../core/doc';
export const eskizJoyi = (doc: Project): boolean => (doc.eskizlar?.length ?? 1) < ESKIZ_MAX;
export function eskizgaQoy(doc: Project, t: Project, yangi: boolean, kpi?: EskizKpi, nom?: string): Project {
  const o = { ...(yangi ? addEskiz(doc, 'nusxa', kpi, nom?.slice(0, 40)) : doc) } as unknown as Record<string, unknown>, s = { ...t.settings } as Record<string, unknown>;
  // loyihaga umumiy, lekin buyruq oʻzgartirishi mumkin boʻlganlar: koʻcha kesimlari, saqlanadigan va olib tashlangan mavjud binolar, ularning vazifasi
  for (const k of [...ESKIZ_KEYS, 'profiles', 'removed', 'removedAt', 'keep', 'keepAt', 'keepRings', 'ctxUse'] as const) { if (k === 'settings') continue; if (t[k] === undefined) delete o[k]; else o[k] = t[k]; }
  for (const k of SHARED_SETTINGS) { const v = doc.settings[k]; if (v === undefined) delete s[k]; else s[k] = v; }
  return { ...o, settings: s, updated: new Date().toISOString() } as unknown as Project;
}
/**
 * Ishchi oqimdan kelgan hujjat — nusxa: hamma obyekti yangi. Oʻzgarmagan bino, koʻcha va qismlar oʻrniga `eski` dagilarning oʻzi qoʻyiladi,
 * shunda sahna ham, hisob keshi ham faqat haqiqatan oʻzgarganini qayta quradi. Mazmuni oʻzgarmaydi.
 */
export function ulash(eski: Project, yangi: Project): Project {
  const bir = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b), out = { ...yangi } as unknown as Record<string, unknown>;
  for (const k of Object.keys(yangi) as (keyof Project)[]) {
    const a = eski[k] as unknown, b = yangi[k] as unknown; if (a === b) continue;
    if (Array.isArray(a) && Array.isArray(b) && b.length && (b[0] as { id?: unknown } | null)?.id !== undefined) {
      const M = new Map((a as { id: unknown }[]).map(x => [x.id, x])), r = (b as { id: unknown }[]).map(x => { const y = M.get(x.id); return y && bir(y, x) ? y : x; }); out[k] = r.length === a.length && r.every((x, i) => x === a[i]) ? a : r;
    } else if (bir(a, b)) out[k] = a;
  }
  return out as unknown as Project;
}
