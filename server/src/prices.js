/* Narx jadvali — narxlar.html dagi «Nimaga tanga sarflanadi» roʻyxati bilan bir xil (andoza, qoralama).
   Narx faqat shu yerda hisoblanadi: brauzer yuborgan narxga ishonilmaydi. */

/**
 * Narx modeli D (egasi tasdiqladi, 28.10.2026; simulyatsiya — project claude/narx-simulyatsiya-28-10.md):
 *  - har amal = asosiy narx × k, k = max(1, √(uchastka ga / 3)) — Master reja amallari (mr: true);
 *  - Koʻchasoz va Joyshunos — koeffitsiyentsiz;
 *  - loyiha shifti: bitta loyihada jami sarf PROJECT_CAP dan oshmaydi, undan keyin — bepul;
 *  - haftasiga 3 ta ogʻir hisob bepul (14.11; oldin 1); generatsiya — har loyihada 3 tasi bepul.
 * id → { coins, mr }
 */
export const ITEMS = Object.freeze({
  // Master reja (mr: true → × k)
  'mr.album':     { coins: 20, mr: true },  // Albom — hamma varaqlar, PDF
  'mr.dxf':       { coins: 12, mr: true },  // DXF — reja
  'mr.dxf3d':     { coins: 12, mr: true },  // DXF — 3D
  'mr.glb':       { coins: 8,  mr: true },  // GLB yoki OBJ
  'mr.tik':       { coins: 6,  mr: true },  // TIK — Excel
  'mr.norm':      { coins: 5,  mr: true },  // Meʼyoriy tekshiruv — PDF hisobot
  'mr.ifc':       { coins: 15, mr: true },  // IFC4
  'mr.sheet':     { coins: 4,  mr: true },  // Varaq — PDF yoki SVG
  'mr.axo':       { coins: 4,  mr: true },  // Aksonometriya — SVG
  'mr.floors':    { coins: 8,  mr: true },  // Qavat rejalari
  'mr.png':       { coins: 2,  mr: true },  // PNG — toza
  'mr.site':      { coins: 10, mr: true },  // 3 ga dan katta uchastkani ochish (bepul — 3 ga gacha), loyiha va pogʻona uchun bir marta
  // Chizmadon
  'chz.album':    { coins: 15, mr: true },  // Chizmadon albomi — PDF / PPTX
  // Koʻchasoz
  'ks.section':   { coins: 3,  mr: false }, // toza kesim varagʻi
  'ks.a3':        { coins: 5,  mr: false }, // A3 albom varagʻi
  'ks.dxf':       { coins: 5,  mr: false },
  // Joyshunos
  'joy.passport': { coins: 5,  mr: false }, // toza pasport PDF
  'joy.axo':      { coins: 5,  mr: false }, // aksonometriya SVG (qatlamli)
  'joy.png':      { coins: 2,  mr: false }, // E3 (11.11): aksonometriya PNG 4K, belgisiz
  'joy.passport.all': { coins: 15, mr: false }, // E3 (11.11): toʻliq hudud pasporti / albom — barcha varaqlar
  'joy.video':    { coins: 5,  mr: false }, // 13.11: «Koʻrinadigan joy» marshrut videosi — 1080p, belgisiz
  // Atrof eksporti
  'ctx.4':        { coins: 2,  mr: false },
  'ctx.8':        { coins: 4,  mr: false },
});

/** Ogʻir hisoblar: haftasiga TRIALS_PER_WEEK tasi bepul (hamma turi birga), keyin narx × k. gen — alohida: har loyihada GEN_FREE tasi bepul. */
export const TRIALS = Object.freeze({
  'wind':  { coins: 5, mr: true },  // shamol oqimi
  'sun':   { coins: 4, mr: true },  // insolyatsiya / soya
  'flats': { coins: 4, mr: true },  // xonadonlar hisobi — 14.11: 6 → 4 (insolyatsiya bilan teng; hisob brauzerda)
  'area':  { coins: 3, mr: false }, // Joyshunos: 3 km radiusli hudud (25.11, egasi; 2 km gacha — bepul). Har yangi nuqta uchun bir marta
  'gen':   { coins: 1, mr: true },  // «Variant taklif qil»
  'view':  { coins: 2, mr: true },  // koʻrinish tekshiruvi — hozir ↔ loyiha (VGA), 13.11
});
/**
 * Atrof hududi (Master reja 1-qadam, 09.12.2026, egasi): toʻrtburchak / doira maydoni boʻyicha — freeHa gacha bepul,
 * keyin har boshlangan stepHa uchun +1 tanga (Joyshunosdagi 3 km radius ham 3 tanga). Klient: mr/src/core/boundary.ts ctxAreaPrice.
 * Bir hudud uchun bir marta (ref), loyiha shiftiga kiradi.
 */
