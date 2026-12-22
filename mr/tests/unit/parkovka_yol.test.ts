/**
 * Yer osti va stilobat garajida mashina yoʻli — qabul testlari (22.12.2026, egasi: «Nimalarni tuzatish kerak parkovkada?»).
 *
 * Misollar: ilovaning oʻzi qurgan 14 garaj (`fixtures/parkovka/yol.json`: kontur, binolar, lift tugunlari, kirish joyi, sathlar).
 * Tekshiruv mustaqil (`parkyol_check.ts`): chizilgan shakllar toʻrga tushiriladi, 3 m li yoʻl va halqalar oʻsha toʻrda izlanadi.
 *
 * NORMA (SHNQ 2.05.07-24, 01/2-32 tahriri):
 *  - 37-band — rampalar soni va tasmalari (100 gacha — bitta bir tasmali, 1000 gacha — bitta ikki tasmali, ortiq — ikkita ikki tasmali);
 *  - 41-band — toʻgʻri rampa ≤ 18 %, tasma ≥ 3,5 m;
 *  - 2-ilova, 2-rasm — boshi berk yoʻlak oxirida aylanib olish joyi.
 * ANDOZA: yoʻlning eng kichik eni 3 m (kuzov 2 m + ikki yonida 0,5 m); boshi berk qism 10 m gacha — orqaga yurib chiqish mumkin.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { ugPlan, type UgPlan } from '../../src/core/parkplan';
import { rampNeed } from '../../src/core/mlpark';
import { inset } from '../../src/core/generator';
import type { XY } from '../../src/core/geo';
import { reach, deadEnds, rampsOf, hit, dist, ringD } from './parkyol_check';

type Ex = { id: string; kind: 'yer_osti' | 'stilobat'; levels: number; need: number; seismic: number; entry: { at: XY; dir: number } | null; ring: XY[]; blds: XY[][]; cores: XY[][]; shafts: XY[] };
const EX = JSON.parse(fs.readFileSync(new URL('../fixtures/parkovka/yol.json', import.meta.url), 'utf8')) as Ex[];
const memo = new Map<string, { P: UgPlan | null; A: XY[] }>();
function planOf(e: Ex): { P: UgPlan | null; A: XY[] } {
  let r = memo.get(e.id);
  if (!r) {
    const P = ugPlan(e.ring, 'p90', e.levels, { entry: e.entry ?? undefined, shafts: e.shafts, avoid: e.blds, blds: e.blds, seismic: e.seismic, bldCores: e.cores, atGrade: e.kind === 'stilobat' }, inset);
    r = { P, A: inset(e.ring, 0.3) ?? e.ring }; memo.set(e.id, r);
  }
  return r;
}
/** har misolda buzilgan joylar roʻyxati — boʻsh boʻlishi kerak */
const each = (f: (e: Ex, P: UgPlan, A: XY[]) => string | null, only: (e: Ex) => boolean = () => true) => EX.filter(only).flatMap(e => { const { P, A } = planOf(e), t = P ? f(e, P, A) : 'reja tuzilmadi'; return t ? [`${e.id}: ${t}`] : []; });
const T = 240000;
/** teng narxli nomzodlari koʻp misollar (beshburchak va parallelogramm uchastka, perimetr) */
const BIR = ['q-osti-pent-minora', 'q-osti-p35-minora', 'osti-perimetr-160'];

