/**
 * «Sezgirlik tahlili» varagʻi — 4d (04.12.2026). Hisob — `core/sensitivity.ts`; uslub — «Moliyaviy natija» bilan bir xil (IBCS / FT):
 *  sarlavha xabar beradi, tornado diagramma (omil foydani qancha oʻzgartiradi), narx × qurilish narxi jadvali (foyda ÷ tushum), chegaralar.
 */
import type { SheetInner } from './sheet';
import type { Sens } from './sensitivity';
import { sp, inset, bigUsd, mlnC, uMln, uCur } from './costsheet';

const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fit = (s: string, w: number, fs: number): string => { const n = Math.max(4, Math.floor(w / (fs * 0.5))); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const wrap = (s: string, w: number, fs: number): string[] => { const n = Math.max(8, Math.floor(w / (fs * 0.5))), out: string[] = []; let cur = ''; for (const word of s.split(/\s+/)) { if (cur && (cur + ' ' + word).length > n) { out.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word; } if (cur) out.push(cur); return out; };
const big = (v: number, tr: (s: string) => string): string => { const a = Math.abs(v); return a >= 1e9 ? `${sp(v / 1e9, a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)} ${tr('mlrd soʻm')}` : a >= 1e6 ? `${sp(v / 1e6, a >= 1e8 ? 0 : 1)} ${tr('mln soʻm')}` : `${sp(v / 1e3, 0)} ${tr('ming soʻm')}`; };

export type SensSheetIn = Sens | { err: string } | null;
const IN = '#2a78b5', OUT = '#d0692e', INK = '#1d1d1b', MUT = '#6b6965', RULE = '#d8d6d0', MONO = 'font-family="IBM Plex Mono, Menlo, monospace"';

/** jadval katagi foni: manfiy — toʻq sariq, musbat — koʻk, kuchi |m| ga qarab (0 atrofida — kulrang) */
export function cellFill(m: number | null): string {
  if (m == null) return '#f4f3f0';
  const a = Math.min(1, Math.abs(m) / 0.3), mix = (h: string) => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), g = 0xef; return '#' + c.map(v => Math.round(g + (v - g) * a * 0.55).toString(16).padStart(2, '0')).join(''); };
  return Math.abs(m) < 0.005 ? '#efefef' : mix(m < 0 ? OUT : IN);
}

