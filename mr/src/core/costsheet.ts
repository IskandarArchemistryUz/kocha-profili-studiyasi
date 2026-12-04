/**
 * «Yiriklashtirilgan smeta» varagʻi (04.12.2026; egasi 01.12: «jamiki ishimizdan chiqadigan maʼlumotlarni varaqlarda koʻrsata olaylik»,
 * 04.12: «ekonomika qismi … albomlarda koʻrsatishimiz kerak»). Hisob — `core/cost.ts` (`Estimate`); bu fayl faqat chizadi:
 *  · tepada toʻrtta koʻrsatkich: jami (oʻrtacha va oraliq), dollarda, 1 m² yalpi maydonga, toʻliqlik va manbali narxlar ulushi;
 *  · jadval: boʻlim → bandlar (hajm × birlik narxi → past / oʻrta / yuqori, mln soʻm), ustamalar, jami;
 *  · pastda xarajat tuzilmasi (boʻlimlar ulushi, oʻrta qiymat boʻyicha).
 * Qoida: varaqdagi har son `Estimate` dan olinadi — panel («Narx» boʻlimi) bilan bitta hisob; narxi yoʻq band «—» boʻlib qoladi.
 */
import type { LegendItem, SheetInner } from './sheet';
import { CLASS0, type Estimate, type SecId, type Tri } from './cost';

const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const tf2 = (s: string, v: Record<string, unknown>) => s.replace(/\$\{(\w+)\}/g, (_m, e: string) => String(v[e]));
/** 1 234 567,8 — minglik oraligʻi va vergul */
export const sp = (v: number, d = 0): string => { const [a, b] = Math.abs(v).toFixed(d).split('.'); return (v < 0 ? '−' : '') + a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (b ? ',' + b : ''); };
/** mln soʻmda: 100 dan katta — butun, 10–100 — bitta, kichigi — ikkita kasr xona */
export const mln = (v: number): string => { const x = v / 1e6, a = Math.abs(x); return sp(x, a >= 100 ? 0 : a >= 10 ? 1 : 2); };

export const SEC_COL: Record<SecId, string> = { kochirish: '#9b5f5a', bino: '#8c6d4f', yerosti: '#5f6b7a', kocha: '#a8a59c', obod: '#7fa66a', yer: '#c79a5b', tarmoq: '#5b8fc7' };

/** Varaq (va keyin Chizmadon jadvali, Excel) uchun bir xil qatorlar */
export interface CostRow {
  kind: 'sec' | 'line' | 'pcthead' | 'pct' | 'base' | 'total';
  k: string; n: string; u?: string; q?: number; p?: Tri | null; sum: Tri | null;
  /** boʻlim ulushi (bandlar yigʻindisidan, oʻrta qiymat) */
  share?: number; sec?: SecId;
  /** narx belgisi: M — manbali, P — eʼlon yoki taxmin, F — foydalanuvchi narxi */
  tag?: 'M' | 'P' | 'F'; ref?: string; pct?: number | null;
}

export function costRows(e: Estimate): CostRow[] {
  const out: CostRow[] = [], base = e.base.mid;
  for (const s of e.secs) {
    out.push({ kind: 'sec', k: s.id, sec: s.id, n: s.name, sum: s.n > s.un ? s.sum : null, share: base > 0 ? s.sum.mid / base : 0 });
    for (const l of e.lines) if (l.sec === s.id) out.push({ kind: 'line', k: l.k, sec: s.id, n: l.n, u: l.u, q: l.q, p: l.p, sum: l.sum, tag: l.user ? 'F' : l.t, ref: l.ref });
  }
  const on = e.pct.filter(p => p.on);
  if (on.length) {
    out.push({ kind: 'base', k: 'base', n: 'Bandlar boʻyicha jami', sum: e.base });
    out.push({ kind: 'pcthead', k: 'pct', n: 'Ustamalar, %', sum: null });
    for (const p of on) out.push({ kind: 'pct', k: p.k, n: p.n, pct: p.pct, sum: p.sum });
  }
  out.push({ kind: 'total', k: 'total', n: 'Jami', sum: e.total });
  return out;
}

/** Summaning qancha qismi manbali (M) yoki foydalanuvchi kiritgan narx bilan hisoblangan — oʻrta qiymat boʻyicha, 0…1 */
export function sourcedShare(e: Estimate): number {
  const all = e.lines.reduce((t, l) => t + (l.sum?.mid ?? 0), 0);
  return all > 0 ? e.lines.reduce((t, l) => t + (l.sum && (l.user || l.t === 'M') ? l.sum.mid : 0), 0) / all : 0;
}

