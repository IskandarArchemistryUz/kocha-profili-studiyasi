/**
 * 08.12: «Moliyaviy-iqtisodiy model» varagʻi — TIA rejimi (yuqori daraja). Hisob — `core/tia.ts` (`Tia`); bu fayl faqat chizadi.
 * Namuna — rus KRT master-rejasidagi bitta varaq: xarajat satrlari → jami → tushum → foyda → rentabellik, byudjet majburiyatlari alohida.
 * Chapda — xarajat (6 satr, ulush chizigʻi bilan) va byudjet hisobidan quriladiganlar; oʻngda — tushum va natija.
 * Qoida: har son `Tia` dan (u — `Estimate` + `Feas`), batafsil rejim bilan bir xil; narxi yoʻq band boʻlsa satrda «toʻliq emas».
 */
import type { SheetInner } from './sheet';
import type { Tri } from './cost';
import type { Feas } from './feas';
import type { Tia } from './tia';
import { sp, inset, bigUsd, mlnC, uMln, uCur, priceC, perM2C } from './costsheet';
import { parkNote, fallSvg, feasSide } from './feassheet';
import type { StageSum } from './stagesheet';

const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fit = (s: string, w: number, fs: number): string => { const n = Math.max(4, Math.floor(w / (fs * 0.5))); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const big = (v: number, tr: (s: string) => string): string => { const a = Math.abs(v); return a >= 1e9 ? `${sp(v / 1e9, a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)} ${tr('mlrd soʻm')}` : `${sp(v / 1e6, a >= 1e8 ? 0 : 1)} ${tr('mln soʻm')}`; };
const pc = (v: number | null) => (v == null ? '—' : `${sp(v * 100, 1)} %`);
/** 11.12 (sinov-tia Q3): yer toʻlovi bor boʻlsa rentabellik maxraji — xarajat + yer (yonidagi «Xarajat» bilan adashmaslik uchun) */
export const rentabLabel = (land: number | null): string => (land ? 'Rentabellik (foyda ÷ (xarajat + yer))' : 'Rentabellik (foyda ÷ xarajat)');

/** stages — qurilish navbatlari (namunadagi navbatlar jadvali); bitta navbat boʻlsa jadval chizilmaydi */
export type TiaSheetIn = { t: Tia; f: Feas; stages?: StageSum[] } | { err: string } | null;

export function tiaSheet(inp: TiaSheetIn, tr: (s: string) => string): SheetInner {
  const name = 'Moliyaviy-iqtisodiy model';
  const msg = (s: string): SheetInner => ({ label: 'M —', name, body: (vx, vy, vw, vh) => `<text id="TIA_izoh" x="${n2(vx + vw / 2)}" y="${n2(vy + vh / 2)}" font-size="5" text-anchor="middle" fill="#6b6965">${esc(tr(s))}</text>` });
  if (!inp) return msg('Hisoblanadigan hajm yoʻq: avval bino yoki koʻcha joylang.');
  if ('err' in inp) return msg(inp.err);
  const { t, f } = inp, c = f.cur, stages = inp.stages ?? [], INK = '#1d1d1b', MUT = '#6b6965', OUT = '#d0692e', IN = '#2a78b5', RULE = '#d8d6d0', WARN = '#9a5b12';
  const MONO = 'font-family="IBM Plex Mono, Menlo, monospace"';
  // 10.12 (X7): xorijda dollarda (11-qadam paneli bilan bir xil)
  const B = (v: number): string => (c ? bigUsd(v / c, tr) : big(v, tr)), mln = (v: number): string => mlnC(v, c);
  const body = (vx: number, vy: number, vw: number, vh: number): string => {
    const o: string[] = [];
    const T = (x: number, y: number, s: string, fs: number, o2: { a?: 'start' | 'end'; b?: boolean; c?: string; m?: boolean; id?: string } = {}) =>
      `<text${o2.id ? ` id="${o2.id}"` : ''} x="${n2(x)}" y="${n2(y)}" font-size="${n2(fs)}"${o2.a === 'end' ? ' text-anchor="end"' : ''}${o2.b ? ' font-weight="700"' : ''}${o2.m ? ` ${MONO}` : ''} fill="${o2.c ?? INK}">${esc(s)}</text>`;
    const hr = (x1: number, x2: number, y: number, c = RULE, w = 0.2) => `<line x1="${n2(x1)}" y1="${n2(y)}" x2="${n2(x2)}" y2="${n2(y)}" stroke="${c}" stroke-width="${w}"/>`;
    const res = t.F ?? t.F0;
    // A) sarlavha — xabar: natija, rentabellik (namuna taʼrifi) va tushumdan ulush
    o.push('<g id="TIA_sarlavha">',
      T(vx, vy + 5.2, `${tr(t.F && t.land ? 'Foyda (yerdan keyin)' : 'Yersiz foyda')}: ${B(res.mid)} · ${tr('rentabellik')} ${pc(t.mCost)} · ${pc(t.mRev)} ${tr('tushumdan')}`, 4.6, { b: true }),
      T(vx, vy + 10, `${tr('Tushum')} ${B(t.T.mid)} − ${tr('Xarajat')} ${B(t.X.mid)}${t.vat?.on && t.vat.sum.mid > 0 ? ` − ${tr('QQS (sotuvdan)')} ${B(t.vat.sum.mid)}` : ''}${t.land ? ` − ${tr('Yer toʻlovi')} ${B(t.land)}${t.landSample ? ' (P)' : ''}` : ''} · ${tr('oʻrta qiymatlar')}`, 2.7, { c: MUT }),
      T(vx + vw, vy + 5.2, tr(t.complete ? 'taxminiy' : 'toʻliq emas'), 2.6, { a: 'end', b: true, c: t.complete ? MUT : WARN }),
      T(vx + vw, vy + 10, tr('TIK darajasi'), 2.3, { a: 'end', c: MUT }),
      hr(vx, vx + vw, vy + 13, INK, 0.35), '</g>');
    // B) chapda — xarajat satrlari (booktabs + ulush chizigʻi), byudjet majburiyatlari
    const lx = vx, lw = vw * 0.54, cBar = lx + lw * 0.52, barW = lw * 0.2, cSum = lx + lw, fs = 2.6, rh = 6.2;
    let y = vy + 21;
    o.push('<g id="TIA_xarajat">', T(lx, y, tr('Xarajat'), 3.2, { b: true }), T(cSum, y, uMln(c, tr), 2.3, { a: 'end', c: MUT }));
    y += 2.5; o.push(hr(lx, cSum, y, INK, 0.3)); y += 1;
    for (const l of t.lines) {
      const w = Math.max(0, Math.min(1, l.share)) * barW;
      o.push(`<g data-tia="${l.k}">`, T(lx, y + rh * 0.62, fit(tr(l.n), cBar - lx - 2, fs), fs),
        `<rect x="${n2(cBar)}" y="${n2(y + rh * 0.26)}" width="${n2(Math.max(0.2, w))}" height="${n2(rh * 0.42)}" fill="${OUT}"/>`,
        T(cBar + barW + 1.5, y + rh * 0.62, `${sp(l.share * 100, l.share < 0.1 ? 1 : 0)} %`, 2.2, { c: MUT, m: true }),
        T(cSum, y + rh * 0.62, mln(l.sum.mid), fs, { a: 'end', m: true }),
        l.un ? T(lx, y + rh * 0.62 + 2.4, `${l.un} ${tr('band narxsiz — toʻliq emas')}`, 1.9, { c: WARN }) : '',
        hr(lx, cSum, y + rh + (l.un ? 2 : 0), RULE, 0.15), '</g>');
      y += rh + (l.un ? 2 : 0);
    }
    o.push(`<g id="TIA_jami">`, T(lx, y + 4, tr('Jami xarajat (investor)'), 2.8, { b: true }), T(cSum, y + 4, mln(t.X.mid), 2.8, { a: 'end', m: true, b: true }),
      T(lx, y + 7, `${tr('oraliq')} ${mln(t.X.lo)} – ${mln(t.X.hi)}${f.sales ? ` · ${tr('smeta va sotuv xarajati')}` : ''}`, 2, { c: MUT, m: true }), hr(lx, cSum, y + 8.6, INK, 0.3), '</g>');
    y += 15;
    // majburiyatlar taqsimoti: byudjet hisobidan (namuna — maktab)
    o.push('<g id="TIA_byudjet">', T(lx, y, tr('Byudjet hisobidan (majburiyatlar)'), 3, { b: true }));
    y += 2.5; o.push(hr(lx, cSum, y, INK, 0.3)); y += 1;
    if (!t.budget.length) { o.push(T(lx, y + 4, tr('yoʻq — hammasi investor hisobidan'), 2.4, { c: MUT })); y += 6; }
    for (const b of t.budget) { o.push(T(lx, y + 4, fit(tr(b.n), lw * 0.7, fs), fs), T(cSum, y + 4, mln(b.sum.mid), fs, { a: 'end', m: true }), hr(lx, cSum, y + 5.6, RULE, 0.15)); y += 6.2; }
    if (t.budget.length > 1) { o.push(T(lx, y + 4, tr('Jami'), fs, { b: true }), T(cSum, y + 4, mln(t.budgetSum.mid), fs, { a: 'end', m: true, b: true })); y += 6.2; }
    o.push('</g>', '</g>');
    // navbatlar (namuna: navbatlar jadvali — hudud, yalpi maydon, xonadonlar); bitta navbat — jadval yoʻq
    if (stages.length > 1) {
      const tot = stages.reduce((a, g) => a + g.gfa, 0) || 1, c1 = lx + lw * 0.42, c2 = lx + lw * 0.64, c3 = lx + lw * 0.82;
      y += 6;
      o.push('<g id="TIA_navbatlar">', T(lx, y, tr('Qurilish navbatlari'), 3, { b: true }));
      y += 2.5; o.push(hr(lx, cSum, y, INK, 0.3));
      o.push(T(lx, y + 3.4, tr('Navbat'), 2.1, { c: MUT }), T(c1, y + 3.4, tr('Binolar'), 2.1, { a: 'end', c: MUT }), T(c2, y + 3.4, `${tr('Yalpi maydon')}, m²`, 2.1, { a: 'end', c: MUT }),
        T(c3, y + 3.4, tr('Xonadonlar'), 2.1, { a: 'end', c: MUT }), T(cSum, y + 3.4, tr('Ulush, %'), 2.1, { a: 'end', c: MUT }), hr(lx, cSum, y + 4.8));
      y += 4.8;
      for (const g of stages) {
        o.push(`<g data-stage="${g.st}">`, T(lx, y + 4, `${g.st}`, fs, { m: true }), T(c1, y + 4, sp(g.n, 0), fs, { a: 'end', m: true }), T(c2, y + 4, sp(g.gfa, 0), fs, { a: 'end', m: true }),
          T(c3, y + 4, sp(g.apts, 0), fs, { a: 'end', m: true }), T(cSum, y + 4, sp(g.gfa / tot * 100, 0), fs, { a: 'end', m: true }), hr(lx, cSum, y + 5.6, RULE, 0.15), '</g>');
        y += 6.2;
      }
      o.push('</g>');
    }
    // C) oʻngda — tushum va natija
    const rx = vx + lw + 10, rw = vw - lw - 10, cQ = rx + rw * 0.58, cS = rx + rw;
    let yr = vy + 21;
    o.push('<g id="TIA_tushum">', T(rx, yr, tr('Tushum'), 3.2, { b: true }), T(cS, yr, uMln(c, tr), 2.3, { a: 'end', c: MUT }));
    yr += 2.5; o.push(hr(rx, cS, yr, INK, 0.3)); yr += 1;
    for (const r of f.rev) {
      const sub = `${r.p ? (r.p.lo === r.p.hi ? priceC(r.p.lo, c) : `${priceC(r.p.lo, c)}–${priceC(r.p.hi, c)}`) : tr('narx yoʻq')} ${uCur(c, tr)} · ${r.t}${r.k === 'park' ? ` · ${parkNote(f, tr)}` : ''}`;
      o.push(`<g data-rev="${r.k}">`, T(rx, yr + 4, fit(tr(r.n), rw * 0.46, fs), fs), T(cQ, yr + 4, `${sp(r.q, 0)} ${tr(r.u)}`, fs, { a: 'end', m: true }),
        T(cS, yr + 4, r.sum ? mln(r.sum.mid) : '—', fs, { a: 'end', m: true }), T(rx, yr + 6.6, fit(sub, rw, 1.9), 1.9, { c: MUT, m: true }), '</g>');
      yr += 8.4;
    }
    o.push(hr(rx, cS, yr, INK, 0.3), T(rx, yr + 4, tr('Jami tushum'), 2.8, { b: true }), T(cS, yr + 4, mln(t.T.mid), 2.8, { a: 'end', m: true, b: true }), '</g>');
    yr += 12;
    o.push('<g id="TIA_natija">', T(rx, yr, tr('Natija'), 3.2, { b: true }));
    yr += 2.5; o.push(hr(rx, cS, yr, INK, 0.3)); yr += 1;
    const kv = (id: string, k: string, v: string, o2: { b?: boolean; c?: string; sub?: string } = {}) => {
      o.push(`<g id="${id}">`, T(rx, yr + 4, fit(k, rw * 0.64, fs), fs, { b: o2.b }), T(cS, yr + 4, v, fs, { a: 'end', m: true, b: o2.b, c: o2.c }),
        o2.sub ? T(rx, yr + 6.6, fit(o2.sub, rw, 1.9), 1.9, { c: MUT }) : '', hr(rx, cS, yr + (o2.sub ? 7.8 : 5.6), RULE, 0.15), '</g>');
      yr += o2.sub ? 8.4 : 6.2;
    };
    if (t.vat?.on) kv('TIA_qqs', tr('QQS (sotuvdan)'), `−${mln(t.vat.sum.mid)}`, { sub: `${sp(t.vat.rate, 0)} % · ${tr('Soliq kodeksi, 243-modda')}` });   // 11.12
    kv('TIA_F0', tr('Yersiz foyda'), mln(t.F0.mid), { c: t.F0.mid < 0 ? OUT : INK });
    // 11.12 (Rohat, Murad Buildings uchun): yer toʻlovi 0 — hisobga olinmagan: «−0,00» va «Foyda (yerdan keyin)» oʻrniga — yersiz foyda
    kv('TIA_yer', tr('Yer toʻlovi'), !t.land ? '—' : `−${mln(t.land)}`, { sub: t.land == null ? tr('kiritilmagan — natija yersiz foyda') : t.land === 0 ? tr('hisobga olinmagan — natija yersiz foyda') : t.landSample ? tr('namuna (P): Toshkent auksionlari oʻrtachasi × uchastka') : '' });
    if (t.F && t.land) kv('TIA_F', tr('Foyda (yerdan keyin)'), mln(t.F.mid), { b: true, c: t.F.mid < 0 ? OUT : INK });
    kv('TIA_soliq', `${tr('Foyda soligʻi')}, ${sp(t.tax, 0)} %`, t.net ? `−${mln(res.mid - t.net.mid)}` : '—');
    kv('TIA_sof', tr('Sof foyda'), t.net ? mln(t.net.mid) : '—', { b: true, c: t.net && t.net.mid < 0 ? OUT : IN });
    kv('TIA_rentab', tr(rentabLabel(t.land)), pc(t.mCost), { b: true });
    kv('TIA_marja', tr('Foyda ÷ tushum'), pc(t.mRev));
    o.push('</g>');
    // E) 11.12 (Qizgʻaldoq/Rohat sinovi Q11, sinov-tia Q7): pastki yarim boʻsh edi — chapda «Tushumdan foydagacha» sharsharasi
    //    (Moliya varagʻi bilan bir xil), oʻngda — 1 m² koʻrsatkichlari; joy yetmasa chizilmaydi
    const yb = Math.max(y, yr) + 9, yEnd = vy + vh - 8;
    if (yb + 34 < yEnd) {
      o.push(hr(vx, vx + vw, yb - 5, INK, 0.3));
      const FA = fallSvg(f, tr, lx, yb, lw, 'TIA_sharshara');
      if (FA.end + 4 < yEnd) o.push(FA.svg);
      let yk = yb;
      o.push('<g id="TIA_m2">', T(rx, yk, tr('1 m² hisobida'), 3, { b: true }));
      yk += 2.5; o.push(hr(rx, cS, yk, INK, 0.3)); yk += 1;
      const km = (id: string, k: string, v: string, sub: string) => {
        o.push(`<g id="${id}">`, T(rx, yk + 4, fit(k, rw * 0.62, fs), fs), T(cS, yk + 4, v, fs, { a: 'end', m: true, b: true }),
          sub ? T(rx, yk + 6.6, fit(sub, rw, 1.9), 1.9, { c: MUT }) : '', hr(rx, cS, yk + (sub ? 7.8 : 5.6), RULE, 0.15), '</g>');
        yk += sub ? 8.4 : 6.2;
      };
      const sold = f.rev.filter(r => r.k !== 'park').reduce((a, r) => a + r.q, 0), resQ = f.rev.find(r => r.k === 'res')?.q ?? 0;
      const resP = f.rev.find(r => r.k === 'res')?.p;
      if (resP) km('TIA_m2_narx', tr('Turar joy sotuv narxi'), perM2C((resP.lo + resP.hi) / 2, c, tr), `${priceC(resP.lo, c)}–${priceC(resP.hi, c)} ${uCur(c, tr)}/m²`);
      if (sold > 0) km('TIA_m2_xarajat', tr('Xarajat — sotiladigan maydonga'), perM2C(t.X.mid / sold, c, tr), `${tr('turar joy va tijorat')} ${sp(sold, 0)} m²`);
      if (f.breakEven && resQ > 0) km('TIA_m2_zarar', tr('Zararsizlik narxi'), perM2C(f.breakEven.mid, c, tr), `${priceC(f.breakEven.lo, c)}–${priceC(f.breakEven.hi, c)} ${uCur(c, tr)}/m² · ${tr('turar joy')}`);
      if (f.maxLand) km('TIA_m2_yer', tr('Yerga toʻlash mumkin boʻlgan eng yuqori narx'), B(f.maxLand.mid), `${tr('Maqsad marja (foyda ÷ tushum), %')}: ${sp(f.target ?? 0, 1)}`);
      o.push('</g>');
    }
    // D) pastda — usul izohi (bir qator)
    const by = vy + vh - 2;
    o.push(hr(vx, vx + vw, by - 4.2, RULE, 0.2),
      T(vx, by, fit(tr('TIK darajasi (НЦС 81-02-01 tuzilishi): koʻchirish va tutash koʻchalar kirmaydi, inshootdagi turargoh — 29-jadval talabi boʻyicha. Batafsil smeta, pul oqimi va sezgirlik — «Batafsil hisob» rejimida.'), vw, 2.1), 2.1, { c: MUT, id: 'TIA_usul' }));
    return o.join('');
  };
  // 11.12 (Q11): yon ustun boʻsh edi — usul, manba belgilari, ishonch (Moliya varagʻi bilan umumiy)
  return { label: 'M —', name, body: inset(body), side: feasSide(f, tr, 'TIA_izohlar', [tr('TIK: xarajat — yiriklashtirilgan koʻrsatkichlar, satrlar НЦС 81-02-01 tuzilishida.')]) };
}

/** Excel «TIA» varagʻi: xarajat satrlari, byudjet, tushum va natija (soʻm, $) */
export function tiaXlsxRows(t: Tia, f: Feas, rate: number, tr: (s: string) => string = s => s): { rows: (string | number)[][]; bold: number[] } {
  // 10.12 (X7): xorijda asosiy ustunlar dollarda (sent bilan), qoʻshimcha ustun — soʻmda
  const c = f.cur, U = uCur(c, tr), U2 = c ? tr('soʻm') : '$';
  const r1 = (v: number) => (c ? Math.round(v / c * 100) / 100 : Math.round(v)), usd = (v: number) => (c ? Math.round(v) : Math.round(v / rate));
  const rows: (string | number)[][] = [[tr('Koʻrsatkich'), `${U} · ${tr('past')}`, `${U} · ${tr('oʻrta')}`, `${U} · ${tr('yuqori')}`, U2, tr('Ulush, %')]];
  const bold = [0];
  const tri = (n: string, v: Tri | null, b = false, share?: number) => { if (b) bold.push(rows.length); rows.push([tr(n), v ? r1(v.lo) : '—', v ? r1(v.mid) : '—', v ? r1(v.hi) : '—', v ? usd(v.mid) : '—', share == null ? '' : Math.round(share * 1000) / 10]); };
  for (const l of t.lines) tri(l.n, l.sum, false, l.share);
  tri('Jami xarajat (investor)', t.X, true);
  for (const b of t.budget) tri(`${tr('Byudjet hisobidan')}: ${tr(b.n)}`, b.sum);
  for (const r of f.rev) tri(r.n, r.sum);
  tri('Jami tushum', t.T, true);
  if (t.vat?.on) tri('QQS (sotuvdan)', t.vat.sum);   // 11.12
  tri('Yersiz foyda', t.F0, true);
  rows.push([t.landSample ? `${tr('Yer toʻlovi')} (P)` : tr('Yer toʻlovi'), '', t.land != null ? (c ? r1(t.land) : t.land) : '—', '', t.land != null ? usd(t.land) : '—', '']);
  tri('Foyda (yerdan keyin)', t.F, true); tri('Sof foyda', t.net, true);
  rows.push([tr(rentabLabel(t.land)), '', t.mCost == null ? '—' : Math.round(t.mCost * 1000) / 10, '', '', '%'], [tr('Foyda ÷ tushum'), '', t.mRev == null ? '—' : Math.round(t.mRev * 1000) / 10, '', '', '%']);
  return { rows, bold };
}