export function sensSheet(inp: SensSheetIn, tr: (s: string) => string): SheetInner {
  const name = 'Sezgirlik tahlili';
  const msg = (t: string): SheetInner => ({ label: 'M —', name, body: (vx, vy, vw, vh) => `<text id="Sezgir_izoh" x="${n2(vx + vw / 2)}" y="${n2(vy + vh / 2)}" font-size="5" text-anchor="middle" fill="${MUT}">${esc(tr(t))}</text>` });
  if (!inp) return msg('Hisoblanadigan hajm yoʻq: avval bino yoki koʻcha joylang.');
  if ('err' in inp) return msg(inp.err);
  const S = inp, c = S.cur;
  // 10.12 (X7): xorijda dollarda
  const B = (v: number): string => (c ? bigUsd(v / c, tr) : big(v, tr)), mln = (v: number): string => mlnC(v, c);
  const T = (x: number, y: number, s: string, fs: number, q: { a?: 'start' | 'middle' | 'end'; b?: boolean; c?: string; m?: boolean } = {}) =>
    `<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(fs)}"${q.a && q.a !== 'start' ? ` text-anchor="${q.a}"` : ''}${q.b ? ' font-weight="700"' : ''}${q.m ? ` ${MONO}` : ''} fill="${q.c ?? INK}">${esc(s)}</text>`;
  const hr = (x1: number, x2: number, y: number, c = RULE, w = 0.2) => `<line x1="${n2(x1)}" y1="${n2(y)}" x2="${n2(x2)}" y2="${n2(y)}" stroke="${c}" stroke-width="${w}"/>`;
  const body = (vx: number, vy: number, vw: number, vh: number): string => {
    const o: string[] = [], p10 = S.bars.find(b => b.k === 'price');
    o.push('<g id="Sezgir_sarlavha">',
      T(vx, vy + 5.2, S.priceBreak != null ? `${tr('Foyda nolga tushadi')}: ${tr('narx')} −${sp(Math.max(0, S.priceBreak), 1)} % ${tr('yoki')} ${tr('qurilish')} +${sp(Math.max(0, S.costBreak ?? 0), 1)} %` : tr('Sezgirlik tahlili'), 5, { b: true }),
      T(vx, vy + 10, `${tr('Asos')}: ${B(S.base)}${p10 ? ` · ${tr('narx')} −10 % → ${B(p10.lo.v)}` : ''} · ${tr('soliqdan oldin, oʻrta qiymatlar')}`, 2.7, { c: MUT }),
      hr(vx, vx + vw, vy + 13, INK, 0.35), '</g>');
    // A) tornado
    const ty = vy + 20, lw = vw * 0.55, labW = lw * 0.3, bx = vx + labW + 2, bw = lw - labW - 18, rh = 9;
    const vals = S.bars.flatMap(b => [b.lo.v, b.hi.v, S.base]), mx = Math.max(...vals), mn = Math.min(...vals), pad = (mx - mn) * 0.05 || 1;
    const X = (v: number) => bx + (v - (mn - pad)) / ((mx + pad) - (mn - pad)) * bw;
    o.push('<g id="Sezgir_tornado">', T(vx, ty, tr('Omillar taʼsiri'), 3, { b: true }), T(vx + lw, ty, `${tr('Foyda')}, ${uMln(c, tr)}`, 2.3, { a: 'end', c: MUT }));
    const y0 = ty + 4;
    o.push(`<line x1="${n2(X(S.base))}" y1="${n2(y0 - 1)}" x2="${n2(X(S.base))}" y2="${n2(y0 + S.bars.length * rh + 1)}" stroke="${INK}" stroke-width="0.3"/>`, T(X(S.base), y0 + S.bars.length * rh + 4, `${tr('Asos')} ${mln(S.base)}`, 2.1, { a: 'middle', c: MUT, m: true }));
    if (mn - pad < 0 && mx + pad > 0) o.push(`<line x1="${n2(X(0))}" y1="${n2(y0 - 1)}" x2="${n2(X(0))}" y2="${n2(y0 + S.bars.length * rh + 1)}" stroke="${MUT}" stroke-width="0.2" stroke-dasharray="0.8 0.6"/>`, T(X(0), y0 - 1.8, '0', 2, { a: 'middle', c: MUT, m: true }));
    S.bars.forEach((b, i) => {
      const yy = y0 + i * rh;
      o.push(`<g data-sens="${b.k}">`, T(vx, yy + rh * 0.58, fit(tr(b.n), labW - 1, 2.5), 2.5));
      for (const [side, col] of [[b.lo, OUT], [b.hi, IN]] as const) {
        const x1 = Math.min(X(S.base), X(side.v)), w = Math.max(0.3, Math.abs(X(side.v) - X(S.base))), left = side.v < S.base;
        o.push(`<rect x="${n2(x1)}" y="${n2(yy + rh * 0.2)}" width="${n2(w)}" height="${n2(rh * 0.5)}" fill="${col}"/>`,
          T(left ? x1 - 1 : x1 + w + 1, yy + rh * 0.56, `${tr(side.d)} · ${mln(side.v)}`, 2.1, { a: left ? 'end' : 'start', m: true, c: INK }));
      }
      o.push(hr(vx, vx + lw, yy + rh, '#ecebe7', 0.12), '</g>');
    });
    o.push(T(vx, y0 + S.bars.length * rh + 8, tr('toʻq sariq — yomonlashuvi, koʻk — yaxshilanishi; omillar taʼsiri boʻyicha saralangan'), 2.1, { c: MUT }), '</g>');
    // B) narx × qurilish narxi jadvali
    const gx = vx + lw + 12, gw = vw - lw - 12, n = S.grid.length, cw = (gw - 16) / n, ch = 8.4, gy = ty + 9;
    o.push('<g id="Sezgir_jadval">', T(gx, ty, `${tr('Foyda ÷ tushum')}, %`, 3, { b: true }),
      T(gx + 16 + (gw - 16) / 2, ty + 5.6, `${tr('Qurilish narxi')}, %`, 2.3, { a: 'middle', c: MUT }));
    S.grid[0].forEach((c, j) => o.push(T(gx + 16 + j * cw + cw / 2, gy + 2.6, `${c.c > 0 ? '+' : c.c < 0 ? '−' : ''}${Math.abs(c.c)}`, 2.3, { a: 'middle', c: MUT, m: true })));
    S.grid.forEach((row, i) => {
      const yy = gy + 4 + i * ch;
      o.push(T(gx + 14, yy + ch * 0.62, `${row[0].p > 0 ? '+' : row[0].p < 0 ? '−' : ''}${Math.abs(row[0].p)}`, 2.3, { a: 'end', c: MUT, m: true }));
      row.forEach((c, j) => { const x = gx + 16 + j * cw, b = c.p === 0 && c.c === 0;
        o.push(`<rect data-cell="${c.p}:${c.c}" x="${n2(x + 0.3)}" y="${n2(yy + 0.3)}" width="${n2(cw - 0.6)}" height="${n2(ch - 0.6)}" fill="${cellFill(c.m)}"${b ? ` stroke="${INK}" stroke-width="0.35"` : ''}/>`,
          T(x + cw / 2, yy + ch * 0.62, c.m == null ? '—' : sp(c.m * 100, 1), 2.5, { a: 'middle', m: true, b }));
      });
    });
    o.push(T(gx, gy + 4 + n * ch + 4, `${tr('Qatorlar — turar joy sotuv narxi, %')} · ${tr('ramkada — asos')}`, 2.1, { c: MUT }), '</g>');
    // C) chegaralar
    const cy = Math.max(y0 + S.bars.length * rh + 16, gy + 4 + n * ch + 12);
    if (cy < vy + vh - 14) {
      o.push('<g id="Sezgir_chegara">', hr(vx, vx + vw, cy - 3, INK, 0.3));
      const k = (i: number, id: string, head: string, v: string, sub: string) => { const x = vx + i * vw / 2 + (i ? 3 : 0); o.push(`<g id="${id}">`, i ? `<line x1="${n2(vx + vw / 2)}" y1="${n2(cy)}" x2="${n2(vx + vw / 2)}" y2="${n2(cy + 13)}" stroke="${RULE}" stroke-width="0.2"/>` : '', T(x, cy + 3, head, 2.4, { c: MUT }), T(x, cy + 9, v, 4.6, { b: true }), T(x, cy + 12.6, sub, 2.2, { c: MUT }), '</g>'); };
      k(0, 'Sezgir_narx', tr('Foyda nolga tushadigan narx pasayishi'), S.priceBreak == null ? '—' : S.priceBreak <= 0 ? tr('asosda ham zarar') : `−${sp(S.priceBreak, 1)} %`, tr('qurilish narxi oʻzgarmasa'));
      k(1, 'Sezgir_qurilish', tr('Foyda nolga tushadigan qurilish qimmatlashishi'), S.costBreak == null ? '—' : S.costBreak <= 0 ? tr('asosda ham zarar') : `+${sp(S.costBreak, 1)} %`, tr('sotuv narxi oʻzgarmasa'));
      o.push('</g>');
    }
    return o.join('');
  };
  const side = (x: number, y: number, w: number, yMax: number): string => {
    const o: string[] = []; let yy = y + 3;
    const head = (s: string) => { o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="2.8" font-weight="700" fill="${INK}">${esc(s)}</text>`); yy += 4.4; };
    const line = (s: string, fs = 2.4, col = INK) => { for (const q of wrap(s, w, fs)) { if (yy > yMax) return; o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="${fs}" fill="${col}">${esc(q)}</text>`); yy += fs * 1.45; } };
    head(tr('Usul'));
    line(tr('Har omil alohida oʻzgartiriladi, qolganlari asos qiymatida.'));
    line(tr('Qurilish narxi — binolar va yer osti qismi; hudud xarajatlari oʻzgarmaydi.'));
    line(tr('Sotuv muddati foydaga faqat kredit foizi orqali taʼsir qiladi (qarz boʻlsa).'));
    yy += 2;
    line(tr('Konsepsiya bosqichidagi baho; smeta va baholash hujjati emas. Diskontlash (NPV, IRR) qilinmagan.'), 2.2, MUT);
    return `<g id="Sezgir_izohlar">${o.join('')}</g>`;
  };
  return { label: 'M —', name, body: inset(body), side };
}

