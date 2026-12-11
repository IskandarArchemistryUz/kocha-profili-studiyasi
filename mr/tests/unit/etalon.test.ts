/**
 * Etalon loyihalar — zanjir sinovi (A1, 06.12.2026; loyiha hujjati `claude/topshiriq-etalon-zanjir-06-12.md`).
 *
 * `tests/fixtures/etalon/<nom>.archemistry.json` — Labdan eksport qilingan toʻliq loyiha (13-qadam → «Loyiha fayli»), binolar joylashgan
 * holda: generator qayta ishlamaydi, zanjir deterministik. Har etalon uchun `<nom>.expected.json` — qoʻlda tekshirilgan tayanch raqamlar.
 * Sinov zanjirni boshidan oxirigacha yuradi: derive → meʼyorlar → smeta → tushum va foyda → yillik oqim → sezgirlik → SWOT → varaq va Excel
 * qatorlari, va har raqamni kutilgani bilan solishtiradi (butun sonlar — aynan; qolganlari — ±0,5 %).
 *
 * Yangi etalon yoki ataylab oʻzgargan raqam: `ETALON_WRITE=1 npx vitest run tests/unit/etalon` — `expected.json` qayta yoziladi; farqlar
 * PR matnida «nega» bilan tushuntiriladi. `expected.json` siz etalon fayl — sinov yiqiladi (raqamlar tekshirilmagan).
 *
 * Etalonga kirmaydiganlar (tashqi maʼlumot — brauzerda hisoblanadi, bu yerda yoʻq): vertikal reja (yer ishlari), koʻchirish kompensatsiyasi,
 * xizmat radiuslari (Overpass), yuza qizishi, HAND. Shuning uchun smeta bu yerda yer ishlarisiz — e2e `etalon_albom` jonli zanjirni tekshiradi.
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
import { swot, type SwotFacts } from '../../src/core/swot';
import { limitZones } from '../../src/core/limits';
import { area, type XY } from '../../src/core/geo';
import { costRows, costTable, costXlsxRows } from '../../src/core/costsheet';
import { feasFall, feasXlsxRows } from '../../src/core/feassheet';
import { sensXlsxRows } from '../../src/core/senssheet';
import { swotXlsxRows } from '../../src/core/swotsheet';
import { stageSums } from '../../src/core/stagesheet';

const DIR = new URL('../fixtures/etalon/', import.meta.url);
const WRITE = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env.ETALON_WRITE === '1';
const at = (f: string) => new URL(f, DIR);
/** nisbiy chegara (butun sonlar aynan solishtiriladi) */
const TOL = 0.005;

type Nums = Record<string, number | null>;
const r = (v: number, d = 3): number => (Number.isFinite(v) ? Number(v.toFixed(d)) : NaN);

