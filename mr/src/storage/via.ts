/**
 * Jamoa ishi (01.12.2026): bu brauzerdagi loyiha boshqa odamniki boʻlsa — unga qanday yoʻl bilan kirilgani.
 *   sk    — jamoa kaliti (pochta orqali taklif): rol 'edit' (muharrir) yoki 'comment' (izohchi);
 *   token — koʻrish havolasi: rol 'view' (hisobsiz, faqat koʻrish).
 * Oʻz loyihasida yozuv yoʻq. Faqat muharrir bulutga saqlaydi; qolganlarda oʻzgarish shu brauzerdan chiqmaydi.
 */
import { cacheGet, cachePut, cacheDel } from './db';

export type ViaRole = 'edit' | 'comment' | 'view';
/** mode — havola rejimi (18.12): review — buyurtmachi izoh qoldiradi va maʼqullaydi */
export interface Via { sk?: string; token?: string; role: ViaRole; owner?: string | null; mode?: 'view' | 'review' }

const key = (id: string) => `via:${id}`;
export const getVia = (id: string): Promise<Via | null> => cacheGet<Via>(key(id)).catch(() => null);
export const setVia = (id: string, v: Via): Promise<void> => cachePut(key(id), v);
export const dropVia = (id: string): Promise<void> => cacheDel(key(id));
/** bulutga yozish mumkinmi (oʻz loyihasi yoki muharrir) */
export const canWrite = (v: Via | null): boolean => !v || v.role === 'edit';
/** server manzili: oʻz loyihasi — /projects/<id>, jamoa — /collab/<sk>, havola — /link/<token> */
export const pathOf = (id: string, v: Via | null): string => v?.sk ? `/collab/${encodeURIComponent(v.sk)}` : v?.token ? `/link/${encodeURIComponent(v.token)}` : `/projects/${encodeURIComponent(id)}`;
