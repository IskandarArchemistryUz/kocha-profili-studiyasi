/**
 * Izohning albomdagi joyi. Server izoh nuqtasida faqat x, y (loyiha koordinatasi), qisqa `unit` matni va qadamni saqlaydi, shuning uchun
 * varaqdagi joy `unit` ga yoziladi: «Varaq 6 588-775 k3f9a2» — varaq raqami, joyi (varaq eni va boʻyining mingdan biri) va varaq kaliti.
 * x, y yozilmaydi: aks holda izoh Master reja xaritasida begona joyda chiqardi. Kalit bor: varaq raqami oʻzgarsa ham izoh oʻz varagʻida qoladi.
 */
import { tf } from '../../i18n';

const RE = /^Varaq (\d{1,3}) (\d{1,4})-(\d{1,4}) k([a-z0-9]{1,8})$/;
/** varaq kaliti → qisqa belgi (FNV-1a) */
export function kalitQisqa(k: string): string { let x = 0x811c9dc5; for (let i = 0; i < k.length; i++) x = Math.imul(x ^ k.charCodeAt(i), 0x01000193) >>> 0; return x.toString(36); }
export interface VaraqJoy { n: number; u: number; v: number; k: string }
const ming = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 1000);
export const joyYoz = (n: number, kalit: string, u: number, v: number): string => `Varaq ${n} ${ming(u)}-${ming(v)} k${kalitQisqa(kalit)}`;
export function joyOqi(unit: string | null | undefined): VaraqJoy | null { const m = RE.exec(unit ?? ''); return m ? { n: +m[1], u: +m[2] / 1000, v: +m[3] / 1000, k: m[4] } : null; }
/** jamoa roʻyxatlarida koʻrinadigan nomi: albom izohi boʻlsa «Albom, 6-varaq», boshqasi oʻzgarmaydi */
export const joyNom = (unit: string): string => { const j = joyOqi(unit); return j ? tf('Albom, ${n}-varaq', { n: j.n }) : unit; };