describe('Garajda mashina yoʻli (SHNQ 2.05.07-24)', () => {
  it('har misolda reja tuziladi va bir sathda kamida 100 joy chiqadi', () => {
    expect(each((_, P) => P.per < 100 ? `${P.per} joy` : null)).toEqual([]);
  }, T);
  it('rampa oyogʻidan (stilobatda darvozadan) har bir joyga 3 m li yoʻl bor', () => {
    expect(each((e, P, A) => { const r = reach(A, P, e.kind === 'stilobat'), n = r.stalls.filter(x => !x).length; return n ? `${n} / ${P.per} joyga yetib boʻlmaydi` : null; })).toEqual([]);
  }, T);
  it('ikki va undan koʻp sathda ichki rampa bor, ikki uchi ham yoʻlakka ochiq', () => {
    expect(each((e, P, A) => {
      const R = rampsOf(P).filter(r => r.kind === 'ichki'); if (!R.length) return `${e.levels} sath, pastki sathlarga yoʻl yoʻq`;
      const bad = reach(A, P, e.kind === 'stilobat').ends.filter(x => !x.ok); return bad.length ? `rampa uchi yopiq: ${bad.map(x => x.end).join(', ')}` : null;
    }, e => e.levels > 1)).toEqual([]);
  }, T);
  it('rampalar 37-band boʻyicha: koʻchaga — barcha joylar, ichkarida — pastki sathlar joylari', () => {
    const lanes = (P: UgPlan, k: 'kocha' | 'ichki') => rampsOf(P).filter(r => r.kind === k).reduce((s, r) => s + r.lanes, 0);
    const need = (cars: number) => { const r = rampNeed(cars); return Math.max(2 * r.two, r.one && !r.two ? 1 : 0); };
    expect(each((e, P) => {
      const up = e.kind === 'stilobat' ? 0 : need(P.per * e.levels), dn = need(P.per * (e.levels - 1));
      const a = lanes(P, 'kocha'), b = lanes(P, 'ichki'); return a < up || b < dn ? `koʻcha ${a} / ${up} tasma, ichki ${b} / ${dn} tasma` : null;
    })).toEqual([]);
  }, T);
  it('10 m dan uzun boshi berk yoʻlakda aylanib olish joyi bor (2-ilova, 2-rasm)', () => {
    expect(each((e, P, A) => { const d = deadEnds(A, P, e.kind === 'stilobat'); return d.noTurn ? `${d.noTurn} joy, eng uzogʻi ${d.max} m` : null; })).toEqual([]);
  }, T);
  it('yoʻlak ustida ustun, zina-lift tuguni va rampa yoʻq', () => {
    expect(each((_, P) => {
      const n = (q: XY[][], tol: number) => q.filter(k => P.aisles.some(a => hit(a, k, tol))).length, a = n(P.cols, 0.02), b = n(P.cores, 0.05), c = n(P.ramps, 0.05);
      return a || b || c ? `ustun ${a}, tugun ${b}, rampa ${c}` : null;
    })).toEqual([]);
  }, T);
  it('joylar bir-biriga, tugunlarga, ustun va rampalarga tegmaydi, konturdan chiqmaydi', () => {
    expect(each((_, P, A) => {
      const S = P.stalls, O = [...P.cores, ...P.cols, ...P.ramps, ...P.aisles]; let n = 0;
      for (let i = 0; i < S.length; i++) { for (let j = i + 1; j < S.length; j++) if (Math.abs(S[i][0][0] - S[j][0][0]) < 9 && Math.abs(S[i][0][1] - S[j][0][1]) < 9 && hit(S[i], S[j])) n++; for (const o of O) if (hit(S[i], o)) n++; }
      const out = [...S, ...P.aisles, ...P.ramps].filter(q => q.some(p => !hit([p, [p[0] + 1e-3, p[1]], [p[0], p[1] + 1e-3]], A, -0.05) && ringD(p, A) > 0.05)).length;
      return n || out ? `kesishish ${n}, konturdan tashqarida ${out}` : null;
    })).toEqual([]);
  }, T);
  it('kirish belgisi rampa ogʻzida: ogʻiz garaj chetida yoki berilgan kirish nuqtasida', () => {
    expect(each((e, P, A) => {
      const m = P.mouth; if (!m) return 'ogʻiz berilmagan';
      const st = rampsOf(P).find(r => r.kind === 'kocha'); if (st && dist(st.head, m.at) > 0.5) return `ogʻiz rampadan ${dist(st.head, m.at).toFixed(1)} m uzoqda`;
      if (e.kind === 'stilobat' && st) return 'stilobatda koʻcha rampasi bor';
      return ringD(m.at, A) > 0.6 && (!e.entry || dist(e.entry.at, m.at) > 2) ? `ogʻiz devordan ${ringD(m.at, A).toFixed(1)} m ichkarida` : null;
    })).toEqual([]);
  }, T);
  it('bir xil garaj har brauzerda bir xil chiqadi: kasr xatosi (1 nm) zina tugunlari va joylar sonini oʻzgartirmaydi', () => {
    const run = (e: Ex, z: number) => ugPlan(e.ring.map((p, k) => [p[0] + z * (k % 2 ? 1 : -1), p[1] + z] as XY), 'p90', e.levels, { entry: e.entry ?? undefined, shafts: e.shafts, avoid: e.blds, blds: e.blds, seismic: e.seismic, bldCores: e.cores, atGrade: e.kind === 'stilobat' }, inset)!;
    const bad = EX.filter(e => BIR.includes(e.id)).flatMap(e => { const a = run(e, 0), n = [1e-12, -1e-12, 1e-9].map(z => run(e, z)).filter(b => b.per !== a.per || b.cores.some((k, i) => !a.cores[i] || dist(k[0], a.cores[i][0]) > 0.01)); return n.length ? [`${e.id}: ${a.per} oʻrniga ${n.map(b => b.per).join(', ')}`] : []; });
    expect(bad).toEqual([]);
  }, T);
  it('stilobatning yer sathidagi qavatiga koʻcha rampasi chizilmaydi', () => {
    expect(each((_, P) => P.ramps.length ? `${P.nRamps} ta rampa` : null, e => e.kind === 'stilobat' && e.levels === 1)).toEqual([]);
  }, T);
});
