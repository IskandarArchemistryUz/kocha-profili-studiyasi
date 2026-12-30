/**
 * Loyiha hujjati — yagona haqiqat manbai.
 * Hujjatda faqat inson qarorlari saqlanadi (chegara, koʻcha, bino…). Maydon, aholi, zichlik va boshqalar
 * core/derive.ts da har safar shu hujjatdan hisoblanadi va hech qachon hujjatga yozilmaydi.
 */
export const SCHEMA = 3;

/** [uzunlik, kenglik] — WGS84, GeoJSON tartibida */
export type LngLat = [number, number];
/** Ochiq halqa: oxirgi nuqta birinchisini takrorlamaydi */
export type Ring = LngLat[];

export interface Site {
  /** rings[0] — tashqi chegara, qolganlari — teshiklar (anklav) */
  rings: Ring[];
}

import { cleanSiteCond, type SiteCond } from '../norms/sets';
import { isUse, type Use } from './uses';
import { isGStyle } from './gstyle';
import { COMP_DEFAULT, type CompParams } from './compensation';
import { isMat, isMatBase, isHexCol, isRoof, isRoofUse, shapeOf, normRoofUse, roofUseOf, packRoofUse, type Mat, type MatBase, type Roof, type RoofUse } from './roof';
import { isAcp, type AcpCore } from './fasadfire';
import { isRail, type Rail } from './tomtosiq';
import type { Tier } from './tiers';
import { isSlant, type Slant } from './slant';
import { isULKind, type UserLayerMeta } from './userlayers';
import { cleanGpSite, type GpSite } from './gpsite';
import { cleanTopo, type TopoMeta } from './topo';
import { cleanPads, type Pad } from './pads';
import { isWin, isBal, isWinPat, isBalPat, type Win, type Bal, type WinPat, type BalPat } from './facade';
import { cleanNbrs, type Nbr } from './nbrs';
import { isEndLook, isEndSet, type EndLook } from './facade';
import { bkTozala, type Bk } from './bkshakl';
import { cleanLimit, type Limit } from './limits';
import type { Profile, Part, PartKind, Cat } from './profiles';
import type { CostSet } from './cost';
export type { Use };

