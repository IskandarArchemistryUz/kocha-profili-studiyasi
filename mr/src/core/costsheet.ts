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
    for (const p of on) out.push({ kind: 'pct', k: p.k, n: p.n, pct: p.pct, sum: p.sum, ...(p.sample ? { tag: 'P' as const } : {}) });   // 06.12 (B1): namuna foiz — P
  }
  out.push({ kind: 'total', k: 'total', n: 'Jami', sum: e.total });
  return out;
}

/** Summaning qancha qismi manbali (M) yoki foydalanuvchi kiritgan narx bilan hisoblangan — oʻrta qiymat boʻyicha, 0…1 */
export function sourcedShare(e: Estimate): number {
  // 08.12: modul boʻyicha — manfiy band (fasad farqi) ulushni 1 dan oshirmasin
  const all = e.lines.reduce((t, l) => t + Math.abs(l.sum?.mid ?? 0), 0);
  return all > 0 ? e.lines.reduce((t, l) => t + (l.sum && (l.user || l.t === 'M') ? Math.abs(l.sum.mid) : 0), 0) / all : 0;
}

export type CostSheetIn = Estimate | { err: string } | null;
/** 06.12 (B7): QQS qarori — bitta matn (panel, smeta va moliya varaqlari, Excel) */
export const VAT_OFF = 'QQS alohida qoʻshilmagan: Lab bazasi narxlari QQS bilan; eʼlon narxlarida QQS koʻrsatilmagan. Sotuv narxi — eʼlondagi yakuniy narx.';
export const VAT_ON = 'QQS 12 % smetaga qoʻshilgan. Diqqat: Lab bazasi narxlarida QQS bor — ikki marta hisoblanmasin.';
const my = (at: string | null): string => { if (!at) return '—'; const [y, m] = at.split('-'); return m ? `${m}.${y}` : y; };