export type CostSheetIn = Estimate | { err: string } | null;

/** matnni kenglikka sigʻdirish (taxminiy: bitta belgi ≈ 0,5 × shrift oʻlchami) */
const fit = (s: string, w: number, fs: number): string => { const n = Math.max(4, Math.floor(w / (fs * 0.5))); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const wrap = (s: string, w: number, fs: number): string[] => {
  const n = Math.max(8, Math.floor(w / (fs * 0.5))), out: string[] = []; let cur = '';
  for (const word of s.split(/\s+/)) { if (cur && (cur + ' ' + word).length > n) { out.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word; }
  if (cur) out.push(cur);
  return out;
};
const big = (v: number, tr: (s: string) => string): string => { const a = Math.abs(v); return a >= 1e9 ? `${sp(v / 1e9, a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)} ${tr('mlrd soʻm')}` : a >= 1e6 ? `${sp(v / 1e6, a >= 1e8 ? 0 : 1)} ${tr('mln soʻm')}` : `${sp(v / 1e3, 0)} ${tr('ming soʻm')}`; };
const bigUsd = (v: number, tr: (s: string) => string): string => { const a = Math.abs(v); return a >= 1e9 ? `${sp(v / 1e9, 2)} ${tr('mlrd $')}` : a >= 1e6 ? `${sp(v / 1e6, a >= 1e8 ? 0 : 1)} ${tr('mln $')}` : `${sp(v / 1e3, 0)} ${tr('ming $')}`; };

export function costSheet(inp: CostSheetIn, tr: (s: string) => string): SheetInner {
  const name = 'Yiriklashtirilgan smeta';
  const msg = (t: string): SheetInner => ({ label: 'M —', name, body: (vx, vy, vw, vh) => `<text id="Smeta_izoh" x="${n2(vx + vw / 2)}" y="${n2(vy + vh / 2)}" font-size="5" text-anchor="middle" fill="#6b6965">${esc(tr(t))}</text>` });
  if (!inp) return msg('Hisoblanadigan hajm yoʻq: avval bino yoki koʻcha joylang.');
  if ('err' in inp) return msg(inp.err);
  const e = inp, rows = costRows(e), src = sourcedShare(e);
  const legend: LegendItem[] = e.secs.map(s => ({ type: 'fill', fill: SEC_COL[s.id], stroke: '#1d1d1b', label: tr(s.name) }));

  const body = (vx: number, vy: number, vw: number, vh: number): string => {
    const o: string[] = [], INK = '#1d1d1b', MUT = '#6b6965';
    // 1) koʻrsatkichlar
    const kh = Math.min(20, vh * 0.12), gap = 3, kw = (vw - 3 * gap) / 4;
    const card = (i: number, id: string, head: string, main: string, sub: string, warn = false) => {
      const x = vx + i * (kw + gap), fsM = Math.min(kh * 0.36, kw / Math.max(6, main.length) * 1.75);
      o.push(`<g id="${id}"><rect x="${n2(x)}" y="${n2(vy)}" width="${n2(kw)}" height="${n2(kh)}" fill="${warn ? '#fbf1e3' : '#f4f3f0'}" stroke="${warn ? '#c79a5b' : '#d8d6d0'}" stroke-width="0.2"/>`,
        `<text x="${n2(x + 2.5)}" y="${n2(vy + kh * 0.24)}" font-size="${n2(Math.min(2.8, kh * 0.15))}" fill="${MUT}">${esc(fit(head, kw - 5, 2.8))}</text>`,
        `<text x="${n2(x + 2.5)}" y="${n2(vy + kh * 0.62)}" font-size="${n2(fsM)}" font-weight="700" fill="${INK}">${esc(main)}</text>`,
        `<text x="${n2(x + 2.5)}" y="${n2(vy + kh * 0.88)}" font-size="${n2(Math.min(2.6, kh * 0.14))}" fill="${MUT}">${esc(fit(sub, kw - 5, 2.6))}</text></g>`);
    };
    o.push('<g id="Smeta_korsatkichlar">');
    card(0, 'Smeta_jami', `${tr('Jami')} · ${tr('Oʻrtacha')}`, big(e.total.mid, tr), `${big(e.total.lo, tr)} – ${big(e.total.hi, tr)}`);
    card(1, 'Smeta_usd', tr('Dollarda'), bigUsd(e.usd.mid, tr), `${bigUsd(e.usd.lo, tr)} – ${bigUsd(e.usd.hi, tr)}`);
    card(2, 'Smeta_m2', tr('1 m² yalpi maydonga'), e.perM2 ? big(e.perM2.mid, tr) : '—', e.perM2 ? `${big(e.perM2.lo, tr)} – ${big(e.perM2.hi, tr)}` : '');
    card(3, 'Smeta_holat', `${tr('Manbali narxlar ulushi')}: ${Math.round(src * 100)} %`, tr(e.complete ? 'taxminiy' : 'toʻliq emas'), e.complete ? '' : tf2(tr('${n} band narxsiz'), { n: e.unpriced }), !e.complete);
    o.push('</g>');
    // 2) jadval
    const barH = Math.min(16, vh * 0.09), ty = vy + kh + 5, th = vh - kh - 5 - barH - 6, headH = 7;
    const rh = Math.max(2.6, Math.min(5.4, (th - headH) / rows.length)), fs = Math.min(2.8, rh * 0.56);
    const C = [0.5, 0.115, 0.075, 0.13, 0.055, 0.055, 0.055, 0.015].map(f => f * vw);   // band · birlik · hajm · birlik narxi · past · oʻrta · yuqori · belgi
    const X = C.reduce<number[]>((a, w) => [...a, a[a.length - 1] + w], [vx]);
    const txt = (x: number, y: number, s: string, a: 'start' | 'end' = 'start', b = false, col = INK) => `<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(fs)}"${a === 'end' ? ' text-anchor="end"' : ''}${b ? ' font-weight="700"' : ''} fill="${col}">${esc(s)}</text>`;
    o.push('<g id="Smeta_jadvali">', `<rect x="${n2(vx)}" y="${n2(ty)}" width="${n2(vw)}" height="${n2(headH)}" fill="#1d1d1b"/>`);
    const hy = ty + headH * 0.62, W = '#ffffff';
    o.push(txt(X[0] + 2, hy, tr('Band'), 'start', true, W), txt(X[1] + 1, hy, tr('Birlik'), 'start', true, W), txt(X[3] - 1.5, hy, tr('Hajm'), 'end', true, W), txt(X[4] - 1.5, hy, tr('Birlik narxi, soʻm'), 'end', true, W),
      txt(X[7] - 1.5, ty + headH * 0.36, tr('Summa, mln soʻm'), 'end', true, W), txt(X[5] - 1.5, ty + headH * 0.84, tr('past'), 'end', false, W), txt(X[6] - 1.5, ty + headH * 0.84, tr('oʻrta'), 'end', false, W), txt(X[7] - 1.5, ty + headH * 0.84, tr('yuqori'), 'end', false, W));
    let y = ty + headH, li = 0;
    for (const r of rows) {
      const by = y + rh * 0.68, strong = r.kind === 'sec' || r.kind === 'total' || r.kind === 'base' || r.kind === 'pcthead';
      if (r.kind === 'sec') o.push(`<rect x="${n2(vx)}" y="${n2(y)}" width="${n2(vw)}" height="${n2(rh)}" fill="#eceae5"/><rect x="${n2(vx)}" y="${n2(y)}" width="1.4" height="${n2(rh)}" fill="${SEC_COL[r.sec!]}"/>`);
      else if (r.kind === 'total') o.push(`<rect x="${n2(vx)}" y="${n2(y)}" width="${n2(vw)}" height="${n2(rh)}" fill="#1d1d1b"/>`);
      else if (r.kind === 'line' && li++ % 2) o.push(`<rect x="${n2(vx)}" y="${n2(y)}" width="${n2(vw)}" height="${n2(rh)}" fill="#f8f7f5"/>`);
      const col = r.kind === 'total' ? W : INK, nm = r.kind === 'pct' ? `${tr(r.n)}${r.pct != null ? ` — ${sp(r.pct, Number.isInteger(r.pct) ? 0 : 1)} %` : ''}` : tr(r.n);
      o.push(`<g data-cost-row="${r.kind}:${r.k}">`, txt(X[0] + (r.kind === 'line' || r.kind === 'pct' ? 5 : 2.5), by, fit(nm, C[0] - 8, fs), 'start', strong, col));
      if (r.kind === 'sec' && r.share != null && r.sum) o.push(txt(X[4] - 1.5, by, `${sp(r.share * 100, r.share < 0.1 ? 1 : 0)} %`, 'end', true));
      if (r.kind === 'line') {
        o.push(txt(X[1] + 1, by, fit(tr(r.u ?? ''), C[1] - 2, fs), 'start', false, MUT), txt(X[3] - 1.5, by, sp(r.q ?? 0, (r.q ?? 0) < 100 ? 1 : 0), 'end'),
          txt(X[4] - 1.5, by, r.p ? (r.p.lo === r.p.hi ? sp(r.p.lo) : `${sp(r.p.lo)}–${sp(r.p.hi)}`) : '—', 'end', false, r.p ? INK : MUT), txt(X[8] - 1, by, r.tag ?? '', 'end', false, MUT));
      }
      if (r.kind !== 'pcthead') {
        if (r.sum) o.push(txt(X[5] - 1.5, by, mln(r.sum.lo), 'end', strong, col), txt(X[6] - 1.5, by, mln(r.sum.mid), 'end', strong, col), txt(X[7] - 1.5, by, mln(r.sum.hi), 'end', strong, col));
        else o.push(txt(X[6] - 1.5, by, '—', 'end', false, MUT));
      }
      o.push('</g>');
      if (r.kind === 'line' || r.kind === 'pct') o.push(`<path d="M${n2(vx)} ${n2(y + rh)}H${n2(vx + vw)}" stroke="#e2e0da" stroke-width="0.1"/>`);
      y += rh;
    }
    o.push(`<rect x="${n2(vx)}" y="${n2(ty)}" width="${n2(vw)}" height="${n2(y - ty)}" fill="none" stroke="#1d1d1b" stroke-width="0.25"/>`, '</g>');
    // 3) xarajat tuzilmasi — boʻlimlar ulushi
    const sy = Math.min(y + 6, vy + vh - barH), base = e.base.mid;   // jadval ostida (qator koʻp boʻlsa — varaq pastida)
    o.push('<g id="Xarajat_tuzilmasi">', `<text x="${n2(vx)}" y="${n2(sy + 2.6)}" font-size="2.8" font-weight="700" fill="${INK}">${esc(tr('Xarajat tuzilmasi'))}</text>`);
    if (base > 0) {
      let x = vx; const bh = barH - 9.5, byy = sy + 4.5;
      for (const s of e.secs) {
        const w = (s.sum.mid / base) * vw; if (!(w > 0)) continue;
        const pc = `${sp((s.sum.mid / base) * 100, s.sum.mid / base < 0.1 ? 1 : 0)} %`;
        o.push(`<rect data-cost-share="${s.id}" x="${n2(x)}" y="${n2(byy)}" width="${n2(w)}" height="${n2(bh)}" fill="${SEC_COL[s.id]}" stroke="#1d1d1b" stroke-width="0.15"/>`);
        if (w > 9) o.push(`<text x="${n2(x + w / 2)}" y="${n2(byy + bh / 2 + 1)}" font-size="2.6" font-weight="700" text-anchor="middle" fill="#ffffff">${pc}</text>`);
        if (w > 9) o.push(`<text x="${n2(x + 0.5)}" y="${n2(byy + bh + 3.4)}" font-size="2.3" fill="${MUT}">${esc(fit(tr(s.name), w - 1, 2.3))}</text>`);
        x += w;
      }
    }
    o.push('</g>');
    return o.join('');
  };

  const side = (x: number, y: number, w: number, yMax: number): string => {
    const o: string[] = []; let yy = y + 3;
    const head = (t: string) => { o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="2.8" font-weight="700" fill="#1d1d1b">${esc(t)}</text>`); yy += 4.4; };
    const line = (t: string, fs = 2.4, col = '#1d1d1b') => { for (const s of wrap(t, w, fs)) { if (yy > yMax) return; o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="${fs}" fill="${col}">${esc(s)}</text>`); yy += fs * 1.45; } };
    head(tr('Manba'));
    line(tr('M — manbali narx')); line(tr('P — eʼlon yoki taxmin')); line(tr('F — oʻz narxingiz'));
    yy += 2; head(tr('Uy-joy sinfi'));
    line(tr(CLASS0[e.cls].n), 2.6);
    if (e.sale) line(`${tr('Sotuv narxi, yangi uy, 1 m²')}: ${mln(e.sale.lo)}–${mln(e.sale.hi)} ${tr('mln soʻm')}`);
    if (e.cls !== 'komfort') line(tr('Qurilish narxi komfort narxidan sinf nisbati bilan hisoblangan (P); oʻz narxingizni kiritsangiz, u ustun.'), 2.2, '#6b6965');
    yy += 2; head(tr('Dollar kursi, soʻm'));
    line(`${sp(e.rate, Number.isInteger(e.rate) ? 0 : 2)}${e.rateAt ? ` · ${e.rateAt.split('-').reverse().join('.')}` : ''}`);
    if (e.region !== 1) { yy += 2; head(tr('Hudud koeffitsiyenti')); line(sp(e.region, 2)); }
    if (e.budget.hi > 0) { yy += 2; head(tr('Majburiyatlar taqsimoti')); line(`${tr('Investor ulushi')}: ${mln(e.investor.mid)} ${tr('mln soʻm')}`); line(`${tr('Byudjet ulushi')}: ${mln(e.budget.mid)} ${tr('mln soʻm')}`); }
    yy += 2;
    if (!e.complete) line(tf2(tr('${n} band narxi topilmagan — summaga kirmagan.'), { n: e.unpriced }), 2.3, '#9a5b12');
    line(tr('Cheklovlar: bu ekspertizaga topshiriladigan smeta emas. Narxi topilmagan band summaga kirmaydi. Yer narxi hisobga olinmagan; koʻchirish — dastlabki baho, baholovchi xulosasi emas. Aniqroq natija uchun quruvchi narxlarini kiriting.'), 2.2, '#6b6965');
    return `<g id="Smeta_izohlar">${o.join('')}</g>`;
  };
  return { label: 'M —', name, legend, body, side };
}

