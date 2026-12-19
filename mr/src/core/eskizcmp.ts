/**
 * Eskizlarni solishtirish (2-bosqich, 10.12.2026; egasi tasdiqlagan prototip «Kartalar + jadval»).
 * Har eskiz bir xil yoʻl bilan hisoblanadi: derive (worker) → koʻrsatkichlar, tez meʼyor tekshiruvi, smeta va foyda
 * (yer ishlari va buzish kompensatsiyasisiz — ular faqat ochiq eskizda sahnadan olinadi). Shuning uchun raqamlar
 * eskizlar orasida taqqoslanadi; 10-qadam panelidagi toʻliq smetadan farq qilishi mumkin.
 * Bu fayl sof hisob — DOM yoʻq (unit testlar: tests/unit/eskiz_solishtir.test.ts).
 */
import type { Project } from './doc';
import type { Derived } from './derive';
import { abroadRules, CONCEPT_NOTE, type Result } from '../norms/rules';
import { siteCondResults } from '../norms/sitecond';
import { uaResults } from '../norms/ua';
import { placeOf } from './place';
import { projectEstimate, feasQuantities } from './cost';
import { feasibility } from './feas';

export interface CmpKpi {
  gfa: number; umn: number; pop: number; apt: number; bld: number; maxFl: number;
  /** yashillik balansi, % (hovli + koʻkalamzor, `greenShareTotal`) */
  green: number;
  /** avtoturargoh: taʼminlangan ÷ talab, % (talab yoʻq — null) */
  park: number | null;
  /** mos kelmagan meʼyorlar (tez tekshiruv) */
  fail: number;
  /** smeta: Oʻzbekistonda — mlrd soʻm, xorijda — mln $ (null — hisoblanmadi) */
  cost: number | null; usd: boolean;
  /** foyda ÷ xarajat, % (null — tushum yoki smeta toʻliq emas) */
  margin: number | null;
}

/** Tez meʼyor tekshiruvi: worker natijalari + uchastka shartlari, xorij va konsepsiya rejimi bilan (insolyatsiya, kvartira rejasi va atrof tekshiruvlarisiz) */
export function quickRules(doc: Project, d: Derived, results: Result[]): Result[] {
  const ns = doc.settings.normSet ?? placeOf(doc.origin[0], doc.origin[1]).norms;
  const concept = ns === 'UZ' && doc.settings.concept === true;
  return abroadRules(results, ns, doc.settings.normOn)
    .map(r => concept && r.status === 'fail' ? { ...r, status: 'review' as const, note: CONCEPT_NOTE } : r)
    .concat(siteCondResults(d, doc), ns === 'UA' ? uaResults(d, doc) : []);
}

export function cmpKpi(doc: Project, d: Derived, results: Result[]): CmpKpi {
  const rs = quickRules(doc, d, results);
  const umn = results.find(r => r.id === 'umn-66')?.value;
  let cost: number | null = null, margin: number | null = null, usd = false;
  if (doc.buildings.length) {
    try {
      const e = projectEstimate(doc, d, doc.settings.cost ?? {}, {});
      if (e.lines.length) {
        usd = !!e.intl;
        cost = usd ? e.usd.mid / 1e6 : e.total.mid / 1e9;
        const f = feasibility(e, feasQuantities(doc, d), doc.settings.cost?.feas ?? {});
        margin = f.mCost != null && Number.isFinite(f.mCost) ? f.mCost * 100 : null;
      }
    } catch { /* smeta hisoblanmadi — «—» */ }
  }
  return {
    gfa: d.gfa, umn: typeof umn === 'number' ? umn : d.umn, pop: d.population, apt: d.apartments, bld: doc.buildings.length,
    maxFl: doc.buildings.reduce((m, b) => Math.max(m, b.floors), 0),
    green: d.greenShareTotal * 100,
    park: d.parkingReq > 0 ? d.parkingProv / d.parkingReq * 100 : null,
    fail: rs.filter(r => r.status === 'fail').length, cost, usd, margin,
  };
}

/** Jadval qatorlari: kalit, nom, birlik, kasr, yoʻnalish (+1 — koʻpi yaxshi, −1 — kami yaxshi, 0 — baholanmaydi) */
export interface CmpRowDef { key: keyof CmpKpi; label: string; unit: string; dec: number; dir: -1 | 0 | 1 }
export const CMP_ROWS: CmpRowDef[] = [
  { key: 'gfa', label: 'Umumiy maydon (GFA)', unit: 'm²', dec: 0, dir: 1 },
  { key: 'umn', label: 'UMN', unit: 'koeffitsiyent', dec: 2, dir: 0 },
  { key: 'apt', label: 'Xonadonlar', unit: 'ta', dec: 0, dir: 1 },
  { key: 'pop', label: 'Aholi', unit: 'kishi', dec: 0, dir: 0 },
  { key: 'bld', label: 'Binolar', unit: 'ta', dec: 0, dir: 0 },
  { key: 'maxFl', label: 'Qavat, eng koʻp', unit: 'qavat', dec: 0, dir: 0 },
  { key: 'green', label: 'Yashillik balansi', unit: '%', dec: 0, dir: 1 },
  { key: 'park', label: 'Avtoturargoh taʼminoti', unit: '% talabdan', dec: 0, dir: 1 },
  { key: 'fail', label: 'Meʼyorlar mos emas', unit: 'ta', dec: 0, dir: -1 },
  { key: 'cost', label: 'Smeta', unit: 'mlrd soʻm', dec: 0, dir: 0 },
  { key: 'margin', label: 'Foyda ÷ xarajat', unit: '%', dec: 0, dir: 1 },
];

export interface CmpCell { v: number | null; /** birinchi ustunga nisbatan, % (birinchi ustun va 0 asos — null) */ d: number | null; best: boolean }
export interface CmpRow { def: CmpRowDef; cells: CmpCell[]; same: boolean }

/** Solishtirish jadvali; onlyDiff — hamma ustunda bir xil qatorlar tashlanadi */
export function cmpRows(cols: CmpKpi[], onlyDiff = false): CmpRow[] {
  const out: CmpRow[] = [];
  for (const def of CMP_ROWS) {
    const vals = cols.map(k => { const v = k[def.key]; return typeof v === 'number' && Number.isFinite(v) ? v : null; });
    if (vals.every(v => v == null)) continue;
    const r = (v: number | null) => v == null ? null : Math.round(v * 10 ** def.dec) / 10 ** def.dec;
    const same = vals.every(v => r(v) === r(vals[0]));
    if (onlyDiff && same) continue;
    const nums = vals.filter((v): v is number => v != null);
    const best = !def.dir || same || nums.length < 2 ? null : def.dir > 0 ? Math.max(...nums) : Math.min(...nums);
    const b0 = vals[0];
    out.push({ def, same, cells: vals.map((v, i) => ({
      v, best: best != null && v != null && r(v) === r(best),
      d: i > 0 && v != null && b0 ? Math.round((v - b0) / Math.abs(b0) * 100) : null,
    })) });
  }
  return out;
}
