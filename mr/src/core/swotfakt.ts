/**
 * SWOT ning joy va hujjatdan olinadigan faktlari (22.12.2026, egasi: «boshla» — SWOT «Imkoniyatlar 0»). Tahlil ham, tarmoq ham kerak emas:
 *  · joy — viloyatmi va Toshkent shahri chegarasigacha masofa (`TS_RINGS`, ±76 m);
 *  · bosh reja — uchastka zonalari xulosasidan (`Project.gpSite`): yangilanadigan turar joy zonasi va ijtimoiy zonalar;
 *  · havo ELU kabelga oʻtkazilsa boʻshaydigan yer (VMQ № 1050, 14-band);
 *  · uy-joy zichligi — 82-band hisobi (`Derived.housing82`).
 * Maʼlumot yoʻq boʻlsa kalit ham yoʻq — SWOT da band chiqmaydi. Metro yaqinligi alohida band emas: xizmat radiusi tahlili uni oʻzi hisoblaydi (800 m).
 */
import type { SwotFacts } from './swot';
import type { CompResult } from './compensation';
import type { Project } from './doc';
import { ringDist, type Derived } from './derive';
import { frame } from './geo';
import { placeOf } from './place';
import { inToshkentShahar, TS_RINGS } from './toshkentshahar';
import { gpFit, siteSig, type GpSitePart } from './gpsite';
import { gpLabel } from '../context/genplan';
import { eluKabelM2 } from './limits';
import { projNorm } from './projnorm';
import { GREEN_86 } from './landscape';

const past = (s: string) => s.toLowerCase();
/** yangi uy-joy uchun: «Aholi yashash joyi», «Aralash foydalanish», «Rivojlanish hududi» — bosh rejada yangilanadigan (Renovatsiya, Rekonstruksiya) */
const turarZona = (p: GpSitePart) => gpFit(p) === 'ok' && /aholi yashash|turar|aralash|rivojlanish/.test(past(gpLabel(p.zona)));
const yangilanadi = (p: GpSitePart) => /renovatsiya|rekonstruksiya/.test(past(p.strategiya ?? ''));

/** Bozor maʼlumoti (CMWP) qayerniki: tuman kodi boʻyicha, faqat Oʻzbekistonda. Xorijda kod sukutdagi «1726» boʻlib qoladi — Toshkent bozori berilmaydi */
export function bozorJoy(doc: Pick<Project, 'origin'>, district: string): NonNullable<SwotFacts['market']> {
  if (placeOf(doc.origin[0], doc.origin[1]).country !== 'UZ') return 'other';
  return /^1726/.test(district) ? 'city' : /^1727/.test(district) ? 'region' : 'other';
}

/** 86-band natijasidan yashil hudud ulushi. Faqat aniq natija: «koʻrib chiqish» (meʼyorga yer osti turargohi ustidagi maysa bilangina yetiladi) kiritilmaydi */
export function yashilFakt(res: { id: string; status: string; value?: number }[]): SwotFacts['green'] {
  const r = res.find(x => x.id === 'green-86');
  return r?.value != null && (r.status === 'pass' || r.status === 'fail') ? { share: r.value / 100, min: GREEN_86 / 100 } : undefined;
}

/** Koʻchirish: `atrof` — atrofdagi binolar haqiqatan yuklangan. Yuklanmagan boʻlsa kalit yoʻq: «koʻchiriladigan aholi yoʻq» deyish uchun asos yoʻq */
export function kochirishFakt(atrof: boolean, R: (Pick<CompResult, 'households' | 'missing' | 'total'> & { unknown?: number; check?: number }) | null): SwotFacts['demo'] {
  if (!atrof) return undefined;
  if (!R) return { households: 0, usd: 0 };
  const u = (R.unknown ?? 0) + (R.check ?? 0);   // joyida tekshiriladigan binolar
  return { households: R.households, usd: R.missing.length || u ? null : R.total, ...(u ? { unknown: u } : {}) };
}

/** Uchastkaning bosh rejadagi zonalaridan imkoniyatlar; xulosa eskirgan boʻlsa (uchastka oʻzgargan) — hech biri */
function boshReja(doc: Project, siteM2: number): Pick<SwotFacts, 'gpYangi' | 'gpIjt'> {
  const g = doc.gpSite; if (!g || !doc.site || g.site !== siteSig(doc.site) || !(siteM2 > 0)) return {};
  const ok = g.parts.filter(p => gpFit(p) === 'ok'), acc = new Map<string, { zona: string; strategiya: string; m2: number }>();
  for (const p of ok) if (turarZona(p) && yangilanadi(p)) {
    const zona = gpLabel(p.zona), strategiya = gpLabel(p.strategiya!), k = `${zona}|${strategiya}`, o = acc.get(k);
    if (o) o.m2 += p.m2; else acc.set(k, { zona, strategiya, m2: p.m2 });
  }
  const top = [...acc.values()].sort((a, b) => b.m2 - a.m2)[0], ha = (re: RegExp) => ok.reduce((t, p) => t + (re.test(past(p.zona)) ? p.m2 : 0), 0) / 1e4;
  const gpIjt = { maktab: ha(/maktab/), mtm: ha(/mtt|mtm/) };
  return { ...(top ? { gpYangi: { share: top.m2 / siteM2, zona: top.zona, strategiya: top.strategiya } } : {}), ...(gpIjt.maktab > 0 || gpIjt.mtm > 0 ? { gpIjt } : {}) };
}

export function joyFakt(doc: Project, D: Pick<Derived, 'siteHa' | 'housing82'>): Partial<SwotFacts> {
  const F: Partial<SwotFacts> = {}, [lng, lat] = doc.origin, h = D.housing82;
  if (placeOf(lng, lat).country === 'UZ' && !inToshkentShahar(lng, lat)) {
    F.viloyat = true;
    if (doc.site) { const fr = frame(doc.origin), S = doc.site.rings[0].map(fr.toLocal); F.poytaxtKm = Math.min(...TS_RINGS.map(R => ringDist(S, R.slice(0, -1).map(fr.toLocal)))) / 1000; }
  }
  Object.assign(F, boshReja(doc, D.siteHa * 1e4));
  if (projNorm(doc) !== 'UZ') return F;   // qolgani — ShNQ va VMQ hisobidan
  const kabel = eluKabelM2(doc); if (kabel > 0) F.eluKabelHa = kabel / 1e4;
  if (h && h.v > 0) F.zichlik = { v: h.v, hi: h.hi, ha: h.baseHa };
  return F;
}