/** matnni kenglikka sigʻdirish (taxminiy: bitta belgi ≈ 0,5 × shrift oʻlchami) */
const fit = (s: string, w: number, fs: number): string => { const n = Math.max(4, Math.floor(w / (fs * 0.5))); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const wrap = (s: string, w: number, fs: number): string[] => {
  const n = Math.max(8, Math.floor(w / (fs * 0.5))), out: string[] = []; let cur = '';
  for (const word of s.split(/\s+/)) { if (cur && (cur + ' ' + word).length > n) { out.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word; }
  if (cur) out.push(cur);
  return out;
};
const big = (v: number, tr: (s: string) => string): string => { const a = Math.abs(v); return a >= 1e9 ? `${sp(v / 1e9, a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)} ${tr('mlrd soʻm')}` : a >= 1e6 ? `${sp(v / 1e6, a >= 1e8 ? 0 : 1)} ${tr('mln soʻm')}` : `${sp(v / 1e3, 0)} ${tr('ming soʻm')}`; };
export const bigUsd = (v: number, tr: (s: string) => string): string => { const a = Math.abs(v); return a >= 1e9 ? `${sp(v / 1e9, 2)} ${tr('mlrd $')}` : a >= 1e6 ? `${sp(v / 1e6, a >= 1e8 ? 0 : 1)} ${tr('mln $')}` : `${sp(v / 1e3, 0)} ${tr('ming $')}`; };

/**
 * 10.12 (X7; metodika 1-boʻlim — xorijda asosiy valyuta dollar): varaqlar va Excel uchun koʻrsatish valyutasi.
 * Hisob ichida hamma summa soʻmda; xorijiy loyihada (`Estimate.intl`) varaqda dollarga oʻtkaziladi — loyiha kursi bilan, 11-qadam paneli bilan bir xil.
 * `Cur` — xorijda 1 $ necha soʻm, Oʻzbekistonda `undefined` (varaq oʻzgarmaydi).
 */
export type Cur = number | undefined;
export const curOf = (e: { intl?: unknown; rate: number }): Cur => (e.intl ? e.rate : undefined);
const cv = (v: number, c: Cur): number => (c ? v / c : v);
/** mln soʻm yoki mln $ (raqam, birliksiz) */
export const mlnC = (v: number, c: Cur): string => mln(cv(v, c));
/** «mln soʻm» / «mln $» */
export const uMln = (c: Cur, tr: (s: string) => string): string => tr(c ? 'mln $' : 'mln soʻm');
/** «soʻm» / «$» */
export const uCur = (c: Cur, tr: (s: string) => string): string => (c ? '$' : tr('soʻm'));
/** birlik narxi: soʻm — butun; $ — 100 dan kichigi ikki kasr bilan */
export const priceC = (v: number, c: Cur): string => (c ? sp(v / c, Math.abs(v / c) < 100 ? 2 : 0) : sp(v));
/** «Summa, mln soʻm» / «Summa, mln $» */
export const sumLabel = (c: Cur, tr: (s: string) => string): string => (c ? `${tr('Summa')}, ${tr('mln $')}` : tr('Summa, mln soʻm'));
/** 1 m² ga narx: soʻm — «N mln soʻm/m²»; $ — «N $/m²» */
export const perM2C = (v: number, c: Cur, tr: (s: string) => string, d = 2): string => (c ? `${sp(v / c, 0)} $/m²` : `${sp(v / 1e6, d)} ${tr('mln soʻm')}/m²`);

/** 07.12 (S5, jonli sinov): ekonomika varaqlari (smeta, moliya, sezgirlik, SWOT) mazmuni ramkadan ichkarida chiziladi.
 *  Oldin `body` ramka ichki chizigʻidan boshlanardi — chapdagi matn ramkaga yopishar, oʻng chetga tekislangan ustun
 *  («Belgi», «toʻliq emas», «Summa, mln soʻm · oʻrta») ramka ustiga tushib, `#vp` kesimi bilan qisman kesilardi.
 *  Umumiy `sheet.ts` ga tegilmaydi: `inner` yoʻlidan boshqa varaqlar (shaxmatka, qavat…) ham foydalanadi. */
export const PAD = { x: 4, y: 3 };
type Body = SheetInner['body'];
export const inset = (body: Body): Body => (vx, vy, vw, vh) => body(vx + PAD.x, vy + PAD.y, vw - 2 * PAD.x, vh - 2 * PAD.y);

export function costSheet(inp: CostSheetIn, tr: (s: string) => string): SheetInner {
  const name = 'Yiriklashtirilgan smeta';
  const msg = (t: string): SheetInner => ({ label: 'M —', name, body: (vx, vy, vw, vh) => `<text id="Smeta_izoh" x="${n2(vx + vw / 2)}" y="${n2(vy + vh / 2)}" font-size="5" text-anchor="middle" fill="#6b6965">${esc(tr(t))}</text>` });
  if (!inp) return msg('Hisoblanadigan hajm yoʻq: avval bino yoki koʻcha joylang.');
  if ('err' in inp) return msg(inp.err);
  const e = inp, rows = costRows(e), src = sourcedShare(e), c = curOf(e);
  // 10.12 (X7): xorijda summalar dollarda, «Soʻmda» — qoʻshimcha koʻrsatkich
  const B = (v: number): string => (c ? bigUsd(v / c, tr) : big(v, tr)), PM = (v: number): string => (c ? `${sp(v / c, 0)} $` : big(v, tr));
  const legend: LegendItem[] = e.secs.map(s => ({ type: 'fill', fill: SEC_COL[s.id], stroke: '#1d1d1b', label: tr(s.name) }));

  const body = (vx: number, vy: number, vw: number, vh: number): string => {
    // 04.12 (egasi: «hozirgisi juda xunuk»): «Moliyaviy natija» bilan bir uslub — sarlavha xabar beradi, qutisiz koʻrsatkichlar,
    // booktabs jadval (faqat gorizontal chiziqlar), sonlar bir xil kenglikdagi shriftda; boʻlim rangi — faqat kichik belgi va tuzilma chizigʻida
    const o: string[] = [], INK = '#1d1d1b', MUT = '#6b6965', RULE = '#d8d6d0', MONO = 'font-family="IBM Plex Mono, Menlo, monospace"';
    const T = (x: number, y: number, s: string, fs: number, q: { a?: 'start' | 'middle' | 'end'; b?: boolean; c?: string; m?: boolean } = {}) =>
      `<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(fs)}"${q.a && q.a !== 'start' ? ` text-anchor="${q.a}"` : ''}${q.b ? ' font-weight="700"' : ''}${q.m ? ` ${MONO}` : ''} fill="${q.c ?? INK}">${esc(s)}</text>`;
    const hr = (x1: number, x2: number, y: number, c = RULE, w = 0.2) => `<line x1="${n2(x1)}" y1="${n2(y)}" x2="${n2(x2)}" y2="${n2(y)}" stroke="${c}" stroke-width="${w}"/>`;
    // A) sarlavha
    const top = [...e.secs].sort((a, b) => b.sum.mid - a.sum.mid)[0], base = e.base.mid;
    o.push('<g id="Smeta_sarlavha">',
      T(vx, vy + 5.2, `${tr('Yiriklashtirilgan smeta')}: ${B(e.total.mid)}${e.perM2 ? ` · ${perM2C(e.perM2.mid, c, tr, 1)}` : ''}`, 5, { b: true }),
      T(vx, vy + 10, `${tr('oraliq')} ${B(e.total.lo)} – ${B(e.total.hi)} · ${c ? big(e.total.mid, tr) : bigUsd(e.usd.mid, tr)}${top && base > 0 ? ` · ${tr(top.name)} — ${sp(top.sum.mid / base * 100, 0)} %` : ''}`, 2.7, { c: MUT }),
      T(vx + vw, vy + 5.2, tr(e.complete ? 'taxminiy' : 'toʻliq emas'), 2.6, { a: 'end', b: true, c: e.complete ? MUT : '#9a5b12' }),
      hr(vx, vx + vw, vy + 13, INK, 0.35), '</g>');
    // B) koʻrsatkichlar
    const ky = vy + 15, kh = 15, kw = vw / 4;
    const kpi = (i: number, id: string, head: string, main: string, sub: string, warn = false) => {
      const x = vx + i * kw, p = i ? 3 : 0;
      o.push(`<g id="${id}">`, i ? `<line x1="${n2(x)}" y1="${n2(ky + 1)}" x2="${n2(x)}" y2="${n2(ky + kh - 1)}" stroke="${RULE}" stroke-width="0.2"/>` : '',
        T(x + p, ky + 4, fit(head, kw - 6, 2.4), 2.4, { c: MUT }),
        T(x + p, ky + 10, main, Math.min(4.8, (kw - 6) / Math.max(6, main.length) * 2.1), { b: true, c: warn ? '#9a5b12' : INK }),
        T(x + p, ky + 13.6, fit(sub, kw - 6, 2.2), 2.2, { c: MUT, m: true }), '</g>');
    };
    o.push('<g id="Smeta_korsatkichlar">');
    kpi(0, 'Smeta_jami', `${tr('Jami')} · ${tr('Oʻrtacha')}`, B(e.total.mid), `${B(e.total.lo)} – ${B(e.total.hi)}`);
    if (c) kpi(1, 'Smeta_usd', tr('Soʻmda'), big(e.total.mid, tr), `${big(e.total.lo, tr)} – ${big(e.total.hi, tr)}`);
    else kpi(1, 'Smeta_usd', tr('Dollarda'), bigUsd(e.usd.mid, tr), `${bigUsd(e.usd.lo, tr)} – ${bigUsd(e.usd.hi, tr)}`);
    kpi(2, 'Smeta_m2', tr('1 m² yalpi maydonga'), e.perM2 ? PM(e.perM2.mid) : '—', e.perM2 ? `${PM(e.perM2.lo)} – ${PM(e.perM2.hi)}` : '');
    kpi(3, 'Smeta_holat', `${tr('Manbali narxlar ulushi')}: ${Math.round(src * 100)} %`, tr(e.complete ? 'taxminiy' : 'toʻliq emas'), e.complete ? '' : tf2(tr('${n} band narxsiz'), { n: e.unpriced }), !e.complete);
    o.push('</g>', hr(vx, vx + vw, ky + kh + 1));
    // C) xarajat tuzilmasi — butun = 100 % chiziq, boʻlaklar orasida oq oraliq, yorliqlar ostida
    const sy = ky + kh + 6, bh = 4.2;
    o.push('<g id="Xarajat_tuzilmasi">', T(vx, sy, tr('Xarajat tuzilmasi'), 3, { b: true }), T(vx + vw, sy, `${sumLabel(c, tr)} · ${tr('oʻrta')}`, 2.3, { a: 'end', c: MUT }));
    if (base > 0) {
      let x = vx; const byy = sy + 2.5;
      for (const s of e.secs) {
        const w = (s.sum.mid / base) * vw; if (!(w > 0)) { continue; }
        const pcs = `${sp((s.sum.mid / base) * 100, s.sum.mid / base < 0.1 ? 1 : 0)} %`;
        o.push(`<rect data-cost-share="${s.id}" x="${n2(x)}" y="${n2(byy)}" width="${n2(w)}" height="${n2(bh)}" fill="${SEC_COL[s.id]}" stroke="#ffffff" stroke-width="0.5"/>`);
        if (w > 14) o.push(T(x + 0.6, byy + bh + 3.2, fit(tr(s.name), w - 1.5, 2.2), 2.2), T(x + 0.6, byy + bh + 6, `${pcs} · ${mlnC(s.sum.mid, c)}`, 2.1, { c: MUT, m: true }));
        x += w;
      }
    }
    o.push('</g>');
    // D) jadval — booktabs
    const ty = sy + 16, headH = 8, th = vy + vh - ty;
    const rh = Math.max(2.6, Math.min(5, (th - headH) / rows.length)), fs = Math.min(2.6, rh * 0.56);
    const C = [0.44, 0.13, 0.08, 0.14, 0.06, 0.06, 0.06, 0.03].map(c => c * vw);   // band · birlik · hajm · birlik narxi · past · oʻrta · yuqori · belgi
    const X = C.reduce<number[]>((a, w) => [...a, a[a.length - 1] + w], [vx]);
    const txt = (x: number, y: number, s: string, a: 'start' | 'end' = 'start', b = false, col = INK, m = false) => `<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(fs)}"${a === 'end' ? ' text-anchor="end"' : ''}${b ? ' font-weight="700"' : ''}${m ? ` ${MONO}` : ''} fill="${col}">${esc(s)}</text>`;
    o.push('<g id="Smeta_jadvali">', hr(vx, vx + vw, ty, INK, 0.35));
    const h1 = ty + headH * 0.42, h2 = ty + headH * 0.84;
    o.push(T(X[0], h2, tr('Band'), 2.3, { c: MUT }), T(X[1], h2, tr('Birlik'), 2.3, { c: MUT }), T(X[3] - 1.5, h2, tr('Hajm'), 2.3, { a: 'end', c: MUT }), T(X[4] - 1.5, h2, tr(c ? 'Birlik narxi, $' : 'Birlik narxi, soʻm'), 2.3, { a: 'end', c: MUT }),
      T(X[7] - 1.5, h1, sumLabel(c, tr), 2.3, { a: 'end', c: MUT }), hr(X[4] + 2, X[7] - 1.5, h1 + 1.1, RULE, 0.15),
      T(X[5] - 1.5, h2, tr('past'), 2.3, { a: 'end', c: MUT }), T(X[6] - 1.5, h2, tr('oʻrta'), 2.3, { a: 'end', c: MUT }), T(X[7] - 1.5, h2, tr('yuqori'), 2.3, { a: 'end', c: MUT }), T(X[8], h2, tr('Belgi'), 2.3, { a: 'end', c: MUT }),
      hr(vx, vx + vw, ty + headH, INK, 0.2));
    let y = ty + headH;
    for (const r of rows) {
      const by = y + rh * 0.68, strong = r.kind === 'sec' || r.kind === 'total' || r.kind === 'base' || r.kind === 'pcthead';
      if (r.kind === 'total') o.push(hr(vx, vx + vw, y + 0.2, INK, 0.35));
      if (r.kind === 'base') o.push(hr(vx, vx + vw, y + 0.2, INK, 0.2));
      const nm = r.kind === 'pct' ? `${tr(r.n)}${r.pct != null ? ` — ${sp(r.pct, Number.isInteger(r.pct) ? 0 : 1)} %` : ''}` : tr(r.n);
      o.push(`<g data-cost-row="${r.kind}:${r.k}">`);
      if (r.kind === 'sec') o.push(`<rect x="${n2(vx)}" y="${n2(y + rh * 0.3)}" width="${n2(rh * 0.42)}" height="${n2(rh * 0.42)}" fill="${SEC_COL[r.sec!]}"/>`);
      o.push(txt(X[0] + (r.kind === 'line' || r.kind === 'pct' ? 4 : r.kind === 'sec' ? rh * 0.42 + 1.4 : 0), by, fit(nm, C[0] - 6, fs), 'start', strong));
      if (r.kind === 'sec' && r.share != null && r.sum) o.push(txt(X[4] - 1.5, by, `${sp(r.share * 100, r.share < 0.1 ? 1 : 0)} %`, 'end', false, MUT, true));
      if (r.kind === 'line') {
        o.push(txt(X[1], by, fit(tr(r.u ?? ''), C[1] - 2, fs), 'start', false, MUT), txt(X[3] - 1.5, by, sp(r.q ?? 0, (r.q ?? 0) < 100 ? 1 : 0), 'end', false, INK, true),
          txt(X[4] - 1.5, by, r.p ? (r.p.lo === r.p.hi ? priceC(r.p.lo, c) : `${priceC(r.p.lo, c)}–${priceC(r.p.hi, c)}`) : '—', 'end', false, r.p ? INK : MUT, true), txt(X[8], by, r.tag ?? '', 'end', false, MUT, true));
      }
      if (r.kind !== 'pcthead') {
        if (r.sum) o.push(txt(X[5] - 1.5, by, mlnC(r.sum.lo, c), 'end', strong, INK, true), txt(X[6] - 1.5, by, mlnC(r.sum.mid, c), 'end', strong, INK, true), txt(X[7] - 1.5, by, mlnC(r.sum.hi, c), 'end', strong, INK, true));
        else o.push(txt(X[6] - 1.5, by, '—', 'end', false, MUT));
      }
      o.push('</g>');
      if (r.kind === 'line' || r.kind === 'pct') o.push(hr(vx + 4, vx + vw, y + rh, '#ecebe7', 0.12));
      y += rh;
    }
    o.push(hr(vx, vx + vw, y, INK, 0.35), '</g>');
    return o.join('');
  };

  const side = (x: number, y: number, w: number, yMax: number): string => {
    const o: string[] = []; let yy = y + 3;
    const head = (t: string) => { if (yy > yMax) return; o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="2.8" font-weight="700" fill="#1d1d1b">${esc(t)}</text>`); yy += 4.4; };
    const line = (t: string, fs = 2.4, col = '#1d1d1b') => { for (const s of wrap(t, w, fs)) { if (yy > yMax) return; o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="${fs}" fill="${col}">${esc(s)}</text>`); yy += fs * 1.45; } };
    head(tr('Manba'));
    line(tr('M — manbali narx')); line(tr('P — eʼlon, taxmin yoki namuna foiz')); line(tr('F — oʻz narxingiz'));
    yy += 2; head(tr('Uy-joy sinfi'));
    line(tr(CLASS0[e.cls].n), 2.6);
    if (e.sale) line(c ? `${tr('Sotuv narxi, yangi uy, 1 m²')}: ${sp(e.sale.lo / c)}–${sp(e.sale.hi / c)} $` : `${tr('Sotuv narxi, yangi uy, 1 m²')}: ${mln(e.sale.lo)}–${mln(e.sale.hi)} ${tr('mln soʻm')}`);
    if (e.cls !== 'komfort') line(tr('Qurilish narxi komfort narxidan sinf nisbati bilan hisoblangan (P); oʻz narxingizni kiritsangiz, u ustun.'), 2.2, '#6b6965');
    yy += 2; head(tr('Dollar kursi, soʻm'));
    line(`${sp(e.rate, Number.isInteger(e.rate) ? 0 : 2)}${e.rateAt ? ` · ${e.rateAt.split('-').reverse().join('.')}` : ''}`);
    if (e.region !== 1) { yy += 2; head(tr('Hudud koeffitsiyenti')); line(sp(e.region, 2)); }
    if (e.budget.hi > 0) { yy += 2; head(tr('Majburiyatlar taqsimoti')); line(`${tr('Investor ulushi')}: ${mlnC(e.investor.mid, c)} ${uMln(c, tr)}`); line(`${tr('Byudjet ulushi')}: ${mlnC(e.budget.mid, c)} ${uMln(c, tr)}`); }
    // 06.12 (B7): narx sanasi va QQS — bitta joyda
    yy += 2; head(tr('Narx sanasi va QQS'));
    if (e.stale.n) line(tf2(tr('${n} band narxi 6 oydan eski (eng eskisi ${d}) — smetaning ${p} %. Narxni yangilang yoki oʻzingiznikini kiriting.'), { n: e.stale.n, d: my(e.stale.oldest), p: sp(e.stale.share * 100, 0) }), 2.3, '#9a5b12');
    else line(tr('Hamma narxlar 6 oydan yangi.'), 2.3);
    line(tr(e.vatOn ? VAT_ON : VAT_OFF), 2.2, '#6b6965');
    yy += 2;
    if (!e.complete) line(tf2(tr('${n} band narxi topilmagan — summaga kirmagan.'), { n: e.unpriced }), 2.3, '#9a5b12');
    line(tr('Cheklovlar: bu ekspertizaga topshiriladigan smeta emas. Narxi topilmagan band summaga kirmaydi. Yer narxi hisobga olinmagan; koʻchirish — dastlabki baho, baholovchi xulosasi emas. Aniqroq natija uchun quruvchi narxlarini kiriting.'), 2.2, '#6b6965');
    return `<g id="Smeta_izohlar">${o.join('')}</g>`;
  };
  return { label: 'M —', name, legend, body: inset(body), side };
}

