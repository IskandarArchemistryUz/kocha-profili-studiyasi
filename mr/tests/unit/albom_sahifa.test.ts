/**
 * Albom (TIA) yangi uslubdagi sahifalari — «Pul oqimi va navbatlar», «Sezgirlik va SWOT», «Koʻrsatkichlar» (chizmadon/albom, 17.12 prototip).
 * Har etalon loyiha uchun: navbatlarga boʻlingan oqim Lab `cashflow()` yillik summalariga aynan teng; sahifa SVG sida NaN / undefined yoʻq;
 * har navbat sarlavhasi va jadvallar bor; «Koʻrsatkichlar» raqamlari Lab TIK jadvalidan, meʼyorga yetmagan qatorlar raqamlangan;
 * «Ijtimoiy taʼminot» talabi Lab meʼyor natijalaridan. `ALBOM_SVG=papka` — sahifalarni SVG fayl qilib yozadi (koʻrib chiqish uchun).
 */
import { describe, it, expect } from 'vitest';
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
  for (const file of files) {
    const name = file.replace(/\.archemistry\.json$/, '');
    it(`${name}: oqim navbatlarga aniq boʻlinadi, sahifalar toʻliq`, () => {
      const A = albomIn(fs.readFileSync(new URL(file, DIR), 'utf8'));
      const P = flowParts(A.e, A.f, A.fl);
      expect(P, 'navbatlarga boʻlingan oqim yillik summalarga teng').not.toBeNull();
      const D = derive(A.doc), tep = tepRows(D, A.doc), rules = evaluateAll(D, A.doc);
      const pages = albomPlans(() => A, tr, { cheklov: () => null, lab: () => ({ doc: A.doc, tep, rules }) });
      expect(pages.map(p => p.id)).toEqual(['p:page:a:pul', 'p:page:a:sezgir', 'p:page:a:tik', 'p:page:a:ijt']);
      for (const p of pages) {
        const m = p.get();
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
    }, 60_000);
  }
});
