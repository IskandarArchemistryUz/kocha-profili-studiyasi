/**
 * Albom (TIA) — yangi uslubdagi sahifalar Chizmadon materiallari sifatida (17.12, prototip; albom kanvasi tasdiqlangan uslubida).
 * Master reja (editor.chPlans) faqat hisoblarni beradi: smeta, tushum, pul oqimi (oddiy va eskrou bilan), sezgirlik, SWOT, navbatlar;
 * sahifa chizmasi shu papkada. Har sahifa — `role: 'page'` (butun varaq), sukut boʻyicha faqat TIA darajasida va «Loyiha albomi»da.
 */
import type { Project } from '../../core/doc';
import type { Estimate } from '../../core/cost';
import type { Feas } from '../../core/feas';
import type { Flow } from '../../core/cashflow';
import type { Sens } from '../../core/sensitivity';
import type { StageSum } from '../../core/stagesheet';
import { frame, type XY } from '../../core/geo';
import { bLevels } from '../../core/levels';
import { stageOf, balanceRows } from '../../core/sheet';
import type { TepRow } from '../../core/tep';
import type { Result } from '../../norms/rules';
import { corridor, computePlan } from '../../core/plan';
import { projNorm } from '../../core/projnorm';
import { landscape, landscapeCached, type Yard } from '../../core/landscape';
import { useDef } from '../../core/uses';
import type { SheetSvc } from '../../core/sheet';
import { profileById, profileWidth } from '../../core/profiles';
import type { PlanSrc, PlanMap } from '../materials';
import type { AxoIn } from './axo';
import { pulPage } from './pul';
import { sezPage, type SwotQ } from './sezgir';
import { korPage } from './korsatkich';
import { ijtPage } from './ijtimoiy';
import { kvPage, type KvInsol } from './kvartira';
import type { SecPlan } from '../../core/apartments';
import { kochaPage } from './kocha';
import { quyoshPage, type QuGrid } from './quyosh';
import { hovliPage } from './hovli';
import { joyPage, joyLoad, joyData, joyFailed, joyWaitPage, inJoy } from './joylashuv';
import type { Net } from '../../core/services';
import { huqPage, gpZoneName, type GpSheet } from './huquqiy';
import { meyPage, type MeyRule } from './meyor';
import { xulPage } from './xulosa';
import { muqDraw, type MuqCtx } from './muqova';
import { MUQOVA_ID } from './tartib';
import { hududPage, hudReady, hudLoad, hudWaitPage, HUD_H } from './hudud';
import { resolve } from '../location';
import { gpFit } from '../../core/gpsite';
import { gpLabel } from '../../context/genplan';
import { uaLoad, uaSil } from './kesimks';
import { deriveMemo } from '../../core/derive';
import { albomPage, katakda } from './uslub';

export interface AlbomIn {
  doc: Project; e: Estimate; f: Feas; fl: Flow; fe: Flow; sums: StageSum[]; sens: Sens;
  swot: SwotQ[] | null; missing: string[];
}
/** sahifa id lari (darajalar.ts TIA roʻyxatida) */
export const ALBOM_IDS = ['p:page:a:pul', 'p:page:a:sezgir', 'p:page:a:tik', 'p:page:a:ijt', 'p:page:a:kv', 'p:page:a:kocha', 'p:page:a:quyosh', 'p:page:a:hovli', 'p:page:a:joy', 'p:page:a:huq', 'p:page:a:mey', 'p:page:a:xul', 'p:page:a:muq', 'p:page:a:hud'] as const;

