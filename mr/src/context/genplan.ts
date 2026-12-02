/**
 * Bosh reja zonalari va qizil chiziqlar — Davlat shaharsozlik kadastri geoportali (dshk.shaffofqurilish.uz), 02.12.2026.
 * Egasi: «qurilish qilayotgan odam qizil chiziq qayerdan oʻtganini bilishi kerak … boshqa viloyat shaharlari bosh rejalari ham».
 *
 * Manba: vektor plitkalar (MVT), `GET {API}/genplan?z&x&y&country_id=0` — kirishsiz, CORS ochiq, z5–16, qatlam `genplan`.
 * Har obyekt — koʻpburchak: `id`, `color`, `props_json` (JSON satr). `props_json` maydonlari shaharga qarab har xil
 * (Toshkent: funksiya, strategiya, qavatlilik, qurilish zichligi, FAR…; Qamashi, Nukus: funksiya, strategiya, qavatlilik;
 * Samarqand: «funksiya» ustunida strategiya) — shuning uchun kalitlar registr va tinish belgilarisiz solishtiriladi (`gpInfo`).
 * Qizil chiziq alohida chiziq emas: koʻcha koridori koʻpburchagi (`Qizil_chiziqlar`, `Ko'cha va yo'llar`) — chegarasi qizil chiziq.
 *
 * Ogohlantirish (interfeysda ham koʻrsatiladi): maʼlumot uchun, rasmiy koʻchirma emas; API hujjatlashtirilmagan — tuzilma oʻzgarishi mumkin.
 * Tekshiruv hujjati: `claude/bosh-reja-qatlami-02-12.md`.
 */
import { PbfReader } from 'pbf';
import { VectorTile, classifyRings } from '@mapbox/vector-tile';
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import type { LngLat } from '../core/doc';
import type { ULFeature, ULCat, UserLayerMeta, Props } from '../core/userlayers';
import type { BBox } from './osm';
import { tileRange } from './tiles';

export const GENPLAN_API = 'https://api-dshk.shaffofqurilish.uz/api';
export const GENPLAN_SITE = 'dshk.shaffofqurilish.uz';
/** eng mayda plitka darajasi (≈ 0,11 m / birlik); hudud katta boʻlsa — plitkalar soni chegaradan oshmaguncha kamaytiriladi */
export const GENPLAN_Z = 16, GENPLAN_MIN_Z = 13, GENPLAN_MAX_TILES = 64;
export const genplanUrl = (z: number, x: number, y: number): string => `${GENPLAN_API}/genplan?z=${z}&x=${x}&y=${y}&country_id=0`;

/** Zona pasporti — manbada bor maydonlargina toʻladi */
export interface GpInfo {
  /** funksiya — manbadagi yozuv (masalan `Aralash_foydalanish`); boʻsh — manbada yoʻq */
  fn: string;
  /** koʻcha koridori (chegarasi — qizil chiziq) */
  street: boolean;
  /** Konservatsiya / Rekonstruksiya / Renovatsiya */
  strategy?: string;
  /** strategiya ishlari turi (masalan `H2_Takomillashtirish_hududlari`) */
  work?: string;
  /** shahar hududi boʻgʻini (Shahar_markazi, Shahar_negizi, Umumiy_shahar_hududi) */
  core?: string;
  /** eng koʻp qavat; qurilish zichligi, %; umumiy maydon / yer maydoni */
  floors?: number; cover?: number; far?: number;
  ha?: number; mahalla?: string; district?: string; region?: string; seismic?: number; status?: string; term?: string;
  /** oxirgi tahrir sanasi, YYYY-MM-DD */
  edited?: string;
}
export interface GpZone extends GpInfo { id: string; color: string; /** koʻpburchaklar: [tashqi halqa, teshiklar…]; halqalar ochiq (oxirgi nuqta takrorlanmaydi) */ polys: LngLat[][][] }
export interface GpPart { id: string; color: string; raw: Record<string, unknown>; polys: LngLat[][][] }
export interface Genplan { zones: GpZone[]; tiles: number; failed: number; z: number; /** yuklangan sana */ at: string }