/* ---------- 04.12: Chizmadon (diagramma + jadval) va Excel — bir xil `costRows` dan ---------- */

/** Chizmadon jadvali: band, birlik, hajm, summa (oʻrta, mln soʻm), belgi; boʻlim va jami qatorlari bilan */
export function costTable(e: Estimate, tr: (s: string) => string = s => s): string[][] {
  const out: string[][] = [[tr('Band'), tr('Birlik'), tr('Hajm'), `${tr('Summa, mln soʻm')} · ${tr('oʻrta')}`, tr('Belgi')]];
  for (const r of costRows(e)) {
    if (r.kind === 'pcthead') continue;
    const nm = r.kind === 'pct' ? `${tr(r.n)}${r.pct != null ? ` — ${sp(r.pct, Number.isInteger(r.pct) ? 0 : 1)} %` : ''}` : tr(r.n);
    out.push([r.kind === 'line' || r.kind === 'pct' ? `   ${nm}` : nm, r.kind === 'line' ? tr(r.u ?? '') : r.kind === 'sec' && r.sum ? `${sp((r.share ?? 0) * 100, (r.share ?? 0) < 0.1 ? 1 : 0)} %` : '', r.kind === 'line' ? sp(r.q ?? 0, (r.q ?? 0) < 100 ? 1 : 0) : '', r.sum ? mln(r.sum.mid) : '—', r.tag ?? '']);
  }
  return out;
}

