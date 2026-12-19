/**
 * 17.12.2026 — PROTOTIP: Ukraina meʼyorlar toʻplami (UA). Birinchi toʻplam: ДБН Б.2.2-12:2019 «Планування та забудова територій»
 * (Зміна № 1 bilan, aktuallashtirilgan tahrir, e-construction.gov.ua). Qiymatlar matndan soʻzma-soʻz olingan
 * (UA_DBN_B.2.2-12_Planuvannya_zabudova_terytoriy_2019_aktualizovanyy_Zm1.pdf).
 * Darajalar — norms/sets UA_LEVEL: majburiy / tavsiya / tekshirilmagan.
 * Bu fayldagi hech bir natija Oʻzbekiston hujjatiga tayanmaydi (sinov: tests/unit/ua_normalar.test.ts).
 */
import type { Derived } from '../core/derive';
import type { Project } from '../core/doc';
import { frame, type XY } from '../core/geo';
import { computePlan } from '../core/plan';
import { closestSeg, needSeg, type Result, type Rule, type Source } from './rules';

const DBN = 'ДБН Б.2.2-12:2019';
const ED = '2019, Зміна № 1 (актуалізована редакція)';
const src = (clause: string): Source => ({ doc: DBN, clause, edition: ED, verified: true });
const nm = (v: number, dg = 1) => (Math.round(v * 10 ** dg) / 10 ** dg).toString().replace('.', ',');

/** Табл. 6.2 — забудованість земельної ділянки, %, поверховість бoʻyicha (3 поверхи без мансарди … 16 і вище) */
export const UA_COVER_62: readonly [number, number][] = [[3, 50], [5, 45], [8, 40], [10, 35], [15, 30], [Infinity, 25]];
export const uaCoverMax = (floors: number): number => UA_COVER_62.find(([f]) => floors <= f)![1];
/** Табл. 15.2 — протипожежні відстані, m (I–II ступінь вогнестійкості ↔ I–II) */
export const UA_FIRE_NEED = [6, 8, 15] as const;
export const UA_FIRE_I_II = UA_FIRE_NEED[0];
/** Past uylar sinfi (settings.fireLow: 0 — I–II, 1 — III, 2+ — IIIа–V) → 15.2-jadval, bir xil sinflar orasi, m. Generator ShNQ qiymati oʻrniga shuni oladi */
export const uaLowFire = (doc: Pick<Project, 'settings'>): number => UA_FIRE_NEED[Math.min(2, Math.max(0, doc.settings.fireLow ?? 0)) as 0 | 1 | 2];
/** п. 6.1.18, 6.1.26 — між фасадами з вікнами: 2–3 поверхи — 15 m, 4 поверхи і більше — 20 m (побутовий розрив; 4 qavat — 6.1.26 va 6.1.16.2: kattasi) */
export const uaFacadeGap = (floors: number): number => floors <= 3 ? 15 : 20;
/** Табл. 10.5 — постійні місця на квартиру (2+ кімнати): центральна 1,00 / серединна 0,80 / периферійна 0,50; гостьові 0,15 */
export const UA_PARK = { central: 1.0, middle: 0.8, periphery: 0.5, guest: 0.15 } as const;
/** Табл. 6.4 — майданчики, m²/особу: дитячі 0,7; відпочинку дорослих 0,2 (п. 6.1.36: садибна забудова — до −30 %) */
export const UA_PLAY = { kids: 0.7, adults: 0.2 } as const;

const live = (doc: Project) => doc.buildings.filter(b => b.floors > 0);
/** Yakka yoki bloklangan past uy (≤ 3 qavat) */
const uaLow = (b: Project['buildings'][number]): boolean => b.floors <= 3 && (b.use === 'yakka' || b.gen?.kind === 'uy' || b.gen?.kind === 'taunhaus');
function pairs(doc: Project, near: number): { a: string; b: string; d: number; seg: [XY, XY]; f: number }[] {
  const fr = frame(doc.origin), bs = live(doc), loc = bs.map(b => b.footprint.map(fr.toLocal)), out: { a: string; b: string; d: number; seg: [XY, XY]; f: number }[] = [];
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const sg = closestSeg(loc[i], loc[j]), d = Math.hypot(sg[1][0] - sg[0][0], sg[1][1] - sg[0][1]);
    if (d < 0.5 || d > near) continue;   // tutash (bloklangan uylar, bitta bino boʻlaklari) — oraliq yoʻq
    out.push({ a: bs[i].id, b: bs[j].id, d, seg: sg, f: Math.max(bs[i].floors, bs[j].floors) });
  }
  return out;
}

