/**
 * Jamoa ishi (01.12.2026): izohlar va dahani biriktirish — server/src/collab.js, /collab/<sk>/…
 * sk (jamoa kaliti): aʼzoda — kirish yoʻlidan (via), egasida — POST /projects/<id>/share yaratadi (loyiha bulutda boʻlishi shart).
 */
import { api, getLink } from './cloud';
import { getVia } from './via';

export type Status = 'todo' | 'doing' | 'review' | 'done';
export const STATUSES: Status[] = ['todo', 'doing', 'review', 'done'];
export interface Anchor { x?: number; y?: number; unit?: string; step?: number }
export interface Comment { cid: number; parent: number | null; author: string; body: string; anchor: Anchor | null; assignee: string | null; resolved: string | null; resolvedBy: string | null; created: string; edited: string | null }
export interface Assign { unit: string; email: string | null; status: Status; note: string | null; by: string; updated: string }
export interface Person { email: string; role: 'owner' | 'edit' | 'comment' }
export type TeamRole = 'owner' | 'edit' | 'comment';

/** 'view' — havola bilan ochilgan (izohlar berilmaydi); 'local' — loyiha bulutda emas */
export async function teamKey(id: string): Promise<{ sk: string } | { no: 'view' | 'local' }> {
  const v = await getVia(id);
  if (v?.sk) return { sk: v.sk };
  if (v) return { no: 'view' };
  if (!(await getLink(id))) return { no: 'local' };
  const s = await api<{ sk: string }>(`/projects/${encodeURIComponent(id)}/share`, 'POST', {});
  return { sk: s.sk };
}
const C = (sk: string) => `/collab/${encodeURIComponent(sk)}`;
export const listComments = (sk: string): Promise<{ items: Comment[]; role: TeamRole; me: string }> => api(`${C(sk)}/comments`);
export const addComment = (sk: string, b: { body: string; anchor?: Anchor | null; parent?: number; assignee?: string | null }): Promise<{ comment: Comment }> => api(`${C(sk)}/comments`, 'POST', b);
export const patchComment = (sk: string, cid: number, b: { body?: string; resolved?: boolean; assignee?: string | null }): Promise<{ comment: Comment }> => api(`${C(sk)}/comments/${cid}`, 'PATCH', b);
export const delComment = (sk: string, cid: number): Promise<{ ok: boolean }> => api(`${C(sk)}/comments/${cid}`, 'DELETE');
export const listAssign = (sk: string): Promise<{ items: Assign[]; people: Person[]; role: TeamRole; me: string }> => api(`${C(sk)}/assign`);
export const setAssign = (sk: string, b: { unit: string; email?: string | null; status?: Status; note?: string | null; clear?: boolean }): Promise<{ item: Assign | null }> => api(`${C(sk)}/assign`, 'POST', b);
