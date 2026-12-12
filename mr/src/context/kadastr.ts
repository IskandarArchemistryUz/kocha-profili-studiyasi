/**
 * Yer uchastkalari (kadastr) — Kadastr agentligining Milliy geoaxborot portali (open.ngis.uz), 09.12.2026.
 * Egasi (08.12): «bizga egasi maʼlumoti umuman kerak emas, oladiganimiz yer toifasi, turar noturar va chegaralar».
 *
 * Manba: ArcGIS Server `db.ngis.uz`, ochiq `UZKAD` papkasi — ikki qatlam (MapServer/0, koʻpburchak):
 *   TURAR_UZKAD_DB16 — asosan yakka tartibdagi uy uchastkalari; NOTURAR_UZKAD_DB16 — qolganlari (koʻp kvartirali uy yeri ham shu yerda boʻlishi mumkin).
 * Soʻrov: `query?geometry=w,s,e,n&inSR=4326&outSR=4326&f=geojson`, ≤ 2000 obyekt / soʻrov, CORS ochiq (08.12, `archemistry.uz` dan tekshirilgan).
 * Faqat kerakli maydonlar soʻraladi (`OUT_FIELDS`): turi, yer toifasi va turi (tavsifi bilan), tuman, mahalla. Kadastr raqami va ichki ID lar olinmaydi
 * (`id` — faqat sahifalashda takrorni olib tashlash uchun, saqlanmaydi). Maydon (m²) — geometriyadan.
 *
 * Shartlar (portal ofertasi, 08.12): joylashuv va foydalanish maqsadi — ochiq maʼlumot, ilovalarda ishlatish mumkin; ommaviy elektron yuklab olish — pullik,
 * doimiy foydalanish — shartnoma bilan. Shuning uchun Lab hech narsani serverda saqlamaydi: faqat loyiha atrofi, foydalanuvchi brauzeridan jonli soʻraladi.
 * Interfeysda: «maʼlumot uchun, rasmiy koʻchirma emas».
 */
import type { LngLat } from '../core/doc';
import type { ULFeature, ULCat, UserLayerMeta, Props } from '../core/userlayers';
import { categoriesOf } from '../core/userlayers';
import { frame, area } from '../core/geo';
import type { BBox } from './osm';

export const KADASTR_API = 'https://db.ngis.uz/db/rest/services/UZKAD';
export const KADASTR_SITE = 'open.ngis.uz';
/** 12.12 (egasi: «hammasini nazarda tutdim»): UZKAD dagi barcha 9 qatlam. Maydonlar hammasida bir xil (27 ta; shaxsga oid maydon yoʻq — 12.12 tekshiruvi).
 *  TURAR/NOTURAR — faqat MapServer orqali soʻraladi (FeatureServer «Query with count request failed»), MAHALLA — faqat FeatureServer (MapServer «not supported»).
 *  Qolgan qatlamlarda turi — qatlam nomidan (`KD_LAYER_TURI`). FOREST va MUHOFAZA Toshkentda boʻsh, viloyatlar uchun qoldirildi. */
export const KADASTR_SERVICES = ['TURAR_UZKAD_DB16', 'NOTURAR_UZKAD_DB16', 'MAHALLA_UZKAD_DB16', 'AGR_ONLY_UZKAD_DB16', 'WATER_UZKAD_DB16', 'AVTOYUL_UZKAD_DB16', 'FOREST_UZKAD_DB16', 'MUHOFAZA_UZKAD_DB16', 'DZY_UZKAD_DB16'] as const;
export type KdService = typeof KADASTR_SERVICES[number];
/** qatlam qisqa nomi: `NOTURAR_UZKAD_DB16` → `NOTURAR` */
export type KdSrc = string;
export const kdSrc = (svc: string): KdSrc => svc.replace(/_UZKAD_DB\d+$/, '');
const kdServer = (svc: string): string => (kdSrc(svc) === 'MAHALLA' ? 'FeatureServer' : 'MapServer');
export const KD_PAGE = 2000, KD_MAX_PAGES = 8;
const OUT_FIELDS = ['id', 'property_kind', 'land_fund_category_description', 'land_fund_type_description', 'district_name', 'mahalla_name'];

