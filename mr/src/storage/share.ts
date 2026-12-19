/**
 * Jamoa ishi (01.12.2026) — server: server/src/collab.js. Ulashish sozlamasi (egasi), «Men bilan ulashilgan», taklif va havola bilan ochish.
 * Ulashiladigan loyiha bulutda boʻlishi shart (hujjat egasining hisobida turadi). Bir vaqtda jonli tahrir yoʻq:
 * muharrirlar navbat bilan saqlaydi, versiya mos kelmasa mavjud «boshqa qurilmada oʻzgargan» oynasi chiqadi.
 */
import { api, download, CloudError, type CloudItem } from './cloud';
import { getProject } from './db';
import { getVia, setVia, dropVia, type ViaRole } from './via';
import { getLang } from '../i18n';

export type MemberRole = 'comment' | 'edit';
export interface Member { email: string; role: MemberRole; added: string }
export type LinkMode = 'view' | 'review';
export interface ShareState { sk: string | null; link: string | null; linkMode?: LinkMode; members: Member[]; limits: { members: number }; invited?: boolean }
export interface SharedItem { sk: string; id: string; type: string; name: string; meta: Record<string, unknown>; version: number; updated: string; role: MemberRole; owner: string | null }

const P = (id: string) => `/projects/${encodeURIComponent(id)}/share`;
export const shareState = (id: string): Promise<ShareState> => api(P(id));
export const addMember = (id: string, email: string, role: MemberRole): Promise<ShareState> => api(`${P(id)}/members`, 'POST', { email, role, lang: getLang() });
export const removeMember = (id: string, email: string): Promise<ShareState> => api(`${P(id)}/members?email=${encodeURIComponent(email)}`, 'DELETE');
export const setLink = (id: string, on: boolean, rotate = false, mode?: LinkMode): Promise<ShareState> => api(`${P(id)}/link`, 'POST', { on, rotate, ...(mode ? { mode } : {}) });
/** 18.12: aʼzo telefon raqami bilan (+998…) — xat ketmaydi, havolani Telegramda yuborish */
export const isPhone = (who: string): boolean => who.startsWith('+');
export const telegramShare = (url: string, text: string): string => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
export const sharedWithMe = (): Promise<{ items: SharedItem[] }> => api('/shared');
export const leave = (sk: string): Promise<{ ok: boolean }> => api(`/collab/${encodeURIComponent(sk)}/leave`, 'POST', {});

/** ilova manzili (hash siz) + yoʻl: taklif va koʻrish havolalari */
const base = (): string => (typeof location === 'undefined' ? '' : location.origin + location.pathname);
export const memberUrl = (sk: string): string => `${base()}#/s/${sk}`;
export const linkUrl = (token: string): string => `${base()}#/l/${token}`;

export type OpenResult = { id: string; mine: boolean; role: ViaRole | 'owner' };
/**
 * Taklif (sk) yoki havola (token) bilan ochish: hujjat shu brauzerga yuklanadi va kirish yoʻli yozib qoʻyiladi.
 * Loyiha oʻzimizniki boʻlsa (egasi oʻz havolasini ochgan) — brauzerdagi nusxaga tegilmaydi.
 */
export async function openShared(kind: 'sk' | 'token', value: string): Promise<OpenResult> {
  const path = kind === 'sk' ? `/collab/${encodeURIComponent(value)}` : `/link/${encodeURIComponent(value)}`;
  const r = await api<{ project: CloudItem; role: ViaRole | 'owner'; owner?: string | null; mode?: 'view' | 'review' }>(path);
  const id = r.project.id;
  if (r.role === 'owner') return { id, mine: true, role: 'owner' };
  const cur = await getVia(id);
  // shu id li oʻz loyihasi (kirish yoʻli yozilmagan) brauzerda bor — ustidan yozilmaydi
  if (!cur && await getProject(id)) return { id, mine: true, role: r.role };
  // jamoa aʼzosi havolani ham ochsa — kuchliroq huquq (sk) saqlanadi
  if (kind === 'token' && cur?.sk) { await download(id); return { id, mine: false, role: cur.role }; }
  await setVia(id, kind === 'sk' ? { sk: value, role: r.role, owner: r.owner ?? null } : { token: value, role: 'view', mode: r.mode ?? 'view' });
  try { await download(id); } catch (e) { if (!cur) await dropVia(id); throw e; }
  return { id, mine: false, role: r.role };
}
export { CloudError };
