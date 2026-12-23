/**
 * 05.12 (egasi: «Koʻchasozda oʻzgartirilgan kesim Master rejaga qaytsin — loyiha ichidan kirilgan boʻlsa»):
 * Koʻchasoz B loyiha koʻchasi profilini tahrirlab «Master rejaga qoʻllash» bosadi → navbat (localStorage, loyiha boʻyicha);
 * Master reja shu loyihani ochganda navbatni oʻqiydi va `applyProfile` bilan qoʻllaydi (tarix, bulut, qayta generatsiya — odatdagidek).
 */
import type { KsEl } from './fromMr';

export interface KsPending { base: string; streets: string[]; els: KsEl[]; sk?: string; uk?: string; at?: number; /** 22.12: roʻyxatdan boshqa tayyor kesim olingan — profil shu nom bilan yoziladi */ nom?: string }
const key = (pid: string) => `ks-apply@${pid}`;
/** Roʻyxatdan boshqa tayyor kesim olingan boʻlsa — uning nomi (loyiha koʻchasining oʻzi va «Boʻsh kesim» profil nomini oʻzgartirmaydi) */
export const kesimNomi = (st: { tgS?: unknown; tplName?: unknown }): string | undefined => (typeof st.tgS === 'string' && !['pj', '-'].includes(st.tgS) && typeof st.tplName === 'string' ? st.tplName : undefined);

/** profil id → navbatdagi kesim */
export function pendingKs(pid: string): Record<string, KsPending> {
  try { const v = JSON.parse(localStorage.getItem(key(pid)) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
export function queueKs(pid: string, p: KsPending): void {
  try { const all = pendingKs(pid); all[p.base] = { ...p, els: p.els.map(e => [e[0], e[1], { ...e[2] }] as KsEl), at: Date.now() }; localStorage.setItem(key(pid), JSON.stringify(all)); } catch { /* xotira yopiq */ }
}
/** Master reja: navbatni olib, tozalaydi */
export function takeKs(pid: string): KsPending[] {
  const all = pendingKs(pid); try { localStorage.removeItem(key(pid)); } catch { /* */ }
  return Object.values(all).filter(p => p && typeof p.base === 'string' && Array.isArray(p.els) && p.els.length && Array.isArray(p.streets));
}
