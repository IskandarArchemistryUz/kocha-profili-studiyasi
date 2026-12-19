/**
 * 10.12 (egasi «ok», maket «Obodonlashtirish smetasi — soddalashtirilgan panel»): smetaning «Obodonlashtirish» boʻlimi 4 guruhda —
 * inshoot ustida (drenaj, filtr, grunt), qoplamalar, maydonchalar, koʻkalamzorlik. Hisob smetaning oʻzidan (`Estimate.lines`):
 * guruh summasi — bandlar yigʻindisi, ulush — qurilish xarajatiga (koʻchirishsiz boʻlimlar yigʻindisi) nisbat.
 * Taqqoslash (Q): obodonlashtirish byudjeti qurilishning 2–3 % i, yoʻllarsiz 1,5–2 % (realty.rbc.ru); koʻkalamzorlashtirish 1,5–3 % (re.hse.ru, 2021).
 */
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import type { CostLine, Estimate, Tri } from './cost';
import type { Project } from './doc';
import { frame, type XY } from './geo';
import { computePlan, corridor, offsetLine } from './plan';
import { profileById } from './profiles';
import { ugUnion, alleyGrass, type Yard } from './landscape';

export type ObodGid = 'ug' | 'pave' | 'play' | 'green' | 'boshqa';
export interface ObodGroupDef { id: ObodGid; n: string; sub: string; color: string; ks: string[] }
export const OBOD_GROUPS: ObodGroupDef[] = [
  { id: 'ug', n: 'Inshoot ustida', sub: 'drenaj, filtr va grunt', color: '#0f8a7e', ks: ['inshoot_drenaj', 'inshoot_grunt'] },
  { id: 'pave', n: 'Qoplamalar', sub: 'hovli, yoʻlaklar, yongʻin yoʻlagi', color: '#5f5b54', ks: ['hovli_qoplama', 'hovli_yongin'] },
  { id: 'play', n: 'Maydonchalar', sub: 'qoplama va jihozlar', color: '#c0643a', ks: ['maydoncha', 'jihoz_bolalar', 'jihoz_sport'] },
  { id: 'green', n: 'Koʻkalamzorlik', sub: 'maysa va daraxtlar', color: '#7fae5e', ks: ['maysa', 'hovli_alleya', 'daraxt'] },
];
const OTHER: ObodGroupDef = { id: 'boshqa', n: 'Boshqa', sub: '', color: '#b9b6ae', ks: [] };
/** bandning qisqa nomi (toʻliq nomi — narx kitobidagi `n`, band ochilganda koʻrinadi) */
export const OBOD_SHORT: Record<string, string> = {
  inshoot_drenaj: 'Drenaj qatlami va filtr', inshoot_grunt: 'Grunt', hovli_qoplama: 'Hovli qoplamasi va yoʻlaklar', hovli_yongin: 'Yongʻin yoʻlagi, 16 t', hovli_alleya: 'Yashil alleya, 16 t',
  maydoncha: 'Rezina qoplama', jihoz_bolalar: 'Bolalar jihozlari', jihoz_sport: 'Sport jihozlari', maysa: 'Maysa', daraxt: 'Daraxt koʻchati',
};
/** odatiy ulush (Q, qoʻshni bozor): yoʻllarsiz 1,5–2 %; shkala 0–3 % */
export const OBOD_NORM = { lo: 0.015, hi: 0.02, max: 0.03, t: 'Q' as const, src: 'realty.rbc.ru: obodonlashtirish byudjeti qurilishning 2–3 % i, yoʻllarsiz 1,5–2 %; re.hse.ru (2021): koʻkalamzorlashtirish 1,5–3 %' };

export interface ObodGroup extends Omit<ObodGroupDef, 'ks'> { lines: CostLine[]; sum: Tri; /** obodonlashtirish summasidagi ulushi (oʻrta) */ share: number; un: number; stale: number }
export interface ObodSum {
  sum: Tri; groups: ObodGroup[];
  /** qurilish xarajatidagi ulushi (oʻrta qiymatlar): obod ÷ koʻchirishsiz boʻlimlar yigʻindisi; asos 0 boʻlsa null */
  share: number | null;
  /** 1 m² yalpi maydonga (smetaning `perM2` asosi bilan); yalpi maydon yoʻq — null */
  perM2: Tri | null;
  /** grunt qalinligi, m — grunt hajmi ÷ drenaj maydoni (ikkalasi boʻlsa) */
  soil: number | null;
}
const T0: Tri = { lo: 0, mid: 0, hi: 0 };
const add = (a: Tri, b: Tri): Tri => ({ lo: a.lo + b.lo, mid: a.mid + b.mid, hi: a.hi + b.hi });

export function obodSummary(e: Estimate): ObodSum | null {
  const ls = e.lines.filter(l => l.sec === 'obod'); if (!ls.length) return null;
  const sum = ls.reduce((t, l) => (l.sum ? add(t, l.sum) : t), T0);
  const known = new Set(OBOD_GROUPS.flatMap(g => g.ks));
  const defs = [...OBOD_GROUPS, ...(ls.some(l => !known.has(l.k)) ? [OTHER] : [])];
  const groups: ObodGroup[] = defs.map(({ ks, ...g }) => {
    const gl = g.id === 'boshqa' ? ls.filter(l => !known.has(l.k)) : ks.map(k => ls.find(l => l.k === k)).filter((l): l is CostLine => !!l);
    const s = gl.reduce((t, l) => (l.sum ? add(t, l.sum) : t), T0);
    return { ...g, lines: gl, sum: s, share: sum.mid > 0 ? s.mid / sum.mid : 0, un: gl.filter(l => !l.sum).length, stale: gl.filter(l => l.stale).length };
  }).filter(g => g.lines.length);
  const build = e.secs.filter(x => x.id !== 'kochirish').reduce((t, x) => t + x.sum.mid, 0);
  const k = e.perM2 && e.total.mid > 0 ? e.perM2.mid / e.total.mid : 0;
  const dr = ls.find(l => l.k === 'inshoot_drenaj'), gr = ls.find(l => l.k === 'inshoot_grunt');
  return { sum, groups, share: build > 0 ? sum.mid / build : null, perM2: k > 0 ? { lo: sum.lo * k, mid: sum.mid * k, hi: sum.hi * k } : null,
    soil: dr && gr && dr.q > 0 ? Math.round(gr.q / dr.q * 100) / 100 : null };
}