export const CTX_AREA = Object.freeze({ freeHa: 400, stepHa: 900, maxHa: 14500 });
export function ctxAreaCoins(ha) {
  const a = Number(ha);
  if (!Number.isFinite(a) || a < 0 || a > CTX_AREA.maxHa) throw new PriceError('maydon notoʻgʻri');
  return a <= CTX_AREA.freeHa ? 0 : Math.ceil((a - CTX_AREA.freeHa - 1e-6) / CTX_AREA.stepHa);
}

/** Roʻyxatdan oʻtish sovgʻasi (16.11.2026): bitta toza DXF (12) + bitta quyosh hisobi sigʻadigan miqdor.
 *  Egasi paneli: 87 foydalanuvchining hammasida balans 0 — pullik eksportni hech kim sinab koʻra olmagan. Env SIGNUP_BONUS bilan oʻzgartiriladi. */
export const SIGNUP_BONUS = 15;
export const TRIALS_PER_WEEK = 3;   // 14.11: egasi qarori (oldin 1)
export const GEN_FREE = 3;
/** 17.12 (toʻlov teshiklari): bepul generatsiya — har loyihada GEN_FREE, lekin hamma loyihalar boʻyicha haftasiga GEN_FREE_WEEK tadan oshmaydi
 *  (loyiha raqamini brauzer beradi — yangi raqam bilan cheksiz bepul olinmasin) */
export const GEN_FREE_WEEK = 9;
/** 18.11 (egasi): bir xil daha va parametrlarda «Boshqa variant» — shuncha marta bepul (generatsiya brauzerda). Env VARIANT_FREE bilan oʻzgartiriladi */
export const VARIANT_FREE = (() => { const v = parseInt(process.env.VARIANT_FREE ?? '', 10); return Number.isFinite(v) && v >= 0 ? v : 20; })();

/**
 * Agent «Maslahatchi» (13.11.2026, project claude/agent-1-bosqich-maslahatchi-13-11.md):
 * qisqa savol — 1 tanga, xulosa — 3 tanga; koeffitsiyent k yoʻq; loyiha shiftiga kiradi.
 * Haftasiga AGENT_FREE_PER_WEEK ta qisqa savol bepul (hamma xizmatlar uchun umumiy).
 */
export const AGENT_COINS = Object.freeze({ short: 1, mid: 2, long: 3, img: 5 });
export const AGENT_FREE_PER_WEEK = 3;

/** Loyiha shifti (tanga): «paket» narxi × 1,5 / 3 000 soʻm — uchastka maydoni boʻyicha */
export function projectCap(ha) {
  const a = Number(ha) || 0;
  return a <= 3 ? 195 : a <= 10 ? 245 : a <= 25 ? 345 : a <= 60 ? 495 : a <= 150 ? 745 : 1000;
}

/** Toʻplamlar (soʻm, USD) — narxlar sahifasidagi kartalar */
// 18.12.2026 (egasi tasdiqladi 17.12): tanga — Render va mayda xizmatlar uchun; loyiha fayllari — Loyiha paketi bilan
export const PACKS = Object.freeze([
  { id: 'p5',   coins: 5,   uzs: 29000,   usd: 3 },
  { id: 'p10',  coins: 10,  uzs: 59000,   usd: 5 },
  { id: 'p30',  coins: 30,  uzs: 159000,  usd: 13 },
  { id: 'p100', coins: 100, uzs: 490000,  usd: 39 },
  { id: 'p300', coins: 300, uzs: 1290000, usd: 99 },
]);

/* 18.12.2026 (egasi tasdiqladi 17.12): Loyiha paketi — loyiha boʻyicha hammasi ochiq, 180 kun; pogʻona uchastka maydonidan.
   Ilk PASS_FOUNDERS ta toʻlangan paket — asoschilar narxi (−40 %). «Bitta fayl» — bitta toza fayl; 14 kun ichida
   shu loyihaga paket olinsa, toʻlangani ayiriladi. Paket bilan PASS_RENDER tanga (Render) beriladi. */
