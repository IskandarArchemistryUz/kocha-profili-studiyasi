/**
 * Yer uchastkalari (kadastr) — Kadastr agentligining Milliy geoaxborot portali (open.ngis.uz), 09.12.2026.
 * Egasi (08.12): «bizga egasi maʼlumoti umuman kerak emas, oladiganimiz yer toifasi, turar noturar va chegaralar».
 *
 * 17.12.2026: eski manba — ArcGIS `db.ngis.uz/…/UZKAD` (9 qatlam) — har soʻrovga «Token Required» qaytaradi (Master rejada yuklash toʻxtagan edi).
 * Portal yangi tizimga oʻtgan: ochiq vektor plitkalar `https://open.ngis.uz/api/geo/vector/tiles/{qatlam}/{z}/{x}/{y}.pbf`
 * (portalning oʻzi shundan chizadi, `archemistry.uz` dan CORS ochiq — 17.12 tekshirilgan). Ishlatiladigan qatlamlar:
 *   `land` (z ≥ 15) — uchastkalar: `sync_scope` (IZHS, MULTIFAMILY, NON_RESIDENTIAL, AGR_LANDS, LAND…), `land_fund_class`, `district_soato`;
 *   `districts` — tuman nomi (`district_soato` → `label`); `mahallas` — mahalla nomi (uchastka nuqtasi qaysi mahalla ichida).
 * Turi — portal afsonasi bilan bir xil (`/api/geo/vector/layers` shartlari): yakka uy va koʻp kvartirali — `sync_scope` dan, qolgani — yer fondi toifasidan.
 * Yangi manbada eski «yer turi» tavsifi (land_fund_type_description) yoʻq — eng aniq maʼlumot yer fondi toifasi; u `maqsad` maydoniga yoziladi
 * («Yer turi» rang rejimi va pasport sarlavhasi shuni koʻrsatadi). Plitkada kadastr raqami ham bor — olinmaydi va saqlanmaydi;
 * `objectid` faqat plitkalar chokida boʻlingan uchastkani birlashtirish uchun. Maydon (m²) — geometriyadan.
 *
 * Shartlar (portal ofertasi, 08.12): joylashuv va foydalanish maqsadi — ochiq maʼlumot, ilovalarda ishlatish mumkin; ommaviy elektron yuklab olish — pullik,
 * doimiy foydalanish — shartnoma bilan. Shuning uchun Lab hech narsani serverda saqlamaydi: faqat loyiha atrofi, foydalanuvchi brauzeridan jonli soʻraladi.
 * Interfeysda: «maʼlumot uchun, rasmiy koʻchirma emas».
 */
import { PbfReader } from 'pbf';
import { VectorTile, classifyRings } from '@mapbox/vector-tile';
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import type { LngLat } from '../core/doc';
import type { ULFeature, ULCat, UserLayerMeta, Props } from '../core/userlayers';
import { categoriesOf } from '../core/userlayers';
import { frame, area, type XY } from '../core/geo';
import type { DemoKad } from '../core/compensation';
import type { BBox } from './osm';
import { tileRange } from './tiles';

export const KADASTR_API = 'https://open.ngis.uz/api/geo/vector/tiles';
export const KADASTR_SITE = 'open.ngis.uz';
export type KdTileLayer = 'land' | 'districts' | 'mahallas';
export const kadastrTileUrl = (layer: KdTileLayer, z: number, x: number, y: number): string => `${KADASTR_API}/${layer}/${z}/${x}/${y}.pbf`;
/** Uchastkalar: 16-daraja (≈ 0,1 m aniqlik), plitka koʻp boʻlsa — 15 (portal `land` qatlamining eng kichik darajasi). Tuman — 12, mahalla — 14 */
export const KD_Z = 16, KD_MIN_Z = 15, KD_MAX_TILES = 64, KD_TUMAN_Z = 12, KD_MAHALLA_Z = 14;
/** Bitta qatlam (barcha plitkalari) uchun muddat va bitta plitka uchun muddat, ms */
export const KD_TIMEOUT = 20000, KD_TILE_TIMEOUT = 8000;

