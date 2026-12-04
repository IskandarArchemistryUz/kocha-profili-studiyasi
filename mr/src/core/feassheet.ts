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
import { sp, mln } from './costsheet';

const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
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

/** Sharshara qadamlari (oʻrta qiymat): + tushum, − xarajatlar, = oraliq natijalar */
export interface FallStep { k: string; n: string; v: number; kind: 'add' | 'sub' | 'sum' }
export function feasFall(f: Feas): FallStep[] {
  const s: FallStep[] = [{ k: 'T', n: 'Tushum', v: f.T.mid, kind: 'add' }, { k: 'cost', n: 'Smeta (investor ulushi)', v: f.cost.mid, kind: 'sub' }];
  if (f.sales) s.push({ k: 'sales', n: 'Sotuv va reklama', v: f.sales.mid, kind: 'sub' });
  s.push({ k: 'F0', n: 'Yersiz foyda', v: f.F0.mid, kind: 'sum' });
  if (f.F) s.push({ k: 'land', n: 'Yer toʻlovi', v: f.land ?? 0, kind: 'sub' }, { k: 'F', n: 'Foyda (yerdan keyin)', v: f.F.mid, kind: 'sum' });
  if (f.net) { const b = (f.F ?? f.F0).mid; if (b > 0) s.push({ k: 'tax', n: 'Foyda soligʻi', v: b - f.net.mid, kind: 'sub' }); s.push({ k: 'net', n: 'Sof foyda', v: f.net.mid, kind: 'sum' }); }
  return s;
}

