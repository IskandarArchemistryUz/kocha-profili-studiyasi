/**
 * «Moliyaviy natija» varagʻi — 4b (04.12.2026). Hisob — `core/feas.ts` (`Feas`); bu fayl faqat chizadi:
 *  · beshta koʻrsatkich: tushum, xarajat, yersiz foyda, yerdan keyingi foyda, marja (ikki nom bilan);
 *  · sharshara: tushum → smeta (investor ulushi) → sotuv → yersiz foyda → yer → foyda → soliq → sof foyda (oʻrta qiymatlar);
 *  · tushum jadvali va koʻrsatkichlar: zararsizlik narxi, yerga eng yuqori narx.
 * Qoida: varaqdagi har son `Feas` dan; narxi yoʻq tushum turi «—», natija «toʻliq emas».
 */
import type { SheetInner } from './sheet';
import type { Feas } from './feas';
import type { Flow } from './cashflow';
import type { Tri } from './cost';
import { sp, VAT_ON, VAT_OFF, inset, bigUsd, mlnC, uMln, uCur, priceC, sumLabel, perM2C } from './costsheet';
import { withStages, trustText, type Trust } from './trust';

const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
const tf2 = (s: string, v: Record<string, unknown>) => s.replace(/\$\{(\w+)\}/g, (_m, e: string) => String(v[e]));
/** 06.12 (B2): turargoh qatori izohi — «N joydan P % sotiladi (namuna)» */
export const parkNote = (f: Feas, tr: (s: string) => string): string => tf2(tr('${n} joydan ${p} % sotiladi'), { n: sp(f.park.n, 0), p: sp(f.park.sold, 0) }) + (f.park.sample ? ` (${tr('namuna')})` : '');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fit = (s: string, w: number, fs: number): string => { const n = Math.max(4, Math.floor(w / (fs * 0.5))); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const wrap = (s: string, w: number, fs: number): string[] => {
  const n = Math.max(8, Math.floor(w / (fs * 0.5))), out: string[] = []; let cur = '';
  for (const word of s.split(/\s+/)) { if (cur && (cur + ' ' + word).length > n) { out.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word; }
  if (cur) out.push(cur);
  return out;
};
const big = (v: number, tr: (s: string) => string): string => { const a = Math.abs(v); return a >= 1e9 ? `${sp(v / 1e9, a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)} ${tr('mlrd soʻm')}` : a >= 1e6 ? `${sp(v / 1e6, a >= 1e8 ? 0 : 1)} ${tr('mln soʻm')}` : `${sp(v / 1e3, 0)} ${tr('ming soʻm')}`; };
const pc = (v: number | null) => (v == null ? '—' : `${sp(v * 100, 1)} %`);

export type FeasSheetIn = (Feas & { flow?: Flow }) | { err: string } | null;
/** 06.12 (B8): ishonch — oqim boʻlsa navbatlar bandi bilan */
export const feasTrust = (f: Feas & { flow?: Flow }): Trust => (f.flow ? withStages(f.trust, f.flow.auto) : f.trust);
const LEVEL: Record<Trust['level'], string> = { past: 'Ishonch: past', 'oʻrta': 'Ishonch: oʻrta', yuqori: 'Ishonch: yuqori' };

/** «Tushumdan foydagacha» gorizontal sharsharasi (oʻrta qiymatlar): Moliya va 11.12 dan TIK varaqlari uchun umumiy. end — pastki chegara (izoh bilan) */
export function fallSvg(f: Feas, tr: (s: string) => string, vx: number, my: number, lw: number, gid: string): { svg: string; end: number } {
  const o: string[] = [], INK = '#1d1d1b', MUT = '#6b6965', IN = '#2a78b5', OUT = '#d0692e', TOT = '#3a3936', RULE = '#d8d6d0', c = f.cur;
  const MONO = 'font-family="IBM Plex Mono, Menlo, monospace"', mln = (v: number): string => mlnC(v, c);
  const T = (x: number, y: number, s: string, fs: number, o2: { a?: 'start' | 'middle' | 'end'; b?: boolean; c?: string; m?: boolean; id?: string } = {}) =>
    `<text${o2.id ? ` id="${o2.id}"` : ''} x="${n2(x)}" y="${n2(y)}" font-size="${n2(fs)}"${o2.a && o2.a !== 'start' ? ` text-anchor="${o2.a}"` : ''}${o2.b ? ' font-weight="700"' : ''}${o2.m ? ` ${MONO}` : ''} fill="${o2.c ?? INK}">${esc(s)}</text>`;
  const hr = (x1: number, x2: number, y: number, col = RULE, w = 0.2) => `<line x1="${n2(x1)}" y1="${n2(y)}" x2="${n2(x2)}" y2="${n2(y)}" stroke="${col}" stroke-width="${w}"/>`;
  const steps = feasFall(f), rh = Math.min(6.4, 58 / steps.length), labW = lw * 0.3, valW = lw * 0.17, bx = vx + labW, bw = lw - labW - valW;
  let run = 0; const ext: number[] = [0];
  for (const s of steps) { run = s.kind === 'add' ? run + s.v : s.kind === 'sub' ? run - s.v : s.v; ext.push(run, s.v); }
  const mx = Math.max(1, ...ext), mn = Math.min(0, ...ext), X = (v: number) => bx + (v - mn) / (mx - mn) * bw;
  o.push(`<g id="${gid}">`, T(vx, my, tr('Tushumdan foydagacha'), 3, { b: true }), T(vx + lw, my, uMln(c, tr), 2.3, { a: 'end', c: MUT }));
  const y0 = my + 3;
  o.push(`<line x1="${n2(X(0))}" y1="${n2(y0)}" x2="${n2(X(0))}" y2="${n2(y0 + steps.length * rh)}" stroke="${MUT}" stroke-width="0.25"/>`);
  run = 0;
  steps.forEach((s, i) => {
    const a = s.kind === 'sum' ? 0 : run, b = s.kind === 'add' ? run + s.v : s.kind === 'sub' ? run - s.v : s.v;
    run = s.kind === 'sum' ? s.v : b;
    const yy = y0 + i * rh, x1 = X(Math.min(a, b)), w = Math.max(0.3, Math.abs(X(b) - X(a))), col = s.kind === 'sum' ? TOT : s.kind === 'add' ? IN : OUT;
    o.push(`<g data-fall="${s.k}">`, s.kind === 'sum' ? hr(vx, vx + lw, yy - 0.3, RULE, 0.15) : '',
      T(vx, yy + rh * 0.64, fit(tr(s.n), labW - 2, 2.5), 2.5, { b: s.kind === 'sum' }),
      `<rect x="${n2(x1)}" y="${n2(yy + rh * 0.18)}" width="${n2(w)}" height="${n2(rh * 0.64)}" fill="${col}"/>`,
      i < steps.length - 1 ? `<line x1="${n2(X(run))}" y1="${n2(yy + rh * 0.82)}" x2="${n2(X(run))}" y2="${n2(yy + rh * 1.18)}" stroke="${MUT}" stroke-width="0.15" stroke-dasharray="0.6 0.5"/>` : '',
      T(vx + lw, yy + rh * 0.64, `${s.kind === 'sub' ? '−' : s.kind === 'add' ? '+' : ''}${mln(s.v)}`, 2.5, { a: 'end', m: true, b: s.kind === 'sum', c: s.v < 0 && s.kind === 'sum' ? OUT : INK }), '</g>');
  });
  const fallEnd = y0 + steps.length * rh;
  o.push(T(vx, fallEnd + 3.6, `${tr('koʻk — kirim, toʻq sariq — chiqim, kulrang — natija')} · ${tr('oʻrta qiymatlar')}`, 2.1, { c: MUT }), '</g>');
  return { svg: o.join(''), end: fallEnd };
}

/** Varaq yon ustuni: usul, manba belgilari, ishonch va «toʻliq emas» (Moliya va 11.12 dan TIK varaqlari uchun umumiy) */
export function feasSide(f: Feas & { flow?: Flow }, tr: (s: string) => string, id = 'Moliya_izohlar', lead: string[] = []): (x: number, y: number, w: number, yMax: number) => string {
  const INK = '#1d1d1b', MUT = '#6b6965';
  return (x: number, y: number, w: number, yMax: number): string => {
    const o: string[] = []; let yy = y + 3;
    const head = (s: string) => { o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="2.8" font-weight="700" fill="${INK}">${esc(s)}</text>`); yy += 4.4; };
    const line = (s: string, fs = 2.4, col = INK) => { for (const q of wrap(s, w, fs)) { if (yy > yMax) return; o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="${fs}" fill="${col}">${esc(q)}</text>`); yy += fs * 1.45; } };
    head(tr('Usul'));
    for (const s of lead) line(s);
    line(tr('Yersiz foyda = tushum − xarajat (smetaning investor ulushi va sotuv xarajati).'));
    line(tr('Foyda = yersiz foyda − yer toʻlovi; sof foyda — foyda soligʻidan keyin.'));
    line(tr('Zararsizlik narxi = (xarajat + yer − boshqa tushum) ÷ turar joy maydoni.'));
    line(tr('Oraliq ehtiyotkor: past foyda — past tushum va yuqori xarajat.'));
    yy += 2; head(tr('Manba'));
    line(tr('M — manbali narx')); line(tr('P — eʼlon yoki taxmin')); line(tr('F — oʻz narxingiz'));
    if (f.landSample) { yy += 1; line(tr('Yer toʻlovi — namuna (P): Toshkent shahri yer auksionlari oʻrtachasi (hokimlik, 2024 – 01.08.2026) × uchastka maydoni.')); }   // 08.12 (B3)
    line(tr(f.vatOn ? VAT_ON : VAT_OFF), 2.2, MUT);   // 06.12 (B7): QQS qarori
    yy += 2; head(tr(LEVEL[feasTrust(f).level]));
    for (const x of feasTrust(f).items) line(`${x.ok ? '✓' : '○'} ${trustText(x, tr)}`, 2.2, x.ok ? INK : '#9a5b12');
    yy += 2;
    if (!f.complete) line(tr('Toʻliq emas: narxi yoki foizi kiritilmagan qator bor — summaga kirmagan.'), 2.3, '#9a5b12');
    line(tr('Konsepsiya bosqichidagi baho; smeta va baholash hujjati emas. Diskontlash (NPV, IRR) qilinmagan.'), 2.2, MUT);
    return `<g id="${id}">${o.join('')}</g>`;
  };
}

