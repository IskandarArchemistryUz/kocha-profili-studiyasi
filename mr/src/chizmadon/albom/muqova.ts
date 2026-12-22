/**
 * Albom muqovasi (18.12, kanvasdagi R1Muqova uslubida, jonli loyihadan): tepada render yoki fasadli aksonometriya — uni Chizmadon oʻzi
 * qoʻyadi («Loyiha albomi», la-muqova varagʻi); shu modul pastki qismini chizadi: chapda loyiha nomi, albom turi va qurilish izi
 * (figura-fon), oʻngda besh asosiy koʻrsatkich (Lab TIK) va mundarija — Chizmadon sahifalash natijasidan, haqiqiy varaq raqamlari bilan;
 * pastda kolontitul. Ulkan raqam yoʻq, rang yoʻq.
 * Birlik — varaq eni 1680 (kanvas pikseli); balandlik katak nisbatidan.
 */
import { tf } from '../../i18n';
import type { TepRow } from '../../core/tep';
import { INK, MUT, G3, n2, num, tx, tw } from './uslub';

type Tr = (s: string) => string;
type XY = [number, number];
export interface MuqIn {
  tep: TepRow[]; name: string;
  /** uchastka halqalari va bino izlari (mahalliy metr, x — sharq, y — shimol) */
  site: XY[][]; blds: XY[][];
}
export interface MuqToc { n: number; t: string }
/** album.ts dan (varaq konteksti): mundarija, albom loyiha satri («Nom · joy»), albom darajasi */
export interface MuqCtx { toc: MuqToc[]; proj: string; lvl: string | null; date?: Date }
export interface MuqCalc { name: string; place: string; sub: string; foot: string; kpi: { k: string; v: string }[]; cap: string }

/** sarlavha, albom turi, koʻrsatkichlar, qurilish izi izohi */
export function muqCalc(X: MuqIn, C: MuqCtx, tr: Tr): MuqCalc {
  const v = (n: string) => { const r = X.tep.find(q => q.name === n)?.v; return typeof r === 'number' && Number.isFinite(r) ? r : 0; };
  // albom loyiha satri «Nom · joy»; nom oʻrnida albomning sukut nomi («Taqdimot albomi») boʻlsa — loyiha nomi
  const [nm0, ...pl] = (C.proj || '').split(' · ').map(s => s.trim()).filter(Boolean), nm = nm0 && nm0 !== 'Taqdimot albomi' && nm0 !== tr('Taqdimot albomi') ? nm0 : '';
  const ha = v('Uchastka maydoni'), nb = v('Binolar (seksiyalar) soni'), gfa = v('Umumiy qavatlar maydoni (GFA, yer usti)'), apt = v('Kvartiralar soni'), pop = v('Aholi');
  const kpi: MuqCalc['kpi'] = [];
  if (ha > 0) kpi.push({ k: tr('Uchastka'), v: tf(tr('${a} ga'), { a: num(ha, 2) }) });
  if (nb > 0) kpi.push({ k: tr('Binolar'), v: tf(tr('${n} ta'), { n: num(nb) }) });
  if (gfa > 0) kpi.push({ k: tr('Umumiy maydon'), v: `${num(gfa)} m²` });
  if (apt > 0) kpi.push({ k: tr('Kvartiralar'), v: num(apt) });
  if (pop > 0) kpi.push({ k: tr('Aholi'), v: tf(tr('${p} kishi'), { p: num(pop) }) });
  const kind = C.lvl === 'tia' ? ['Texnik-iqtisodiy asoslash albomi', 'Texnik-iqtisodiy asoslash'] : C.lvl === 'batafsil' ? ['Master reja albomi', 'Master reja'] : ['Loyiha albomi', 'Loyiha albomi'];
  const sub = `${tr(apt > 0 ? 'Turar joy mavzesi' : 'Mavze')}. ${tr(kind[0])}`;
  let cap = '';
  const pts = X.site.flat().length ? X.site.flat() : X.blds.flat();
  if (pts.length) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), r5 = (d: number) => Math.max(5, Math.round(d / 5) * 5);
    cap = tf(tr('Qurilish izi. Uchastka ${a} × ${b} m, shimol tepada.'), { a: num(r5(Math.max(...xs) - Math.min(...xs))), b: num(r5(Math.max(...ys) - Math.min(...ys))) });
  }
  return { name: nm || X.name, place: pl.join(', '), sub, foot: tr(kind[1]), kpi, cap };
}

