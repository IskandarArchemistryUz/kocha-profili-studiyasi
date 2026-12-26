/**
 * 05.12 (egasi: «Bogʻshunos Master rejadagi uchastka va obodonlashtirish (park, hovli) hududlarini olsin — yoʻl qoʻyib boʻlmaydigan
 * xato»): loyiha ichida (?p=) ochilgan Bogʻshunos uchun Master reja hujjatidan hudud nomzodlari — park dahalari, turar joy
 * dahalari hovlilari (daha − binolar izi), butun uchastka. Bogʻ chegarasi geografik koordinatada (LngLat).
 */
import { mpolyGap } from './masofa';
import polygonClipping, { type Polygon, type MultiPolygon } from 'polygon-clipping';
import { bufferLocal } from '../core/limits';
import type { Project } from '../core/doc';
import { computePlan, offsetLine } from '../core/plan';
import { profileById, profileWidth, setUserProfiles, type PartKind } from '../core/profiles';
import { frame, area, type XY } from '../core/geo';
import type { BgData, BgFeat } from './types';

export type LL = [number, number];
export interface MrCand { id: string; name: string; kind: 'park' | 'hovli' | 'blok' | 'uchastka'; ring: LL[]; ha: number }

const RES = new Set(['turar', 'yakka', 'aralash']);
const close = (r: XY[]): [number, number][] => { const o = r.map(p => [p[0], p[1]] as [number, number]); const a = o[0], b = o[o.length - 1]; return a[0] === b[0] && a[1] === b[1] ? o : [...o, a]; };
const open = (r: [number, number][]): XY[] => { const o = r.map(p => [p[0], p[1]] as XY); const a = o[0], b = o[o.length - 1]; return a && b && a[0] === b[0] && a[1] === b[1] ? o.slice(0, -1) : o; };

type PCRing = [number, number][];
const netOf = (p: PCRing[]): number => area(open(p[0])) - p.slice(1).reduce((t, q) => t + area(open(q)), 0);
const biggest = (mp: MultiPolygon): PCRing[] | null => (mp.filter(p => p[0].length >= 4).sort((a, b) => netOf(b as PCRing[]) - netOf(a as PCRing[]))[0] as PCRing[] | undefined) ?? null;
/** Binolar «kamari» qalinligi: shu kenglikkacha boʻlgan oraliqlar (binolar orasi) hovli chegarasini koʻchaga chiqarmaydi (m) */
const KAMAR = 9;
/**
 * Hovli: turar joy dahasi halqasidan binolar izi ayiriladi; eng katta yaxlit boʻlak (≥ 300 m²) — hovli.
 * 16.12 3-tur (egasi: «uchastkadan tashqari faqat ulangan koʻcha qismi qoladi; bizga faqat landshaft uchastkasi kerak»):
 * blokning koʻcha tomondagi chetlari (binolar orqasi) olinadi — morfologik yopish: binolar KAMAR m ga kengaytirib ayiriladi
 * (oraliqlar yopiladi), ichki boʻlak qaytadan KAMAR m ga kengaytirilib, bino izlarisiz blok bilan kesishtiriladi.
 */
function courtyard(block: XY[], foot: XY[][]): { ring: XY[]; net: number } | null {
  try {
    const B: Polygon = [close(block)];
    const cut = foot.length ? polygonClipping.difference(B, ...foot.map(f => [close(f)] as Polygon)) : [B];
    const best0 = biggest(cut); if (!best0 || netOf(best0) < 300) return null;
    if (!foot.length) return { ring: open(best0[0]), net: netOf(best0) };
    const fat = foot.flatMap(f => bufferLocal(f, KAMAR, true));
    const inner = biggest(polygonClipping.difference(B, ...fat));
    if (!inner || netOf(inner) < 300) return { ring: open(best0[0]), net: netOf(best0) };
    const back = bufferLocal(open(inner[0]), KAMAR, true), base: MultiPolygon = [best0 as Polygon];
    // yopish natijasi boʻlak tanlash uchun: hovlidan yopish yetmagan yirik boʻlaklar (koʻcha tomondagi chetlar, ≥ 60 m²) olinadi;
    // mayda boʻlaklar (burchaklardagi yoysimon qoldiqlar) qoladi — burchaklar toʻgʻri saqlanadi
    const strips = polygonClipping.difference(base, ...back).filter(q => netOf(q as PCRing[]) >= 60);
    const best = biggest(strips.length ? polygonClipping.difference(base, ...strips) : base);
    return best && netOf(best) >= 300 ? { ring: open(best[0]), net: netOf(best) } : { ring: open(best0[0]), net: netOf(best0) };
  } catch { return null; }
}

