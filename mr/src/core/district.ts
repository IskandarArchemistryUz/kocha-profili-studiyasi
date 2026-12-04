/**
 * 04.12 (sinov 34, 41-bandlar): joydan stat.uz tumani. Loyiha sukut boʻyicha Toshkent shahri (1726) bilan yaratiladi va joy
 * koʻchirilganda tuman oʻzgarmasdi — Yuqorichirchiq tumanidagi uchastka «Toshkent shahri · 3,2 mln» toifasi, Toshkent narxi va
 * Toshkent bozori bilan hisoblanardi. Chegaralar — chizmadon/uz-geo.json (inglizcha nomlar), aholi — data/uz_demo.json (oʻzbekcha).
 * Nomlar yozuvi har xil (Yukarichirchik / Yuqorichirchiq, Khavas / Xovos) — undoshlar «skeleti» bilan solishtiriladi; viloyat ichida
 * yagona moslik boʻlmasa — null (oʻzgartirilmaydi).
 */
import { DEMO } from './demography';

const UZ_R: Record<string, string> = { 'Andijan Region': '1703', 'Namangan Region': '1714', 'Fergana Region': '1730', 'Republic of Karakalpakstan': '1735', 'Xorazm Region': '1733', 'Navoiy Region': '1712', 'Surxondaryo Region': '1722', 'Samarqand Region': '1718', 'Tashkent Region': '1727', 'Sirdaryo Region': '1724', 'Jizzakh Region': '1708', 'Bukhara Region': '1706', 'Qashqadaryo Region': '1710', Tashkent: '1726' };

/** undoshlar skeleti: «Yukarichirchik» va «Yuqorichirchiq tumani» → «ykrchrchk» */
export const nameSkel = (s: string): string => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/а/g, 'a')
  .replace(/\b(tumani|shahri|tuman|district|city)\b/g, '').replace(/[ʻʼ'`‘’]/g, '').replace(/kh/g, 'h').replace(/q/g, 'k').replace(/x/g, 'h')
  .replace(/dzh|dj|zh/g, 'j').replace(/[aeiouy\s-]/g, '').replace(/(.)\1+/g, '$1');

/** Viloyat (uz-geo nomi) va tuman (uz-geo nomi) → stat.uz kodi; tuman topilmasa — viloyat kodi; viloyat ham boʻlmasa — null */
export function matchDistrict(reg: string | null | undefined, dis: string | null | undefined): string | null {
  const rc = reg ? UZ_R[reg] : undefined; if (!rc) return null;
  if (!dis) return rc;
  const city = / city$/.test(dis), k = nameSkel(dis);
  let hit = DEMO.rows.filter(r => r.code.length > 4 && r.code.startsWith(rc) && nameSkel(r.name) === k);
  if (hit.length > 1) hit = hit.filter(r => /shahri/i.test(r.name) === city);
  return hit.length === 1 ? hit[0].code : rc;
}
