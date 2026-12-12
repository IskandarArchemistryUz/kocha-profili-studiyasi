import { describe, it, expect } from 'vitest';
import { estimate, PRICE0 } from '../../src/core/cost';
import { costRows, costSheet, sourcedShare, sp, mln, SEC_COL, costTable, costChartSvg, costXlsxRows, PAD } from '../../src/core/costsheet';

/** «Yiriklashtirilgan smeta» varagʻi (04.12.2026): qatorlar, manbali narxlar ulushi, chizma. Hisob — core/cost.ts (bu yerda qayta hisoblanmaydi) */
const QTY = [{ k: 'bino_monolit', q: 10_000 }, { k: 'bino_noturar', q: 500 }, { k: 'kocha_asfalt', q: 2_000 }, { k: 'tarmoq', q: 10_000 }];
const id = (s: string) => s;
const texts = (svg: string) => [...svg.matchAll(/>([^<>]+)</g)].map(m => m[1]);

describe('son yozuvi', () => {
  it('minglik oraligʻi, vergul, manfiy', () => {
    expect(sp(1234567)).toBe('1 234 567'); expect(sp(1234.56, 1)).toBe('1 234,6'); expect(sp(-12.5, 1)).toBe('−12,5'); expect(sp(0)).toBe('0');
  });
  it('mln soʻm: kattalikka qarab kasr xonalar', () => {
    expect(mln(80_000_000_000)).toBe('80 000'); expect(mln(48_000_000)).toBe('48,0'); expect(mln(2_400_000)).toBe('2,40');
  });
});

describe('costRows', () => {
  const e = estimate(QTY, {}, 14_000);
  const rows = costRows(e);
  it('boʻlim → uning bandlari; oxirida jami; summalar Estimate dan', () => {
    expect(rows[0]).toMatchObject({ kind: 'sec', k: 'bino' });
    expect(rows.filter(r => r.kind === 'sec').map(r => r.k)).toEqual(e.secs.map(s => s.id));
    expect(rows.filter(r => r.kind === 'line').map(r => r.k)).toEqual(['bino_monolit', 'bino_noturar', 'kocha_asfalt', 'tarmoq']);
    const last = rows[rows.length - 1];
    expect(last.kind).toBe('total'); expect(last.sum).toEqual(e.total);
    for (const l of e.lines) expect(rows.find(r => r.kind === 'line' && r.k === l.k)!.sum).toEqual(l.sum);
  });
  it('boʻlim ulushlari yigʻindisi 1; narxsiz band — sum null', () => {
    expect(rows.filter(r => r.kind === 'sec').reduce((t, r) => t + (r.share ?? 0), 0)).toBeCloseTo(1, 9);
    expect(rows.find(r => r.k === 'bino_noturar')!.sum).toBeNull();
  });
  it('ustamalar: faqat yoqilganlari; namuna foizlar — P belgisi (06.12, B1); oʻchirilgan ekspertiza, QQS va kutilmagan chiqmaydi', () => {
    const pct = rows.filter(r => r.kind === 'pct');
    expect(pct.map(r => r.k)).toEqual(['loyiha', 'nazorat', 'boshqaruv']);
    expect(pct.every(r => r.sum !== null && r.tag === 'P')).toBe(true);
    expect(rows.some(r => r.kind === 'base')).toBe(true);
    const e2 = estimate(QTY, { pct: { loyiha: { on: false }, ekspertiza: { on: false }, nazorat: { on: false }, boshqaruv: { on: false }, qqs: { on: true } } }, 14_000), r2 = costRows(e2);
    expect(r2.filter(r => r.kind === 'pct').map(r => r.k)).toEqual(['qqs']);
    expect(r2.find(r => r.k === 'qqs')!.sum!.mid).toBeCloseTo(e2.base.mid * 0.12, 3);
    expect(r2[r2.length - 1].sum!.mid).toBeCloseTo(e2.base.mid * 1.12, 3);
  });
  it('narx belgisi: kitobdan M / P, foydalanuvchi narxi — F', () => {
    expect(rows.find(r => r.k === 'bino_monolit')!.tag).toBe('M'); expect(rows.find(r => r.k === 'kocha_asfalt')!.tag).toBe('P');
    const r3 = costRows(estimate(QTY, { prices: { kocha_asfalt: { lo: 200_000, hi: 200_000 } } }));
    expect(r3.find(r => r.k === 'kocha_asfalt')!.tag).toBe('F');
  });
});

