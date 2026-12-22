/**
 * Albom (TIA) yangi uslubdagi sahifalari — «Pul oqimi va navbatlar», «Sezgirlik va SWOT», «Koʻrsatkichlar» (chizmadon/albom, 17.12 prototip).
 * Har etalon loyiha uchun: navbatlarga boʻlingan oqim Lab `cashflow()` yillik summalariga aynan teng; sahifa SVG sida NaN / undefined yoʻq;
 * har navbat sarlavhasi va jadvallar bor; «Koʻrsatkichlar» raqamlari Lab TIK jadvalidan, meʼyorga yetmagan qatorlar raqamlangan;
 * «Ijtimoiy taʼminot» talabi Lab meʼyor natijalaridan; «Kvartira tarkibi» — Lab kvartira rejasi va aptSummary dan;
 * «Hudud va iqlim» — davlat, viloyat, tuman bitta chegara faylidan (uz-geo.json);
 * «Koʻchalar va transport» — koʻcha kesimi faqat Koʻchasoz dvigatelida (u yerda chizilmagan boʻlsa — kutish yozuvi, sxema emas; toʻliq kesim — albom_ks_kesim.test.ts) va avtoturargoh talabi, koʻchasiz loyihada sahifa yoʻq;
 * «Quyosh va soya» — quyosh yoʻli, soya izlari, yer sathi insolyatsiyasi (kichik etalonda hisoblab beriladi);
 * «Hovli landshafti» — Lab hovli hisobi (core/landscape), reja va kesim A–A, hovlisiz loyihada sahifa yoʻq.
 * «Huquqiy rejim» — Shahar bosh rejasi qatlami (fixture `layers`, editor genplanSheet kabi) va 1-qadam cheklovlari: zona ulushi Lab gpSiteParts ga teng,
 * chegara nuqtalari uchastka uchlari, cheklov masofalari; qatlam ham, cheklov ham boʻlmasa sahifa yoʻq.
 * «Meʼyorlar reyestri» — Lab meʼyor natijalari mavzular boʻyicha: bajarilmagan va koʻrib chiqiladiganlar doim raqamli qator, sigʻmasa faqat bajarilganlar yigʻiladi.
 * «Joylashuv va kontekst» — Toshkent asos xaritasi (public/chizmadon/toshkent-joy.json) boʻyicha yoʻldagi eng qisqa masofalar; Toshkentdan tashqarida sahifa yoʻq. `ALBOM_SVG=papka` — sahifalarni SVG fayl qilib yozadi (koʻrib chiqish uchun).
 */
import { describe, it, expect, afterAll, beforeAll } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { evaluateAll } from '../../src/norms/rules';
import { projectEstimate, feasQuantities, stageGfa, CLASS0 } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { cashflow } from '../../src/core/cashflow';
import { sensitivity } from '../../src/core/sensitivity';
import { swot, SWOT_NAME, SWOT_Q, type SwotFacts } from '../../src/core/swot';
import { swotText } from '../../src/core/swotsheet';
import { stageSums } from '../../src/core/stagesheet';
import { albomPlans, type AlbomIn } from '../../src/chizmadon/albom';
import { flowParts } from '../../src/chizmadon/albom/pul';
import { tepRows } from '../../src/core/tep';
import { num, tw, wrap } from '../../src/chizmadon/albom/uslub';
import { planWithLegend } from '../../src/chizmadon/materials';
import { setLang, tr as trI18n } from '../../src/i18n';
import { uaLoad } from '../../src/chizmadon/albom/kesimks';
import { planApartments, aptSummary, windowPoints, windowSun, type SecPlan } from '../../src/core/apartments';
import { frame } from '../../src/core/geo';
import { bLevels, levelZ } from '../../src/core/levels';
import { daySteps, insolation } from '../../src/core/sun';
import { pointIn } from '../../src/core/plan';
import type { QuGrid } from '../../src/chizmadon/albom/quyosh';
import type { Project } from '../../src/core/doc';
import { joySet, joyData, joyCalc, inJoy, ROUTE, type JoyData } from '../../src/chizmadon/albom/joylashuv';
import { buildNet } from '../../src/core/services';
import { gpZoneName, huqCalc, type GpSheet } from '../../src/chizmadon/albom/huquqiy';
import { isGenplanLayer, GP_STREET_LABEL, GENPLAN_SITE } from '../../src/context/genplan';
import { gpSiteParts } from '../../src/core/gpsite';
import { isActive } from '../../src/core/limits';
import { meyCalc, groupOf, srcShort, type MeyRule } from '../../src/chizmadon/albom/meyor';
import { RULES } from '../../src/norms/rules';
import { xulCalc } from '../../src/chizmadon/albom/xulosa';
import { muqBlock, muqCalc, tocLayout } from '../../src/chizmadon/albom/muqova';
import { setGeo, setWorld, resolve } from '../../src/chizmadon/location';

/** Shahar bosh rejasi qatlami varaq uchun (editor.genplanSheet kabi): fayldagi `layers` obyektlari mahalliy metrda */
function gpOf(raw: { layers?: Record<string, { polys?: [number, number][][][]; p: Record<string, string | number | null> }[]> }, doc: Project): GpSheet | null {
  const m = (doc.userLayers ?? []).find(isGenplanLayer), F = m ? raw.layers?.[m.id] : undefined;
  if (!m || !F?.length) return null;
  const fr = frame(doc.origin), cat = new Map(m.cats.map(c => [c.v, c]));
  const zones = F.flatMap(f => { const v = String(f.p.zona ?? ''), c = cat.get(v); if (!c || !f.polys?.length) return [];
    return [{ polys: f.polys.map(pl => pl.map(r => r.map(fr.toLocal))), color: '#' + c.color.toString(16).padStart(6, '0'), cat: c.label, street: v === GP_STREET_LABEL, p: f.p }]; });
  return zones.length ? { zones, src: GENPLAN_SITE, date: new Date(m.added).toLocaleDateString('ru-RU') } : null;
}

