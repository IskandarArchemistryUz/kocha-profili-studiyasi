/**
 * Eskizlar (09.12.2026, egasi: «bitta loyihada Master rejaning bir nechta eskizi — almashish va solishtirish»).
 * Bitta uchastkada bir nechta bosh reja varianti. 1-qadam (joy, uchastka, atrof, saqlanadigan binolar, cheklovlar, daraxtlar
 * inventari, import qatlamlari) va joyga bogʻliq sozlamalar (seysmiklik, meʼyorlar toʻplami, hudud) — hamma eskizda bitta.
 * Koʻchalar (mavjud yoʻllarni olib tashlash va kesish ham), dahalar, parsellar, binolar, avtoturargohlar va qolgan sozlamalar — har eskizda oʻziniki.
 *
 * Saqlash: faol eskiz maʼlumoti — hujjatning oʻzida (sahna, hisob, varaqlar oʻzgarishsiz ishlaydi), qolganlari `eskizlar[i].data` da.
 * Almashtirish — sof funksiya: joriy eskiz `data` ga yigʻiladi, tanlangani hujjatga yoyiladi (migrate bilan tozalanib).
 * Eskiz yoʻq hujjat — avvalgidek (bitta, nomsiz eskiz); birinchi «+» bosilganda joriy holat «Eskiz A» boʻladi.
 */
import { migrate, uid, type EskizEntry, type EskizKpi, type Project, type Settings } from './doc';

export const ESKIZ_MAX = 6;
/** Har eskizda oʻziniki boʻlgan hujjat maydonlari */
/** 09.12 (egasi): mavjud (OSM) yoʻllarni olib tashlash va kesish ham eskizga xos — bir eskizda yoʻl buziladi, boshqasida saqlanadi */
export const ESKIZ_KEYS = ['buildings', 'streets', 'streetGeometry', 'cuts', 'sections', 'rounds', 'zones', 'garages', 'parcels', 'removedRoads', 'roadEdits', 'pads', 'settings'] as const;
/** 10.12: relyef tahriri maydonchalari (terrasa) — loyiha yechimi, eskizga xos; toposyomka (`topo`) — mavjud yer, umumiy */
/** Sozlamalardan joyga bogʻliqlari — hamma eskizda bitta (faol eskizniki olinadi) */
export const SHARED_SETTINGS = ['norms', 'seismic', 'seismicSet', 'seismicPga', 'seisPlace', 'normSet', 'normV', 'siteCond', 'normOn', 'district'] as const satisfies readonly (keyof Settings)[];
const LETTERS = 'ABCDEFGHIJ';

export interface EskizRow { id: string; name: string; letter: string; active: boolean; base: boolean; kpi?: EskizKpi; buildings: number }

/** Joriy holatdan eskiz maʼlumoti (faqat eskizga xos maydonlar, JSON nusxa) */
function pack(doc: Project): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const k of ESKIZ_KEYS) if (doc[k] !== undefined) o[k] = doc[k];
  return JSON.parse(JSON.stringify(o));
}

/** Eskiz maʼlumotini hujjatga yoyish: maydonlar migrate bilan tozalanadi, umumiy sozlamalar joriy hujjatdan qoladi */
function unpack(doc: Project, data: Record<string, unknown>): Pick<Project, typeof ESKIZ_KEYS[number]> {
  const base: Record<string, unknown> = { ...doc };
  for (const k of ESKIZ_KEYS) delete base[k];
  delete base.eskizlar; delete base.eskizActive; delete base.eskizBase;
  const m = migrate({ ...base, ...data, settings: { ...((data.settings as object) ?? doc.settings) } });
  const settings = { ...m.settings } as Settings & Record<string, unknown>;
  for (const k of SHARED_SETTINGS) { const v = doc.settings[k]; if (v === undefined) delete settings[k]; else settings[k] = v as never; }
  return { buildings: m.buildings, streets: m.streets, streetGeometry: m.streetGeometry, cuts: m.cuts, sections: m.sections, rounds: m.rounds, zones: m.zones, garages: m.garages, parcels: m.parcels, removedRoads: m.removedRoads, roadEdits: m.roadEdits, pads: m.pads, settings };
}

/** Hujjatga eskiz maydonlarini qoʻyish; yoʻq (undefined) ixtiyoriy maydon — olib tashlanadi */
function put(doc: Project, part: Partial<Pick<Project, typeof ESKIZ_KEYS[number]>>): Project {
  const o: Record<string, unknown> = { ...doc };
  for (const k of ESKIZ_KEYS) { if (part[k] === undefined) delete o[k]; else o[k] = part[k]; }
  return o as unknown as Project;
}

/** Eskizlar yoqilmagan hujjatda — bitta (joriy) eskiz */
function ensure(doc: Project): Project {
  if (doc.eskizlar?.length && doc.eskizActive) return doc;
  const id = uid('e_');
  return { ...doc, eskizlar: [{ id, name: 'Eskiz A', created: new Date().toISOString() }], eskizActive: id, eskizBase: id };
}

export function hasEskizlar(doc: Project): boolean { return (doc.eskizlar?.length ?? 0) > 1; }