const nk = (k: string): string => k.toLowerCase().replace(/[^a-z0-9]/g, '');
const STRATEGY = new Set(['konservatsiya', 'rekonstruksiya', 'renovatsiya']);
/** koʻcha koridorini bildiruvchi funksiya nomlari: «Qizil_chiziqlar» (Toshkent), «Ko'cha va yo'llar» (Qamashi) */
/** Koʻcha koridori nomlari (02.12, 16 shahar plitkasi): Toshkent `Qizil_chiziqlar`; Buxoro, Fargʻona, Termiz `Qizil_chiziq`;
 *  Andijon, Chirchiq, Guliston, Jizzax, Namangan, Navoiy, Nukus, Qarshi, Urganch `Yol_qizil_chiziq`; Qamashi `Ko'cha va yo'llar`. */
const STREET = /^(yol)?qizilchiziq|^kochavayol/;
export const isStreetFn = (fn: string): boolean => STREET.test(nk(fn));
/** manbadagi yozuvni oʻqiladigan koʻrinishga: `Aholi_yashash_joyi` → «Aholi yashash joyi» */
export const gpLabel = (s: string): string => s.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

/** `props_json` → zona pasporti. Kalitlar registr va tinish belgilarisiz solishtiriladi; boʻsh va 0 qiymatlar tashlanadi */
export function gpInfo(raw: Record<string, unknown>): GpInfo {
  const m = new Map<string, unknown>();
  for (const [k, v] of Object.entries(raw)) if (v !== null && v !== undefined && v !== '' && !m.has(nk(k))) m.set(nk(k), v);
  const str = (...ks: string[]): string | undefined => { for (const k of ks) { const v = m.get(k); if (typeof v === 'string' && v.trim()) return v.trim(); if (typeof v === 'number' && Number.isFinite(v)) return String(v); } return undefined; };
  const num = (prefix: string): number | undefined => { for (const [k, v] of m) if (k.startsWith(prefix)) { const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); if (Number.isFinite(n) && n > 0) return n; } return undefined; };
  let fn = str('funksiya') ?? '', strategy = str('strategiya');
  if (!strategy && STRATEGY.has(nk(fn))) { strategy = fn; fn = ''; }   // Samarqand: «funksiya» ustunida strategiya yozilgan
  if (strategy) strategy = strategy.charAt(0).toUpperCase() + strategy.slice(1);
  const ed = m.get('lastediteddate'), t = typeof ed === 'number' ? ed : Number(ed), ms = Number.isFinite(t) && t > 0 ? (t < 1e11 ? t * 1000 : t) : NaN;
  const o: GpInfo = { fn, street: isStreetFn(fn), strategy, work: str('strategiyaishlarituri'), core: str('hudud'), floors: num('qavatlilik'), cover: num('qurilishmaydoniningyermaydon'), far: num('umumiymaydonningyermaydoniga'),
    ha: num('maydoni'), mahalla: str('mahallanomi'), district: str('district', 'tumannomi'), region: str('regionname'), seismic: num('seysmologikzonasi'), status: str('holati'), term: str('muddati'),
    edited: Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : undefined };
  for (const k of Object.keys(o) as (keyof GpInfo)[]) if (o[k] === undefined) delete o[k];
  return o;
}

const open = (r: LngLat[]): LngLat[] => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r);