/** loyihadan aksonometriya maʼlumoti (mahalliy metr): uchastka, binolar (balandlik, navbat, bogʻcha), koʻcha koridorlari */
export function axoIn(doc: Project): AxoIn | null {
  const fr = frame(doc.origin), L = (r: [number, number][]) => r.map(p => fr.toLocal(p) as XY);
  const blds = doc.buildings.filter(b => b.floors > 0 && b.footprint.length >= 3).map(b => {
    const lv = bLevels(doc.settings, b);
    return { r: L(b.footprint) as [number, number][], z0: lv.z0, h: lv.h, st: stageOf(b, doc), soc: b.use === 'mtm', fl: b.floors, res: useDef(b.use).res > 0, id: b.id };
  });
  if (!blds.length) return null;
  const streets = doc.streets.flatMap(s => { try { return corridor(L(s.axis), profileWidth(profileById(s.profile)) / 2).map(p => p[0] as [number, number][]); } catch { return []; } });
  // parsellar va hovli landshafti — faqat tayyor boʻlsa (hisoblanmaydi: sahifa ochilganda sahna qotmasin)
  let parcels: { use: string; r: XY[] }[] = [];
  try { parcels = computePlan(doc).blocks.map(b => ({ use: b.use, r: b.rings[0] })); } catch { /* */ }
  const Y = landscapeCached(doc) ?? [];
  return { site: doc.site ? doc.site.rings.map(r => L(r) as [number, number][]) : [], blds, streets, parcels, trees: Y.flatMap(y => y.trees), green: Y.flatMap(y => y.green.map(g => g[0])) };
}

