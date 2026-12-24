/**
 * Buyruq yadrosi: tekshirilgan amal(lar) → joriy hujjatning nusxasida sinash → meʼyorlarni oldin/keyin solishtirish.
 * AI bu yerga faqat amal nomi va parametr yuboradi. Geometriya, raqam va meʼyor xulosasi — Lab hisobidan.
 */
import { Joylash } from 'virtual:buyruq-joylash';
import { xabarlar } from './stub';
import { atrof, yer } from './asos';
import { Xato, binoNomi, biri, holat, qulflangan, ichida, mos, num, qotir, tutilgan, type BinoX, type DahaX, type Holat, type KochaX } from './holat';
import { bajarObyekt, begona, garajMosla, kichrayt, nomlar, OBYEKT_AMAL, qulfla, son, tekshirObyekt } from './obyekt';
import type { AmalX, Qulf, Variant } from './tur';
import { zanjir } from './zanjir';
import type { Project } from '../../core/doc';
export { Xato, holat, qotir, type BinoX, type DahaX, type Holat, type KochaX };
import { derive, type Derived } from '../../core/derive';
import { evaluateAll, abroadRules, type Result } from '../../norms/rules';
import { siteCondResults } from '../../norms/sitecond';
import { projNorm } from '../../core/projnorm';
import { frame, area, centroid, obb2, type XY } from '../../core/geo';
import { profileWidth, PROFILES, setUserProfiles } from '../../core/profiles';
import { USES, useDef, type Use } from '../../core/uses';
import { TYPO_NAME, typoAllowed, type GenParams, type Typology } from '../../core/generator';
import { planApartments, windowPoints, windowSun, evaluateApts } from '../../core/apartments';
import { daySteps } from '../../core/sun';
import { levelZ } from '../../core/levels';
import { cmpKpi } from '../../core/eskizcmp';
import { computePlan } from '../../core/plan';
import polygonClipping from 'polygon-clipping';
import { staleGen } from '../../core/spacing';
import { roofUseOf } from '../../core/roof';
import { setLang } from '../../i18n';
{ const g = globalThis as any, bor = 'document' in g; if (!bor) g.document = { documentElement: {} }; try { void setLang('uz'); } finally { if (!bor) delete g.document; } }
/** Uzoq ish paytida bosqich nomi (sahifadagi holat qatori) */
export const kuzat: { f: (s: string) => void; toxta: () => boolean } = { f: () => {}, toxta: () => false };
/** Buyruq bekor qilindi: hisob shu joyda uziladi */
export class Toxtadi extends Error {}
/** Hisob orasidagi nafas: ishchi oqim xabarlarni oʻqib oladi, bekor qilingan boʻlsa — toʻxtaydi */
const nafas = async (): Promise<void> => { await new Promise(z => setTimeout(z, 0)); if (kuzat.toxta()) throw new Toxtadi(); };

export const TOMON = ['shimol', 'janub', 'sharq', 'garb', 'markaz'] as const;
export interface Qamrov {
  hammasi?: boolean; daha?: string[]; bino?: string[]; tomon?: typeof TOMON[number];
  /** faqat shu koʻcha boʻyidagi binolar (birinchi qator) */ kocha?: string[];
  /** faqat shu oraliqdagi qavatli binolar */ qavatDan?: number; qavatGacha?: number;
  /** bularga tegilmaydi */ tashqari?: { daha?: string[]; bino?: string[] };
}
export type Amal =
  | { amal: 'qavat'; qamrov: Qamrov; tur: 'kopi' | 'kami' | 'aniq' | 'farq'; n: number }
  | { amal: 'birinchi_qavat'; qamrov: Qamrov; vazifa: 'savdo' | 'aralash' | 'yordamchi' | 'turar'; qavat?: number }
  | { amal: 'funksiya'; qamrov: Qamrov; vazifa: Use }
  | { amal: 'joylash'; qamrov: Qamrov; tipologiya?: Typology; maxQavat?: number; minQavat?: number; umn?: number; chekinish?: number; parking?: 'yoq' | 'yer_osti' | 'stilobat' | 'yer_usti'; savdoQavat?: number; boshqaVariant?: boolean }
  | { amal: 'kocha_profili'; kocha: string[]; profil: string; binolar?: 'qoldir' | 'qayta' }
  | { amal: 'xonadon'; tarkib?: [number, number, number, number]; olcham?: 'S' | 'M' | 'L' }
  | { amal: 'tom'; qamrov: Qamrov; quyosh?: number; yashil?: number }
  | { amal: 'meyor_tuzat'; qoida: string[] }
  | { amal: 'ochir'; qamrov: Qamrov };

export const VAZIFALAR = USES.filter(u => !['himoya'].includes(u.id)).map(u => [u.id, u.name] as const);
export const TIPOLOGIYALAR = Object.entries(TYPO_NAME) as [Typology, string][];
export const PROFILLAR = PROFILES.map(p => [p.id, p.name, profileWidth(p)] as const);

/* ---------- qamrov ---------- */
function qamrovTekshir(q: any, H: Holat, faqatDaha = false): Qamrov {
  if (!q || typeof q !== 'object') throw new Xato('Qaysi bino yoki dahalar ekani aytilmagan');
  if (!q.hammasi && (q.tashqari?.daha?.length || q.tashqari?.bino?.length) && !q.daha?.length && !q.bino?.length && !q.tomon && !q.kocha?.length && q.qavatDan == null && q.qavatGacha == null) q.hammasi = true;   // «D-4 dan boshqa hammasi»
  const dn = H.dahalar.map(d => d.nom), bn = H.binolar.map(b => b.nom), kn = H.kochalar.map(k => k.nom);
  if (!q.hammasi && !q.daha?.length && !q.bino?.length && !q.tomon && !q.kocha?.length && q.qavatDan == null && q.qavatGacha == null) throw new Xato('Qamrov boʻsh: qaysi bino yoki dahalar?');
  if (faqatDaha && (q.bino?.length || q.kocha?.length || q.qavatDan != null || q.qavatGacha != null)) throw new Xato('Bu amal butun dahaga qoʻllanadi, alohida binoga emas');
  if (q.daha?.length) mos(q.daha, dn, 'Daha'); if (q.bino?.length) mos(q.bino, bn, 'Bino'); if (q.kocha?.length) mos(q.kocha, kn, 'Koʻcha'); if (q.tomon) biri(q.tomon, TOMON, 'Tomon');
  if (q.tashqari?.daha?.length) mos(q.tashqari.daha, dn, 'Daha'); if (q.tashqari?.bino?.length) mos(q.tashqari.bino, bn, 'Bino');
  return q;
}
export function tanlaBino(q: Qamrov, H: Holat): BinoX[] {
  return H.binolar.filter(b => (!q.daha?.length || (b.daha && q.daha.includes(b.daha))) && (!q.bino?.length || q.bino.includes(b.nom)) && (!q.tomon || b.tomon.includes(q.tomon)) && (!q.kocha?.length || q.kocha.some(k => b.kochalar.includes(k)))
    && (q.qavatDan == null || b.qavat >= q.qavatDan) && (q.qavatGacha == null || b.qavat <= q.qavatGacha) && !(b.daha && q.tashqari?.daha?.includes(b.daha)) && !q.tashqari?.bino?.includes(b.nom));
}
export function tanlaDaha(q: Qamrov, H: Holat): DahaX[] {
  return H.dahalar.filter(d => (!q.daha?.length || q.daha.includes(d.nom)) && (!q.tomon || d.tomon.includes(q.tomon)) && !q.tashqari?.daha?.includes(d.nom));
}