/** Uy rejasi tahriri (31.10, egasi: taunhaus rejasini tahrirlab boʻlmadi) */
export interface HouseEdit { mirror?: boolean; m?: number; two?: boolean }
export interface Building {
  id: string;
  footprint: Ring;
  floors: number;
  /** pastki noturar qavatlar soni (doʻkon, xizmat) */
  nonRes: number;
  /** 05.12 (egasi): turar joy binosining noturar qavati qanday — yoʻq: butun qavat savdo/xizmat; «yarim» — koʻcha tomoni savdo, hovli tomoni
   *  yordamchi xonalar (kladovka, kolyaska, kir yuvish, mehmon zali); «yordamchi» — faqat yordamchi xonalar (29-jadval talabi yoʻq, TALQIN) */
  ground?: 'yarim' | 'yordamchi';
  use: Use;
  /** generator yaratgan seksiya: guruh (kvartal belgisi yoki parsel id si) va turi */
  gen?: { grp: string; kind: string; /** derazasiz torets qirralari (footprint[i]→[i+1]) — 79-band 2-jadval masofasi uchun */ blind?: number[]; /** generatsiyadan keyin qoʻlda tahrirlangan (qayta generatsiyadan oldin soʻraladi — egasi 30.10) */ edited?: true; /** past qavatli uy uchastkasi (31.10, lowrise) */ plot?: Ring };
  /** 31.10: past qavatli uy ayvoni — old (koʻcha) yoki hovli tomonda; yoʻq — ayvonsiz (hovli uyda sukut: hovli) */
  ayvon?: 'old' | 'hovli' | 'yoq';
  /** 01.11 (egasi): baland noturar 1-qavatda ijarachi uchun antresol (core/levels: antresol) */
  antresol?: boolean;   // 04.11: undefined — avtomatik (balandlik yetsa bor), false — qoʻlda oʻchirilgan
  /** 04.11 (egasi: tahlil varaqlari — qurilish navbati): navbat raqami 1–5; yoʻq — 1-navbat */
  stage?: number;
  /** 04.11 (egasi: «qoʻlda koʻtarilgan uyda 1-qavat balandligini berib boʻlmadi»): shu binoning 1-qavat balandligi, m (2,7–8) — sozlamadagidan ustun */
  gh?: number;
  /** pastki sathi, qavatlarda (stilobat ustidagi seksiyalar) */
  z0?: number;
  /** fasad materiali va tom turi (yoʻq — odatiy: suvoq, tekis) */
  mat?: Mat;
  /** 07.12: fasad rangi «#rrggbb» — boʻlmasa material rangi (roof.ts wallColor) */
  col?: string;
  /** 07.12: kompozit panel yadrosi (yongʻin sinfi shunga bogʻliq) — fasadfire.ts */
  acp?: AcpCore;
  /** 08.12: pastki qism (asos, podium) — oʻz materiali (core/roof baseFloors) */
  base?: MatBase;
  roof?: Roof;
  /** 07.12 (T3): tomning boʻsh qismidagi ulushlar — quyosh, yashil, terrasa (roof.ts roofUseOf) */
  roofUse?: RoofUse;
  /** qavatlardan cheginish (terrasa): from — qavat raqami (1 dan), inset — m, edge — faqat shu devor */
  tiers?: Tier[];
  /** 10.12: qiya kesilgan hajm — past tomon qavatlari, devori, rejim (core/slant.ts); tiers shundan yoziladi */
  slant?: Slant;
  /** 10.12: tom ichidagi qavatlar (0–2) — ikki/toʻrt nishabli va mansarda (core/roof roofFloors) */
  roofF?: number;
  /** 11.12: tom derazasi turi — sukut tekis oyna, 'dormer' — tomdan chiqib turgan deraza uychasi */
  roofWin?: 'dormer';
  /** 11.12: zamonaviy mansarda — frontonli uchlar, tom devor materialida, tekis katta derazalar */
  mStyle?: 'zamonaviy';
  /** 11.12: karniz chiqishi, m (qiya tomda, 0–1,2) */
  eave?: number;
  /** 10.12: yuqori qavatlar (penthaus) — oʻz materiali; f — qavatlar soni (sukut 2) */
  topMat?: MatBase;
  /** parapet balandligi, m */
  parapet?: number;
  /** 07.12 (T1): parapet ustidagi toʻsiq — metall panjara, shisha yoki sport toʻri; h — parapetdan yuqori balandlik, m (tomtosiq.ts) */
  rail?: Rail;
  /** quyosh himoyasi: avto — fasad yoʻnalishiga koʻra (janub — naves, sharq/gʻarb — lamellar) */
  shade?: Shade;
  /** deraza va balkon turi (yoʻq — loyihaning umumiy fasad uslubi, balkonsiz) */
  win?: Win;
  bal?: Bal;
  /** past qavatli uy rejasi tahriri (31.10): ko‘zgu, mehmonxona chuqurligi (m), ikki qatorli xonalar */
  house?: HouseEdit;
  /** 02.11: katta oraliqli zal balandligi, m (ombor, logistika — 1 qavat; core/levels) */
  hall?: number;
  /** 02.11: dok darvozalar (logistika) — footprint qirrasi (footprint[edge]→[edge+1]) va soni */
  docks?: { edge: number; n: number }[];
  /** 1-qavatga oʻrnatilgan MTM (bogʻcha), ShNQ 2.07.01-23, 543-band — uchastka 29 m²/oʻrin; faqat nonRes ≥ 1 da hisoblanadi */
  mtm?: boolean;
  /** antiseysmik chok: bino ichki burchaklaridan toʻgʻri toʻrtburchak boʻlmalarga ajratilgan (QMQ 2.01.03-19, 3.1.3) */
  joint?: boolean;
  /** parametrik joylashuv: derazalar va balkonlar (yoʻq — qator / har 2-modul) */
  winPat?: WinPat;
  /** 22.12: toretslar — qoʻlda belgilangan holat (qirra raqami → oynali / oynasiz); yoʻq — avto (core/ends.ts) */
  ends?: Record<number, 'oynali' | 'oynasiz'>;
  /** 22.12: oynasiz torets koʻrinishi; yoʻq — relyef */
  endLook?: EndLook;
  balPat?: BalPat;
  /** qoʻlda tahrirlangan tipik qavat rejasi; key — oyoq izi va kvartira sozlamalari (oʻzgarsa tahrir eskiradi) */
  planEdit?: PlanEdit;
  /** 24.12: Binokorda tahrirlangan bino — loyihasi va yengil shakli (core/bkshakl.ts). Oyoq izining oʻlchami oʻzgarsa, shakl chizilmaydi, bino odatdagidek koʻrinadi */
  bk?: Bk;
}
export type PlanRoomKind = 'texnik' | 'ombor' | 'savdo' | 'velo' | 'zal' | 'tozalash';
export interface PlanEdit { key: string; apts: { ring: LngLat[]; rooms: number; /** ichki reja sozlamalari (V2) */ inner?: { flip?: boolean; mir?: boolean; dK?: number; master?: boolean; slide?: boolean; mv?: [number, number, number, number, number][]; dr?: [number, number, number, number, number][]; rk?: [number, string][] } }[]; rooms: { ring: LngLat[]; kind: PlanRoomKind }[]; /** 23.12: tahrir chizilgan zina-lift yadrosi (core/apartments planEditOf): k — amal qiladigan shartlar kaliti, plan — kvartirasiz reja, o markazli mahalliy metrda */ core?: { k: string; o: LngLat; plan: Record<string, unknown> } }
const ROOM_KINDS: PlanRoomKind[] = ['texnik', 'ombor', 'savdo', 'velo', 'zal', 'tozalash'];
function cleanInner(v: any): PlanEdit['apts'][number]['inner'] | null {
  if (!v || typeof v !== 'object') return null;
  const o: NonNullable<PlanEdit['apts'][number]['inner']> = {};
  if (v.flip === true) o.flip = true;
  if (v.mir === true) o.mir = true;
  if (Number.isFinite(v.dK) && Math.abs(v.dK) <= 3) o.dK = Math.round(v.dK * 100) / 100;
  if (typeof v.master === 'boolean') o.master = v.master;
  if (v.slide === true) o.slide = true;
  if (Array.isArray(v.mv)) { const mv = v.mv.filter((m: any) => Array.isArray(m) && m.length === 5 && m.every((x: any) => Number.isFinite(x)) && (m[0] === 0 || m[0] === 1) && Math.abs(m[4]) <= 6).slice(0, 24).map((m: number[]) => m.map(x => Math.round(x * 1000) / 1000) as [number, number, number, number, number]); if (mv.length) o.mv = mv; }
  if (Array.isArray(v.dr)) { const dr = v.dr.filter((m: any) => Array.isArray(m) && m.length === 5 && m.every((x: any) => Number.isFinite(x))).slice(0, 24).map((m: number[]) => [Math.round(m[0]), Math.round(m[1]), Math.round(m[2] * 1000) / 1000, m[3] < 0 ? -1 : 1, m[4] ? 1 : 0] as [number, number, number, number, number]); if (dr.length) o.dr = dr; }
  if (Array.isArray(v.rk)) { const RK = ['umumiy', 'xona', 'oshxona', 'yotoq', 'master', 'prixojaya', 'xoll', 'sanuzel', 'vanna', 'hx', 'garderob', 'kir']; const rk = v.rk.filter((m: any) => Array.isArray(m) && Number.isFinite(m[0]) && RK.includes(m[1])).slice(0, 24).map((m: any) => [Math.round(m[0]), m[1]] as [number, string]); if (rk.length) o.rk = rk; }
  return Object.keys(o).length ? o : null;
}
const okRing = (r: unknown): r is LngLat[] => Array.isArray(r) && r.length >= 3 && r.every((p: any) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
/** Tahrir yadrosi: faqat sonlar, mantiqiy qiymatlar va belgilashsiz qisqa matnlar; zina, lift, yoʻlak halqalari shart */
function cleanCore(v: any): PlanEdit['core'] | null {
  if (!v || typeof v.k !== 'string' || !Array.isArray(v.o) || !Number.isFinite(v.o[0]) || !Number.isFinite(v.o[1]) || !v.plan || typeof v.plan !== 'object') return null;
  let n = 0;
  const cp = (x: any): any => {
    if (++n > 20000) throw new Error('yadro yozuvi juda katta');
    if (typeof x === 'string') return x.replace(/[<>&"'`]/g, '').slice(0, 200);
    if (Array.isArray(x)) return x.map(cp);
    if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).filter(([k]) => /^[a-zA-Z0-9]{1,24}$/.test(k)).map(([k, y]) => [k, cp(y)]));
    return x;
  };
  const rings = (q: any) => Array.isArray(q) && q.every(okRing), core = (q: any) => q && rings(q.stairs) && rings(q.lifts) && rings(q.mop);
  try { const p = cp(v.plan); return core(p) && rings(p.rest) && rings(p.fireWalls) && Array.isArray(p.sections) && p.sections.every(core) ? { k: v.k, o: [v.o[0], v.o[1]], plan: p } : null; } catch { return null; }
}
function cleanPlanEdit(v: any): PlanEdit | null {
  if (!v || typeof v.key !== 'string' || !Array.isArray(v.apts) || !Array.isArray(v.rooms)) return null;
  const ok = okRing, core = cleanCore(v.core);
  return { key: v.key, apts: v.apts.filter((a: any) => a && ok(a.ring) && Number.isFinite(a.rooms)).map((a: any) => ({ ring: a.ring.map((p: any) => [p[0], p[1]] as LngLat), rooms: Math.max(1, Math.min(6, Math.round(a.rooms))), ...(cleanInner(a.inner) ? { inner: cleanInner(a.inner)! } : {}) })), rooms: v.rooms.filter((q: any) => q && ok(q.ring) && ROOM_KINDS.includes(q.kind)).map((q: any) => ({ ring: q.ring.map((p: any) => [p[0], p[1]] as LngLat), kind: q.kind })), ...(core ? { core } : {}) };
}
export type Shade = 'avto' | 'gorizontal' | 'vertikal' | 'panjara';

/** Loyiha koʻchasi: oʻq chizigʻi (ochiq siniq chiziq) + profil; qizil chiziqlar = oʻq ± kenglik/2 */
/** Berk koʻcha oxiridagi burilish joyi (ShNQ 2.07.06-24, 57-band): aylana R ≥ 15 m yoki 20 × 20 m maydoncha */
/** 22.12 (UA): T — T simon burilish maydonchasi 12 × 4 m (ДБН Б.2.2-12, п. 6.1.20: faqat siqiq sharoitda) */
export type StreetEnd = 'aylana' | 'maydon' | 'T';
/** Chorrahadagi aylanma (halqa): markaz va tashqi radius, m (ShNQ 2.07.06-24, 27-band) */
/** Chorraha aylanmasi (31.10): kind — mini (R 8, bosib oʻtiladigan orolcha), kichik (R 14), katta (R 22) */
export type RoundKind = 'mini' | 'kichik' | 'katta';
export type RoundTransit = 'auto' | 'through' | 'turn' | 'around';
export interface Round {
  id: string; at: LngLat; r: number; kind?: RoundKind;
  /** Velohalqa qoʻshilgan yangi chegara. Eski loyihada birinchi yoʻl yoki parsel tahririgacha oʻzgarmaydi. */
  network?: 1;
  transit?: RoundTransit;
}
/** Koʻcha kesimi chizigʻi (A–A): koʻcha va oʻq boshidan masofa, m (core/streetcut) */
export interface StreetCut { id: string; street: string; t: number; label: string }
/** 13.11 (egasi): master reja kesimi va fasadi atrof bilan — ixtiyoriy chiziq A→B (lng/lat), koʻrish tomoni (1 — chiziqning chapi), chuqurlik, m */
export interface SiteSection { id: string; a: [number, number]; b: [number, number]; label: string; look: 1 | -1; depth: number }
export interface Street { id: string; axis: LngLat[]; profile: string; /** oʻq boshi (a) va oxiri (b) dagi burilish joyi */ ends?: { a?: StreetEnd; b?: StreetEnd }; /** OSM dagi mavjud koʻcha loyihaga olingan boʻlsa — uning way id si (kontekstda u endi chizilmaydi) */ osm?: number; /** generator yaratgan (toʻr) — qayta generatsiyada almashtiriladi */ gen?: 'grid' }

/** Zona belgisi: shu nuqtani oʻz ichiga olgan kvartal shu funksiyada (kvartal geometriyasi har safar qayta hisoblanadi) */
/** Avtoturargoh (generator): yer usti boʻlsa — joylar va manevr boʻlaklari (dizayn-kod 6.3 moduli); need — 29-jadval talabi */
export interface Garage { id: string; grp: string; kind: 'yer_osti' | 'stilobat' | 'yer_usti' | 'kop_qavatli'; ring: Ring; levels: number; spaces: number; need?: number; module?: 'p90' | 'p60' | 'p45' | 'par'; stalls?: Ring[]; aisles?: Ring[]; /** 02.11: yuk hovlisi — stalls tirkama joylari, aisles apron; yengil avtomobil joylariga kirmaydi */ truck?: true; /** temir yoʻl shoxobchasi oʻqi */ spur?: LngLat[]; /** 05.11: koʻp qavatli — pandus yoʻlaklari va zina-lift tugunlari (tipik qavat), har qavat joylari */ ramps?: Ring[]; cores?: Ring[]; /** 08.12: yer osti / stilobat — ustunlar (tipik sath) */ cols?: Ring[]; perFloor?: number[]; /** 05.11: kirish-chiqish (pandus) va shamollatish shaxtalari — 414, 415-bandlar, SanPiN 6.4.1 8-izoh (core/parkentry) */ entries?: GarageEntry[]; /** 09.12: ochiq avtoturargoh (core/openlot) — daraxt orolchalari va yashil tasmalar, daraxtlar, qoplama, nogironlar joylari (stalls indeksi) */ islands?: Ring[]; trees?: LngLat[]; cover?: 'asfalt' | 'beton' | 'gazon'; acc?: number[]; /** 09.12: avtomobil tashqi izi R 6,2 m (tashqi burchaklarda, koʻrsatish uchun) */ sweeps?: LngLat[][]; /** 22.12: aisles ichidagi kirish yoʻli boʻlaklari (indekslar) — joylar oldidagi yoʻlak emas, hovlidan oʻtadi */ drive?: number[] }
/** at — pandus tashqi uchi (yoki shaxta markazi); dir — chiqish yoʻnalishi, radian (mahalliy oʻqlar, x sharq) */
export interface GarageEntry { at: LngLat; dir?: number; kind: 'rampa' | 'shaxta'; /** shaxta uchun joiz joy topilmadi — garaj chetiga qoʻyildi (qoida: koʻrib chiqish) */ edge?: true }

export interface Parcel { id: string; block: string; rings: Ring[]; use: Use; /** shu yer uchastkasi uchun oxirgi generator parametrlari (seksiya oʻlchamlari va h.k.) */ gen?: Record<string, unknown> }

/** Qoʻlda qoʻshilgan mavjud xizmat obyekti (OSM da yoʻq bogʻcha, maktab…) — xizmat radiuslari tahlilida manba */
export interface ManualPoi { id: string; kind: 'mtm' | 'maktab' | 'poliklinika' | 'dorixona' | 'savdo' | 'sport' | 'mahalla' | 'bekat' | 'metro'; at: LngLat; name?: string }

/** Saqlangan kamera koʻrinishi (mahalliy metr, three.js oʻqlari: y — yuqoriga, z = −shimol) */
export interface SavedView { id: string; name: string; mode: 'plan' | 'axo' | 'persp'; pos: [number, number, number]; target: [number, number, number]; zoom: number; lens: number; twoPoint: boolean; frame: string; /** 21.12: koʻrinadigan maydonning yarim balandligi, m (reja, akso) — masshtab shundan tiklanadi; eski koʻrinishlarda yoʻq */ half?: number }

export interface ZoneLabel { id: string; at: LngLat; use: Use; /** 02.11: funksiya turi (logistika: tarqatish, sovutgich, …) */ sub?: string; /** shu kvartal uchun oxirgi generator parametrlari */ gen?: Record<string, unknown> }

/** Yuk koʻtaruvchi tizim (QMQ 2.01.03-19, 3.1-jadval qatorlari) */
export type ConstructSys = 'monolit' | 'karkas' | 'toldirgich' | 'gisht';
export const CONSTRUCT_SYS: ConstructSys[] = ['monolit', 'karkas', 'toldirgich', 'gisht'];

export interface Settings {
  /** amaldagi meʼyorlar toʻplami */
  norms: 'uz-2023';
  /** hududning seysmikligi, ball (< 7 — seysmik emas: QMQ 2.01.03-19 cheklovlari qoʻllanmaydi) */
  seismic: number;
  /** 14.11 (egasi): ball foydalanuvchi tomonidan tanlangan; yoʻq boʻlsa xorijiy loyihada sukut — 6 (seysmik emas), Oʻzbekistonda — 8 */
  seismicSet?: boolean;
  /** 14.11: xorijda kiritilgan PGA, g (10 % / 50 yil); seismic undan taxminan olinadi */
  seismicPga?: number;
  /** turar joy taʼminoti, m² umumiy maydon / kishi — aholi formulasining yagona parametri */
  m2PerPerson: number;
  /** turar joy GFA dan sotiladigan (netto) maydon ulushi */
  netToGross: number;
  /** qavat balandligi, m */
  floorHeight: number;
  /** 1-qavat balandligi, m (01.11, egasi): noturar 1-qavatli binolar va stilobat ustidagi minoralar uchun; yoʻq — floorHeight (core/levels) */
  groundH?: number;
  /** oʻrtacha kvartira (netto), m² — kvartiralar soni va avtoturargoh talabi uchun (taxmin, loyiha topshirigʻidan aniqlanadi) */
  aptNet: number;
  /** kvartira miksi, %: 1, 2, 3, 4 xonali (fasad modullari boʻyicha rejalash — core/apartments.ts) */
  aptMix: [number, number, number, number];
  /** kvartira oʻlchami (modullar soni) */
  aptSize: 'S' | 'M' | 'L';
  /** aholi yosh tarkibi uchun hudud (stat.uz SOATO kodi): tuman, shahar yoki viloyat */
  district: string;
  /** koʻchirish xarajati parametrlari (core/compensation.ts) */
  comp: CompParams;
  /** hovlilarni avtomatik obodonlashtirish (core/landscape.ts) */
  yards: boolean;
  /** rekonstruksiya / renovatsiya / murakkab shaharsozlik sharoiti: 2-jadval masofalari insolyatsiya taʼminlansa ikki barobargacha qisqaradi (79-band, 2-jadval, 7-izoh) */
  recon?: boolean;
  /** 11.11 (meʼyorlar toʻplami, 2-bosqich): qoʻlda tanlangan toʻplam; yoʻq — joy boʻyicha (core/place: Oʻzbekiston — 'UZ', boshqa — 'intl') */
  normSet?: 'UZ' | 'intl' | 'UA';
  /** 19.12.2026: loyiha DBN toʻplami chiqqandan keyin yaratilgan (core/projnorm); yoʻq — eski loyiha, Ukrainada oʻzi DBN ga oʻtmaydi */
  normV?: 1;
  /** 12.11 (meʼyorlar toʻplami, 3-bosqich): uchastka shartlari — zonalash yoki brifdagi raqamlar (norms/sets SiteCond) */
  siteCond?: SiteCond;
  /** 12.11 (3-bosqich): xalqaro toʻplamda oʻchiq (B) qoidalardan «tahlil sifatida» yoqilganlari */
  normOn?: string[];
  /** 12.11 (3-bosqich): Oʻzbekistonda «Konsepsiya rejimi (erkin)» — eskiz; tekshiruv «koʻrib chiqish», varaqlarda belgi */
  concept?: boolean;
  /** 05.11: ShNQ 2.07.01-23, 90-band — maydonchalarni ikki baravargacha qisqartirish asoslari (faktga bogʻliq, sukut — oʻchiq):
   *  sport — mavze miqyosida sport-sogʻlomlashtirish majmuasi (bolalar, kattalar, sport ×0,5); dust — chang boʻronli hudud, xoʻjalik uchun yopiq inshoot (xoʻjalik ×0,5) */
  play90?: { sport?: boolean; dust?: boolean };
  /** 08.12 (egasi, «tavsiya boʻyicha»): yer usti stilobat tomidagi maysa va maydonchalar 86-band ulushiga qoʻshilsinmi — sukut: yoʻq.
   *  92-band faqat yer osti va yarim yer osti inshootlari tomini nazarda tutadi; yoqilsa — TALQIN, holat «koʻrib chiqish» (core/landscape.greenBalance) */
  stGreen?: true;
  /** 08.12 (egasi, H2): yer osti avtoturargohi va stilobat tomi ustidagi grunt qalinligi, m (sukut 1,0 — ANDOZA). ShNQ 2.03.10-24, 7-ilova, 3-band:
   *  maysa 20–25 sm, butalar 30–40, daraxtlar 70–90 sm — 0,9 m dan kam boʻlsa inshoot ustiga daraxt ekilmaydi (core/landscape) */
  soil?: number;
  /** 06.11 (c61, egasi): SMZ daraxt-buta tasmasi tekshiruvi — bekor qilingan SanPiN 0350-17, 2.19 (AMALIYOT); 0103-25 da yoʻq, sukut — oʻchiq */
  szzBelt?: boolean;
  /** yuk koʻtaruvchi tizim — QMQ 2.01.03-19, 3.1-jadval (boʻlma uzunligi chegarasi); yoʻq — monolit devorlar */
  construct?: ConstructSys;
  /** 04.11 (egasi): seysmiklik olingan aholi punkti — QMQ 2.01.03-19, 1-ilova; kalit «viloyat kodi:nomi» */
  seisPlace?: string;
  /** 04.11 (egasi): 1 xonali kvartiralar studiya formatida (oshxona umumiy xonada, oshxona qatori) */
  studio1?: boolean;
  /** 04.11 (egasi): past uylar olovbardoshlik sinfi — ShNQ 2.07.01-23, 56-jadval ustunlari (0 — I–III C0 … 3 — IV–V C2–C3); yoʻq — 0 */
  fireLow?: 0 | 1 | 2 | 3;
  /** 22.12 (egasi, UA): shahar zonasi — ДБН Б.2.2-12, табл. 10.5 ustunlari (markaziy / oʻrta / periferiya); yoʻq — tanlanmagan (hisobda periferiya, tekshiruv — koʻrib chiqish) */
  uaZone?: 'markaz' | 'orta' | 'chekka';
  /** 22.12 (egasi, UA): elektromobil quvvatlash joylari (loyihada), ta — ДБН Б.2.2-12, п. 10.8.34 (Зм. 1); yoʻq — kiritilmagan */
  uaEv?: number;
  /** 01.12: vertikal rejalashtirish sozlamalari (core/gradeplan.ts); yoʻq maydon — sukut (GRADE_DEFAULT) */
  grade?: GradeSet;
  /** 02.12: yiriklashtirilgan smeta sozlamalari (core/cost.ts): kurs, hudud koeffitsiyenti, svay, qoʻlda kiritilgan narx va ustama foizlari */
  cost?: CostSet;
  /** bekatgacha radius (core/transit.ts): shahar toifasi (null — stat.uz aholisidan andoza), umumshahar markazi, relyef tuzatmasi */
  transit: { cat: 'engyirik' | 'yirik' | 'katta' | 'orta' | 'kichik' | null; center: boolean; relief: boolean };
}

/** Vertikal rejalashtirish (ShNQ 2.07.01-23, 601-band, 55-jadval): tuproq, yillik yogʻin ustuni (0…3), jadval birligi (talqin — core/gradeplan.ts),
 *  nolli balans, toʻkiladigan grunt zichlanishiga tuzatish (1,00–1,30), kartogramma kvadrati (m) */
export interface GradeSet { soil?: 'loy' | 'qum' | 'lyoss' | 'chokuvchan'; rain?: 0 | 1 | 2 | 3; unit?: 'promille' | 'foiz'; balance?: boolean; compact?: number; q?: 10 | 20 | 40 }

/** Atrofdagi shahar (kontekst) — faqat koʻrinish tanlovlari; maʼlumotning oʻzi keshda, hujjatda emas */
export interface ContextSettings {
  /** markazdan radius, m */
  radius: number;
  /** yer qoplami: oddiy maket yoki sunʼiy yoʻldosh tasviri */
  base: 'maket' | 'sputnik';
  layers: { buildings: boolean; roads: boolean; rail: boolean; water: boolean; green: boolean; trees: boolean; relief: boolean };
  /** kontekst yuklanganmi (sahifa yangilanganda keshdan avtomatik tiklash uchun) */
  loaded: boolean;
  /** atrof chegarasi (ixtiyoriy): berilsa — atrof shu poligon qutisi boʻyicha yuklanadi va unga qirqiladi; radius — qutining yarmi */
  area?: LngLat[] | null;
  /** 11.11: grafika shablonida sunʼiy yoʻldosh qoʻlda yoqilgan (sukut — shablonning och vektor foni); «Asl uslub»da ishlatilmaydi */
  gsSat?: boolean;
}
/** Atrof radiusi chegaralari, m: oddiy (radius tugmalari) va chegara boʻyicha (katta hudud) */
export const CTX_R_MIN = 100, CTX_R_MAX = 6000;

export const DEFAULT_CONTEXT: ContextSettings = {
  radius: 500, base: 'maket', loaded: false,
  layers: { buildings: true, roads: true, rail: true, water: true, green: true, trees: true, relief: true },
};

export interface Project {
  schema: number;
  id: string;
  name: string;
  created: string;
  updated: string;
  /** sahna markazi — barcha mahalliy koordinatalar shundan hisoblanadi */
  origin: LngLat;
  settings: Settings;
  context: ContextSettings;
  site: Site | null;
  buildings: Building[];
  streets: Street[];
  /** 2 — kvartal maydoni qizil chiziq yoyi boʻyicha. Eski loyiha birinchi koʻcha yoki parsel tahririgacha avvalgi hisobda qoladi. */
  streetGeometry?: 2;
  /** Loyiha koʻcha profillari (Koʻchasozda tahrirlangan) — id «u_…» */
  profiles?: Profile[];
  /** Koʻcha kesimlari A–A, B–B … — «Koʻcha profili» varaqlari */
  cuts?: StreetCut[];
  sections?: SiteSection[];
  /** chorraha aylanmalari (31.10) */
  rounds?: Round[];
  zones: ZoneLabel[];
  /** parkovka inshootlari (generator): yer osti, stilobat ichida, yer usti */
  garages: Garage[];
  /** kvartallarni parsellarga boʻlish: block — kvartal zona belgisi id si */
  parcels: Parcel[];
  /** uchastka ichidagi saqlanadigan mavjud (OSM) binolar id lari; qolganlari — buziladi */
  keep: number[];
  /** saqlanadigan binolar markazi (id → [lng, lat]) — atrof boshqa manbadan qayta yuklansa id oʻzgarishi mumkin, shunda markaz boʻyicha qayta topiladi */
  keepAt?: Record<string, LngLat>;
  /** 12.11: daraxtlar inventarizatsiyasi (CSV / GeoJSON / DXF dan) — «Daraxtlar xaritasi» varagʻi (core/trees) */
  /** 23.11: c — toj diametri, m; src — 'reyestr' (Toshkent daraxtlar reyestri, green.tashkent.uz) yoki fayl */
  treeInv?: { at: LngLat; sp?: string; d?: number; h?: number; st?: string; c?: number; src?: 'reyestr'; /** 12.12: chegaradan tashqarida — faqat maket */ atrof?: true }[];
  /** saqlanadigan binolar konturi (id → halqa) — hovli obodonlashtirish va generator ularni toʻsiq deb biladi (sahnasiz ham) */
  keepRings?: Record<string, Ring>;
  /** atrofdagi (OSM) binolar — foydalanuvchi sahnadan olib tashlagan (id lar) */
  removed?: number[];
  /** 02.11: olib tashlangan binolar markazi (id → [lng, lat]) — atrof boshqa manbadan (boshqa id bilan) yuklansa markaz boʻyicha qayta topiladi (keepAt kabi) */
  removedAt?: Record<string, LngLat>;
  /** 01.11: uchastka chetlari (loyiha koʻchasiga tutash boʻlmaganlari) — mavjud koʻcha yoki qoʻshni hudud (79-band, 2-jadval: qoʻshni chegaragacha H × kʏ / 2) */
  siteEdges?: 'kocha' | 'qoshni';
  /** 01.11: atrofdagi (OSM) binolar vazifasi — foydalanuvchi belgilagan (id → turar / noturar); belgilanmaganlari OSM «building» tegi boʻyicha */
  ctxUse?: Record<string, 'turar' | 'noturar'>;
  /** 22.12: uchastka atrofidagi mavjud binolar (60 m gacha) — bino uchi oynali yoki oynasizligi uchun (core/nbrs.ts) */
  nbrs?: Nbr[];
  /** atrofdagi (OSM) yoʻllar — foydalanuvchi olib tashlagan (id lar): sahnada, kvartal chegarasida va chizmada yoʻq */
  removedRoads?: number[];
  /** mavjud (OSM) yoʻllarning nuqta boʻyicha tahriri (31.10): id → qolgan boʻlaklar */
  roadEdits?: { id: number; parts: LngLat[][] }[];
  /** 02.11: mavjud holat va cheklovlar (qabriston, issiqxona, ELU …) — ixtiyoriy, SCHEMA oʻzgarmaydi (core/limits.ts) */
  limits?: Limit[];
  /** qoʻlda belgilangan mavjud xizmat obyektlari */
  pois: ManualPoi[];
  /** saqlangan kamera koʻrinishlari (taqdimot uchun) */
  views: SavedView[];
  /** Varaqlar toʻplami (MR-Varaqlar V2/V3): har varaq — sozlamalar (core/sheet.ts SheetOpts) */
  sheets?: SheetDoc[];
  /** saqlangan varaq uslublari («Mening uslubim») */
  sheetStyles?: { id: string; name: string; opts: Record<string, unknown> }[];
  /** c74: 3D sahna grafika shabloni (core/gstyle; yoʻq — «joriy», hozirgi koʻrinish). Varaqlar va albomda — oʻz sozlamasida */
  gstyle?: string;
  /** Chizmadon albomi (taqdimot va diagramma muharriri): sxema — chizmadon/model.ts, ochilganda tozalanadi */
  chizmadon?: Record<string, unknown>;
  /** 14.11: «chz» — Chizmadonning oʻz loyihasi (alohida kirilgan); Master reja roʻyxatida koʻrinmaydi */
  svc?: 'chz';
  /** fayldan import qilingan qatlamlar tavsifi (binolar, chegaralar, yer, chiziqlar); obyektlar — IndexedDB da (core/userlayers.ts) */
  userLayers?: UserLayerMeta[];
  /** 04.12 (sinov 17-band): uchastka bosh reja zonalarida — qisqa xulosa (core/gpsite); bosh reja qatlamidan hisoblanadi */
  gpSite?: GpSite;
  /** 25.12: foydalanish xaritasida bir marta sanaldi (core/hudud.ts); boshqa qurilmada qayta sanalmasin */
  hududSanaldi?: true;
  /** 09.12 (egasi): eskizlar — bitta uchastkada bir nechta bosh reja varianti (core/eskiz.ts). Faol eskiz maʼlumoti hujjatning oʻzida, qolganlari `data` da */
  eskizlar?: EskizEntry[];
  eskizActive?: string;
  /** asosiy eskiz — loyiha ochilganda shu ochiladi */
  eskizBase?: string;
  /** 08.12: toposyomka (core/topo.ts) — tavsif; nuqtalar IndexedDB da (`putLayerData(doc.id, topo.id, …)`) */
  topo?: TopoMeta;
  /** 09.12: relyef tahriri — maydonchalar (core/pads.ts): poligon + otmetka + qiyalik */
  pads?: Pad[];
}

/** Eskizning oxirgi hisobi (roʻyxat va solishtirish uchun; hisob oʻzi — derive) */
export interface EskizKpi { gfa?: number; umn?: number; pop?: number; fail?: number }
/** data — eskizga xos maydonlar (core/eskiz ESKIZ_KEYS), ochilganda migrate bilan tozalanadi; faol eskizda yoʻq */
export interface EskizEntry { id: string; name: string; created: string; kpi?: EskizKpi; data?: Record<string, unknown> }

/** Varaq: sozlamalar oddiy obyekt sifatida saqlanadi (sxema core/sheet.ts da), yaroqsizlari ochilganda sukut bilan toʻldiriladi */
export interface SheetDoc { id: string; opts: Record<string, unknown> }

/** Toshkent markazi — hudud tanlanmaguncha boshlangʻich nuqta */
export const DEFAULT_ORIGIN: LngLat = [69.2797, 41.3111];

export const DEFAULT_SETTINGS: Settings = {
  norms: 'uz-2023',
  seismic: 8,
  // 04.11 (audit, egasi: «norma boʻyicha»): ShNQ 2.07.01-23, 1-jadval — biznes 40, ekonom 30, munitsipal 20 m²/kishi, ulushlari 15 / 50 / 30 %
  // (maxsus 5 % — ShNQ 2.08.01 boʻyicha, hisobdan chiqarildi): (0,15·40 + 0,5·30 + 0,3·20) / 0,95 ≈ 28 — 68-band oʻrtacha koʻrsatkichi.
  // Pastki chegara — 61-band: kishi boshiga ≥ 16 m² (ShNQ 2.08.01-24, 37-band ham). Avvalgi 18 m² matnda yoʻq edi
  m2PerPerson: 28,
  netToGross: 0.75,
  floorHeight: 3.3,
  aptNet: 65,
  // 05.11 (egasi: «kompaniyalar koʻproq 1 xonali va studiya quradi — oson sotiladi»): yangi loyihalar sukuti kichik kvartiralarga
  // surildi (avval 20/40/30/10). Saqlangan loyihalar oʻz miksini saqlaydi (migratsiya faqat yoʻq yoki buzuq miksni almashtiradi). ANDOZA
  aptMix: [45, 35, 15, 5],
  aptSize: 'M',
  district: '1726',
  comp: { ...COMP_DEFAULT },
  yards: true,
  transit: { cat: null, center: false, relief: true },
};

export function uid(prefix = ''): string {
  const r = (globalThis.crypto && 'randomUUID' in globalThis.crypto)
    ? globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    : Math.random().toString(36).slice(2, 14);
  return prefix + r;
}

export function blankProject(name = 'Yangi loyiha', now = new Date()): Project {
  const t = now.toISOString();
  return {
    schema: SCHEMA, streetGeometry: 2, id: uid('p_'), name, created: t, updated: t,
    origin: [...DEFAULT_ORIGIN] as LngLat,
    settings: { ...DEFAULT_SETTINGS, normV: 1, aptMix: [...DEFAULT_SETTINGS.aptMix], comp: { ...COMP_DEFAULT }, transit: { ...DEFAULT_SETTINGS.transit } },
    context: { ...DEFAULT_CONTEXT, layers: { ...DEFAULT_CONTEXT.layers } },
    site: null, buildings: [], streets: [], zones: [], keep: [], parcels: [], garages: [], pois: [], views: [],
  };
}

/** 08.12 (egasi: TIA rejimi): yangi Master reja loyihasi — iqtisodiy qism sukutda TIA darajasida (eski loyihalarda `mode` yoʻq — «Batafsil»).
 *  `blankProject` oʻzgarmaydi (sinovlar va boshqa xizmatlar undan foydalanadi) */
export function newMrProject(name?: string, now?: Date): Project {
  const p = blankProject(name, now); p.settings.cost = { mode: 'tia' }; return p;
}

const END_KINDS: unknown[] = ['aylana', 'maydon', 'T'];
export class SchemaError extends Error {}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isLL = (v: unknown): v is LngLat => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]) && Math.abs(v[0]) <= 180 && Math.abs(v[1]) <= 90;
const isRing = (v: unknown): v is Ring => Array.isArray(v) && v.length >= 3 && v.every(isLL);