/** Master reja bilan bir xil daha kodi (core/units.ts: D-<blockKey+1>, parsellarda D-<blockKey+1>.<n>) */
export function blockCode(blocks: ReturnType<typeof computePlan>['blocks'], i: number): string {
  const b = blocks[i]; if (!b) return `D-${i + 1}`;
  if (!b.parcelId) return `D-${b.blockKey + 1}`;
  let n = 0;
  for (let j = 0; j <= i; j++) if (blocks[j].blockKey === b.blockKey) n++;
  return `D-${b.blockKey + 1}.${n}`;
}

/** 22.12: loyihaning oʻz koʻcha profillari — Bogʻshunos alohida sahifa, Master reja xotirasi unda yoʻq; bularsiz blok va hovlilar boshqa oʻlchamda chiqardi */
const ownProfiles = (doc: Project) => setUserProfiles(doc.profiles);

export function mrCandidates(doc: Project): MrCand[] {
  ownProfiles(doc);
  const fr = frame(doc.origin), out: MrCand[] = [];
  const toLL = (r: XY[]): LL[] => r.map(p => fr.toGeo(p) as LL);
  const site = doc.site?.rings[0];
  let blocks: ReturnType<typeof computePlan>['blocks'] = [];
  try { blocks = computePlan(doc).blocks; } catch { blocks = []; }
  const foot = doc.buildings.filter(b => b.floors > 0).map(b => b.footprint.map(fr.toLocal));
  const idx = new Map<number, number>();
  blocks.forEach((b, i) => {
    const n = (idx.get(b.blockKey) ?? 0) + 1; idx.set(b.blockKey, n);
    const ring = b.rings[0]; if (!ring || ring.length < 3) return;
    const name = b.parcelId ? `D-${b.blockKey + 1}.${n}` : `D-${b.blockKey + 1}`;
    if (b.use === 'yashil') out.push({ id: `park:${i}`, name: `Park · ${name}`, kind: 'park', ring: toLL(ring), ha: area(ring) / 10000 });
    else if (RES.has(b.use)) {
      const inside = foot.filter(f => f.some(p => pointIn(p, ring)));
      const y = courtyard(ring, inside); if (y) out.push({ id: `hovli:${i}`, name: `Hovli · ${name}`, kind: 'hovli', ring: toLL(y.ring), ha: y.net / 10000 });
    }
  });
  if (site && site.length >= 3) out.push({ id: 'uchastka', name: 'Loyiha uchastkasi', kind: 'uchastka', ring: site.map(p => [p[0], p[1]] as LL), ha: area(site.map(fr.toLocal)) / 10000 });
  return out;
}

/** URL `?blk=` parametrini `computePlan(doc).blocks` indeksiga oʻgirish */
export function parseBlk(search: string): number | null {
  const raw = new URLSearchParams(search).get('blk');
  if (raw == null || !/^\d+$/.test(raw.trim())) return null;
  const n = Number(raw.trim());
  return Number.isSafeInteger(n) ? n : null;
}

/** `blk` dahada hovli chiqmaganda (courtyard() null yoki boshqa vazifa): blok chegarasidan nomzod */
export function mrBlockCand(doc: Project, bi: number): MrCand | null {
  ownProfiles(doc);
  let blocks: ReturnType<typeof computePlan>['blocks'] = [];
  try { blocks = computePlan(doc).blocks; } catch { return null; }
  const b = blocks[bi], ring = b?.rings[0];
  if (!b || !ring || ring.length < 3) return null;
  const fr = frame(doc.origin), code = blockCode(blocks, bi);
  const kind: MrCand['kind'] = b.use === 'yashil' ? 'park' : RES.has(b.use) ? 'hovli' : 'blok';
  const pref = kind === 'park' ? 'Park' : kind === 'hovli' ? 'Hovli' : 'Daha';
  return { id: `${kind}:${bi}`, name: `${pref} · ${code}`, kind, ring: ring.map(p => fr.toGeo(p) as LL), ha: area(ring) / 10000 };
}

