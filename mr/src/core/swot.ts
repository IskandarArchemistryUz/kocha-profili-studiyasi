/**
 * TIA — SWOT Lab faktlaridan (04.12.2026; egasi: «tahlillardan ham olgin SWOT uchun»). Tahlil hujjati, 8-boʻlim:
 *  · Har band = fakt + raqam + manba (qaysi hisob yoki tahlil varagʻi) + pul oqibati (qaysi xarajat yoki tushum satriga taʼsir qiladi).
 *  · Kuchli / zaif — uchastka va loyihaning oʻzi; imkoniyat / tahdid — tashqi (bozor, tabiat, meʼyor va huquq). Loyiha qarori imkoniyat emas.
 *  · Chegaralar (qachon «kuchli», qachon «zaif») — meʼyor boʻlsa meʼyordan, boʻlmasa Lab qoidasi sifatida shu faylda yozilgan; maʼlumot yoʻq omil chiqmaydi.
 *  · Har kvadrantda koʻpi bilan 6 band (Chizmadon maketi); Lab taklif qiladi, foydalanuvchi bandni yashiradi yoki oʻzinikini qoʻshadi.
 * Matnlar — oʻzbekcha andoza va qiymatlar (`t`, `p`): koʻrsatishda tarjima qilinadi.
 */
export type SwotQ = 'S' | 'W' | 'O' | 'T';
export const SWOT_Q: SwotQ[] = ['S', 'W', 'O', 'T'];
export const SWOT_NAME: Record<SwotQ, string> = { S: 'Kuchli tomonlar', W: 'Zaif tomonlar', O: 'Imkoniyatlar', T: 'Tahdidlar' };

export interface SwotItem {
  q: SwotQ; k: string;
  /** andoza (oʻzbekcha, `${x}` joylari bilan) va qiymatlar */
  t: string; p?: Record<string, string>;
  /** manba — hisob yoki tahlil nomi */
  src: string;
  /** pul oqibati — qaysi satrga taʼsir qiladi (yoʻq — sifat bahosi) */
  money?: string;
  /** foydalanuvchi qoʻshgan */
  user?: boolean;
  /** tartib uchun ogʻirlik (katta — muhimroq) */
  w: number;
}

/** Lab faktlari — har biri ixtiyoriy: yoʻq boʻlsa, shu band chiqmaydi */
export interface SwotFacts {
  siteHa: number;
  /** xizmat radiusi: nom va radius ichidagi xonadonlar ulushi (0..1) */
  svc?: { name: string; share: number }[];
  /** ijtimoiy obyektlar: ehtiyoj va loyihadagi sigʻim (oʻrin) */
  social?: { name: string; need: number; cap: number }[];
  parking?: { req: number; prov: number };
  /** yashil hudud ulushi (0..1) va meʼyordagi eng kam ulush */
  green?: { share: number; min?: number };
  /** cheklov zonalari maydoni, ga (qurib boʻlmaydigan va SMZ) */
  limits?: { hardHa: number; softHa: number; waterHa: number };
  /** koʻchirish: xonadonlar va kompensatsiya ($; null — narx kiritilmagan) */
  demo?: { households: number; usd: number | null };
  /** vertikal reja: qazish va toʻkish, m³ */
  grade?: { cut: number; fill: number };
  seismic?: number;
  /** 04.12 (sinov 45-band): shahar bosh rejasi — qurilish uchun moʻljallanmagan zonalar ulushi va eng kattasi */
  genplan?: { badShare: number; zona: string; strategiya?: string };
  /** 04.12: uchastkani kesib oʻtuvchi faol ELU soni (muhofaza zonasi bilan) */
  elu?: number;
  /** 04.12 (sinov 44-band): bozor maʼlumoti (CMWP) — faqat Toshkent shahri; uchastka qayerda */
  market?: 'city' | 'region' | 'other';
  /** 04.12 (sinov 43-band): hali hisoblanmagan tahlillar — SWOT ularsiz tuzilgan (panel va varaqda yoziladi) */
  missing?: string[];
  /** meʼyor tekshiruvi natijalari soni */
  norms?: { fail: number; review: number; pass: number };
  /** tahlillar: yuza qizishi (uchastka oʻrtachasi, °C; ≥ 52 °C ulushi) va suv toʻplanish xavfi (HAND < 1 m ulushi) */
  heat?: { mean: number; hot: number };
  hand?: { low: number };
  /** ekonomika (4b–4d) */
  econ?: {
    mRev: number | null; priceBreak: number | null; costBreak: number | null;
    /** eng katta mablagʻ ehtiyoji: hozirgi va eskrou rejimida, soʻm; tushum, soʻm */
    peak: number; peakEscrow: number; escrowOn: boolean; T: number;
    /** sinf nomi va bozor narxining yillik oʻsishi, % ($ da) */
    cls: string; clsId?: 'ekonom' | 'komfort' | 'biznes' | 'premium';
    complete: boolean;
    /** 06.12 (B2): turargoh tushumining butun tushumdagi ulushi (0..1) va sotiladigan ulush, % */
    park?: { share: number; sold: number };
  };
}

