/** Loyiha holati buyruq tilida: daha, bino va koʻcha nomlari, tomonlar. Ushlangan obyekt (Qulf) ham shu yerda taʼriflanadi. */
import { Joylash } from 'virtual:buyruq-joylash';
import type { Project } from '../../core/doc';
import { bkQulf } from '../../core/bkshakl';
import { frame, area, centroid, type XY } from '../../core/geo';
import { profileById, profileWidth } from '../../core/profiles';
import type { Use } from '../../core/uses';
import type { Qulf, Variant } from './tur';

/** Binokordan qaytgan va qulfi ochilmagan binolar (core/bkshakl.ts): oʻlchami, shakli va qavatlari buyruq bilan ham oʻzgarmaydi */
export const qulflangan = (doc: Project, ids: Iterable<string>): string[] => { const s = new Set(ids), fr = frame(doc.origin); return doc.buildings.filter(b => s.has(b.id) && b.bk && bkQulf(b, b.footprint.map(fr.toLocal))).map(b => b.id); };
/** Foydalanuvchiga aytiladigan rad javobi; variant — oʻrniga nima qilsa boʻladi (bosiladigan taklif) */
export class Xato extends Error { constructor(s: string, readonly variant?: Variant[]) { super(s); } }

export const num = (v: unknown, lo: number, hi: number, nom: string, butun = true): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Xato(`${nom}: son kerak`);
  if (butun && !Number.isInteger(v)) throw new Xato(`${nom}: butun son kerak`);
  if (v < lo || v > hi) throw new Xato(`${nom}: ${lo} dan ${hi} gacha boʻlishi kerak, kelgani ${v}`); return v;
};
export const biri = <T extends string>(v: unknown, xs: readonly T[], nom: string): T => { if (!xs.includes(v as T)) throw new Xato(`${nom}: «${String(v)}» roʻyxatda yoʻq`); return v as T; };
export const mos = (v: unknown, xs: string[], nom: string): string[] => {
  if (!Array.isArray(v) || !v.length) throw new Xato(`${nom}: roʻyxat boʻsh`);
  for (const x of v) if (!xs.includes(x)) throw new Xato(`${nom} «${String(x)}» loyihada yoʻq. Bori: ${xs.slice(0, 14).join(', ')}${xs.length > 14 ? ' …' : ''}`); return v as string[];
};

export interface DahaX { i: number; nom: string; vazifa: Use; ga: number; ring: XY[]; c: XY; tomon: string[]; bino: string[]; qavat: [number, number] | null; gfa: number; umn: number; grp: string | null; gen: Record<string, unknown> | null }
export interface BinoX { id: string; nom: string; daha: string | null; vazifa: Use; qavat: number; noturar: number; ring: XY[]; c: XY; tomon: string[]; kochalar: string[]; kind: string }
export interface KochaX { id: string; nom: string; axis: XY[]; profil: string; eni: number; yon: string; /** loyihaga olingan mavjud yoʻl */ osm?: number }
export interface Holat { dahalar: DahaX[]; binolar: BinoX[]; kochalar: KochaX[]; site: XY[]; corridors: XY[][][] }

export const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
export const ichida = (p: XY, r: XY[]): boolean => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; };

/**
 * Bino va koʻcha raqamlari buyruq boshidagi rejadan olinadi va oxirigacha oʻzgarmaydi. Aks holda bitta buyruqda B-3 oʻchirilsa,
 * keyingi amal uchun B-4 «B-3» ga aylanib qolar va xato bino oʻzgarar edi. Yangi obyekt navbatdagi raqamni oladi.
 */
const NOM = { bino: new Map<string, string>(), kocha: new Map<string, string>() };
export function qotir(doc: Project): void {
  NOM.bino = new Map(doc.buildings.map((b, k) => [b.id, `B-${k + 1}`])); NOM.kocha = new Map(doc.streets.map((s, k) => [s.id, `K-${k + 1}`]));
}
const nomi = (m: Map<string, string>, id: string, bosh: string): string => { let n = m.get(id); if (!n) { n = `${bosh}-${m.size + 1}`; m.set(id, n); } return n; };
export const binoNomi = (id: string): string => nomi(NOM.bino, id, 'B');
export const kochaNomi = (id: string): string => nomi(NOM.kocha, id, 'K');