/**
 * Master rejadan ochilganda qaysi hududni tanlash:
 * - `blk` bor boʻlsa: `hovli:<blk>` / `park:<blk>`, topilmasa — blok chegarasi (`fallback: true`); jim parkka oʻtmaydi.
 * - `blk` yoʻq boʻlsa: saqlangan hudud boʻlsa — null (oʻsha qoladi); boʻlmasa — eng katta hovli, hovli yoʻq boʻlsa park.
 */
export function selectMrCand(doc: Project, cands: MrCand[], blk: number | null, hasSite: boolean): { cand: MrCand; fallback: boolean; fromBlk: boolean } | null {
  if (blk != null) {
    const exact = cands.find(c => c.id === `hovli:${blk}` || c.id === `park:${blk}`);
    if (exact) return { cand: exact, fallback: false, fromBlk: true };
    const fb = mrBlockCand(doc, blk);
    return fb ? { cand: fb, fallback: true, fromBlk: true } : null;
  }
  if (hasSite) return null;
  const pick = [...cands].filter(c => c.kind === 'hovli').sort((a, b) => b.ha - a.ha)[0]
    ?? cands.find(c => c.kind === 'park')
    ?? null;
  return pick ? { cand: pick, fallback: false, fromBlk: false } : null;
}

export interface MapInitView {
  center: LL;
  zoom: number;
  bounds?: [LL, LL];
}

/** Halqa koordinatalaridan geografik chegara va markaz */
export function ringBounds(ring: LL[]): { bounds: [LL, LL]; center: LL } | null {
  if (!ring.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ring) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (!Number.isFinite(x0)) return null;
  return { bounds: [[x0, y0], [x1, y1]], center: [(x0 + x1) / 2, (y0 + y1) / 2] };
}

/**
 * Xarita yaratilishidan oldingi boshlangʻich kamera (sukut Amir Temur koʻrinmasin):
 * 1) Tanlangan hudud (`siteRing`) boʻlsa — uning chegarasi (`bounds`) va markazi;
 * 2) Aks holda Master reja hujjati (`doc`) boʻlsa — loyiha uchastkasi (`doc.site`) yoki `doc.origin`;
 * 3) Aks holda saqlangan / sukut `fallbackCenter`, `fallbackZoom`.
 */
export function initialMapView(
  siteRing: LL[] | null,
  doc: Pick<Project, 'origin' | 'site'> | null,
  fallbackCenter: LL,
  fallbackZoom: number,
): MapInitView {
  if (siteRing?.length) {
    const rb = ringBounds(siteRing);
    if (rb) {
      const hasSpan = rb.bounds[1][0] > rb.bounds[0][0] || rb.bounds[1][1] > rb.bounds[0][1];
      return { center: rb.center, zoom: 17, ...(hasSpan ? { bounds: rb.bounds } : {}) };
    }
  }
  if (doc) {
    const sr = doc.site?.rings?.[0] as LL[] | undefined;
    if (sr?.length) {
      const rb = ringBounds(sr);
      if (rb) {
        const hasSpan = rb.bounds[1][0] > rb.bounds[0][0] || rb.bounds[1][1] > rb.bounds[0][1];
        return { center: rb.center, zoom: 15, ...(hasSpan ? { bounds: rb.bounds } : {}) };
      }
    }
    if (doc.origin && Number.isFinite(doc.origin[0]) && Number.isFinite(doc.origin[1])) {
      return { center: [doc.origin[0], doc.origin[1]], zoom: 15 };
    }
  }
  return { center: fallbackCenter, zoom: fallbackZoom };
}

function pointIn(p: XY, r: XY[]): boolean {
  let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c;
}

/**
 * 16.12 prototip (egasi: «Master rejadan Bogʻshunosga oʻtgach hovlidan tashqari atrofdagi binolar, seksiyalar koʻrinsin;
 * hovli landshafti detalli jihozlar bilan, 3D da ham»; 16.12 2-tur: «faqat tanlangan blok, qolgan atrof kerak emas»): tanlangan
 * kvartal konteksti — faqat kvartal ichidagi binolar (seksiyalar)
 * (qavat, balandlik) va Master reja hovli landshafti (core/landscape: qoplama, maysa, yoʻlaklar, maydonchalar jihozlari bilan,
 * daraxtlar, yongʻin yoʻlagi). Hammasi geografik koordinatada (LngLat) — Bogʻshunos oʻz kadrida mahalliyga oʻgiradi.
 */