/** Qatlam tavsiflari: yaroqsizlari tashlanadi (obyektlar alohida saqlanadi — tavsif yoʻqolsa, qatlam koʻrinmaydi, xolos) */
function cleanUserLayers(v: unknown): UserLayerMeta[] {
  if (!Array.isArray(v)) return [];
  const str = (x: unknown) => typeof x === 'string' ? x : null, col = (x: unknown, d: number) => isNum(x) && x >= 0 && x <= 0xffffff ? Math.round(x) : d;
  return v.filter((m: any) => m && typeof m.id === 'string' && isULKind(m.kind) && Array.isArray(m.bbox) && m.bbox.length === 4 && m.bbox.every(isNum)).slice(0, 40).map((m: any) => ({
    id: m.id, name: String(m.name ?? 'Qatlam').slice(0, 120), kind: m.kind, file: String(m.file ?? '').slice(0, 200), added: typeof m.added === 'string' ? m.added : new Date().toISOString(),
    count: isNum(m.count) ? m.count : 0, bbox: [m.bbox[0], m.bbox[1], m.bbox[2], m.bbox[3]] as [number, number, number, number],
    visible: m.visible !== false, opacity: isNum(m.opacity) ? Math.max(0, Math.min(1, m.opacity)) : 1,
    catField: str(m.catField), nameField: str(m.nameField), heightField: str(m.heightField), floorsField: str(m.floorsField),
    cats: (Array.isArray(m.cats) ? m.cats : []).filter((c: any) => c && typeof c.v === 'string').slice(0, 40).map((c: any) => ({ v: c.v, label: String(c.label ?? c.v).slice(0, 80), color: col(c.color, 0xd8d3c8), on: c.on !== false, n: isNum(c.n) ? c.n : 0 })),
    colorBy: m.colorBy === 'bir' ? 'bir' : 'toifa', color: col(m.color, 0xf4f2ee), labels: m.labels === true, ...(m.kind === 'nuqta' && isNum(m.radius) && m.radius >= 0 && m.radius <= 5000 ? { radius: m.radius } : {}), ...(m.kind === 'nuqta' && m.pana === true ? { pana: true } : {}),
    ...(() => {
      if (!m.overrides || typeof m.overrides !== 'object') return {};
      const o: Record<string, number> = {};
      for (const [k, v] of Object.entries(m.overrides)) if (/^\d+$/.test(k) && isNum(v) && v >= 0 && v <= 0xffffff) o[k] = Math.round(v as number);
      return Object.keys(o).length ? { overrides: o } : {};
    })(),
  }));
}