/* ---------- turar / noturar ---------- */
export const KD_YAKKA = 'Yakka tartibdagi uy', KD_KOP = 'Koʻp kvartirali uy', KD_NOTURAR = 'Noturar', KD_YER = 'Yer uchastkasi (binosiz)';
/** Turi ranglari — «Rang: turar / noturar» rejimi. KD_YER, KD_MAHALLA, KD_AVTOYUL, KD_DZY — 12.12 dagi UZKAD qatlamlari (oldin saqlangan maʼlumot uchun) */
export const KD_MAHALLA = 'Mahalla yeri', KD_QX = 'Qishloq xoʻjaligi yeri', KD_SUV = 'Suv fondi yeri', KD_AVTOYUL = 'Avtomobil yoʻli', KD_ORMON = 'Oʻrmon fondi yeri', KD_MUHOFAZA = 'Muhofaza hududi', KD_DZY = 'DZY yeri', KD_ZAXIRA = 'Zaxira yeri';
/** 12.12 dagi UZKAD qatlamlari → turi (Master rejadagi «qatlam javob bermadi» eslatmasi uchun qoldirildi) */
export const KD_LAYER_TURI: Record<string, string> = { MAHALLA: KD_MAHALLA, AGR_ONLY: KD_QX, WATER: KD_SUV, AVTOYUL: KD_AVTOYUL, FOREST: KD_ORMON, MUHOFAZA: KD_MUHOFAZA, DZY: KD_DZY };
export const KD_TURI_COLORS: Record<string, number> = { [KD_YAKKA]: 0xE9A23B, [KD_KOP]: 0xD4623A, [KD_NOTURAR]: 0x5B7DB1, [KD_YER]: 0x9DB36B,
  [KD_MAHALLA]: 0xB98AC9, [KD_QX]: 0xC8B45A, [KD_SUV]: 0x4FA3D1, [KD_AVTOYUL]: 0x8A8A8A, [KD_ORMON]: 0x3F8A4F, [KD_MUHOFAZA]: 0xC75C8A, [KD_DZY]: 0xA77B54, [KD_ZAXIRA]: 0xB5AA97 };
/** Yer fondi toifasi → turi (yakka uy va koʻp kvartiralidan tashqari). Portal afsonasi: «Noturar yerlar» = sanoat… + aholi punktlari + boshqa */
const FUND_TURI: Record<string, string> = { AGRICULTURAL: KD_QX, RESERVE: KD_ZAXIRA, WATER: KD_SUV, FOREST: KD_ORMON, NATURE_RECREATION_HERITAGE: KD_MUHOFAZA };
export function kdTuri(scope: string, fund: string): string {
  if (scope === 'IZHS') return KD_YAKKA;
  if (scope === 'MULTIFAMILY') return KD_KOP;
  return FUND_TURI[fund] ?? KD_NOTURAR;
}
export const kdTurar = (turi: string): boolean => turi === KD_YAKKA || turi === KD_KOP;
/** «Koʻchirish» hisobi uchun (23.12): uchastka turar (yakka / koʻp kvartirali) yoki noturar; binosiz va mahalla yeri maʼlumot bermaydi */
export const kdDemo = (turi: string | undefined): DemoKad | undefined =>
  turi === KD_YAKKA ? 'yakka' : turi === KD_KOP ? 'kop' : turi && [KD_NOTURAR, KD_QX, KD_SUV, KD_AVTOYUL, KD_ORMON, KD_MUHOFAZA, KD_DZY, KD_ZAXIRA].includes(turi) ? 'noturar' : undefined;
