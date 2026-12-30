/**
 * Buyruqlar — hujjatni oʻzgartirishning yagona yoʻli.
 * Har bir buyruq sof funksiya: (hujjat, buyruq) → yangi hujjat. Eski hujjat oʻzgarmaydi —
 * shu sabab undo/redo oddiy: oldingi hujjatga qaytish kifoya.
 */
import { tr, tf } from '../i18n';
import { type Building, type ContextSettings, type LngLat, type Project, type Ring, type Garage, type Parcel, type Settings, type Street, type StreetCut, type SiteSection, type Round, type ZoneLabel, type ManualPoi, type SavedView, type SheetDoc, uid, CTX_R_MIN, CTX_R_MAX } from './doc';
import { frame } from './geo';
import { bkRuxsat } from './bkshakl';
import type { UserLayerMeta } from './userlayers';
import type { GpSite } from './gpsite';
import { cleanTopo, cleanFit, type TopoMeta, type TopoFit } from './topo';
import { cleanPads, type Pad } from './pads';
import type { Limit } from './limits';
import type { Profile } from './profiles';
import { isGStyle } from './gstyle';
import type { Nbr } from './nbrs';
import { isHexCol, keepCol, shapeOf, roofUseOf, normRoofUse, packRoofUse, type Roof, type RoofUse } from './roof';
/** 07.12 (T3): tom shakli va qoplamasi — eski «quyosh»/«yashil» buyrugʻi tekis tom + ulush boʻladi; qiya tomda yashil va terrasa tushadi */
function roofPatch(b: Building, roof: Roof | undefined, use: RoofUse | null | undefined): Partial<Building> {
  const legacy = roof === 'quyosh' ? { pv: 1 } : roof === 'yashil' ? { green: 1 } : undefined;
  const sh = roof ? shapeOf(roof) : shapeOf(b.roof), u0 = use === null ? {} : use ?? legacy ?? roofUseOf(b);
  return { roof: sh, roofUse: packRoofUse(normRoofUse(u0, sh === 'tekis')) };
}