describe('manbali narxlar ulushi', () => {
  it('faqat M — 1; eʼlon narxi qoʻshilsa kamayadi; foydalanuvchi narxi manbali sanaladi', () => {
    expect(sourcedShare(estimate([{ k: 'bino_monolit', q: 100 }]))).toBe(1);
    const mixed = estimate(QTY), s = sourcedShare(mixed);
    const asph = mixed.lines.find(l => l.k === 'kocha_asfalt')!.sum!.mid;
    expect(s).toBeCloseTo(1 - asph / mixed.base.mid, 9); expect(s).toBeGreaterThan(0.9); expect(s).toBeLessThan(1);
    expect(sourcedShare(estimate(QTY, { prices: { kocha_asfalt: { lo: 200_000, hi: 200_000 } } }))).toBe(1);
    expect(sourcedShare(estimate([{ k: 'bino_noturar', q: 100 }]))).toBe(0);
  });
});

describe('costSheet', () => {
  it('hisob yoʻq yoki sababi bor — varaqda yoziladi', () => {
    expect(costSheet(null, id).body(0, 0, 300, 200)).toContain('Hisoblanadigan hajm yoʻq');
    const s = costSheet({ err: 'Narx kitobi hozircha faqat Oʻzbekiston bozori uchun.' }, id);
    expect(s.name).toBe('Yiriklashtirilgan smeta'); expect(s.body(0, 0, 300, 200)).toContain('faqat Oʻzbekiston bozori');
    expect(s.side).toBeUndefined();
  });
  it('koʻrsatkichlar, jadval va tuzilma: sonlar Estimate bilan bir xil', () => {
    const e = estimate(QTY, {}, 14_000), S = costSheet(e, id), svg = S.body(10, 10, 300, 220), T = texts(svg);
    for (const g of ['Smeta_korsatkichlar', 'Smeta_jami', 'Smeta_usd', 'Smeta_m2', 'Smeta_holat', 'Smeta_jadvali', 'Xarajat_tuzilmasi']) expect(svg).toContain(`id="${g}"`);
    for (const l of e.lines) expect(svg).toContain(`data-cost-row="line:${l.k}"`);
    expect(svg).toContain('data-cost-row="total:total"');
    // jami qatori: past / oʻrta / yuqori — mln soʻmda
    const tot = svg.slice(svg.indexOf('data-cost-row="total:total"'));
    for (const v of [e.total.lo, e.total.mid, e.total.hi]) expect(tot).toContain(`>${mln(v)}<`);
    // band: hajm va birlik narxi oraligʻi
    const bino = svg.slice(svg.indexOf('data-cost-row="line:bino_monolit"'), svg.indexOf('data-cost-row="line:bino_noturar"'));
    expect(bino).toContain('>10 000<'); expect(bino).toContain('>8 000 000–9 200 000<'); expect(bino).toContain(`>${mln(e.lines[0].sum!.mid)}<`);
    // narxsiz band va foizi yoʻq ustama — «—»; 11.12 (albom 9-A): «toʻliq emas» va «Manbali narxlar ulushi» albomda yoʻq — oʻrniga uy-joy sinfi
    expect(svg.slice(svg.indexOf('data-cost-row="line:bino_noturar"'), svg.indexOf('data-cost-row="sec:kocha"'))).toContain('>—<');
    expect(T).not.toContain('toʻliq emas'); expect(T.some(t => t.startsWith('Manbali narxlar ulushi'))).toBe(false); expect(T).toContain('Uy-joy sinfi');
    expect(svg).not.toContain('>Belgi<');
    // tuzilma: har boʻlimga bitta boʻlak, kengliklar yigʻindisi = mazmun kengligi (07.12, S5: varaq kengligi − 2 × PAD.x)
    const w = [...svg.matchAll(/data-cost-share="(\w+)" x="[\d.]+" y="[\d.]+" width="([\d.]+)"/g)];
    expect(w.map(m => m[1])).toEqual(e.secs.map(s => s.id));
    expect(w.reduce((t, m) => t + +m[2], 0)).toBeCloseTo(300 - 2 * PAD.x, 0);
    expect(S.legend!.map(l => l.fill)).toEqual(e.secs.map(s => SEC_COL[s.id]));
  });
  it('yon ustun (11.12, albom 9-A): boshlangʻich maʼlumotlar — sinf, kurs, hudud, smetaga kirmagan; usul va manba yoʻq; yMax dan oshmaydi', () => {
    const e = estimate(QTY, { rate: 12500, rateAt: '2026-12-04', region: 0.9 }, 14_000), side = costSheet(e, id).side!(0, 0, 60, 200);
    expect(side).toContain('Hisob uchun boshlangʻich maʼlumotlar'); expect(side).toContain('12 500 · 04.12.2026'); expect(side).toContain('0,90');
    expect(side).not.toContain('M — manbali narx'); expect(side).not.toContain('Cheklovlar'); expect(side).not.toContain('6 oydan');
    if (e.unpriced) expect(side).toContain('Smetaga kirmagan');
    const ys = [...side.matchAll(/ y="([\d.]+)"/g)].map(m => +m[1]);
    expect(Math.max(...ys)).toBeLessThanOrEqual(200 + 4);
    expect(Math.max(...[...costSheet(e, id).side!(0, 0, 60, 30).matchAll(/ y="([\d.]+)"/g)].map(m => +m[1]))).toBeLessThan(40);
  });
  it('koʻp qatorli smeta ham maydonga sigʻadi (qator balandligi kichrayadi)', () => {
    const all = estimate(PRICE0.map(p => ({ k: p.k, q: 100 })), { pct: { kutilmagan: { on: true }, qqs: { on: true } } }, 5_000);
    const svg = costSheet(all, id).body(0, 0, 277, 190);
    // 04.12 (yangi dizayn): jadval oxiridagi qalin chiziq varaq ichida
    const tab = svg.slice(svg.indexOf('id="Smeta_jadvali"')), ends = [...tab.matchAll(/<line x1="0" y1="([\d.]+)" x2="277"/g)].map(m => +m[1]);
    expect(Math.max(...ends)).toBeLessThanOrEqual(190);
  });
});