export interface TocLay { fs: number; cols: number; rows: number; colW: number; items: MuqToc[]; more: number }
/** mundarija toʻri: hamma nom sigʻadigan eng katta shrift, keyin eng kam ustun; boʻlmasa — eng kam nom qisqaradigani;
 *  qatorlar ham sigʻmasa — oxirida «… yana N sahifa» */
export function tocLayout(items: MuqToc[], w: number, h: number, kw: number, gap = 20): TocLay {
  const N = items.length;
  let best: (TocLay & { bad: number }) | null = null;
  for (const fs of [14, 13, 12, 11, 10]) {
    const lh = fs * 1.5, rmax = Math.floor(h / lh), numW = fs * 2.2;
    for (const cols of [3, 4, 5]) {
      const colW = (w - (cols - 1) * gap) / cols, rows = Math.ceil(N / cols);
      if (rows > rmax) continue;
      const bad = items.filter(it => tw(it.t, fs) * kw > colW - numW).length;
      if (!bad) return { fs, cols, rows, colW, items, more: 0 };
      if (!best || bad < best.bad) best = { fs, cols, rows, colW, items, more: 0, bad };
    }
  }
  if (best) { const { bad: _b, ...L } = best; void _b; return L; }
  const fs = 10, cols = 5, rows = Math.max(1, Math.floor(h / (fs * 1.5))), cap = cols * rows;
  return { fs, cols, rows, colW: (w - (cols - 1) * gap) / cols, items: N > cap ? items.slice(0, cap - 1) : items, more: N > cap ? N - cap + 1 : 0 };
}
const cut = (s: string, w: number, fs: number, kw: number): string => {
  if (tw(s, fs) * kw <= w) return s;
  let t = s; while (t.length > 1 && tw(t + '…', fs) * kw > w) t = t.slice(0, -1);
  return t.trimEnd() + '…';
};