export type Command =
  | { type: 'rename'; name: string }
  | { type: 'setOrigin'; origin: LngLat }
  /** hududni boshqa joyga koʻchirish; carry — uchastka va binolar ham yangi markazga koʻchadi (shakli saqlanadi) */
  | { type: 'moveProject'; origin: LngLat; carry: boolean }
  | { type: 'setContext'; patch: Partial<Omit<ContextSettings, 'layers'>> & { layers?: Partial<ContextSettings['layers']> } }
  | { type: 'setSite'; rings: Ring[] }
  | { type: 'clearSite' }
  | { type: 'addBuilding'; footprint: Ring; floors: number; nonRes?: number; use?: Building['use']; id?: string }
  | { type: 'updateBuilding'; id: string; patch: Partial<Omit<Building, 'id'>> }
  | { type: 'removeBuilding'; id: string }
  /** tanlanganlarni oʻchirish: loyiha binolari va atrofdagi (OSM) binolar — bitta qadam */
  | { type: 'deleteSelection'; ids: string[]; ctx: number[]; at?: Record<string, LngLat> }
  /** atrofdagi olib tashlangan binolar roʻyxatini almashtirish (qaytarish) */
  | { type: 'setRemoved'; removed: number[]; at?: Record<string, LngLat> }
  | { type: 'addLimit'; limit: Limit }
  | { type: 'updateLimit'; id: string; patch: Partial<Omit<Limit, 'id'>> }
  | { type: 'removeLimit'; id: string }
  | { type: 'setRemovedRoads'; ids: number[] }
  | { type: 'setSettings'; patch: Partial<Settings> }
  | { type: 'addStreet'; axis: LngLat[]; profile: string; id?: string; osm?: number }
  | { type: 'updateStreet'; id: string; patch: Partial<Omit<Street, 'id'>> }
  | { type: 'setRounds'; rounds: Round[] }
  | { type: 'setRoadEdit'; id: number; parts: LngLat[][] | null }
  | { type: 'setCuts'; cuts: StreetCut[] }
  | { type: 'setSections'; sections: SiteSection[] }
  | { type: 'applyProfile'; profile: Profile; streets: string[] }
  | { type: 'setTreeInv'; trees: NonNullable<Project['treeInv']> }
  | { type: 'updateStreets'; patches: { id: string; patch: Partial<Omit<Street, 'id'>> }[] }
  | { type: 'removeStreet'; id: string }
  /** koʻcha toʻri generatsiyasi: avvalgi generatsiya koʻchalari almashtiriladi, qoʻlda chizilganlar qoladi */
  | { type: 'setGridStreets'; streets: { axis: LngLat[]; profile: string; id?: string }[]; patches?: { id: string; patch: Partial<Omit<Street, 'id'>> }[]; /** uchastkani kesib oʻtgan mavjud (OSM) koʻchalar — loyihaga olinadi */ adopt?: { axis: LngLat[]; profile: string; osm: number; id?: string }[] }
  /** zona belgilarini toʻliq almashtirish (kvartalga tegishlilikni chaqiruvchi geometriya boʻyicha hal qiladi) */
  | { type: 'setZones'; zones: ZoneLabel[] }
  | { type: 'setKeep'; keep: number[]; at?: Record<string, LngLat>; rings?: Record<string, Ring> }
  /** 01.11: uchastka chetlari turi va atrofdagi binolar vazifasi (79-band, 2-jadval) */
  | { type: 'setSiteEdges'; kind: 'kocha' | 'qoshni' }
  /** 04.12: uchastka × bosh reja zonalari xulosasi (core/gpsite) — store.amend bilan, tarixga yozilmaydi */
  | { type: 'setGpSite'; gp: GpSite | null }
  /** 25.12: loyiha foydalanish xaritasida sanaldi (core/hudud) — store.amend bilan, tarixga yozilmaydi */
  | { type: 'hududSanaldi' }
  /** 08.12: toposyomka tavsifi (null — olib tashlash) */
  | { type: 'setTopo'; topo: TopoMeta | null }
  /** 11.12: s'yomkani joyiga qoʻyish (siljish + burilish); null — asl joyiga */
  | { type: 'setTopoFit'; fit: TopoFit | null }
  /** 09.12: relyef tahriri — maydoncha qo'shish / o'zgartirish (id bo'yicha) / olib tashlash */
  | { type: 'putPad'; pad: Pad }
  | { type: 'removePad'; id: string }
  | { type: 'setNbrs'; nbrs: Nbr[] }
  | { type: 'setCtxUse'; ids: number[]; use: 'turar' | 'noturar' | null }
  | { type: 'addPoi'; poi: ManualPoi }
  | { type: 'removePoi'; id: string }
  /** bir nechta binoga material va/yoki tom turi */
  | { type: 'styleBuildings'; ids: string[]; mat?: Building['mat']; col?: string | null; acp?: Building['acp']; base?: Building['base'] | null; roof?: Building['roof']; roofUse?: RoofUse | null; rail?: Building['rail'] | null; win?: Building['win'] | 'yoq'; bal?: Building['bal']; parapet?: number; shade?: Building['shade'] | 'yoq'; winPat?: Building['winPat'] | 'qator'; balPat?: Building['balPat'] | 'har2'; ayvon?: Building['ayvon'] }
  | { type: 'addView'; view: SavedView }
  /** varaqlar toʻplami va saqlangan uslublar (MR-Varaqlar) */
  | { type: 'setSheets'; sheets?: SheetDoc[]; styles?: Project['sheetStyles'] }
  | { type: 'setGStyle'; id: string }
  | { type: 'setChizmadon'; data: Record<string, unknown> }
  /** import qilingan qatlam tavsifi (obyektlar IndexedDB ga oldindan yoziladi) */
  | { type: 'addUserLayer'; meta: UserLayerMeta }
  | { type: 'updateUserLayer'; id: string; patch: Partial<Omit<UserLayerMeta, 'id'>> }
  | { type: 'removeUserLayer'; id: string }
  | { type: 'removeView'; id: string }
  /** kvartal parsellarini almashtirish (boʻlish, kesish, birlashtirish; boʻsh — kvartal butun) */
  | { type: 'setParcels'; block: string; parcels: Omit<Parcel, 'block'>[]; label?: ZoneLabel }
  | { type: 'updateParcel'; id: string; patch: Partial<Pick<Parcel, 'use' | 'rings'>> }
  /** 05.11: avtoturargoh kirish-chiqish va shamollatish shaxtalari */
  | { type: 'updateGarage'; id: string; patch: Partial<Pick<Garage, 'entries' | 'kind' | 'stalls' | 'aisles' | 'spaces' | 'levels' | 'ramps' | 'cores' | 'cols' | 'ring' | 'need' | 'islands' | 'trees' | 'sweeps' | 'drive'>> }
  /** 22.12: rejasi chiqmagan garaj olinadi (binolar qoladi) */
  | { type: 'removeGarage'; id: string }
  /** generator natijasi: shu guruhdagi seksiyalarni almashtirish (boʻsh roʻyxat — tozalash); zona belgisiga parametrlar yoziladi */
  | { type: 'replaceGroup'; grp: string; sections: { footprint: Ring; floors: number; nonRes: number; use: Building['use']; kind: string; z0?: number; blind?: number[]; plot?: Ring; joint?: boolean; docks?: { edge: number; n: number }[]; hall?: number; ground?: 'yarim' | 'yordamchi' }[]; label?: ZoneLabel; garage?: Omit<Garage, 'id' | 'grp'> | null; /** yer uchastkasi (grp = parsel id) parametrlari */ parcelGen?: Record<string, unknown>; /** shu hududdagi boshqa guruhlarning eski avtomatik binolari va avtoturargohlari (ustiga qurilmasin) */ drop?: { bids: string[]; gids: string[] } };