/** Bitta plitka → boʻlaklar (plitka chegarasida kesilgan koʻpburchaklar; `mergeGenplan` ularni `id` boʻyicha birlashtiradi) */
export function parseGenplanTile(buf: Uint8Array, z: number, x: number, y: number): GpPart[] {
  const L = new VectorTile(new PbfReader(buf)).layers.genplan; if (!L) return [];
  const n = 2 ** z, out: GpPart[] = [];
  for (let i = 0; i < L.length; i++) {
    const ft = L.feature(i); if (ft.type !== 3) continue;
    const toLL = (p: { x: number; y: number }): LngLat => { const X = (x + p.x / ft.extent) / n, Y = (y + p.y / ft.extent) / n; return [X * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI]; };
    const polys = classifyRings(ft.loadGeometry()).map(rs => rs.map(r => r.map(toLL))).filter(p => p[0] && p[0].length >= 4);
    if (!polys.length) continue;
    const P = ft.properties as Record<string, unknown>; let raw: Record<string, unknown> = {};
    try { const j = JSON.parse(String(P.props_json ?? '{}')); if (j && typeof j === 'object' && !Array.isArray(j)) raw = j as Record<string, unknown>; } catch { /* buzuq JSON — atributsiz zona */ }
    const color = String(P.color ?? '');
    out.push({ id: String(P.id ?? ft.id ?? `${z}/${x}/${y}/${i}`), color: /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : '#9A9A9A', raw, polys });
  }
  return out;
}

/** Boʻlaklarni `id` boʻyicha birlashtirish: qoʻshni plitkalardagi qismlar bitta koʻpburchakka (plitka choki qizil chiziq boʻlib koʻrinmasligi uchun) */
export function mergeGenplan(parts: GpPart[]): GpZone[] {
  const by = new Map<string, GpPart[]>();
  for (const p of parts) { const l = by.get(p.id); if (l) l.push(p); else by.set(p.id, [p]); }
  const out: GpZone[] = [];
  for (const [id, ps] of by) {
    let polys = ps[0].polys;
    if (ps.length > 1) { try { polys = polygonClipping.union(...(ps.map(p => p.polys) as unknown as [MultiPolygon, ...MultiPolygon[]])) as unknown as LngLat[][][]; } catch { polys = ps.flatMap(p => p.polys); } }
    out.push({ id, color: ps[0].color, ...gpInfo(ps[0].raw), polys: polys.map(poly => poly.map(open)) });
  }
  return out;
}

/** bbox (janub, gʻarb, shimol, sharq) uchun bosh reja zonalari. Soʻrovlar 6 tadan parallel (davlat serveriga ortiqcha yuk bermaslik uchun).
 *  Ayrim plitka kelmasa — `failed` da sanaladi; hech biri kelmasa — xato */
export async function fetchGenplan(bb: BBox, f: typeof fetch = fetch, z0 = GENPLAN_Z): Promise<Genplan> {
  let z = z0, r = tileRange(bb, z);
  while ((r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1) > GENPLAN_MAX_TILES && z > GENPLAN_MIN_Z) r = tileRange(bb, --z);
  const list: { x: number; y: number }[] = [];
  for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) list.push({ x, y });
  if (list.length > GENPLAN_MAX_TILES) throw new Error('Bosh reja: hudud juda katta — radiusni kichraytiring');
  const parts: GpPart[] = []; let failed = 0, next = 0;
  const worker = async (): Promise<void> => {
    for (let i = next++; i < list.length; i = next++) {
      const t = list[i];
      try { const res = await f(genplanUrl(z, t.x, t.y)); if (!res.ok) { failed++; continue; } const buf = new Uint8Array(await res.arrayBuffer()); if (buf.length) parts.push(...parseGenplanTile(buf, z, t.x, t.y)); }
      catch { failed++; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, list.length) }, worker));
  if (failed === list.length) throw new Error('Bosh reja maʼlumoti yuklanmadi');
  return { zones: mergeGenplan(parts), tiles: list.length, failed, z, at: new Date().toISOString().slice(0, 10) };
}