/** Roʻyxat (menyu uchun). Eskizlar yoqilmagan boʻlsa — bitta qator «Eskiz A» */
export function eskizRows(doc: Project): EskizRow[] {
  const L = doc.eskizlar?.length && doc.eskizActive ? doc.eskizlar : [{ id: '', name: 'Eskiz A', created: '' } as EskizEntry];
  return L.map((e, i) => {
    const active = !e.id || e.id === doc.eskizActive;
    const n = active ? doc.buildings.length : Array.isArray(e.data?.buildings) ? (e.data!.buildings as unknown[]).length : 0;
    return { id: e.id, name: e.name, letter: LETTERS[i] ?? String(i + 1), active, base: !e.id || e.id === (doc.eskizBase ?? doc.eskizActive), ...(e.kpi ? { kpi: e.kpi } : {}), buildings: n };
  });
}

/** Keyingi boʻsh nom: «Eskiz B», «Eskiz C» … */
function nextName(L: EskizEntry[]): string {
  // roʻyxatdagi harf bilan bir xil boʻlsin (yangi qator — L.length-oʻrinda); band boʻlsa — birinchi boʻsh harf
  const own = LETTERS[L.length]; if (own && !L.some(e => e.name === `Eskiz ${own}`)) return `Eskiz ${own}`;
  for (const ch of LETTERS) { const n = `Eskiz ${ch}`; if (!L.some(e => e.name === n)) return n; }
  return `Eskiz ${L.length + 1}`;
}

/**
 * Yangi eskiz va unga oʻtish. `nusxa` — joriy eskizning hammasi; `toza` — faqat uchastka va atrof (koʻchalar, dahalar, binolar yoʻq,
 * sozlamalar joriy eskizdan). kpi — joriy eskizning oxirgi hisobi (roʻyxatda koʻrsatish uchun saqlanadi).
 */
export function addEskiz(doc0: Project, mode: 'nusxa' | 'toza', kpi?: EskizKpi, name?: string): Project {
  const doc = ensure(doc0), L = doc.eskizlar!;
  if (L.length >= ESKIZ_MAX) throw new Error(`Eskizlar ${ESKIZ_MAX} tadan oshmaydi`);
  const cur = L.find(e => e.id === doc.eskizActive)!;
  const id = uid('e_'), src = cur.name;
  const stored = L.map(e => e.id === cur.id ? { ...e, data: pack(doc), ...(kpi ? { kpi } : {}) } : e);
  const nm = (name ?? '').trim().slice(0, 60) || (mode === 'nusxa' ? `${nextName(L)} (${src})` : nextName(L));
  const entry: EskizEntry = { id, name: nm, created: new Date().toISOString(), ...(mode === 'nusxa' && kpi ? { kpi } : {}) };
  const next = mode === 'nusxa' ? doc : put(doc, { buildings: [], streets: [], streetGeometry: 2, zones: [], garages: [], parcels: [], settings: doc.settings });
  return { ...next, eskizlar: [...stored, entry], eskizActive: id, eskizBase: doc.eskizBase ?? cur.id };
}

/** Boshqa eskizga oʻtish; kpi — tark etilayotgan eskizning oxirgi hisobi */
export function switchEskiz(doc: Project, id: string, kpi?: EskizKpi): Project {
  if (!doc.eskizlar?.length || id === doc.eskizActive) return doc;
  const to = doc.eskizlar.find(e => e.id === id); if (!to) return doc;
  const curId = doc.eskizActive;
  const L = doc.eskizlar.map(e => e.id === curId ? { ...e, data: pack(doc), ...(kpi ? { kpi } : {}) } : e.id === id ? (({ data: _d, ...rest }) => rest)(e) : e);
  return { ...put(doc, unpack(doc, to.data ?? {})), eskizlar: L, eskizActive: id };
}

export function renameEskiz(doc: Project, id: string, name: string): Project {
  const nm = name.trim().slice(0, 60); if (!nm || !doc.eskizlar) return doc;
  return { ...doc, eskizlar: doc.eskizlar.map(e => e.id === id ? { ...e, name: nm } : e) };
}

export function setBaseEskiz(doc: Project, id: string): Project {
  if (!doc.eskizlar?.some(e => e.id === id)) return doc;
  return { ...doc, eskizBase: id };
}

/** Faol boʻlmagan eskizni oʻchirish. Bittasi qolsa — hujjat oddiy holatga qaytadi (eskizlar maydoni yoʻq) */
export function deleteEskiz(doc: Project, id: string): Project {
  if (!doc.eskizlar || id === doc.eskizActive || !doc.eskizlar.some(e => e.id === id)) return doc;
  const L = doc.eskizlar.filter(e => e.id !== id);
  if (L.length <= 1) { const o: Partial<Project> = { ...doc }; delete o.eskizlar; delete o.eskizActive; delete o.eskizBase; return o as Project; }
  return { ...doc, eskizlar: L, eskizBase: doc.eskizBase === id ? doc.eskizActive : doc.eskizBase };
}

/** Loyiha ochilganda — asosiy eskiz (ulashilgan havola va taqdimot shundan boshlanadi) */
export function openBase(doc: Project): Project {
  return doc.eskizBase && doc.eskizBase !== doc.eskizActive ? switchEskiz(doc, doc.eskizBase) : doc;
}

/** Istalgan eskizning toʻliq hujjati (faol — oʻzi; boshqasi — umumiy qism + uning maʼlumoti). Solishtirish hisoblari uchun */
export function eskizDoc(doc: Project, id: string): Project {
  if (!doc.eskizlar?.length || id === doc.eskizActive) return doc;
  const e = doc.eskizlar.find(x => x.id === id); if (!e) return doc;
  return { ...put(doc, unpack(doc, e.data ?? {})), eskizActive: id };
}