export const PASS_DAYS = 180;
export const PASS_FOUNDERS = 20;
export const PASS_FOUNDER_OFF = 0.4;
export const PASS_RENDER = 30;
export const FILE_UZS = 249_000;
export const FILE_DAYS = 30;
export const FILE_CREDIT_DAYS = 14;
/** Muddati tugagan paketni yana 180 kunga uzaytirish — roʻyxat narxining 25 % i; qaytarish — toʻlovdan keyin 24 soat ichida */
export const PASS_RENEW = 0.25;
export const REFUND_HOURS = 24;
export const PASS_TIERS = Object.freeze([
  { id: 's',   maxHa: 3,    uzs: 1_500_000 },
  { id: 'm',   maxHa: 10,   uzs: 2_900_000 },
  { id: 'l',   maxHa: 25,   uzs: 4_900_000 },
  { id: 'xl',  maxHa: 60,   uzs: 7_900_000 },
  { id: 'xxl', maxHa: null, uzs: 11_900_000 },
]);
/** Maydon (ga) → pogʻona */
export const tierFor = (ha) => PASS_TIERS.find((t) => t.maxHa == null || (Number(ha) || 0) <= t.maxHa + 1e-9);
export const tierById = (id) => PASS_TIERS.find((t) => t.id === id) ?? null;
/** Asoschilar narxi — 1 000 soʻmgacha yaxlitlangan */
export const founderUzs = (uzs) => Math.round(uzs * (1 - PASS_FOUNDER_OFF) / 1000) * 1000;

/** Uchastka maydoni (ga) → koeffitsiyent k = max(1, √(ga / 3)), 0,1 gacha yaxlitlangan */
export function areaK(ha) {
  const a = Number(ha);
  if (!Number.isFinite(a) || a < 0) throw new PriceError('maydon notoʻgʻri');
  return Math.round(Math.max(1, Math.sqrt(a / 3)) * 10) / 10;
}

export class PriceError extends Error {}

/** Toʻplam narxi: MR fayllar yigʻindisi × k (yaxlitlanadi) + qolganlari. Takroriy id bir marta hisoblanadi. */
export function priceOf(items, areaHa = 0) {
  if (!Array.isArray(items) || !items.length || items.length > 30) throw new PriceError('fayllar roʻyxati notoʻgʻri');
  const uniq = [...new Set(items)].sort();
  let mr = 0, rest = 0;
  for (const id of uniq) {
    const it = ITEMS[id];
    if (!it) throw new PriceError(`nomaʼlum fayl: ${id}`);
    if (it.mr) mr += it.coins; else rest += it.coins;
  }
  const k = mr ? areaK(areaHa) : 1;
  return { items: uniq, k, coins: Math.round(mr * k) + rest };
}

/**
 * Render (13.11.2026, project claude/render-lab-mexanizm-13-11.md): dvigatel → tanga. Koeffitsiyent k va loyiha shifti yoʻq —
 * har render fal.ai da haqiqiy pul turadi. Tanga ushlanadi (hold), natija kelsa yechiladi, xatoda qaytadi.
 */
export const RENDER_COINS = Object.freeze({ 'ren.fast': 1, 'ren.pro': 2, 'ren.pro4k': 4, 'ren.up2': 1, 'ren.up3': 1, 'ren.up4': 1, 'ren.enhance': 2,
  /* 18.11: Aniq ×4 2 → 1 — SeedVR fal'da $0.001/MP, ×4 (≈37 MP) ≈ $0.04; 2 tanga ortiqcha qatʼiy edi */
  /* 18.11: Muvozanat / Ijodiy (Clarity) — ×2 = 2, ×3 = 3; ×4 = 3: natija 6144 px bilan cheklangan (fal.js CLARITY_MAX, egasi: variant b) */
  'ren.um2': 2, 'ren.um3': 3, 'ren.um4': 3, 'ren.ui2': 2, 'ren.ui3': 3, 'ren.ui4': 3,
  /* 12.12 (egasi): Animatsiya — Magi 2 va Happy Wan, 1080p, hammaga; narx 5 soniya uchun, 10 soniya — ikki baravar.
     Tannarx: Magi 2 $0.50 / 5 s; Happy Wan $1.00 / 5 s (14.01.2027 gacha −50 % = $0.50). Seedance 2.5 va FLUX 3.1 Video olib tashlandi */
  'ren.magi2': 5, 'ren.hwan': 8,
  /* 17.12: Muse Video 2 (Meta) — 720p, ovozli; tannarx $0.40 / 5 s → 4 tanga (Magi 2 nisbatida) */
  'ren.muse2': 4,
  /* 17.12 prototip: video → 1080p (Topaz Proteus, $0.10 / 5 s) — 1 tanga / 5 s; 4K ($0.30 / 5 s) — 3 tanga; 17.12 egasi: hammaga */
  'ren.vup': 1, 'ren.vup4k': 3,
  'ren.film': 4,   // 17.12 prototip: Film (Muse 2 referens) — 5 soniyalik birlik; 30 s = 24 tanga (faqat egasiga, narx tasdiqlanmagan)
  /* «Realizm» ×3 / ×4 (Nano Banana 3, boʻlaklab; tannarx ≈ $0.09 × 2–15 boʻlak = $0.2–1.35, 40 MP chegarasi bilan 15 dan oshmaydi) — 17.12 egasi: hammaga, 8 / 12 tanga */
  'ren.real3': 8, 'ren.real4': 12 });
