/**
 * Albom (TIA) sahifasi «Sezgirlik va SWOT» — jonli loyiha hisobidan (17.12, albom kanvasi R13Sezgir dan).
 * Chapda iqtisodiy zaxira (klassik jadval) va hisoblanmagan tahlillar; markazda katta chizma — Labning oʻz «Cheklovlar rejasi»;
 * oʻngda foyda ÷ tushum jadvali (diverging: foyda koʻk, zarar qizil, nolda kulrang, ikki tomon bir masshtabda; qalin chiziq — zarar chegarasi,
 * ramka — hozirgi hisob), rang kaliti va sotuv / zararsizlik narxi chizigʻi; pastda SWOT 2 × 2 (Lab qoidalari, `swot()`; boʻsh kvadrant chiqmaydi).
 * Hisoblar — Lab `sensitivity()` va `feasibility()`; bu yerda faqat chiziladi.
 */
import type { Feas } from '../../core/feas';
import type { Sens } from '../../core/sensitivity';
import type { PlanMap } from '../materials';
import { INK, MUT, PAPER, RULE, TUSH, NEG, MID, PW, PH, n2, num, tx, tw, para, ktable, wrap } from './uslub';
import { chizgich } from './akso';

type Tr = (s: string) => string;
const tf = (s: string, v: Record<string, string | number>) => s.replace(/\$\{(\w+)\}/g, (_m, k: string) => String(v[k]));

/* ---------- OKLab interpolyatsiya (dataviz: ikki qutb + neytral oʻrta) ---------- */
const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
function oklab(h: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
function hex(L: number, a: number, b: number): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  const f = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  return '#' + rgb.map(c => Math.max(0, Math.min(255, Math.round(f(c) * 255))).toString(16).padStart(2, '0')).join('');
}
const OK_MID = oklab(MID), OK_POS = oklab(TUSH), OK_NEG = oklab(NEG);
/** foyda ÷ tushum → rang va yorugʻlik (L < 0,62 — oq yozuv); mx — toʻyingan rang chegarasi */
export function divCol(m: number, mx = 0.37): { c: string; L: number } {
  const t = Math.min(1, Math.abs(m) / mx), B = m >= 0 ? OK_POS : OK_NEG, L = OK_MID.map((a, i) => a + (B[i] - a) * t) as [number, number, number];
  return { c: hex(...L), L: L[0] };
}
const pct = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' %';

