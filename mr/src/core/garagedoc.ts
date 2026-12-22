/**
 * Hujjatdagi yer osti yoki stilobat garajini yakuniy binolarga moslab hisoblash (22.12.2026) — core/garagefit ning loyiha tomoni:
 * talab `derive` bilan bir xil manbadan, lift-zina tugunlari kvartira rejalaridan, kirish va shaxtalar meʼyoriy masofalardan (core/parkenv).
 * Natija — hujjatga yoziladigan yamoq va panel izohlari; kirish belgisi rampa ogʻziga (stilobatda — darvozaga) qoʻyiladi.
 */
import type { Garage, Project } from './doc';
import { frame, type XY } from './geo';
import { planApartments } from './apartments';
import { groupParkingParts } from './derive';
import { fitGarage, garageNotes } from './garagefit';
import { inset } from './generator';
import { autoEntries, entryEnv } from './parkenv';
import { entryChecks, type EntryEnv, type EntryLocal } from './parkentry';
import { sumNeed } from './parking';
import { liftCores, type PlanOpts } from './parkplan';
import { projNorm } from './projnorm';

export interface SizeAsk {
  /** ruxsat etilgan eng katta kontur (mahalliy m) */ A: XY[]; levels: number;
  /** true — sathlar va iz talabga moslanadi; 'sath' — iz oʻzgarmaydi, joy yetmasa sath qoʻshiladi; false — berilgan sathlar bilan */ fit: boolean | 'sath';
}
export type GaragePatch = Partial<Pick<Garage, 'ring' | 'levels' | 'spaces' | 'need' | 'entries' | 'stalls' | 'aisles' | 'ramps' | 'cores' | 'cols'>>;

/** ogʻiz (rampa yoki darvoza) joyining meʼyoriy jarimasi, joy hisobida: 414, 415-bandlardagi har kam masofa uchun 10 + yetmagan metrlar */
const mouthCost = (env: EntryEnv, ug: boolean) => (p: XY) => entryChecks(p, env, ug).reduce((t, c) => t + (c.ok ? 0 : 10 + c.need - c.d), 0);

export function sizeGarage(doc: Project, g: Garage, q: SizeAsk): { patch: GaragePatch; notes: string[] } | null {
  const kind = g.kind; if (kind !== 'yer_osti' && kind !== 'stilobat') return null;
  const fr = frame(doc.origin), toG = (r: XY[]) => r.map(fr.toGeo), G = (qs: XY[][]) => qs.map(toG), ug = kind === 'yer_osti', intl = projNorm(doc) === 'intl';
  const parts = intl ? {} : groupParkingParts(doc, g.grp), need = intl ? null : sumNeed(parts);
  // garaj ustidagi binolar; stilobatning oʻzi garaj qobigʻi, uning ustunlari shu rejadan
  const blds = doc.buildings.filter(b => !(b.gen?.kind === 'stilobat' && b.gen.grp === g.grp)).map(b => b.footprint.map(fr.toLocal));
  const bldCores = planApartments(doc).flatMap(p => { const P = p.layout.plan; return P ? liftCores(P.sections?.length ? P.sections : [P], p.ring) : []; });
  const seen = new Map<XY[], { es: EntryLocal[]; env: EntryEnv }>(), entry = (ring: XY[]) => { let e = seen.get(ring); if (!e) { const x = { ...g, ring: toG(ring) }; e = { es: autoEntries(doc, x), env: entryEnv(doc, x) }; seen.set(ring, e); } return e; };
  const opts = (ring: XY[]): PlanOpts => {
    const { es, env } = entry(ring), r = es.find(e => e.kind === 'rampa');
    return { ...(r ? { entry: { at: r.at, dir: r.dir ?? 0 } } : {}), shafts: es.filter(e => e.kind === 'shaxta').map(e => e.at), shaftOk: p => entryChecks(p, env, true, 'shaxta').every(c => c.ok), avoid: blds, blds, seismic: doc.settings.seismic, bldCores, mouthCost: mouthCost(env, ug) };
  };
  const f = fitGarage({ kind, A: q.A, mod: g.module ?? 'p90', levels: q.levels, need, fit: q.fit, opts }, inset); if (!f) return null;
  let k = 0; const es = entry(f.ring).es.map(e => e.kind === 'shaxta' ? { ...e, at: f.P.shafts[k++] ?? e.at } : f.P.mouth ? { ...e, at: f.P.mouth.at, dir: Math.round(f.P.mouth.dir * 1000) / 1000 } : e);
  return {
    patch: {
      ring: toG(f.ring), levels: f.levels, spaces: f.spaces, ...(need != null ? { need } : {}), stalls: G(f.P.stalls), aisles: G(f.P.aisles), ramps: G(f.P.ramps), cores: G(f.P.cores), cols: G(f.P.cols),
      entries: es.map(e => ({ at: fr.toGeo(e.at), kind: e.kind, ...(e.dir != null ? { dir: e.dir } : {}), ...(e.edge ? { edge: true as const } : {}) })),
    },
    notes: garageNotes(f, parts),
  };
}
