/**
 * 16.12 (egasi: Bogʻshunosni Master reja bilan ulash, 3-band — «Faqat koʻrinish qatlami»):
 * Bogʻshunosda tanlangan hovli varianti Master reja sahnasida (va sahnadan olinadigan varaqlarda) shu hovli landshafti oʻrniga chiziladi.
 * Faqat KOʻRINISH: Master reja hisoblari (yardGreen, 4-jadval, etalon) yardsOf() dan olinadi va oʻzgarmaydi — bu modul faqat sahna
 * buildYards() ga beriladigan nusxani almashtiradi. Maʼlumot brauzer xotirasida: localStorage `bg-mr:<loyiha id>` (bir domen — ikkala sahifa koʻradi).
 */
import polygonClipping, { type MultiPolygon, type Polygon, type Pair } from 'polygon-clipping';
import type { Project } from '../core/doc';
import type { Yard } from '../core/landscape';
import type { KitPart } from '../core/playkit';
import type { frame, XY } from '../core/geo';
import { bufferLocal } from '../core/limits';

type LL = [number, number];
type Frame = ReturnType<typeof frame>;

/** bitta hovli varianti (geo koordinatalarda — Bogʻshunos va Master reja mahalliy tizimlari turlicha) */
export interface BgOverlayItem {
  block: number;
  /** variant nomi va vaqti — Master rejada yorliq uchun */
  name: string; t: string;
  /** hovli uchastkasi chegarasi */
  ring: LL[];
  zones: { k: string; p: LL[][] }[];
  paths: { w: number; g: LL[]; x?: 1 }[];   // x — yongʻin yoʻlagini kesib oʻtish plitasi
  /** 16.12: yaxlit qoplama (yoʻlaklar + tutashma yoylari + oʻtish plitalari) — boʻlsa yoʻl chiziqlari oʻrniga */
  pave?: LL[][][];
  trees: LL[];
}
export interface BgOverlayData { v: 1; items: BgOverlayItem[] }

export const bgKey = (projectId: string): string => `bg-mr:${projectId}`;

/** qattiq qoplama sifatida chiziladigan Bogʻshunos zonalari (qolgan yumshoq zonalar — maysa) */
const HARD = new Set(['maydon', 'workout', 'skeyt', 'suv_oyin', 'suv_maydon', 'avtoturargoh', 'xizmat', 'kattalar', 'xojalik', 'sport_yangi', 'amfiteatr', 'terrasa']);
/** gul / ekin jihozi sifatida (sahnada KitCol ranglari) */
const KIT: Record<string, KitPart['c']> = { gulzor: 'gul', jamoat_bogi: 'ekin', mevazor: 'ekin' };
/** Master reja oʻzi chizadigan zonalar (maydonchalar, yongʻin yoʻlagi) — qayta chizilmaydi */
const SKIP = new Set(['yongin', 'bolalar', 'tajriba']);

export function readBgOverlay(projectId: string): BgOverlayData | null {
  try { const s = localStorage.getItem(bgKey(projectId)); if (!s) return null; const d = JSON.parse(s) as BgOverlayData; return d?.v === 1 && Array.isArray(d.items) ? d : null; } catch { return null; }
}
export function writeBgOverlay(projectId: string, it: BgOverlayItem): void {
  const d = readBgOverlay(projectId) ?? { v: 1, items: [] };
  d.items = [...d.items.filter(x => x.block !== it.block), it];
  localStorage.setItem(bgKey(projectId), JSON.stringify(d));
}
export function dropBgOverlay(projectId: string, block: number): void {
  const d = readBgOverlay(projectId); if (!d) return;
  d.items = d.items.filter(x => x.block !== block);
  if (d.items.length) localStorage.setItem(bgKey(projectId), JSON.stringify(d)); else localStorage.removeItem(bgKey(projectId));
}

/** sahna kaliti uchun imzo: maʼlumot oʻzgarmasa — boʻsh yoki bir xil satr */
export function bgOverlaySig(doc: Project): string {
  try { return localStorage.getItem(bgKey(doc.id)) ?? ''; } catch { return ''; }
}

const close = (r: XY[]): Pair[] => { const o = r.map(p => [p[0], p[1]] as Pair); const a = o[0], b = o[o.length - 1]; if (a && b && (a[0] !== b[0] || a[1] !== b[1])) o.push([a[0], a[1]]); return o; };
const open = (mp: MultiPolygon): XY[][][] => mp.map(poly => poly.map(r => r.slice(0, -1).map(p => [p[0], p[1]] as XY)));
const toMP = (mp: XY[][][]): MultiPolygon => mp.filter(p => p[0]?.length > 2).map(p => p.map(close));
const areaR = (r: XY[]): number => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
const safe = <T>(f: () => T, d: T): T => { try { return f(); } catch { return d; } };

/** yoʻlak chizigʻi → koʻpburchak (segment toʻrtburchaklari + boʻgʻinlarda sakkizburchak) */
function strip(g: XY[], w: number): Polygon[] {
  const h = Math.max(0.6, w) / 2, out: Polygon[] = [];
  for (let i = 1; i < g.length; i++) {
    const a = g[i - 1], b = g[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue;
    const nx = -dy / L * h, ny = dx / L * h;
    out.push([close([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]])]);
  }
  for (const p of g.slice(1, -1)) out.push([close(Array.from({ length: 8 }, (_, i) => [p[0] + Math.cos(i * Math.PI / 4) * h, p[1] + Math.sin(i * Math.PI / 4) * h] as XY))]);
  return out;
}
const pip = (p: XY, r: XY[]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const cen = (r: XY[]): XY => r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length] as XY, [0, 0] as XY);