/** Sharshara qadamlari (oʻrta qiymat): + tushum, − xarajatlar, = oraliq natijalar */
export interface FallStep { k: string; n: string; v: number; kind: 'add' | 'sub' | 'sum' }
export function feasFall(f: Feas): FallStep[] {
  const s: FallStep[] = [{ k: 'T', n: 'Tushum', v: f.T.mid, kind: 'add' }, { k: 'cost', n: 'Smeta (investor ulushi)', v: f.cost.mid, kind: 'sub' }];
  if (f.sales) s.push({ k: 'sales', n: f.salesSample ? 'Sotuv va reklama (namuna)' : 'Sotuv va reklama', v: f.sales.mid, kind: 'sub' });   // 06.12 (B1): namuna foiz (P)
  if (f.vat?.on && f.vat.sum.mid > 0) s.push({ k: 'vat', n: 'QQS (sotuvdan)', v: f.vat.sum.mid, kind: 'sub' });   // 11.12: sotuvdagi QQS
  s.push({ k: 'F0', n: 'Yersiz foyda', v: f.F0.mid, kind: 'sum' });
  if (f.F && f.land) s.push({ k: 'land', n: 'Yer toʻlovi', v: f.land, kind: 'sub' }, { k: 'F', n: 'Foyda (yerdan keyin)', v: f.F.mid, kind: 'sum' });   // 11.12: 0 — hisobga olinmagan
  if (f.net) { const b = (f.F ?? f.F0).mid; if (b > 0) s.push({ k: 'tax', n: 'Foyda soligʻi', v: b - f.net.mid, kind: 'sub' }); s.push({ k: 'net', n: 'Sof foyda', v: f.net.mid, kind: 'sum' }); }
  return s;
}