export function feasSheet(inp: FeasSheetIn, tr: (s: string) => string): SheetInner {
  const name = 'Moliyaviy natija';
  const msg = (t: string): SheetInner => ({ label: 'M —', name, body: (vx, vy, vw, vh) => `<text id="Moliya_izoh" x="${n2(vx + vw / 2)}" y="${n2(vy + vh / 2)}" font-size="5" text-anchor="middle" fill="#6b6965">${esc(tr(t))}</text>` });
  if (!inp) return msg('Hisoblanadigan hajm yoʻq: avval bino yoki koʻcha joylang.');
  if ('err' in inp) return msg(inp.err);
  const f = inp, INK = '#1d1d1b', MUT = '#6b6965';
  const rng = (t: Tri) => `${big(t.lo, tr)} – ${big(t.hi, tr)}`;
  const body = (vx: number, vy: number, vw: number, vh: number): string => {
    const o: string[] = [];
    const kh = Math.min(20, vh * 0.12), gap = 3, kw = (vw - 4 * gap) / 5;
    const card = (i: number, id: string, head: string, main: string, sub: string, warn = false) => {
      const x = vx + i * (kw + gap), fsM = Math.min(kh * 0.34, kw / Math.max(6, main.length) * 1.75);
      o.push(`<g id="${id}"><rect x="${n2(x)}" y="${n2(vy)}" width="${n2(kw)}" height="${n2(kh)}" fill="${warn ? '#fbf1e3' : '#f4f3f0'}" stroke="${warn ? '#c79a5b' : '#d8d6d0'}" stroke-width="0.2"/>`,
        `<text x="${n2(x + 2.5)}" y="${n2(vy + kh * 0.24)}" font-size="${n2(Math.min(2.7, kh * 0.15))}" fill="${MUT}">${esc(fit(head, kw - 5, 2.7))}</text>`,
        `<text x="${n2(x + 2.5)}" y="${n2(vy + kh * 0.62)}" font-size="${n2(fsM)}" font-weight="700" fill="${INK}">${esc(main)}</text>`,
        `<text x="${n2(x + 2.5)}" y="${n2(vy + kh * 0.88)}" font-size="${n2(Math.min(2.5, kh * 0.14))}" fill="${MUT}">${esc(fit(sub, kw - 5, 2.5))}</text></g>`);
    };
    o.push('<g id="Moliya_korsatkichlar">');
    card(0, 'Moliya_tushum', tr('Tushum'), big(f.T.mid, tr), rng(f.T), f.rev.some(r => !r.sum));
    card(1, 'Moliya_xarajat', tr('Xarajat'), big(f.X.mid, tr), rng(f.X), !f.sales);
    card(2, 'Moliya_F0', tr('Yersiz foyda'), big(f.F0.mid, tr), rng(f.F0), f.F0.mid < 0);
    card(3, 'Moliya_F', tr('Foyda (yerdan keyin)'), f.F ? big(f.F.mid, tr) : '—', f.F ? rng(f.F) : tr('yer toʻlovi kiritilmagan'), !f.F || f.F.mid < 0);
    card(4, 'Moliya_marja', `${tr('Foyda ÷ tushum')} · ${tr('Foyda ÷ xarajat')}`, pc(f.mRev), `${tr('Foyda ÷ xarajat')}: ${pc(f.mCost)}`, (f.mRev ?? 0) < 0);
    o.push('</g>');
    // 2) sharshara
    const steps = feasFall(f), fy = vy + kh + 6, fh = Math.min(vh * 0.42, 70), lab = 12;
    const vals: number[] = []; let run = 0;
    for (const s of steps) { if (s.kind === 'add') { vals.push(run, run + s.v); run += s.v; } else if (s.kind === 'sub') { vals.push(run, run - s.v); run -= s.v; } else { vals.push(0, s.v); run = s.v; } }
    const max = Math.max(1, ...vals), min = Math.min(0, ...vals), H = fh - lab - 4, sc = (v: number) => fy + 4 + (max - v) / (max - min) * H;
    const bw = vw / steps.length;
    o.push(`<g id="Moliya_sharshara"><text x="${n2(vx)}" y="${n2(fy)}" font-size="2.8" font-weight="700" fill="${INK}">${esc(tr('Tushumdan foydagacha'))} · ${esc(tr('mln soʻm'))}</text>`,
      `<line x1="${n2(vx)}" y1="${n2(sc(0))}" x2="${n2(vx + vw)}" y2="${n2(sc(0))}" stroke="${MUT}" stroke-width="0.2"/>`);
    run = 0;
    steps.forEach((s, i) => {
      const a = s.kind === 'sum' ? 0 : run, b = s.kind === 'add' ? run + s.v : s.kind === 'sub' ? run - s.v : s.v;
      run = s.kind === 'sum' ? s.v : b;
      const col = s.kind === 'add' ? '#7fa66a' : s.kind === 'sub' ? '#b9776f' : s.v < 0 ? '#9b5f5a' : '#5b8fc7';
      const x = vx + i * bw + bw * 0.15, y = Math.min(sc(a), sc(b)), h = Math.max(0.3, Math.abs(sc(a) - sc(b)));
      o.push(`<rect data-fall="${s.k}" x="${n2(x)}" y="${n2(y)}" width="${n2(bw * 0.7)}" height="${n2(h)}" fill="${col}"/>`,
        `<text x="${n2(x + bw * 0.35)}" y="${n2(y - 1)}" font-size="2.3" text-anchor="middle" fill="${INK}">${esc((s.kind === 'sub' ? '−' : '') + mln(s.v))}</text>`,
        ...wrap(tr(s.n), bw * 0.9, 2.2).slice(0, 3).map((t, j) => `<text x="${n2(x + bw * 0.35)}" y="${n2(fy + fh - lab + 3 + j * 3)}" font-size="2.2" text-anchor="middle" fill="${MUT}">${esc(t)}</text>`));
    });
    o.push('</g>');
    // 3) tushum jadvali va koʻrsatkichlar
    const ty = fy + fh + 6, fs = 2.7, rh = 5;
    const C = [0.42, 0.13, 0.25, 0.14, 0.06].map(c => c * vw), X = C.reduce<number[]>((a, w) => [...a, a[a.length - 1] + w], [vx]);
    const t = (x: number, y: number, s: string, a: 'start' | 'end' = 'start', b = false, col = INK) => `<text x="${n2(x)}" y="${n2(y)}" font-size="${fs}"${a === 'end' ? ' text-anchor="end"' : ''}${b ? ' font-weight="700"' : ''} fill="${col}">${esc(s)}</text>`;
    o.push('<g id="Moliya_jadvali">', `<rect x="${n2(vx)}" y="${n2(ty)}" width="${n2(vw)}" height="${rh}" fill="${INK}"/>`,
      t(X[0] + 2, ty + rh * 0.68, tr('Tushum turi'), 'start', true, '#fff'), t(X[2] - 1.5, ty + rh * 0.68, tr('Hajm'), 'end', true, '#fff'), t(X[3] - 1.5, ty + rh * 0.68, tr('Narx, soʻm'), 'end', true, '#fff'), t(X[4] - 1.5, ty + rh * 0.68, `${tr('Summa, mln soʻm')} · ${tr('oʻrta')}`, 'end', true, '#fff'), t(X[5] - 1, ty + rh * 0.68, tr('Belgi'), 'end', true, '#fff'));
    let y = ty + rh;
    for (const r of f.rev) {
      o.push(`<g data-rev="${r.k}">`, t(X[0] + 2, y + rh * 0.68, fit(tr(r.n), C[0] - 4, fs)), t(X[2] - 1.5, y + rh * 0.68, `${sp(r.q, 0)} ${tr(r.u)}`, 'end'),
        t(X[3] - 1.5, y + rh * 0.68, r.p ? (r.p.lo === r.p.hi ? sp(r.p.lo) : `${sp(r.p.lo)}–${sp(r.p.hi)}`) : '—', 'end'), t(X[4] - 1.5, y + rh * 0.68, r.sum ? mln(r.sum.mid) : '—', 'end'), t(X[5] - 1, y + rh * 0.68, r.t, 'end', false, MUT),
        `<line x1="${n2(vx)}" y1="${n2(y + rh)}" x2="${n2(vx + vw)}" y2="${n2(y + rh)}" stroke="#d8d6d0" stroke-width="0.15"/></g>`);
      y += rh;
    }
    const kv = (id: string, k: string, v: string) => { o.push(`<g id="${id}">`, t(X[0] + 2, y + rh * 0.68, k, 'start', true), t(X[4] - 1.5, y + rh * 0.68, v, 'end', true), '</g>'); y += rh; };
    y += 2;
    kv('Moliya_zararsizlik', `${tr('Zararsizlik narxi')}, ${tr('soʻm')} / m²`, f.breakEven ? `${sp(f.breakEven.lo)}–${sp(f.breakEven.hi)}` : '—');
    kv('Moliya_maxYer', f.target != null ? `${tr('Yerga toʻlash mumkin boʻlgan eng yuqori narx')} (${sp(f.target, 1)} %)` : tr('Yerga toʻlash mumkin boʻlgan eng yuqori narx'), f.maxLand ? `${big(f.maxLand.mid, tr)}` : tr('maqsad marja kiritilmagan'));
    kv('Moliya_soliq', `${tr('Foyda soligʻi')}, %`, sp(f.tax, 0));
    o.push('</g>');
    // 4) 4c: navbatlar boʻyicha yillik pul oqimi
    const fl = f.flow;
    if (fl && fl.years.length) {
      const cy = y + 6, ch = Math.min(62, Math.max(30, vy + vh - cy - 2)), half = vw * 0.55;
      o.push('<g id="Moliya_oqim">', `<text x="${n2(vx)}" y="${n2(cy)}" font-size="2.8" font-weight="700" fill="${INK}">${esc(tr('Yillik pul oqimi'))} · ${esc(tr('mln soʻm'))}</text>`);
      const top = cy + 4, H = ch - 14, ys = fl.years, vals = ys.flatMap(r => [r.net, r.cum, 0]);
      const mx = Math.max(1, ...vals), mn = Math.min(0, ...vals), Y = (v: number) => top + (mx - v) / (mx - mn) * H, bw = half / ys.length;
      o.push(`<line x1="${n2(vx)}" y1="${n2(Y(0))}" x2="${n2(vx + half)}" y2="${n2(Y(0))}" stroke="${MUT}" stroke-width="0.2"/>`);
      ys.forEach((r, i) => { const x = vx + i * bw + bw * 0.2; o.push(`<rect data-flow="${r.y}" x="${n2(x)}" y="${n2(Math.min(Y(0), Y(r.net)))}" width="${n2(bw * 0.6)}" height="${n2(Math.max(0.3, Math.abs(Y(0) - Y(r.net))))}" fill="${r.net < 0 ? '#b9776f' : '#7fa66a'}"/>`, `<text x="${n2(x + bw * 0.3)}" y="${n2(top + H + 4)}" font-size="2.2" text-anchor="middle" fill="${MUT}">${r.y}</text>`); });
      o.push(`<polyline fill="none" stroke="#1d1d1b" stroke-width="0.35" points="${ys.map((r, i) => `${n2(vx + i * bw + bw / 2)},${n2(Y(r.cum))}`).join(' ')}"/>`);
      o.push(`<text x="${n2(vx)}" y="${n2(top + H + 8)}" font-size="2.2" fill="${MUT}">${esc(`${tr('yil')} · ${tr('ustun — yillik oqim, chiziq — jamgʻarma')}`)}</text>`);
      // oʻngda: koʻrsatkichlar
      const kx = vx + half + 8, kw2 = vw - half - 8; let ky = top + 2;
      const kl = (id: string, k: string, v: string) => { o.push(`<g id="${id}">`, `<text x="${n2(kx)}" y="${n2(ky)}" font-size="2.5" fill="${MUT}">${esc(fit(k, kw2, 2.5))}</text>`, `<text x="${n2(kx)}" y="${n2(ky + 4.2)}" font-size="3.4" font-weight="700" fill="${INK}">${esc(v)}</text>`, '</g>'); ky += 9.5; };
      kl('Moliya_ehtiyoj', tr('Eng katta mablagʻ ehtiyoji'), fl.peak > 0 ? `${big(fl.peak, tr)} · ${fl.peakYear}-${tr('yil')}` : '—');
      kl('Moliya_qoplash', tr('Qoplash yili'), fl.payback == null ? tr('muddat ichida qoplanmaydi') : `${fl.payback}-${tr('yil')}`);
      kl('Moliya_foiz', tr('Moliyalash (kredit foizi)'), fl.rateMissing ? tr('stavka kiritilmagan') : fl.debt > 0 ? big(fl.interest, tr) : tr('qarz ulushi 0'));
      kl('Moliya_foydaM', tr('Moliyalashdan keyingi foyda'), big(fl.profit, tr));
      o.push(`<text x="${n2(kx)}" y="${n2(ky)}" font-size="2.2" fill="${MUT}">${esc(fit(`${fl.stages.length} ${tr('navbat')} · ${tr('qurilish')} ${fl.build} ${tr('yil')} · ${tr('sotuv')} ${fl.escrow ? tr('eskrou') : `${fl.sell} ${tr('yil')}`}`, kw2, 2.2))}</text>`);
      o.push('</g>');
    }
    return o.join('');
  };
  const side = (x: number, y: number, w: number, yMax: number): string => {
    const o: string[] = []; let yy = y + 3;
    const head = (s: string) => { o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="2.8" font-weight="700" fill="${INK}">${esc(s)}</text>`); yy += 4.4; };
    const line = (s: string, fs = 2.4, col = INK) => { for (const q of wrap(s, w, fs)) { if (yy > yMax) return; o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="${fs}" fill="${col}">${esc(q)}</text>`); yy += fs * 1.45; } };
    head(tr('Usul'));
    line(tr('Yersiz foyda = tushum − xarajat (smetaning investor ulushi va sotuv xarajati).'));
    line(tr('Foyda = yersiz foyda − yer toʻlovi; sof foyda — foyda soligʻidan keyin.'));
    line(tr('Zararsizlik narxi = (xarajat + yer − boshqa tushum) ÷ turar joy maydoni.'));
    line(tr('Oraliq ehtiyotkor: past foyda — past tushum va yuqori xarajat.'));
    yy += 2; head(tr('Manba'));
    line(tr('M — manbali narx')); line(tr('P — eʼlon yoki taxmin')); line(tr('F — oʻz narxingiz'));
    yy += 2;
    if (!f.complete) line(tr('Toʻliq emas: narxi yoki foizi kiritilmagan qator bor — summaga kirmagan.'), 2.3, '#9a5b12');
    line(tr('Konsepsiya bosqichidagi baho; smeta va baholash hujjati emas. Diskontlash (NPV, IRR) qilinmagan.'), 2.2, MUT);
    return `<g id="Moliya_izohlar">${o.join('')}</g>`;
  };
  return { label: 'M —', name, body, side };
}