/* ---------- 04.12: Chizmadon (diagramma + jadval) va Excel — bir xil `costRows` dan ---------- */

/** Chizmadon jadvali: band, birlik, hajm, summa (oʻrta, mln soʻm), belgi; boʻlim va jami qatorlari bilan */
export function costTable(e: Estimate, tr: (s: string) => string = s => s): string[][] {
  const c = curOf(e), out: string[][] = [[tr('Band'), tr('Birlik'), tr('Hajm'), `${sumLabel(c, tr)} · ${tr('oʻrta')}`, tr('Belgi')]];
  for (const r of costRows(e)) {
    if (r.kind === 'pcthead') continue;
    const nm = r.kind === 'pct' ? `${tr(r.n)}${r.pct != null ? ` — ${sp(r.pct, Number.isInteger(r.pct) ? 0 : 1)} %` : ''}` : tr(r.n);
    out.push([r.kind === 'line' || r.kind === 'pct' ? `   ${nm}` : nm, r.kind === 'line' ? tr(r.u ?? '') : r.kind === 'sec' && r.sum ? `${sp((r.share ?? 0) * 100, (r.share ?? 0) < 0.1 ? 1 : 0)} %` : '', r.kind === 'line' ? sp(r.q ?? 0, (r.q ?? 0) < 100 ? 1 : 0) : '', r.sum ? mlnC(r.sum.mid, c) : '—', r.tag ?? '']);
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
  o.push(`<text x="0" y="${n2(h - 1)}" font-size="2.3" fill="#6b6965">${esc(`${tr('Jami')} · ${tr('Oʻrtacha')}: ${mlnC(e.total.mid, curOf(e))} ${uMln(curOf(e), tr)}`)}</text>`);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${n2(h)}" font-family="Archivo, Helvetica, Arial, sans-serif">${o.join('')}</svg>`, w, h };
}

/** Excel «Smeta» varagʻi: sonlar son boʻlib (soʻm va $), manba va sana bilan; sarlavha va yigʻma qatorlar qalin */
export function costXlsxRows(e: Estimate, tr: (s: string) => string = s => s): { rows: (string | number)[][]; bold: number[] } {
  // 10.12 (X7): xorijda asosiy ustunlar dollarda (sent bilan), qoʻshimcha ustun — soʻmda
  const c = curOf(e), U = uCur(c, tr), U2 = c ? tr('soʻm') : '$';
  const r1 = (v: number) => (c ? Math.round(v / c * 100) / 100 : Math.round(v)), usd = (v: number) => (c ? Math.round(v) : Math.round(v / e.rate));
  const PU = tr(c ? 'Birlik narxi, $' : 'Birlik narxi, soʻm');
  const rows: (string | number)[][] = [[tr('Band'), tr('Birlik'), tr('Hajm'), `${PU} · ${tr('past')}`, `${PU} · ${tr('yuqori')}`,
    `${tr('Summa')}, ${U} · ${tr('past')}`, `${tr('Summa')}, ${U} · ${tr('oʻrta')}`, `${tr('Summa')}, ${U} · ${tr('yuqori')}`, `${tr('Summa')}, ${U2} · ${tr('oʻrta')}`, tr('Belgi'), tr('Manba'), tr('Sana')]];
  const bold = [0], by = new Map(e.lines.map(l => [l.k, l]));
  for (const r of costRows(e)) {
    if (r.kind === 'pcthead') { rows.push([tr(r.n)]); bold.push(rows.length - 1); continue; }
    const S = r.sum, L = r.kind === 'line' ? by.get(r.k) : undefined, P = r.kind === 'pct' ? e.pct.find(p => p.k === r.k) : undefined;
    const nm = r.kind === 'pct' ? `${tr(r.n)}${r.pct != null ? ` — ${r.pct} %` : ''}${P?.sample ? ` (${tr('namuna')})` : ''}` : tr(r.n);
    rows.push([nm, L ? tr(L.u) : r.kind === 'sec' ? `${Math.round((r.share ?? 0) * 1000) / 10} %` : '', L ? Math.round(L.q * 10) / 10 : '', L?.p ? r1(L.p.lo) : '', L?.p ? r1(L.p.hi) : '',
      S ? r1(S.lo) : '—', S ? r1(S.mid) : '—', S ? r1(S.hi) : '—', S ? usd(S.mid) : '—', r.tag ?? '', L ? L.src : P ? P.src : '', L ? `${L.at}${L.stale ? ` (${tr('eskirgan')})` : ''}` : '']);
    if (r.kind !== 'line' && r.kind !== 'pct') bold.push(rows.length - 1);
  }
  rows.push([]);
  if (e.stale.n) rows.push([tf2(tr('${n} band narxi 6 oydan eski (eng eskisi ${d}) — smetaning ${p} %. Narxni yangilang yoki oʻzingiznikini kiriting.'), { n: e.stale.n, d: my(e.stale.oldest), p: Math.round(e.stale.share * 100) })]);
  rows.push([tr(e.vatOn ? VAT_ON : VAT_OFF)]);
  if (e.budget.hi > 0) { rows.push([tr('Investor ulushi'), U, '', '', '', r1(e.investor.lo), r1(e.investor.mid), r1(e.investor.hi), usd(e.investor.mid)]); rows.push([tr('Byudjet ulushi'), U, '', '', '', r1(e.budget.lo), r1(e.budget.mid), r1(e.budget.hi), usd(e.budget.mid)]); }
  rows.push([tr('Uy-joy sinfi'), tr(CLASS0[e.cls].n)]);
  if (e.sale) rows.push([tr('Sotuv narxi, yangi uy, 1 m²'), U, '', '', '', r1(e.sale.lo), r1(e.sale.mid), r1(e.sale.hi), usd(e.sale.mid), c ? e.saleT : CLASS0[e.cls].sale!.t, c ? e.saleSrc : CLASS0[e.cls].sale!.ref, c ? '' : CLASS0[e.cls].sale!.at]);   // xorijda — rasmiy statistika manbasi (intlmarket)
  rows.push([tr('Dollar kursi, soʻm'), '', e.rate, '', '', '', '', '', '', '', e.rateAt]);
  if (e.region !== 1) rows.push([tr('Hudud koeffitsiyenti'), '', e.region]);
  if (e.perM2) rows.push([tr('1 m² yalpi maydonga'), U, '', '', '', r1(e.perM2.lo), r1(e.perM2.mid), r1(e.perM2.hi), usd(e.perM2.mid)]);
  rows.push([`${tr('Manbali narxlar ulushi')}, %`, '', Math.round(sourcedShare(e) * 1000) / 10]);
  if (!e.complete) rows.push([tf2(tr('${n} band narxi topilmagan — summaga kirmagan.'), { n: e.unpriced })]);
  rows.push([tr('Cheklovlar: bu ekspertizaga topshiriladigan smeta emas. Narxi topilmagan band summaga kirmaydi. Yer narxi hisobga olinmagan; koʻchirish — dastlabki baho, baholovchi xulosasi emas. Aniqroq natija uchun quruvchi narxlarini kiriting.')]);
  return { rows, bold };
}