export function feasSheet(inp: FeasSheetIn, tr: (s: string) => string): SheetInner {
  const name = 'Moliyaviy natija';
  const msg = (t: string): SheetInner => ({ label: 'M —', name, body: (vx, vy, vw, vh) => `<text id="Moliya_izoh" x="${n2(vx + vw / 2)}" y="${n2(vy + vh / 2)}" font-size="5" text-anchor="middle" fill="#6b6965">${esc(tr(t))}</text>` });
  if (!inp) return msg('Hisoblanadigan hajm yoʻq: avval bino yoki koʻcha joylang.');
  if ('err' in inp) return msg(inp.err);
  const f = inp, INK = '#1d1d1b', MUT = '#6b6965', c = f.cur;
  // 10.12 (X7): xorijda summalar dollarda (11-qadam paneli bilan bir xil)
  const B = (v: number): string => (c ? bigUsd(v / c, tr) : big(v, tr)), mln = (v: number): string => mlnC(v, c);
  const rng = (t: Tri) => `${B(t.lo)} – ${B(t.hi)}`;
  const body = (vx: number, vy: number, vw: number, vh: number): string => {
    // 04.12 (egasi: «hozirgisi juda xunuk»): IBCS va FT tamoyillari — sarlavha xabar beradi, rangli qutilar yoʻq,
    // ingichka chiziqlar, sonlar bir xil kenglikdagi shriftda va oʻng tomonga tekislangan; kirim — koʻk, chiqim — toʻq sariq,
    // natija — toʻq kulrang (rang koʻr uchun ham farqlanadi; belgisi «+ / −» yozib qoʻyiladi)
    const o: string[] = [], IN = '#2a78b5', OUT = '#d0692e', TOT = '#3a3936', RULE = '#d8d6d0', GRID = '#ecebe7';
    const MONO = 'font-family="IBM Plex Mono, Menlo, monospace"';
    const T = (x: number, y: number, s: string, fs: number, o2: { a?: 'start' | 'middle' | 'end'; b?: boolean; c?: string; m?: boolean; id?: string } = {}) =>
      `<text${o2.id ? ` id="${o2.id}"` : ''} x="${n2(x)}" y="${n2(y)}" font-size="${n2(fs)}"${o2.a && o2.a !== 'start' ? ` text-anchor="${o2.a}"` : ''}${o2.b ? ' font-weight="700"' : ''}${o2.m ? ` ${MONO}` : ''} fill="${o2.c ?? INK}">${esc(s)}</text>`;
    const hr = (x1: number, x2: number, y: number, c = RULE, w = 0.2) => `<line x1="${n2(x1)}" y1="${n2(y)}" x2="${n2(x2)}" y2="${n2(y)}" stroke="${c}" stroke-width="${w}"/>`;
    const res = f.F ?? f.F0, TR = feasTrust(f);
    // A) sarlavha — xabar
    o.push('<g id="Moliya_sarlavha">',
      T(vx, vy + 5.2, `${tr(f.F && f.land ? 'Foyda (yerdan keyin)' : 'Yersiz foyda')}: ${B(res.mid)} · ${pc(f.mRev)} ${tr('tushumdan')}`, 5, { b: true }),
      T(vx, vy + 10, `${tr('Tushum')} ${B(f.T.mid)} − ${tr('Xarajat')} ${B(f.X.mid)}${f.land ? ` − ${tr('Yer toʻlovi')} ${B(f.land)}` : ''} · ${tr('oraliq')} ${rng(res)}`, 2.7, { c: MUT }),
      T(vx + vw, vy + 5.2, tr(f.complete ? 'taxminiy' : 'toʻliq emas'), 2.6, { a: 'end', b: true, c: f.complete ? MUT : '#9a5b12' }),
      T(vx + vw, vy + 10, `${tr(LEVEL[TR.level])} · ${TR.ok}/${TR.items.length} ${tr('tayanch manbali')}`, 2.3, { a: 'end', c: TR.level === 'past' ? '#9a5b12' : MUT, id: 'Moliya_ishonch' }),
      hr(vx, vx + vw, vy + 13, INK, 0.35), '</g>');
    // B) koʻrsatkichlar — qutisiz, ustunlar ingichka chiziq bilan ajratilgan
    const ky = vy + 15, kh = 15, kw = vw / 5;
    const kpi = (i: number, id: string, head: string, main: string, sub: string, warn = false) => {
      const x = vx + i * kw;
      o.push(`<g id="${id}">`, i ? `<line x1="${n2(x)}" y1="${n2(ky + 1)}" x2="${n2(x)}" y2="${n2(ky + kh - 1)}" stroke="${RULE}" stroke-width="0.2"/>` : '',
        warn ? `<circle cx="${n2(x + (i ? 3 : 0.9))}" cy="${n2(ky + 3.2)}" r="0.8" fill="#c79a5b"/>` : '',
        T(x + (i ? 3 : 0) + (warn ? 2 : 0), ky + 4, fit(head, kw - 6, 2.4), 2.4, { c: MUT }),
        T(x + (i ? 3 : 0), ky + 10, main, Math.min(4.8, (kw - 6) / Math.max(6, main.length) * 2.1), { b: true }),
        T(x + (i ? 3 : 0), ky + 13.6, fit(sub, kw - 6, 2.2), 2.2, { c: MUT, m: true }), '</g>');
    };
    o.push('<g id="Moliya_korsatkichlar">');
    kpi(0, 'Moliya_tushum', tr('Tushum'), B(f.T.mid), rng(f.T), f.rev.some(r => !r.sum));
    kpi(1, 'Moliya_xarajat', tr('Xarajat'), B(f.X.mid), rng(f.X), !f.sales);
    kpi(2, 'Moliya_F0', tr('Yersiz foyda'), B(f.F0.mid), rng(f.F0), f.F0.mid < 0);
    kpi(3, 'Moliya_F', tr('Foyda (yerdan keyin)'), f.F && f.land ? B(f.F.mid) : '—', f.F && f.land ? rng(f.F) : tr(f.land === 0 ? 'yer toʻlovi hisobga olinmagan' : 'yer toʻlovi kiritilmagan'), !f.F || !f.land || f.F.mid < 0);
    kpi(4, 'Moliya_marja', tr('Foyda ÷ tushum'), pc(f.mRev), `${tr(f.land ? 'Foyda ÷ (xarajat + yer)' : 'Foyda ÷ xarajat')}: ${pc(f.mCost)}`, (f.mRev ?? 0) < 0);
    o.push('</g>', hr(vx, vx + vw, ky + kh + 1));
    // C) chapda — gorizontal sharshara (foyda koʻprigi), oʻngda — tushum tarkibi va koʻrsatkichlar
    const my = ky + kh + 6, lw = vw * 0.56;
    const FA = fallSvg(f, tr, vx, my, lw, 'Moliya_sharshara'), fallEnd = FA.end;
    o.push(FA.svg);
    // oʻng ustun: tushum tarkibi (booktabs) va koʻrsatkichlar
    const rx = vx + lw + 10, rw = vw - lw - 10, cQ = rx + rw * 0.56, cS = rx + rw, fs = 2.45, rr = 5;
    o.push('<g id="Moliya_jadvali">', T(rx, my, tr('Tushum tarkibi'), 3, { b: true }));
    let y = my + 3;
    o.push(hr(rx, cS, y, INK, 0.3), T(rx, y + 3.6, tr('Tushum turi'), 2.2, { c: MUT }), T(cQ, y + 3.6, tr('Hajm'), 2.2, { a: 'end', c: MUT }), T(cS, y + 3.6, `${sumLabel(c, tr)} · ${tr('oʻrta')}`, 2.2, { a: 'end', c: MUT }), hr(rx, cS, y + 5));
    y += 5;
    for (const r of f.rev) {
      const sub = `${r.p ? (r.p.lo === r.p.hi ? priceC(r.p.lo, c) : `${priceC(r.p.lo, c)}–${priceC(r.p.hi, c)}`) : tr('narx yoʻq')} ${uCur(c, tr)} · ${r.t}${r.k === 'park' ? ` · ${parkNote(f, tr)}` : ''}`;
      o.push(`<g data-rev="${r.k}">`, T(rx, y + rr * 0.68, fit(tr(r.n), rw * 0.4, fs), fs), T(cQ, y + rr * 0.68, `${sp(r.q, 0)} ${tr(r.u)}`, fs, { a: 'end', m: true }),
        T(cS, y + rr * 0.68, r.sum ? mln(r.sum.mid) : '—', fs, { a: 'end', m: true }),
        T(rx, y + rr * 0.68 + 2.6, fit(sub, rw, 1.9), 1.9, { c: MUT, m: true }), '</g>');
      y += rr + 2.6;
    }
    // 06.12 (B2): turargoh tushumi butun tushumning 15 % idan oshsa — ogohlantirish (sotilish ulushiga bogʻliq)
    if (f.park.warn) { o.push(T(rx, y + 1.8, fit(tf2(tr('Turargoh tushumi — tushumning ${a} % i: natija sotilish ulushiga bogʻliq'), { a: sp((f.park.share ?? 0) * 100, 0) }), rw, 2), 2, { c: '#9a5b12', id: 'Moliya_turargoh' })); y += 3.2; }
    o.push(hr(rx, cS, y, INK, 0.3));
    y += 6;
    const kv = (id: string, k: string, v: string, sub = '') => { o.push(`<g id="${id}">`, T(rx, y, fit(k, rw * 0.62, fs), fs), T(cS, y, v, fs, { a: 'end', m: true, b: true }), sub ? T(rx, y + 2.8, sub, 1.9, { c: MUT }) : '', hr(rx, cS, y + (sub ? 4.4 : 2), RULE, 0.15), '</g>'); y += sub ? 7.6 : 5.4; };
    kv('Moliya_zararsizlik', tr('Zararsizlik narxi'), f.breakEven ? perM2C(f.breakEven.mid, c, tr) : '—', f.breakEven ? `${priceC(f.breakEven.lo, c)}–${priceC(f.breakEven.hi, c)} ${uCur(c, tr)}/m²` : '');
    kv('Moliya_maxYer', tr('Yerga toʻlash mumkin boʻlgan eng yuqori narx'), f.maxLand ? B(f.maxLand.mid) : '—', f.target != null ? `${tr('Maqsad marja (foyda ÷ tushum), %')}: ${sp(f.target, 1)}${f.targetSample ? ` (${tr('namuna')})` : ''}` : tr('maqsad marja kiritilmagan'));
    kv('Moliya_soliq', `${tr('Foyda soligʻi')}, %`, sp(f.tax, 0));
    o.push('</g>');
    // D) 4c: yillik pul oqimi — toʻliq kenglikda, pastda
    const fl = f.flow;
    const cy = Math.max(fallEnd + 9, y + 3);
    if (fl && fl.years.length && cy < vy + vh - 24) {
      const ch = Math.min(64, vy + vh - cy), cw = vw * 0.7, kx = vx + cw + 10, kw2 = vw - cw - 10;
      o.push('<g id="Moliya_oqim">', hr(vx, vx + vw, cy - 3, INK, 0.3), T(vx, cy + 1, tr('Yillik pul oqimi'), 3, { b: true }), T(vx + cw, cy + 1, uMln(c, tr), 2.3, { a: 'end', c: MUT }));
      const top = cy + 5, H = ch - 14, ys = fl.years, vals = ys.flatMap(r => [r.net, r.cum, 0]);
      // «yumaloq» tayanch qiymatlar: qadam 1 · 2 · 2,5 · 5 × 10ⁿ
      const raw0 = (Math.max(1, ...vals) - Math.min(0, ...vals)) / 4, p10 = 10 ** Math.floor(Math.log10(raw0)), stp = [1, 2, 2.5, 5, 10].map(q => q * p10).find(q => q >= raw0)!;
      const vmx = Math.ceil(Math.max(1, ...vals) / stp) * stp, vmn = Math.floor(Math.min(0, ...vals) / stp) * stp, Y = (v: number) => top + (vmx - v) / (vmx - vmn) * H, ax = vx + 12, aw = cw - 12, bwd = aw / ys.length;
      // tayanch chiziqlar (4 ta) — yorliqlari chapda
      for (let v = vmn; v <= vmx + stp / 2; v += stp) { o.push(hr(ax, vx + cw, Y(v), GRID, 0.15), T(ax - 1.5, Y(v) + 0.8, Math.abs(v) < stp / 1e3 ? "0" : mln(v), 2, { a: 'end', c: MUT, m: true })); }
      o.push(hr(ax, vx + cw, Y(0), MUT, 0.25));
      ys.forEach((r, i) => { const x = ax + i * bwd + bwd * 0.22; o.push(`<rect data-flow="${r.y}" x="${n2(x)}" y="${n2(Math.min(Y(0), Y(r.net)))}" width="${n2(bwd * 0.56)}" height="${n2(Math.max(0.3, Math.abs(Y(0) - Y(r.net))))}" fill="${r.net < 0 ? OUT : IN}"/>`, T(x + bwd * 0.28, top + H + 3.6, `${r.y}`, 2.2, { a: 'middle', c: MUT, m: true })); });
      const pts = ys.map((r, i) => [ax + i * bwd + bwd / 2, Y(r.cum)] as const);
      o.push(`<polyline fill="none" stroke="${TOT}" stroke-width="0.4" points="${pts.map(p => `${n2(p[0])},${n2(p[1])}`).join(' ')}"/>`, ...pts.map(p => `<circle cx="${n2(p[0])}" cy="${n2(p[1])}" r="0.75" fill="#fff" stroke="${TOT}" stroke-width="0.3"/>`));
      if (fl.peak > 0) { const p = pts[fl.peakYear - 1]; if (p) { const lx = p[0] + bwd * 0.5; o.push(`<line x1="${n2(p[0] + 0.8)}" y1="${n2(p[1])}" x2="${n2(lx)}" y2="${n2(p[1])}" stroke="${MUT}" stroke-width="0.15"/>`, T(lx + 0.8, p[1] + 0.8, `${tr('Eng katta mablagʻ ehtiyoji')}: ${mln(-fl.peak)}`, 2.1, { c: INK })); } }
      o.push(T(ax, top + H + 7.6, `${tr('yil')} · ${tr('ustun — yillik oqim, chiziq — jamgʻarma')}`, 2, { c: MUT }));
      let qy = top + 1;
      const kl = (id: string, k: string, v: string, quiet = false) => { o.push(`<g id="${id}">`, T(kx, qy, fit(k, kw2, 2.3), 2.3, { c: MUT }), T(kx, qy + 4.6, v, quiet ? 2.6 : 3.8, { b: !quiet, c: quiet ? MUT : INK }), hr(kx, kx + kw2, qy + 6.8, RULE, 0.15), '</g>'); qy += 10.5; };
      kl('Moliya_ehtiyoj', tr('Eng katta mablagʻ ehtiyoji'), fl.peak > 0 ? `${B(fl.peak)} · ${fl.peakYear}-${tr('yil')}` : '—');
      kl('Moliya_qoplash', tr('Qoplash yili'), fl.payback == null ? tr('muddat ichida qoplanmaydi') : `${fl.payback}-${tr('yil')}`, fl.payback == null);
      kl('Moliya_foiz', tr('Moliyalash (kredit foizi)'), fl.rateMissing ? tr('stavka kiritilmagan') : fl.debt > 0 ? B(fl.interest) : tr('qarz ulushi 0'), fl.rateMissing || !(fl.debt > 0));
      kl('Moliya_foydaM', tr('Moliyalashdan keyingi foyda'), B(fl.profit));
      o.push(T(kx, qy, fit(`${fl.stages.length} ${tr('navbat')}${fl.auto ? ` (${tr('taklif')})` : ''} · ${tr('qurilish')} ${fl.build} ${tr('yil')} · ${tr('sotuv')} ${fl.escrow ? tr('eskrou') : `${fl.sell} ${tr('yil')}`}`, kw2, 2.1), 2.1, { c: MUT }));   // 06.12 (B4): taklif navbatlari
      if (fl.stages.length > 1) { qy += 3.2; fl.stages.forEach(g => { o.push(T(kx, qy, fit(`${tf2(tr('${n}-navbat'), { n: g.st })}: ${sp(g.share * 100, 0)} % · ${tf2(tr('${n}-yildan'), { n: g.start + 1 })}`, kw2, 2), 2, { c: MUT, m: true })); qy += 2.8; }); }
      o.push('</g>');
    }
    return o.join('');
  };
  return { label: 'M —', name, body: inset(body), side: feasSide(f, tr) };
}