/** foyda ÷ tushum jadvali (qatorlar — narx, ustunlar — qurilish narxi), oʻlchami bilan */
function matrix(S: Sens, x: number, y: number, cs: number, lw: number, th: number, tr: Tr): { svg: string; w: number; h: number } {
  const rows = [...S.grid].sort((a, b) => b[0].p - a[0].p).map(r => [...r].sort((a, b) => a.c - b.c)), C = rows[0]?.map(c => c.c) ?? [];
  const X = (j: number) => x + lw + j * cs, Y = (i: number) => y + th + i * cs, o: string[] = [];
  C.forEach((c, j) => o.push(tx(X(j) + cs / 2, y + th - 7, pct(c), { fs: 8.5, c: c === 0 ? INK : MUT, a: 'middle' })));
  rows.forEach((row, i) => {
    const p = row[0].p;
    o.push(tx(x + lw - 7, Y(i) + cs / 2 + 3, pct(p), { fs: 8.5, c: p === 0 ? INK : MUT, a: 'end' }));
    row.forEach((cell, j) => {
      const m = cell.m, base = p === 0 && cell.c === 0;
      if (m == null) { o.push(`<rect x="${n2(X(j))}" y="${n2(Y(i))}" width="${cs}" height="${cs}" fill="#ffffff" stroke="${RULE}" stroke-width=".6"/>`); return; }
      const D = divCol(m);
      o.push(`<rect x="${n2(X(j))}" y="${n2(Y(i))}" width="${cs}" height="${cs}" fill="${D.c}" stroke="${PAPER}" stroke-width="1"><title>${esc2(tf(tr('Narx ${p}, qurilish ${c}: ${m} %'), { p: pct(p), c: pct(cell.c), m: num(m * 100, 1) }))}</title></rect>`);
      o.push(tx(X(j) + cs / 2, Y(i) + cs / 2 + 3.5, num(m * 100, 1), { fs: base ? 10.5 : 9.5, w: base ? 600 : 400, c: D.L < 0.62 ? '#ffffff' : INK, a: 'middle' }));
      if (base) o.push(`<rect x="${n2(X(j) + 2)}" y="${n2(Y(i) + 2)}" width="${cs - 4}" height="${cs - 4}" fill="none" stroke="#ffffff" stroke-width="1.6"/>`);
    });
  });
  // zarar chegarasi: foyda belgisi oʻzgaradigan qoʻshni kataklar orasida qalin chiziq
  const mv = (i: number, j: number) => rows[i][j].m ?? 0; let d = '';
  for (let i = 0; i < rows.length; i++) for (let j = 0; j < C.length; j++) {
    if (j + 1 < C.length && (mv(i, j) >= 0) !== (mv(i, j + 1) >= 0)) d += `M${n2(X(j + 1))} ${n2(Y(i))}V${n2(Y(i + 1))}`;
    if (i + 1 < rows.length && (mv(i, j) >= 0) !== (mv(i + 1, j) >= 0)) d += `M${n2(X(j))} ${n2(Y(i + 1))}H${n2(X(j + 1))}`;
  }
  if (d) o.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="square"/>`);
  return { svg: o.join(''), w: lw + cs * C.length, h: th + cs * rows.length };
}
const esc2 = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** rang kaliti: −20 … +36 % */
function key(x: number, y: number, W: number, tr: Tr): string {
  const a = -0.2, b = 0.36, X = (v: number) => x + (v - a) / (b - a) * W, n = 56, o: string[] = [];
  for (let i = 0; i < n; i++) { const v0 = a + (b - a) * i / n; o.push(`<rect x="${n2(X(v0))}" y="${n2(y)}" width="${n2(W / n + 0.4)}" height="7" fill="${divCol(v0 + (b - a) / n / 2).c}"/>`); }
  for (const [v, t] of [[-0.2, '−20 %'], [0, '0'], [0.1, '+10 %'], [0.2, '+20 %'], [0.3, '+30 %']] as const)
    o.push(`<line x1="${n2(X(v))}" y1="${n2(y + 7)}" x2="${n2(X(v))}" y2="${n2(y + 10)}" stroke="${INK}" stroke-width=".6"/>` + tx(X(v), y + 19, t, { fs: 8, c: v === 0 ? INK : MUT, a: v === -0.2 ? 'start' : 'middle' }));
  o.push(tx(X(-0.1), y + 19, tr('zarar'), { fs: 8, c: NEG, a: 'middle' }));
  return o.join('');
}

/** sotuv narxi va zararsizlik narxi, mln / m²: kulrang oʻq, eʼlon oraligʻi, zaxira — ingichka koʻk chiziq */
function priceLine(f: Feas, x: number, y0: number, W: number, tr: Tr): { svg: string; h: number } | null {
  const p = f.rev.find(r => r.k === 'res')?.p, be = f.breakEven; if (!p || !be || !(p.mid > 0)) return null;
  const cur = f.cur, k = cur ? 1 / cur : 1e-6, u = tr(cur ? '$ / m²' : 'mln soʻm / m²');
  const vs = [p.lo, p.hi, p.mid, be.mid].map(v => v * k), lo0 = Math.floor(Math.min(...vs) * 0.92), hi0 = Math.ceil(Math.max(...vs) * 1.05);
  const X = (v: number) => x + 3 + (v * k - lo0) / Math.max(1e-9, hi0 - lo0) * (W - 6), y = y0 + 24, xa = X(be.mid), xb = X(p.mid), o: string[] = [];
  o.push(`<rect x="${n2(x + 3)}" y="${n2(y - 3)}" width="${n2(W - 6)}" height="6" fill="${MID}"/>`);
  if (p.hi > p.lo) o.push(`<rect x="${n2(X(p.lo))}" y="${n2(y - 3)}" width="${n2(X(p.hi) - X(p.lo))}" height="6" fill="#d3d4cd"/>`);
  if (xb > xa) o.push(`<rect x="${n2(xa)}" y="${n2(y - 1.2)}" width="${n2(xb - xa)}" height="2.4" fill="${TUSH}"/>`);
  const st = Math.max(1, Math.round((hi0 - lo0) / 6));
  for (let v = lo0; v <= hi0; v += st) o.push(`<line x1="${n2(X(v / k))}" y1="${n2(y + 3)}" x2="${n2(X(v / k))}" y2="${n2(y + 6)}" stroke="${INK}" stroke-width=".6"/>` + tx(X(v / k), y + 16, num(v), { fs: 8, c: MUT, a: v + st > hi0 ? 'end' : v === lo0 ? 'start' : 'middle' }));
  const zx = (p.mid - be.mid) / p.mid * 100;
  o.push(`<path d="M${n2(xa)} ${n2(y + 22)}V${n2(y + 26)}H${n2(xb)}V${n2(y + 22)}" fill="none" stroke="${INK}" stroke-width=".7"/>`);
  o.push(tx((xa + xb) / 2, y + 36, tf(tr(zx >= 0 ? 'zaxira ${v} %' : 'yetishmaydi ${v} %'), { v: num(Math.abs(zx), 2) }), { fs: 8.5, w: 600, a: 'middle', c: zx >= 0 ? INK : NEG }));
  o.push(`<circle cx="${n2(xb)}" cy="${n2(y)}" r="4.2" fill="${TUSH}" stroke="${PAPER}" stroke-width="1.2"/><circle cx="${n2(xa)}" cy="${n2(y)}" r="4.2" fill="#fff" stroke="${NEG}" stroke-width="1.8"/>`);
  const ta = tf(tr('zararsizlik ${v}'), { v: num(be.mid * k, 2) }), tb = tf(tr('sotuv ${v}'), { v: num(p.mid * k, 1) });
  const close = (tw(ta, 8.5, 600) + tw(tb, 8.5, 600)) / 2 + 8 > Math.abs(xb - xa), la = xa <= xb ? 'end' : 'start', lb = xa <= xb ? 'start' : 'end';
  o.push(tx(xb + (close ? (lb === 'start' ? -6 : 6) : 0), y - 9, tb, { fs: 8.5, w: 600, a: close ? lb : 'middle' }));
  o.push(tx(xa + (close ? (la === 'end' ? 6 : -6) : 0), y - 9, ta, { fs: 8.5, w: 600, a: close ? la : 'middle' }));
  o.push(tx(x + 3, y + 52, u + (p.hi > p.lo ? '; ' + tf(tr('kulrang tasma: narx oraligʻi ${a}–${b}'), { a: num(p.lo * k, 1), b: num(p.hi * k, 1) }) : ''), { fs: 8, c: MUT }));
  return { svg: o.join(''), h: 80 };
}

export interface SwotQ { k: 'S' | 'W' | 'O' | 'T'; items: string[] }
export interface SezIn { f: Feas; S: Sens; swot: SwotQ[] | null; missing: string[]; map: PlanMap | null }

export function sezPage(Z: SezIn, tr: Tr): string {
  const { f, S } = Z, o: string[] = [], cur = f.cur, U = (v: number) => (cur ? v / cur / 1e6 : v / 1e9), unit = tr(cur ? 'mln $' : 'mlrd soʻm');
  const LW = 208, MX = 228, RX = PW - 220, RW = PW - RX, MW = RX - MX - 16;
  /* chap ustun */
  const pb = S.priceBreak, cb = S.costBreak;
  const ld = S.base > 0 ? tf(tr('Foyda narx va qiymat oʻzgarishiga qanchalik chidaydi, uchastkani nimalar cheklaydi. Sotuv narxi ${p} % tushsa yoki qurilish ${c} % qimmatlasa, foyda nolga tushadi.'), { p: pb != null ? num(pb, 2) : '—', c: cb != null ? num(cb, 1) : '—' })
    : tr('Hozirgi narxlarda loyiha zarar koʻradi: foyda nolga chiqishi uchun sotuv narxi oshishi yoki qurilish arzonlashishi kerak.');
  const L = para(0, 0, LW, ld, { fs: 12, lh: 18 }); o.push(L.svg);
  const p = f.rev.find(r => r.k === 'res')?.p, be = f.breakEven, pu = tr(cur ? '$/m²' : 'mln soʻm/m²'), pk = cur ? 1 / cur : 1e-6;
  const rz: (string | number | undefined)[][] = [];
  if (p) rz.push([tr('Sotuv narxi'), pu, num(p.mid * pk, 1)]);
  if (be) rz.push([tr('Zararsizlik narxi'), pu, num(be.mid * pk, 2)]);
  if (pb != null) rz.push([tr('Narx tushsa'), '%', num(pb, 2)]);
  if (cb != null) rz.push([tr('Qurilish qimmatlasa'), '%', num(cb, 1)]);
  rz.push([tr(f.land ? 'Foyda, yerdan keyin' : 'Foyda, yersiz'), unit, num(U(S.base), 1)]);
  if (f.mRev != null) rz.push([tr('Rentabellik'), tr('% tushum'), num(f.mRev * 100, 1)]);
  const TZ = ktable(0, Math.max(L.h + 24, 150), LW, tr('Iqtisodiy zaxira'), rz, { c3: 40 }); o.push(TZ.svg);
  let ly = Math.max(L.h + 24, 150) + TZ.h + 6;
  const zc = para(0, ly, LW, tr('Zaxira: foyda nolga tushadigan oʻzgarish.') + (f.land ? '' : ' ' + tr('Yer toʻlovi kiritilmagan.')), { fs: 9.5, lh: 13, c: MUT }); o.push(zc.svg); ly += zc.h + 22;
  if (Z.missing.length) {
    o.push(tx(0, ly + 11, tr('Hali hisoblanmagan'), { fs: 11, w: 600 }) + `<line x1="0" y1="${n2(ly + 17)}" x2="${LW}" y2="${n2(ly + 17)}" stroke="${INK}" stroke-width=".8"/>`); ly += 17;
    for (const m of Z.missing.slice(0, 6)) { o.push(tx(0, ly + 13, tr(m), { fs: 10 }) + `<line x1="0" y1="${n2(ly + 19)}" x2="${LW}" y2="${n2(ly + 19)}" stroke="${RULE}" stroke-width=".7"/>`); ly += 19; }
    o.push(para(0, ly + 4, LW, tr('Ular hisoblangach SWOT oʻzgaradi.'), { fs: 9.5, lh: 13, c: MUT }).svg);
  }
  /* markaz: Labning cheklovlar rejasi, belgilari — oʻng yonida */
  const MH = 408;
  if (Z.map) {
    // mazmuni butunicha sigʻadi, katakning qolgan qismida atrof koʻrinadi (22.12: ikki chetda keng oq yoʻl qolardi). Yirikligi katakdan kelib
    // chiqadi, standart masshtab emas — son oʻrniga chizgʻich (oldin varaqdagi «M 1:10 000» yozilib qolardi, aslida ≈ 1:12 600 edi)
    const M = Z.map, vb = M.vb, KW = 500, k = Math.min(KW / vb[2], MH / vb[3]), vw = KW / k, vh = MH / k, LX = MX + KW + 18, LGW = MX + MW - LX;
    o.push(`<svg x="${MX}" y="0" width="${KW}" height="${MH}" viewBox="${[vb[0] + (vb[2] - vw) / 2, vb[1] + (vb[3] - vh) / 2, vw, vh].map(n2).join(' ')}" overflow="hidden"><rect x="-9999" y="-9999" width="19998" height="19998" fill="#ffffff"/>${M.svg}</svg>`,
      `<rect x="${MX}" y="0" width="${KW}" height="${MH}" fill="none" stroke="${INK}" stroke-width=".6"/>`, tx(LX, 11, tr('Cheklovlar rejasi'), { fs: 11, w: 600 }));
    let ly2 = 30;
    for (const q of (M.legend ?? []).filter(q => q.type !== 'text').slice(0, 12)) {
      const ls = wrap(q.label, (LGW - 26) / 0.9, 9.5); if (ly2 + ls.length * 12 > MH - 44) break;
      o.push(q.type === 'line' || q.type === 'dash' ? `<line x1="${LX}" y1="${n2(ly2 - 3.5)}" x2="${LX + 18}" y2="${n2(ly2 - 3.5)}" stroke="${q.stroke ?? q.fill ?? INK}" stroke-width="1.4"${q.type === 'dash' ? ' stroke-dasharray="3 2"' : ''}/>`
        : `<rect x="${LX}" y="${n2(ly2 - 8.5)}" width="18" height="10" fill="${q.fill ?? '#fff'}" stroke="${q.stroke ?? RULE}" stroke-width=".5"/>`);
      ls.forEach((l, i) => o.push(tx(LX + 26, ly2 + i * 12, l, { fs: 9.5 }))); ly2 += ls.length * 12 + 5;
    }
    if (M.scale) o.push(chizgich(LX, MH - 4, k * 1000 / M.scale, Math.min(150, LGW - 24), tr).svg);
  }

  /* oʻng ustun: matritsa, kalit, narx chizigʻi */
  o.push(tx(RX, 11, tr('Foyda tushumga nisbatan, %'), { fs: 11, w: 600 }));
  o.push(para(RX, 16, RW, tr('Ustunlarda qurilish narxi, qatorlarda sotuv narxi oʻzgarishi.'), { fs: 9.5, lh: 13, c: MUT }).svg);
  const Mt = matrix(S, RX - 4, 46, 34, 40, 30, tr); o.push(Mt.svg);
  let ry = 46 + Mt.h + 8; o.push(key(RX, ry, Math.min(RW, 220), tr)); ry += 30;
  const kc = para(RX, ry, RW, tr('Koʻk: foyda, qizil: zarar, qalin chiziq zarar chegarasi; ramka: hozirgi hisob.'), { fs: 9.5, lh: 13, c: MUT }); o.push(kc.svg); ry += kc.h + 18;
  const PL = priceLine(f, RX, ry + 4, Math.min(RW, 220), tr);
  if (PL) { o.push(tx(RX, ry + 4, tr('Sotuv va zararsizlik narxi'), { fs: 11, w: 600 }) + PL.svg); }
  /* SWOT 2 × 2 */
  const SY = Math.max(MH + 28, ry + (PL ? 96 : 0)), qw = (PW - MX - 28) / 2, NAME: Record<string, string> = { S: tr('Kuchli tomonlar'), W: tr('Zaif tomonlar'), O: tr('Imkoniyatlar'), T: tr('Tahdidlar') };
  if (Z.swot) {
    const by = (k: string) => Z.swot!.find(q => q.k === k)?.items ?? [];
    // 22.12 (egasi): boʻsh kvadrant «0» bilan chiqmaydi — qatordagi qoʻshnisi butun kenglikni oladi, bandlari ikki ustunda; qator boʻsh boʻlsa — qator ham yoʻq
    const rows = ([['S', 'W'], ['O', 'T']] as const).map(r => r.filter(k => by(k).length)).filter(r => r.length);
    /** qator kvadrantlari: oʻrni, eni va ustunlari (har ustunda koʻpi bilan n band) */
    const quads = (r: readonly string[], n: number) => r.map((k, i) => { const items = by(k), wide = r.length === 1, h = wide ? Math.min(n, Math.ceil(items.length / 2)) : n;
      return { k, items, x: MX + i * (qw + 28), w: wide ? PW - MX : qw, cols: wide ? [items.slice(0, h), items.slice(h, 2 * h)] : [items.slice(0, h)] }; });
    const more = (q: { items: string[]; cols: string[][] }) => q.items.length - q.cols.reduce((t, c) => t + c.length, 0);
    const cut = (t: string, ml: number) => { const ls = wrap(t, qw, 10); return ls.length > ml ? [...ls.slice(0, ml - 1), ls[ml - 1].replace(/\s*\S*$/, '') + '…'] : ls; };
    const heights = (ns: number[], ml: number) => rows.map((r, i) => Math.max(...quads(r, ns[i]).map(q => 22 + Math.max(...q.cols.map(c => c.reduce((t, it) => t + cut(it, ml).length * 13 + 8, 0))) + (more(q) ? 16 : 0))));
    // har qatorga alohida band soni (6 → 2): eng koʻp band koʻrinadigan taqsimot, teng boʻlsa — tekisrogʻi. Ikki qatorli band maʼnoni saqlaydi (masalan
    // «Konservatsiya»): avval bandlar 3, keyin 2 tagacha kamayadi («va yana N ta»), eng oxirida har biri bitta qatorga qisqaradi; pastki hoshiyaga 8 gacha kirishi mumkin
    const hid = (ns: number[]) => rows.reduce((t, r, i) => t + quads(r, ns[i]).reduce((v, q) => v + more(q), 0), 0), far = (ns: number[]) => Math.max(...ns) - Math.min(...ns);
    const sets = (lo: number) => { const a = [6, 5, 4, 3, 2].filter(n => n >= lo); return a.flatMap(x => a.map(y => [x, y])).sort((p, q) => hid(p) - hid(q) || far(p) - far(q)); };
    let NS = [2, 2], ML = 1, rowsH = heights(NS, ML);
    for (const { ns, ml } of [...[3, 2].flatMap(lo => sets(lo).map(ns => ({ ns, ml: 2 }))), ...sets(2).map(ns => ({ ns, ml: 1 }))]) {
      const h = heights(ns, ml); if (SY + h.reduce((t, v) => t + v + 12, -12) <= PH + 8) { NS = ns; ML = ml; rowsH = h; break; }
    }
    rows.forEach((r, row) => quads(r, NS[row]).forEach(q => {
      const y = SY + (row ? rowsH[0] + 12 : 0);
      o.push(tx(q.x, y + 11, NAME[q.k], { fs: 11, w: 600 }) + tx(q.x + q.w, y + 11, String(q.items.length), { fs: 10, c: MUT, a: 'end' }) + `<line x1="${n2(q.x)}" y1="${n2(y + 17)}" x2="${n2(q.x + q.w)}" y2="${n2(y + 17)}" stroke="${INK}" stroke-width=".8"/>`);
      let past = y + 17;
      q.cols.forEach((c, j) => {
        const x = q.x + j * (qw + 28); let yy = y + 17;
        for (const t of c) {
          const ls = cut(t, ML);
          ls.forEach((l, i) => o.push(tx(x, yy + 14 + i * 13, l, { fs: 10 })));
          yy += ls.length * 13 + 8;
          o.push(`<line x1="${n2(x)}" y1="${n2(yy)}" x2="${n2(x + qw)}" y2="${n2(yy)}" stroke="#e3e3de" stroke-width=".7"/>`);
        }
        past = Math.max(past, yy);
      });
      if (more(q)) o.push(tx(q.x, past + 13, tf(tr('va yana ${n} ta'), { n: more(q) }), { fs: 9.5, c: MUT }));
    }));
  }
  return `<g font-family="Archivo, Arial, sans-serif">${o.join('')}</g>`;
}