/** Chizmadon diagrammasi: boʻlimlar ulushi — gorizontal ustunlar (oʻrta qiymat), mm da */
export function costChartSvg(e: Estimate, tr: (s: string) => string = s => s): { svg: string; w: number; h: number } {
  const secs = e.secs.filter(s => s.sum.mid > 0), base = e.base.mid || 1, w = 120, rh = 7, top = 9, h = top + Math.max(1, secs.length) * rh + 6, lx = 44, bw = w - lx - 16;
  const o: string[] = [`<text x="0" y="5" font-size="3.4" font-weight="700" fill="#1d1d1b">${esc(tr('Xarajat tuzilmasi'))}</text>`];
  secs.forEach((s, i) => {
    const y = top + i * rh, f = s.sum.mid / base;
    o.push(`<text x="0" y="${n2(y + 4.2)}" font-size="2.8" fill="#1d1d1b">${esc(fit(tr(s.name), lx - 2, 2.8))}</text>`,
      `<rect data-cost-bar="${s.id}" x="${lx}" y="${n2(y + 1)}" width="${n2(Math.max(0.3, f * bw))}" height="${rh - 2.4}" fill="${SEC_COL[s.id]}"/>`,
      `<text x="${n2(lx + f * bw + 1.5)}" y="${n2(y + 4.2)}" font-size="2.6" fill="#1d1d1b">${sp(f * 100, f < 0.1 ? 1 : 0)} %</text>`);
  });
  o.push(`<text x="0" y="${n2(h - 1)}" font-size="2.3" fill="#6b6965">${esc(`${tr('Jami')} · ${tr('Oʻrtacha')}: ${mln(e.total.mid)} ${tr('mln soʻm')}`)}</text>`);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${n2(h)}" font-family="Archivo, Helvetica, Arial, sans-serif">${o.join('')}</svg>`, w, h };
}

