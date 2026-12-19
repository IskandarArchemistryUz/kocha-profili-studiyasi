/**
 * Jamoa ishi (01.12.2026): izohlar va dahani biriktirish — server/src/collab.js, /collab/<sk>/…
 * sk (jamoa kaliti): aʼzoda — kirish yoʻlidan (via), egasida — POST /projects/<id>/share yaratadi (loyiha bulutda boʻlishi shart).
 */
import { api, getLink } from './cloud';
import { getVia } from './via';

export type Status = 'todo' | 'doing' | 'review' | 'done';
export const STATUSES: Status[] = ['todo', 'doing', 'review', 'done'];
export interface Anchor { x?: number; y?: number; unit?: string; step?: number }
export interface Comment { cid: number; parent: number | null; author: string; body: string; anchor: Anchor | null; assignee: string | null; resolved: string | null; resolvedBy: string | null; created: string; edited: string | null; ext?: boolean }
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
/** 18.12: versiyalar tarixi (kim saqlagan, muhim/nomlangan) va buyurtmachi tasdiqlari */
export interface Version { version: number; bytes: number; created: string; by: string | null; keep: boolean; label: string | null }
export interface Approval { aid?: number; version: number; name: string; note?: string | null; created: string }
export const listVersions = (sk: string): Promise<{ items: Version[]; approvals: Approval[]; role: TeamRole }> => api(`${C(sk)}/versions`);
export const labelVersion = (sk: string, v: number, label: string | null): Promise<{ version: number; label: string | null }> => api(`${C(sk)}/versions/${v}/label`, 'POST', { label });

/** 18.12: buyurtmachi havolasi (review) — hisobsiz: faqat buyurtmachi mavzulari va ularga jamoa javoblari */
export interface GuestComment { cid: number; parent: number | null; author: string; team: boolean; body: string; anchor: Anchor | null; resolved: string | null; created: string }
const L = (t: string) => `/link/${encodeURIComponent(t)}`;
export const guestList = (t: string): Promise<{ items: GuestComment[]; version: number; approvals: Approval[] }> => api(`${L(t)}/comments`);
export const guestAdd = (t: string, b: { name: string; body: string; anchor?: Anchor | null; parent?: number }): Promise<{ comment: GuestComment }> => api(`${L(t)}/comments`, 'POST', b);
export const guestApprove = (t: string, b: { name: string; note?: string; version: number }): Promise<{ ok: boolean; version: number }> => api(`${L(t)}/approve`, 'POST', b);
export const setAssign = (sk: string, b: { unit: string; email?: string | null; status?: Status; note?: string | null; clear?: boolean }): Promise<{ item: Assign | null }> => api(`${C(sk)}/assign`, 'POST', b);