/** AI yuborgan JSON — qatʼiy tekshiruv. Notanish amal, begona nom yoki chegaradan tashqari son oʻtmaydi. Obyekt ushlangan boʻlsa (q) — qamrov faqat oʻsha */
export function tekshir(x: any, H: Holat, q?: Qulf | null): Amal {
  if (q) { x = qulfla(x, H, q); if (OBYEKT_AMAL.has(x.amal)) return tekshirObyekt(x, H) as unknown as Amal; }
  if (!x || typeof x !== 'object') throw new Xato('Amal notoʻgʻri');
  if (OBYEKT_AMAL.has(x.amal)) throw new Xato('Bu buyruq bitta obyektga beriladi: uni sahnada tanlang yoki bosib turing, keyin buyruq bering.');
  switch (x.amal) {
    case 'qavat': { qamrovTekshir(x.qamrov, H); biri(x.tur, ['kopi', 'kami', 'aniq', 'farq'] as const, 'Tur'); num(x.n, x.tur === 'farq' ? -30 : 1, 30, 'Qavat'); if (x.tur === 'farq' && !x.n) throw new Xato('Farq nolga teng'); return x; }
    case 'birinchi_qavat': qamrovTekshir(x.qamrov, H); biri(x.vazifa, ['savdo', 'aralash', 'yordamchi', 'turar'] as const, 'Vazifa'); if (x.qavat != null) num(x.qavat, 1, 3, 'Noturar qavat'); return x;
    case 'funksiya': qamrovTekshir(x.qamrov, H, true); biri(x.vazifa, VAZIFALAR.map(v => v[0]), 'Funksiya'); return x;
    case 'joylash': { qamrovTekshir(x.qamrov, H, true); if (x.tipologiya != null) biri(x.tipologiya, TIPOLOGIYALAR.map(t => t[0]), 'Tipologiya'); if (x.maxQavat != null) num(x.maxQavat, 1, 30, 'Eng koʻp qavat'); if (x.minQavat != null) num(x.minQavat, 1, 30, 'Eng kam qavat');
      if (x.minQavat != null && x.maxQavat != null && x.minQavat > x.maxQavat) throw new Xato('Eng kam qavat eng koʻpidan katta'); if (x.umn != null) num(x.umn, 0.2, 8, 'UMN', false); if (x.chekinish != null) num(x.chekinish, 0, 40, 'Chekinish', false);
      if (x.parking != null) biri(x.parking, ['yoq', 'yer_osti', 'stilobat', 'yer_usti'] as const, 'Avtoturargoh'); if (x.savdoQavat != null) num(x.savdoQavat, 0, 3, 'Savdo qavati');
      if (['tipologiya', 'maxQavat', 'minQavat', 'umn', 'chekinish', 'parking', 'savdoQavat', 'boshqaVariant'].every(k => x[k] == null || x[k] === false)) throw new Xato('Nima oʻzgarishi aytilmagan'); return x; }
    case 'kocha_profili': mos(x.kocha, H.kochalar.map(k => k.nom), 'Koʻcha'); biri(x.profil, PROFILLAR.map(p => p[0]), 'Koʻcha profili'); if (x.binolar != null) biri(x.binolar, ['qoldir', 'qayta'] as const, 'Binolar'); return x;
    case 'xonadon': if (x.tarkib == null && x.olcham == null) throw new Xato('Xonadon tarkibi berilmagan'); if (x.tarkib != null) { if (!Array.isArray(x.tarkib) || x.tarkib.length !== 4) throw new Xato('Tarkib: 1, 2, 3, 4 xonali ulushlari kerak'); x.tarkib.forEach((v: unknown) => num(v, 0, 100, 'Ulush', false)); if (Math.abs(x.tarkib.reduce((a: number, b: number) => a + b, 0) - 100) > 1) throw new Xato('Ulushlar yigʻindisi 100 % boʻlishi kerak'); } if (x.olcham != null) biri(x.olcham, ['S', 'M', 'L'] as const, 'Oʻlcham'); return x;
    case 'tom': qamrovTekshir(x.qamrov, H); if (x.quyosh == null && x.yashil == null) throw new Xato('Tom: quyosh paneli yoki yashil ulushi kerak'); if (x.quyosh != null) num(x.quyosh, 0, 100, 'Quyosh paneli ulushi', false); if (x.yashil != null) num(x.yashil, 0, 100, 'Yashil tom ulushi', false); if ((x.quyosh ?? 0) + (x.yashil ?? 0) > 100) throw new Xato('Tom ulushlari 100 % dan oshmaydi'); return x;
    case 'meyor_tuzat': if (!Array.isArray(x.qoida) || !x.qoida.length) throw new Xato('Qaysi qoida tuzatiladi?'); return x;
    case 'ochir': qamrovTekshir(x.qamrov, H); return x;
    default: throw new Xato(`«${String(x.amal)}» degan amal yoʻq`);
  }
}

/* ---------- bajarish ---------- */
/** xulosa — nima qilindi (dastur oʻlchagan sonlar bilan); yangi — qoʻshilgan binolar; ruxsat — ushlangan obyekt sabab oʻzgarishi shart boʻlgan boshqa obyektlar (taqalgan koʻcha uchi, stilobat ustidagi seksiya) */
export interface Jurnal { bino: number; daha: string[]; izoh: string[]; xulosa: string[]; yangi: string[]; ruxsat: string[]; yolRuxsat: number[]; /** pandusi yangi joyga moslangan avtoturargoh guruhlari */ garaj: string[];
  /** «iloji boricha», «orasi 25 m» kabi buyruqda chiqqan haqiqiy masofa (amal tartib raqami boʻyicha) */ olchov: Record<number, number>; oxirgi?: number;
  /** moslab boʻlmaganda: joyning chegarasi qayerda ekani */ chegara?: string }