export interface MrBld { id: string; ring: LL[]; floors: number; h: number; z0: number; inBlock: boolean; res: boolean; name?: string }
export interface MrYardLL {
  paving: LL[][][]; green: LL[][][]; paths: LL[][][]; fire: LL[][][];
  /** 16.12: hovlida yongʻin yoʻlagi talab qilinadigan eng baland bino (m, 666-band H ≥ 28 m); 0 — talab yoʻq. Yoʻlak joylanmagan boʻlsa ham */
  fireH?: number;
  play: { kind: string; ring: LL[]; area: number; kit: { c: string; f?: LL[]; l?: LL[] }[] }[];
  kit: { c: string; f?: LL[]; l?: LL[] }[];
  sport: { k: string; ring: LL[]; lines: LL[][] }[];
  trees: LL[];
  /** hovliga kirishlar: arka, binolar oraligʻi, podyezd — p nuqta, d hovli tomon yoʻnalish */
  entries: { kind: string; p: LL; q: LL }[];
  areas: { paving: number; green: number; play: number; paths: number };
}
/** Blok atrofidagi koʻcha boʻlaklari (profil qismlari boʻyicha): k — qism turi, mp — koʻpburchaklar (LngLat) */
export interface MrStreetPart { k: PartKind; mp: LL[][][] }
export interface MrCtx { garages?: LL[][]; block: number; blds: MrBld[]; yard: MrYardLL | null; pop: number; /** hovli uchastkasi (koʻcha chetlarisiz) */ blockRing: LL[]; /** butun blok (koʻchalar orasidagi) — 3D da yer, binolar tagi va koʻchagacha yopiq */ blockOuter: LL[]; /** 16.12 3-tur: blokka tutash koʻchalar (qatnov, trotuar, yashil…), blokdan 45 m gacha */ streets: MrStreetPart[]; /** 16.12: butun blok landshafti (hovlidan tashqari old hovlilar ham) — albom konteksti */ land?: { paving: LL[][][]; green: LL[][][]; paths: LL[][][] }; /** koʻcha atrofi yeri — blokdan 45 m bufer (koʻchalar shu ustida; blok cheti bilan koʻcha orasida ochiq joy qolmaydi) */ ground: LL[][][] }

/** Blokka tutash koʻchalar profil qismlari bilan (mahalliy): koʻtarilgan qismlar (trotuar, yashil, ajratuvchi) qatnov qismlaridan ayiriladi — chorrahada ustma-ust tushmaydi */
function blockStreets(doc: Project, bring: XY[], fr: ReturnType<typeof frame>): { k: PartKind; mp: XY[][][] }[] {
  const ROAD = new Set<PartKind>(['qatnov', 'parkovka', 'avtobus', 'tramvay', 'velo']);
  const near = (ax: XY[], hw: number) => ax.some(p => bring.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < hw + 60)) && bring.some(q => distSeg(q, ax) <= hw + 2);
  const clipMP = bufferLocal(bring, 45, true) as MultiPolygon;
  const parts: { k: PartKind; mp: MultiPolygon }[] = [];
  for (const st of doc.streets) {
    const prof = profileById(st.profile), W = profileWidth(prof), ax = st.axis.map(fr.toLocal); if (ax.length < 2 || !near(ax, W / 2)) continue;
    let off = -W / 2;
    for (const pt of prof.parts) {
      const a = offsetLine(ax, off), b = offsetLine(ax, off + pt.w).reverse(); off += pt.w;
      const ring = [...a, ...b]; if (ring.length < 3) continue;
      try { const mp = polygonClipping.intersection([close(ring)] as Polygon, clipMP); if (mp.length) parts.push({ k: pt.k, mp }); } catch { /* sukut */ }
    }
  }
  if (!parts.length) return [];
  const roads = parts.filter(p => ROAD.has(p.k)).map(p => p.mp), roadU = roads.length ? polygonClipping.union(roads[0], ...roads.slice(1)) : [];
  const out: { k: PartKind; mp: XY[][][] }[] = [];
  const toXY = (mp: MultiPolygon): XY[][][] => mp.map(pg => pg.map(r => open(r as PCRing)));
  for (const p of parts) {
    let mp = p.mp;
    if (!ROAD.has(p.k) && roadU.length) { try { mp = polygonClipping.difference(mp, roadU); } catch { /* sukut */ } }
    if (mp.length) out.push({ k: p.k, mp: toXY(mp) });
  }
  return out;
}
const distSeg = (p: XY, ax: XY[]): number => { let d = Infinity; for (let i = 1; i < ax.length; i++) { const a = ax[i - 1], b = ax[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); d = Math.min(d, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)); } return d; };