/** Nuqta (mahalliy metr) tushgan uchastkaning turi; bir nechtasiga tushsa — eng kichigi */
export function kdIndex(fs: { polys?: LngLat[][][]; p: Props }[], toLocal: (p: LngLat) => XY): (p: XY) => string | undefined {
  const list = fs.flatMap(f => (f.polys ?? []).filter(poly => poly[0]?.length >= 3).map(poly => {
    const rings = poly.map(r => r.map(toLocal)), xs = rings[0].map(q => q[0]), ys = rings[0].map(q => q[1]);
    return { turi: String(f.p.turi ?? ''), rings, a: area(rings[0]), x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  })).sort((a, b) => a.a - b.a);
  return ([x, y]) => list.find(k => x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1 && inPoly([x, y], k.rings))?.turi;
}
/** Yer fondi toifasi (Yer kodeksidagi toifalar; portal kodlari) → oʻqiladigan nom */
const TOIFA: Record<string, string> = {
  AGRICULTURAL: 'Qishloq xoʻjaligiga moʻljallangan yerlar', SETTLEMENTS: 'Aholi punktlarining yerlari',
  INDUSTRY_TRANSPORT_DEFENSE: 'Sanoat, transport, aloqa, mudofaa va boshqa maqsadlarga moʻljallangan yerlar',
  NATURE_RECREATION_HERITAGE: 'Tabiatni muhofaza qilish, dam olish va meros yerlari', FOREST: 'Oʻrmon fondi yerlari', WATER: 'Suv fondi yerlari', RESERVE: 'Zaxira yerlar',
};
export const KD_TOIFA_NONE = 'Koʻrsatilmagan';
export const kdToifa = (fund: string): string => TOIFA[fund] ?? KD_TOIFA_NONE;

export interface KdParcel { turi: string; maqsad: string; toifa: string; tuman?: string; mahalla?: string; m2: number; src: string; polys: LngLat[][][] }
/** `failedSrc` — 12.12 dagi qatlamlar uchun edi; yangi manbada doim boʻsh (kelmagan plitkalar — `failed`, hudud toʻliq emas — `cut`) */
export interface Kadastr { parcels: KdParcel[]; cut: boolean; failed: number; failedSrc: string[]; z: number; tiles: number; at: string }

/* ---------- plitkalar ---------- */
interface Part { id: string; props: Record<string, unknown>; polys: LngLat[][][] }
const open = (r: LngLat[]): LngLat[] => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/** Bitta plitka → koʻpburchak boʻlaklari (plitka chegarasida kesilgan; `merge` ularni `objectid` boʻyicha birlashtiradi) */
export function parseKdTile(buf: Uint8Array, z: number, x: number, y: number): Part[] {
  const vt = new VectorTile(new PbfReader(buf)), out: Part[] = [], n = 2 ** z;
  for (const name of Object.keys(vt.layers)) {
    const L = vt.layers[name];
    for (let i = 0; i < L.length; i++) {
      const ft = L.feature(i); if (ft.type !== 3) continue;
      const toLL = (p: { x: number; y: number }): LngLat => { const X = (x + p.x / ft.extent) / n, Y = (y + p.y / ft.extent) / n; return [X * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI]; };
      const polys = classifyRings(ft.loadGeometry()).map(rs => rs.map(r => r.map(toLL))).filter(p => p[0] && p[0].length >= 4);
      if (!polys.length) continue;
      const P = ft.properties as Record<string, unknown>;
      out.push({ id: str(P.objectid ?? ft.id) || `${z}/${x}/${y}/${i}`, props: P, polys });
    }
  }
  return out;
}
function merge(parts: Part[]): Part[] {
  const by = new Map<string, Part[]>();
  for (const p of parts) { const l = by.get(p.id); if (l) l.push(p); else by.set(p.id, [p]); }
  const out: Part[] = [];
  for (const [id, ps] of by) {
    let polys = ps[0].polys;
    if (ps.length > 1) { try { polys = polygonClipping.union(...(ps.map(p => p.polys) as unknown as [MultiPolygon, ...MultiPolygon[]])) as unknown as LngLat[][][]; } catch { polys = ps.flatMap(p => p.polys); } }
    out.push({ id, props: ps[0].props, polys: polys.map(poly => poly.map(open)).filter(poly => poly[0]?.length >= 3) });
  }
  return out;
}
/** Qatlam plitkalari (6 tadan parallel). Butun qatlam uchun bitta muddat (timeoutMs): portal osilib qolsa, yuklash shuncha vaqtdan oshmaydi —
 *  kelmagan plitkalar `failed` da (12.12 dagi «1 daqiqadan oshdi» holati takrorlanmasin) */
async function loadTiles(layer: KdTileLayer, list: { x: number; y: number }[], z: number, f: typeof fetch, timeoutMs: number): Promise<{ parts: Part[]; failed: number }> {
  const parts: Part[] = [], ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), timeoutMs); let failed = 0, next = 0;
  const worker = async (): Promise<void> => {
    for (let i = next++; i < list.length; i = next++) {
      const t = list[i]; if (ctl.signal.aborted) { failed++; continue; }
      // har plitka ≤ KD_TILE_TIMEOUT: osilgan plitka navbatdagilarni toʻsib qoʻymasin; umumiy muddat — ctl
      const c = new AbortController(), stop = () => c.abort(), tt = setTimeout(stop, Math.min(KD_TILE_TIMEOUT, timeoutMs)); ctl.signal.addEventListener('abort', stop);
      try {
        const r = await Promise.race([f(kadastrTileUrl(layer, z, t.x, t.y), { signal: c.signal }), new Promise<never>((_, rej) => c.signal.addEventListener('abort', () => rej(new Error('muddat'))))]);
        if (!r.ok) { failed++; continue; }
        const buf = new Uint8Array(await r.arrayBuffer()); if (buf.length) parts.push(...parseKdTile(buf, z, t.x, t.y));
      } catch { failed++; } finally { clearTimeout(tt); ctl.signal.removeEventListener('abort', stop); }
    }
  };
  try { await Promise.all(Array.from({ length: Math.min(6, list.length) }, worker)); } finally { clearTimeout(tm); }
  return { parts: merge(parts), failed };
}
const tilesOf = (bb: BBox, z: number): { x: number; y: number }[] => { const r = tileRange(bb, z), l: { x: number; y: number }[] = []; for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) l.push({ x, y }); return l; };
const inRing = (p: LngLat, r: LngLat[]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const inPoly = (p: LngLat, poly: LngLat[][]): boolean => inRing(p, poly[0]) && !poly.slice(1).some(h => inRing(p, h));
/** Uchastka nuqtasi: tashqi halqa markazi, ichida boʻlmasa — birinchi uch nuqta markazi */
const repPoint = (poly: LngLat[][]): LngLat => { const r = poly[0]; let x = 0, y = 0; for (const q of r) { x += q[0]; y += q[1]; } const c: LngLat = [x / r.length, y / r.length];
  return inPoly(c, poly) ? c : [(r[0][0] + r[1][0] + r[2][0]) / 3, (r[0][1] + r[1][1] + r[2][1]) / 3]; };

/** Loyiha atrofi (bb, [janub, gʻarb, shimol, sharq]) uchun uchastkalar; tuman va mahalla nomlari — alohida plitkalardan (kelmasa ham uchastkalar chiqadi).
 *  Uchastka plitkalarining hammasi kelmasa — istisno; bir qismi kelmasa yoki hudud juda katta — `cut` */
export async function fetchKadastr(bb: BBox, f: typeof fetch = fetch, timeoutMs = KD_TIMEOUT): Promise<Kadastr> {
  let z = KD_Z, list = tilesOf(bb, z);
  while (list.length > KD_MAX_TILES && z > KD_MIN_Z) list = tilesOf(bb, --z);
  // juda katta hudud: markazga eng yaqin KD_MAX_TILES ta plitka, qolgani — «toʻliq emas» (Master rejada «Radiusni kichraytiring» eslatmasi chiqadi)
  const big = list.length > KD_MAX_TILES;
  if (big) { const r = tileRange(bb, z), cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2; list = list.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)).slice(0, KD_MAX_TILES); }
  const [land, dis, mah] = await Promise.all([loadTiles('land', list, z, f, timeoutMs), loadTiles('districts', tilesOf(bb, KD_TUMAN_Z), KD_TUMAN_Z, f, timeoutMs), loadTiles('mahallas', tilesOf(bb, KD_MAHALLA_Z), KD_MAHALLA_Z, f, timeoutMs)]);
  if (land.failed === list.length) throw new Error('Kadastr maʼlumoti yuklanmadi');
  const tuman = new Map<string, string>(); for (const d of dis.parts) { const k = str(d.props.district_soato), v = str(d.props.label ?? d.props.name); if (k && v) tuman.set(k, v); }
  const parcels: KdParcel[] = land.parts.map(p => {
    const fr = frame(p.polys[0][0][0]), m2 = p.polys.reduce((t, poly) => t + area(poly[0].map(fr.toLocal)) - poly.slice(1).reduce((u, h) => u + area(h.map(fr.toLocal)), 0), 0);
    const fund = str(p.props.land_fund_class), pt = repPoint(p.polys[0]), mh = mah.parts.find(q => q.polys.some(poly => inPoly(pt, poly)));
    return { turi: kdTuri(str(p.props.sync_scope), fund), maqsad: kdToifa(fund), toifa: kdToifa(fund), tuman: tuman.get(str(p.props.district_soato)) || undefined,
      mahalla: mh ? str(mh.props.name ?? mh.props.label) || undefined : undefined, m2: Math.round(m2), src: 'land', polys: p.polys };
  });
  return { parcels, cut: big || land.failed > 0, failed: land.failed, failedSrc: [], z, tiles: list.length, at: new Date().toISOString().slice(0, 10) };
}