describe('Chizmadon va Excel (04.12)', () => {
  const e = estimate(QTY, {}, 14_000);
  it('costTable: sarlavha + barcha qatorlar (ustamalar sarlavhasisiz); jami oxirida, oʻrta qiymat mln soʻmda', () => {
    const t = costTable(e, id), n = costRows(e).filter(r => r.kind !== 'pcthead').length;
    expect(t.length).toBe(n + 1); expect(t[0][0]).toBe('Band');
    expect(t[t.length - 1]).toEqual(['Jami', '', '', mln(e.total.mid), '']);
    expect(t.find(r => r[0].trim().startsWith('Alohida noturar'))![3]).toBe('—');
    expect(t.find(r => r[0] === 'Binolar')![1]).toMatch(/ %$/);
  });
  it('costChartSvg: har boʻlimga bitta ustun, eng kattasi — binolar', () => {
    const c = costChartSvg(e, id), bars = [...c.svg.matchAll(/data-cost-bar="(\w+)"[^>]*width="([\d.]+)"/g)];
    expect(bars.map(b => b[1])).toEqual(e.secs.filter(s => s.sum.mid > 0).map(s => s.id));
    expect(Math.max(...bars.map(b => +b[2]))).toBe(+bars.find(b => b[1] === 'bino')![2]);
    expect(c.svg).toContain('Xarajat tuzilmasi'); expect(c.h).toBeGreaterThan(10);
  });
  it('costXlsxRows: sonlar son, soʻm va $ mos; manba va sana; jami qalin', () => {
    const x = costXlsxRows(e, id), head = x.rows[0];
    expect(head.length).toBe(12);
    const L = x.rows.find(r => r[0] === e.lines[0].n)!;
    expect(L[2]).toBe(e.lines[0].q); expect(L[6]).toBe(Math.round(e.lines[0].sum!.mid)); expect(L[8]).toBe(Math.round(e.lines[0].sum!.mid / e.rate));
    expect(L[10]).toBe(e.lines[0].src); expect(L[11]).toBe(e.lines[0].at);
    const ti = x.rows.findIndex(r => r[0] === 'Jami'); expect(x.bold).toContain(ti); expect(x.rows[ti][6]).toBe(Math.round(e.total.mid));
    expect(x.rows.some(r => r[0] === 'Dollar kursi, soʻm' && r[2] === e.rate)).toBe(true);
    expect(x.rows.find(r => String(r[0]).startsWith('Manbali narxlar ulushi'))![2]).toBeCloseTo(sourcedShare(e) * 100, 1);
  });
});
