/**
 * Bogʻshunos · smeta varagʻi (22.12.2026, 3-bosqich «Albom va smeta»): bogʻ va hovli albomi uchun bitta jadval.
 *
 * Har satrda hajm, narx oraligʻi (dan–gacha), summa oraligʻi va manba raqami; oʻngda jami, boʻlimlar, manbalar roʻyxati va hisobga kirmagan ishlar.
 * Narxi yoʻq band «—» bilan qoladi va sababi yoziladi: son oʻylab topilmaydi. Loyiha hisobi yoʻq, faqat chizish.
 */
import { bandMln, GRP, jamiMln, manbaYoz, oraliq, type Line, type Smeta } from './narx';
import { L, K, T, fmt, jadval, matn, nomli, ustun, type Satr } from './varaq';

const bir = (v: number): string => (Math.abs(v - Math.round(v)) < 0.05 ? fmt(v) : fmt(v, 1));
const ming = (v: number): string => bir(v / 1000), mln = (lo: number, hi: number): string => bandMln(lo, hi, fmt);
export const jamiOraliq = (S: Pick<Smeta, 'lo' | 'hi'>): string => jamiMln(S, fmt);

export function smetaVaraq(S: Smeta, r: { x: number; y: number; w: number; h: number; m2: number }): string {
  const w1 = 250, x2 = r.x + w1 + 9, w2 = r.w - w1 - 9, manba: string[] = [], sabab: string[] = [];
  const raqami = (l: Line): string => { if (l.p == null) { if (!sabab.includes(l.src)) sabab.push(l.src); return '—'; } const s = manbaYoz(l); let i = manba.indexOf(s); if (i < 0) { manba.push(s); i = manba.length - 1; } return String(i + 1); };
  const rows: Satr[] = []; let no = 0;
  for (const g of S.byGrp) {
    rows.push({ g: GRP[g.grp] });
    for (const l of S.lines.filter(l => l.grp === g.grp)) rows.push([String(++no), l.n, l.u, bir(l.q), l.p == null ? '—' : oraliq(l.lo!, l.hi!, ming), l.p == null ? '—' : mln(l.sumLo!, l.sumHi!), raqami(l)]);
  }
  rows.push({ q: ['', 'Jami', '', '', '', mln(S.lo, S.hi), ''] });
  let g = '';
  tanla: for (const fs of [3.4, 3.3, 3.2, 3.1, 3, 2.9, 2.8, 2.7, 2.6, 2.5, 2.4, 2.3, 2.2, 2.1, 2, 1.9]) for (const zich of [0.36, 0.22]) { const j = jadval(r.x, r.y, [['№', 8, 'c'], ['Ish va material', 106], ['Birlik', 14, 'c'], ['Hajm', 21, 'r'], ['Narx, ming soʻm', 39, 'r'], ['Summa, mln soʻm', 43, 'r'], ['Manba', 19, 'c']], rows, fs, zich); g = j.g; if (j.h <= r.h) break tanla; }
  const o = ustun(r.y + 11, r.y + r.h, [
    matn(x2, w2, `mln soʻm, 1 m² ga ${oraliq(S.lo / r.m2, S.hi / r.m2, v => fmt(v / 1000))} ming soʻm. ${S.lines.length} banddan ${S.priced} tasi narxli.`),
    (fs, y) => jadval(x2, y, [['Boʻlim', w2 - 40], ['Summa, mln soʻm', 40, 'r']], S.byGrp.map(b => [GRP[b.grp], b.hi > 0 ? mln(b.lo, b.hi) : '—']), fs),
    nomli(x2, 'Hisobga kirmagan', matn(x2, w2, 'Ekish ishi, yoritkich poydevori va oʻrnatish, loyihalash, nazorat, kutilmagan xarajat. QQS alohida hisoblanmagan. Konsepsiya bosqichidagi moʻljal, resurs usulidagi rasmiy smeta emas.')),
    sabab.length > 0 && nomli(x2, 'Narxsiz bandlar', matn(x2, w2, sabab.map(s => `${manbaYoz({ src: s, at: '' })}.`).join(' '))),
    nomli(x2, 'Manbalar', (fs, y) => { let q = '', h = 0; const f = Math.max(1.9, fs * 0.9); manba.forEach((s, i) => { const p = matn(x2 + 6, w2 - 6, s)(f, y + h); q += T(x2, y + h + f, `${i + 1}.`, { s: f }) + p.g; h += p.h; }); return { g: q, h }; }),
  ]);
  return g + T(x2, r.y + 7, jamiOraliq(S), { s: 8, w: 700 }) + L(x2 - 4.5, r.y, x2 - 4.5, r.y + r.h, K.line, 0.2) + o.g;
}