const pc = (v: number, d = 0) => `${(Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',')}`;
const mlrd = (v: number) => pc(v / 1e9, Math.abs(v) >= 1e11 ? 0 : 1);

/** Lab qoidalari (meʼyor boʻlmagan joyda): */
export const SWOT_RULES = {
  /** xizmat radiusi ichida xonadonlar: ≥ 90 % — kuchli, < 70 % — zaif */
  svcGood: 0.9, svcBad: 0.7,
  /** cheklov zonalari uchastkaning ≥ 10 % i — zaif */
  limitsBad: 0.1,
  /** yer ishlari ≥ 0,5 m³ / m² uchastka — zaif, ≤ 0,15 — kuchli (tekis) */
  gradeBad: 0.5, gradeGood: 0.15,
  /** foyda ÷ tushum: ≥ 15 % — kuchli (UK viability amaliyotidagi 15–20 % maqsad), < 10 % — zaif */
  mGood: 0.15, mBad: 0.1,
  /** zararsizlikkacha narx zaxirasi: < 10 % — tahdid, ≥ 20 % — kuchli */
  breakBad: 10, breakGood: 20,
  /** 06.12 (B2): turargoh tushumi butun tushumning ≥ 15 % i — zaif (sotilish ulushiga bogʻliq) */
  parkBad: 0.15,
  /** seysmiklik ≥ 8 ball — tahdid (QMQ 2.01.03-19: boʻlma uzunligi va qavat cheklovi, konstruksiya narxi) */
  seisBad: 8,
  /** yuza qizishi: ≥ 52 °C joy ≥ 30 % — tahdid; HAND < 1 m ≥ 10 % — tahdid */
  hotBad: 0.3, handBad: 0.1,
};