export const boshJurnal = (): Jurnal => ({ bino: 0, daha: [], izoh: [], xulosa: [], yangi: [], ruxsat: [], yolRuxsat: [], garaj: [], olchov: {} });
/** Joy tanlashda: shu rejada nechta YANGI chetlanish chiqadi (insolyatsiyasiz, ~0,1 s) */
export type Baho = (doc: Project) => number;
const IJT: Use[] = ['maktab', 'mtm', 'poliklinika'];
async function bajar(e: any, a: Amal, J: Jurnal, qf?: Qulf | null, baho?: Baho): Promise<void> {
  if (OBYEKT_AMAL.has(a.amal)) { bajarObyekt(e, a as unknown as AmalX, qf!, J, baho ?? (() => 0)); return; }
  const doc = (): Project => e.store.doc, H = holat(doc()), upd = (id: string, patch: object) => { const b = doc().buildings.find(x => x.id === id)!; e.store.dispatch({ type: 'updateBuilding', id, patch: { ...patch, gen: b.gen ? { ...b.gen, edited: true } : undefined } }); J.bino++; };
  const turar = (b: BinoX) => useDef(b.vazifa).res > 0 && b.kind !== 'stilobat';
  if (a.amal === 'qavat') {
    const nomli = !!a.qamrov.bino?.length, hammasi = tanlaBino(a.qamrov, H).filter(b => b.kind !== 'stilobat' && b.kind !== 'parking' && (nomli || !IJT.includes(b.vazifa))), qf0 = new Set(qulflangan(doc(), hammasi.map(b => b.id))), bs = hammasi.filter(b => !qf0.has(b.id)), yopiq = nomlar(hammasi.filter(b => qf0.has(b.id)).map(b => b.nom));
    if (!hammasi.length) throw new Xato('Bu shartga mos bino topilmadi');
    if (!bs.length) throw new Xato(`${yopiq} qulflangan: oʻlchami, shakli va qavatlari oʻzgarmaydi. Oʻzgartirish uchun binoni tanlab, qulfini oching.`);
    if (qf0.size) J.izoh.push(`${yopiq} qulflangan, unga tegilmadi.`);
    const ijt = tanlaBino(a.qamrov, H).filter(b => IJT.includes(b.vazifa)); if (!nomli && ijt.length) J.izoh.push(`${ijt.length} ta ijtimoiy binoga tegilmadi: qavati oʻz meʼyori bilan belgilanadi.`);
    let n0 = J.bino;
    for (const b of bs) { const f = Math.max(1, a.tur === 'kopi' ? Math.min(b.qavat, a.n) : a.tur === 'kami' ? Math.max(b.qavat, a.n) : a.tur === 'aniq' ? a.n : b.qavat + a.n); if (f !== b.qavat) upd(b.id, { floors: f, ...(b.noturar >= f ? { nonRes: Math.max(0, f - 1) } : {}) }); }
    // butun daha tanlangan boʻlsa — chegara generator parametriga ham yoziladi, aks holda keyingi qayta joylashda yoʻqoladi
    if (a.tur !== 'farq' && !nomli && !a.qamrov.kocha?.length && a.qamrov.qavatDan == null && a.qamrov.qavatGacha == null) {
      const gs = new Set(H.dahalar.filter(d => d.grp && d.gen && !(d.gen as any).soc && d.bino.length && d.bino.every(n => bs.some(b => b.nom === n) || IJT.includes(H.binolar.find(b => b.nom === n)!.vazifa))).map(d => d.grp!));
      const yoz = (g: any) => { const G = { ...g }; if (a.tur !== 'kami') { G.maxF = Math.min(G.maxF ?? 99, a.n); if (a.tur === 'aniq') G.maxF = a.n; if (G.towerF != null) G.towerF = Math.min(G.towerF, a.n); G.minF = Math.min(G.minF ?? 1, G.maxF); } if (a.tur !== 'kopi') { G.minF = a.n; G.maxF = Math.max(G.maxF ?? a.n, a.n); } return G; };
      if (gs.size && doc().zones.some(z => gs.has(z.id))) e.store.dispatch({ type: 'setZones', zones: doc().zones.map(z => gs.has(z.id) && z.gen ? { ...z, gen: yoz(z.gen) } : z) });
    }
    if (J.bino === n0) J.izoh.push('Hech bir bino qavati oʻzgarmadi: shart allaqachon bajarilgan.');
  } else if (a.amal === 'birinchi_qavat') {
    const bs = tanlaBino(a.qamrov, H).filter(turar), past = bs.filter(b => b.qavat < 2 || ['uy', 'taunhaus', 'villa'].includes(b.kind)), ok = bs.filter(b => !past.includes(b)); if (!ok.length) throw new Xato('Bu shartga mos turar joy binosi topilmadi');
    if (past.length) J.izoh.push(`${past.length} ta past qavatli uyga tegilmadi.`);
    for (const b of ok) { const n = a.vazifa === 'turar' ? 0 : Math.min(b.qavat - 1, a.qavat ?? 1), g = a.vazifa === 'aralash' ? 'yarim' : a.vazifa === 'yordamchi' ? 'yordamchi' : undefined, src: any = doc().buildings.find(x => x.id === b.id)!; if (src.nonRes !== n || (src.ground ?? undefined) !== g) { if (n === 0 && src.mtm) { J.izoh.push(`${b.nom}: 1-qavatda MTM bor, tegilmadi.`); continue; } upd(b.id, { nonRes: n, ground: g }); } }
  } else if (a.amal === 'funksiya') {
    const ds = tanlaDaha(a.qamrov, H); if (!ds.length) throw new Xato('Bunday daha topilmadi');
    for (const d of ds) {
      const b = e.plan().blocks[d.i], lab = e.blockLabel(d.i);
      if (b.parcelId) e.store.dispatch({ type: 'updateParcel', id: b.parcelId, patch: { use: a.vazifa } });
      else e.store.dispatch({ type: 'setZones', zones: [...doc().zones.filter(z => z.id !== lab.id), { ...lab, use: a.vazifa, ...(useDef(d.vazifa).res > 0 === useDef(a.vazifa).res > 0 ? {} : { gen: undefined }) }] });
      const j = e.plan().blocks.findIndex((q: any) => (q.parcelId ?? q.labelId) === (b.parcelId ?? lab.id)); if (j < 0) throw new Xato(`${d.nom}: daha topilmadi`);
      const grp = b.parcelId ?? lab.id;
      if (a.vazifa === 'avtoturargoh') { if (!e.generateParking(j, 3, true)) J.izoh.push(`${d.nom}: ${e.genNotes[0] ?? 'avtoturargoh sigʻmadi'}`); }
      else if (useDef(a.vazifa).build) joyla(e, j, {}, J, d.nom);
      else { const drop = staleGen(doc(), grp, b.rings[0], []); e.store.dispatch({ type: 'replaceGroup', grp, drop, sections: [], garage: null }); }
      const qol = doc().buildings.filter(x => !x.gen && holatIchida(x, b.rings[0], doc())); if (qol.length) J.izoh.push(`${d.nom}: qoʻlda chizilgan ${qol.length} ta bino joyida qoldi.`);
      J.daha.push(d.nom);
    }
  } else if (a.amal === 'joylash') {
    const ds = tanlaDaha(a.qamrov, H).filter(d => useDef(d.vazifa).build && !IJT.includes(d.vazifa)); if (!ds.length) throw new Xato('Qayta joylash mumkin boʻlgan daha topilmadi');
    for (const d of ds) { const ok = typoAllowed(d.vazifa); if (a.tipologiya && !ok.includes(a.tipologiya)) throw new Xato(`${d.nom} («${useDef(d.vazifa).name}») uchun «${TYPO_NAME[a.tipologiya]}» tipologiyasi yoʻq`);
      const g: any = d.gen ?? {}, over: Partial<GenParams> = { ...(a.tipologiya ? { typology: a.tipologiya } : {}), ...(a.maxQavat != null ? { maxF: a.maxQavat, minF: Math.min(a.minQavat ?? g.minF ?? 5, a.maxQavat), towerF: Math.min(g.towerF ?? 16, a.maxQavat) } : {}), ...(a.minQavat != null && a.maxQavat == null ? { minF: a.minQavat, maxF: Math.max(g.maxF ?? 12, a.minQavat) } : {}), ...(a.umn != null ? { far: a.umn } : {}), ...(a.chekinish != null ? { setback: a.chekinish, setbackAuto: false } : {}), ...(a.parking ? { parking: a.parking, parkNorm: true } : {}), ...(a.savdoQavat != null ? { nonRes: a.savdoQavat } : {}), ...(a.boshqaVariant ? { variant: (g.variant ?? 0) + 1 } : {}) };
      const ed = doc().buildings.filter(b => b.gen?.grp === d.grp && b.gen?.edited).length; if (ed) J.izoh.push(`${d.nom}: qoʻlda tahrirlangan ${ed} ta bino yangisiga almashdi.`);
      joyla(e, d.i, over, J, d.nom); J.daha.push(d.nom);
      if (a.umn != null) { const u = holat(doc()).dahalar.find(x => x.nom === d.nom)!; if (Math.abs(u.umn - a.umn) > a.umn * 0.1) J.izoh.push(`${d.nom}: soʻralgan UMN ${String(a.umn).replace('.', ',')}, chiqqani ${u.umn.toFixed(2).replace('.', ',')}: chekinish va oraliqlar koʻproq (yoki aynan) sigʻdirmaydi.`); } }
  } else if (a.amal === 'kocha_profili') {
    const key = (r: XY[]) => r.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(';'), old = new Map(H.dahalar.map(d => [d.grp, key(d.ring)]));
    let k = 0; for (const n of a.kocha) { const s = H.kochalar.find(x => x.nom === n)!; if (s.profil === a.profil) continue; e.store.dispatch({ type: 'updateStreet', id: s.id, patch: { profile: a.profil } }); k++; }
    if (!k) { J.izoh.push('Koʻcha allaqachon shu profilda.'); return; }
    // Labda daha chegarasi surilsa, avtomatik binolar saqlangan parametrlar bilan butunlay qayta joylanadi (sinovda GFA 117 → 155 ming m² boʻlib ketdi).
    // Buyruqda faqat soʻralgan narsa oʻzgaradi: binolar joyida qoladi, qizil chiziqqa yaqinlashgani meʼyor solishtiruvida chiqadi. Qayta joylash — aniq soʻralsa
    const oz = holat(doc()).dahalar.filter(d => d.grp && old.has(d.grp) && old.get(d.grp) !== key(d.ring));
    if (a.binolar === 'qayta') for (const d of oz) { if (!d.gen || !d.bino.length) continue; const o = H.dahalar.find(x => x.grp === d.grp)!; joyla(e, d.i, {}, J, d.nom); J.daha.push(d.nom); const y = holat(doc()).dahalar.find(x => x.grp === d.grp)!; J.izoh.push(`${d.nom}: qayta joylandi, UMN ${o.umn.toFixed(2).replace('.', ',')} edi, ${y.umn.toFixed(2).replace('.', ',')} boʻldi.`); }
    else if (oz.some(d => d.bino.length)) J.izoh.push(`${oz.filter(d => d.bino.length).map(d => d.nom).join(', ')} chegarasi surildi, binolar joyida qoldi.`);
  } else if (a.amal === 'xonadon') e.store.dispatch({ type: 'setSettings', patch: { ...(a.tarkib ? { aptMix: a.tarkib } : {}), ...(a.olcham ? { aptSize: a.olcham } : {}) } });
  else if (a.amal === 'tom') { const bs = tanlaBino(a.qamrov, H); if (!bs.length) throw new Xato('Bu shartga mos bino topilmadi'); for (const b of bs) { const src: any = doc().buildings.find(x => x.id === b.id), u: any = roofUseOf(src); e.store.dispatch({ type: 'styleBuildings', ids: [b.id], roofUse: { ...u, ...(a.quyosh != null ? { pv: a.quyosh / 100 } : {}), ...(a.yashil != null ? { green: a.yashil / 100 } : {}) } }); J.bino++; } }
  else if (a.amal === 'ochir') { const bs = tanlaBino(a.qamrov, H); if (!bs.length) throw new Xato('Bu shartga mos bino topilmadi'); for (const b of bs) { e.store.dispatch({ type: 'removeBuilding', id: b.id }); J.bino++; } }
  else if (a.amal === 'meyor_tuzat') {
    const R = tezQoida(doc()).rules, hamma = a.qoida.includes('hammasi'), ids = hamma ? R.filter(r => r.status === 'fail' && !(r.fix && KATTA.has(r.fix.id) && r.fix.id !== 'pv-50')).map(r => r.id) : a.qoida;
    if (hamma) { const k = R.filter(r => r.status === 'fail' && r.fix && KATTA.has(r.fix.id) && r.fix.id !== 'pv-50'); if (k.length) J.izoh.push(`Bular hajmni keskin oʻzgartiradi, alohida soʻrang: ${k.map(r => `«${r.title}»`).join('; ')}.`); }
    for (const id of ids) { const r0 = R.find(x => x.id === id); if (!r0) throw new Xato(`«${id}» qoidasi topilmadi`); const D = hosila(doc()), r = evaluateAll(D, doc()).find(x => x.id === id) ?? r0; if (r.status === 'pass' || r.status === 'na') continue;
      if (!r.fix) { J.izoh.push(`${r.title}: avtomatik yechimi yoʻq, reja darajasidagi qaror kerak.`); continue; }
      if (id === 'density-84' || id === 'housing-82') { zichlik(e, id, J); continue; }
      const t0 = doc(); e.last = { d: D, results: [] }; xabarlar.length = 0; e.applyFix(r.fix.id); await nafas(); if (t0 === doc()) J.izoh.push(`${r.title}: ${xabarlar.at(-1) ?? 'oʻzgarish boʻlmadi'}`); else J.izoh.push(`${r.title}: ${xabarlar.at(-1) ?? r.fix.label}`); }
  }
}
/** Zichlik: turar qavatlar mutanosib kamayadi, faqat soʻralgan qoida bajarilguncha. Labdagi tugma 82 va 84-bandni birga yechadi va keragidan koʻp kesadi */
function zichlik(e: any, id: string, J: Jurnal): void {
  const f0 = new Map<string, number>(e.store.doc.buildings.map((b: any) => [b.id, b.floors])), nom = id === 'density-84' ? 'Aholi zichligi' : 'Uy-joy fondi zichligi'; let r: Result | undefined;
  for (let it = 0; it < 12; it++) {
    const d = hosila(e.store.doc); r = evaluateAll(d, e.store.doc).find(x => x.id === id); if (!r || r.status !== 'fail') break; const km = kamomad(r)!, f = Math.max(0.5, (r.value! - km) / r.value!);
    const bs = e.store.doc.buildings.filter((b: any) => useDef(b.use).res > 0 && b.gen?.kind !== 'stilobat' && b.floors - b.nonRes > 1); if (!bs.length) break;
    // chegaraga yaqinlashganda eng baland binolardan bittadan olinadi
    if (f > 0.97) { const mx = Math.max(...bs.map((b: any) => b.floors)); for (const b of bs.filter((b: any) => b.floors === mx)) e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: b.floors - 1 } }); }
    else for (const b of bs) { const rf = b.floors - b.nonRes, n = Math.max(1, Math.round(rf * f)); if (n < rf) e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: b.nonRes + n } }); else if (it > 2) e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: b.floors - 1 } }); }
  }
  const ch = e.store.doc.buildings.filter((b: any) => f0.get(b.id) !== b.floors); J.bino += ch.length;
  J.izoh.push(`${nom}: ${ch.length} ta binoning qavati kamaydi.${r?.status === 'fail' ? ' Qavat bilan yechilmadi: daha maydoni yoki funksiyasi oʻzgarishi kerak.' : ''}`);
}
const holatIchida = (b: any, ring: XY[], doc: Project) => ichida(centroid(b.footprint.map(frame(doc.origin).toLocal)) as XY, ring);
function joyla(e: any, i: number, over: Partial<GenParams>, J: Jurnal, nom: string): void {
  kuzat.f(`${nom}: binolar joylanmoqda`); e.selBlock = null;
  // avtoturargoh qavatlar yakuniy boʻlgach oʻlchanadi — «Joylashtirish» tugmasidagi bilan bir xil (editor.genBatch)
  const [n, fx] = e.genBatch(() => { const n = e.generateBlock(i, true, over), b = e.plan().blocks[i]; return [n, e.repairNorms(new Set([b.parcelId ?? b.labelId]))]; }) as [number, string[]];
  const muhim = (e.genNotes as string[]).filter(s => /sigʻma|yetmadi|yaroqli|pasaytir|→/.test(s)).slice(0, 2);
  for (const s of [...muhim, ...fx]) J.izoh.push(`${nom}: ${s}`); if (!n && !muhim.length) J.izoh.push(`${nom}: bino joylashmadi.`);
}