/** Tarixda koʻrinadigan nom */
export function label(c: Command): string {
  switch (c.type) {
    case 'rename': return tr('Nom oʻzgardi');
    case 'setOrigin': return tr('Hudud markazi');
    case 'moveProject': return tr('Hudud koʻchirildi');
    case 'setContext': return tr('Kontekst');
    case 'setSite': return tr('Uchastka chegarasi');
    case 'clearSite': return tr('Uchastka oʻchirildi');
    case 'addBuilding': return tr('Bino qoʻshildi');
    case 'updateBuilding': return tr('Bino oʻzgardi');
    case 'removeBuilding': return tr('Bino oʻchirildi');
    case 'deleteSelection': return tf('Oʻchirildi: ${c.ids.length + c.ctx.length} ta obyekt', { 'c.ids.length + c.ctx.length': c.ids.length + c.ctx.length });
    case 'setRemoved': return tr('Atrof binolari qaytarildi');
    case 'setRemovedRoads': return tr('Atrofdagi yoʻl');
    case 'setSettings': return tr('Sozlamalar');
    case 'addStreet': return tr('Koʻcha qoʻshildi');
    case 'updateStreet': return tr('Koʻcha oʻzgardi');
    case 'setRounds': return tr('Chorraha aylanmalari');
    case 'setRoadEdit': return tr('Mavjud yoʻl tahriri');
    case 'updateStreets': return tr('Koʻchalar oʻzgardi');
    case 'setCuts': return tr('Kesim chizigʻi');
    case 'setSections': return tr('Kesim va fasad');
    case 'applyProfile': return tr('Koʻcha profili (Koʻchasoz)');
    case 'setTreeInv': return tr('Daraxtlar inventarizatsiyasi');
    case 'removeStreet': return tr('Koʻcha oʻchirildi');
    case 'setGridStreets': return c.streets.length ? tr('Koʻcha toʻri generatsiyasi') : tr('Toʻr koʻchalari olib tashlandi');
    case 'setZones': return tr('Zona');
    case 'setKeep': return tr('Saqlanadigan binolar');
    case 'addLimit': return tr('Cheklov qoʻshildi');
    case 'updateLimit': return tr('Cheklov oʻzgardi');
    case 'removeLimit': return tr('Cheklov olib tashlandi');
    case 'setSiteEdges': return tr('Uchastka chetlari');
    case 'setGpSite': return tr('Shahar bosh rejasi');
    case 'hududSanaldi': return '';
    case 'setTopo': return tr('Toposyomka');
    case 'setTopoFit': return tr('Toposyomka joyi');
    case 'putPad': case 'removePad': return tr('Maydoncha');
    case 'setNbrs':
    case 'setCtxUse': return tr('Atrofdagi bino vazifasi');
    case 'addPoi': return tr('Xizmat obyekti qoʻshildi');
    case 'removePoi': return tr('Xizmat obyekti oʻchirildi');
    case 'styleBuildings': return c.base !== undefined ? tr('Pastki qavatlar materiali') : c.rail !== undefined ? tr('Tom toʻsigʻi') : c.roofUse !== undefined && !c.roof ? tr('Tom qoplamasi') : c.acp && !c.mat ? tr('Kompozit panel yadrosi') : c.col !== undefined && !c.mat ? tr('Fasad rangi') : c.ayvon ? tr('Ayvon') : c.roof ? tr('Tom turi') : c.win ? tr('Deraza turi') : c.bal ? tr('Balkon turi') : c.parapet != null ? tr('Parapet') : c.shade ? tr('Quyosh himoyasi') : tr('Fasad materiali');
    case 'addView': return tr('Koʻrinish saqlandi');
    case 'setSheets': return tr('Varaqlar');
    case 'setGStyle': return tr('Grafika shabloni');
    case 'setChizmadon': return tr('Chizmadon');
    case 'addUserLayer': return tf('Qatlam qoʻshildi: ${c.meta.name}', { 'c.meta.name': c.meta.name });
    case 'updateUserLayer': return 'overrides' in c.patch ? tr('Obyekt rangi') : tr('Qatlam sozlamasi');
    case 'removeUserLayer': return tr('Qatlam olib tashlandi');
    case 'removeView': return tr('Koʻrinish oʻchirildi');
    case 'setParcels': return tr('Parsellar');
    case 'updateParcel': return tr('Parsel funksiyasi');
    case 'updateGarage': return tr('Avtoturargoh kirish-chiqishi');
    case 'removeGarage': return tr('Avtoturargoh olib tashlandi');
    case 'replaceGroup': return c.sections.length ? tr('Seksiyalar generatsiyasi') : tr('Seksiyalar tozalandi');
  }
}

const copyRing = (r: Ring): Ring => r.map(p => [p[0], p[1]] as LngLat);

export class CommandError extends Error {}

/**
 * 04.11 (Murad Buildings sinovi, 9-band): binolar oʻchirilganda, daha qayta boʻlinganda yoki funksiya almashganda guruhida bino qolmagan
 * yer osti / stilobat avtoturargohi (`garages`) qolib ketardi — har buyruqdan keyin bunday garajlar olib tashlanadi
 */