/** Excel «Moliya» varagʻi: tushum qatorlari va koʻrsatkichlar (soʻm, $) */
export function feasXlsxRows(f: Feas, rate: number, tr: (s: string) => string = s => s): { rows: (string | number)[][]; bold: number[] } {
  // 10.12 (X7): xorijda asosiy ustunlar dollarda (sent bilan), qoʻshimcha ustun — soʻmda
  const c = f.cur, U = uCur(c, tr), U2 = c ? tr('soʻm') : '$', NP = tr(c ? 'Narx, $' : 'Narx, soʻm');
  const r1 = (v: number) => (c ? Math.round(v / c * 100) / 100 : Math.round(v)), usd = (v: number) => (c ? Math.round(v) : Math.round(v / rate));
  const rows: (string | number)[][] = [[tr('Koʻrsatkich'), tr('Birlik'), tr('Hajm'), `${NP} · ${tr('past')}`, `${NP} · ${tr('yuqori')}`, `${tr('Summa')}, ${U} · ${tr('past')}`, `${tr('Summa')}, ${U} · ${tr('oʻrta')}`, `${tr('Summa')}, ${U} · ${tr('yuqori')}`, `${tr('Summa')}, ${U2} · ${tr('oʻrta')}`, tr('Belgi'), tr('Manba')]];
  const bold = [0];
  for (const r of f.rev) rows.push([tr(r.n), tr(r.u), Math.round(r.q), r.p ? r1(r.p.lo) : '—', r.p ? r1(r.p.hi) : '—', r.sum ? r1(r.sum.lo) : '—', r.sum ? r1(r.sum.mid) : '—', r.sum ? r1(r.sum.hi) : '—', r.sum ? usd(r.sum.mid) : '—', r.t, r.k === 'park' ? `${parkNote(f, tr)}. ${r.src}` : r.src]);
  if (f.park.warn) rows.push([tf2(tr('Turargoh tushumi — tushumning ${a} % i: natija sotilish ulushiga bogʻliq'), { a: Math.round((f.park.share ?? 0) * 100) })]);
  const tri = (n: string, t: Tri | null, b = false) => { if (b) bold.push(rows.length); rows.push([tr(n), U, '', '', '', t ? r1(t.lo) : '—', t ? r1(t.mid) : '—', t ? r1(t.hi) : '—', t ? usd(t.mid) : '—']); };
  tri('Tushum', f.T, true); tri('Smeta (investor ulushi)', f.cost); tri(f.salesSample ? 'Sotuv va reklama (namuna)' : 'Sotuv va reklama', f.sales); tri('Xarajat', f.X, true);
  if (f.vat?.on) tri('QQS (sotuvdan)', f.vat.sum);   // 11.12: sotuvdagi QQS
  tri('Yersiz foyda', f.F0, true);
  // 08.12 (B3): yer — sukut boʻlsa maydon (m²), 1 m² narxi (boshlangʻich … yakuniy oʻrtacha) va P; kiritilgan — F
  const lb = f.landSample ? f.landBook : null;
  rows.push([tr('Yer toʻlovi'), lb ? 'm²' : U, lb ? Math.round(lb.m2) : '', lb ? r1(lb.loM2) : '', lb ? r1(lb.perM2) : '', lb ? r1(lb.lo) : '', f.land != null ? (c ? r1(f.land) : f.land) : '—', lb ? r1(f.land!) : '', f.land != null ? usd(f.land) : '—', lb ? 'P' : f.land != null ? 'F' : '']);
  tri('Foyda (yerdan keyin)', f.F, true); tri('Sof foyda', f.net);
  rows.push([`${tr('Foyda ÷ tushum')}, %`, '', f.mRev == null ? '—' : Math.round(f.mRev * 1000) / 10], [`${tr(f.land ? 'Foyda ÷ (xarajat + yer)' : 'Foyda ÷ xarajat')}, %`, '', f.mCost == null ? '—' : Math.round(f.mCost * 1000) / 10]);
  rows.push([tr('Zararsizlik narxi'), `${U} / m²`, '', '', '', f.breakEven ? r1(f.breakEven.lo) : '—', f.breakEven ? r1(f.breakEven.mid) : '—', f.breakEven ? r1(f.breakEven.hi) : '—', f.breakEven ? usd(f.breakEven.mid) : '—']);
  tri('Yerga toʻlash mumkin boʻlgan eng yuqori narx', f.maxLand);
  rows.push([`${tr('Foyda soligʻi')}, %`, '', f.tax]);
  const fl = (f as Feas & { flow?: Flow }).flow;
  if (fl) {
    rows.push([]); bold.push(rows.length); rows.push([tr('Yillik pul oqimi'), tr('yil'), `${tr('Xarajat')}, ${U}`, `${tr('Tushum')}, ${U}`, `${tr('Moliyalash (kredit foizi)')}, ${U}`, `${tr('Yillik oqim')}, ${U}`, `${tr('Jamgʻarma')}, ${U}`]);
    for (const r of fl.years) rows.push(['', r.y, r1(r.cost), r1(r.rev), r1(r.interest), r1(r.net), r1(r.cum)]);
    rows.push([tr('Eng katta mablagʻ ehtiyoji'), U, '', '', '', '', r1(fl.peak), '', usd(fl.peak)], [tr('Qoplash yili'), tr('yil'), fl.payback ?? '—'], [tr('Moliyalashdan keyingi foyda'), U, '', '', '', '', r1(fl.profit), '', usd(fl.profit)]);
    // 06.12 (B4): navbatlar — ulush va boshlanish yili (taklif boʻlsa — belgilanadi)
    rows.push([`${tr('Qurilish navbatlari')}${fl.auto ? ` (${tr('taklif')})` : ''}`, tr('navbat'), `${tr('Umumiy maydon (GFA), m²')}, %`, tr('Boshlanish yili')]);
    for (const g of fl.stages) rows.push(['', g.st, Math.round(g.share * 1000) / 10, g.start + 1]);
  }
  // 06.12 (B8): ishonch qatori
  const TR = feasTrust(f as Feas & { flow?: Flow });
  rows.push([]); bold.push(rows.length); rows.push([tr(LEVEL[TR.level]), `${TR.ok}/${TR.items.length} ${tr('tayanch manbali')}`]);
  for (const x of TR.items) rows.push([`${x.ok ? '✓' : '○'} ${trustText(x, tr)}`]);
  if (!f.complete) rows.push([tr('Toʻliq emas: narxi yoki foizi kiritilmagan qator bor — summaga kirmagan.')]);
  rows.push([tr('Konsepsiya bosqichidagi baho; smeta va baholash hujjati emas. Diskontlash (NPV, IRR) qilinmagan.')]);
  return { rows, bold };
}
