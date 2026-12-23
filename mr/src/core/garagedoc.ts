/**
 * Hujjatdagi avtoturargohni yakuniy binolarga moslab hisoblash (22.12.2026) — core/garagefit va core/yardfit ning loyiha tomoni:
 * talab `derive` bilan bir xil manbadan, lift-zina tugunlari kvartira rejalaridan, kirish va shaxtalar meʼyoriy masofalardan (core/parkenv),
 * hovlidagi ochiq joylar uchun chiqish tomonlari — koʻcha qirralaridan (core/setback).
 * Natija — hujjatga yoziladigan yamoq va panel izohlari; kirish belgisi rampa ogʻziga (stilobatda — darvozaga) qoʻyiladi.
 */
import type { Garage, Project } from './doc';
import { frame, type XY } from './geo';
import { planApartments } from './apartments';
import { groupParkingParts } from './derive';
import { fitGarage, garageNotes, type GarageFit } from './garagefit';
import { avoidRings, keepTrees } from './garajdaraxt';
import { inset } from './generator';
import { autoEntries, entriesLocal, entryEnv } from './parkenv';
import { entryChecks, type EntryEnv, type EntryLocal } from './parkentry';
import { sumNeed } from './parking';
import { liftCores, type PlanOpts } from './parkplan';
import { computePlan } from './plan';
import { profileById, profileWidth } from './profiles';
import { projNorm } from './projnorm';
import { ringDist } from './mlpark';
import { area } from './parkgeo';
import { edgeKinds, type EdgeKind } from './setback';
import { genRing } from './slits';
import { useDef } from './uses';
import { fitYard, type YardBld } from './yardfit';

export interface SizeAsk {
  /** ruxsat etilgan eng katta kontur (mahalliy m) */ A: XY[]; levels: number;
  /** true — sathlar va iz talabga moslanadi; 'sath' — iz oʻzgarmaydi, joy yetmasa sath qoʻshiladi; false — berilgan sathlar bilan */ fit: boolean | 'sath';
  /** yer usti: koʻpi bilan shuncha joy; berilmasa — hovlining 35 % i (savdo markazida — ∞) */ most?: number;
  /** kirish va shaxtalar avtomatik topilmaydi, hujjatdagi oʻrnida qoladi */ own?: boolean;
}
export type GaragePatch = Partial<Pick<Garage, 'ring' | 'levels' | 'spaces' | 'need' | 'entries' | 'stalls' | 'aisles' | 'ramps' | 'cores' | 'cols' | 'islands' | 'trees' | 'sweeps' | 'drive'>>;
/** patch: null — joy sigʻmadi, sababi izohda */
export interface Sized { patch: GaragePatch | null; notes: string[] }

/** ogʻiz (rampa yoki darvoza) joyining meʼyoriy jarimasi, joy hisobida: 414, 415-bandlardagi har kam masofa uchun 10 + yetmagan metrlar */
const mouthCost = (env: EntryEnv, ug: boolean) => (p: XY) => entryChecks(p, env, ug).reduce((t, c) => t + (c.ok ? 0 : 10 + c.need - c.d), 0);

/** Hovlidagi ochiq joylar: toʻsiq — hamma binolar, saqlanadigan mavjud binolar va maktab, MTM, sport hududlari; chiqish — daha qirrasidan koʻchaga */
function sizeYard(doc: Project, g: Garage, q: SizeAsk): Sized | null {
  const plan = computePlan(doc), own = plan.blocks.find(b => (b.parcelId ?? b.labelId) === g.grp); if (!own) return null;
  const fr = frame(doc.origin), G = (qs: XY[][]) => qs.map(r => r.map(fr.toGeo)), norms = projNorm(doc), block = genRing(own.rings[0]).ring;
  const gen = (doc.parcels.find(p => p.id === g.grp) ?? doc.zones.find(z => z.id === g.grp))?.gen, streets = doc.streets.map(s => ({ axis: s.axis.map(fr.toLocal), w: profileWidth(profileById(s.profile)) }));
  const blds: YardBld[] = [
    ...doc.buildings.map(b => ({ ring: b.footprint.map(fr.toLocal), use: b.use === 'avtoturargoh' ? '' : b.use, res: useDef(b.use).res > 0, ...(b.gen?.kind === 'arka' ? { pass: true } : {}) })),
    ...Object.values(doc.keepRings ?? {}).map(r => ({ ring: r.map(fr.toLocal), use: '', res: false })),
    ...plan.blocks.filter(b => b !== own && ['maktab', 'mtm', 'sport'].includes(b.use)).map(b => ({ ring: b.rings[0], use: b.use, res: false, terr: true })),
  ].filter(b => ringDist(b.ring, q.A) < 60);
  const y = fitYard({ block, A: q.A, blds, mod: g.module ?? 'p90', parts: norms === 'intl' ? null : groupParkingParts(doc, g.grp), fit: !!q.fit, most: q.most, norms, street: edgeKinds(block, streets, (gen?.siteEdges as EdgeKind | undefined) ?? doc.siteEdges ?? 'kocha').map(k => k === 'kocha') }), P = y.P;
  return { patch: P && { ring: q.A.map(fr.toGeo), levels: 1, spaces: P.n, ...(y.need != null ? { need: y.need } : {}), stalls: G(P.stalls), aisles: G(P.ways), drive: P.drive, islands: G(P.islands), trees: P.trees.map(fr.toGeo), sweeps: G(P.sweeps) }, notes: y.notes };
}