/**
 * Tashqaridan kelgan (fayl, IndexedDB) hujjatni tekshiradi va joriy sxemaga keltiradi.
 * Notoʻgʻri hujjat — SchemaError; jim «tuzatish» yoʻq, chunki bu xatoni yashiradi.
 */
export function migrate(raw: unknown): Project {
  if (!raw || typeof raw !== 'object') throw new SchemaError('Hujjat obyekt emas');
  const d = raw as Record<string, unknown>;
  if (!isNum(d.schema)) throw new SchemaError('Sxema versiyasi yoʻq');
  if (d.schema > SCHEMA) throw new SchemaError(`Hujjat yangiroq versiyada (${d.schema}); ilovani yangilang`);
  // 1 → 2: kontekst sozlamalari qoʻshildi (standart qiymatlar bilan); 2 → 3: koʻchalar, zonalar, saqlanadigan binolar
  // kelajakdagi migratsiyalar shu yerda: if (d.schema === 2) { …; d.schema = 3 }
  if (typeof d.id !== 'string' || !d.id) throw new SchemaError('id yoʻq');
  if (typeof d.name !== 'string') throw new SchemaError('name yoʻq');
  if (!isLL(d.origin)) throw new SchemaError('origin notoʻgʻri');
  const s = { ...DEFAULT_SETTINGS, ...(d.settings as object || {}) } as Settings;
  for (const k of ['seismic', 'm2PerPerson', 'netToGross', 'floorHeight', 'aptNet'] as const) if (!isNum(s[k]) || s[k] <= 0) throw new SchemaError(`settings.${k} notoʻgʻri`);
  if (s.m2PerPerson === 18) s.m2PerPerson = DEFAULT_SETTINGS.m2PerPerson;   // 04.11: eski sukut (matnda yoʻq) → 1-jadval oʻrtachasi
  if (s.groundH != null && !(isNum(s.groundH) && s.groundH >= 2.5 && s.groundH <= 8)) delete s.groundH;
  if (!Array.isArray(s.aptMix) || s.aptMix.length !== 4 || !s.aptMix.every(v => isNum(v) && v >= 0) || !s.aptMix.some(v => v > 0)) s.aptMix = [...DEFAULT_SETTINGS.aptMix];
  else s.aptMix = [...s.aptMix] as Settings['aptMix'];
  if (!['S', 'M', 'L'].includes(s.aptSize as string)) s.aptSize = 'M';
  s.comp = { ...COMP_DEFAULT, ...(s.comp && typeof s.comp === 'object' ? s.comp : {}) };
  if (s.comp.regime !== 'orq781' && s.comp.regime !== 'orq1149') s.comp.regime = 'orq781';
  for (const k of ['priceFlat', 'priceHouse', 'priceNonres', 'flatNet', 'avgFlat', 'rentMonths', 'rentRate', 'movingPerHh', 'profitRate'] as const) if (!isNum(s.comp[k]) || s.comp[k] < 0) s.comp[k] = COMP_DEFAULT[k];
  if (typeof s.yards !== 'boolean') s.yards = true;
  if (s.recon !== undefined && typeof s.recon !== 'boolean') delete s.recon;
  if (s.seismicSet !== undefined && s.seismicSet !== true) delete s.seismicSet;
  if (s.seismicPga !== undefined && !(typeof s.seismicPga === 'number' && s.seismicPga > 0 && s.seismicPga <= 2)) delete s.seismicPga;
  if (s.normSet !== undefined && s.normSet !== 'UZ' && s.normSet !== 'intl' && s.normSet !== 'UA') delete s.normSet;
  if (s.normV !== undefined && s.normV !== 1) delete s.normV;
  if (s.concept !== undefined && s.concept !== true) delete s.concept;
  if (s.normOn !== undefined) { const a = Array.isArray(s.normOn) ? [...new Set(s.normOn.filter((x: unknown) => typeof x === 'string' && x.length < 40))].slice(0, 60) : []; if (a.length) s.normOn = a; else delete s.normOn; }
  if (s.siteCond !== undefined) { const c = cleanSiteCond(s.siteCond); if (c) s.siteCond = c; else delete s.siteCond; }
  if (s.stGreen !== undefined && s.stGreen !== true) delete s.stGreen;
  if (s.soil !== undefined && !(typeof s.soil === 'number' && s.soil >= 0.05 && s.soil <= 3)) delete s.soil;
  if (s.play90 !== undefined) { const q = s.play90 as any; if (!q || typeof q !== 'object') delete s.play90; else s.play90 = { ...(q.sport === true ? { sport: true } : {}), ...(q.dust === true ? { dust: true } : {}) }; }
  if (s.construct !== undefined && !CONSTRUCT_SYS.includes(s.construct)) delete s.construct;
  if (s.studio1 !== undefined && typeof s.studio1 !== 'boolean') delete s.studio1;
  if (s.fireLow !== undefined && ![0, 1, 2, 3].includes(s.fireLow)) delete s.fireLow;
  if (s.uaZone !== undefined && !['markaz', 'orta', 'chekka'].includes(s.uaZone)) delete s.uaZone;
  if (s.uaEv !== undefined && !(isNum(s.uaEv) && s.uaEv >= 0 && s.uaEv <= 100000)) delete s.uaEv; else if (s.uaEv !== undefined) s.uaEv = Math.round(s.uaEv);
  if (s.seisPlace !== undefined && (typeof s.seisPlace !== 'string' || s.seisPlace.length > 80)) delete s.seisPlace;
  if (s.grade !== undefined) { const q = s.grade as any, o: GradeSet = {};
    if (q && typeof q === 'object') { if (['loy', 'qum', 'lyoss', 'chokuvchan'].includes(q.soil)) o.soil = q.soil; if ([0, 1, 2, 3].includes(q.rain)) o.rain = q.rain; if (q.unit === 'foiz' || q.unit === 'promille') o.unit = q.unit;
      if (typeof q.balance === 'boolean') o.balance = q.balance; if (isNum(q.compact) && q.compact >= 1 && q.compact <= 1.3) o.compact = Math.round(q.compact * 100) / 100; if ([10, 20, 40].includes(q.q)) o.q = q.q; }
    if (Object.keys(o).length) s.grade = o; else delete s.grade; }
  if (s.cost !== undefined) { const q = s.cost as any, o: CostSet = {}, key = (k: string) => /^[a-z0-9_]{1,40}$/.test(k), sum = (v: unknown): v is number => isNum(v) && v >= 0 && v < 1e13;
    if (q && typeof q === 'object') {
      if (isNum(q.rate) && q.rate > 0 && q.rate < 1e7) { o.rate = q.rate; if (typeof q.rateAt === 'string' && q.rateAt.length <= 10) o.rateAt = q.rateAt; }
      if (isNum(q.region) && q.region >= 0.3 && q.region <= 3 && q.region !== 1) o.region = Math.round(q.region * 100) / 100;
      if (q.piles === true) o.piles = true;
      if (q.prices && typeof q.prices === 'object') { const P: NonNullable<CostSet['prices']> = {};
        for (const [k, v] of Object.entries(q.prices as Record<string, any>).slice(0, 200)) { if (!key(k) || !v || typeof v !== 'object') continue; const e: NonNullable<CostSet['prices']>[string] = {};
          if (v.lo === null || sum(v.lo)) e.lo = v.lo; if (v.hi === null || sum(v.hi)) e.hi = v.hi; if (sum(v.mid)) e.mid = v.mid;
          if (typeof v.src === 'string' && v.src) e.src = v.src.slice(0, 160); if (typeof v.at === 'string' && v.at) e.at = v.at.slice(0, 10);
          if (e.lo != null || e.hi != null || e.mid != null) P[k] = e; }
        if (Object.keys(P).length) o.prices = P; }
      if (q.pct && typeof q.pct === 'object') { const P: NonNullable<CostSet['pct']> = {};
        for (const [k, v] of Object.entries(q.pct as Record<string, any>).slice(0, 40)) { if (!key(k) || !v || typeof v !== 'object') continue; const e: NonNullable<CostSet['pct']>[string] = {};
          if (v.pct === null || (isNum(v.pct) && v.pct >= 0 && v.pct <= 100)) e.pct = v.pct; if (typeof v.on === 'boolean') e.on = v.on;
          if (Object.keys(e).length) P[k] = e; }
        if (Object.keys(P).length) o.pct = P; }
      // 07.12 (sinov S9): 04.12 dan keyin qoʻshilgan sozlamalar ham saqlansin — oldin bu yerda tashlab yuborilardi va loyiha qayta ochilganda
      // uy-joy sinfi, majburiyatlar, tushum/foyda (yer toʻlovi, sotuv foizi, turargoh ulushi, oqim, navbatlar soni) va SWOT yoʻqolardi
      if (['ekonom', 'komfort', 'biznes', 'premium'].includes(q.cls)) o.cls = q.cls;
      if (typeof q.place === 'string' && /^[a-z0-9-]{3,40}$/.test(q.place)) o.place = q.place;   // 07.12: sotuv narxi joyi
      if (q.mode === 'tia' || q.mode === 'batafsil') o.mode = q.mode;   // 08.12: ekonomika darajasi
      if (q.payer && typeof q.payer === 'object') { const P: NonNullable<CostSet['payer']> = {}; for (const k of ['maktab', 'mtm', 'poliklinika'] as const) if (q.payer[k] === 'byudjet') P[k] = 'byudjet'; if (Object.keys(P).length) o.payer = P; }
      if (q.feas && typeof q.feas === 'object') { const f = q.feas, F: NonNullable<CostSet['feas']> = {}, pc = (v: unknown): v is number => isNum(v) && v >= 0 && v <= 100;
        for (const k of ['saleRes', 'saleCom', 'salePark', 'land'] as const) if (sum(f[k])) F[k] = f[k];
        for (const k of ['salesPct', 'parkSold', 'tax', 'target'] as const) if (pc(f[k])) F[k] = f[k];
        if (f.flow && typeof f.flow === 'object') { const w = f.flow, W: NonNullable<NonNullable<CostSet['feas']>['flow']> = {};
          if (isNum(w.build) && w.build >= 1 && w.build <= 10) W.build = Math.round(w.build); if (isNum(w.step) && w.step >= 0 && w.step <= 20) W.step = Math.round(w.step);
          if (isNum(w.sell) && w.sell >= 1 && w.sell <= 15) W.sell = Math.round(w.sell); if (w.escrow === true) W.escrow = true;
          if (pc(w.debt)) W.debt = w.debt; if (isNum(w.rate) && w.rate >= 0 && w.rate <= 200) W.rate = w.rate; if (isNum(w.phases) && w.phases >= 1 && w.phases <= 5) W.phases = Math.round(w.phases);
          if (Object.keys(W).length) F.flow = W; }
        if (Object.keys(F).length) o.feas = F; }
      if (q.swot && typeof q.swot === 'object') { const w = q.swot, W: NonNullable<CostSet['swot']> = {};
        if (Array.isArray(w.off)) { const off = w.off.filter((x: unknown) => typeof x === 'string' && x.length <= 80).slice(0, 100); if (off.length) W.off = off; }
        if (Array.isArray(w.add)) { const add = w.add.filter((x: any) => x && ['S', 'W', 'O', 'T'].includes(x.q) && typeof x.t === 'string').slice(0, 20).map((x: any) => ({ q: x.q, t: String(x.t).slice(0, 300) })); if (add.length) W.add = add; }
        if (Object.keys(W).length) o.swot = W; } }
    if (Object.keys(o).length) s.cost = o; else delete s.cost; }
  { const t = (s.transit && typeof s.transit === 'object' ? s.transit : {}) as Partial<Settings['transit']>;
    s.transit = { cat: ['engyirik', 'yirik', 'katta', 'orta', 'kichik'].includes(t.cat as string) ? t.cat! : null, center: t.center === true, relief: t.relief !== false }; }
  if (typeof s.district !== 'string' || !/^\d{4,10}$/.test(s.district)) s.district = DEFAULT_SETTINGS.district;
  const cx = (d.context && typeof d.context === 'object' ? d.context : {}) as Partial<ContextSettings>;
  const context: ContextSettings = {
    radius: isNum(cx.radius) && cx.radius >= CTX_R_MIN && cx.radius <= CTX_R_MAX ? cx.radius : DEFAULT_CONTEXT.radius,
    base: cx.base === 'sputnik' ? 'sputnik' : 'maket',
    loaded: cx.loaded === true,
    layers: { ...DEFAULT_CONTEXT.layers, ...(cx.layers || {}) },
    ...(Array.isArray(cx.area) && isRing(cx.area) ? { area: cx.area.map(p => [p[0], p[1]] as LngLat) } : {}),
    ...(cx.gsSat === true ? { gsSat: true } : {}),
  };
  let site: Site | null = null;
  if (d.site != null) {
    const r = (d.site as Site).rings;
    if (!Array.isArray(r) || !r.length || !r.every(isRing)) throw new SchemaError('site.rings notoʻgʻri');
    site = { rings: r.map(x => x.map(p => [p[0], p[1]] as LngLat)) };
  }
  const bl = Array.isArray(d.buildings) ? d.buildings : [];
  const buildings: Building[] = bl.map((b: any, i: number) => {
    if (!b || typeof b.id !== 'string' || !isRing(b.footprint) || !isNum(b.floors) || b.floors < 1) throw new SchemaError(`buildings[${i}] notoʻgʻri`);
    return { id: b.id, footprint: b.footprint.map((p: LngLat) => [p[0], p[1]] as LngLat), floors: Math.round(b.floors), nonRes: isNum(b.nonRes) ? Math.max(0, Math.min(b.floors, Math.round(b.nonRes))) : 0, use: isUse(b.use) ? b.use : 'turar', ...(b.gen && typeof b.gen.grp === 'string' ? { gen: { grp: b.gen.grp, kind: String(b.gen.kind), ...(Array.isArray(b.gen.blind) && b.gen.blind.every(isNum) ? { blind: b.gen.blind.map((x: number) => Math.round(x)) } : {}), ...(b.gen.edited === true ? { edited: true as const } : {}), ...(Array.isArray(b.gen.plot) && b.gen.plot.length >= 3 && b.gen.plot.every((q: any) => Array.isArray(q) && isNum(q[0]) && isNum(q[1])) ? { plot: b.gen.plot.map((q: LngLat) => [q[0], q[1]] as LngLat) } : {}) } } : {}), ...(isNum(b.z0) && b.z0 > 0 ? { z0: b.z0 } : {}), ...(b.ends && typeof b.ends === 'object' && Object.values(b.ends).some(isEndSet) ? { ends: Object.fromEntries(Object.entries(b.ends).filter(([k, v]) => /^\d+$/.test(k) && isEndSet(v))) as Building['ends'] } : {}), ...(isEndLook(b.endLook) ? { endLook: b.endLook } : {}), ...(isMat(b.mat) ? { mat: b.mat } : {}), ...(isHexCol(b.col) ? { col: b.col.toLowerCase() } : {}), ...(isAcp(b.acp) ? { acp: b.acp } : {}), ...(isMatBase(b.base) ? { base: { mat: b.base.mat, ...(b.base.f !== undefined ? { f: Math.round(b.base.f) } : {}) } } : {}), ...((() => { if (!isRoof(b.roof) && !isRoofUse(b.roofUse)) return {}; const sh = isRoof(b.roof) ? shapeOf(b.roof) : 'tekis', u = packRoofUse(isRoofUse(b.roofUse) ? normRoofUse(b.roofUse, sh === 'tekis') : roofUseOf({ roof: isRoof(b.roof) ? b.roof : undefined })); return { ...(isRoof(b.roof) ? { roof: sh as Roof } : {}), ...(u ? { roofUse: u } : {}) }; })()), ...(Array.isArray(b.tiers) ? { tiers: b.tiers.filter((t: any) => t && isNum(t.from) && isNum(t.inset) && t.inset !== 0 && Math.abs(t.inset) <= 12).map((t: any) => ({ from: Math.round(t.from), inset: t.inset, ...(isNum(t.edge) ? { edge: Math.round(t.edge) } : {}), ...(t.chain === true ? { chain: true } : {}), ...(Array.isArray(t.ex) && t.ex.length && t.ex.every(isNum) ? { ex: t.ex.map((k: number) => Math.round(k)) } : {}) })) } : {}), ...(isNum(b.roofF) && b.roofF >= 0 && b.roofF <= 2 ? { roofF: Math.round(b.roofF) } : {}), ...(b.roofWin === 'dormer' ? { roofWin: 'dormer' as const } : {}), ...(b.mStyle === 'zamonaviy' ? { mStyle: 'zamonaviy' as const } : {}), ...(isNum(b.eave) && b.eave > 0 && b.eave <= 1.2 ? { eave: Math.round(b.eave * 10) / 10 } : {}), ...(isMatBase(b.topMat) ? { topMat: { mat: b.topMat.mat, ...(b.topMat.f !== undefined ? { f: Math.round(b.topMat.f) } : {}) } } : {}), ...(isSlant(b.slant) ? { slant: { lo: Math.round(b.slant.lo), edge: typeof b.slant.edge === 'string' ? b.slant.edge : Math.round(b.slant.edge), mode: b.slant.mode, ...(b.slant.corner === true ? { corner: true } : {}) } } : {}), ...(isNum(b.parapet) && b.parapet > 0 && b.parapet <= 3 ? { parapet: b.parapet } : {}), ...(isRail(b.rail) ? { rail: { t: b.rail.t, h: Math.round(b.rail.h * 100) / 100 } } : {}), ...(['avto', 'gorizontal', 'vertikal', 'panjara'].includes(b.shade) ? { shade: b.shade } : {}), ...(isWin(b.win) ? { win: b.win } : {}), ...(isWinPat(b.winPat) && b.winPat !== 'qator' ? { winPat: b.winPat } : {}), ...(isBalPat(b.balPat) && b.balPat !== 'har2' ? { balPat: b.balPat } : {}), ...(isBal(b.bal) && b.bal !== 'yoq' ? { bal: b.bal } : {}), ...((() => { const pe = cleanPlanEdit(b.planEdit); return pe ? { planEdit: pe } : {}; })()), ...((() => { const he = b.house; if (!he || typeof he !== 'object') return {}; const o: HouseEdit = {}; if (he.mirror === true) o.mirror = true; if (isNum(he.m) && he.m >= 2.5 && he.m <= 12) o.m = he.m; if (he.two === false || he.two === true) o.two = he.two; return Object.keys(o).length ? { house: o } : {}; })()), ...(b.mtm === true ? { mtm: true as const } : {}), ...(b.ground === 'yarim' || b.ground === 'yordamchi' ? { ground: b.ground as 'yarim' | 'yordamchi' } : {}), ...(b.joint === true ? { joint: true as const } : {}), ...(['old', 'hovli', 'yoq'].includes(b.ayvon) ? { ayvon: b.ayvon } : {}), ...(b.antresol === true || b.antresol === false ? { antresol: b.antresol as boolean } : {}), ...(isNum(b.gh) && b.gh >= 2.5 && b.gh <= 8 ? { gh: b.gh } : {}), ...(isNum(b.stage) && b.stage >= 2 && b.stage <= 5 ? { stage: Math.round(b.stage) } : {}), ...(isNum(b.hall) && b.hall >= 3 && b.hall <= 40 ? { hall: b.hall } : {}), ...((() => { const ds = Array.isArray(b.docks) ? b.docks.filter((d: any) => d && isNum(d.edge) && isNum(d.n) && d.n > 0 && d.edge >= 0 && d.edge < b.footprint.length).map((d: any) => ({ edge: Math.round(d.edge), n: Math.min(200, Math.round(d.n)) })) : []; return ds.length ? { docks: ds } : {}; })()), ...((() => { const bk = b.bk ? bkTozala(b.bk, b.footprint.length) : null; return bk ? { bk } : {}; })()) };
  });
  const isLine = (v: unknown): v is LngLat[] => Array.isArray(v) && v.length >= 2 && v.every(isLL);
  const streets: Street[] = (Array.isArray(d.streets) ? d.streets : []).map((x: any, i: number) => {
    if (!x || typeof x.id !== 'string' || !isLine(x.axis)) throw new SchemaError(`streets[${i}] notoʻgʻri`);
    return { id: x.id, axis: x.axis.map((p: LngLat) => [p[0], p[1]] as LngLat), profile: typeof x.profile === 'string' ? x.profile : 'mahalla-15', ...(isNum(x.osm) ? { osm: x.osm } : {}), ...(x.gen === 'grid' ? { gen: 'grid' as const } : {}), ...(x.ends && typeof x.ends === 'object' && (END_KINDS.includes(x.ends.a) || END_KINDS.includes(x.ends.b)) ? { ends: { ...(END_KINDS.includes(x.ends.a) ? { a: x.ends.a } : {}), ...(END_KINDS.includes(x.ends.b) ? { b: x.ends.b } : {}) } } : {}) };
  });
  const ll = (v: any): v is [number, number] => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]);
  const sections: SiteSection[] = (Array.isArray(d.sections) ? d.sections : []).filter((c: any) => c && typeof c.id === 'string' && ll(c.a) && ll(c.b) && typeof c.label === 'string').map((c: any) => ({ id: c.id, a: [c.a[0], c.a[1]], b: [c.b[0], c.b[1]], label: c.label.slice(0, 2), look: c.look === -1 ? -1 : 1, depth: isNum(c.depth) ? Math.max(10, Math.min(1000, c.depth)) : 200 }));
  const cuts: StreetCut[] = (Array.isArray(d.cuts) ? d.cuts : []).filter((c: any) => c && typeof c.id === 'string' && typeof c.street === 'string' && isNum(c.t) && typeof c.label === 'string').map((c: any) => ({ id: c.id, street: c.street, t: Math.max(0, c.t), label: c.label.slice(0, 2) }));
  const profiles: Profile[] = (Array.isArray(d.profiles) ? d.profiles : []).map(cleanProfile).filter((p: Profile | null): p is Profile => !!p);
  const treeInv = (Array.isArray(d.treeInv) ? d.treeInv : []).filter((t: any) => t && isLL(t.at)).slice(0, 50000).map((t: any) => ({ at: [t.at[0], t.at[1]] as LngLat, ...(typeof t.sp === 'string' ? { sp: t.sp.slice(0, 60) } : {}), ...(isNum(t.d) ? { d: t.d } : {}), ...(isNum(t.h) ? { h: t.h } : {}), ...(typeof t.st === 'string' ? { st: t.st.slice(0, 40) } : {}), ...(isNum(t.c) ? { c: t.c } : {}), ...(t.src === 'reyestr' ? { src: 'reyestr' as const } : {}), ...(t.atrof === true ? { atrof: true as const } : {}) }));
  const rounds: Round[] = (Array.isArray(d.rounds) ? d.rounds : []).filter((r: any) => r && typeof r.id === 'string' && isLL(r.at) && isNum(r.r) && r.r >= 8 && r.r <= 40).map((r: any) => ({ id: r.id, at: [r.at[0], r.at[1]] as LngLat, r: r.r, ...(r.network === 1 ? { network: 1 as const } : {}),
    ...(['auto', 'through', 'turn', 'around'].includes(r.transit) ? { transit: r.transit as RoundTransit } : {}), ...(r.kind === 'mini' || r.kind === 'kichik' || r.kind === 'katta' ? { kind: r.kind as RoundKind } : {}) }));
  const zones: ZoneLabel[] = (Array.isArray(d.zones) ? d.zones : []).filter((z: any) => z && typeof z.id === 'string' && isLL(z.at)).map((z: any) => ({ id: z.id, at: [z.at[0], z.at[1]] as LngLat, use: isUse(z.use) ? z.use : 'turar', ...(typeof z.sub === 'string' && /^[a-z_]{1,20}$/.test(z.sub) ? { sub: z.sub } : {}), ...(z.gen && typeof z.gen === 'object' ? { gen: z.gen } : {}) }));
  const keep: number[] = (Array.isArray(d.keep) ? d.keep : []).filter(isNum);
  const keepAt: Record<string, LngLat> = {}; if (d.keepAt && typeof d.keepAt === 'object') for (const [k, v] of Object.entries(d.keepAt)) if (isLL(v)) keepAt[k] = [(v as LngLat)[0], (v as LngLat)[1]];
  const keepRings: Record<string, Ring> = {}; if (d.keepRings && typeof d.keepRings === 'object') for (const [k, v] of Object.entries(d.keepRings)) if (isRing(v)) keepRings[k] = (v as LngLat[]).map(p => [p[0], p[1]] as LngLat);
  const removed: number[] = (Array.isArray(d.removed) ? d.removed : []).filter(isNum);
  const removedAt: Record<string, LngLat> = {}; if (d.removedAt && typeof d.removedAt === 'object') for (const [k, v] of Object.entries(d.removedAt)) if (isLL(v) && removed.includes(Number(k))) removedAt[k] = [(v as LngLat)[0], (v as LngLat)[1]];
  const siteEdges = d.siteEdges === 'qoshni' || d.siteEdges === 'kocha' ? d.siteEdges as 'kocha' | 'qoshni' : undefined;
  const ctxUse: Record<string, 'turar' | 'noturar'> = {}; if (d.ctxUse && typeof d.ctxUse === 'object') for (const [k, v] of Object.entries(d.ctxUse)) if (v === 'turar' || v === 'noturar') ctxUse[k] = v;
  const removedRoads: number[] = (Array.isArray(d.removedRoads) ? d.removedRoads : []).filter(isNum);
  const limits: Limit[] = (Array.isArray(d.limits) ? d.limits : []).map(cleanLimit).filter((x: Limit | null): x is Limit => !!x);
  const roadEdits = (Array.isArray(d.roadEdits) ? d.roadEdits : []).filter((e: any) => e && isNum(e.id) && Array.isArray(e.parts)).map((e: any) => ({ id: e.id as number, parts: (e.parts as any[]).filter(p => Array.isArray(p) && p.length >= 2 && p.every(isLL)).map((p: any[]) => p.map(q => [q[0], q[1]] as LngLat)) }));
  const garages: Garage[] = (Array.isArray(d.garages) ? d.garages : []).filter((x: any) => x && typeof x.id === 'string' && typeof x.grp === 'string' && isRing(x.ring) && isNum(x.spaces))
    .map((x: any) => ({ id: x.id, grp: x.grp, kind: (['yer_osti', 'stilobat', 'yer_usti', 'kop_qavatli'].includes(x.kind) ? x.kind : 'yer_osti'), ring: x.ring.map((p: LngLat) => [p[0], p[1]] as LngLat), levels: isNum(x.levels) ? x.levels : 1, spaces: Math.max(0, Math.round(x.spaces)),
      ...(isNum(x.need) ? { need: Math.max(0, Math.round(x.need)) } : {}), ...(['p90', 'p60', 'p45', 'par'].includes(x.module) ? { module: x.module } : {}),
      ...(Array.isArray(x.stalls) && x.stalls.every(isRing) ? { stalls: x.stalls.map((r: LngLat[]) => r.map(p => [p[0], p[1]] as LngLat)) } : {}),
      ...(Array.isArray(x.aisles) && x.aisles.every(isRing) ? { aisles: x.aisles.map((r: LngLat[]) => r.map(p => [p[0], p[1]] as LngLat)) } : {}),
      ...(Array.isArray(x.ramps) && x.ramps.every(isRing) ? { ramps: x.ramps.map((r: LngLat[]) => r.map(p => [p[0], p[1]] as LngLat)) } : {}),
      ...(Array.isArray(x.cores) && x.cores.every(isRing) ? { cores: x.cores.map((r: LngLat[]) => r.map(p => [p[0], p[1]] as LngLat)) } : {}),
      ...(Array.isArray(x.cols) && x.cols.every(isRing) ? { cols: x.cols.map((r: LngLat[]) => r.map(p => [p[0], p[1]] as LngLat)) } : {}),
      ...(Array.isArray(x.entries) ? { entries: x.entries.filter((e: any) => e && isLL(e.at) && (e.kind === 'rampa' || e.kind === 'shaxta')).map((e: any) => ({ at: [e.at[0], e.at[1]] as LngLat, kind: e.kind, ...(isNum(e.dir) ? { dir: e.dir } : {}), ...(e.edge === true ? { edge: true as const } : {}) })) } : {}),
      ...(Array.isArray(x.perFloor) && x.perFloor.every(isNum) ? { perFloor: x.perFloor.map((v: number) => Math.max(0, Math.round(v))) } : {}),
      // 22.12: ochiq joylarning orolchalari, daraxtlari, qoplamasi, nogironlar joylari va kirish yoʻli ham saqlanadi (avval qayta ochilganda yoʻqolardi)
      ...(Array.isArray(x.islands) && x.islands.every(isRing) ? { islands: x.islands.map((r: LngLat[]) => r.map(p => [p[0], p[1]] as LngLat)) } : {}),
      ...(Array.isArray(x.trees) && x.trees.every(isLL) ? { trees: x.trees.map((p: LngLat) => [p[0], p[1]] as LngLat) } : {}),
      ...(['asfalt', 'beton', 'gazon'].includes(x.cover) ? { cover: x.cover } : {}), ...(Array.isArray(x.acc) && x.acc.every(isNum) ? { acc: [...x.acc] } : {}), ...(Array.isArray(x.drive) && x.drive.every(isNum) ? { drive: [...x.drive] } : {}),
      ...(Array.isArray(x.sweeps) && x.sweeps.every((r: any) => Array.isArray(r) && r.length >= 2 && r.every(isLL)) ? { sweeps: x.sweeps.map((r: LngLat[]) => r.map(p => [p[0], p[1]] as LngLat)) } : {}),
      ...(x.truck === true ? { truck: true as const } : {}), ...(Array.isArray(x.spur) && x.spur.length >= 2 && x.spur.every(isLL) ? { spur: x.spur.map((p: LngLat) => [p[0], p[1]] as LngLat) } : {}) }));
  const parcels: Parcel[] = (Array.isArray(d.parcels) ? d.parcels : []).filter((x: any) => x && typeof x.id === 'string' && typeof x.block === 'string' && Array.isArray(x.rings) && x.rings.length && x.rings.every(isRing))
    .map((x: any) => ({ id: x.id, block: x.block, rings: x.rings.map((r: LngLat[]) => r.map(p => [p[0], p[1]] as LngLat)), use: isUse(x.use) ? x.use : 'turar', ...(x.gen && typeof x.gen === 'object' && !Array.isArray(x.gen) ? { gen: { ...x.gen } } : {}) }));
  const PK = ['mtm', 'maktab', 'poliklinika', 'dorixona', 'savdo', 'sport', 'mahalla', 'bekat', 'metro'];
  const pois: ManualPoi[] = (Array.isArray(d.pois) ? d.pois : []).filter((x: any) => x && typeof x.id === 'string' && PK.includes(x.kind) && isLL(x.at))
    .map((x: any) => ({ id: x.id, kind: x.kind, at: [x.at[0], x.at[1]] as LngLat, ...(typeof x.name === 'string' && x.name ? { name: x.name.slice(0, 120) } : {}) }));
  const v3 = (v: unknown): v is [number, number, number] => Array.isArray(v) && v.length === 3 && v.every(isNum);
  const views: SavedView[] = (Array.isArray(d.views) ? d.views : []).filter((x: any) => x && typeof x.id === 'string' && v3(x.pos) && v3(x.target) && ['plan', 'axo', 'persp'].includes(x.mode))
    .map((x: any) => ({ id: x.id, name: String(x.name ?? 'Koʻrinish').slice(0, 60), mode: x.mode, pos: [...x.pos] as [number, number, number], target: [...x.target] as [number, number, number], zoom: isNum(x.zoom) && x.zoom > 0 ? x.zoom : 1, lens: isNum(x.lens) && x.lens >= 10 && x.lens <= 200 ? x.lens : 35, twoPoint: x.twoPoint === true, frame: typeof x.frame === 'string' ? x.frame : 'erkin', ...(isNum(x.half) && x.half > 0 ? { half: x.half } : {}) }));
  return {
    schema: SCHEMA, id: d.id, name: d.name, ...(d.streetGeometry === 2 ? { streetGeometry: 2 as const } : {}),
    created: typeof d.created === 'string' ? d.created : new Date().toISOString(),
    updated: typeof d.updated === 'string' ? d.updated : new Date().toISOString(),
    origin: [d.origin[0], d.origin[1]], settings: s, context, site, buildings, streets, ...(profiles.length ? { profiles } : {}), ...(cuts.length ? { cuts } : {}), ...(sections.length ? { sections } : {}), ...(treeInv.length ? { treeInv } : {}), ...(rounds.length ? { rounds } : {}), zones, keep, ...(Object.keys(keepAt).length ? { keepAt } : {}), ...(Object.keys(keepRings).length ? { keepRings } : {}), parcels, garages, pois, views, ...(removed.length ? { removed } : {}), ...(Object.keys(removedAt).length ? { removedAt } : {}), ...(siteEdges ? { siteEdges } : {}), ...(Object.keys(ctxUse).length ? { ctxUse } : {}), ...(removedRoads.length ? { removedRoads } : {}), ...(roadEdits.length ? { roadEdits } : {}), ...(limits.length ? { limits } : {}),
    ...(() => { const sh = (Array.isArray(d.sheets) ? d.sheets : []).filter((x: any) => x && typeof x.id === 'string' && x.opts && typeof x.opts === 'object').slice(0, 60).map((x: any) => ({ id: x.id, opts: JSON.parse(JSON.stringify(x.opts)) })); return sh.length ? { sheets: sh } : {}; })(),
    ...(isGStyle(d.gstyle) && d.gstyle !== 'joriy' ? { gstyle: d.gstyle } : {}),
    ...(d.chizmadon && typeof d.chizmadon === 'object' && !Array.isArray(d.chizmadon) ? { chizmadon: JSON.parse(JSON.stringify(d.chizmadon)) } : {}),
    ...(d.svc === 'chz' ? { svc: 'chz' as const } : {}),
    ...(() => { const ul = cleanUserLayers(d.userLayers); return ul.length ? { userLayers: ul } : {}; })(),
    ...(() => { const g = cleanGpSite(d.gpSite); return g ? { gpSite: g } : {}; })(),
    ...(d.hududSanaldi === true ? { hududSanaldi: true as const } : {}),
    ...(() => { const n = cleanNbrs(d.nbrs); return n.length ? { nbrs: n } : {}; })(),
    ...cleanEskizlar(d),
    ...(() => { const t = cleanTopo(d.topo); return t ? { topo: t } : {}; })(),
    ...(() => { const p = cleanPads(d.pads); return p ? { pads: p } : {}; })(),
    ...(() => { const st = (Array.isArray(d.sheetStyles) ? d.sheetStyles : []).filter((x: any) => x && typeof x.id === 'string' && typeof x.name === 'string' && x.opts && typeof x.opts === 'object').slice(0, 30).map((x: any) => ({ id: x.id, name: x.name.slice(0, 60), opts: JSON.parse(JSON.stringify(x.opts)) })); return st.length ? { sheetStyles: st } : {}; })(),
  };
}

