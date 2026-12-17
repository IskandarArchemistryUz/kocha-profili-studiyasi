/**
 * Albom (TIA) yangi uslubdagi sahifalari — «Pul oqimi va navbatlar», «Sezgirlik va SWOT», «Koʻrsatkichlar» (chizmadon/albom, 17.12 prototip).
 * Har etalon loyiha uchun: navbatlarga boʻlingan oqim Lab `cashflow()` yillik summalariga aynan teng; sahifa SVG sida NaN / undefined yoʻq;
 * har navbat sarlavhasi va jadvallar bor; «Koʻrsatkichlar» raqamlari Lab TIK jadvalidan, meʼyorga yetmagan qatorlar raqamlangan;
 * «Ijtimoiy taʼminot» talabi Lab meʼyor natijalaridan; «Kvartira tarkibi» — Lab kvartira rejasi va aptSummary dan;
 * «Koʻchalar va transport» — Lab koʻcha kesimi (cutGeom) va avtoturargoh talabi, koʻchasiz loyihada sahifa yoʻq;
 * «Quyosh va soya» — quyosh yoʻli, soya izlari, yer sathi insolyatsiyasi (kichik etalonda hisoblab beriladi);
 * «Hovli landshafti» — Lab hovli hisobi (core/landscape), reja va kesim A–A, hovlisiz loyihada sahifa yoʻq. `ALBOM_SVG=papka` — sahifalarni SVG fayl qilib yozadi (koʻrib chiqish uchun).
 */
import { describe, it, expect, beforeAll } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { evaluateAll } from '../../src/norms/rules';
import { projectEstimate, feasQuantities, stageGfa, CLASS0 } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { cashflow } from '../../src/core/cashflow';
import { sensitivity } from '../../src/core/sensitivity';
import { swot, SWOT_Q, type SwotFacts } from '../../src/core/swot';
import { swotText } from '../../src/core/swotsheet';
import { stageSums } from '../../src/core/stagesheet';
import { albomPlans, type AlbomIn } from '../../src/chizmadon/albom';
import { flowParts } from '../../src/chizmadon/albom/pul';
import { tepRows } from '../../src/core/tep';
import { num } from '../../src/chizmadon/albom/uslub';
import { uaLoad } from '../../src/chizmadon/albom/kesimks';
import { planApartments, aptSummary, windowPoints, windowSun, type SecPlan } from '../../src/core/apartments';
import { frame } from '../../src/core/geo';
import { bLevels, levelZ } from '../../src/core/levels';
import { daySteps, insolation } from '../../src/core/sun';
import { pointIn } from '../../src/core/plan';
import type { QuGrid } from '../../src/chizmadon/albom/quyosh';
import type { Project } from '../../src/core/doc';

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

