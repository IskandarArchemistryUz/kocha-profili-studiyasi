/* Foydalanish xaritasi (egasi, 25.12.2026: «Faqat hudud nomi, hisobsiz»): loyiha qaysi davlat, viloyat yoki tumanda.
   Hudud brauzerda aniqlanadi, serverga faqat nomi ketadi («Kenya», «Uzbekistan|Tashkent|Chilanzar»); koordinata yuborilmaydi.
   Egasining ishi, namuna loyiha, «Do Not Track» va avtomatik sinovlar sanalmaydi. Server tomoni: server/src/hudud.js. */
import type { LngLat } from './doc';
import { enabled } from './stats';
import { isOwner } from './wm';
import { apiBase } from '../account/config';

/** Uchastka chizilgandan keyin shuncha vaqt ishlansa — loyiha hisoblanadi (tasodifan ochilgani emas) */
const KUTISH = 30e3;
/** Toʻlov tugmasi hudud nomini shundan ortiq kutmaydi */
const CHEK = 1500;

let joy: LngLat | null = null;
let nom: Promise<string | null> | null = null;

/** Nuqta → hudud nomi. Dunyo fayli (≈ 800 KB) faqat Oʻzbekistondan tashqarida yuklanadi */
export async function hududTop(lng: number, lat: number): Promise<string | null> {
  const L = await import('../chizmadon/location');
  await L.loadGeo();
  const uz = L.resolve(lat, lng);
  if (uz.inside) return ['Uzbekistan', uz.reg?.n, uz.reg && uz.dis?.n].filter(Boolean).join('|');
  await L.loadWorld();
  return L.resolve(lat, lng).country?.n ?? null;
}
const top = (): Promise<string | null> => nom ??= joy ? hududTop(joy[0], joy[1]).catch(() => null) : Promise.resolve(null);

/** Joriy loyiha hududi — tanga va fayl soʻrovlariga qoʻshiladi; aniqlanmasa yoki yuborish mumkin boʻlmasa undefined */
export async function hududNomi(): Promise<string | undefined> {
  if (!joy || !enabled() || isOwner()) return undefined;
  const kech = new Promise<null>(ok => { setTimeout(() => ok(null), CHEK); });
  return await Promise.race([top(), kech]) ?? undefined;
}

interface Loyiha { id: string; created: string; site: { rings: LngLat[][] } | null; svc?: string; hududSanaldi?: true }
const namuna = (id: string): boolean => { try { return localStorage.getItem('mr-namuna-id') === id; } catch { return false; } };
let kutilyapti: { id: string; t: ReturnType<typeof setTimeout> } | null = null;

/** Muharrir har qayta hisobda chaqiradi: joyni yangilaydi va yangi loyihani bir marta sanaydi. sanaldi — hujjatga belgi qoʻyish */
export function hududKuzat(d: Loyiha, sanaldi: (id: string) => void): void {
  const s = d.site?.rings[0];
  const yangi: LngLat | null = s?.length && !namuna(d.id) ? [s.reduce((a, p) => a + p[0], 0) / s.length, s.reduce((a, p) => a + p[1], 0) / s.length] : null;
  if (yangi?.[0] !== joy?.[0] || yangi?.[1] !== joy?.[1]) { joy = yangi; nom = null; }
  if (kutilyapti && (kutilyapti.id !== d.id || !yangi)) { clearTimeout(kutilyapti.t); kutilyapti = null; }
  if (!yangi || d.hududSanaldi || d.svc === 'chz' || kutilyapti || !enabled()) return;
  const { id, created } = d;
  kutilyapti = { id, t: setTimeout(() => void yubor(id, created, sanaldi), KUTISH) };
}
async function yubor(id: string, created: string, sanaldi: (id: string) => void): Promise<void> {
  if (isOwner()) return;   // egalik shu vaqtgacha tekshirilgan boʻladi; server ham tekshiradi
  const h = await top(); if (!h || kutilyapti?.id !== id) return;
  try {
    const t = new Date(created), oy = Number.isNaN(t.getTime()) ? undefined : t.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tashkent' }).slice(0, 7);
    const r = await fetch(apiBase() + '/hudud', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ h, oy }) });
    if (r.ok) sanaldi(id);
  } catch { /* statistika — ish toʻxtamasin, keyingi ochilishda qayta uriniladi */ }
}