/** null — bu turdagi avtoturargoh bu yerda hisoblanmaydi (koʻp qavatli, yuk hovlisi) */
export function sizeGarage(doc: Project, g: Garage, q: SizeAsk): Sized | null {
  const kind = g.kind; if (kind === 'yer_usti' && !g.truck) return sizeYard(doc, g, q);
  if (kind !== 'yer_osti' && kind !== 'stilobat') return null;
  const fr = frame(doc.origin), toG = (r: XY[]) => r.map(fr.toGeo), G = (qs: XY[][]) => qs.map(toG), ug = kind === 'yer_osti', intl = projNorm(doc) === 'intl';
  const parts = intl ? {} : groupParkingParts(doc, g.grp), need = intl ? null : sumNeed(parts);
  // garaj ustidagi binolar; stilobatning oʻzi garaj qobigʻi, uning ustunlari shu rejadan
  const blds = doc.buildings.filter(b => !(b.gen?.kind === 'stilobat' && b.gen.grp === g.grp)).map(b => b.footprint.map(fr.toLocal));
  const bldCores = planApartments(doc).flatMap(p => { const P = p.layout.plan; return P ? liftCores(P.sections?.length ? P.sections : [P], p.ring) : []; });
  const seen = new Map<XY[], { es: EntryLocal[]; env: EntryEnv }>(), entry = (ring: XY[]) => { let e = seen.get(ring); if (!e) { const x = { ...g, ring: toG(ring) }; e = { es: q.own ? entriesLocal(doc, g) : autoEntries(doc, x), env: entryEnv(doc, x) }; seen.set(ring, e); } return e; };
  const opts = (ring: XY[]): PlanOpts => {
    const { es, env } = entry(ring), r = es.find(e => e.kind === 'rampa');
    return { ...(r ? { entry: { at: r.at, dir: r.dir ?? 0 } } : {}), shafts: es.filter(e => e.kind === 'shaxta').map(e => e.at), shaftOk: p => entryChecks(p, env, true, 'shaxta').every(c => c.ok), avoid: blds, blds, seismic: doc.settings.seismic, bldCores, mouthCost: mouthCost(env, ug) };
  };
  // 23.12 (egasi): qimmatbaho daraxt kesilmaydi — yer osti garaj chegarasi uni chetlab oʻtadi; qirqim usullaridan rampasi sigʻgan va joyi koʻpi qoladi
  const keep = ug ? keepTrees(doc) : [], rings = keep.length ? avoidRings(q.A, keep) : [q.A], cutBy = rings[0] === q.A ? 0 : keep.length - keep.filter(t => avoidRings(q.A, [t])[0] === q.A).length;
  let f: GarageFit | null = null, A = q.A;
  for (const r of rings) {
    const x = fitGarage({ kind, A: r, mod: g.module ?? 'p90', levels: q.levels, need, fit: q.fit, opts }, inset); if (!x) continue;
    const ok = Number(x.P.rampFit) - Number(f?.P.rampFit ?? false); if (!f || ok > 0 || (ok === 0 && Math.min(x.spaces, need ?? Infinity) > Math.min(f.spaces, need ?? Infinity))) { f = x; A = r; }
  }
  if (!f) return { patch: null, notes: [cutBy ? `Avtoturargoh uchun joy yetarli emas: ${cutBy} ta qimmatbaho daraxt saqlanadi, qolgan maydonga garaj sigʻmaydi` : 'Avtoturargoh uchun joy yetarli emas'] };
  let k = 0; const F = f, es = entry(F.ring).es.map(e => e.kind === 'shaxta' ? { ...e, at: F.P.shafts[k++] ?? e.at } : F.P.mouth ? { ...e, at: F.P.mouth.at, dir: Math.round(F.P.mouth.dir * 1000) / 1000 } : e);
  return {
    patch: {
      ring: toG(f.ring), levels: f.levels, spaces: f.spaces, ...(need != null ? { need } : {}), stalls: G(f.P.stalls), aisles: G(f.P.aisles), ramps: G(f.P.ramps), cores: G(f.P.cores), cols: G(f.P.cols),
      entries: es.map(e => ({ at: fr.toGeo(e.at), kind: e.kind, ...(e.dir != null ? { dir: e.dir } : {}), ...(e.edge ? { edge: true as const } : {}) })),
    },
    notes: [...garageNotes(f, parts), ...(cutBy ? [`Qimmatbaho daraxt saqlanadi: ${cutBy} ta — avtoturargoh chegarasi ularni chetlab oʻtdi, ruxsat etilgan kontur ${Math.round(area(q.A) - area(A))} m² kichraydi (35-jadval: devordan poyagacha kamida 5 m)`] : [])],
  };
}
