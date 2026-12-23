/**
 * Hudud joylashuvi: koordinatadan vaqt mintaqasi (IANA), mamlakat va yarimshar — oflayn, tashqi soʻrovsiz.
 * Quyosh va soya hisoblari shu vaqt mintaqasida (yozgi vaqt bilan), «yoz» — janubiy yarimsharda dekabr–yanvar.
 * Kutubxonalar: @photostructure/tz-lookup (CC0-1.0), countries-and-timezones (MIT).
 * Me'yorlar profili: Oʻzbekiston — ShNQ, Ukraina — DBN; boshqa joyda — xalqaro andozalar (arxitektura hujjati, 24.10.2026).
 * 22.12.2026: bu ikki mamlakat davlat chegarasi boʻyicha aniqlanadi (chegara.ts), qolganlari — vaqt mintaqasi boʻyicha.
 */
import tzlookup from '@photostructure/tz-lookup';
import ct from 'countries-and-timezones';
import { COUNTRY_UZ } from './countries-uz';
import { countryAt, type OwnCountry } from './chegara';

export interface Place {
  /** IANA vaqt mintaqasi, masalan «Europe/Paris» */
  tz: string;
  /** ISO 3166-1 alfa-2 (masalan «UZ»), aniqlanmasa null (dengiz va h.k.) */
  country: string | null;
  countryName: string | null;
  /** janubiy yarimshar — fasllar 6 oyga siljiydi */
  south: boolean;
  /** meʼyorlar profili: 'UZ' — ShNQ/QMQ; 'intl' — xalqaro andozalar */
  norms: 'UZ' | 'intl' | 'UA';
}

const cache = new Map<string, Place>();
/** Davlat chegarasi ichida, lekin mintaqasi qoʻshniniki boʻlgan joylar uchun (Chop — Budapesht, Shumanay — Ashxobod vaqti chiqardi) */
const OWN_TZ: Record<OwnCountry, string> = { UA: 'Europe/Kyiv', UZ: 'Asia/Tashkent' };
type Zone = { tz: string; cs: readonly string[] };
const TASHKENT: Zone = { tz: 'Asia/Tashkent', cs: ['UZ'] };
/** Mintaqa va u kiradigan mamlakatlar; koordinata yaroqsiz boʻlsa — null */
const zone = (lng: number, lat: number): Zone | null => {
  try { const tz = Number.isFinite(lat) && Number.isFinite(lng) ? tzlookup(lat, lng) : ''; return tz ? { tz, cs: ct.getTimezone(tz)?.countries ?? [] } : null; } catch { return null; }
};
/** Chegaraning narigi tomonidagi nuqta mintaqa boʻyicha «UA» yoki «UZ» chiqsa — eng yaqin boshqa mamlakat (≈ 1 km dan 90 km gacha, 16 yoʻnalish) */
function abroad(lng: number, lat: number): Zone | null {
  for (let r = 0.01; r < 1; r *= 1.6) for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, x = lng + r * Math.cos(a) / Math.cos(lat * Math.PI / 180), y = lat + r * Math.sin(a), z = zone(x, y);
    if (z?.cs.length && z.cs[0] !== 'UA' && z.cs[0] !== 'UZ' && !countryAt(x, y)) return z;
  }
  return null;
}
/** Koordinata (uzunlik, kenglik) → joy. Xatoda — Toshkent (eski xatti-harakat) */
export function placeOf(lng: number, lat: number): Place {
  const k = `${lng.toFixed(4)},${lat.toFixed(4)}`, hit = cache.get(k); if (hit) return hit;   // ≈ 10 m: kattaroq katak chegaraning ikki tomonini aralashtiradi
  const own = countryAt(lng, lat), z0 = zone(lng, lat); let z = z0 ?? TASHKENT, country: string | null = own ?? z.cs[0] ?? null;
  if (own && !z.cs.includes(own)) z = { tz: OWN_TZ[own], cs: [own] };
  else if (z0 && !own && (country === 'UA' || country === 'UZ')) { const n = abroad(lng, lat); z = n ?? z; country = n?.cs[0] ?? null; }
  let countryName: string | null = null;
  try { if (country) countryName = ct.getCountry(country)?.name ?? null; } catch { /* */ }
  const p: Place = { tz: z.tz, country, countryName, south: lat < 0, norms: country === 'UZ' ? 'UZ' : country === 'UA' ? 'UA' : 'intl' };   // 17.12.2026: UA — DBN toʻplami (PROTOTIP, norms/ua.ts)
  if (cache.size > 2000) cache.clear();
  cache.set(k, p); return p;
}