/* ---------- hisob va meʼyorlar ---------- */
export const tekshirilmaydi = (): [string, string, string][] => [
  ...(atrof.osm ? [] : [['Atrofdagi mavjud uylargacha masofa', 'ShNQ 2.07.01-23, 79-band', 'atrof yuklanmagan (1-qadam)'], ['Atrofdagi binolar soyasi', 'SanQvaN 0102-25, 95-band', 'atrof yuklanmagan (1-qadam)']] as [string, string, string][]),
  ['Maktab, bogʻcha, bekatgacha piyoda masofa', 'ShNQ 2.07.01-23, 382, 539-bandlar', 'qabul qilingach 9-qadamda hisoblanadi'], ['Hovli insolyatsiyasi', 'SanQvaN 0102-25, 95-band', 'qabul qilingach 6-qadamda hisoblanadi'], ['Vertikal rejalashtirish va suv oqimi', 'ShNQ 2.07.01-23, 601-band', 'relyef bilan alohida hisob'],
];
/** Koʻchaning oʻz kesimi (doc.profiles) umumiy roʻyxatda turadi: boshqa hujjat bilan ishlagandan keyin eski kengligi qolib ketmasin */
const hosila = (doc: Project): Derived => { setUserProfiles(doc.profiles); return derive(doc); };
export function tezQoida(doc: Project, d: Derived = hosila(doc), insolsiz = false): { d: Derived; rules: Result[] } {
  const e = new Joylash(doc) as any, ns = projNorm(doc), rs = [...evaluateAll(d, doc), ...e.planRules(), ...(atrof.osm ? [e.ctxRule()] : []), ...(insolsiz ? [] : insol(doc)), ...garaj(doc)];
  return { d, rules: abroadRules(rs, ns, doc.settings.normOn).concat(siteCondResults(d, doc)).map(aniq) };
}
/** Labda yoʻq tekshiruv: yer osti avtoturargoh konturi koʻcha koridoriga (muhandislik tarmoqlari yoʻliga) chiqib qolmaganmi */
function garaj(doc: Project): Result[] {
  const g = doc.garages.filter(x => x.kind === 'yer_osti'); if (!g.length) return []; const fr = frame(doc.origin), cor = computePlan(doc).corridors.map(p => p.map(r => [...r, r[0]])) as any; let m2 = 0, n = 0;
  if (cor.length) for (const x of g) { const r = x.ring.map(fr.toLocal) as XY[]; let a = 0; try { a = (polygonClipping.intersection([[...r, r[0]]] as any, cor) as any[]).reduce((t, p) => t + Math.abs(area(p[0].slice(0, -1))), 0); } catch { /* */ } if (a > 5) { m2 += a; n++; } }
  return [{ id: 'garaj-koridor', title: 'Yer osti avtoturargoh koʻcha koridoridan tashqarida', status: n ? 'review' : 'pass', value: Math.round(m2), unit: 'm²', limit: '0', note: n ? `${n} ta avtoturargoh konturi koʻcha koridoriga ${Math.round(m2)} m² chiqib turibdi: tarmoqlar bilan kelishish yoki dahani qayta joylash kerak.` : 'Kontur koʻcha koridoriga chiqmaydi.', source: { doc: 'Rejalash qoidasi', clause: 'ANDOZA', edition: '—', verified: false } }];
}
/** Chegaraning oʻzida turgan qiymat (24,99999999979 ≥ 25) hisob xatosi sabab «mos emas» boʻlib qolmasin: 5 mm dan kichik farq bajarilgan sanaladi */
const aniq = (r: Result): Result => { const m = String(r.limit ?? '').match(/^([≥≤])\s*(\d+(?:[.,]\d+)?)$/); if (r.status !== 'fail' || r.unit !== 'm' || !m || typeof r.value !== 'number') return r; const L = +m[2].replace(',', '.'); return Math.abs(r.value - L) < 0.005 ? { ...r, value: L, status: 'pass', where: undefined } : r; };
/** Kvartira derazalari insolyatsiyasi — editor.runApts bilan bir xil hisob (22-mart, 10 daqiqalik qadam); atrof yuklangan boʻlsa — atrof binolari va relyef bilan */
export function insol(doc: Project): Result[] {
  const plans = planApartments(doc); if (!plans.length || projNorm(doc) === 'UA') return [];
  const q = plans.flatMap(p => p.ring), X = q.map(p => p[0]), Y = q.map(p => p[1]), prisms = (new Joylash(doc) as any).aroundPrisms(Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y), 350), pts = windowPoints(plans), byId = new Map(doc.buildings.map(b => [b.id, b])), H = yer(doc), poy = plans.map(p => Math.min(...p.ring.map(q => H(q[0], q[1]))));
  const st = evaluateApts(plans, pts, ...(() => { const r = windowSun(pts.map(q => plans[q.sec].layout.mods[q.m].p), pts.map(q => poy[q.sec] + levelZ(doc.settings, byId.get(plans[q.sec].bid)!, plans[q.sec].z0 + q.f) + 1.2), pts.map(q => plans[q.sec].layout.mods[q.m].az), prisms, daySteps(2026, 3, 22, doc.origin[1], doc.origin[0], 10, 3)); return [r.run, r.total] as const; })(), { need: 2 });
  const S = { doc: 'SanQvaN 0102-25', edition: '2025', verified: true }, pct = (a: number) => st.apts ? a / st.apts * 100 : 0, mk = (id: string, title: string, clause: string, ok: number, note: string): Result => ({ id, title, source: { ...S, clause }, status: ok === st.apts ? 'pass' : 'fail', value: pct(ok), unit: '% kvartira', limit: '100', digits: 1, note: `${st.apts - ok} / ${st.apts} kvartirada ${note}` });
  return [mk('insol-apartments', 'Kvartiralar insolyatsiyasi (derazalar)', '94, 95-bandlar', st.insolOk, 'talab bajarilmaydi: 22 mart, xonada uzluksiz 2 soat.' + (atrof.osm ? '' : ' Atrof binolarisiz hisoblandi.')), mk('west-apartments', 'Yashash xonalari gʻarbga qaramasligi', '15-band, 1-xatboshi', st.westOk, 'gʻarbga qaragan yashash xonasi bor.'), mk('se-apartments', 'Yashash xonalari janub va sharqqa qarashi', '15-band, 2-xatboshi', st.seOk, '2 va 3 xonali uchun yoʻnalish talabi bajarilmaydi.')];
}