export function swotItems(F: SwotFacts): SwotItem[] {
  const R = SWOT_RULES, out: SwotItem[] = [], add = (x: SwotItem) => out.push(x);
  const site = F.siteHa > 0 ? F.siteHa : 0;
  // — xizmat radiusi
  for (const s of F.svc ?? []) {
    if (s.share >= R.svcGood) add({ q: 'S', k: `svc:${s.name}`, t: '${n}: xonadonlarning ${v} % i meʼyoriy radius ichida', p: { n: s.name, v: pc(s.share * 100) }, src: 'Xizmat radiusi', w: 2 + s.share });
    else if (s.share < R.svcBad) add({ q: 'W', k: `svc:${s.name}`, t: '${n}: xonadonlarning faqat ${v} % i meʼyoriy radius ichida', p: { n: s.name, v: pc(s.share * 100) }, src: 'Xizmat radiusi', money: 'Ijtimoiy obyekt — yangi sigʻim yoki sotuv narxi', w: 3 + (1 - s.share) });
  }
  // — ijtimoiy sigʻim
  for (const s of F.social ?? []) {
    if (!(s.need > 0)) continue;
    const r = s.cap / s.need;
    if (r >= 1) add({ q: 'S', k: `soc:${s.name}`, t: '${n}: ehtiyoj ${a} oʻrin, loyihada ${b} — yetarli', p: { n: s.name, a: pc(s.need), b: pc(s.cap) }, src: 'Ijtimoiy obyektlar', w: 2 });
    else add({ q: 'W', k: `soc:${s.name}`, t: '${n}: ehtiyoj ${a} oʻrin, loyihada ${b} — ${c} oʻrin yetishmaydi', p: { n: s.name, a: pc(s.need), b: pc(s.cap), c: pc(s.need - s.cap) }, src: 'Ijtimoiy obyektlar', money: 'Smeta: ijtimoiy obyekt (investor yoki byudjet)', w: 4 + (1 - r) });
  }
  // — avtoturargoh
  if (F.parking && F.parking.req > 0) {
    const d = F.parking.req - F.parking.prov;
    if (d > 0) add({ q: 'W', k: 'park', t: 'Avtoturargoh: talab ${a} joy, taʼminot ${b} — ${c} joy yetishmaydi', p: { a: pc(F.parking.req), b: pc(F.parking.prov), c: pc(d) }, src: 'Avtoturargoh', money: 'Smeta: yer osti yoki koʻp qavatli turargoh', w: 3 + d / F.parking.req });
  }
  // — yashil hudud
  if (F.green && F.green.min != null) {
    if (F.green.share >= F.green.min) add({ q: 'S', k: 'green', t: 'Yashil hudud: ${a} % (meʼyor ${b} %)', p: { a: pc(F.green.share * 100), b: pc(F.green.min * 100) }, src: 'Meʼyorlar', w: 1.5 });
    else add({ q: 'W', k: 'green', t: 'Yashil hudud: ${a} % — meʼyor ${b} % dan kam', p: { a: pc(F.green.share * 100), b: pc(F.green.min * 100) }, src: 'Meʼyorlar', money: 'Smeta: obodonlashtirish; sotiladigan maydon kamayadi', w: 3 });
  }
  // — cheklov zonalari
  if (F.limits && site > 0) {
    const a = F.limits.hardHa + F.limits.softHa, sh = a / site;
    if (sh >= R.limitsBad) add({ q: 'W', k: 'limits', t: 'Cheklov zonalari (SMZ, muhofaza va qurib boʻlmaydigan joy): ${a} ga — uchastkaning ${b} % i', p: { a: pc(a, 2), b: pc(sh * 100) }, src: 'Cheklovlar', money: 'Tushum: sotiladigan maydon kamayadi', w: 3 + sh });
    else if (a === 0) add({ q: 'S', k: 'limits', t: 'Uchastkada SMZ va muhofaza zonalari yoʻq', src: 'Cheklovlar', w: 1.5 });
    if (F.limits.waterHa > 0) add({ q: 'T', k: 'water', t: 'Suvni muhofaza qilish zonasi: ${a} ga — zona rejimi koʻrib chiqiladi (Suv kodeksi)', p: { a: pc(F.limits.waterHa, 2) }, src: 'Cheklovlar', money: 'Muddat va loyiha xarajati', w: 2 });
  }
  // — koʻchirish
  if (F.demo) {
    if (F.demo.households > 0) add({ q: 'W', k: 'demo', t: F.demo.usd != null ? 'Koʻchirish: ${a} xonadon, kompensatsiya ≈ ${b} mln $' : 'Koʻchirish: ${a} xonadon — bozor narxi kiritilmagan', p: { a: pc(F.demo.households), b: F.demo.usd != null ? pc(F.demo.usd / 1e6, 1) : '' }, src: 'Koʻchirish xarajati', money: 'Smeta: koʻchirish kompensatsiyasi', w: 4 });
    else add({ q: 'S', k: 'demo', t: 'Koʻchiriladigan aholi yoʻq', src: 'Koʻchirish xarajati', w: 2 });
  }
  // — relyef
  if (F.grade && site > 0) {
    const v = (F.grade.cut + F.grade.fill) / (site * 1e4);
    if (v >= R.gradeBad) add({ q: 'W', k: 'grade', t: 'Yer ishlari: ${a} ming m³ (${b} m³ / m²)', p: { a: pc((F.grade.cut + F.grade.fill) / 1e3, 1), b: pc(v, 2) }, src: 'Vertikal reja', money: 'Smeta: yer ishlari', w: 3 });
    else if (v <= R.gradeGood) add({ q: 'S', k: 'grade', t: 'Relyef tekis: yer ishlari ${b} m³ / m²', p: { b: pc(v, 2) }, src: 'Vertikal reja', w: 1.5 });
  }
  // — meʼyorlar
  if (F.norms) {
    if (F.norms.fail > 0) add({ q: 'W', k: 'norms', t: 'Meʼyorga mos emas: ${a} ta talab (koʻrib chiqish — ${b})', p: { a: pc(F.norms.fail), b: pc(F.norms.review) }, src: 'Meʼyorlar', money: 'Loyiha oʻzgarishi — hajm va tushum', w: 5 });
    else if (F.norms.pass > 0) add({ q: 'S', k: 'norms', t: 'Meʼyor tekshiruvi: ${a} talab bajarilgan, mos emas — yoʻq', p: { a: pc(F.norms.pass) }, src: 'Meʼyorlar', w: 2.5 });
  }
  // — shahar bosh rejasi va ELU (04.12, sinov 45-band: eng katta xavf SWOT ga tushmagandi)
  if (F.genplan && F.genplan.badShare >= 0.02) add({ q: 'T', k: 'genplan', t: F.genplan.strategiya ? 'Bosh rejada uchastkaning ${b} % i «${a}» zonasida (strategiya «${c}») — qurilish uchun moʻljallanmagan' : 'Bosh rejada uchastkaning ${b} % i «${a}» zonasida — qurilish uchun moʻljallanmagan', p: { a: F.genplan.zona, b: pc(F.genplan.badShare * 100), c: F.genplan.strategiya ?? '' }, src: 'Shahar bosh rejasi', money: 'Muddat: bosh rejaga oʻzgartirish yoki batafsil rejalashtirish loyihasi', w: 8 });
  if (F.elu && F.elu > 0) add({ q: 'T', k: 'elu', t: 'Uchastka yaqinidan ${a} ta yuqori kuchlanishli ELU oʻtadi — muhofaza zonasida bino va bolalar muassasasi joylashtirilmaydi', p: { a: pc(F.elu) }, src: 'Cheklovlar', money: 'Tushum: sotiladigan maydon kamayadi; ELU koʻchirish xarajati', w: 2.5 });
  // — tabiat va iqlim (tashqi)
  if (F.seismic != null && F.seismic >= R.seisBad) add({ q: 'T', k: 'seis', t: 'Seysmiklik ${a} ball: boʻlma uzunligi va qavatlilik cheklanadi', p: { a: pc(F.seismic) }, src: 'QMQ 2.01.03-19', money: 'Smeta: konstruksiya narxi', w: 2.5 });
  if (F.heat && F.heat.hot >= R.hotBad) add({ q: 'T', k: 'heat', t: 'Yuza qizishi: uchastka oʻrtachasi ${a} °C, ≥ 52 °C — ${b} %', p: { a: pc(F.heat.mean, 1), b: pc(F.heat.hot * 100) }, src: 'Yuza qizishi (tahlil)', money: 'Smeta: koʻkalamzorlashtirish, soyabon', w: 2 });
  if (F.hand && F.hand.low >= R.handBad) add({ q: 'T', k: 'hand', t: 'Suv toʻplanish xavfi: uchastkaning ${a} % i drenajdan < 1 m balandda (HAND)', p: { a: pc(F.hand.low * 100) }, src: 'Suv bosish xavfi (tahlil)', money: 'Smeta: yomgʻir suvi tarmogʻi, vertikal reja', w: 3 });
  // — ekonomika
  const E = F.econ;
  if (E) {
    if (E.mRev != null) {
      if (E.mRev >= R.mGood) add({ q: 'S', k: 'margin', t: 'Foyda ÷ tushum ${a} % (${b} sinf)', p: { a: pc(E.mRev * 100, 1), b: E.cls }, src: 'Moliyaviy natija', w: 4 });
      else if (E.mRev < R.mBad) add({ q: 'W', k: 'margin', t: 'Foyda ÷ tushum faqat ${a} %', p: { a: pc(E.mRev * 100, 1) }, src: 'Moliyaviy natija', money: 'Foyda', w: 5 });
    }
    if (E.priceBreak != null) {
      if (E.priceBreak < R.breakBad) add({ q: 'T', k: 'pbreak', t: 'Narx ${a} % tushsa foyda nolga tushadi', p: { a: pc(Math.max(0, E.priceBreak), 1) }, src: 'Sezgirlik tahlili', money: 'Tushum', w: 5 });
      else if (E.priceBreak >= R.breakGood) add({ q: 'S', k: 'pbreak', t: 'Narx ${a} % gacha tushsa ham zarar yoʻq', p: { a: pc(E.priceBreak, 1) }, src: 'Sezgirlik tahlili', w: 3 });
    }
    if (E.park && E.park.share > R.parkBad) add({ q: 'W', k: 'parkrev', t: 'Turargoh tushumi — tushumning ${a} % i (sotiladi deb olingan ${b} %): natija joylar sotilishiga bogʻliq', p: { a: pc(E.park.share * 100), b: pc(E.park.sold) }, src: 'Moliyaviy natija', money: 'Tushum: turargoh', w: 4 });
    if (E.costBreak != null && E.costBreak < R.breakBad) add({ q: 'T', k: 'cbreak', t: 'Qurilish ${a} % qimmatlashsa foyda nolga tushadi', p: { a: pc(Math.max(0, E.costBreak), 1) }, src: 'Sezgirlik tahlili', money: 'Smeta', w: 4.5 });
    if (!E.escrowOn && E.peakEscrow > E.peak * 1.2) add({ q: 'T', k: 'escrow', t: 'Ulushli qurilish qonuni loyihasi (eskrou): mablagʻ ehtiyoji ${a} → ${b} mlrd soʻm', p: { a: mlrd(E.peak), b: mlrd(E.peakEscrow) }, src: 'Yillik pul oqimi', money: 'Moliyalash (kredit foizi)', w: 4 });
    // bozor (tashqi): CMWP maʼlumotlari — benchmark hujjati, 7-boʻlim
    const city = (F.market ?? 'city') === 'city';
    if (!city) add({ q: 'T', k: 'market', t: 'Bozor maʼlumoti (talab, narx oʻsishi) faqat Toshkent shahri uchun — uchastka joylashgan hududning bozori tekshirilmagan', src: 'CMWP (Toshkent shahri)', money: 'Tushum: sotuv narxi va surʼati', w: 2.5 });
    if (city && (E.clsId === 'ekonom' || E.clsId === 'komfort')) add({ q: 'O', k: 'demand', t: 'Talab: 2025-yilda Toshkentda topshirilgan yangi uylarning 85 % i — ekonom, komfort va komfort+', src: 'CMWP, 2025 yakuni (spot.uz, 06.01.2026)', money: 'Tushum: sotuv surʼati', w: 3 });
    if (city && (E.clsId === 'biznes' || E.clsId === 'premium')) add({ q: 'T', k: 'demand', t: 'Bozor: 2025-yilda Toshkentda yangi premium loyiha boshlanmagan; ulushning 85 % i — ekonom va komfort', src: 'CMWP, 2025 yakuni (spot.uz, 06.01.2026)', money: 'Tushum: sotuv surʼati', w: 3 });
    if (city) add({ q: 'O', k: 'growth', t: 'Narx oʻsishi: Toshkentda uy-joy 1 m² narxi dollarda yiliga oʻrtacha ≈ 5 % oshgan', src: 'CMWP Uzbekistan (spot.uz, 09.07.2024)', money: 'Tushum: narx', w: 2 });
    if (!E.complete) add({ q: 'W', k: 'incomplete', t: 'Hisob toʻliq emas: narxi yoki foizi kiritilmagan satrlar bor', src: 'Smeta', money: 'Xarajat kam koʻrsatilgan boʻlishi mumkin', w: 2 });
  }
  return out;
}