export async function mrCtx(doc: Project, id: string): Promise<MrCtx | null> {
  const m = /^(?:hovli|park|blok):(\d+)$/.exec(id); if (!m) return null;
  ownProfiles(doc);
  const bi = +m[1], fr = frame(doc.origin);
  let blocks: ReturnType<typeof computePlan>['blocks'] = [];
  try { blocks = computePlan(doc).blocks; } catch { return null; }
  const bring = blocks[bi]?.rings[0]; if (!bring) return null;
  // 3-tur: kontekst chegarasi — hovli uchastkasi (koʻcha tomondagi chetlarsiz); binolar — butun blokdagilar (shaffof)
  const footAll = doc.buildings.filter(b => b.floors > 0).map(b => b.footprint.map(fr.toLocal)).filter(f => f.some(p => pointIn(p, bring)));
  const ring = courtyard(bring, footAll)?.ring ?? bring;
  const LLr = (r: XY[]): LL[] => r.map(p => fr.toGeo(p) as LL);
  const LLm = (mp: XY[][][]): LL[][][] => mp.map(pg => pg.map(LLr));
  const { bLevels } = await import('../core/levels');
  const near = (f: XY[]) => f.some(p => pointIn(p, bring));   // 16.12 2-tur: faqat blok ichidagilar
  const blds: MrBld[] = [];
  for (const b of doc.buildings) {
    if (!(b.floors > 0) || b.footprint.length < 3) continue;
    const f = b.footprint.map(fr.toLocal); if (!near(f)) continue;
    let h = b.floors * doc.settings.floorHeight, z0 = 0;
    try { const L = bLevels(doc.settings, b); h = L.h; z0 = L.z0; } catch { /* sukut */ }
    blds.push({ id: b.id, ring: b.footprint.map(p => [p[0], p[1]] as LL), floors: b.floors, h, z0, inBlock: f.some(p => pointIn(p, bring)), res: RES.has(b.use as string), name: (b as { name?: string }).name });
  }
  let yard: MrYardLL | null = null, land: MrCtx['land'];
  try {
    const { landscape } = await import('../core/landscape');
    const y = landscape(doc).find(q => q.block === bi);
    // hovli uchastkasiga kesish: qoplama/maysa/yoʻlak/yongʻin yoʻlagi — kesishma; maydoncha/sport/jihoz/daraxt — markazi ichida boʻlsa
    const H: Polygon = [close(ring)], clip = (mp: XY[][][]): XY[][][] => { try { return polygonClipping.intersection(mp.map(pg => pg.map(close)) as MultiPolygon, H).map(pg => pg.map(r => open(r as PCRing))); } catch { return mp; } };
    const cen = (r: XY[]): XY => r.reduce((t, p) => [t[0] + p[0] / r.length, t[1] + p[1] / r.length], [0, 0]) as XY;
    const inH = (r: XY[] | undefined) => !!r?.length && pointIn(cen(r), ring);
    const mpA = (mp: XY[][][]) => mp.reduce((t, pg) => t + area(pg[0]) - pg.slice(1).reduce((u, h) => u + area(h), 0), 0);
    if (y) land = { paving: LLm(y.paving), green: LLm(y.green), paths: LLm(y.paths) };
    if (y) {
      const paving = clip(y.paving), green = clip(y.green), paths = clip(y.paths), fire = y.fire ? clip(y.fire.turns?.length ? [...y.fire.lane, ...y.fire.turns] : y.fire.lane) : [];   // 22.12: boshi berk uchdagi aylanish maydonchasi ham yoʻlakning qismi
      const play = y.play.filter(p => inH(p.ring)), sport = (y.sport ?? []).filter(q => inH(q.ring)), kit = (y.kit ?? []).filter(k => inH(k.f ?? k.l));
      yard = {
        paving: LLm(paving), green: LLm(green), paths: LLm(paths), fire: LLm(fire), fireH: y.fire ? +y.fire.hmax.toFixed(1) : 0,
        play: play.map(p => ({ kind: p.kind, ring: LLr(p.ring), area: p.area, kit: (p.kit ?? []).map(k => ({ c: k.c, ...(k.f ? { f: LLr(k.f) } : {}), ...(k.l ? { l: LLr(k.l) } : {}) })) })),
        kit: kit.map(k => ({ c: k.c, ...(k.f ? { f: LLr(k.f) } : {}), ...(k.l ? { l: LLr(k.l) } : {}) })),
        sport: sport.map(q => ({ k: q.k, ring: LLr(q.ring), lines: q.lines.map(LLr) })),
        trees: y.trees.filter(p => pointIn(p, ring)).map(p => fr.toGeo(p) as LL),
        entries: (y.entries ?? []).map(e => ({ kind: e.kind, p: fr.toGeo(e.p) as LL, q: fr.toGeo([e.p[0] + e.d[0] * 8, e.p[1] + e.d[1] * 8]) as LL })),
        areas: { paving: mpA(paving), green: mpA(green), play: play.reduce((t, q) => t + q.area, 0), paths: mpA(paths) },
      };
    }
  } catch (e) { console.warn('mr yard', e); }
  // aholi: kvartaldagi turar joy binolari (derive bilan bir xil: m2PerPerson)
  let pop = 0;
  try {
    const { deriveMemo } = await import('../core/derive');
    const d = deriveMemo(doc) as unknown as { population?: number; resNet?: number };
    const inRes = blds.filter(b => b.inBlock && b.res), all = doc.buildings.filter(b => b.floors > 0 && RES.has(b.use as string));
    const fa = (rr: LL[], fl: number) => area(rr.map(p => fr.toLocal(p))) * fl;
    const tot = all.reduce((t, b) => t + fa(b.footprint as LL[], b.floors), 0), mine = inRes.reduce((t, b) => t + fa(b.ring, b.floors), 0);
    pop = tot > 0 && d.population ? Math.round(d.population * mine / tot) : 0;
  } catch { pop = 0; }
  let streets: MrStreetPart[] = [];
  try { streets = blockStreets(doc, bring, fr).map(p => ({ k: p.k, mp: LLm(p.mp) })); } catch (e) { console.warn('mr streets', e); }
  let ground: LL[][][] = [];
  try { ground = LLm((bufferLocal(bring, 45, true) as MultiPolygon).map(pg => pg.map(r => open(r as PCRing)))); } catch { ground = []; }
  const garages = (doc.garages ?? []).filter(g => g.kind === 'yer_osti' && g.ring.length >= 3 && mpolyGap(g.ring.map(fr.toLocal), [[bring]]) <= 1e-6).map(g => g.ring);
  return { block: bi, ...(garages.length ? { garages } : {}), blds, yard, pop, blockRing: LLr(ring), blockOuter: LLr(bring), streets, ground, ...(land ? { land } : {}) };
}