/** 11.12 (egasi «yahshi goya»): guruh tanlansa rejada boʻyaladigan joylar — smeta hajmlari bilan bir xil manbadan:
 *  ug — hovli maysasi ∩ yer osti avtoturargohi (`greenUg`) va stilobat tomidagi maysa (`greenSt`); pave — hovli qoplamasi, yoʻlaklar va
 *  yongʻin yoʻlagi; play — maydonchalar; green — yashil kvartallar, hovli maysasi va koʻcha profilidagi yashil / ajratuvchi tasmalar
 *  (smetadagi `maysa` bilan bir xil). Maktab / MTM uchastkalari kirmaydi (`y.social`).
 *  rings — mahalliy koordinatalar (birinchisi tashqi, qolganlari teshik), z — yerdan balandlik (stilobat tomi; yer — 0). */
export interface ObodArea { rings: XY[][]; z: number }
const polys = (mp: MultiPolygon, z: number): ObodArea[] => mp.map(p => ({ rings: p.map(r => { const o = r.map(q => [q[0], q[1]] as XY); const a = o[0], b = o[o.length - 1]; return a && b && a[0] === b[0] && a[1] === b[1] ? o.slice(0, -1) : o; }), z })).filter(a => a.rings[0]?.length >= 3);
const op = (f: () => MultiPolygon, d: MultiPolygon): MultiPolygon => { try { return f(); } catch { return d; } };
const uni = (mps: MultiPolygon[]): MultiPolygon => { const m = mps.filter(x => x.length); return m.length > 1 ? op(() => polygonClipping.union(m[0], ...m.slice(1)), m.flat()) : (m[0] ?? []); };
type AreaSet = Record<Exclude<ObodGid, 'boshqa'>, ObodArea[]> & { boshqa?: undefined };
let memo: { doc: Project; yards: Yard[]; v: AreaSet } | null = null;
export function obodAreas(doc: Project, yards: Yard[]): AreaSet {
  if (memo && memo.doc === doc && memo.yards === yards) return memo.v;
  const v = obodAreasRaw(doc, yards); memo = { doc, yards, v }; return v;
}
function obodAreasRaw(doc: Project, yards: Yard[]): AreaSet {
  const plan = computePlan(doc), greenB = new Set(plan.blocks.map((b, i) => (b.use === 'yashil' ? i : -1)).filter(i => i >= 0));
  const ug = ugUnion(doc), live = yards.filter(y => !y.social), mp = (x: XY[][][]) => x as unknown as MultiPolygon;
  const out: AreaSet = { ug: [], pave: [], play: [], green: [] };
  for (const y of live) {
    const z = y.z ?? 0, gb = greenB.has(y.block);
    // 11.12: yongʻin yoʻlagi — ogʻizdagi davomi va aylanish maydonchasi bilan (smetadagi `yardHard` bilan bir xil); maysa undan qirqilgan (landscape)
    const fire = uni([mp(y.fire?.lane ?? []), mp(y.fire?.turns ?? [])]), green = mp(y.green);
    // inshoot ustida — `greenUg + greenSt` bilan bir xil (86-band balansidan; yongʻin yoʻlagi ayirilmaydi)
    if (!gb && y.green.length) out.ug.push(...polys(z > 0 ? mp(y.green) : ug.length ? op(() => polygonClipping.intersection(mp(y.green), ug), []) : [], z));
    const alley = alleyGrass(y), hard = uni([mp(y.paving), mp(y.paths), fire]);   // 19.12: alleya maysasi — koʻkalamzorlikda (smetadagi `hovli_alleya`)
    out.pave.push(...polys(alley.length ? op(() => polygonClipping.difference(hard, alley), hard) : hard, z));
    if (alley.length) out.green.push(...polys(alley, z));
    out.play.push(...y.play.filter(q => q.ring.length >= 3).map(q => ({ rings: [q.ring], z })));
    if (!gb && green.length) out.green.push(...polys(green, z));
  }
  for (const i of greenB) out.green.push(...polys(mp([plan.blocks[i].rings]), 0));
  // koʻcha profilidagi yashil va ajratuvchi tasmalar (smetada — `STREET_KEY` → maysa); chorrahalarda birlashtiriladi
  const fr = frame(doc.origin), strips: MultiPolygon[] = [];
  for (const st of doc.streets) {
    const ax = st.axis.map(fr.toLocal), parts = profileById(st.profile).parts; let o = -parts.reduce((t, p) => t + p.w, 0) / 2;
    for (const p of parts) { const mid = o + p.w / 2; o += p.w; if (p.k === 'yashil' || p.k === 'ajratuvchi') strips.push(op(() => corridor(offsetLine(ax, mid), p.w / 2), [])); }
  }
  out.green.push(...polys(uni(strips), 0));
  return out;
}