/** `bb` — [janub, gʻarb, shimol, sharq] */
export function kadastrUrl(svc: KdService, bb: BBox, offset = 0): string {
  const q = new URLSearchParams({ geometry: [bb[1], bb[0], bb[3], bb[2]].map(v => v.toFixed(6)).join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326',
    spatialRel: 'esriSpatialRelIntersects', outFields: OUT_FIELDS.join(','), returnGeometry: 'true', orderByFields: 'id', resultOffset: String(offset), resultRecordCount: String(KD_PAGE), f: 'geojson' });
  return `${KADASTR_API}/${svc}/${kdServer(svc)}/0/query?${q}`;
}

/* ---------- turar / noturar ---------- */
export const KD_YAKKA = 'Yakka tartibdagi uy', KD_KOP = 'Koʻp kvartirali uy', KD_NOTURAR = 'Noturar', KD_YER = 'Yer uchastkasi (binosiz)';
/** Turi ranglari — «Rang: turar / noturar» rejimi */
export const KD_MAHALLA = 'Mahalla yeri', KD_QX = 'Qishloq xoʻjaligi yeri', KD_SUV = 'Suv fondi yeri', KD_AVTOYUL = 'Avtomobil yoʻli', KD_ORMON = 'Oʻrmon fondi yeri', KD_MUHOFAZA = 'Muhofaza hududi', KD_DZY = 'DZY yeri';
/** turar/noturar dan tashqari qatlamlar — turi qatlamning oʻzidan */
export const KD_LAYER_TURI: Record<string, string> = { MAHALLA: KD_MAHALLA, AGR_ONLY: KD_QX, WATER: KD_SUV, AVTOYUL: KD_AVTOYUL, FOREST: KD_ORMON, MUHOFAZA: KD_MUHOFAZA, DZY: KD_DZY };
export const KD_TURI_COLORS: Record<string, number> = { [KD_YAKKA]: 0xE9A23B, [KD_KOP]: 0xD4623A, [KD_NOTURAR]: 0x5B7DB1, [KD_YER]: 0x9DB36B,
  [KD_MAHALLA]: 0xB98AC9, [KD_QX]: 0xC8B45A, [KD_SUV]: 0x4FA3D1, [KD_AVTOYUL]: 0x8A8A8A, [KD_ORMON]: 0x3F8A4F, [KD_MUHOFAZA]: 0xC75C8A, [KD_DZY]: 0xA77B54 };