export function holat(doc: Project): Holat {
  if (!NOM.bino.size && !NOM.kocha.size) qotir(doc);
  const e = new Joylash(doc) as any, P = e.plan(), fr = frame(doc.origin), site = (doc.site?.rings[0] ?? []).map(fr.toLocal) as XY[];
  const xs = site.map(p => p[0]), ys = site.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, hx = (Math.max(...xs) - Math.min(...xs)) / 2 || 1, hy = (Math.max(...ys) - Math.min(...ys)) / 2 || 1;
  // tomon: uchastka qutisi markazidan 12 % dan uzoq; markaz — ikki oʻqda ham ≤ 35 %
  const tomon = (c: XY): string[] => { const u = (c[0] - cx) / hx, v = (c[1] - cy) / hy; return [...(v > 0.12 ? ['shimol'] : []), ...(v < -0.12 ? ['janub'] : []), ...(u > 0.12 ? ['sharq'] : []), ...(u < -0.12 ? ['garb'] : []), ...(Math.abs(u) <= 0.35 && Math.abs(v) <= 0.35 ? ['markaz'] : [])]; };
  const kochalar: KochaX[] = doc.streets.map(s => { const ax = s.axis.map(fr.toLocal) as XY[], a = ax[0], b = ax[ax.length - 1], pr = profileById(s.profile); return { id: s.id, nom: kochaNomi(s.id), axis: ax, profil: s.profile, eni: profileWidth(pr), yon: Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 'sharq–gʻarb' : 'shimol–janub', ...(s.osm != null ? { osm: s.osm } : {}) }; });
  const grpNom = new Map<string, string>(); P.blocks.forEach((b: any, i: number) => { const g = b.parcelId ?? b.labelId; if (g) grpNom.set(g, e.unitName(i)); });
  const binolar: BinoX[] = doc.buildings.map(b => { const r = b.footprint.map(fr.toLocal) as XY[], c = centroid(r) as XY;
    const st = kochalar.filter(s => r.some((_, i) => { const m: XY = [(r[i][0] + r[(i + 1) % r.length][0]) / 2, (r[i][1] + r[(i + 1) % r.length][1]) / 2]; for (let j = 1; j < s.axis.length; j++) if (segD(m, s.axis[j - 1], s.axis[j]) <= s.eni / 2 + 12) return true; return false; })).map(s => s.nom);
    return { id: b.id, nom: binoNomi(b.id), daha: b.gen ? grpNom.get(b.gen.grp) ?? null : null, vazifa: b.use, qavat: b.floors, noturar: b.nonRes, ring: r, c, tomon: tomon(c), kochalar: st, kind: b.gen?.kind ?? 'qoʻlda' }; });
  // guruhsiz (qoʻlda chizilgan) bino — qaysi dahada tursa, shunga
  const dahalar: DahaX[] = P.blocks.map((b: any, i: number) => { const nom = e.unitName(i); for (const x of binolar) if (!x.daha && ichida(x.c, b.rings[0])) x.daha = nom;
    const bs = binolar.filter(x => x.daha === nom), res = bs.filter(x => x.kind !== 'stilobat'), gfa = bs.reduce((t, x) => t + Math.abs(area(x.ring)) * x.qavat, 0);
    return { i, nom, vazifa: b.use, ga: b.area / 1e4, ring: b.rings[0], c: b.centroid, tomon: tomon(b.centroid), bino: bs.map(x => x.nom), qavat: res.length ? [Math.min(...res.map(x => x.qavat)), Math.max(...res.map(x => x.qavat))] : null, gfa, umn: gfa / b.area, grp: b.parcelId ?? b.labelId ?? null, gen: e.savedGen(i) }; });
  return { dahalar, binolar, kochalar, site, corridors: P.corridors };
}

/** Ushlangan narsalar: loyihada hozir bor boʻlganlari */
export interface Tutilgan { binolar: BinoX[]; dahalar: DahaX[]; kochalar: KochaX[]; atrof: number[]; yol: number[] }
export function tutilgan(q: Qulf, H: Holat): Tutilgan {
  return { binolar: H.binolar.filter(b => q.bino.includes(b.id)), dahalar: H.dahalar.filter(d => q.daha.includes(d.nom)), kochalar: H.kochalar.filter(k => q.kocha.includes(k.id) || (k.osm != null && q.yol.includes(k.osm))), atrof: q.atrof, yol: q.yol.filter(id => !H.kochalar.some(k => k.osm === id)) };
}
export const boshQulf = (): Qulf => ({ bino: [], kocha: [], daha: [], atrof: [], yol: [] });