/** Qoidaning kamomadi: 0 — bajarilgan, katta — yomon; null — bitta songa keltirib boʻlmaydi */
export function kamomad(r: Result): number | null {
  if (r.status === 'pass' || r.status === 'na') return 0;
  const v = r.value, L = String(r.limit ?? '').replace(/\s/g, '').replace(',', '.'); if (typeof v !== 'number' || !Number.isFinite(v)) return r.where?.bids?.length ?? null;
  let m: RegExpMatchArray | null;
  if ((m = L.match(/^≤(\d+(?:\.\d+)?)/))) return Math.max(0, v - +m[1]);
  if ((m = L.match(/^≥(\d+(?:\.\d+)?)/))) return Math.max(0, +m[1] - v);
  if ((m = L.match(/^(\d+(?:\.\d+)?)[–-](\d+(?:\.\d+)?)/))) return Math.max(0, +m[1] - v, v - +m[2]);
  if (L === '0') return Math.max(0, v);
  if ((m = String(r.unit ?? '').match(/^\/\s*(\d+)/)) && /hammasi|\d/.test(L)) return Math.max(0, +m[1] - v);
  if ((m = L.match(/^(\d+(?:\.\d+)?)$/))) return Math.abs(+m[1] - v);
  return r.where?.bids?.length ?? null;
}
export type Tur = 'yangi' | 'yomon' | 'tuzaldi' | 'yaxshi' | 'korib' | 'ozgardi';
export interface MFarq { id: string; tur: Tur; title: string; manba: string; oldin: Result | null; keyin: Result | null; joyi: string[] }
const T0: Record<string, number> = { pass: 0, na: 0, review: 1, fail: 2 };
export function solishtir(A: Result[], B: Result[]): MFarq[] {
  const a = new Map(A.map(r => [r.id, r])), out: MFarq[] = [];
  for (const y of B) { const x = a.get(y.id) ?? null, s0 = T0[x?.status ?? 'na'], s1 = T0[y.status]; let tur: Tur | null = null;
    if (s1 === 2 && s0 < 2) tur = 'yangi'; else if (s0 === 2 && s1 < 2) tur = 'tuzaldi'; else if (s1 === 1 && s0 === 0) tur = 'korib';
    else if (s1 && s0 === s1) { const k0 = kamomad(x!), k1 = kamomad(y), eps = /% kvartira/.test(y.unit ?? '') ? 1 : Math.max(0.05, Math.abs(k0 ?? 0) * 0.005); const yk: Tur = s1 === 2 ? 'yomon' : 'korib', b0 = x!.where?.bids?.length ?? 0, b1 = y.where?.bids?.length ?? 0;
      if (k0 != null && k1 != null && Math.abs(k1 - k0) > eps) tur = k1 > k0 ? yk : 'yaxshi'; else if (b1 !== b0 && (x!.value === y.value || k0 == null)) tur = b1 > b0 ? yk : 'yaxshi'; else if (x!.value !== y.value) tur = 'ozgardi'; }
    else if (s0 === 1 && s1 === 0) tur = 'yaxshi'; else if (x && x.value !== y.value) tur = 'ozgardi';
    if (tur) out.push({ id: y.id, tur, title: y.title, manba: `${y.source.doc}, ${y.source.clause}`, oldin: x, keyin: y, joyi: y.where?.bids ?? [] }); }
  const T: Tur[] = ['yangi', 'yomon', 'korib', 'tuzaldi', 'yaxshi', 'ozgardi']; return out.sort((p, q) => T.indexOf(p.tur) - T.indexOf(q.tur));
}

export interface Hisob { doc: Project; rules: Result[]; kpi: Record<string, number | null>; sanoq: { fail: number; review: number; pass: number; na: number } }
export function hisob(doc: Project, insolsiz = false): Hisob {
  const { d, rules } = tezQoida(doc, hosila(doc), insolsiz), k = cmpKpi(doc, d, evaluateAll(d, doc));
  return { doc, rules, kpi: { gfa: k.gfa, umn: d.far, umnMax: k.umn, apt: k.apt, pop: k.pop, bld: k.bld, maxFl: k.maxFl, density: d.density, parkReq: d.parkingReq, parkProv: d.parkingProv, green: d.greenShareTotal * 100, greenPP: d.greenPerPerson, mtm: d.mtmCap, school: d.schoolCap, cost: k.cost, margin: k.margin }, sanoq: { fail: rules.filter(r => r.status === 'fail').length, review: rules.filter(r => r.status === 'review').length, pass: rules.filter(r => r.status === 'pass').length, na: rules.filter(r => r.status === 'na').length } };
}
export interface Taklif { h: Hisob; farq: MFarq[]; jurnal: Jurnal; ozgarganBino: string[] }
const imzo = (b: any) => { const { gen: _g, id: _i, ...x } = b; return JSON.stringify(x); };
const ozgarganlar = (a: Project, b: Project): string[] => { const old = new Map(a.buildings.map(x => [x.id, imzo(x)])); return b.buildings.filter(x => old.get(x.id) !== imzo(x)).map(x => x.id); };
function taklif(asl: Hisob, doc: Project, J: Jurnal, insolsiz = false): Taklif { const h = hisob(doc, insolsiz); return { h, farq: solishtir(asl.rules, h.rules), jurnal: J, ozgarganBino: ozgarganlar(asl.doc, doc) }; }