describe('albom: yangi uslubdagi TIA sahifalari', () => {
  beforeAll(async () => { await uaLoad(); });   // Koʻchasoz siluetlari (daraxt, odam, mashina)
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
      const pages = albomPlans(() => A, tr, { cheklov: () => null, lab: () => ({ doc: A.doc, tep, rules }), kv: () => ({ plans, insol }), sun: () => grid });
      expect(pages.map(p => p.id)).toEqual(['p:page:a:pul', 'p:page:a:sezgir', 'p:page:a:tik', 'p:page:a:ijt', 'p:page:a:kv', 'p:page:a:hovli', 'p:page:a:kocha', 'p:page:a:quyosh']);
      for (const p of pages) {
        const m = p.get();
        if (p.id === 'p:page:a:kocha' && !A.doc.streets.length) { expect(m, 'koʻchasiz loyihada sahifa yoʻq').toBeNull(); continue; }
        if (p.id === 'p:page:a:hovli' && !A.doc.settings.yards) { expect(m, 'hovlisiz loyihada sahifa yoʻq').toBeNull(); continue; }
        expect(m, p.id).toBeTruthy();
        expect(m!.svg).not.toMatch(/NaN|undefined|Infinity/);
        if (OUT) fs.writeFileSync(`${OUT}/${name}-${p.id.replace(/\W+/g, '_')}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${m!.vb.join(' ')}" width="${m!.w * 1.5}" height="${m!.h * 1.5}"><rect width="100%" height="100%" fill="#fdfdfc"/>${m!.svg}</svg>`);
      }
      const pul = pages[0].get()!.svg;
      if (A.fl.stages.length > 1) for (const s of A.fl.stages) expect(pul).toContain(`${s.st}-navbat`);
      for (const t of ['Moliyaviy natija', 'Mablagʻ ehtiyoji', 'Taxminlar', 'Yillik pul oqimi']) expect(pul).toContain(t);
      const sez = pages[1].get()!.svg;
      for (const t of ['Iqtisodiy zaxira', 'Foyda tushumga nisbatan', 'Kuchli tomonlar', 'Tahdidlar']) expect(sez).toContain(t);
      const kor = pages[2].get()!.svg, v = (n: string) => tep.find(r => r.name === n)?.v as number;
      for (const t of ['Hudud balansi', 'Qurilish', 'Turar joy va aholi', 'Ijtimoiy, yashil, transport']) expect(kor).toContain(t);
      expect(kor).toContain(`>${num(v('Aholi'))}<`);
      expect(kor).toContain(`>${num(v('Kvartiralar soni'))}<`);
      const fails = rules.filter(r => r.status === 'fail');
      if (fails.length) expect(kor).toContain('Meʼyorga mos emas'); else expect(kor).toContain('Hisoblangan koʻrsatkichlar meʼyorga mos.');
      const ijt = pages[3].get()!.svg, sch = rules.find(r => r.id === 'school');
      for (const t of ['Talab va sigʻim', 'Aholi']) expect(ijt).toContain(t);
      if (sch?.limit) expect(ijt).toContain(`>${num(Number(sch.limit.replace(/\D/g, '')))}<`);
      // kvartira tarkibi: jami Lab aptSummary dan, Lab qavat rejasi (oʻqlar) sahifada, insolyatsiya qatori faqat hisoblangan boʻlsa
      const kv = pages[4].get()!.svg, sm = aptSummary(plans);
      for (const t of ['Tarkib', 'Quyosh va yoʻnalish', 'Shaxmatka', 'Vaziyat sxemasi']) expect(kv).toContain(t);
      expect(kv).toContain(`>${num(sm.total)}<`);
      for (const x of sm.byK) if (x.n) expect(kv).toContain(`>${num(x.n)}<`);
      expect(kv).toMatch(/<svg x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+" viewBox=/);
      if (insol) { expect(kv).toContain('Insolyatsiya, kamida 2 soat'); expect(kv).toContain('Uchala talab bajarilgan'); }
      else { expect(kv).not.toContain('Insolyatsiya, kamida 2 soat'); expect(kv).toContain('Ikkala talab bajarilgan'); }
      // koʻchalar: kesim Labning cutGeom idan (qizil chiziqlar orasi = profil kengligi), avtoturargoh talabi derive dan
      if (A.doc.streets.length) {
        const kc = pages[6].get()!.svg;
        for (const t of ['Koʻcha tarmogʻi', 'Avtoturargoh talabi', 'Kalit reja', 'Qizil chiziqlar orasi', 'Kesim chizigʻi', 'QCh']) expect(kc).toContain(t);
        expect(kc).toContain(`>${num(D.parkingReq)}`);
        expect(kc).toMatch(/<use href="#kc-/);   // Koʻchasoz siluetlari
      }
      // quyosh va soya: quyosh yoʻli va soya izlari har doim (core/sun), yer sathi insolyatsiyasi — faqat Quyosh qadamida hisoblangan boʻlsa
      const qu = pages[7].get()!.svg;
      for (const t of ['Quyosh yoʻli', 'Tushda balandlik', 'Kun uzunligi', 'Soya izlari: 10:00, 12:30 va 15:00', 'Uchala paytda soyada', 'Qavatlar soni']) expect(qu).toContain(t);
      if (grid) { expect(qu).toContain('9 soatdan koʻp'); expect(qu).toContain('Yerda oʻrtacha'); }
      else { expect(qu).toContain('Bir paytda soyada'); expect(qu).not.toContain('Yerda oʻrtacha'); }
      if (rules.find(r => r.id === 'west-facing')?.value) expect(qu).toContain('Gʻarbga qaragan uzun fasad');
      // hovli landshafti: butun mavze raqamlari derive dan, reja va kesim bir sahifada, yashil hudud 30 % dan kam boʻlsa 86-band izohi
      if (A.doc.settings.yards) {
        const hv = pages[5].get()!.svg;
        for (const t of ['Rejadagi hovli', 'Butun mavze', 'Yashil hudud ulushi', 'Hovlilardagi daraxtlar', 'Trotuar va yoʻlak', 'Daraxt va maydoncha joylari Lab hisobidan']) expect(hv).toContain(t);
        expect(hv).toContain(`>${num(D.yardTrees)}<`);
        expect(hv).toContain(`>${num(D.greenShareTotal * 100, 1)}`);
        if (D.greenShareTotal < 0.3) expect(hv).toContain('86-band');
      }
    }, 120_000);
  }
});
