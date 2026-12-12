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
export const KADASTR_SERVICES = ['TURAR_UZKAD_DB16', 'NOTURAR_UZKAD_DB16'] as const;
export type KdService = typeof KADASTR_SERVICES[number];
export const KD_PAGE = 2000, KD_MAX_PAGES = 8;
const OUT_FIELDS = ['id', 'property_kind', 'land_fund_category_description', 'land_fund_type_description', 'district_name', 'mahalla_name'];

/** `bb` — [janub, gʻarb, shimol, sharq] */
export function kadastrUrl(svc: KdService, bb: BBox, offset = 0): string {
  const q = new URLSearchParams({ geometry: [bb[1], bb[0], bb[3], bb[2]].map(v => v.toFixed(6)).join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326',
    spatialRel: 'esriSpatialRelIntersects', outFields: OUT_FIELDS.join(','), returnGeometry: 'true', orderByFields: 'id', resultOffset: String(offset), resultRecordCount: String(KD_PAGE), f: 'geojson' });
  return `${KADASTR_API}/${svc}/MapServer/0/query?${q}`;
}

/* ---------- turar / noturar ---------- */
export const KD_YAKKA = 'Yakka tartibdagi uy', KD_KOP = 'Koʻp kvartirali uy', KD_NOTURAR = 'Noturar', KD_YER = 'Yer uchastkasi (binosiz)';
/** Turi ranglari — «Rang: turar / noturar» rejimi */
export const KD_TURI_COLORS: Record<string, number> = { [KD_YAKKA]: 0xE9A23B, [KD_KOP]: 0xD4623A, [KD_NOTURAR]: 0x5B7DB1, [KD_YER]: 0x9DB36B };
/** Koʻp kvartirali uy yeri NOTURAR qatlamida boʻlishi mumkin (08.12, Chilonzor: TURAR 0, NOTURAR 147) — yer turi tavsifidan ajratiladi */
const KOP = /ko['ʻ‘`’]?p\s*(kvartira|qavat)|многоквартир|многоэтаж/i;
export function kdTuri(kind: string, typeDesc: string): string {
  if (/private_house/.test(kind)) return KD_YAKKA;
  if (KOP.test(typeDesc)) return KD_KOP;
  if (/prop_kind_land$/.test(kind)) return KD_YER;
  return KD_NOTURAR;
}
export const kdTurar = (turi: string): boolean => turi === KD_YAKKA || turi === KD_KOP;

export interface KdParcel { turi: string; maqsad: string; toifa: string; tuman?: string; mahalla?: string; m2: number; src: 'TURAR' | 'NOTURAR'; polys: LngLat[][][] }
export interface Kadastr { parcels: KdParcel[]; /** sahifa chegarasiga yetgan — hudud toʻliq emas */ cut: boolean; failed: number; at: string }

const open = (r: LngLat[]): LngLat[] => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/** GeoJSON javobi → uchastkalar. `seen` — boshqa sahifada kelgan `id` lar (takror olinmaydi) */
export function parseKadastr(fc: unknown, src: 'TURAR' | 'NOTURAR', seen = new Set<string>()): { parcels: KdParcel[]; more: boolean; n: number } {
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
    out.push({ turi: kdTuri(str(p.property_kind), td), maqsad: td || cd || 'Koʻrsatilmagan', toifa: cd, tuman: str(p.district_name) || undefined, mahalla: str(p.mahalla_name) || undefined, m2: Math.round(m2), src, polys });
  }
  return { parcels: out, more: !!(o?.exceededTransferLimit ?? o?.properties?.exceededTransferLimit), n: fs.length };
}