/** Excel «Smeta» varagʻi: sonlar son boʻlib (soʻm va $), manba va sana bilan; sarlavha va yigʻma qatorlar qalin */
export function costXlsxRows(e: Estimate, tr: (s: string) => string = s => s): { rows: (string | number)[][]; bold: number[] } {
  const r1 = (v: number) => Math.round(v), usd = (v: number) => Math.round(v / e.rate);
  const rows: (string | number)[][] = [[tr('Band'), tr('Birlik'), tr('Hajm'), `${tr('Birlik narxi, soʻm')} · ${tr('past')}`, `${tr('Birlik narxi, soʻm')} · ${tr('yuqori')}`,
    `${tr('Summa')}, ${tr('soʻm')} · ${tr('past')}`, `${tr('Summa')}, ${tr('soʻm')} · ${tr('oʻrta')}`, `${tr('Summa')}, ${tr('soʻm')} · ${tr('yuqori')}`, `${tr('Summa')}, $ · ${tr('oʻrta')}`, tr('Belgi'), tr('Manba'), tr('Sana')]];
  const bold = [0], by = new Map(e.lines.map(l => [l.k, l]));
  for (const r of costRows(e)) {
    if (r.kind === 'pcthead') { rows.push([tr(r.n)]); bold.push(rows.length - 1); continue; }
    const S = r.sum, L = r.kind === 'line' ? by.get(r.k) : undefined;
    const nm = r.kind === 'pct' ? `${tr(r.n)}${r.pct != null ? ` — ${r.pct} %` : ''}` : tr(r.n);
    rows.push([nm, L ? tr(L.u) : r.kind === 'sec' ? `${Math.round((r.share ?? 0) * 1000) / 10} %` : '', L ? Math.round(L.q * 10) / 10 : '', L?.p ? r1(L.p.lo) : '', L?.p ? r1(L.p.hi) : '',
      S ? r1(S.lo) : '—', S ? r1(S.mid) : '—', S ? r1(S.hi) : '—', S ? usd(S.mid) : '—', r.tag ?? '', L ? L.src : '', L ? L.at : '']);
    if (r.kind !== 'line' && r.kind !== 'pct') bold.push(rows.length - 1);
  }
  rows.push([]);
  if (e.budget.hi > 0) { rows.push([tr('Investor ulushi'), tr('soʻm'), '', '', '', r1(e.investor.lo), r1(e.investor.mid), r1(e.investor.hi), usd(e.investor.mid)]); rows.push([tr('Byudjet ulushi'), tr('soʻm'), '', '', '', r1(e.budget.lo), r1(e.budget.mid), r1(e.budget.hi), usd(e.budget.mid)]); }
  rows.push([tr('Uy-joy sinfi'), tr(CLASS0[e.cls].n)]);
  if (e.sale) rows.push([tr('Sotuv narxi, yangi uy, 1 m²'), tr('soʻm'), '', '', '', r1(e.sale.lo), r1(e.sale.mid), r1(e.sale.hi), usd(e.sale.mid), CLASS0[e.cls].sale!.t, CLASS0[e.cls].sale!.ref, CLASS0[e.cls].sale!.at]);
  rows.push([tr('Dollar kursi, soʻm'), '', e.rate, '', '', '', '', '', '', '', e.rateAt]);
  if (e.region !== 1) rows.push([tr('Hudud koeffitsiyenti'), '', e.region]);
  if (e.perM2) rows.push([tr('1 m² yalpi maydonga'), tr('soʻm'), '', '', '', r1(e.perM2.lo), r1(e.perM2.mid), r1(e.perM2.hi), usd(e.perM2.mid)]);
  rows.push([`${tr('Manbali narxlar ulushi')}, %`, '', Math.round(sourcedShare(e) * 1000) / 10]);
  if (!e.complete) rows.push([tf2(tr('${n} band narxi topilmagan — summaga kirmagan.'), { n: e.unpriced })]);
  rows.push([tr('Cheklovlar: bu ekspertizaga topshiriladigan smeta emas. Narxi topilmagan band summaga kirmaydi. Yer narxi hisobga olinmagan; koʻchirish — dastlabki baho, baholovchi xulosasi emas. Aniqroq natija uchun quruvchi narxlarini kiriting.')]);
  return { rows, bold };
}
