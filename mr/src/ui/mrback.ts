/**
 * 18-band: Master rejadan boshqa xizmatga (Joyshunos, Koʻchasoz, Render) oʻtilganda — qaytish manzili.
 * Shu brauzer varagʻida (sessionStorage) saqlanadi: loyiha, qadam va kamera. Xizmat sarlavhasida «← Master reja: <loyiha>»
 * tugmasi chiqadi; bosilganda aynan shu loyiha, shu qadam va shu kamera koʻrinishi tiklanadi.
 */
import { h, svgIcon } from './dom';
import { tr } from '../i18n';
import { ctxProject, projectHref } from '../core/projctx';
import { svcPickBtn, type SvcId } from './svcpick';
import { isSvcId } from '../storage/svcprojects';

export interface MrReturn { id: string; name: string; step: string; cam: unknown; at: number; /** loyiha markazi — boshqa xizmatdagi tahlil shu hududdami (chzsend.ts) */ origin?: [number, number]; /** loyihada uchastka chizilganmi — boʻlmasa markaz sukut, ishonchsiz */ hasSite?: boolean }
const K = 'mr-return', KB = 'mr-back', TTL = 24 * 3600 * 1000;

export function saveMrReturn(r: Omit<MrReturn, 'at'>): void { try { sessionStorage.setItem(K, JSON.stringify({ ...r, at: Date.now() })); } catch { /* */ } }
export function getMrReturn(): MrReturn | null {
  try { const v = JSON.parse(sessionStorage.getItem(K) || 'null') as MrReturn | null; return v && typeof v.id === 'string' && Date.now() - v.at < TTL ? v : null; } catch { return null; }
}
/** Master reja loyihasi manzili (app/ ichidagi sahifalardan) */
export const mrHref = (r: MrReturn): string => `./#/p/${encodeURIComponent(r.id)}`;
/** Qaytish tugmasi bosilgan — Master reja ochilganda qadam va kamera tiklanadi (bir marta) */
export function consumeMrBack(id: string): MrReturn | null {
  try { const b = sessionStorage.getItem(KB); if (b !== id) return null; sessionStorage.removeItem(KB); const r = getMrReturn(); return r && r.id === id ? r : null; } catch { return null; }
}
/**
 * Sarlavhadagi «← Master reja: <loyiha>» tugmasi.
 * 3-PR (14.11): loyiha manzilda (?p=) boʻlsa — shundan (nomi brauzer bazasidan); boʻlmasa — eski sessionStorage qaytish manzili.
 */
/** loyiha nomi bir marta oʻqiladi: sarlavha qayta chizilganda tugma «Master reja» ga qaytib miltillamaydi */
const NOM = new Map<string, string>();
export function mrBackBtn(svc?: SvcId): HTMLElement | '' {
  const p = ctxProject(), r = getMrReturn();
  // 14.11: loyiha faqat manzildan (?p=). Eski sessionStorage qaytish manzili ishlatilmaydi — alohida ochilgan xizmat
  // boshqa (oxirgi koʻrilgan) loyihaga qaytarib yuborardi. Xizmatsiz chaqiruvlar uchun avvalgidek.
  // 14.11: «s_…» — xizmatning oʻz loyihasi (Master reja emas) — oʻz «Loyihalar» oynasi
  if (svc && isSvcId(p)) return svcPickBtn(svc);
  const id = p ?? (svc ? null : r?.id); if (!id) return svc ? svcPickBtn(svc) : '';
  const bor = r && r.id === id ? r.name : NOM.get(id) ?? '', qayt = tr('Master rejaga qaytish');
  const nm = h('span', { class: 'nm' }, bor);
  const a = h('a', { class: 'btn btn-sm mr-back', id: 'mrBack', 'data-svc': 'mr', href: projectHref(id), title: bor ? `${qayt}: ${bor}` : qayt, onclick: () => { try { sessionStorage.setItem(KB, id); } catch { /* */ } } },
    svgIcon('<path d="M15 6l-6 6 6 6"/>'), h('span', {}, tr('Master reja')), nm);
  if (p && !bor) void import('../storage/db').then(m => m.getProject(p)).then(d => { if (d) { NOM.set(p, d.name); nm.textContent = d.name; a.title = `${qayt}: ${d.name}`; } }).catch(() => {});
  return a;
}