/** Foydalanuvchi sozlamasi: yashirilgan bandlar va oʻz bandlari */
export interface SwotSet { off?: string[]; add?: { q: SwotQ; t: string }[] }
export interface Swot { q: Record<SwotQ, SwotItem[]>; hidden: number; issues: SwotItem[]; /** hisoblanmagan tahlillar */ missing: string[] }

/** Kvadrantlarga — ogʻirlik boʻyicha, koʻpi bilan 6 tadan (foydalanuvchi bandlari oxirida, chegaradan tashqari ham) */
export function swot(F: SwotFacts, set: SwotSet = {}, max = 6): Swot {
  const off = new Set(set.off ?? []), all = swotItems(F), q = { S: [], W: [], O: [], T: [] } as Record<SwotQ, SwotItem[]>;
  for (const k of SWOT_Q) q[k] = all.filter(x => x.q === k && !off.has(x.k)).sort((a, b) => b.w - a.w).slice(0, max);
  (set.add ?? []).forEach((a, i) => { if (a.t.trim()) q[a.q].push({ q: a.q, k: `user:${i}`, t: a.t.trim(), src: 'Foydalanuvchi', user: true, w: 0 }); });
  // hal qilinadigan masalalar: pul oqibati bor zaif tomon va tahdidlar
  const issues = [...q.W, ...q.T].filter(x => x.money && !x.user).sort((a, b) => b.w - a.w).slice(0, 5);
  return { q, hidden: all.filter(x => off.has(x.k)).length, issues, missing: F.missing ?? [] };
}