export const UA_RULES: Rule[] = [
  {
    id: 'ua-cover-62', title: 'Uchastka qurilish zichligi (DBN)', source: src('табл. 6.2, п. 6.1.12'),
    evaluate(d, doc) {
      const bs = live(doc); if (!bs.length || d.siteHa <= 0) return { status: 'na', unit: '%', note: 'Uchastka yoki binolar yoʻq.' };
      // 6.2-jadval, 1-izoh: har xil qavatli binolarda oʻrtacha qavatlilik
      const f = d.avgFloors > 0 ? d.avgFloors : bs.reduce((m, b) => m + b.floors, 0) / bs.length, lim = uaCoverMax(Math.round(f * 100) / 100), v = d.gsi * 100;
      return { status: v <= lim + 0.05 ? 'pass' : 'fail', value: v, digits: 1, unit: '%', limit: `≤ ${lim}`, delta: v > lim ? (v / lim - 1) * 100 : undefined,
        note: `Oʻrtacha ${nm(f)} qavat → ${lim} % (6.2-jadval, 1-izoh). Tarixiy hududni rekonstruksiya qilish va yangi kvartal tipidagi qurilishda jadval qoʻllanmaydi (jadval izohi); stilobat bilan jami ≤ 70 % (3-izoh).` };
    },
  },
  {
    id: 'ua-redline-6117', title: 'Qizil chiziqdan chekinish (DBN)', source: src('п. 6.1.17'),
    evaluate(_d, doc) {
      const plan = computePlan(doc), need = 3, fr = frame(doc.origin), bs = live(doc);
      if (!plan.corridors.length) return { status: 'na', unit: 'm', limit: `≥ ${need}`, note: 'Loyiha koʻchalari yoʻq — qizil chiziq maʼlum emas.' };
      const bad: { id: string; seg: [XY, XY] }[] = [];
      for (const b of bs) { const r = b.footprint.map(fr.toLocal); let best: [XY, XY] | null = null, bd = Infinity;
        for (const poly of plan.corridors) for (const ring of poly) { const sg = closestSeg(r, ring), l = Math.hypot(sg[1][0] - sg[0][0], sg[1][1] - sg[0][1]); if (l < bd) { bd = l; best = sg; } }
        if (best && bd < need - 0.3) bad.push({ id: b.id, seg: best }); }
      return { status: bad.length ? 'fail' : 'pass', value: bad.length, unit: `/ ${bs.length} bino`, limit: `≥ ${need} m`,
        ...(bad.length ? { where: { bids: bad.map(x => x.id), segs: bad.map(x => x.seg), need: { segs: bad.map(x => needSeg(x.seg[1], x.seg[0], need)) } } } : {}),
        note: 'Turar joy koʻchasi — 3 m, magistral koʻcha — 6 m (6.1.17). Prototipda barcha koʻchalar turar joy koʻchasi deb olindi.' };
    },
  },
  {
    id: 'ua-green-82', title: 'Koʻkalamzorlashtirish (DBN)', source: src('табл. 8.2'),
    evaluate(d) {
      if (d.greenBase <= 0) return { status: 'na', unit: '%', limit: '≥ 25' };
      const v = d.greenShareTotal * 100;
      return { status: v >= 24.95 ? 'pass' : 'fail', value: v, digits: 1, unit: '%', limit: '≥ 25', delta: v < 25 ? (v / 25 - 1) * 100 : undefined,
        note: 'Mikrorayon (turar joy hududi) — kamida 25 % (8.2-jadval).' };
    },
  },
  {
    id: 'ua-play-64', title: 'Bolalar va kattalar maydonchalari (DBN)', source: src('табл. 6.4, п. 6.1.36'),
    evaluate(d, doc) {
      if (d.population <= 0) return { status: 'na', unit: 'm²', note: 'Aholi yoʻq.' };
      // 6.1.36: −30 % faqat yakka va bloklangan uylar hududida va faqat bolalar maydonchasiga
      const need = d.population * (UA_PLAY.kids + UA_PLAY.adults), low = live(doc).length > 0 && live(doc).every(uaLow);
      const least = low ? d.population * (UA_PLAY.kids * 0.7 + UA_PLAY.adults) : need;
      return { status: d.playGot >= need - 0.5 ? 'pass' : d.playGot >= least - 0.5 ? 'review' : 'fail', value: d.playGot, unit: 'm²', limit: `${Math.round(need)} (0,9 m²/kishi)`,
        note: `Bolalar 0,7 + kattalar 0,2 m²/kishi (6.4-jadval). ${low ? `Yakka va bloklangan uylarda bolalar qismini 30 % gacha kamaytirish mumkin (6.1.36) — ${Math.round(least)} m² dan kam boʻlsa «mos emas».` : 'Kamaytirish (6.1.36) faqat yakka va bloklangan uylar hududida.'}` };
    },
  },
  {
    id: 'ua-fire-152', title: 'Binolar orasidagi yongʻin masofasi (DBN)', source: src('табл. 15.2'),
    evaluate(_d, doc) {
      const ps = pairs(doc, 40), bad = ps.filter(p => p.d < UA_FIRE_I_II - 0.05);
      if (live(doc).length < 2) return { status: 'na', unit: 'juft', limit: `≥ ${UA_FIRE_I_II} m` };
      const w = bad.reduce<typeof bad[number] | null>((a, x) => !a || x.d < a.d ? x : a, null);
      return { status: bad.length ? 'review' : 'pass', value: bad.length, unit: 'juft', limit: `≥ ${UA_FIRE_I_II} m`, ...(bad.length ? { where: { bids: [...new Set(bad.flatMap(x => [x.a, x.b]))], segs: bad.map(x => x.seg) } } : {}),
        note: `I–II darajali binolar orasi 6 m (15.2-jadval); III — 8, IIIa–V — 10–15 m. Yongʻinga chidamlilik darajasi loyihada berilmagan — I–II deb olindi (TEKSHIRILMAGAN). Derazasiz devorda −20 %.${w ? ` Eng yaqini ${nm(w.d)} m.` : ''}` };
    },
  },
  {
    id: 'ua-gap-6118', title: 'Derazali fasadlar orasidagi maishiy masofa (DBN)', source: src('п. 6.1.18, 6.1.26'),
    evaluate(_d, doc) {
      const ps = pairs(doc, 60), bad = ps.filter(p => p.d < uaFacadeGap(p.f) - 0.3);
      if (live(doc).length < 2) return { status: 'na', unit: 'juft', limit: '≥ 15 / 20 m' };
      return { status: bad.length ? 'review' : 'pass', value: bad.length, unit: 'juft', limit: '≥ 15 / 20 m', ...(bad.length ? { where: { bids: [...new Set(bad.flatMap(x => [x.a, x.b]))], segs: bad.map(x => x.seg) } } : {}),
        note: 'Derazali uzun fasadlar orasi: 2–3 qavat — 15 m, 4 va undan baland — 20 m (6.1.18, 6.1.26). Qaysi fasad derazali ekani modelda yoʻq — har bir yaqin juft koʻrsatildi (TEKSHIRILMAGAN). Insolyatsiya — ДСТУ-Н Б В.2.2-27:2010.' };
    },
  },
  {
    id: 'ua-park-105', title: 'Avtomobil joylari (DBN)', source: src('табл. 10.5, п. 10.8.1'),
    evaluate(d) {
      if (d.apartments <= 0) return { status: 'na', unit: 'joy', note: 'Xonadonlar yoʻq.' };
      const need = Math.ceil(d.apartments * (UA_PARK.periphery + UA_PARK.guest));
      return { status: d.parkingProv >= need ? 'pass' : 'review', value: d.parkingProv, unit: 'joy', limit: `≥ ${need}`,
        note: `Xonadonga: markaziy zona 1,00 / oʻrta 0,80 / chekka 0,50 + mehmonlar 0,15 (10.5-jadval). Zona shahar bosh rejasidan olinadi — prototipda «chekka» (eng kichik talab) olindi (TEKSHIRILMAGAN). Bir xonali kvartira — 0,5 koeffitsient.` };
    },
  },
  {
    id: 'ua-density-66', title: 'Aholi zichligi: yakka va bloklangan uylar (DBN)', source: src('табл. 6.6 (рекомендовані)'),
    evaluate(d, doc) {
      const low = live(doc).filter(uaLow);
      if (!low.length || d.siteHa <= 0) return { status: 'na', unit: 'kishi/ga', note: 'Yakka yoki bloklangan uylar yoʻq — jadval koʻp qavatli uylarga qoʻllanmaydi.' };
      const perHa = d.apartments / d.siteHa;
      return { status: 'review', value: d.density, unit: 'kishi/ga', limit: 'tavsiya', note: `Xonadon/ga: ${nm(perHa)}. Bloklangan uylar, uchastka 200 m² — 32–38 uchastka/ga, 3 kishilik oilada 109–112 kishi/ga; 300 m² — 24–27 / 78–80 (6.6-jadval, tavsiya).` };
    },
  },
];

/** UA toʻplamidagi natijalar (Oʻzbekiston qoidalari oʻrniga) */
export function uaResults(d: Derived, doc: Project): Result[] {
  return UA_RULES.map(r => ({ id: r.id, title: r.title, source: r.source, ...r.evaluate(d, doc) }));
}