export function apply(doc: Project, c: Command, now = new Date()): Project {
  const d = apply0(doc, c, now);
  // Faqat yoʻl va parsel tahriri eski maydon hisobini yangilaydi. Undo hujjatning oldingi nusxasini tiklaydi.
  if (d !== doc && (
    (c.type !== 'moveProject' && (d.streets !== doc.streets || d.rounds !== doc.rounds)) ||
    c.type === 'setParcels' || c.type === 'updateParcel'
  )) {
    if (!doc.streetGeometry) d.streetGeometry = 2;
    if (d.rounds?.some(r => r.network !== 1))
      d.rounds = d.rounds.map(r => r.network === 1 ? r : { ...r, network: 1 });
  }
  if (!d.garages?.length) return d;
  const live = new Set<string>(); for (const b of d.buildings) if (b.gen) live.add(b.gen.grp);
  // 09.12: alohida «Avtoturargoh» parselidagi ochiq avtoturargoh — binosiz; parsel (yoki daha yorligʻi) oʻsha funksiyada qolsa saqlanadi
  for (const g of d.garages) if (g.kind === 'yer_usti' && (d.parcels.some(p => p.id === g.grp && p.use === 'avtoturargoh') || d.zones.some(z => z.id === g.grp && z.use === 'avtoturargoh'))) live.add(g.grp);
  return d.garages.every(g => live.has(g.grp)) ? d : { ...d, garages: d.garages.filter(g => live.has(g.grp)) };
}
function apply0(doc: Project, c: Command, now: Date): Project {
  const d: Project = { ...doc, updated: now.toISOString() };
  switch (c.type) {
    case 'rename': {
      const n = c.name.trim();
      if (!n) throw new CommandError('Nom boʻsh boʻlmasin');
      d.name = n.slice(0, 120); return d;
    }
    case 'setOrigin': d.origin = [c.origin[0], c.origin[1]]; return d;
    case 'moveProject': {
      const o: LngLat = [c.origin[0], c.origin[1]];
      if (!(Math.abs(o[0]) <= 180 && Math.abs(o[1]) <= 90)) throw new CommandError('Koordinata notoʻgʻri');
      d.origin = o;
      if (c.carry) {
        const a = frame(doc.origin), b = frame(o), mv = (r: Ring): Ring => r.map(p => b.toGeo(a.toLocal(p)));
        if (doc.site) d.site = { rings: doc.site.rings.map(mv) };
        d.buildings = doc.buildings.map(x => ({ ...x, footprint: mv(x.footprint) }));
        d.streets = doc.streets.map(x => ({ ...x, axis: mv(x.axis) }));
        d.zones = doc.zones.map(z => ({ ...z, at: mv([z.at])[0] }));
        d.parcels = doc.parcels.map(p => ({ ...p, rings: p.rings.map(mv) }));
        d.garages = doc.garages.map(g => ({ ...g, ring: mv(g.ring), ...(g.stalls ? { stalls: g.stalls.map(mv) } : {}), ...(g.aisles ? { aisles: g.aisles.map(mv) } : {}), ...(g.ramps ? { ramps: g.ramps.map(mv) } : {}), ...(g.cores ? { cores: g.cores.map(mv) } : {}), ...(g.cols ? { cols: g.cols.map(mv) } : {}), ...(g.spur ? { spur: mv(g.spur) } : {}) }));
        d.keep = []; delete d.keepAt; delete d.keepRings; delete d.nbrs; // koʻchirilgan joyda boshqa binolar
      }
      return d;
    }
    case 'setContext': {
      const { layers, ...rest } = c.patch;
      const cx = { ...doc.context, ...rest, layers: { ...doc.context.layers, ...(layers || {}) } };
      if (!(cx.radius >= CTX_R_MIN && cx.radius <= CTX_R_MAX)) throw new CommandError('Radius 100–6000 m oraligʻida boʻlsin');
      if (cx.area && cx.area.length < 3) throw new CommandError('Atrof chegarasi kamida 3 nuqta');
      if (cx.gsSat !== true) delete cx.gsSat;
      d.context = cx; return d;
    }
    case 'setSite': {
      if (!c.rings.length || c.rings.some(r => r.length < 3)) throw new CommandError('Chegara kamida 3 nuqtadan iborat boʻlsin');
      d.site = { rings: c.rings.map(copyRing) }; return d;
    }
    case 'clearSite': d.site = null; return d;
    case 'addBuilding': {
      if (c.footprint.length < 3) throw new CommandError('Bino dogʻi kamida 3 nuqta');
      const floors = Math.max(1, Math.round(c.floors));
      d.buildings = [...doc.buildings, { id: c.id ?? uid('b_'), footprint: copyRing(c.footprint), floors, nonRes: Math.max(0, Math.min(floors - 1, Math.round(c.nonRes ?? 0))), use: c.use ?? 'turar' }];
      return d;
    }
    case 'updateBuilding': {
      const i = doc.buildings.findIndex(b => b.id === c.id);
      if (i < 0) throw new CommandError('Bino topilmadi');
      const fr = frame(doc.origin), patch = bkRuxsat(doc.buildings[i], c.patch, f => f.map(fr.toLocal)); if (patch !== c.patch && !Object.keys(patch).some(k => k !== 'gen')) return doc;   // qulflangan bino: hech narsa oʻzgarmadi, tarixga ham yozilmaydi
      const b = { ...doc.buildings[i], ...patch };
      if (b.gen && !patch.gen && Object.keys(patch).some(k => k !== 'stage')) b.gen = { ...b.gen, edited: true };   // 04.11: navbat — tahrir emas   // avtomatik bino qoʻlda tahrirlandi — qayta generatsiyadan oldin soʻraladi
      b.floors = Math.max(1, Math.round(b.floors));
      b.nonRes = b.gen?.kind === 'stilobat' ? b.floors : Math.max(0, Math.min(b.floors - 1, Math.round(b.nonRes)));
      if (patch.footprint) { b.footprint = copyRing(patch.footprint); if (b.gen?.blind && b.footprint.length !== doc.buildings[i].footprint.length) { const { blind: _x, ...g } = b.gen; b.gen = g; } if (b.ends && !patch.ends && b.footprint.length !== doc.buildings[i].footprint.length) delete b.ends; }   // qirralar soni oʻzgarsa — torets belgilari yaroqsiz
      d.buildings = doc.buildings.slice(); d.buildings[i] = b; return d;
    }
    case 'removeBuilding': d.buildings = doc.buildings.filter(b => b.id !== c.id); return d;
    case 'deleteSelection': {
      const ids = new Set(c.ids); d.buildings = doc.buildings.filter(b => !ids.has(b.id));
      const rm = [...new Set([...(doc.removed ?? []), ...c.ctx])]; if (rm.length) d.removed = rm;
      if (c.at && c.ctx.length) { const at = { ...doc.removedAt }; for (const k of c.ctx) if (c.at[k]) at[k] = c.at[k]; d.removedAt = at; }
      if (c.ctx.length) { d.keep = doc.keep.filter(k => !c.ctx.includes(k)); if (doc.keepAt) { const at = { ...doc.keepAt }; for (const k of c.ctx) delete at[k]; d.keepAt = at; } if (doc.keepRings) { const rg = { ...doc.keepRings }; for (const k of c.ctx) delete rg[k]; d.keepRings = rg; } } return d;
    }
    case 'addLimit': d.limits = [...(doc.limits ?? []), c.limit]; return d;
    case 'updateLimit': { d.limits = (doc.limits ?? []).map(l => l.id === c.id ? { ...l, ...c.patch } : l); return d; }
    case 'removeLimit': { const ls = (doc.limits ?? []).filter(l => l.id !== c.id); if (ls.length) d.limits = ls; else delete d.limits; return d; }
    case 'setRemoved': {
      if (c.removed.length) d.removed = [...new Set(c.removed)]; else delete d.removed;
      const prev = { ...doc.removedAt, ...c.at }, at: Record<string, LngLat> = {}; for (const k of d.removed ?? []) if (prev[k]) at[k] = prev[k];
      if (Object.keys(at).length) d.removedAt = at; else delete d.removedAt; return d;
    }
    case 'setRoadEdit': { const rest = (doc.roadEdits ?? []).filter(e => e.id !== c.id), v = c.parts ? [...rest, { id: c.id, parts: c.parts.map(p => p.map(q => [q[0], q[1]] as LngLat)) }] : rest; if (v.length) d.roadEdits = v; else delete d.roadEdits; return d; }
    case 'setRemovedRoads': { if (c.ids.length) d.removedRoads = [...new Set(c.ids)]; else delete d.removedRoads; return d; }
    case 'addStreet': {
      if (c.axis.length < 2) throw new CommandError('Koʻcha kamida 2 nuqtadan iborat boʻlsin');
      d.streets = [...doc.streets, { id: c.id ?? uid('s_'), axis: c.axis.map(p => [p[0], p[1]] as LngLat), profile: c.profile, ...(c.osm != null ? { osm: c.osm } : {}) }]; return d;
    }
    case 'updateStreet': {
      const i = doc.streets.findIndex(s => s.id === c.id); if (i < 0) throw new CommandError('Koʻcha topilmadi');
      const s = { ...doc.streets[i], ...c.patch }; if (s.axis.length < 2) throw new CommandError('Koʻcha kamida 2 nuqtadan iborat boʻlsin');
      d.streets = doc.streets.slice(); d.streets[i] = s; return d;
    }
    case 'setRounds': { if (c.rounds.length) d.rounds = c.rounds.map(r => ({ id: r.id, at: [r.at[0], r.at[1]] as LngLat, r: r.r, network: 1, ...(r.transit ? { transit: r.transit } : {}), ...(r.kind ? { kind: r.kind } : {}) })); else delete d.rounds; return d; }
    case 'setCuts': { if (c.cuts.length) d.cuts = c.cuts.map(x => ({ ...x })); else delete d.cuts; return d; }
    case 'setSections': { if (c.sections.length) d.sections = c.sections.map(x => ({ ...x, a: [x.a[0], x.a[1]], b: [x.b[0], x.b[1]] })); else delete d.sections; return d; }
    case 'applyProfile': {   // Koʻchasozdan: profil loyihaga yoziladi (bor boʻlsa almashtiriladi) va koʻrsatilgan koʻchalarga beriladi — bitta qadam
      const list = (doc.profiles ?? []).filter(p => p.id !== c.profile.id); list.push(c.profile); d.profiles = list;
      // Koʻchaga biriktirilmagan andozani saqlash eski loyiha hisobini oʻzgartirmaydi.
      const ids = new Set(c.streets);
      if (doc.streets.some(s => ids.has(s.id) || s.profile === c.profile.id)) {
        d.streets = doc.streets.map(s => (ids.has(s.id) ? { ...s, profile: c.profile.id } : s));
      }
      return d;
    }
    case 'setTreeInv': { if (c.trees.length) d.treeInv = c.trees.map(t => ({ ...t, at: [t.at[0], t.at[1]] })); else delete d.treeInv; return d; }
    case 'updateStreets': {   // bir nechta koʻcha — bitta oʻzgarish (sahna bir marta qayta quriladi)
      const m = new Map(c.patches.map(q => [q.id, q.patch]));
      d.streets = doc.streets.map(s => { const q = m.get(s.id); if (!q) return s; const n = { ...s, ...q }; if (n.axis.length < 2) throw new CommandError('Koʻcha kamida 2 nuqtadan iborat boʻlsin'); return n; }); return d;
    }
    case 'removeStreet': {
      // OSM dan olingan koʻcha oʻchirilsa — asl OSM yoʻli ham olib tashlangan hisoblanadi; aks holda u qayta paydo boʻlib,
      // shu joyga chizilgan yangi koʻcha ostida «eski yoʻl konturi» boʻlib qolardi (27.10, tester izohi)
      const st = doc.streets.find(s => s.id === c.id);
      d.streets = doc.streets.filter(s => s.id !== c.id);
      if (doc.cuts?.some(x => x.street === c.id)) { const k = doc.cuts.filter(x => x.street !== c.id); if (k.length) d.cuts = k; else delete d.cuts; }
      if (st?.osm != null) d.removedRoads = [...new Set([...(doc.removedRoads ?? []), st.osm])];
      return d;
    }
    case 'setGridStreets': {   // patches — uchlarni yoʻllarga ulash (shu buyruqda: tarixda bitta qadam, sahna bir marta)
      const had = new Set(doc.streets.map(s => s.osm).filter(x => x != null));
      const ad = (c.adopt ?? []).filter(a => !had.has(a.osm) && a.axis.length >= 2).map(a => ({ id: a.id ?? uid('s_'), axis: a.axis.map(p => [p[0], p[1]] as LngLat), profile: a.profile, osm: a.osm }));
      d.streets = [...doc.streets.filter(s => s.gen !== 'grid'), ...ad, ...c.streets.map(s => ({ id: s.id ?? uid('s_'), axis: s.axis.map(p => [p[0], p[1]] as LngLat), profile: s.profile, gen: 'grid' as const }))];
      if (c.patches?.length) { const m = new Map(c.patches.map(q => [q.id, q.patch])); d.streets = d.streets.map(s => { const q = m.get(s.id); return q && (q.axis ?? s.axis).length >= 2 ? { ...s, ...q } : s; }); }
      return d;
    }
    case 'setZones': d.zones = c.zones.map(z => ({ ...z, at: [z.at[0], z.at[1]] as LngLat })); return d;
    case 'setKeep': { d.keep = [...new Set(c.keep)]; const prev = { ...doc.keepAt, ...c.at }, at: Record<string, LngLat> = {}; for (const k of d.keep) if (prev[k]) at[k] = prev[k]; if (Object.keys(at).length) d.keepAt = at; else delete d.keepAt;
      const pr = { ...doc.keepRings, ...c.rings }, rg: Record<string, Ring> = {}; for (const k of d.keep) if (pr[k]) rg[k] = pr[k]; if (Object.keys(rg).length) d.keepRings = rg; else delete d.keepRings; return d; }
    case 'setSiteEdges': d.siteEdges = c.kind; return d;
    case 'hududSanaldi': d.hududSanaldi = true; return d;
    case 'setGpSite': { if (c.gp) d.gpSite = c.gp; else delete d.gpSite; return d; }
    case 'setTopo': { const t = c.topo ? cleanTopo(c.topo) : null; if (t) d.topo = t; else delete d.topo; return d; }
    case 'setTopoFit': { if (!d.topo) return d; const f = c.fit ? cleanFit(c.fit) : null; const { fit: _f, ...rest } = d.topo; d.topo = f ? { ...rest, fit: f } : rest; return d; }
    case 'putPad': { const p = cleanPads([c.pad])?.[0]; if (!p) return d; const L = d.pads ?? [], i = L.findIndex(q => q.id === p.id); d.pads = i >= 0 ? L.map((q, k) => k === i ? p : q) : [...L, p]; return d; }
    case 'removePad': { const L = (d.pads ?? []).filter(q => q.id !== c.id); if (L.length) d.pads = L; else delete d.pads; return d; }
    case 'setNbrs': if (c.nbrs.length) d.nbrs = c.nbrs; else delete d.nbrs; return d;
    case 'setCtxUse': { const m = { ...doc.ctxUse }; for (const id of c.ids) { if (c.use) m[String(id)] = c.use; else delete m[String(id)]; } if (Object.keys(m).length) d.ctxUse = m; else delete d.ctxUse; return d; }
    case 'addPoi': d.pois = [...doc.pois, { ...c.poi, at: [c.poi.at[0], c.poi.at[1]] }]; return d;
    case 'removePoi': d.pois = doc.pois.filter(x => x.id !== c.id); return d;
    case 'styleBuildings': { const ids = new Set(c.ids); d.buildings = doc.buildings.map(b => ids.has(b.id) ? { ...b, ...(c.mat ? { mat: c.mat, col: c.col !== undefined ? (isHexCol(c.col) ? c.col.toLowerCase() : undefined) : keepCol(b.col, c.mat) } : c.col !== undefined ? { col: isHexCol(c.col) ? c.col.toLowerCase() : undefined } : {}), ...(c.roof || c.roofUse !== undefined ? roofPatch(b, c.roof, c.roofUse) : {}), ...(c.win ? { win: c.win === 'yoq' ? undefined : c.win } : {}), ...(c.bal ? (c.bal === 'yoq' ? { bal: undefined } : { bal: c.bal }) : {}), ...(c.parapet != null ? { parapet: c.parapet || undefined } : {}), ...(c.shade ? { shade: c.shade === 'yoq' ? undefined : c.shade } : {}), ...(c.winPat ? { winPat: c.winPat === 'qator' ? undefined : c.winPat } : {}), ...(c.balPat ? { balPat: c.balPat === 'har2' ? undefined : c.balPat } : {}), ...(c.ayvon ? { ayvon: c.ayvon } : {}), ...(c.acp ? { acp: c.acp } : {}), ...(c.rail !== undefined ? { rail: c.rail ?? undefined } : {}), ...(c.base !== undefined ? { base: c.base ?? undefined } : {}) } : b); return d; }
    case 'setChizmadon': d.chizmadon = JSON.parse(JSON.stringify(c.data)); return d;
    case 'addUserLayer': {
      const L = doc.userLayers ?? [];
      if (L.some(x => x.id === c.meta.id)) throw new CommandError('Bu qatlam allaqachon bor');
      if (L.length >= 40) throw new CommandError('Qatlamlar soni 40 tadan oshmasin');
      d.userLayers = [...L, JSON.parse(JSON.stringify(c.meta))]; return d;
    }
    case 'updateUserLayer': {
      const L = doc.userLayers ?? [], i = L.findIndex(x => x.id === c.id);
      if (i < 0) throw new CommandError('Qatlam topilmadi');
      const m = { ...L[i], ...JSON.parse(JSON.stringify(c.patch)) };
      if (m.opacity != null) m.opacity = Math.max(0, Math.min(1, m.opacity));
      // alohida ranglar: patch da `overrides` aniq berilib boʻsh boʻlsa — hammasi tiklanadi (JSON undefined ni tashlaydi)
      if ('overrides' in c.patch && (!c.patch.overrides || !Object.keys(c.patch.overrides).length)) delete m.overrides;
      d.userLayers = L.slice(); d.userLayers[i] = m; return d;
    }
    case 'removeUserLayer': {
      const L = (doc.userLayers ?? []).filter(x => x.id !== c.id);
      if (L.length) d.userLayers = L; else delete d.userLayers;
      return d;
    }
    case 'setGStyle': { if (isGStyle(c.id) && c.id !== 'joriy') d.gstyle = c.id; else delete d.gstyle; return d; }
    case 'setSheets': { if (c.sheets) d.sheets = c.sheets.map(x => ({ id: x.id, opts: JSON.parse(JSON.stringify(x.opts)) })); if (c.styles) d.sheetStyles = c.styles.map(x => ({ ...x, opts: JSON.parse(JSON.stringify(x.opts)) })); return d; }
    case 'addView': d.views = [...doc.views, { ...c.view, pos: [...c.view.pos] as SavedView['pos'], target: [...c.view.target] as SavedView['target'] }]; return d;
    case 'removeView': d.views = doc.views.filter(x => x.id !== c.id); return d;
    case 'setParcels': {
      d.parcels = [...doc.parcels.filter(p => p.block !== c.block), ...c.parcels.map(p => ({ id: p.id, block: c.block, rings: p.rings.map(copyRing), use: p.use }))];
      // shu kvartaldagi eski parsellarning seksiyalari yaroqsiz — olib tashlanadi
      const gone = new Set(doc.parcels.filter(p => p.block === c.block && !c.parcels.some(q => q.id === p.id)).map(p => p.id));
      if (gone.size) { d.buildings = doc.buildings.filter(b => !b.gen || !gone.has(b.gen.grp)); d.garages = doc.garages.filter(g => !gone.has(g.grp)); }
      if (c.label) { const z = c.label; d.zones = [...doc.zones.filter(q => q.id !== z.id), { ...z, at: [z.at[0], z.at[1]] as LngLat }]; }
      return d;
    }
    case 'updateParcel': {
      const i = doc.parcels.findIndex(p => p.id === c.id); if (i < 0) throw new CommandError('Parsel topilmadi');
      d.parcels = doc.parcels.slice(); d.parcels[i] = { ...doc.parcels[i], ...c.patch }; return d;
    }
    case 'removeGarage': d.garages = doc.garages.filter(g => g.id !== c.id); return d;
    case 'updateGarage': {
      const i = doc.garages.findIndex(g => g.id === c.id); if (i < 0) throw new CommandError('Avtoturargoh topilmadi');
      const base = { ...doc.garages[i] };
      // 05.11 (92-band): yer usti → yer osti — joylar va yoʻlaklar sxemasi yer ustida qolmaydi (hovli boʻshaydi); 08.12: tur oʻzgarsa — eski
      // turning rejasi yaroqsiz; 22.12: yamoqda yangi tur rejasi boʻlsa — u saqlanadi
      if (c.patch.kind && c.patch.kind !== base.kind) for (const k of ['stalls', 'aisles', 'ramps', 'cores', 'cols', 'islands', 'trees', 'sweeps', 'drive', 'acc'] as const) delete base[k];
      d.garages = doc.garages.slice(); d.garages[i] = { ...base, ...(c.patch.kind ? { kind: c.patch.kind } : {}), ...(c.patch.entries ? { entries: c.patch.entries.map(e => ({ ...e, at: [e.at[0], e.at[1]] as LngLat })) } : {}), ...(c.patch.stalls ? { stalls: c.patch.stalls.map(q => q.map(p => [p[0], p[1]] as LngLat)) } : {}), ...(c.patch.aisles ? { aisles: c.patch.aisles.map(q => q.map(p => [p[0], p[1]] as LngLat)) } : {}), ...(c.patch.ring ? { ring: copyRing(c.patch.ring) } : {}), ...(c.patch.need != null ? { need: c.patch.need } : {}) /* 22.12: garaj izi va talabi yakuniy hisobdan (core/garagefit) */, ...(c.patch.spaces != null ? { spaces: c.patch.spaces } : {}), ...(c.patch.levels != null ? { levels: c.patch.levels } : {}) /* 11.12: placeEntries sath qoʻshsa — avval tushib qolardi */, ...(c.patch.ramps ? { ramps: c.patch.ramps.map(q => q.map(p => [p[0], p[1]] as LngLat)) } : {}), ...(c.patch.cores ? { cores: c.patch.cores.map(q => q.map(p => [p[0], p[1]] as LngLat)) } : {}), ...(c.patch.cols ? { cols: c.patch.cols.map(q => q.map(p => [p[0], p[1]] as LngLat)) } : {}), ...(c.patch.islands ? { islands: c.patch.islands.map(copyRing) } : {}), ...(c.patch.trees ? { trees: copyRing(c.patch.trees) } : {}), ...(c.patch.sweeps ? { sweeps: c.patch.sweeps.map(copyRing) } : {}), ...(c.patch.drive ? { drive: [...c.patch.drive] } : {}) };
      if (c.patch.entries === undefined && 'entries' in c.patch) delete d.garages[i].entries;
      return d;
    }
    case 'replaceGroup': {
      const dropB = new Set(c.drop?.bids ?? []), dropG = new Set(c.drop?.gids ?? []);
      const keep = doc.buildings.filter(b => b.gen?.grp !== c.grp && !(b.gen && dropB.has(b.id)));
      const st0 = doc.buildings.find(b => b.gen?.grp === c.grp && b.stage)?.stage;   // 04.11: qayta generatsiyada kvartal navbati saqlanadi
      d.buildings = [...keep, ...c.sections.map(x => {
        const floors = Math.max(1, Math.round(x.floors));
        return { ...(st0 ? { stage: st0 } : {}), id: uid('b_'), footprint: copyRing(x.footprint), floors, nonRes: x.kind === 'stilobat' || x.kind === 'parking' ? floors : Math.max(0, Math.min(floors - 1, Math.round(x.nonRes))), use: x.use, gen: { grp: c.grp, kind: x.kind, ...(x.blind?.length ? { blind: [...x.blind] } : {}), ...(x.plot?.length ? { plot: copyRing(x.plot) } : {}) }, ...(x.z0 ? { z0: x.z0 } : {}), ...(x.joint ? { joint: true as const } : {}), ...(x.docks?.length ? { docks: x.docks.map(q => ({ ...q })) } : {}), ...(x.hall ? { hall: x.hall } : {}), ...(x.ground ? { ground: x.ground } : {}) };
      })];
      d.garages = [...doc.garages.filter(g => g.grp !== c.grp && !dropG.has(g.id)), ...(c.garage ? [{ ...c.garage, id: uid('g_'), grp: c.grp, ring: copyRing(c.garage.ring), ...(c.garage.stalls ? { stalls: c.garage.stalls.map(copyRing) } : {}), ...(c.garage.aisles ? { aisles: c.garage.aisles.map(copyRing) } : {}), ...(c.garage.spur ? { spur: copyRing(c.garage.spur) } : {}), ...(c.garage.ramps ? { ramps: c.garage.ramps.map(copyRing) } : {}), ...(c.garage.cores ? { cores: c.garage.cores.map(copyRing) } : {}), ...(c.garage.cols ? { cols: c.garage.cols.map(copyRing) } : {}), ...(c.garage.perFloor ? { perFloor: [...c.garage.perFloor] } : {}), ...(c.garage.islands ? { islands: c.garage.islands.map(copyRing) } : {}), ...(c.garage.trees ? { trees: c.garage.trees.map(t => [t[0], t[1]] as LngLat) } : {}), ...(c.garage.acc ? { acc: [...c.garage.acc] } : {}), ...(c.garage.sweeps ? { sweeps: c.garage.sweeps.map(copyRing) } : {}), ...(c.garage.drive ? { drive: [...c.garage.drive] } : {}), ...(c.garage.entries ? { entries: c.garage.entries.map(e => ({ ...e, at: [e.at[0], e.at[1]] as LngLat })) } : {}) }] : [])];
      if (c.parcelGen) d.parcels = doc.parcels.map(p => p.id === c.grp ? { ...p, gen: { ...c.parcelGen } } : p);
      if (c.label) { const z = c.label; d.zones = [...doc.zones.filter(q => q.id !== z.id), { ...z, at: [z.at[0], z.at[1]] as LngLat }]; }
      return d;
    }
    case 'setSettings': {
      const s = { ...doc.settings, ...c.patch };
      for (const k of ['seismic', 'm2PerPerson', 'netToGross', 'floorHeight', 'aptNet'] as const) if (!(s[k] > 0)) throw new CommandError(`${k} musbat boʻlsin`);
      if (s.aptMix.length !== 4 || s.aptMix.some(v => !(v >= 0)) || !s.aptMix.some(v => v > 0)) throw new CommandError('Kvartira miksi notoʻgʻri');
      if (s.groundH != null && !(s.groundH >= 2.5 && s.groundH <= 8)) throw new CommandError('1-qavat balandligi 2,5–8 m boʻlsin');
      d.settings = s; return d;
    }
  }
}