/** Kvartiralar qadamidagi «Derazalar insolyatsiyasi» (editor.runApts) — tekis yer, faqat loyiha binolari soyasi */
function aptInsol(doc: Project, plans: SecPlan[]) {
  const fr = frame(doc.origin), prisms = doc.buildings.map(b => ({ ring: b.footprint.map(fr.toLocal), top: bLevels(doc.settings, b).top }));
  const pts = windowPoints(plans), lz = (bid: string, k: number) => { const b = doc.buildings.find(x => x.id === bid); return b ? levelZ(doc.settings, b, k) : k * doc.settings.floorHeight; };
  const P = pts.map(q => plans[q.sec].layout.mods[q.m].p), Z = pts.map(q => lz(plans[q.sec].bid, plans[q.sec].z0 + q.f) + 1.2), Az = pts.map(q => plans[q.sec].layout.mods[q.m].az);
  const res = windowSun(P, Z, Az, prisms, daySteps(2026, 3, 22, doc.origin[1], doc.origin[0], 10, 3));
  return { pts, run: res.run, date: '03-22' };
}

/** Quyosh qadamidagi «Insolyatsiya xaritasi (uchastka)» (editor.runInsolation) — tekis yer, faqat loyiha binolari, 22 mart */
function siteInsol(doc: Project): QuGrid | null {
  if (!doc.site) return null;
  const fr = frame(doc.origin), site = doc.site.rings.map(r => r.map(fr.toLocal));
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of site[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const cell = Math.max(2, Math.sqrt((x1 - x0) * (y1 - y0) / 7000)), prisms = doc.buildings.filter(b => b.floors > 0).map(b => ({ ring: b.footprint.map(fr.toLocal), top: bLevels(doc.settings, b).top }));
  const pts: [number, number][] = [];
  for (let x = x0 + cell / 2; x < x1; x += cell) for (let y = y0 + cell / 2; y < y1; y += cell) { const p: [number, number] = [x, y]; if (pointIn(p, site) && !prisms.some(pr => pointIn(p, [pr.ring]))) pts.push(p); }
  return { pts, hours: insolation(pts, pts.map(() => 0), prisms, daySteps(2026, 3, 22, doc.origin[1], doc.origin[0])), cell, date: '03-22', stale: false };
}

const DIR = new URL('../fixtures/etalon/', import.meta.url);

describe('Meʼyorlar reyestri: mavzular va manba', () => {
  it('har Lab qoidasi oʻz mavzusida, manba qisqa', () => {
    const extra = ['insol-territory', 'insol-apartments', 'west-apartments', 'se-apartments', 'kontekst-79', 'service-radius', 'plan-access', 'plan-stairs', 'grade-55', 'grade-601', 'grade-street',
      'site-far', 'site-cover', 'site-h', 'site-sb-street', 'site-sb-side', 'site-sb-rear', 'site-gap', 'site-park', 'site-green'];
    const other = [...RULES.map(r => r.id), ...extra].filter(id => groupOf(id) === 'Boshqa talablar');
    expect(other, 'mavzusiz qoida').toEqual([]);
    expect(srcShort('ShNQ 2.07.01-23', '82-band, 3-jadval')).toBe('ShNQ 2.07.01-23, 82-band');
    expect(srcShort('VM 101-son qarori (04.04.2011)', '1-ilova, 50-band')).toBe('VM 101-son qarori, 1-ilova');
    expect(srcShort('SanQvaN 0103-25', '12-band (taqiq), 13')).toBe('SanQvaN 0103-25, 12-band');
    expect(srcShort('SHNQ 2.05.07-24', '1-ilova, 4-izoh')).toBe('ShNQ 2.05.07-24, 1-ilova');
  });
});
const OUT = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env.ALBOM_SVG;
const tr = (s: string) => s;

function albomIn(text: string): AlbomIn {
  const doc = importJSON(text, () => 'etalon'), D = derive(doc), set = doc.settings.cost ?? {}, e = projectEstimate(doc, D, set, {});
  const f = feasibility(e, feasQuantities(doc, D), set.feas ?? {}), st = stageGfa(doc), fl0 = set.feas?.flow ?? {};
  const fl = cashflow(e, f, st, fl0), fe = cashflow(e, f, st, { ...fl0, escrow: true }), sens = sensitivity(e, f, st, fl0), res = evaluateAll(D, doc);
  const F: SwotFacts = { siteHa: D.siteHa, seismic: doc.settings.seismic, parking: { req: D.parkingReq, prov: D.parkingProv },
    social: [{ name: 'Maktab', need: Math.ceil(D.population * 0.165 - 1e-6), cap: D.schoolCap }, { name: 'MTM (bogʻcha)', need: Math.ceil(D.population * 0.07 - 1e-6), cap: D.mtmCap }],
    norms: { fail: res.filter(x => x.status === 'fail').length, review: res.filter(x => x.status === 'review').length, pass: res.filter(x => x.status === 'pass').length },
    econ: { mRev: f.mRev, priceBreak: sens.priceBreak, costBreak: sens.costBreak, peak: fl.peak, peakEscrow: fe.peak, escrowOn: fl.escrow, T: f.T.mid, cls: CLASS0[e.cls].n, clsId: e.cls, complete: f.complete } };
  const W = swot(F, set.swot ?? {});
  return { doc, e, f, fl, fe, sums: stageSums(doc), sens, swot: SWOT_Q.map(k => ({ k, items: W.q[k].map(it => swotText(it, tr)) })), missing: W.missing };
}

const files: string[] = (fs.readdirSync(DIR) as string[]).filter(f => f.endsWith('.archemistry.json'));

/** svg2pdf <use> nishonini PDF qolipiga oʻrab chizadi va qolip chegarasini nishonning OʻZ transform isiz hisoblaydi: siljitilgan siluet chegaradan
 *  tashqarida qolib, butunlay kesiladi (22.12 gacha daraxt va odamlar PDF da yoʻq edi). Siljish ichki qatlamda boʻlsa — toʻgʻri chiqadi. */
const burilganNishon = (svg: string): string[] => [...new Set([...svg.matchAll(/<use\b[^>]*?href="#([^"]+)"/g)].map(m => m[1]))].filter(id => { const t = svg.match(new RegExp(`<\\w+\\b[^>]*\\bid="${id}"[^>]*>`)); return !t || /\btransform=/.test(t[0]); });
describe('albom: yangi uslubdagi TIA sahifalari', () => {
  beforeAll(async () => {
    await uaLoad();   // Koʻchasoz siluetlari (daraxt, odam, mashina)
    joySet(JSON.parse(fs.readFileSync(new URL('../../public/chizmadon/toshkent-joy.json', import.meta.url), 'utf8')) as JoyData);   // brauzerda fetch bilan yuklanadi
    const geo = (f: string) => JSON.parse(fs.readFileSync(new URL(`../../public/chizmadon/${f}`, import.meta.url), 'utf8'));
    setGeo(geo('uz-geo.json')); setWorld(geo('world.json'));   // «Hudud va iqlim» chegaralari — brauzerda bular ham fetch bilan
  });
  for (const file of files) {
    const name = file.replace(/\.archemistry\.json$/, '');
    it(`${name}: oqim navbatlarga aniq boʻlinadi, sahifalar toʻliq`, () => {
      const A = albomIn(fs.readFileSync(new URL(file, DIR), 'utf8'));
      const P = flowParts(A.e, A.f, A.fl);
      expect(P, 'navbatlarga boʻlingan oqim yillik summalarga teng').not.toBeNull();
      const D = derive(A.doc), tep = tepRows(D, A.doc), rules = evaluateAll(D, A.doc);
      // «Kvartira tarkibi»: kichik etalonda derazalar insolyatsiyasi ham (Kvartiralar qadamidagi kabi, faqat loyiha binolari soyasi)
      const plans = planApartments(A.doc), insol = name === 'sintetik-4bino' ? aptInsol(A.doc, plans) : null;
      const grid = name === 'sintetik-4bino' ? siteInsol(A.doc) : null;
      const raw = JSON.parse(fs.readFileSync(new URL(file, DIR), 'utf8')), gp = gpOf(raw, A.doc), act = (A.doc.limits ?? []).filter(isActive);
      const pages = albomPlans(() => A, tr, { cheklov: () => null, lab: () => ({ doc: A.doc, tep, rules, gp: () => gp }), kv: () => ({ plans, insol }), sun: () => grid });
      expect(pages.map(p => p.id)).toEqual(['p:page:a:muq', 'p:page:a:xul', 'p:page:a:hud', 'p:page:a:joy', 'p:page:a:huq', 'p:page:a:pul', 'p:page:a:sezgir', 'p:page:a:tik', 'p:page:a:ijt', 'p:page:a:kv', 'p:page:a:hovli', 'p:page:a:kocha', 'p:page:a:quyosh', 'p:page:a:mey']);
      for (const p of pages) {
        const m = p.get();
        if (p.id === 'p:page:a:kocha' && !A.doc.streets.length) { expect(m, 'koʻchasiz loyihada sahifa yoʻq').toBeNull(); continue; }
        if (p.id === 'p:page:a:hovli' && !A.doc.settings.yards) { expect(m, 'hovlisiz loyihada sahifa yoʻq').toBeNull(); continue; }
        if (p.id === 'p:page:a:huq' && !gp && !act.length) { expect(m, 'bosh reja ham, cheklov ham yoʻq — sahifa yoʻq').toBeNull(); continue; }
        if (p.id === 'p:page:a:joy' && !inJoy(A.doc.origin)) { expect(m, 'Toshkentdan tashqarida sahifa yoʻq').toBeNull(); continue; }
        expect(m, p.id).toBeTruthy();
        expect(m!.svg).not.toMatch(/NaN|undefined|Infinity/);
        expect(burilganNishon(m!.svg), `${p.id}: <use> nishonining oʻzida transform yoʻq (PDF da yoʻqoladi)`).toEqual([]);
        if (OUT) fs.writeFileSync(`${OUT}/${name}-${p.id.replace(/\W+/g, '_')}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${m!.vb.join(' ')}" width="${m!.w * 1.5}" height="${m!.h * 1.5}"><rect width="100%" height="100%" fill="#fdfdfc"/>${m!.svg}</svg>`);
      }
      const pg = (id: string) => pages.find(p => p.id === id)!.get()!.svg;
      const pul = pg('p:page:a:pul');
      if (A.fl.stages.length > 1) for (const s of A.fl.stages) expect(pul).toContain(`${s.st}-navbat`);
      for (const t of ['Moliyaviy natija', 'Mablagʻ ehtiyoji', 'Taxminlar', 'Yillik pul oqimi']) expect(pul).toContain(t);
      const sez = pg('p:page:a:sezgir');
      for (const t of ['Iqtisodiy zaxira', 'Foyda tushumga nisbatan']) expect(sez).toContain(t);
      for (const q of A.swot!) expect(sez.includes(SWOT_NAME[q.k]), `${q.k}: ${q.items.length} ta band — boʻsh kvadrant sarlavhasi chiqmaydi (22.12)`).toBe(q.items.length > 0);
      const kor = pg('p:page:a:tik'), v = (n: string) => tep.find(r => r.name === n)?.v as number;
      for (const t of ['Hudud balansi', 'Qurilish', 'Turar joy va aholi', 'Ijtimoiy, yashil, transport']) expect(kor).toContain(t);
      expect(kor).toContain(`>${num(v('Aholi'))}<`);
      expect(kor).toContain(`>${num(v('Kvartiralar soni'))}<`);
      const fails = rules.filter(r => r.status === 'fail');
      if (fails.length) expect(kor).toContain('Meʼyorga mos emas'); else expect(kor).toContain('Hisoblangan koʻrsatkichlar meʼyorga mos.');
      const ijt = pg('p:page:a:ijt'), sch = rules.find(r => r.id === 'school');
      for (const t of ['Talab va sigʻim', 'Aholi']) expect(ijt).toContain(t);
      if (sch?.limit) expect(ijt).toContain(`>${num(Number(sch.limit.replace(/\D/g, '')))}<`);
      // kvartira tarkibi: jami Lab aptSummary dan, Lab qavat rejasi (oʻqlar) sahifada, insolyatsiya qatori faqat hisoblangan boʻlsa
      const kv = pg('p:page:a:kv'), sm = aptSummary(plans);
      for (const t of ['Tarkib', 'Quyosh va yoʻnalish', 'Shaxmatka', 'Vaziyat sxemasi']) expect(kv).toContain(t);
      expect(kv).toContain(`>${num(sm.total)}<`);
      for (const x of sm.byK) if (x.n) expect(kv).toContain(`>${num(x.n)}<`);
      expect(kv).toMatch(/<svg x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+" viewBox=/);
      if (insol) { expect(kv).toContain('Insolyatsiya, kamida 2 soat'); expect(kv).toContain('Uchala talab bajarilgan'); }
      else { expect(kv).not.toContain('Insolyatsiya, kamida 2 soat'); expect(kv).toContain('Ikkala talab bajarilgan'); }
      // hudud va iqlim: uch xarita ichma-ich (davlat → viloyat → tuman), masshtabi bilan (ostidagi boʻlaklar — uz_geo.test.ts)
      {
        const hd = pg('p:page:a:hud');
        // Oʻzbekistonda uch xarita (respublika, viloyat, tuman), chet elda ikkita (qitʼa va davlat)
        expect((hd.match(/M 1:[\d\u00a0\u202f ]+/g) ?? []).length, 'xaritalar masshtabi').toBe(resolve(A.doc.origin[1], A.doc.origin[0]).inside ? 3 : 2);
      }
      // koʻchalar: kesimni faqat Koʻchasoz chizadi (egasi, 22.12) — dvigatelsiz (node) sxema emas, kutish yozuvi; avtoturargoh talabi derive dan
      if (A.doc.streets.length) {
        const kc = pg('p:page:a:kocha');
        for (const t of ['Koʻcha tarmogʻi', 'Avtoturargoh talabi', 'Kalit reja', 'Kesim chizigʻi', 'data-ks-wait']) expect(kc).toContain(t);
        expect(kc).toContain(`>${num(D.parkingReq)}`);
        expect(kc, 'oʻrniga boshqa sxema chizilmaydi').not.toMatch(/data-cut-ks|<use href="#kc-|>QCh</);
      }
      // quyosh va soya: quyosh yoʻli va soya izlari har doim (core/sun), yer sathi insolyatsiyasi — faqat Quyosh qadamida hisoblangan boʻlsa
      const qu = pg('p:page:a:quyosh');
      for (const t of ['Quyosh yoʻli', 'Tushda balandlik', 'Kun uzunligi', 'Soya izlari: 10:00, 12:30 va 15:00', 'Uchala paytda soyada', 'Qavatlar soni']) expect(qu).toContain(t);
      if (grid) { expect(qu).toContain('9 soatdan koʻp'); expect(qu).toContain('Yerda oʻrtacha'); }
      else { expect(qu).toContain('Bir paytda soyada'); expect(qu).not.toContain('Yerda oʻrtacha'); }
      if (rules.find(r => r.id === 'west-facing')?.value) expect(qu).toContain('Gʻarbga qaragan uzun fasad');
      // hovli landshafti: butun mavze raqamlari derive dan, reja va kesim bir sahifada, yashil hudud 30 % dan kam boʻlsa 86-band izohi
      if (A.doc.settings.yards) {
        const hv = pg('p:page:a:hovli');
        for (const t of ['Rejadagi hovli', 'Butun mavze', 'Yashil hudud ulushi', 'Hovlilardagi daraxtlar', 'Trotuar va yoʻlak', 'Daraxt va maydoncha joylari Lab hisobidan']) expect(hv).toContain(t);
        expect(hv).toContain(`>${num(D.yardTrees)}<`);
        expect(hv).toContain(`>${num(D.greenShareTotal * 100, 1)}`);
        if (D.greenShareTotal < 0.3) expect(hv).toContain('86-band');
      }
      // huquqiy rejim: zona ulushi Lab gpSiteParts bilan bir xil, chegara nuqtalari — uchastka uchlari, cheklov masofasi zonasi bilan
      if (gp || act.length) {
        const hq = pg('p:page:a:huq'), C = huqCalc(A.doc, gp, tr)!, plain = hq.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
        for (const t of ['Huquqiy holat', 'Chegara nuqtalari', 'Cheklovlar', 'kenglik', 'uzunlik', 'Seysmiklik', 'Uchastka maydoni']) expect(hq, t).toContain(t);
        const ring = A.doc.site!.rings[0];
        if (ring.length <= 12) for (const q of ring) { expect(hq).toContain(num(q[1], 6) + '°'); expect(hq).toContain(num(q[0], 6) + '°'); }
        else expect(hq, 'koʻp nuqtali chegara 12 tagacha soddalashtiriladi').toContain('>12<');
        // cheklovlar: guruh ichida masofa oʻsib boradi, zonasi uchastkaga yetganlari oldinda; jadvalda nomi bor
        expect(C.LR.length).toBeGreaterThan(0);
        const on = C.LR.map(r => r.d[0] < r.m); expect(on, 'yetadiganlar oldinda').toEqual([...on].sort((a, b) => Number(b) - Number(a)));
        for (const r of C.LR) { expect(r.d).toEqual([...r.d].sort((a, b) => a - b)); expect(r.m).toBeGreaterThanOrEqual(0); }
        expect(hq).toContain(C.LR[0].name.slice(0, 12));
        if (gp) {
          // bosh reja: uchastka × zonalar — Labning oʻz hisobi (gpSiteParts, lng/lat dan) bilan 1 % ichida
          const m0 = A.doc.userLayers!.find(isGenplanLayer)!, lab = gpSiteParts(A.doc.origin, A.doc.site!, raw.layers[m0.id]);
          expect(C.parts.length).toBe(lab.length);
          for (const q of lab) { const c = C.parts.find(x => x.cat === q.zona && (x.strat ?? '') === (q.strategiya ?? '')); expect(c, q.zona).toBeTruthy(); expect(Math.abs(c!.m2 - q.m2) / q.m2).toBeLessThan(0.01); }
          expect(hq).toContain('Bosh reja zonasi');
          expect(C.street, 'eng yaqin koʻcha koridori').not.toBeNull();
          if (name === 'etalon-yt') {
            // butunlay qishloq xoʻjaligi zonasida (konservatsiya) — turar joy uchun bosh rejaga oʻzgartirish kerak; koridor ≈ 285 m
            expect(C.parts[0].m2 / C.siteM2).toBeGreaterThan(0.98);
            expect(plain).toContain('Turar joy qurish uchun bosh rejaga oʻzgartirish yoki batafsil rejalashtirish loyihasi kerak.');
            expect(hq).toContain('Qishloq xoʻjaligi zonasi'); expect(hq).toContain('konservatsiya');
            expect(C.street!.d).toBeGreaterThan(250); expect(C.street!.d).toBeLessThan(320);
            // ELU (kuchlanishsiz) va ariqlar uchastkani kesadi; ELU 220 kV — ikkita liniya, zonasi yetmaydi
            const elu = C.LR.find(r => r.name === 'ELU, kuchlanishi berilmagan')!, kan = C.LR.find(r => r.name === 'Sugʻorish kanali, ariq')!;
            expect(elu.d[0]).toBe(0); expect(kan.d[0]).toBe(0); expect(kan.d.length).toBeGreaterThan(1);
            const e220 = C.LR.find(r => r.name.includes('220'))!   // nomi tf bilan (joriy til)
           ; expect(e220.d.length).toBe(2); expect(e220.d[0]).toBeGreaterThan(e220.m);
            expect(C.restricted).toBeGreaterThan(0);
          }
        } else expect(hq).toContain('qatlam yuklanmagan');
      }
      // meʼyorlar reyestri: har qoʻllanadigan qoida jadvalda (raqamli qator yoki yigʻilgan bajarilganlar qatorida), holat soʻzi Lab natijasidan
      {
        const my = pg('p:page:a:mey'), plain = my.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
        const R: MeyRule[] = rules.map(r => ({ id: r.id, title: r.title, status: r.status, value: r.value, digits: r.digits, unit: r.unit, limit: r.limit, doc: r.source.doc, clause: r.source.clause, fix: r.fix?.label, bids: r.where?.bids }));
        const C = meyCalc(R)!, app = rules.filter(r => r.status !== 'na');
        for (const t of ['Talab', 'Meʼyor', 'Loyihada', 'Holat', 'Manba']) expect(my).toContain(`>${t}<`);
        expect(C.app.length).toBe(app.length);
        const rows = C.groups.flatMap(g => g.rows), folded = C.groups.flatMap(g => g.fold);
        expect(rows.length + folded.length, 'har qoida bir marta').toBe(app.length);
        expect(rows.map(x => x.n)).toEqual(rows.map((_, i) => i + 1));
        expect(folded.every(r => r.status === 'pass'), 'faqat bajarilganlar yigʻiladi').toBe(true);
        for (const s0 of ['fail', 'review'] as const) expect((my.match(new RegExp(`>${s0 === 'fail' ? 'bajarilmagan' : 'koʻrib chiqiladi'}<`, 'g')) ?? []).length, s0).toBe(app.filter(r => r.status === s0).length);
        for (const r of app.filter(x => x.status === 'fail')) expect(plain, r.id).toContain(r.title.replace(/\s*\([^()]*\)\s*$/, '').split(' — ')[0].slice(0, 14));
        expect(my).toContain('Nima qilinadi');
        if (A.doc.site) expect(my).toContain('Qayerda, kalit reja');
        // kichik joyda — bajarilganlar yigʻiladi, bajarilmagan va koʻrib chiqiladiganlar toʻliq qoladi
        const S = meyCalc(R, 200)!;
        expect(S.groups.flatMap(g => g.rows).filter(x => x.r.status !== 'pass').length).toBe(app.filter(r => r.status !== 'pass').length);
        if (app.some(r => r.status === 'pass')) expect(S.groups.flatMap(g => g.fold).length).toBeGreaterThan(0);
        if (name === 'etalon-yt') {
          expect(app.filter(r => r.status === 'fail').map(r => r.id).sort()).toEqual(['genplan-zone', 'green-36', 'housing-82', 'mtm', 'parking', 'quyosh-116', 'school']);
          expect(C.groups[0].rows[0].r.id, 'bosh reja zonasi — birinchi qator').toBe('genplan-zone');
          expect(folded.length, 'etalon-yt da hammasi sigʻadi').toBe(0);
          expect(plain).toMatch(/100 % (mos emas|non-compliant)/);   // tf — joriy til
          expect(plain).toContain('Turar qavatlarni kamaytirish');
        }
      }
      // qisqa xulosa: raqamlar Lab hisobidan (TIK, smeta, oqim, sezgirlik, meʼyor natijalari), keyingi qadamlar — bajarilmagan talablardan
      {
        const xu = pg('p:page:a:xul'), plain = xu.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
        const X = xulCalc({ tep, rules, axo: null, streets: A.doc.streets.length, zone: null, econ: { f: A.f, fl: A.fl, S: A.sens } }, tr);
        const cur = A.f.cur, U = (x: number) => (cur ? x / cur / 1e6 : x / 1e9), app = rules.filter(r => r.status !== 'na');
        for (const t of ['Loyiha', 'Iqtisodiyot', 'Keyingi qadamlar', 'Janubdan koʻrinish', 'Gʻarbdan koʻrinish']) expect(xu, t).toContain(t);
        expect(plain).toMatch(cur ? /mln \$/ : /mlrd soʻm|bn UZS/);   // tf — joriy til
        for (const n of [num(v('Kvartiralar soni')), num(v('Aholi')), num(U(A.f.T.mid), 1), num(U(A.f.cost.mid), 1), num(U(Math.abs(A.sens.base)), 1), num(U(A.fl.peak), 1), num(app.length)]) expect(plain).toContain(n);
        expect(X.cols.map(c => c.head)).toEqual(['Loyiha', 'Iqtisodiyot', 'Yetishmaydi', 'Keyingi qadamlar']);
        const st = X.cols[3].text;
        expect(st[st.length - 1]).toBe('Batafsil rejalashtirish loyihasi va ekspertiza.');
        expect(st.length).toBeLessThanOrEqual(5);
        for (const id of ['school', 'mtm', 'parking']) { const r = rules.find(x => x.id === id); if (r?.status === 'fail') expect(plain, id).toContain(num(Number(r.limit!.replace(/[^\d]/g, '')))); }
        expect((xu.match(/<use href="#xu-/g) ?? []).length, 'daraxtlar siyraklashtiriladi').toBeLessThanOrEqual(2 * 260);
        if (name === 'etalon-yt') {
          expect(plain).toMatch(/Mavze iqtisodiy jihatdan oʻzini oqlaydi|The scheme is economically viable/);   // tf — joriy til
          expect(plain, 'bosh reja zonasi (gpSite)').toMatch(/qishloq xoʻjaligi zonasi|agricultural zone/);
          expect(st[0]).toMatch(/^Hokimlik bilan bosh reja/);
          expect(plain).toContain('Bogʻcha');   // siluetdagi yorliq
        }
        if (A.sens.base <= 0) { expect(plain).toMatch(/Hozirgi narxlarda mavze zarar koʻradi|At current prices the scheme makes a loss/); expect(st).toContain('Sotuv narxi va qurilish qiymatini qayta koʻrib chiqish.'); }
      }
      // muqova (pastki qism): nom albom loyiha satridan, besh koʻrsatkich Lab TIK idan, mundarija Chizmadon sahifalashidan (ctx.toc), daraja — albom turi
      {
        const mq = pages.find(p => p.id === 'p:page:a:muq')!;
        expect(mq.role).toBe('text');
        const toc = ['Qisqa xulosa', 'Hudud va iqlim', 'Joylashuv va kontekst', 'Huquqiy rejim', 'Bosh reja', 'Aksonometriya · qavatlilik', 'Pul oqimi va navbatlar', 'Meʼyoriy reyestr'].map((t, i) => ({ n: i + 2, t }));
        const svg = mq.draw!({ x: 0, y: 190, w: 420, h: 107 }, { u: 1, P: {}, toc, proj: 'Sinov mavzesi · Toshkent shahri', lvl: 'tia' });
        expect(svg).not.toMatch(/NaN|undefined|Infinity/);
        expect(svg).toMatch(/^<svg x="0" y="190" width="420" height="107" viewBox="0 0 1680 [\d.]+"/);
        const plain = svg.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
        for (const t of ['Sinov mavzesi', 'Toshkent shahri', 'Texnik-iqtisodiy asoslash albomi', 'Texnik-iqtisodiy asoslash', 'Archemistry Lab', 'Uchastka', 'Binolar', 'Umumiy maydon', 'Aholi', ...toc.map(x => x.t)]) expect(plain, t).toContain(t);
        for (const x of toc) expect(svg).toContain(`>${x.n}<`);
        expect(plain).toMatch(/Qurilish izi\. Uchastka \d+ × \d+ m|Building footprint\. Site \d+ × \d+ m/);   // tf testda ham joriy tilda
        const v = (n: string) => tep.find(r => r.name === n)?.v as number;
        expect(plain).toContain(num(v('Uchastka maydoni'), 2));
        expect(plain).toContain(num(v('Aholi')));
        if (v('Kvartiralar soni') > 0) { expect(plain).toContain('Turar joy mavzesi'); expect(plain).toContain(num(v('Kvartiralar soni'))); }
        expect((svg.match(/<path d="M/g) ?? []).length, 'qurilish izi: uchastka va binolar').toBeGreaterThanOrEqual(1);
        const M = muqCalc({ tep, name: A.doc.name, site: [], blds: [] }, { toc, proj: '', lvl: 'batafsil' }, tr);
        expect(M.name, 'albom satri boʻsh boʻlsa — loyiha nomi').toBe(A.doc.name);
        expect(M.sub).toMatch(/Master reja albomi$/);
        const M2 = muqCalc({ tep, name: A.doc.name, site: [], blds: [] }, { toc, proj: 'Taqdimot albomi · Yashnobod tumani', lvl: null }, tr);
        expect(M2.name, 'albomning sukut nomi loyiha nomi emas').toBe(A.doc.name);
        expect(M2.place).toBe('Yashnobod tumani');
        if (OUT) fs.writeFileSync(`${OUT}/${name}-muqova.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297" width="1260" height="891"><rect width="100%" height="100%" fill="#fff"/><rect width="420" height="190" fill="#d9dcd6"/>${svg}</svg>`);
      }
      // joylashuv: uchala yoʻl (markaz, eng yaqin metro, aeroport) asosiy koʻchalar boʻyicha topiladi, yoʻl toʻgʻri chiziqdan uzun, jadvalda ikkala masofa
      if (inJoy(A.doc.origin) && A.doc.site) {
        const jy = pg('p:page:a:joy'), K = joyCalc(A.doc, joyData()!, [], null, tr)!;
        expect(K.targets.map(t => t.id)).toEqual(['markaz', 'metro', 'aeroport']);
        for (const t of K.targets) {
          expect(t.road, t.id).not.toBeNull();
          expect(t.road!, t.id).toBeGreaterThanOrEqual(t.straight * 0.999);
          expect(t.road!, `${t.id}: yoʻl toʻgʻri chiziqdan 2,5 martadan uzun emas`).toBeLessThan(t.straight * 2.5 + 1500);
          expect(jy).toContain(`>${num(t.road! / 1000, 1)}<`);
          expect(jy).toContain(`>${num(t.straight / 1000, 1)}<`);
          expect(jy).toContain(`stroke="${ROUTE[t.id]}"`);
        }
        expect(jy).toContain(K.targets[1].name);
        for (const t of ['Masofa, km', 'Uchastka markazidan.', 'Bir tomonlama harakat hisobga olinmagan.', 'Markazgacha eng qisqa yoʻl', 'Metrogacha eng qisqa yoʻl', 'Aeroportgacha eng qisqa yoʻl']) expect(jy).toContain(t);
        expect(jy).toContain(K.place === 'yt' ? 'Uchastka Yangi Toshkent hududida.' : K.place === 'ts' ? 'Uchastka Toshkent shahri ichida.' : 'Uchastka Toshkent shahri chegarasidan tashqarida.');
        if (name === 'etalon-yt') expect(K.place).toBe('yt');
        // atrofdagi xizmatlar: uchastka ichidagi (loyihaning oʻz) obyektlari olinmaydi, tashqaridagining eng yaqini toʻgʻri masofada (piyoda tarmogʻisiz)
        const far: [number, number] = [K.c[0] + 400, K.c[1]], own: [number, number] = [K.c[0], K.c[1]];
        const svc = [{ id: 'maktab', name: 'Maktab', src: [own, far] }, { id: 'mtm', name: 'MTM (bogʻcha)', src: [own] }] as unknown as Parameters<typeof joyCalc>[2];
        const K2 = joyCalc(A.doc, joyData()!, svc, null, tr)!;
        expect(K2.local.map(x => x.id)).toEqual(['maktab']);
        expect(K2.local[0].straight).toBeCloseTo(400, 0);
        expect(K2.local[0].road).toBeNull();
        // Lab piyoda tarmogʻi bilan (sintetik 100 m katakli toʻr, ±2 km): yoʻl tarmoq orqali, atrofdagi xizmat ham yoʻl boʻyicha
        if (name === 'etalon-yt') {
          const lines: [number, number][][] = [];
          const ax: number[] = []; for (let v = -2000; v <= 2000; v += 100) ax.push(v);   // tugunlar har kesishmada (OSM dagi kabi)
          for (const v of ax) { lines.push(ax.map(u => [K.c[0] + u, K.c[1] + v])); lines.push(ax.map(u => [K.c[0] + v, K.c[1] + u])); }
          const t0 = performance.now(), K3 = joyCalc(A.doc, joyData()!, svc, buildNet(lines), tr)!, ms = performance.now() - t0;
          expect(K3.walk).toBe(true);
          expect(K3.conn, 'piyoda tarmogʻi asosiy yoʻlga yetadi — toʻgʻri ulanish kerak emas').toBeNull();
          expect(ms, 'hisob tez').toBeLessThan(3000);
          expect(K3.local[0].road!).toBeGreaterThanOrEqual(K3.local[0].straight * 0.999);
          for (const t of K3.targets) { expect(t.road, t.id).not.toBeNull(); expect(t.road!, t.id).toBeGreaterThanOrEqual(t.straight * 0.999); }
        }
      }
    }, 120_000);
  }
});

describe('albom: ruscha matn (22.12, egasi loyihasida topilgan)', () => {
  const RU: Record<string, string> = { '${p} kishi': '${p} чел.', '${a} ga': '${a} га', '${n} ta': '${n} шт.', Uchastka: 'Участок', Binolar: 'Здания', 'Umumiy maydon': 'Общая площадь', Kvartiralar: 'Квартиры', Aholi: 'Население' };
  const ru = (s: string) => RU[s] ?? s;
  beforeAll(async () => { (globalThis as unknown as { document?: unknown }).document ??= { documentElement: {} }; await setLang('ru'); });
  afterAll(() => setLang('en'));   // node da sukut til — qolgan sinovlar shunga tayanadi
  it('muqova koʻrsatkichlari qisqarmaydi va ustma-ust tushmaydi', () => {
    const tep = ([['Uchastka maydoni', 69.22], ['Binolar (seksiyalar) soni', 183], ['Umumiy qavatlar maydoni (GFA, yer usti)', 644250], ['Kvartiralar soni', 6985], ['Aholi', 14807]] as const).map(([name, v]) => ({ name, v }));
    const s = muqBlock({ name: 'Новый проект', site: [], blds: [], tep } as never, { proj: 'Новый проект', lvl: 'tia', toc: [{ n: 2, t: 'Краткие выводы' }] } as never, 700, ru);
    const T = [...s.matchAll(/<text x="([\d.]+)" y="126"[^>]*>([^<]*)</g)].map(m => ({ x: Number(m[1]), t: m[2] }));
    expect(T.map(q => q.t.replace(/\u00a0/g, ' '))).toEqual(['69,22 га', '183 шт.', '644 250 m²', '6 985', '14 807 чел.']);
    T.forEach((q, i) => expect(q.x + tw(q.t, 24) * 1.04, q.t).toBeLessThanOrEqual((T[i + 1]?.x ?? 1614) + 0.5));
  });
  it('raqam va birligi bir qatorda qoladi (lotin va kirill)', () => {
    for (const s of ['Пешеходное расстояние 150–300 м', 'Пешеходное расстояние > 2250 м', 'Площадки и дорожки (п. 87, ≤ 30 %)', 'Piyoda masofa 750–1500 m'])
      for (const w of [60, 90, 110, 140, 150, 160]) for (const l of wrap(s, w, 10)) expect(l, `${s} · ${w}`).not.toMatch(/^(м|m|%)(?!\p{L})/u);
    const L = planWithLegend(['Пешеходное расстояние 150–300 м', 'Пешеходное расстояние > 2250 м'].map(label => ({ label, color: '#000', kind: 'line' })) as never, { x: 0, y: 0, w: 390, h: 225 }, 1, { w: 60, h: 200 }).lay!;
    for (const l of L.lines.flat()) expect(l).not.toMatch(/^м/);
  });
  it('shahar bosh rejasidagi zona nomlari tarjima qilinadi, «Koʻrsatkichlar» da band raqamsiz manba yozilmaydi', () => {
    // Toshkent bosh rejasi qatlamidagi hamma zona nomi
    const Z = ['Qizil chiziq — koʻcha koridori', 'Aholi yashash joyi', 'Yashil hudud', 'MTT hududi', 'Aralash foydalanish', 'Savdo va tijorat hududi', 'Ishbilarmonlik markazi', 'Mamuriy markazlar', 'Maktab hududi', 'Dam olish hududlari', 'Qabriston hududi', 'Masjid va ibodatxona hududi', "Maishiy xizmat ko'rsatish"];
    for (const z of Z) expect(gpZoneName(z, trI18n), z).not.toMatch(/[a-z]/i);
    const A = albomIn(fs.readFileSync(new URL('sintetik-4bino.archemistry.json', DIR), 'utf8')), D = derive(A.doc), rules = evaluateAll(D, A.doc).map(r => (r.id === 'street-overlap' ? { ...r, status: 'fail' as const, value: 1, unit: 'bino', limit: '0' } : r));
    const s = albomPlans(() => A, tr, { cheklov: () => null, lab: () => ({ doc: A.doc, tep: tepRows(D, A.doc), rules, gp: () => null }), site: () => A.doc }).find(p => p.id === 'p:page:a:tik')!.get()!.svg.replace(/<[^>]+>/g, ' ');
    expect(s).toContain(rules.find(r => r.id === 'street-overlap')!.title.slice(0, 14)); expect(s).not.toContain('qizil chiziq ichida qurilish');
  });
});

describe('Muqova: mundarija toʻri', () => {
  const it0 = (n: number, t = 'Pul oqimi va navbatlar') => Array.from({ length: n }, (_, i) => ({ n: i + 2, t }));
  it('kam sahifa — katta shrift, 3 ustun; koʻp sahifa — kichikroq yoki koʻproq ustun; sigʻmasa — «… yana N sahifa»', () => {
    const a = tocLayout(it0(17), 774, 190, 0.9);
    expect(a.fs).toBe(14); expect(a.cols).toBe(3); expect(a.more).toBe(0);
    const b = tocLayout(it0(28), 774, 190, 0.9);
    expect(b.more).toBe(0); expect(b.rows * b.fs * 1.5).toBeLessThanOrEqual(190); expect(b.cols * b.rows).toBeGreaterThanOrEqual(28);
    // nomlar sigʻmasa — eng kam nom qisqaradigan toʻr (ustunlar boʻsh qolmaydi)
    const d = tocLayout(it0(27, 'Радиус обслуживания · Остановка общественного транспорта'), 774, 190, 1.04);
    expect(d.more).toBe(0); expect(Math.ceil(27 / d.rows)).toBe(d.cols);
    const c = tocLayout(it0(200), 774, 190, 0.9);
    expect(c.more).toBeGreaterThan(0); expect(c.items.length + c.more).toBe(200); expect(c.items.length).toBe(c.cols * c.rows - 1);
  });
});