/** Koʻp kvartirali uy yeri NOTURAR qatlamida boʻlishi mumkin (08.12, Chilonzor: TURAR 0, NOTURAR 147) — yer turi tavsifidan ajratiladi */
const KOP = /ko['ʻ‘`’]?p\s*(kvartira|qavat)|многоквартир|многоэтаж/i;
export function kdTuri(kind: string, typeDesc: string): string {
  if (/private_house/.test(kind)) return KD_YAKKA;
  if (KOP.test(typeDesc)) return KD_KOP;
  if (/prop_kind_land$/.test(kind)) return KD_YER;
  return KD_NOTURAR;
}
export const kdTurar = (turi: string): boolean => turi === KD_YAKKA || turi === KD_KOP;

export interface KdParcel { turi: string; maqsad: string; toifa: string; tuman?: string; mahalla?: string; m2: number; src: KdSrc; polys: LngLat[][][] }
export interface Kadastr { parcels: KdParcel[]; /** sahifa chegarasiga yetgan — hudud toʻliq emas */ cut: boolean; failed: number; /** javob bermagan qatlamlar */ failedSrc: KdParcel['src'][]; at: string }

const open = (r: LngLat[]): LngLat[] => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/** GeoJSON javobi → uchastkalar. `seen` — boshqa sahifada kelgan `id` lar (takror olinmaydi) */
export function parseKadastr(fc: unknown, src: KdSrc, seen = new Set<string>()): { parcels: KdParcel[]; more: boolean; n: number } {
  const o = fc as { features?: { id?: unknown; geometry?: { type?: string; coordinates?: unknown }; properties?: Record<string, unknown> }[]; exceededTransferLimit?: boolean; properties?: { exceededTransferLimit?: boolean } };
  const fs = Array.isArray(o?.features) ? o.features : [], out: KdParcel[] = [];
  for (const f of fs) {
    const p = f.properties ?? {}, key = `${src}:${str(p.id ?? f.id)}`;
    if (str(p.id ?? f.id) && seen.has(key)) continue;
    seen.add(key);
    const g = f.geometry, raw = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? (g.coordinates as unknown[]) : [];
    const polys = (raw as LngLat[][][]).map(poly => (Array.isArray(poly) ? poly : []).map(open).filter(r => r.length >= 3 && r.every(q => Number.isFinite(q?.[0]) && Number.isFinite(q?.[1])))).filter(poly => poly.length);
    if (!polys.length) continue;
    const fr = frame(polys[0][0][0]), m2 = polys.reduce((t, poly) => t + area(poly[0].map(fr.toLocal)) - poly.slice(1).reduce((u, h) => u + area(h.map(fr.toLocal)), 0), 0);
    const td = str(p.land_fund_type_description), cd = str(p.land_fund_category_description);
    out.push({ turi: KD_LAYER_TURI[src] ?? kdTuri(str(p.property_kind), td), maqsad: td || cd || 'Koʻrsatilmagan', toifa: cd, tuman: str(p.district_name) || undefined, mahalla: str(p.mahalla_name) || undefined, m2: Math.round(m2), src, polys });
  }
  return { parcels: out, more: !!(o?.exceededTransferLimit ?? o?.properties?.exceededTransferLimit), n: fs.length };
}

/** Bitta qatlam soʻrovi (sahifa) uchun muddat, ms. 12.12: NGIS NOTURAR qatlami 60 s gacha osilib qoldi — butun yuklash uni kutib turardi */
export const KD_TIMEOUT = 20000;

/** Loyiha atrofi (bb) uchun ikkala qatlam; har biri sahifalab (≤ KD_MAX_PAGES), har soʻrov ≤ KD_TIMEOUT. Ikkalasi ham kelmasa — xato.
 *  Bir qatlam kelmasa — `failedSrc` da (chaqiruvchi oldingi maʼlumotini saqlaydi va ogohlantiradi) */
export async function fetchKadastr(bb: BBox, f: typeof fetch = fetch, timeoutMs = KD_TIMEOUT): Promise<Kadastr> {
  const parcels: KdParcel[] = [], failedSrc: KdParcel['src'][] = []; let cut = false;
  await Promise.all(KADASTR_SERVICES.map(async svc => {
    const src = kdSrc(svc), seen = new Set<string>(), mine: KdParcel[] = [];
    try {
      for (let pg = 0; pg < KD_MAX_PAGES; pg++) {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeoutMs);
        let j: { error?: unknown };
        try {
          const r = await f(kadastrUrl(svc, bb, pg * KD_PAGE), { signal: ctl.signal });
          if (!r.ok) throw new Error(String(r.status));
          j = await r.json() as { error?: unknown };
        } finally { clearTimeout(t); }
        if (j && typeof j === 'object' && 'error' in j) throw new Error('arcgis');
        const res = parseKadastr(j, src, seen); mine.push(...res.parcels);
        if (!res.more || !res.parcels.length) break;   // yangi obyekt kelmadi — sahifalash ishlamayapti, toʻxtaymiz
        if (pg === KD_MAX_PAGES - 1) cut = true;
      }
      parcels.push(...mine);
    } catch { failedSrc.push(src); }   // yarim kelgan qatlam olinmaydi — oldingisi saqlanadi
  }));
  if (failedSrc.length === KADASTR_SERVICES.length) throw new Error('Kadastr maʼlumoti yuklanmadi');
  return { parcels, cut, failed: failedSrc.length, failedSrc, at: new Date().toISOString().slice(0, 10) };
}

/* ---------- foydalanuvchi qatlami sifatida ---------- */
export type KdMode = 'kontur' | 'turi' | 'maqsad';
/** Sukut (09.12, egasi): ingichka kulrang kontur — bosh reja zonalari ustida oʻqiladi; rang — «Rang» tugmasi bilan */
export const KD_LINE = 0x5f5f5f, KD_FILL = 0.45;
export const isKadastrLayer = (m: Pick<UserLayerMeta, 'file'>): boolean => m.file === KADASTR_SITE;
export const kdModeOf = (m: Pick<UserLayerMeta, 'colorBy' | 'catField'>): KdMode => (m.colorBy !== 'toifa' ? 'kontur' : m.catField === 'maqsad' ? 'maqsad' : 'turi');