const PART_KINDS = new Set<PartKind>(['trotuar', 'yashil', 'velo', 'parkovka', 'qatnov', 'ajratuvchi', 'avtobus', 'tramvay']);
const PCATS = new Set<Cat>(['mahalliy', 'tuman-magistral', 'shahar-magistral-3', 'otish', 'piyoda']);
/** Loyiha profili (Koʻchasozdan): notoʻgʻrisi tashlanadi */
export function cleanProfile(x: any): Profile | null {
  if (!x || typeof x.id !== 'string' || typeof x.name !== 'string' || !PCATS.has(x.cat) || !Array.isArray(x.parts)) return null;
  const parts: Part[] = x.parts.filter((q: any) => q && PART_KINDS.has(q.k) && typeof q.w === 'number' && q.w > 0 && q.w < 200)
    .map((q: any) => (typeof q.lanes === 'number' && q.lanes >= 1 ? { k: q.k, w: q.w, lanes: Math.round(q.lanes) } : { k: q.k, w: q.w }));
  if (!parts.length) return null;
  const p: Profile = { id: x.id, name: x.name.slice(0, 120), note: typeof x.note === 'string' ? x.note.slice(0, 200) : '', cat: x.cat, parts };
  const k = x.ks;
  if (k && Array.isArray(k.els) && k.els.every((e: any) => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'number'))
    p.ks = { els: k.els.map((e: any) => [e[0], e[1], e[2] && typeof e[2] === 'object' ? Object.fromEntries(Object.entries(e[2]).filter(([, v]) => typeof v === 'boolean')) as Record<string, boolean> : {}]), ...(typeof k.sk === 'string' ? { sk: k.sk } : {}), ...(typeof k.uk === 'string' ? { uk: k.uk } : {}) };
  return p;
}