/** Loyiha atrofi (bb) uchun ikkala qatlam; har biri sahifalab (≤ KD_MAX_PAGES). Ikkalasi ham kelmasa — xato */
export async function fetchKadastr(bb: BBox, f: typeof fetch = fetch): Promise<Kadastr> {
  const parcels: KdParcel[] = []; let cut = false, failed = 0;
  await Promise.all(KADASTR_SERVICES.map(async svc => {
    const src = svc.startsWith('TURAR') ? 'TURAR' as const : 'NOTURAR' as const, seen = new Set<string>();
    try {
      for (let pg = 0; pg < KD_MAX_PAGES; pg++) {
        const r = await f(kadastrUrl(svc, bb, pg * KD_PAGE));
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json() as { error?: unknown };
        if (j && typeof j === 'object' && 'error' in j) throw new Error('arcgis');
        const res = parseKadastr(j, src, seen); parcels.push(...res.parcels);
        if (!res.more || !res.parcels.length) return;   // yangi obyekt kelmadi — sahifalash ishlamayapti, toʻxtaymiz
        if (pg === KD_MAX_PAGES - 1) cut = true;
      }
    } catch { failed++; }
  }));
  if (failed === KADASTR_SERVICES.length) throw new Error('Kadastr maʼlumoti yuklanmadi');
  return { parcels, cut, failed, at: new Date().toISOString().slice(0, 10) };
}

/* ---------- foydalanuvchi qatlami sifatida ---------- */
export type KdMode = 'kontur' | 'turi' | 'maqsad';
/** Sukut (09.12, egasi): ingichka kulrang kontur — bosh reja zonalari ustida oʻqiladi; rang — «Rang» tugmasi bilan */
export const KD_LINE = 0x5f5f5f, KD_FILL = 0.45;
export const isKadastrLayer = (m: Pick<UserLayerMeta, 'file'>): boolean => m.file === KADASTR_SITE;
export const kdModeOf = (m: Pick<UserLayerMeta, 'colorBy' | 'catField'>): KdMode => (m.colorBy !== 'toifa' ? 'kontur' : m.catField === 'maqsad' ? 'maqsad' : 'turi');

function turiCats(fs: ULFeature[]): ULCat[] {
  const n = new Map<string, number>(); for (const f of fs) { const v = String(f.p.turi ?? ''); n.set(v, (n.get(v) ?? 0) + 1); }
  return [KD_YAKKA, KD_KOP, KD_NOTURAR, KD_YER].filter(v => n.has(v)).map(v => ({ v, label: v, color: KD_TURI_COLORS[v], on: true, n: n.get(v)! }));
}
/** Rejim → qatlam tavsifi oʻzgarishi. Foydalanuvchi oʻchirgan toifalar (shu maydonda) saqlanadi */
export function kdModePatch(m: Pick<UserLayerMeta, 'catField' | 'cats'>, fs: ULFeature[], mode: KdMode): Partial<UserLayerMeta> {
  const field = mode === 'maqsad' ? 'maqsad' : 'turi', off = new Set(m.catField === field ? m.cats.filter(c => !c.on).map(c => c.v) : []);
  const cats = (field === 'turi' ? turiCats(fs) : categoriesOf(fs, field)).map(c => ({ ...c, on: !off.has(c.v) }));
  return mode === 'kontur' ? { colorBy: 'bir', color: KD_LINE, opacity: 0, catField: field, cats } : { colorBy: 'toifa', opacity: KD_FILL, catField: field, cats };
}

/** Uchastkalar → qatlam tavsifi (kontur rejimida) va obyektlar. Uchastka yoʻq — null */
export function kadastrLayer(k: Kadastr, name: string): { meta: Omit<UserLayerMeta, 'id' | 'added'>; features: ULFeature[] } | null {
  if (!k.parcels.length) return null;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const features: ULFeature[] = k.parcels.map(x => {
    for (const poly of x.polys) for (const p of poly[0]) { if (p[0] < w) w = p[0]; if (p[0] > e) e = p[0]; if (p[1] < s) s = p[1]; if (p[1] > n) n = p[1]; }
    const all: Props = { turi: x.turi, turar: kdTurar(x.turi) ? 'turar' : 'noturar', maqsad: x.maqsad, toifa: x.toifa || null, maydon_m2: x.m2, tuman: x.tuman ?? null, mahalla: x.mahalla ?? null, qatlam: x.src };
    const p: Props = {}; for (const [kk, v] of Object.entries(all)) if (v !== null) p[kk] = v;
    return { polys: x.polys, p };
  });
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