/** Ushlangan obyektga berilgan umumiy amallar (qavat, tom, funksiya…) natijasi soʻz bilan; sonlar hujjatdan */
function xulosala(H0: Holat, H1: Holat, a: any, q: Qulf, J: Jurnal): void {
  const T = tutilgan(q, H0), ids = new Set(T.binolar.map(b => b.id)), y = new Map(H1.binolar.map(b => [b.id, b])), bs = T.binolar.length ? T.binolar : H0.binolar.filter(b => b.daha && T.dahalar.some(d => d.nom === b.daha)), nom = ids.size ? nomlar(T.binolar.map(b => b.nom)) : nomlar(T.dahalar.map(d => d.nom), 'daha'), v = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');
  if (a.amal === 'qavat') { const oz = bs.filter(b => y.get(b.id) && y.get(b.id)!.qavat !== b.qavat); if (!oz.length) return; const f = new Set(oz.map(b => y.get(b.id)!.qavat - b.qavat)), or = (v: number[]) => { const a = Math.min(...v), z = Math.max(...v); return a === z ? `${a}` : `${a}–${z}`; }; J.xulosa.push(oz.length <= 3 ? oz.map(b => `${b.nom}: ${b.qavat} → ${y.get(b.id)!.qavat} qavat`).join(', ') : `${nom}: ${oz.length} ta bino ${f.size === 1 ? `${Math.abs([...f][0])} qavat ${[...f][0] > 0 ? 'balandroq' : 'pastroq'}`   : `${or(oz.map(b => b.qavat))} → ${or(oz.map(b => y.get(b.id)!.qavat))} qavat`}`); }
  else if (a.amal === 'birinchi_qavat') J.xulosa.push(`${nom}: ${a.qavat && a.qavat > 1 ? `pastki ${a.qavat} qavat` : '1-qavat'} ${{ savdo: 'savdo va xizmat', aralash: 'koʻcha tomoni savdo, hovli tomoni yordamchi xonalar', yordamchi: 'yordamchi xonalar', turar: 'turar joy' }[a.vazifa as string]}`);
  else if (a.amal === 'tom') J.xulosa.push(`${nom} tomi: ${[a.quyosh != null ? `quyosh paneli ${a.quyosh} %` : '', a.yashil != null ? `yashil ${a.yashil} %` : ''].filter(Boolean).join(', ')}`);
  else if (a.amal === 'ochir') J.xulosa.push(ids.size ? `${nom} olib tashlandi` : `${nom} tozalandi: ${bs.length} ta bino olib tashlandi`);
  else if (a.amal === 'funksiya') J.xulosa.push(`${nom}: «${useDef(T.dahalar[0].vazifa).name}» oʻrniga «${useDef(a.vazifa).name}»`);
  else if (a.amal === 'joylash') for (const d of T.dahalar) { const n = H1.dahalar.find(x => x.grp === d.grp || x.nom === d.nom); if (n) J.xulosa.push(`${d.nom} qayta joylandi: ${d.bino.length} → ${n.bino.length} ta bino, UMN ${v(d.umn)} → ${v(n.umn)}`); }
  else if (a.amal === 'kocha_profili') for (const k of T.kochalar) { const n = H1.kochalar.find(x => x.id === k.id)!; if (n.profil !== k.profil) J.xulosa.push(`${k.nom}: «${PROFILES.find(p => p.id === n.profil)?.name ?? n.profil}», ${v(k.eni)} → ${v(n.eni)} m`); }
}