/* ---------- foydalanuvchi qatlami sifatida ---------- */
export type KdMode = 'kontur' | 'turi' | 'maqsad';
/** Sukut (09.12, egasi): ingichka kulrang kontur — bosh reja zonalari ustida oʻqiladi; rang — «Rang» tugmasi bilan */
export const KD_LINE = 0x5f5f5f, KD_FILL = 0.45;
export const isKadastrLayer = (m: Pick<UserLayerMeta, 'file'>): boolean => m.file === KADASTR_SITE;
export const kdModeOf = (m: Pick<UserLayerMeta, 'colorBy' | 'catField'>): KdMode => (m.colorBy !== 'toifa' ? 'kontur' : m.catField === 'maqsad' ? 'maqsad' : 'turi');

function turiCats(fs: ULFeature[]): ULCat[] {
  const n = new Map<string, number>(); for (const f of fs) { const v = String(f.p.turi ?? ''); n.set(v, (n.get(v) ?? 0) + 1); }
  return [KD_YAKKA, KD_KOP, KD_NOTURAR, KD_QX, KD_ZAXIRA, KD_SUV, KD_ORMON, KD_MUHOFAZA, KD_YER, KD_MAHALLA, KD_AVTOYUL, KD_DZY].filter(v => n.has(v)).map(v => ({ v, label: v, color: KD_TURI_COLORS[v], on: true, n: n.get(v)! }));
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
    const all: Props = { turi: x.turi, turar: kdTurar(x.turi) ? 'turar' : 'noturar', maqsad: x.maqsad, toifa: x.toifa && x.toifa !== x.maqsad ? x.toifa : null, maydon_m2: x.m2, tuman: x.tuman ?? null, mahalla: x.mahalla ?? null, qatlam: x.src === 'land' ? null : x.src };   // 17.12: toifa sarlavhada (maqsad) — pastda takrorlanmaydi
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