/**
 * Master reja konteksti → Bogʻshunos maʼlumoti (mahalliy metrda). Oldingi «Master reja» obyektlari almashtiriladi, shuning uchun
 * saqlangan maʼlumotni yangilashga ham yaraydi. Qaytadi: biror narsa oʻzgardimi (yoʻlak, bino, maydoncha, aholi).
 * 16.12 (egasi: «faqat tanlangan blok, qolgan atrof kerak emas»): OSM binolari olinadi (blok ichidagilari loyihada buziladi), aholi — kvartalniki.
 */
export function mergeMr(d: BgData, X: MrCtx, F: ReturnType<typeof frame>): boolean {
  const MR = 'Master reja', mine = (f: BgFeat) => f.tags?.src === MR, old = JSON.stringify([d.osm.filter(mine), d.pop]), N: BgFeat[] = [];
  const loc = (r: LL[]) => r.map(q => F.toLocal(q) as XY), pg1 = (r: LL[]) => [[loc(r)]], blk = loc(X.blockRing);
  const poly = (k: string, v: string, mp: LL[][][] | undefined, t: Record<string, string> = {}) => { for (const pg of mp ?? []) N.push({ k, v, kind: 'pg', g: [pg.map(loc)], tags: { src: MR, ...t } }); };
  // hovliga kirishlar (arka, binolar oraligʻi, podyezd) — piyoda yoʻlakcha boʻlagi: generator darvoza va manzil sifatida oladi.
  // Kirish yoʻlakchasi chegarani kesib oʻtishi shart: arka/oraliq — koʻcha chetidan hovli ichiga 4 m gacha; podyezd — devordan 2 m tashqarida boshlanib hovliga 6 m
  for (const e of X.yard?.entries ?? []) {
    const p = F.toLocal(e.p) as XY, q = F.toLocal(e.q) as XY, dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1, at = (t: number): XY => [p[0] + dx / n * t, p[1] + dy / n * t];
    let g: XY[];
    if (e.kind === 'podyezd') g = [at(-2), at(6)];
    else { let t0 = -1; for (let t = 0; t <= 60; t += 1) if (pointIn(at(t), blk)) { t0 = t; break; } g = t0 < 0 ? [p, q] : [at(-1), at(t0 + 4)]; }
    N.push({ k: 'highway', v: 'footway', kind: 'ln', g, name: e.kind, tags: { src: MR } });
  }
  // hovli maydonchalari (4-jadval), yongʻin-qutqaruv yoʻlagi va maysa — mavjud obyekt: variantlar ularni saqlaydi, yoʻllar ularga ulanadi
  for (const p of X.yard?.play ?? []) N.push({ k: 'leisure', v: p.kind === 'bolalar' ? 'playground' : p.kind === 'sport' ? 'pitch' : 'mr_zone', kind: 'pg', g: pg1(p.ring), tags: { src: MR, mr: p.kind } });
  poly('mr', 'fire', X.yard?.fire); poly('landuse', 'grass', X.yard?.green);
  // albom va sxemalar uchun kontekst: butun blok va unga tutash koʻcha qismlari (qatnov, trotuar, yashil…)
  poly('mr', 'yer', X.ground); for (const [part, mp] of Object.entries(X.land ?? {})) poly('mr', 'land', mp as LL[][][], { part });
  if (X.blockOuter?.length > 2) N.push({ k: 'mr', v: 'blok', kind: 'pg', g: pg1(X.blockOuter), tags: { src: MR, ...(X.yard?.fireH ? { fireH: String(X.yard.fireH) } : {}) } });
  // maydonchalar jihozlari va sport chiziqlari — rejada, albomda va 3D da saqlanadi
  for (const p of X.yard?.play ?? []) for (const k of p.kit) { if (k.f && k.f.length > 2) N.push({ k: 'mr', v: 'kit', kind: 'pg', g: pg1(k.f), tags: { src: MR, c: k.c } }); if (k.l && k.l.length > 1) N.push({ k: 'mr', v: 'kit', kind: 'ln', g: loc(k.l), tags: { src: MR, c: k.c } }); }
  for (const sp of X.yard?.sport ?? []) for (const l of sp.lines) N.push({ k: 'mr', v: 'kit', kind: 'ln', g: loc(l), tags: { src: MR, c: 'chiziq' } });
  for (const r of X.garages ?? []) N.push({ k: 'mr', v: 'yer_osti', kind: 'pg', g: pg1(r), tags: { src: MR } });
  for (const sp of X.streets ?? []) poly('mr', 'kocha', sp.mp, { part: sp.k });
  for (const b of X.blds) N.push({ k: 'building', v: b.res ? 'apartments' : 'public', kind: 'pg', g: pg1(b.ring), tags: { 'building:levels': String(b.floors), src: MR, ...(b.z0 ? { min_height: String(b.z0) } : {}) } });
  d.osm = [...d.osm.filter(f => !mine(f) && !(f.k === 'building' && f.kind === 'pg')), ...N];
  if (X.pop > 0) { d.pop = [{ p: blk.reduce((a, p) => [a[0] + p[0] / blk.length, a[1] + p[1] / blk.length], [0, 0]) as XY, n: X.pop }]; d.popSrc = 'Master reja aholisi (kvartal)'; }
  return JSON.stringify([N, d.pop]) !== old;
}