/** Zanjir: hujjat → ≈ 40 tayanch raqam. Hamma raqam faqat shu funksiyadan — panel, varaq va Excel ham shu obyektlardan oʻqiydi */
export function etalonNumbers(text: string): { nums: Nums; checks: string[] } {
  const doc = importJSON(text, () => 'etalon');
  const D = derive(doc), checks: string[] = [];
  const nums: Nums = {
    // uchastka va reja (umnMax — paneldagi «UMN» koʻrsatkichi: eng yuqori daha, 66-band qoidasi)
    siteHa: r(D.siteHa), usableHa: D.balance ? r(D.balance.usableHa) : null, streetArea: r(D.streetArea, 0), blocks: D.blocks, streets: doc.streets.length,
    zoneTurar: r(D.zoneArea.turar ?? 0, 0), zoneYashil: r(D.zoneArea.yashil ?? 0, 0), zoneMtm: r(D.zoneArea.mtm ?? 0, 0), zoneMaktab: r(D.zoneArea.maktab ?? 0, 0),
    // binolar va hajmlar
    buildings: D.buildings, footprint: r(D.footprint, 0), gfa: r(D.gfa, 0), resGfa: r(D.resGfa, 0), resNet: r(D.resNet, 0),
    population: r(D.population, 0), apartments: r(D.apartments, 0), apt1: D.aptByRooms[1] ?? 0, apt2: D.aptByRooms[2] ?? 0, apt3: D.aptByRooms[3] ?? 0,
    far: r(D.far), umn: r(D.umn), umnMax: r(D.umnBlocks.reduce((t, b) => Math.max(t, b.umn), 0)), housingDensity: r(D.housingDensity, 0), density: r(D.density, 1), avgFloors: r(D.avgFloors, 2),
    // turargoh, ijtimoiy, yashil
    parkingReq: D.parkingReq, parkingProv: D.parkingProv, parkKvartira: D.parkingParts.kvartiralar ?? 0, parkSavdo: D.parkingParts.savdo ?? 0, parkXizmat: D.parkingParts.xizmat ?? 0,
    schoolCap: D.schoolCap, mtmCap: D.mtmCap, greenShare: r(D.greenShare), greenPerPerson: r(D.greenPerPerson, 2), yardGreen: r(D.yardGreen, 0), playNeed: r(D.playNeed, 0), playGot: r(D.playGot, 0),
  };
  // meʼyorlar (toʻplam filtrisiz — barcha qoidalar; UZ toʻplamida panel bilan bir xil boʻlishi e2e da tekshiriladi)
  const res = evaluateAll(D, doc);
  for (const s of ['pass', 'fail', 'review', 'na'] as const) nums[`norm_${s}`] = res.filter(x => x.status === s).length;
  // smeta (yer ishlari va koʻchirishsiz — tashqi maʼlumot), tushum, foyda, oqim, sezgirlik
  const set = doc.settings.cost ?? {}, e = projectEstimate(doc, D, set, {});
  for (const s of e.secs) nums[`cost_${s.id}`] = r(s.sum.mid, 0);
  Object.assign(nums, { costBase: r(e.base.mid, 0), costTotal: r(e.total.mid, 0), costUsd: r(e.usd.mid, 0), costUnpriced: e.unpriced, costPerM2: e.perM2 ? r(e.perM2.mid, 0) : null, costLines: e.lines.length, costBudget: r(e.budget.mid, 0) });
  const q = feasQuantities(doc, D), fs0 = set.feas ?? {}, f = feasibility(e, q, fs0), st = stageGfa(doc);
  Object.assign(nums, { revRes: r(q.res, 0), revCom: r(q.com, 0), revPark: q.park, T: r(f.T.mid, 0), vat: f.vat ? r(f.vat.sum.mid, 0) : null, F0: r(f.F0.mid, 0), F: f.F ? r(f.F.mid, 0) : null, mRev: f.mRev == null ? null : r(f.mRev, 4), mCost: f.mCost == null ? null : r(f.mCost, 4), breakEven: f.breakEven ? r(f.breakEven.mid, 0) : null, feasUnpriced: f.unpriced });
  // 10.12 (X6): xorijiy etalon — ICP koeffitsiyenti, sotuv narxi va xarajat dollarda, soliq (OECD). Oʻzbekiston etalonlarida bu raqamlar yoʻq
  if (e.intl) Object.assign(nums, { intlK: e.intl.k == null ? null : r(e.intl.k, 4), intlTax: e.intl.tax ?? null, tax: f.tax,
    saleUsdLo: e.intl.saleUsd ? r(e.intl.saleUsd[0], 2) : null, saleUsdHi: e.intl.saleUsd ? r(e.intl.saleUsd[1], 2) : null,
    perM2Usd: e.perM2 ? r(e.perM2.mid / e.rate, 2) : null, breakEvenUsd: f.breakEven ? r(f.breakEven.mid / e.rate, 2) : null });
  const fl = cashflow(e, f, st, fs0.flow ?? {}), sn = sensitivity(e, f, st, fs0.flow ?? {});
  Object.assign(nums, { stages: st.length, flowYears: fl.years.length, peak: r(fl.peak, 0), peakYear: fl.peakYear, payback: fl.payback, flowProfit: r(fl.profit, 0), priceBreak: sn.priceBreak == null ? null : r(sn.priceBreak, 2), costBreak: sn.costBreak == null ? null : r(sn.costBreak, 2) });
  // SWOT — faqat hisobdan chiqadigan faktlar (xizmat radiusi, qizish, HAND — tahlillardan, bu yerda yoʻq)
  const F: SwotFacts = { siteHa: D.siteHa, seismic: doc.settings.seismic, parking: { req: D.parkingReq, prov: D.parkingProv },
    social: [{ name: 'Maktab', need: Math.ceil(D.population * 0.165 - 1e-6), cap: D.schoolCap }, { name: 'MTM (bogʻcha)', need: Math.ceil(D.population * 0.07 - 1e-6), cap: D.mtmCap }],
    norms: { fail: nums.norm_fail as number, review: nums.norm_review as number, pass: nums.norm_pass as number },
    econ: { mRev: f.mRev, priceBreak: sn.priceBreak, costBreak: sn.costBreak, peak: fl.peak, peakEscrow: cashflow(e, f, st, { ...(fs0.flow ?? {}), escrow: true }).peak, escrowOn: fl.escrow, T: f.T.mid, cls: CLASS0[e.cls].n, clsId: e.cls, complete: f.complete } };
  if (doc.limits?.length) { const L = limitZones(doc), ha = (mp: XY[][][]) => mp.reduce((t, p) => t + Math.abs(area(p[0])) - p.slice(1).reduce((u, h) => u + Math.abs(area(h)), 0), 0) / 1e4;
    F.limits = { hardHa: Math.min(D.siteHa, ha(L.hard)), softHa: Math.min(D.siteHa, L.soft.reduce((t, z) => t + ha(z.polys), 0)), waterHa: L.water.reduce((t, z) => t + ha(z.polys), 0) }; }
  const W = swot(F, set.swot ?? {});
  for (const k of ['S', 'W', 'O', 'T'] as const) nums[`swot_${k}`] = W.q[k].length;
  // izchillik: varaq va Excel bir xil obyektdan — jami va satrlar mos (panel = varaq = Excel)
  const rows = costRows(e), tbl = costTable(e), xl = costXlsxRows(e);
  if (rows.length !== e.lines.length + e.secs.length + e.pct.length + 2 && rows.length < e.lines.length) checks.push(`smeta qatorlari: ${rows.length} ↔ bandlar ${e.lines.length}`);
  const sumLines = e.lines.reduce((t, l) => t + (l.sum?.mid ?? 0), 0), sumPct = e.pct.reduce((t, p) => t + (p.sum?.mid ?? 0), 0);
  if (Math.abs(sumLines + sumPct - e.total.mid) > 1) checks.push(`smeta: bandlar + ustamalar ${sumLines + sumPct} ≠ jami ${e.total.mid}`);
  if (!tbl.length || !xl.rows.length) checks.push('smeta jadvali yoki Excel boʻsh');
  const fall = feasFall(f), fv = (k: string) => fall.find(x => x.k === k)?.v ?? 0;
  if (Math.abs(fv('T') - fv('cost') - fv('sales') - fv('vat') - fv('F0')) > 1) checks.push('sharshara: tushum − smeta − sotuv − QQS ≠ yersiz foyda');   // 11.12: sotuvdagi QQS
  if (f.F && Math.abs(fv('F0') - fv('land') - fv('F')) > 1) checks.push('sharshara: yersiz foyda − yer ≠ foyda');
  if (!feasXlsxRows(f, e.rate).rows.length || !sensXlsxRows(sn).length || !swotXlsxRows(W).rows.length) checks.push('moliya / sezgirlik / SWOT Excel boʻsh');
  const ss = stageSums(doc); if (Math.abs(ss.reduce((t, s) => t + s.gfa, 0) - st.reduce((t, s) => t + s.gfa, 0)) > 1) checks.push('navbatlar: varaq GFA ≠ oqim GFA');
  if (Math.abs(ss.reduce((t, s) => t + s.apts, 0) - Math.round(D.apartments)) > 1) checks.push('navbatlar: varaq xonadonlari yigʻindisi ≠ umumiy xonadonlar');   // 06.12 (sinov): 1 326 ↔ 1 265
  const sumSec = e.secs.reduce((t, s) => t + s.sum.mid, 0); if (Math.abs(sumSec - e.base.mid) > 1) checks.push('smeta boʻlimlari yigʻindisi ≠ asos');
  const sumZone = Object.values(D.zoneArea).reduce((t, v) => t + v, 0); if (D.siteHa > 0 && sumZone + D.streetArea > D.siteHa * 1e4 * 1.02) checks.push('zonalar + koʻchalar > uchastka');
  return { nums, checks };
}