const inRing = (p: LngLat, r: LngLat[]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** Nuqta qaysi zonada (koʻcha koridori ustun: u boshqa zona ustidan chizilgan boʻlishi mumkin) */
export function gpAt(zones: GpZone[], p: LngLat): GpZone | null {
  const hit = zones.filter(zn => zn.polys.some(poly => inRing(p, poly[0]) && !poly.slice(1).some(h => inRing(p, h))));
  return hit.find(zn => zn.street) ?? hit[0] ?? null;
}

/* ---------- foydalanuvchi qatlami sifatida (rang, afsona, tanlash, varaq — `core/userlayers` mexanizmi) ---------- */
export const GP_STREET_LABEL = 'Qizil chiziq — koʻcha koridori', GP_NONE_LABEL = 'Funksiya koʻrsatilmagan';
/** Zona toifasi nomi: koʻcha koridori → funksiya → strategiya (Samarqand) → «koʻrsatilmagan» */
export const gpCat = (z: GpInfo): string => (z.street ? GP_STREET_LABEL : z.fn ? gpLabel(z.fn) : z.strategy ? gpLabel(z.strategy) : GP_NONE_LABEL);
export const isGenplanLayer = (m: Pick<UserLayerMeta, 'file'>): boolean => m.file === GENPLAN_SITE;
/** Qatlam loyiha joyini qoplaydimi: soʻralgan hudud markazi qatlam qutisi ichida (02.12: egasi joyni koʻchirgach, qatlam
 *  Amir Temur xiyobonida qolib ketdi). Siyrak joyda zona qutisi soʻralgan hududdan kichik boʻlishi mumkin — shuning uchun maydon emas, markaz.
 *  `bb` — [s, w, n, e], `m.bbox` — [w, s, e, n]. */
export function gpCovers(m: Pick<UserLayerMeta, 'bbox'>, bb: BBox): boolean {
  const [w, s, e, n] = m.bbox, lat = (bb[0] + bb[2]) / 2, lng = (bb[1] + bb[3]) / 2;
  return lng >= w && lng <= e && lat >= s && lat <= n;
}

/** Zonalar → qatlam tavsifi va obyektlar. Toifa — `zona` maydoni, rang — manbadagi rang; koʻcha koridori roʻyxat boshida.
 *  Obyekt atributlari — faqat manbada borlari. Zona yoʻq boʻlsa — null */
export function genplanLayer(g: Genplan, name: string): { meta: Omit<UserLayerMeta, 'id' | 'added'>; features: ULFeature[] } | null {
  if (!g.zones.length) return null;
  const r2 = (v: number) => Math.round(v * 100) / 100, cats = new Map<string, ULCat>();
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const features: ULFeature[] = g.zones.map(z => {
    const zona = gpCat(z), c = cats.get(zona);
    if (c) c.n++; else cats.set(zona, { v: zona, label: zona, color: parseInt(z.color.slice(1), 16), on: true, n: 1 });
    for (const poly of z.polys) for (const p of poly[0]) { if (p[0] < w) w = p[0]; if (p[0] > e) e = p[0]; if (p[1] < s) s = p[1]; if (p[1] > n) n = p[1]; }
    const all: Props = { zona, strategiya: z.strategy ?? null, ish_turi: z.work ? gpLabel(z.work) : null, hudud: z.core ? gpLabel(z.core) : null, qavat: z.floors ?? null, zichlik_foiz: z.cover ?? null, far: z.far ?? null,
      maydon_ga: z.ha != null ? r2(z.ha) : null, mahalla: z.mahalla ?? null, tuman: z.district ?? null, viloyat: z.region ?? null, seysmik_ball: z.seismic ?? null, holati: z.status ?? null, muddati: z.term ?? null, tahrir: z.edited ?? null };
    const p: Props = {}; for (const [k, v] of Object.entries(all)) if (v !== null) p[k] = v;
    return { polys: z.polys, p };
  });
  const list = [...cats.values()].sort((a, b) => (a.v === GP_STREET_LABEL ? -1 : b.v === GP_STREET_LABEL ? 1 : b.n - a.n)).slice(0, 40);
  return { features, meta: { name, kind: 'yer', file: GENPLAN_SITE, count: features.length, bbox: [w, s, e, n], visible: true, opacity: 0.6, catField: 'zona', cats: list, nameField: null, heightField: null, floorsField: null, colorBy: 'toifa', color: 0x9a9a9a, labels: false } };
}