export function albomPlans(get: () => AlbomIn | null, tr: (s: string) => string, more: { cheklov?: () => PlanMap | null; /** «Koʻrsatkichlar», «Ijtimoiy taʼminot»: TIK, meʼyor natijalari va xizmat radiusi (smetasiz ham chiqadi) */ lab?: () => { doc: Project; tep: TepRow[]; rules: Result[]; svc?: () => SheetSvc[]; /** «Joylashuv»: Labning piyoda tarmogʻi (xizmat radiuslari) */ net?: () => Net | null; /** «Huquqiy rejim»: Shahar bosh rejasi qatlami (mahalliy metrda; yuklanmagan — null) */ gp?: () => GpSheet | null | undefined } | null;
  /** «Kvartira tarkibi»: kvartira rejalari (planApartments, keshda) va Kvartiralar qadamida hisoblangan derazalar insolyatsiyasi (boʻlsa) */ kv?: () => { plans: SecPlan[]; insol: KvInsol | null } | null;
  /** «Quyosh va soya»: Quyosh qadamida hisoblangan yer sathi insolyatsiyasi (boʻlsa; sahifa oʻzi hisoblamaydi) */ sun?: () => QuGrid | null;
  /** loyiha hujjati (TIK hali boʻsh boʻlsa ham bor) */ site?: () => Project;
  /** «Hudud va iqlim»: Chizmadonda tanlangan joy va uchastka chegarasi; loyiha nuqtasidan boshqa joyda — chegarasiz */ joy?: () => { origin: Project['origin']; site?: { rings: Project['origin'][][] } | null };
  /** dangasa yuklangan maʼlumot (Toshkent asos xaritasi, davlat chegaralari) tayyor boʻlganda — shu sahifalarni qayta chizish */ onData?: (ids: string[]) => void } = {}): PlanSrc[] {
  // Koʻchasoz siluetlari (daraxt, odam) — alohida boʻlak; sahifalar ulardan oldin chizilgan boʻlsa, kelgach shu sahifalar bir marta yangilanadi
  if (!uaSil('T_bulut')) void uaLoad().then(() => { if (uaSil('T_bulut')) more.onData?.([ALBOM_IDS[7], ALBOM_IDS[11], ...(more.site?.().sections ?? []).map(c => `p:sec:${c.id}`)]); });
  let D: AlbomIn | null | undefined;
  const data = () => { if (D === undefined) { try { D = get(); } catch { D = null; } } return D; };
  const lab = () => { let k: ReturnType<NonNullable<typeof more.lab>> = null; try { k = more.lab?.() ?? null; } catch { k = null; } return k && k.tep.length ? k : null; };
  const page = albomPage;
  let joyAsked = false, hudAsked = 0;
  const P: PlanSrc[] = [
    // 18.12 muqova: pastki qism (nom, koʻrsatkichlar, qurilish izi, mundarija) — render bilan bitta varaqda (autolayout, la-muqova);
    // mundarija Chizmadon sahifalashidan (album.ts ctx.toc), shuning uchun get() emas, draw()
    { id: MUQOVA_ID, name: tr('Muqova va mundarija'), on: true, role: 'text', get: () => (lab() ? page('') : null), draw: (r, ctx) => {
      const k = lab(); if (!k) return '';
      const fr = frame(k.doc.origin), L = (q: [number, number][]) => q.map(p => fr.toLocal(p) as XY);
      const site = k.doc.site ? k.doc.site.rings.map(L) : [], blds = k.doc.buildings.filter(b => b.floors > 0 && b.footprint.length >= 3).map(b => L(b.footprint));
      const C = ctx as unknown as Partial<MuqCtx>;
      return muqDraw({ tep: k.tep, name: k.doc.name, site, blds }, { toc: C.toc ?? [], proj: C.proj ?? '', lvl: C.lvl ?? null }, r, tr);
    } },
    // «Qisqa xulosa»: albomning birinchi mazmunli sahifasi — lead, toʻrt ustun (loyiha, iqtisod, yetishmaydi, keyingi qadamlar), mavze siluetlari
    { id: ALBOM_IDS[11], name: tr('Qisqa xulosa'), on: true, role: 'page', get: () => {
      const k = lab(); if (!k) return null;
      const d = data();
      const bad = (k.doc.gpSite?.parts ?? []).filter(p => gpFit(p) === 'no').sort((a, b) => b.m2 - a.m2)[0];
      const rules = k.rules.map(r => ({ id: r.id, status: r.status, value: r.value, limit: r.limit, unit: r.unit }));
      return page(xulPage({ tep: k.tep, rules, axo: axoIn(k.doc), streets: k.doc.streets.length, zone: bad ? gpZoneName(gpLabel(bad.zona), tr) : null,
        econ: d ? { f: d.f, fl: d.fl, S: d.sens } : null }, tr));
    } },
    // «Hudud va iqlim»: davlat → viloyat → tuman (uchastka bilan); ostidagi quyosh yoʻli, pasport va xulosa — oʻz materiallari (hudBlok); chegaralar dangasa yuklanadi
    { id: ALBOM_IDS[13], name: tr('Hudud va iqlim'), on: true, role: 'page', get: () => {
      const d = more.joy?.() ?? more.site?.() ?? lab()?.doc; if (!d) return null;
      const R = resolve(d.origin[1], d.origin[0]);
      if (!hudReady(R)) {
        // ikki bosqich: Oʻzbekiston chegaralari; nuqta tashqarida boʻlsa — dunyo davlatlari. Kelmasa qayta soʻralmaydi (aylana boʻlmasin)
        if (hudAsked < 2) { hudAsked++; void hudLoad(R).then(() => more.onData?.([ALBOM_IDS[13]])); }
        return page(hudWaitPage(tr, R), HUD_H);
      }
      const ha = d.site ? lab()?.tep.find(r => r.name === 'Uchastka maydoni')?.v : null;
      const svg = hududPage({ R, site: d.site?.rings ?? [], ha: typeof ha === 'number' ? ha : null }, tr);
      return svg ? page(svg, HUD_H) : null;
    } },
    // «Joylashuv va kontekst»: shahar ichidagi oʻrni va yoʻl boʻyicha masofalar (faqat Toshkent atrofi; asos xaritasi dangasa yuklanadi)
    { id: ALBOM_IDS[8], name: tr('Joylashuv va kontekst'), on: true, role: 'page', get: () => {
      const k = lab(); if (!k || !k.doc.site || !inJoy(k.doc.origin)) return null;
      const d = joyData();
      if (!d) {
        // oʻrinbosar sahifa: TIA darajasi tanlanganda sahifa «maʼlumotsiz» deb oʻchib qolmasin; kelgach (yoki kelmasa) qayta chiziladi
        // (yuklanmagan boʻlsa qayta soʻralmaydi — aks holda qayta chizish → yana soʻrash aylanasi)
        if (!joyAsked && !joyFailed()) { joyAsked = true; void joyLoad().then(() => more.onData?.([ALBOM_IDS[8]])); }
        return page(joyWaitPage(tr, joyFailed()));
      }
      let svc: SheetSvc[] = [], net: Net | null = null;
      try { svc = k.svc?.() ?? []; } catch { svc = []; }
      try { net = k.net?.() ?? null; } catch { net = null; }
      const svg = joyPage({ doc: k.doc, svc, net }, d, tr);
      return svg ? page(svg) : null;
    } },
    // «Huquqiy rejim»: bosh rejadan koʻchirma, cheklovlar, chegara nuqtalari (bosh reja qatlami ham, faol cheklov ham boʻlmasa — yoʻq)
    { id: ALBOM_IDS[9], name: tr('Huquqiy rejim'), on: true, role: 'page', get: () => {
      const k = lab(); if (!k || !k.doc.site) return null;
      let gp: GpSheet | null = null; try { gp = k.gp?.() ?? null; } catch { gp = null; }
      const svg = huqPage({ doc: k.doc, gp }, tr);
      return svg ? page(svg) : null;
    } },
    { id: ALBOM_IDS[0], name: tr('Pul oqimi va navbatlar'), on: true, role: 'page', get: () => {
      const d = data(); if (!d) return null;
      const soc = d.doc.buildings.find(b => b.use === 'mtm' && b.floors > 0);
      return page(pulPage({ e: d.e, f: d.f, fl: d.fl, fe: d.fe, sums: d.sums, axo: axoIn(d.doc), socStage: soc ? stageOf(soc, d.doc) : null }, tr));
    } },
    { id: ALBOM_IDS[1], name: tr('Sezgirlik va SWOT'), on: true, role: 'page', get: () => {
      const d = data(); if (!d) return null;
      let map: PlanMap | null = null; try { map = more.cheklov?.() ?? null; } catch { map = null; }
      return page(sezPage({ f: d.f, S: d.sens, swot: d.swot, missing: d.missing, map }, tr));
    } },
    { id: ALBOM_IDS[2], name: tr('Koʻrsatkichlar'), on: true, role: 'page', get: () => {
      const k = lab(); if (!k) return null;
      let bal: ReturnType<typeof balanceRows> = []; try { bal = balanceRows(k.doc, tr); } catch { bal = []; }
      const rules = k.rules.map(r => ({ id: r.id, title: r.title, status: r.status, value: r.value, digits: r.digits, unit: r.unit, limit: r.limit, clause: r.source?.clause, doc: r.source?.doc }));
      return page(korPage({ tep: k.tep, rules, bal, axo: axoIn(k.doc) }, tr));
    } },
    { id: ALBOM_IDS[3], name: tr('Ijtimoiy taʼminot'), on: true, role: 'page', get: () => {
      const k = lab(); if (!k) return null;
      let svc: SheetSvc | null = null; try { svc = k.svc?.().find(x => x.id === 'mtm') ?? null; } catch { svc = null; }
      const rules = k.rules.map(r => ({ id: r.id, status: r.status, value: r.value, limit: r.limit, unit: r.unit, note: r.note, clause: r.source?.clause }));
      const ha = k.tep.find(r => r.name === 'Uchastka maydoni')?.v;
      return page(ijtPage({ tep: k.tep, rules, axo: axoIn(k.doc), svc, seismic: k.doc.settings.seismic, siteHa: typeof ha === 'number' ? ha : 0, ...(projNorm(k.doc) === 'UA' ? { ua: true } : {}) }, tr));
    } },
    { id: ALBOM_IDS[4], name: tr('Kvartira tarkibi'), on: true, role: 'page', get: () => {
      const k = lab(); if (!k) return null;
      let v: ReturnType<NonNullable<typeof more.kv>> = null; try { v = more.kv?.() ?? null; } catch { v = null; }
      if (!v || !v.plans.length) return null;
      const svg = kvPage({ doc: k.doc, plans: v.plans, mix: k.doc.settings.aptMix ?? [], insol: v.insol, axo: axoIn(k.doc) }, tr);
      return svg ? page(svg) : null;
    } },
    { id: ALBOM_IDS[7], name: tr('Hovli landshafti'), on: true, role: 'page', get: () => {
      // hovlilar meʼyor tekshiruvida (play-89, green-86) allaqachon hisoblangan — landscape() keshdan oladi
      const k = lab(); if (!k || !k.doc.settings.yards) return null;
      let Y: Yard[] = []; try { Y = landscape(k.doc); } catch { return null; }
      const D = deriveMemo(k.doc);
      const rules = k.rules.map(r => ({ id: r.id, status: r.status, value: r.value, limit: r.limit }));
      const svg = hovliPage({ doc: k.doc, yards: Y, D: { greenShareTotal: D.greenShareTotal, playGot: D.playGot, playNeed: D.playNeed, yardTrees: D.yardTrees }, rules }, tr);
      return svg ? page(svg) : null;
    } },
    { id: ALBOM_IDS[5], name: tr('Koʻchalar va transport'), on: true, role: 'page', get: () => {
      const k = lab(); if (!k || !k.doc.streets.length) return null;
      const D = deriveMemo(k.doc);
      const rules = k.rules.map(r => ({ id: r.id, status: r.status, value: r.value, limit: r.limit, unit: r.unit, bids: r.where?.bids }));
      const svg = kochaPage({ doc: k.doc, D, rules }, tr);
      return svg ? page(svg) : null;
    } },
    { id: ALBOM_IDS[6], name: tr('Quyosh va soya'), on: true, role: 'page', get: () => {
      const k = lab(); if (!k) return null;
      let grid: QuGrid | null = null; try { grid = more.sun?.() ?? null; } catch { grid = null; }
      const rules = k.rules.map(r => ({ id: r.id, status: r.status, value: r.value, limit: r.limit, unit: r.unit, bids: r.where?.bids, segs: r.where?.need?.segs }));
      const svg = quyoshPage({ doc: k.doc, rules, grid }, tr);
      return svg ? page(svg) : null;
    } },
    // «Meʼyorlar reyestri»: Labning meʼyorlar reyestri (editor.allRules) mavzular boʻyicha, kalit reja va «Nima qilinadi»
    { id: ALBOM_IDS[10], name: tr('Meʼyoriy reyestr'), on: true, role: 'page', get: () => {
      const k = lab(); if (!k) return null;
      const rules: MeyRule[] = k.rules.map(r => ({ id: r.id, title: r.title, status: r.status, value: r.value, digits: r.digits, unit: r.unit, limit: r.limit, doc: r.source?.doc ?? '', clause: r.source?.clause ?? '',
        fix: r.fix?.label, bids: r.where?.bids, rings: r.where?.rings, segs: r.where?.segs }));
      const svg = meyPage({ rules, axo: axoIn(k.doc) }, tr);
      return svg ? page(svg) : null;
    } },
  ];
  // masshtablar (M 1:500 …) shu varaqdagi katakka aniq: sahifa katak oʻlchami bilan chiziladi
  return P.map(p => (p.role === 'page' ? { ...p, get: fit => katakda(fit, () => p.get(fit), p.id === ALBOM_IDS[13] ? HUD_H : undefined) } : p));
}