let memo: { sig: string; yards: Yard[]; origin: unknown; out: Yard[] } | null = null;

/**
 * Sahna uchun hovlilar nusxasi: Bogʻshunos varianti yuborilgan kvartallarda uchastka ichidagi maysa, yoʻlak, daraxt va ekin
 * pushtalari varianti bilan almashtiriladi (Master reja qoplamasi qoladi, variant qattiq zonalari qoʻshiladi). Maydonchalar, sport va yongʻin yoʻlagi — Master rejaniki (meʼyor hisobi oʻsha yerda).
 * Variant yoʻq boʻlsa — oʻsha massiv (sahna keshlari buzilmaydi).
 */
export function bgOverlay(doc: Project, yards: Yard[], fr: Frame): Yard[] {
  const sig = bgOverlaySig(doc); if (!sig) return yards;
  if (memo && memo.sig === sig && memo.yards === yards && memo.origin === doc.origin) return memo.out;
  const d = readBgOverlay(doc.id); if (!d?.items.length) return yards;
  const L = (p: LL): XY => fr.toLocal(p) as XY;
  const out = yards.map(y => {
    const it = d.items.find(x => x.block === y.block); if (!it || y.roofOf || y.social) return y;
    const H = it.ring.map(L); if (H.length < 3) return y;
    // almashtiriladigan joy: uchastka, binolardan 6 m tasma chiqarib (Master reja trotuarlari, podyezd oldi va bino yonidagi maysa qoladi)
    const xs = H.map(p => p[0]), ys = H.map(p => p[1]), x0 = Math.min(...xs) - 40, x1 = Math.max(...xs) + 40, y0 = Math.min(...ys) - 40, y1 = Math.max(...ys) + 40;
    const near = doc.buildings.map(b => b.footprint.map(q => fr.toLocal(q) as XY)).filter(f => f.some(q => q[0] > x0 && q[0] < x1 && q[1] > y0 && q[1] < y1));
    const band = near.flatMap(f => safe(() => bufferLocal(f, 6, true), [] as MultiPolygon));
    const Hm: MultiPolygon = safe(() => band.length ? polygonClipping.difference([[close(H)]], band) : [[close(H)]], [[close(H)]]);
    const minus = (mp: XY[][][]): XY[][][] => open(safe(() => polygonClipping.difference(toMP(mp), Hm), toMP(mp)));
    const hard: Polygon[] = [], kit: KitPart[] = [];
    for (const z of it.zones) {
      if (SKIP.has(z.k)) continue;
      const rs = z.p.map(r => r.map(L)); if (!rs[0] || rs[0].length < 3) continue;
      if (HARD.has(z.k)) hard.push(rs.map(close));
      else if (KIT[z.k]) kit.push({ c: KIT[z.k], f: rs[0] });
    }
    const hardU: MultiPolygon = hard.length ? safe(() => polygonClipping.intersection(polygonClipping.union(hard[0], ...hard.slice(1)), Hm), []) : [];
    // yoʻlak uchlari yongʻin yoʻlagi ichiga biroz kiradi (2D da u ustida chiziladi) — bu yerda yongʻin yoʻlagi bilan kesib olinadi; kesib oʻtish plitasi qoladi
    const pathP = it.paths.filter(p => !p.x).flatMap(p => strip(p.g.map(L), p.w)), crossP = it.paths.filter(p => p.x).flatMap(p => strip(p.g.map(L), p.w));
    const fireM = toMP(y.fire?.lane ?? []);
    let pathU: MultiPolygon = pathP.length ? safe(() => polygonClipping.intersection(polygonClipping.union(pathP[0], ...pathP.slice(1)), Hm), []) : [];
    if (pathU.length && fireM.length) pathU = safe(() => polygonClipping.difference(pathU, fireM), pathU);
    if (crossP.length) pathU = safe(() => polygonClipping.union(pathU, ...crossP), pathU);
    if (it.pave?.length) { const pv = toMP(it.pave.map(pg => pg.map(r => r.map(L)))); pathU = pv.length ? safe(() => polygonClipping.intersection(pv, Hm), pathU) : pathU; }
    // Master reja qoplamasi (podyezd oldi trotuarlari, bino atrofi) saqlanadi — variant yoʻlaklari unga ulanadi
    const pave = toMP(y.paving);
    const greenIn: MultiPolygon = safe(() => polygonClipping.difference(Hm, ...(hardU.length ? [hardU] : []), ...(pave.length ? [pave] : [])), Hm);
    const R = open(Hm), outside = (p: XY): boolean => !R.some(pg => pip(p, pg[0]) && !pg.slice(1).some(h => pip(p, h)));
    return {
      ...y,
      paving: [...y.paving, ...open(hardU)],
      green: [...minus(y.green), ...open(greenIn)],   // greenIn — R ichida
      paths: [...minus(y.paths), ...open(pathU)],
      trees: [...y.trees.filter(outside), ...it.trees.map(L)],
      kit: [...(y.kit ?? []).filter(k => !k.f || outside(cen(k.f))), ...kit.filter(k => k.f && areaR(k.f) > 1)],
    };
  });
  memo = { sig, yards, origin: doc.origin, out };
  return out;
}