/** Berilgan UTC paytda vaqt mintaqasining UTC dan farqi, soatda (yozgi vaqt bilan) */
export function tzOffsetH(tz: string, utcMs: number): number {
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const q: Record<string, number> = {}; for (const x of f.formatToParts(new Date(utcMs))) if (x.type !== 'literal') q[x.type] = Number(x.value);
    const asUtc = Date.UTC(q.year, q.month - 1, q.day, q.hour % 24, q.minute, q.second);
    return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000) / 60;
  } catch { return 5; }
}
/** «UTC+5», «UTC+5:30», «UTC−3» */
export function utcLabel(h: number): string {
  const s = h < 0 ? '−' : '+', a = Math.abs(h), hh = Math.floor(a), mm = Math.round((a - hh) * 60);
  return `UTC${s}${hh}${mm ? `:${String(mm).padStart(2, '0')}` : ''}`;
}
/** Yoz oyi (shimol — iyul, janub — yanvar) va boshqa oylarni yarimsharga moslash: shimoliy oy → mahalliy oy */
export const seasonMonth = (m: number, south: boolean): number => south ? ((m + 5) % 12) + 1 : m;
/** Shimoliy sana (oy, kun) → shu fasldagi mahalliy sana. Kun saqlanadi (21 iyun → 21 dekabr) */
export const seasonDate = (m: number, d: number, south: boolean): [number, number] => [seasonMonth(m, south), d];
/** «15 iyul» li tarjima kaliti → janubiy yarimsharda «15 yanvar» li kaliti (ikkalasi strings.json da) */
export const summerKey = (k: string, south: boolean): string => south ? k.replace('15 iyul', '15 yanvar') : k;
/** OʻzbekistonShNQ qiymati boshqa davlatda — meʼyor emas, andoza */
export const SHNQ_ABROAD = 'andoza: Oʻzbekiston ShNQ qiymati — bu hududda meʼyor emas';
/** Joyning qisqa yozuvi: «Fransiya · Europe/Paris · UTC+2» */
export function placeLabel(p: Place, lang = 'en', utcMs = Date.UTC(2026, 6, 15, 12)): string {
  let nm = p.countryName;
  // 12.11 (egasi: «tiliga qarab, oʻzbekchada Oʻzbekiston koʻrinadi»): oʻzbekcha — ilovadagi jadvaldan
  if (lang === 'uz' && p.country && COUNTRY_UZ[p.country]) return [COUNTRY_UZ[p.country], p.tz, utcLabel(tzOffsetH(p.tz, utcMs))].filter(Boolean).join(' · ');
  try {
    // oʻzbekcha — lotin yozuvida; brauzerda uz-Latn maʼlumoti boʻlmasa (kirill yoki boshqa til qaytsa) — inglizcha nom
    const loc = lang === 'uz' ? 'uz-Latn' : lang;
    if (p.country) { const v = new Intl.DisplayNames([loc, 'en'], { type: 'region' }).of(p.country); if (v && !(lang === 'uz' && /[\u0400-\u04FF]/.test(v))) nm = v; }
  } catch { /* eski brauzer */ }
  return [nm, p.tz, utcLabel(tzOffsetH(p.tz, utcMs))].filter(Boolean).join(' · ');
}