/** Excel: sezgirlik qatorlari (Moliya varagʻi oxiriga) */
export function sensXlsxRows(S: Sens, tr: (s: string) => string = s => s): (string | number)[][] {
  const c = S.cur, r1 = (v: number) => (c ? Math.round(v / c) : Math.round(v)), U = uCur(c, tr);   // 10.12 (X7): xorijda dollarda
  const rows: (string | number)[][] = [[], [tr('Sezgirlik tahlili'), tr('oʻzgarish'), `${tr('Foyda')}, ${U}`, tr('oʻzgarish'), `${tr('Foyda')}, ${U}`], [tr('Asos'), '', r1(S.base)]];
  for (const b of S.bars) rows.push([tr(b.n), tr(b.lo.d), r1(b.lo.v), tr(b.hi.d), r1(b.hi.v)]);
  rows.push([`${tr('Foyda nolga tushadigan narx pasayishi')}, %`, '', S.priceBreak == null ? '—' : Math.round(S.priceBreak * 10) / 10], [`${tr('Foyda nolga tushadigan qurilish qimmatlashishi')}, %`, '', S.costBreak == null ? '—' : Math.round(S.costBreak * 10) / 10]);
  rows.push([], [`${tr('Foyda ÷ tushum')}, % · ${tr('Qatorlar — turar joy sotuv narxi, %')}`, ...S.grid[0].map(c => `${tr('Qurilish narxi')} ${c.c > 0 ? '+' : ''}${c.c} %`)]);
  for (const row of S.grid) rows.push([`${row[0].p > 0 ? '+' : ''}${row[0].p} %`, ...row.map(c => (c.m == null ? '—' : Math.round(c.m * 1000) / 10))]);
  return rows;
}