const files: string[] = fs.existsSync(DIR) ? (fs.readdirSync(DIR) as string[]).filter(f => f.endsWith('.archemistry.json')) : [];

describe('etalon loyihalar — zanjir', () => {
  it('etalon papkasi bor', () => { expect(fs.existsSync(DIR)).toBe(true); });
  for (const f of files) {
    const name = f.replace(/\.archemistry\.json$/, ''), expPath = at(`${name}.expected.json`);
    it(`${name}: raqamlar kutilgandek, zanjir izchil`, () => {
      const { nums, checks } = etalonNumbers(fs.readFileSync(at(f), 'utf8'));
      expect(checks, 'izchillik').toEqual([]);
      if (WRITE) { fs.writeFileSync(expPath, JSON.stringify(nums, null, 1) + '\n'); console.log(`${name}: ${Object.keys(nums).length} raqam yozildi → ${expPath.pathname}`); return; }
      expect(fs.existsSync(expPath), `${name}.expected.json yoʻq — ETALON_WRITE=1 bilan yarating va raqamlarni qoʻlda tekshiring`).toBe(true);
      const exp: Nums = JSON.parse(fs.readFileSync(expPath, 'utf8')), bad: string[] = [];
      for (const [k, v] of Object.entries(exp)) {
        const a = nums[k];
        if (v == null || a == null) { if (v !== a) bad.push(`${k}: kutilgan ${v}, hozir ${a}`); continue; }
        const ok = Number.isInteger(v) && Number.isInteger(a) ? a === v : Math.abs(a - v) <= Math.max(Math.abs(v) * TOL, 1e-9);
        if (!ok) bad.push(`${k}: kutilgan ${v}, hozir ${a}`);
      }
      for (const k of Object.keys(nums)) if (!(k in exp)) bad.push(`${k}: yangi raqam — expected.json da yoʻq`);
      expect(bad, 'etalondan farq (ataylab boʻlsa — ETALON_WRITE=1 va PR matnida sabab)').toEqual([]);
    }, 120_000);
  }
});