/** Sinab koʻrish: joriy hujjat oʻzgarmaydi. Xato boʻlsa hech narsa qoʻllanmaydi (yarim bajarilgan buyruq boʻlmaydi) */
export async function qur(asl: Hisob, amallar: unknown[], q?: Qulf | null): Promise<{ doc: Project; J: Jurnal }> {
  if (!Array.isArray(amallar) || !amallar.length) throw new Xato('Amal yoʻq'); if (amallar.length > (q ? 12 : 6)) throw new Xato(q ? 'Bitta obyektga ketma-ket 12 tadan koʻp buyruq toʻplandi: avval qoʻllang.' : 'Bitta buyruqda koʻpi bilan 6 amal');
  qotir(asl.doc); const e = new Joylash(asl.doc) as any, J = boshJurnal(), baho: Baho = d => yangiSoni(asl, d, true);
  for (const [i, x] of amallar.entries()) { const H = holat(e.store.doc), a = tekshir(x, H, q); J.oxirgi = undefined; await bajar(e, a, J, q, baho); if (J.oxirgi != null) J.olchov[i] = J.oxirgi; if (q && !OBYEKT_AMAL.has(a.amal)) xulosala(H, holat(e.store.doc), a, q, J); }
  const doc: Project = e.store.doc; if (doc === asl.doc || JSON.stringify({ ...doc, updated: 0 }) === JSON.stringify({ ...asl.doc, updated: 0 })) throw new Xato(J.izoh[0] ?? 'Reja oʻzgarmadi: shart allaqachon bajarilgan');
  if (q) { const chet = begona(asl.doc, doc, q, J); if (chet.length) throw new Xato(`Bu buyruq ushlanmagan narsaga ham tegadi (${chet.slice(0, 4).join(', ')}), shuning uchun bajarilmadi.`); }
  J.izoh = [...new Set(J.izoh)]; return { doc, J };
}
/** tez — geometriya tayyor boʻlgan zahoti; chala — kvartira insolyatsiyasidan boshqa hamma qoida bilan (uzoq qismi hali hisoblanmoqda) */
export async function sina(asl: Hisob, amallar: unknown[], q?: Qulf | null, tez?: (x: { doc: Project; J: Jurnal; ozgargan: string[] }) => void, chala?: (t: Taklif) => void): Promise<Taklif> {
  const x = await qur(asl, amallar, q); if (tez) { tez({ ...x, ozgargan: ozgarganlar(asl.doc, x.doc) }); await nafas(); } if (chala) { chala(taklif(asl, x.doc, x.J, true)); await nafas(); } return taklif(asl, x.doc, x.J);
}
const yangiSoni = (asl: Hisob, doc: Project, insolsiz: boolean): number => solishtir(asl.rules, tezQoida(doc, hosila(doc), insolsiz).rules).filter(f => f.tur === 'yangi').length;
/** Zichlik turidagi buzilishni «Tuzat» butun rejani pasaytirib yechadi: buyruq egasining niyatiga teskari. Moslashda ishlatilmaydi, alohida buyruq bilan soʻraladi */
const KATTA = new Set(['floors-down', 'mtm', 'parking', 'szz-belt', 'pv-50']);
/** Meʼyorga moslash: faqat shu buyruq keltirgan YANGI buzilishlar. Avvalgilariga tegilmaydi. Yechim topilmasa — null */
export async function mosla(asl: Hisob, t: Taklif, amallar?: unknown[], q?: Qulf | null): Promise<Taklif | null> {
  if (q) return moslaObyekt(asl, t, (amallar ?? []) as AmalX[], q);
  const yangi = (x: Taklif) => x.farq.filter(f => f.tur === 'yangi'), og = (x: Taklif) => yangi(x).length * 100 + x.farq.filter(f => f.tur === 'yomon').length; if (!yangi(t).length) return null;
  const J: Jurnal = boshJurnal(), q0 = new Map(asl.doc.buildings.map(b => [b.id, b.floors])); let cur = t, best: Taklif = t;
  const qadam = async (doc: Project, f: (e: any) => void): Promise<boolean> => { const e = new Joylash(doc) as any; e.last = { d: hosila(doc), results: [] }; f(e); await nafas(); if (e.store.doc === doc) return false; cur = taklif(asl, e.store.doc, { ...J, izoh: [...new Set(J.izoh)] }); if (og(cur) < og(best) && !(t.ozgarganBino.length && !cur.ozgarganBino.length)) best = cur; return true; };
  // 1) pandus va shamollatish shaxtalari yangi hovliga moslab qayta qoʻyiladi
  if (yangi(cur).some(f => f.id === 'ug-park-415' || f.id === 'park-414')) { kuzat.f('Pandus va shaxtalar qayta joylashtirilmoqda'); J.izoh.push('Yer osti avtoturargoh pandusi va shamollatish shaxtalari yangi hovliga moslab qayta qoʻyildi'); await qadam(cur.h.doc, e => { for (const g of e.store.doc.garages) e.placeEntries(g.grp, true); }); }
  // 2) koʻtarilgan binolar: yangi buzilishga sabab boʻlgani bittadan pasaytiriladi (asl qavatdan pastga emas), qolganlari soʻralgan balandlikda qoladi
  { const t1 = new Map(cur.h.doc.buildings.map(b => [b.id, b.floors])), osgan = (d: Project) => d.buildings.filter(b => q0.has(b.id) && b.floors > q0.get(b.id)!); let tush = 0;
    while (yangi(cur).length && osgan(cur.h.doc).length && tush++ < 9) { kuzat.f(`Meʼyorga sigʻadigan qavat izlanmoqda (${tush})`); const ayb = new Set(yangi(cur).flatMap(f => f.joyi)), os = osgan(cur.h.doc), sel = os.filter(b => ayb.has(b.id)), ids = new Set((sel.length ? sel : os).map(b => b.id));
      await qadam(cur.h.doc, e => { for (const id of ids) { const b = e.store.doc.buildings.find((x: any) => x.id === id); e.store.dispatch({ type: 'updateBuilding', id, patch: { floors: b.floors - 1 } }); } }); }
    if (tush) { const d = best.h.doc.buildings.filter(b => (t1.get(b.id) ?? 0) > b.floors), q = d.filter(b => b.floors === q0.get(b.id)).length; if (d.length) { J.izoh.push(`${q === d.length ? `${q} ta bino avvalgi qavatida qoldi` : `${d.length} ta bino soʻralganidan past olindi${q ? `, shundan ${q} tasi avvalgi qavatida qoldi` : ''}`}`); best = { ...best, jurnal: { ...J, izoh: [...new Set(J.izoh)] } }; } } }
  // 3) qolgan yangi buzilish — Labning oʻz «Tuzat» yechimi
  for (const f of yangi(best)) { const fx = f.keyin?.fix; if (!fx || KATTA.has(fx.id)) continue; kuzat.f(`${f.title}: tuzatilmoqda`); cur = best; xabarlar.length = 0; const J0 = J.izoh.slice(); J.izoh.push(`${f.title}: ${fx.label.toLowerCase()}`); const old = best; await qadam(cur.h.doc, e => e.applyFix(fx.id)); if (best === old) J.izoh = J0; }
  // 4) surish yordam bermasa (qizil chiziq, oraliq) — faqat sababchi binolar koʻpi bilan 3 qavat pasaytiriladi: talab balandlikka mutanosib
  if (yangi(best).some(f => ['redline-79', 'spacing-79', 'qoshni-79', 'hovli-79-3', 'seismic-height'].includes(f.id))) {
    cur = best; const f0 = new Map(cur.h.doc.buildings.map(b => [b.id, b.floors])), J0 = J.izoh.slice(), b0 = best;
    for (let k = 0; k < 3 && yangi(cur).length; k++) { kuzat.f(`Qizil chiziq va oraliqlar uchun qavat izlanmoqda (${k + 1})`); const ids = new Set(yangi(cur).flatMap(f => f.joyi)); await qadam(cur.h.doc, e => { for (const b of e.store.doc.buildings.filter((x: any) => ids.has(x.id) && x.floors > 3 && x.gen?.kind !== 'stilobat')) e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: b.floors - 1 } }); }); }
    if (best !== b0) { const n = best.h.doc.buildings.filter(b => b.floors < f0.get(b.id)!).length; J.izoh = [...J0, `${n} ta bino 1–3 qavat pasaydi: masofa talabi balandlikka mutanosib (79-band)`]; best = { ...best, jurnal: { ...J, izoh: [...new Set(J.izoh)] } }; }
  }
  if (og(best) >= og(t) || yangi(best).length >= yangi(t).length) return null;
  if (t.ozgarganBino.length && !best.ozgarganBino.length) return null;   // moslash buyruqni butunlay bekor qilib yubordi
  return best;
}

/**
 * Ushlangan obyekt uchun moslash: faqat shu obyektning oʻlchami yoki qavati kamayadi, boshqa binoga tegilmaydi.
 * 1) surish, burish, kengaytirish masofasi yangi buzilish yoʻqoladigan eng katta qiymatgacha qisqaradi; 2) koʻtarilgan yoki yangi bino qavati bittadan tushadi.
 */