/** Excel «Moliya» varagʻi: tushum qatorlari va koʻrsatkichlar (soʻm, $) */
export function feasXlsxRows(f: Feas, rate: number, tr: (s: string) => string = s => s): { rows: (string | number)[][]; bold: number[] } {
  const r1 = (v: number) => Math.round(v), usd = (v: number) => Math.round(v / rate);
  const rows: (string | number)[][] = [[tr('Koʻrsatkich'), tr('Birlik'), tr('Hajm'), `${tr('Narx, soʻm')} · ${tr('past')}`, `${tr('Narx, soʻm')} · ${tr('yuqori')}`, `${tr('Summa')}, ${tr('soʻm')} · ${tr('past')}`, `${tr('Summa')}, ${tr('soʻm')} · ${tr('oʻrta')}`, `${tr('Summa')}, ${tr('soʻm')} · ${tr('yuqori')}`, `${tr('Summa')}, $ · ${tr('oʻrta')}`, tr('Belgi'), tr('Manba')]];
  const bold = [0];
  for (const r of f.rev) rows.push([tr(r.n), tr(r.u), Math.round(r.q), r.p ? r1(r.p.lo) : '—', r.p ? r1(r.p.hi) : '—', r.sum ? r1(r.sum.lo) : '—', r.sum ? r1(r.sum.mid) : '—', r.sum ? r1(r.sum.hi) : '—', r.sum ? usd(r.sum.mid) : '—', r.t, r.src]);
  const tri = (n: string, t: Tri | null, b = false) => { if (b) bold.push(rows.length); rows.push([tr(n), tr('soʻm'), '', '', '', t ? r1(t.lo) : '—', t ? r1(t.mid) : '—', t ? r1(t.hi) : '—', t ? usd(t.mid) : '—']); };
  tri('Tushum', f.T, true); tri('Smeta (investor ulushi)', f.cost); tri('Sotuv va reklama', f.sales); tri('Xarajat', f.X, true);
  tri('Yersiz foyda', f.F0, true);
  rows.push([tr('Yer toʻlovi'), tr('soʻm'), '', '', '', '', f.land ?? '—']);
  tri('Foyda (yerdan keyin)', f.F, true); tri('Sof foyda', f.net);
  rows.push([`${tr('Foyda ÷ tushum')}, %`, '', f.mRev == null ? '—' : Math.round(f.mRev * 1000) / 10], [`${tr('Foyda ÷ xarajat')}, %`, '', f.mCost == null ? '—' : Math.round(f.mCost * 1000) / 10]);
  rows.push([tr('Zararsizlik narxi'), `${tr('soʻm')} / m²`, '', '', '', f.breakEven ? r1(f.breakEven.lo) : '—', f.breakEven ? r1(f.breakEven.mid) : '—', f.breakEven ? r1(f.breakEven.hi) : '—', f.breakEven ? usd(f.breakEven.mid) : '—']);
  tri('Yerga toʻlash mumkin boʻlgan eng yuqori narx', f.maxLand);
  rows.push([`${tr('Foyda soligʻi')}, %`, '', f.tax]);
  const fl = (f as Feas & { flow?: Flow }).flow;
  if (fl) {
    rows.push([]); bold.push(rows.length); rows.push([tr('Yillik pul oqimi'), tr('yil'), `${tr('Xarajat')}, ${tr('soʻm')}`, `${tr('Tushum')}, ${tr('soʻm')}`, `${tr('Moliyalash (kredit foizi)')}, ${tr('soʻm')}`, `${tr('Yillik oqim')}, ${tr('soʻm')}`, `${tr('Jamgʻarma')}, ${tr('soʻm')}`]);
    for (const r of fl.years) rows.push(['', r.y, r1(r.cost), r1(r.rev), r1(r.interest), r1(r.net), r1(r.cum)]);
    rows.push([tr('Eng katta mablagʻ ehtiyoji'), tr('soʻm'), '', '', '', '', r1(fl.peak), '', usd(fl.peak)], [tr('Qoplash yili'), tr('yil'), fl.payback ?? '—'], [tr('Moliyalashdan keyingi foyda'), tr('soʻm'), '', '', '', '', r1(fl.profit), '', usd(fl.profit)]);
  }
  if (!f.complete) rows.push([tr('Toʻliq emas: narxi yoki foizi kiritilmagan qator bor — summaga kirmagan.')]);
  rows.push([tr('Konsepsiya bosqichidagi baho; smeta va baholash hujjati emas. Diskontlash (NPV, IRR) qilinmagan.')]);
  return { rows, bold };
}
