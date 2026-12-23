/**
 * Ukraina seysmikasi joy boʻyicha — ДБН В.1.1-12:2025, п. 6.1.1: ball aholi punktlari roʻyxatidan (дод. А, табл. А.1 — 338 punkt) va
 * ЗСР-2004 xaritalaridan olinadi. Roʻyxatda yoʻq joyda ball bevosita xaritadan aniqlanadi (А.2) — bu yerda eng yaqin punktniki
 * faqat taxmin sifatida beriladi, qoida esa «xaritadan aniqlang» deydi. Ukrainadan tashqarida (DBN toʻplami qoʻlda tanlangan loyiha)
 * jadval ham, xaritalar ham qoʻllanmaydi: ball taklif qilinmaydi.
 * Hisobda A xarita: u balandligi 73,5 m gacha uylarga (ЕГ 2) tegishli, undan balandiga — B xarita (п. 7.2.2, 7.2.6).
 */
import type { LngLat } from './doc';
import { placeOf } from './place';
import data from '../data/ua-seysmik.json';

type Row = [n: string, a: number, b: number, c: number, x: number, y: number, r: number, izoh?: number];
export interface UaSeisPlace {
  /** nomi — jadvaldagidek (ukraincha) */ n: string; /** viloyat */ obl: string;
  /** ЗСР-2004-А, В, С ballari; 0 — «–» (6 balldan kam) */ a: number; b: number; c: number;
  at: LngLat; /** aholi punkti radiusi, km */ r: number;
  /** jadval izohi: 1 — ball oʻzgaradigan zonada; 2 — ball III toifa grunt uchun (Izmayil); 3 — grunt hisobga olinib 7 ball (Chernivtsi) */ izoh: number;
}
export const UA_SEIS_PLACES: UaSeisPlace[] = (data.obl as unknown as [string, Row[]][]).flatMap(([obl, R]) => R.map(([n, a, b, c, x, y, r, izoh = 0]) => ({ n, obl, a: izoh === 3 ? 7 : a, b, c, at: [x, y] as LngLat, r, izoh })));
/** «–» — 6 balldan kam: seysmik cheklov yoʻq */
export const UA_SEIS_NONE = 5;

export interface UaSeis { /** loyiha turgan punkt; null — roʻyxatda yoʻq joy */ place: UaSeisPlace | null; /** eng yaqin punkt */ near: UaSeisPlace; km: number; /** A xarita balli (punktniki yoki eng yaqininiki); Ukrainadan tashqarida 6 — cheklovsiz */ ball: number; /** loyiha Ukrainadan tashqarida */ out: boolean }
export function uaSeis([lng, lat]: LngLat): UaSeis {
  const kx = 111.32 * Math.cos(lat * Math.PI / 180), D = UA_SEIS_PLACES.map(p => Math.hypot((p.at[0] - lng) * kx, (p.at[1] - lat) * 111.2));
  // ichma-ich punktlar (Yalta va Livadiya): oʻz radiusiga nisbatan yaqini
  let inn = -1, near = 0; D.forEach((d, i) => { const r = UA_SEIS_PLACES[i].r; if (d <= r && (inn < 0 || d / r < D[inn] / UA_SEIS_PLACES[inn].r)) inn = i; if (d < D[near]) near = i; });
  const i = inn >= 0 ? inn : near, p = UA_SEIS_PLACES[i], out = inn < 0 && placeOf(lng, lat).country !== 'UA';
  return { place: inn >= 0 ? p : null, near: p, km: D[i], ball: out ? 6 : p.a || UA_SEIS_NONE, out };
}
/** ball yozuvi: 6 dan kami — «< 6» */
export const seisBall = (b: number): string => (b < 6 ? '< 6' : String(b));
export const UA_SEIS_OUT = 'Loyiha Ukrainadan tashqarida: ДБН В.1.1-12 А ilovasi bu joyni qamramaydi.';
/** Ball qayerdan olingani — qoida izohi va «Seysmik boʻlmalar» qatori uchun (matn, tr() orqali chiqariladi) */
export const uaSeisText = ({ place: p, near, km, out }: UaSeis): string => (out ? `${UA_SEIS_OUT} Ballni shu joyning oʻz seysmik xaritasi boʻyicha qoʻlda tanlang.` : p ? `${p.n}: A xarita — ${seisBall(p.a)}, B — ${seisBall(p.b)}, C — ${seisBall(p.c)} ball (А.1-jadval).`
  : `Bu joy А.1-jadvalda yoʻq: ballni ЗСР-2004-А xaritasidan aniqlang (А.2). Hozircha eng yaqin punktniki olindi: ${near.n}, ${Math.round(km)} km — ${seisBall(near.a)} ball.`);