/** muqovaning pastki qismi: W × H (kanvas pikseli, W = 1680) */
export function muqBlock(X: MuqIn, C: MuqCtx, H: number, tr: Tr): string {
  const W = 1680, mL = 66, xR = W - 66, x0R = 840, M = muqCalc(X, C, tr);
  const kw = /[а-яёўқғҳ]/i.test(M.sub + C.toc.map(t => t.t).join(' ')) ? 1.04 : 0.9;
  const o: string[] = [], footY = H - 38;
  /* --- chap: nom, albom turi, joy --- */
  const nfs = Math.max(28, Math.min(52, (x0R - 40 - mL) / Math.max(1, tw(M.name, 1) * kw)));
  o.push(tx(mL, 105, M.name, { fs: Math.round(nfs * 10) / 10 }));
  o.push(tx(mL, 151, cut(M.sub, x0R - 40 - mL, 19, kw), { fs: 19 }));
  if (M.place) o.push(tx(mL, 177, cut(M.place, x0R - 40 - mL, 14, kw), { fs: 14, c: MUT }));
  /* --- qurilish izi (figura-fon, shimol tepada) --- */
  const fy = M.place ? 207 : 192, bh = Math.min(100, footY - 34 - fy), bw = bh * 1.28;
  const pts = (X.site.flat().length ? X.site.flat() : X.blds.flat());
  if (bh > 40 && pts.length) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const pad = 7, s = Math.min((bw - 2 * pad) / Math.max(1, x1 - x0), (bh - 2 * pad) / Math.max(1, y1 - y0));
    const ox = mL + (bw - (x1 - x0) * s) / 2, oy = fy + (bh - (y1 - y0) * s) / 2;
    const P = (r: XY[]) => r.map((p, i) => `${i ? 'L' : 'M'}${n2(ox + (p[0] - x0) * s)} ${n2(oy + (y1 - p[1]) * s)}`).join('') + 'Z';
    o.push(`<rect x="${n2(mL)}" y="${n2(fy)}" width="${n2(bw)}" height="${n2(bh)}" fill="none" stroke="${INK}" stroke-width="0.9"/>`);
    if (X.site.length) o.push(`<path d="${X.site.map(P).join('')}" fill="none" stroke="${G3}" stroke-width="0.8"/>`);
    o.push(`<path d="${X.blds.map(P).join('')}" fill="${INK}"/>`);
    if (M.cap) {
      const words = M.cap.replace(/(\d) (m|м)(?=[\s,.;)]|$)/g, '$1\u00a0$2').split(' '), L: string[] = [];   // «250 m» bir qatorda
      let cur = '';
      for (const wd of words) { const t = cur ? `${cur} ${wd}` : wd; if (cur && tw(t, 12.5) * kw > 250) { L.push(cur); cur = wd; } else cur = t; }
      if (cur) L.push(cur);
      L.slice(0, 4).forEach((l, i) => o.push(tx(mL + bw + 20, fy + 12 + i * 17, l, { fs: 12.5, c: MUT })));
    }
  }
  /* --- oʻng: koʻrsatkichlar --- */
  o.push(`<line x1="${x0R}" y1="66" x2="${xR}" y2="66" stroke="${INK}" stroke-width="0.9"/>`);
  // beshta teng ustun; qiymat sigʻmasa (ruscha «14 807 чел.») — ustunlar matn eniga qarab, oralari teng
  const kc = (xR - x0R) / 5, K = M.kpi.slice(0, 5), kn = K.map(k => Math.max(tw(k.k, 13), tw(k.v, 24)) * kw), kg = (xR - x0R - kn.reduce((a, b) => a + b, 0)) / Math.max(1, K.length - 1);
  const teng = kg < 12 || K.every(k => tw(k.k, 13) * kw <= kc - 12 && tw(k.v, 24) * kw <= kc - 10);
  K.forEach((k, i) => {
    const x = teng ? x0R + i * kc : x0R + kn.slice(0, i).reduce((a, b) => a + b, 0) + i * kg;
    o.push(tx(x, 90, teng ? cut(k.k, kc - 12, 13, kw) : k.k, { fs: 13, c: MUT }) + tx(x, 126, teng ? cut(k.v, kc - 10, 24, kw) : k.v, { fs: 24 }));
  });
  /* --- mundarija --- */
  const ty = 170, T = tocLayout(C.toc, xR - x0R, footY - 30 - ty, kw), lh = T.fs * 1.5, numW = T.fs * 2.2;
  T.items.forEach((it, i) => {
    const c = Math.floor(i / T.rows), r = i % T.rows, x = x0R + c * (T.colW + 20), y = ty + T.fs + r * lh;
    o.push(tx(x, y, String(it.n), { fs: T.fs }) + tx(x + numW, y, cut(it.t, T.colW - numW, T.fs, kw), { fs: T.fs }));
  });
  if (T.more) {
    const i = T.items.length, c = Math.floor(i / T.rows), r = i % T.rows;
    o.push(tx(x0R + c * (T.colW + 20) + numW, ty + T.fs + r * lh, tf(tr('… yana ${n} sahifa'), { n: T.more }), { fs: T.fs, c: MUT }));
  }
  /* --- kolontitul --- */
  const d = C.date ?? new Date();
  o.push(tx(mL, footY, 'Archemistry Lab', { fs: 13, c: MUT }) + tx(W / 2, footY, M.foot, { fs: 13, c: MUT, a: 'middle' })
    + tx(xR, footY, `${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`, { fs: 13, c: MUT, a: 'end' }));
  return `<g font-family="Archivo, Arial, sans-serif">${o.join('')}</g>`;
}

/** Chizmadon katagiga (mm): ichki <svg>, eni — katak eni */
export function muqDraw(X: MuqIn, C: MuqCtx, r: { x: number; y: number; w: number; h: number }, tr: Tr): string {
  const H = r.h / r.w * 1680;
  return `<svg x="${n2(r.x)}" y="${n2(r.y)}" width="${n2(r.w)}" height="${n2(r.h)}" viewBox="0 0 1680 ${n2(H)}" preserveAspectRatio="xMidYMid meet" overflow="hidden">${muqBlock(X, C, H, tr)}</svg>`;
}