/** 09.12: eskizlar roʻyxati — tuzilma tekshiruvi (data ichi eskiz ochilganda migrate bilan tozalanadi). Buzuq boʻlsa — eskizlarsiz */
function cleanEskizlar(d: Record<string, unknown>): Pick<Project, 'eskizlar' | 'eskizActive' | 'eskizBase'> {
  if (!Array.isArray(d.eskizlar) || typeof d.eskizActive !== 'string') return {};
  const num = (v: unknown) => (isNum(v) && Math.abs(v) < 1e12 ? v : undefined);
  const seen = new Set<string>();
  const L: EskizEntry[] = d.eskizlar.filter((e: any) => e && typeof e.id === 'string' && /^[\w-]{1,40}$/.test(e.id) && !seen.has(e.id) && seen.add(e.id)).slice(0, 10).map((e: any) => {
    const k = e.kpi && typeof e.kpi === 'object' ? { gfa: num(e.kpi.gfa), umn: num(e.kpi.umn), pop: num(e.kpi.pop), fail: num(e.kpi.fail) } : null;
    const kpi = k ? Object.fromEntries(Object.entries(k).filter(([, v]) => v !== undefined)) as EskizKpi : null;
    return { id: e.id, name: typeof e.name === 'string' && e.name.trim() ? e.name.slice(0, 60) : 'Eskiz', created: typeof e.created === 'string' ? e.created : '',
      ...(kpi && Object.keys(kpi).length ? { kpi } : {}),
      ...(e.id !== d.eskizActive && e.data && typeof e.data === 'object' && !Array.isArray(e.data) ? { data: JSON.parse(JSON.stringify(e.data)) } : {}) };
  });
  if (L.length < 2 || !L.some(e => e.id === d.eskizActive)) return {};
  const base = typeof d.eskizBase === 'string' && L.some(e => e.id === d.eskizBase) ? d.eskizBase : d.eskizActive as string;
  return { eskizlar: L, eskizActive: d.eskizActive as string, eskizBase: base };
}