function turiCats(fs: ULFeature[]): ULCat[] {
  const n = new Map<string, number>(); for (const f of fs) { const v = String(f.p.turi ?? ''); n.set(v, (n.get(v) ?? 0) + 1); }
  return [KD_YAKKA, KD_KOP, KD_NOTURAR, KD_YER, ...Object.values(KD_LAYER_TURI)].filter(v => n.has(v)).map(v => ({ v, label: v, color: KD_TURI_COLORS[v], on: true, n: n.get(v)! }));
}
/** Rejim → qatlam tavsifi oʻzgarishi. Foydalanuvchi oʻchirgan toifalar (shu maydonda) saqlanadi */
export function kdModePatch(m: Pick<UserLayerMeta, 'catField' | 'cats'>, fs: ULFeature[], mode: KdMode): Partial<UserLayerMeta> {
  const field = mode === 'maqsad' ? 'maqsad' : 'turi', off = new Set(m.catField === field ? m.cats.filter(c => !c.on).map(c => c.v) : []);
  const cats = (field === 'turi' ? turiCats(fs) : categoriesOf(fs, field)).map(c => ({ ...c, on: !off.has(c.v) }));
  return mode === 'kontur' ? { colorBy: 'bir', color: KD_LINE, opacity: 0, catField: field, cats } : { colorBy: 'toifa', opacity: KD_FILL, catField: field, cats };
}

/** Uchastkalar → qatlam tavsifi (kontur rejimida) va obyektlar. Uchastka yoʻq — null */
export function kadastrLayer(k: Kadastr, name: string, keep: ULFeature[] = []): { meta: Omit<UserLayerMeta, 'id' | 'added'>; features: ULFeature[] } | null {
  if (!k.parcels.length && !keep.length) return null;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const features: ULFeature[] = k.parcels.map((x): ULFeature => {
    for (const poly of x.polys) for (const p of poly[0]) { if (p[0] < w) w = p[0]; if (p[0] > e) e = p[0]; if (p[1] < s) s = p[1]; if (p[1] > n) n = p[1]; }
    const all: Props = { turi: x.turi, turar: kdTurar(x.turi) ? 'turar' : 'noturar', maqsad: x.maqsad, toifa: x.toifa || null, maydon_m2: x.m2, tuman: x.tuman ?? null, mahalla: x.mahalla ?? null, qatlam: x.src };
    const p: Props = {}; for (const [kk, v] of Object.entries(all)) if (v !== null) p[kk] = v;
    return { polys: x.polys, p };
  }).concat(keep.map(x => { for (const poly of x.polys ?? []) for (const p of poly[0]) { if (p[0] < w) w = p[0]; if (p[0] > e) e = p[0]; if (p[1] < s) s = p[1]; if (p[1] > n) n = p[1]; } return x; }));
  const base = { catField: 'turi', cats: [] as ULCat[] };
  return { features, meta: { name, kind: 'yer', file: KADASTR_SITE, count: features.length, bbox: [w, s, e, n], visible: true, nameField: null, heightField: null, floorsField: null, labels: false,
    ...base, color: KD_LINE, colorBy: 'bir', opacity: 0, ...kdModePatch(base, features, 'kontur') } as Omit<UserLayerMeta, 'id' | 'added'> };
}

/** Tanlangan uchastka(lar) → loyiha chegarasi halqalari (eng katta uchastkaning tashqi halqasi; bir nechta boʻlsa — birlashtiriladi chaqiruvchida) */
export function kdRing(fs: ULFeature[]): LngLat[] | null {
  let best: LngLat[] | null = null, bestA = 0;
  for (const f of fs) for (const poly of f.polys ?? []) { const fr = frame(poly[0][0]), a = area(poly[0].map(fr.toLocal)); if (a > bestA) { bestA = a; best = poly[0]; } }
  return best;
}