async function moslaObyekt(asl: Hisob, t: Taklif, amallar: AmalX[], q: Qulf): Promise<Taklif | null> {
  const yangi = (x: Taklif) => x.farq.filter(f => f.tur === 'yangi'), n0 = yangi(t).length; if (!n0) return null;
  // har qadamda kvartira insolyatsiyasi qayta hisoblanmaydi, agar buzilish unga tegishli boʻlmasa; oxirgi natija toʻliq hisoblanadi
  const og = yangi(t).some(f => /-apartments$/.test(f.id)), sanoq = (doc: Project): number => yangiSoni(asl, doc, !og);
  const xs = amallar.map((a, i) => (a.amal === 'olcham' && a.tur === 'aniq') || (a.amal === 'kocha_en' && a.tur !== 'farq') ? farqga(asl, a, q) : t.jurnal.olchov[i] != null ? { ...a, oraliq: undefined, m: t.jurnal.olchov[i] } : a); let eng: { doc: Project; J: Jurnal } | null = null, engN = n0;
  // avtoturargoh pandusi va shaxtalari oʻzgargan hovlida eski joyida qolib, derazaga yaqin tushishi mumkin: oʻsha dahaniki qayta joylanadi
  const garajli = yangi(t).some(f => f.id === 'ug-park-415' || f.id === 'park-414'), H0 = holat(asl.doc), eski = new Map(H0.dahalar.map(d => [d.grp, JSON.stringify(d.ring)]));
  const pandusli = (r: { doc: Project; J: Jurnal }): { doc: Project; J: Jurnal } => { if (!garajli) return r; const H1 = holat(r.doc), oz = new Set(ozgarganlar(asl.doc, r.doc)), nom = new Set(H1.binolar.filter(b => oz.has(b.id)).map(b => b.daha)), J = { ...r.J, garaj: [...r.J.garaj], izoh: [...r.J.izoh] }, e = new Joylash(r.doc) as any; return garajMosla(e, new Set(H1.dahalar.filter(d => d.grp && (nom.has(d.nom) || eski.get(d.grp) !== JSON.stringify(d.ring))).map(d => d.grp!)), J, sanoq) ? { doc: e.store.doc, J } : r; };
  if (garajli) { kuzat.f('Avtoturargoh pandusi yangi hovliga moslanmoqda'); const r = pandusli({ doc: t.h.doc, J: t.jurnal }), n = r.doc === t.h.doc ? n0 : sanoq(r.doc); await nafas(); if (n < engN) { eng = r; engN = n; } }
  for (let i = xs.length - 1; i >= 0 && engN; i--) {
    const kat = (a: AmalX) => Math.abs(a.m ?? a.gradus ?? 0), M = kat(xs[i]); if (!kichrayt(xs[i], 0.5)) continue; let lo = 0, hi = 1, shu = false, enk = M; kuzat.f('Meʼyorga sigʻadigan oʻlcham izlanmoqda');
    // soʻralganining oltidan biridan kichigi — endi oʻsha buyruq emas
    for (let k = 0; k < 6; k++) { const c = (lo + hi) / 2, a = kichrayt(xs[i], c)!; if (kat(a) < Math.max(0.5, M / 6)) break; enk = Math.min(enk, kat(a)); let r: { doc: Project; J: Jurnal }; try { r = pandusli(await qur(asl, xs.map((x, j) => (j === i ? a : x)), q)); } catch (e) { if (!(e instanceof Xato)) throw e; hi = c; continue; } const n = sanoq(r.doc); await nafas(); if (n < engN) { eng = r; engN = n; shu = true; } else if (n === engN && shu && c > lo) eng = r; if (n === 0 || (shu && n === engN)) lo = c; else hi = c; }
    if (!eng && xs[i].amal === 'sur' && enk < M) t.jurnal.chegara = `Bu tomonda zaxira yoʻq: ${son(enk)} m surilsa ham yangi chetlanish chiqadi.`;
  }
  // koʻchaga qism qoʻshilgan: ortgan eni yashil va piyoda qismidan olinadi, eng tor sigʻadigan kenglikdan boshlab
  for (let i = xs.length - 1; i >= 0 && engN; i--) {
    const a = xs[i], k = tutilgan(q, holat(asl.doc)).kochalar; if (a.amal !== 'kocha_qism' || a.ish === 'olib' || a.jami != null || k.length !== 1) continue; const W = k[0].eni, W2 = holat(t.h.doc).kochalar.find(x => x.id === k[0].id)?.eni ?? W; kuzat.f('Koʻcha kesimi meʼyorga moslanmoqda');
    for (let T = Math.min(W, W2); T < W2 - 0.2 && engN; T = Math.round((T + 0.5) * 100) / 100) { let r: { doc: Project; J: Jurnal }; try { r = pandusli(await qur(asl, xs.map((x, j) => (j === i ? { ...a, jami: T } : x)), q)); } catch (e) { if (!(e instanceof Xato)) throw e; continue; } const n = sanoq(r.doc); await nafas(); if (n < engN) { eng = r; engN = n; } }
  }
  // koʻtarilgan yoki yangi qoʻyilgan binolar bittadan pasayadi (kamida 1 qavat balandroq qoladi, aks holda buyruq bajarilmagan boʻladi)
  if (engN) {
    const q0 = new Map(asl.doc.buildings.map(b => [b.id, b.floors])), J0 = eng?.J ?? t.jurnal; let doc = eng?.doc ?? t.h.doc; const ruxsat = new Set([...q.bino, ...J0.yangi, ...holat(asl.doc).binolar.filter(b => b.daha && q.daha.includes(b.daha)).map(b => b.id)]), past = (id: string) => (q0.has(id) ? q0.get(id)! + 1 : 2), f0 = new Map(doc.buildings.map(b => [b.id, b.floors]));
    for (let k = 0; k < 14 && engN; k++) { const os = doc.buildings.filter(b => ruxsat.has(b.id) && b.floors > past(b.id) && b.gen?.kind !== 'stilobat'); if (!os.length) break; kuzat.f(`Meʼyorga sigʻadigan qavat izlanmoqda (${k + 1})`); const mx = Math.max(...os.map(b => b.floors)), ids = new Set(os.filter(b => b.floors === mx).map(b => b.id)); doc = { ...doc, buildings: doc.buildings.map(b => (ids.has(b.id) ? { ...b, floors: b.floors - 1, nonRes: Math.min(b.nonRes, b.floors - 2) } : b)) }; const n = sanoq(doc); await nafas();
      if (n < engN) { engN = n; const p = doc.buildings.filter(b => ruxsat.has(b.id) && (f0.get(b.id) ?? 0) > b.floors); let xulosa = J0.xulosa; for (const b of p) xulosa = xulosa.map(s => (s.includes(binoNomi(b.id)) ? s.replace(`→ ${f0.get(b.id)} qavat`, `→ ${b.floors} qavat`).replace(`, ${f0.get(b.id)} qavat`, `, ${b.floors} qavat`) : s));
        eng = { doc, J: { ...J0, xulosa, izoh: [p.length === 1 ? `${f0.get(p[0].id)} emas, ${p[0].floors} qavat: undan balandi ${n ? 'koʻproq' : 'yangi'} chetlanish beradi.` : `${p.length} ta bino soʻralganidan past olindi: undan balandi ${n ? 'koʻproq' : 'yangi'} chetlanish beradi.`, ...J0.izoh] } }; } }
  }
  if (!eng) { const os = t.h.doc.buildings.filter(b => q.bino.includes(b.id) && b.floors > (asl.doc.buildings.find(x => x.id === b.id)?.floors ?? b.floors)); if (os.length) t.jurnal.chegara = os.length === 1 ? `Hozirgi ${asl.doc.buildings.find(x => x.id === os[0].id)!.floors} qavat shu joyning chegarasi: 1 qavat qoʻshilsa ham yangi chetlanish chiqadi.` : 'Bu binolar meʼyor chegarasida turibdi: 1 qavat qoʻshilsa ham yangi chetlanish chiqadi.'; }
  if (!eng || !(ozgarganlar(asl.doc, eng.doc).length || JSON.stringify({ ...eng.doc, updated: 0 }) !== JSON.stringify({ ...asl.doc, updated: 0 })) || begona(asl.doc, eng.doc, q, eng.J).length) return null;
  const y = taklif(asl, eng.doc, eng.J); return yangi(y).length < n0 ? y : null;
}
/**
 * Obyektning oʻzida yechib boʻlmaydigan holat uchun taklif: qizil chiziqqa yaqin qolgan binolar ham suriladi. Ular ushlanmagan, shuning uchun oʻzidan-oʻzi emas,
 * foydalanuvchi bossa. Oldindan sinaladi: yangi chetlanish kamaymasa, taklif qilinmaydi.
 */
export async function yechimlar(asl: Hisob, t: Taklif, amallar: AmalX[], q: Qulf): Promise<Variant[]> {
  const f = t.farq.find(f => f.id === 'redline-79' && f.tur === 'yangi'); if (!f || amallar.some(a => a.amal === 'qizildan')) return []; const n0 = yangiSoni(asl, t.h.doc, true), H = holat(t.h.doc), zan = (ids: string[]) => zanjir(H.binolar.filter(b => b.kind !== 'stilobat'), ids);
  // surish buyrugʻining oʻzi koʻchaga yaqinlashtirgan boʻlsa, «ichkariga ham sur» uni bekor qilgan boʻlardi
  const surilgan = new Set(amallar.some(a => a.amal === 'sur') ? [...q.bino, ...t.jurnal.yangi] : []); if (f.joyi.length && f.joyi.every(id => surilgan.has(id))) return [];
  const bs = zan(f.joyi), qosh = bs.map(b => b.id).filter(id => !q.bino.includes(id) && !t.jurnal.yangi.includes(id)); let n = 0; const kor = new Set<string>(); for (const b of bs) if (!kor.has(b.id)) { n++; zan([b.id]).forEach(x => kor.add(x.id)); }
  try { const r = await qur(asl, [...amallar, { amal: 'qizildan' }], { ...q, bino: [...new Set([...q.bino, ...bs.map(b => b.id)])] }); if (yangiSoni(asl, r.doc, true) >= n0) return []; } catch (e) { if (!(e instanceof Xato)) throw e; return []; }
  return [{ nom: qosh.length ? (n > 1 ? `Koʻchaga yaqin ${n} binoni ham sur` : 'Koʻchaga yaqin binoni ham sur') : 'Koʻchadan ichkariga ham sur', amallar: [{ amal: 'qizildan' }], davom: true, ...(qosh.length ? { qosh } : {}) }];
}
/** «Uzunligi 70 m boʻlsin» → «+8 m»: moslashda oraliq qiymat izlanadi */
function farqga(asl: Hisob, a: AmalX, q: Qulf): AmalX {
  const T = tutilgan(q, holat(asl.doc)); if (a.amal === 'kocha_en' && T.kochalar.length === 1) return { ...a, tur: 'farq', m: Math.round((a.m - T.kochalar[0].eni) * 100) / 100, kesim: true };
  if (a.amal === 'olcham' && T.binolar.length === 1) { const o = obb2(T.binolar[0].ring); return { ...a, tur: 'farq', m: Math.round((a.m - (a.nima === 'uzunlik' ? o.L : o.S)) * 10) / 10 }; } return a;
}
