/**
 * Hudud tahlili albomi (26.10): hisobot sahifalari, Shveytsar albom varagʻi va «Galereya» plakati — SVG, birlik mm.
 * Har qatlam uchun xarita surati alohida olinadi (faqat shu qatlam yoqilgan holda), matnlar — ekrandagi kartalardan.
 * Raqamlar faqat tahlil natijalaridan; ball yoki baho oʻylab topilmaydi.
 */
import { esc, wrap, type RepLegend, type RepNorm } from './report';
import { LAYER_ICON, GROUP_COL } from './layerIcons';
import { mapSvg, type MapBase, type Overlay } from './albomMap';

export type Theme = 'oq' | 'qora';
export type Frame = 'doira' | 'kvadrat';
export interface AlbumLayer { id: string; name: string; group: string; groupName: string; color: string; big: string; text: string[]; norms: RepNorm[]; src: string; beta: boolean; map: string | null; legend: RepLegend[]; /** shamol guli (180 × 180 birlik, ichki SVG) — xarita markazida */ rose?: string | null; ov?: Overlay }
export interface AlbumInput {
  addr: string; coords: string; radius: number; date: string; city: string;
  layers: AlbumLayer[]; overview: string | null; base?: MapBase; theme: Theme; frame: Frame;
  /** xarita surati qamrovi, m (kvadrat tomoni) */
  spanM: number;
  L: { kicker: string; summary: string; summaryLead: string; layer: string; value: string; norm: string; source: string; method: string; normsOk: string; north: string; author: string; page: string; layers: string; org: string; sources: string; note: string;
    /** 01.12: albom muqovasi va oxirgi varaq */ contents?: string; srcTitle?: string; base?: string; beta?: string };
}
export interface Page { svg: string; w: number; h: number; name: string }

const FONT = 'Archivo, IBM Plex Sans, Arial, sans-serif', MONO = 'IBM Plex Mono, Menlo, monospace';
const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
interface Pal { bg: string; ink: string; sub: string; mut: string; line: string; track: string }
const PAL: Record<Theme, Pal> = {
  oq: { bg: '#ffffff', ink: '#16171a', sub: '#3c3b38', mut: '#76736c', line: '#e4e1da', track: '#f1efea' },
  qora: { bg: '#0e0f11', ink: '#f2f0eb', sub: '#c4c0b8', mut: '#8d8a84', line: '#26282d', track: '#1b1d20' },
};
let uid = 0;
const doc = (w: number, h: number, p: Pal, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" font-family="${FONT}"><rect width="${w}" height="${h}" fill="${p.bg}"/>${body}</svg>`;
const t = (x: number, y: number, s: string, fs: number, fill: string, extra = '') => `<text x="${n2(x)}" y="${n2(y)}" font-size="${fs}" fill="${fill}"${extra}>${esc(s)}</text>`;
const lines = (x: number, y: number, s: string[], fs: number, lh: number, fill: string, w: number, max = 99, extra = '', kk = 0.52) => {
  const out: string[] = []; let k = 0;
  for (const para of s) for (const l of wrap(para, w, fs, kk)) { if (k >= max) break; out.push(t(x, y + k * lh, l, fs, fill, extra)); k++; }
  return { svg: out.join(''), h: k * lh };
};
export const icon = (id: string, x: number, y: number, size: number, color: string, sw = 1.6) => `<g transform="translate(${n2(x)} ${n2(y)}) scale(${n2(size / 24)})" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${LAYER_ICON[id] ?? ''}</g>`;

/** Xarita: kvadrat yoki doira ramkada, shimol va masshtab chizigʻi bilan */
function mapBox(I: AlbumInput, p: Pal, url: string | null, x: number, y: number, s: number, opt: { north?: boolean; scale?: boolean; border?: boolean; rose?: string | null; ov?: Overlay } = {}): string {
  if (I.base) return mapSvg(I.base, opt.ov ?? {}, { dark: I.theme === 'qora', frame: I.frame }, x, y, s) + mapMarks(I, p, x, y, s, opt);
  const id = `am${++uid}`, circ = I.frame === 'doira', o: string[] = [];
  return mapImg(I, p, url, x, y, s, opt, id, circ, o);
}
function mapImg(I: AlbumInput, p: Pal, url: string | null, x: number, y: number, s: number, opt: { north?: boolean; scale?: boolean; border?: boolean; rose?: string | null }, id: string, circ: boolean, o: string[]): string {
  const shape = circ ? `<circle cx="${n2(x + s / 2)}" cy="${n2(y + s / 2)}" r="${n2(s / 2)}"/>` : `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(s)}" height="${n2(s)}"/>`;
  o.push(`<defs><clipPath id="${id}">${shape}</clipPath></defs>`);
  if (url) o.push(`<image x="${n2(x)}" y="${n2(y)}" width="${n2(s)}" height="${n2(s)}" preserveAspectRatio="xMidYMid slice" href="${url}" xlink:href="${url}" clip-path="url(#${id})"/>`);
  else o.push(`<g clip-path="url(#${id})"><rect x="${n2(x)}" y="${n2(y)}" width="${n2(s)}" height="${n2(s)}" fill="${p.track}"/></g>`);
  if (opt.rose) { const k = s * 0.36 / 180; o.push(`<g transform="translate(${n2(x + s / 2 - 90 * k)} ${n2(y + s / 2 - 90 * k)}) scale(${n2(k)})">${opt.rose}</g>`); }
  if (opt.border !== false) o.push(shape.replace('/>', ` fill="none" stroke="${p.ink}" stroke-width="0.3"/>`));
  return o.join('') + mapMarks(I, p, x, y, s, opt);
}
function mapMarks(I: AlbumInput, p: Pal, x: number, y: number, s: number, opt: { north?: boolean; scale?: boolean }): string {
  const o: string[] = [];
  if (opt.north !== false) { const nx = x + s - 7, ny = y + 5; o.push(`<path d="M${n2(nx)} ${n2(ny)}l2.2 6.4-2.2-1.6-2.2 1.6z" fill="${p.ink}"/>`, t(nx, ny + 10.5, I.L.north, 2.6, p.ink, ' text-anchor="middle" font-weight="700"')); }
  if (opt.scale !== false && I.spanM > 0) {
    const mPerMm = I.spanM / s, steps = [50, 100, 200, 250, 500, 1000], m = steps.find(v => v / mPerMm > s * 0.16) ?? 1000, w = m / mPerMm, sx = x + 3, sy = y + s + 5;
    o.push(`<rect x="${n2(sx)}" y="${n2(sy)}" width="${n2(w / 2)}" height="1.2" fill="${p.ink}"/><rect x="${n2(sx + w / 2)}" y="${n2(sy)}" width="${n2(w / 2)}" height="1.2" fill="none" stroke="${p.ink}" stroke-width="0.2"/>`,
      t(sx, sy + 4.2, '0', 2, p.mut), t(sx + w, sy + 4.2, `${m} m`, 2, p.mut, ' text-anchor="end"'));
  }
  return o.join('');
}
function legendSvg(p: Pal, L: RepLegend[], x: number, y: number, w: number): { svg: string; h: number } {
  const o: string[] = []; let cy = y;
  for (const g of L) {
    if (g.title) { o.push(...wrap(g.title, w, 2.5).slice(0, 2).map((l, i) => t(x, cy + 2.5 + i * 3.2, l, 2.5, p.ink, ' font-weight="700"'))); cy += 2.5 + Math.min(2, wrap(g.title, w, 2.5).length) * 3.2; }
    for (const [c, s] of g.items) { o.push(`<rect x="${n2(x)}" y="${n2(cy)}" width="5" height="2.4" rx="0.5" fill="${c}"/>`, t(x + 7, cy + 2.3, s, 2.8, p.sub)); cy += 4.4; }
    cy += 2;
  }
  return { svg: o.join(''), h: cy - y };
}
const foot = (p: Pal, I: AlbumInput, W: number, H: number, M: number, right: string, no: string) => `<line x1="${M}" x2="${W - M}" y1="${H - M - 5}" y2="${H - M - 5}" stroke="${p.line}" stroke-width="0.25"/>`
  + t(M, H - M, I.L.org, 2.3, p.ink, ' font-weight="700"') + t(M + 30, H - M, `${I.L.kicker} · ${I.addr}`, 2.3, p.mut)
  + t(W - M - 16, H - M, right, 2.3, p.mut, ' text-anchor="end"') + t(W - M, H - M, no, 2.3, p.ink, ` text-anchor="end" font-family="${MONO}"`);
/** 01.12: «Meʼyorda» — faqat tekshiruv qatorlari (ok / warn). Avval maʼlumot qatorlari ham sanalardi: yuza tasnifi «0 / 5» chiqardi */
const checks = (l: AlbumLayer) => l.norms.filter(n => n.ok || n.warn);
const normsOk = (l: AlbumLayer) => { const c = checks(l); return c.length ? `${c.filter(n => n.ok).length} / ${c.length}` : '—'; };
const OKC = '#2b7449', WARNC = '#b4620e';
const nCol = (n: RepNorm, ink: string) => (n.warn ? WARNC : n.ok ? OKC : ink);
const no2 = (i: number) => String(i).padStart(2, '0');

/* ---------- 01.12: umumiy bloklar — qisqa xulosa qatorlari, manbalar, varaqlarga taqsimlash ---------- */
interface SumRow { l: AlbumLayer; no: number; tx: string[]; h: number }
function sumRows(I: AlbumInput, txW: number): SumRow[] {
  return I.layers.map((l, i) => { const tx = wrap(l.text[0] ?? '', txW, 2.5, 0.52).slice(0, 2); return { l, no: i + 1, tx, h: 15 + Math.max(0, tx.length - 1) * 3.2 }; });
}
/** Bitta qator: № · belgi · nom va guruh · asosiy raqam va izoh · meʼyorda */
function sumRowSvg(p: Pal, r: SumRow, x: number, y: number, w: number): string {
  const l = r.l, c1 = x + 20, c2 = x + Math.max(64, w * 0.34), c4 = x + w, o: string[] = [];
  o.push(`<line x1="${n2(x)}" x2="${n2(x + w)}" y1="${n2(y)}" y2="${n2(y)}" stroke="${p.line}" stroke-width="0.25"/>`);
  o.push(t(x, y + 6.4, no2(r.no), 2.6, p.mut, ` font-family="${MONO}"`));
  o.push(`<rect x="${n2(x + 7)}" y="${n2(y + 3)}" width="8" height="8" rx="2" fill="${l.color}" fill-opacity="0.14"/>`, icon(l.id, x + 8.3, y + 4.3, 5.4, l.color, 1.7));
  wrap(l.name, c2 - c1 - 3, 3.3, 0.6).slice(0, 2).forEach((s2, i) => o.push(t(c1, y + 6.2 + i * 3.8, s2, 3.3, p.ink, ' font-weight="700"')));
  o.push(t(c1, y + 6.2 + Math.min(2, wrap(l.name, c2 - c1 - 3, 3.3, 0.6).length) * 3.8, l.groupName, 2.4, GROUP_COL[l.group] ?? p.mut));
  const bg = wrap(l.big, c4 - 24 - c2, 4.2, 0.64)[0] ?? ''; o.push(t(c2, y + 7, bg, 4.2, p.ink, ' font-weight="700"'));
  r.tx.forEach((s2, i) => o.push(t(c2, y + 11 + i * 3.2, s2, 2.5, p.mut)));
  o.push(t(c4, y + 7, normsOk(l), 3.4, p.ink, ` text-anchor="end" font-family="${MONO}"`));
  return o.join('');
}
/** Qatorlarni varaqlarga taqsimlash: har varaqda nechta qator sigʻadi (balandlik boʻyicha) */
function packRows<T extends { h: number }>(rows: T[], first: number, rest: number): T[][] {
  const out: T[][] = []; let cur: T[] = [], room = first;
  for (const r of rows) { if (cur.length && r.h > room) { out.push(cur); cur = []; room = rest; } cur.push(r); room -= r.h; }
  if (cur.length || !out.length) out.push(cur);
  return out;
}
/** Manbalar bloki: № · nom (qalin), guruh rangida chiziq, toʻliq manba va usul matni (kesilmaydi) */
interface SrcBlock { h: number; svg: (x: number, y: number) => string }
function srcBlocks(I: AlbumInput, p: Pal, w: number): SrcBlock[] {
  return I.layers.map((l, i) => {
    const ls = wrap(l.src || '—', w, 2.5, 0.52), h = 8 + ls.length * 3.4 + 4;
    return { h, svg: (x: number, y: number) => `<rect x="${n2(x)}" y="${n2(y + 1)}" width="1.2" height="${n2(h - 5)}" fill="${l.color}"/>`
      + t(x + 4, y + 4, `${no2(i + 1)} · ${l.name}${l.beta ? ' · beta' : ''}`, 3, p.ink, ' font-weight="700"')
      + ls.map((s2, k) => t(x + 4, y + 8.6 + k * 3.4, s2, 2.5, p.sub)).join('') };
  });
}
/** Umumiy izohlar: fon xarita maʼlumoti, beta qatlamlar, avtomatik hisobot */
function srcNotes(I: AlbumInput): string[] { return [I.L.base, I.L.beta, I.L.note].filter((x): x is string => !!x); }
/** Ustunlarga oqim: bloklarni (x0..) ustunlarga, sigʻmasa — keyingi varaqqa */
function flowCols<T extends { h: number }>(items: T[], cols: number, top0: number, top: number, bot: number): { col: number; y: number; it: T }[][] {
  const pages: { col: number; y: number; it: T }[][] = []; let pg: { col: number; y: number; it: T }[] = [], col = 0, y = top0;
  for (const it of items) {
    if (y + it.h > bot && (y > (pages.length ? top : top0) + 0.01)) { col++; y = pages.length ? top : top0; if (col >= cols) { pages.push(pg); pg = []; col = 0; y = top; } }
    pg.push({ col, y, it }); y += it.h;
  }
  pages.push(pg);
  return pages;
}

/* ============ Qisqa hisobot: A4 (muqova · qisqa xulosa · har qatlam sahifasi · manbalar) ============ */
export function shortReport(I: AlbumInput): Page[] {
  const W = 210, H = 297, M = 16, p = PAL[I.theme];
  const pages: ((no: number, tot: number) => Page)[] = [];
  // muqova — 01.12: yozuvlar va belgilar qatori bir-birini bosmaydi (avval sarlavha 1 qator boʻlsa, meta qator belgilar ustiga tushardi)
  pages.push(() => {
    const b: string[] = [t(M, M + 4, I.L.org.toUpperCase(), 3, p.ink, ' font-weight="700" letter-spacing="0.5"')];
    const ms = W - 2 * M, my = 32; b.push(mapBox(I, p, I.overview, M, my, ms, { north: true, scale: true }));
    let y = my + ms + 20;
    b.push(t(M, y, `${I.L.kicker} · ${I.layers.length} ${I.L.layers} · ${I.radius} m`.toUpperCase(), 2.8, p.mut, ' letter-spacing="0.3"'));
    const tl = wrap(I.addr, W - 2 * M, 11, 0.64).slice(0, 2); y += 12; tl.forEach((l, i) => b.push(t(M, y + i * 12, l, 11, p.ink, ' font-weight="700" letter-spacing="-0.2"')));
    y += (tl.length - 1) * 12 + 8; b.push(t(M, y, `${I.city ? I.city + ' · ' : ''}${I.coords} · ${I.date}`, 3, p.mut));
    const iy = Math.min(H - M - 7, y + 6); I.layers.forEach((l, i) => b.push(icon(l.id, M + i * 9, iy, 6, l.color, 1.4)));
    return { svg: doc(W, H, p, b.join('')), w: W, h: H, name: I.L.kicker };
  });
  // qisqa xulosa — 01.12: barcha qatlamlar (sigʻmasa — davomi varaqda), izoh qatorlarni bosmaydi
  {
    const tl = wrap(I.addr, W - 2 * M, 9, 0.6).slice(0, 2), ld = wrap(I.L.summaryLead, W - 2 * M, 3.6).slice(0, 4);
    const head = M + 40 + tl.length * 10 + ld.length * 5.2, bot = H - M - 30;
    const rows = sumRows(I, (W - 2 * M) * 0.66 - 26), parts = packRows(rows, bot - head, bot - (M + 24));
    parts.forEach((part, pi) => pages.push((no, tot) => {
      const b: string[] = [t(M, M + 6, `${I.L.summary}${parts.length > 1 ? ` · ${pi + 1} / ${parts.length}` : ''}`.toUpperCase(), 3, p.ink, ' font-weight="700" letter-spacing="0.5"')];
      let y = M + 24;
      if (pi === 0) { tl.forEach((l, i) => b.push(t(M, M + 22 + i * 10, l, 9, p.ink, ' font-weight="700"'))); ld.forEach((l, i) => b.push(t(M, M + 28 + tl.length * 10 + i * 5.2, l, 3.6, p.sub))); y = head; }
      b.push(t(M + 20, y, I.L.layer.toUpperCase(), 2.3, p.mut, ' letter-spacing="0.3"'), t(M + Math.max(64, (W - 2 * M) * 0.34), y, I.L.value.toUpperCase(), 2.3, p.mut, ' letter-spacing="0.3"'), t(W - M, y, I.L.normsOk.toUpperCase(), 2.3, p.mut, ' text-anchor="end" letter-spacing="0.3"'));
      y += 3;
      for (const r of part) { b.push(sumRowSvg(p, r, M, y, W - 2 * M)); y += r.h; }
      b.push(`<line x1="${M}" x2="${W - M}" y1="${n2(y)}" y2="${n2(y)}" stroke="${p.line}" stroke-width="0.25"/>`);
      if (pi === parts.length - 1) b.push(lines(M, H - M - 18, [I.L.note], 2.3, 3.2, p.mut, W - 2 * M, 3).svg);
      b.push(foot(p, I, W, H, M, I.L.summary, `${no2(no)} / ${no2(tot)}`));
      return { svg: doc(W, H, p, b.join('')), w: W, h: H, name: I.L.summary };
    }));
  }
  // har qatlam — konsalting sahifasi
  I.layers.forEach((l, i) => pages.push((no, tot) => {
    const b: string[] = [], gc = GROUP_COL[l.group] ?? p.mut;
    b.push(t(M, M + 6, `${no2(i + 1)} · ${l.groupName}`.toUpperCase(), 2.8, gc, ' font-weight="700" letter-spacing="0.5"'), t(W - M, M + 6, I.date, 2.6, p.mut, ' text-anchor="end"'));
    b.push(`<rect x="${M}" y="${M + 12}" width="13" height="13" rx="3.5" fill="${l.color}"/>`, icon(l.id, M + 2.5, M + 14.5, 8, '#ffffff', 1.8));
    const nm = wrap(l.name + (l.beta ? ' · beta' : ''), W - 2 * M - 18, 8, 0.64).slice(0, 2); nm.forEach((s, k) => b.push(t(M + 18, M + 21 + k * 9, s, 8, p.ink, ' font-weight="700"')));
    const y0 = M + 21 + (nm.length - 1) * 9 + 20;
    const big = wrap(l.big, W - 2 * M, 13, 0.64).slice(0, 2); big.forEach((s, k) => b.push(t(M, y0 + k * 14, s, 13, l.color, ' font-weight="700"')));
    let y = y0 + (big.length - 1) * 14 + 9;
    const tx = lines(M, y, l.text, 3.3, 4.8, p.sub, W - 2 * M, 6); b.push(tx.svg); y += tx.h + 4;
    const ms = Math.min(W - 2 * M - 52, H - M - 40 - y); b.push(mapBox(I, p, l.map, M, y, ms, { ov: l.ov, rose: l.rose }));
    const lg = legendSvg(p, l.legend, M + ms + 6, y, W - M - (M + ms + 6)); b.push(lg.svg);
    y += ms + 12;
    if (l.norms.length) {
      b.push(t(M, y, (checks(l).length ? I.L.norm : I.L.value).toUpperCase(), 2.4, p.mut, ' letter-spacing="0.3"')); y += 2;
      for (const n of l.norms.slice(0, 6)) { y += 5; b.push(`<line x1="${M}" x2="${W - M}" y1="${n2(y - 3.6)}" y2="${n2(y - 3.6)}" stroke="${p.line}" stroke-width="0.2"/>`, t(M, y, n.k, 2.8, p.ink), t(W - M - 30, y, n.v, 2.8, nCol(n, p.ink), ' text-anchor="end" font-weight="700"'), t(W - M, y, n.lim, 2.6, p.mut, ' text-anchor="end"')); if (y > H - M - 16) break; }
      y += 6;
    }
    if (l.src) b.push(lines(M, Math.min(y + 2, H - M - 12), [`${I.L.source}: ${l.src}`], 2.3, 3.1, p.mut, W - 2 * M, 3).svg);
    b.push(foot(p, I, W, H, M, l.name, `${no2(no)} / ${no2(tot)}`));
    return { svg: doc(W, H, p, b.join('')), w: W, h: H, name: l.name };
  }));
  pages.push(...sourcesPages(I, p, W, H, M, 1));
  const tot = pages.length;
  return pages.map((f, i) => f(i + 1, tot));
}

/** 01.12: oxirgi varaq(lar) — «Manbalar va usul»: har qatlam manbasi toʻliq (qatlam varaqlarida 3 qatorga kesilardi) va umumiy izohlar */
function sourcesPages(I: AlbumInput, p: Pal, W: number, H: number, M: number, cols: number): ((no: number, tot: number) => Page)[] {
  const gap = 10, cw = (W - 2 * M - gap * (cols - 1)) / cols, title = I.L.srcTitle ?? I.L.sources ?? I.L.source;
  const notes = srcNotes(I).map(s => wrap(s, W - 2 * M, 2.6, 0.52)), nh = notes.reduce((a, l) => a + l.length * 3.6 + 2, 0);
  const top0 = M + 22 + nh + 6, top = M + 16, bot = H - M - 10;
  const pages = flowCols(srcBlocks(I, p, cw - 4), cols, top0, top, bot);
  return pages.map((pg, pi) => (no: number, tot: number) => {
    const b: string[] = [t(M, M + 6, `${title}${pages.length > 1 ? ` · ${pi + 1} / ${pages.length}` : ''}`.toUpperCase(), 3, p.ink, ' font-weight="700" letter-spacing="0.5"')];
    if (pi === 0) { let y = M + 16; for (const nl of notes) { nl.forEach((s2, k) => b.push(t(M, y + k * 3.6, s2, 2.6, p.sub))); y += nl.length * 3.6 + 2; } b.push(`<line x1="${M}" x2="${W - M}" y1="${n2(top0 - 4)}" y2="${n2(top0 - 4)}" stroke="${p.line}" stroke-width="0.25"/>`); }
    for (const q of pg) b.push(q.it.svg(M + q.col * (cw + gap), q.y));
    b.push(foot(p, I, W, H, M, title, `${no2(no)} / ${no2(tot)}`));
    return { svg: doc(W, H, p, b.join('')), w: W, h: H, name: title };
  });
}

/* ============ Shveytsar toʻri: A3 albom varagʻi, har qatlam ============ */
export function swissSheets(I: AlbumInput): Page[] {
  const W = 420, H = 297, M = 16, p = PAL[I.theme];
  // 01.12: albom toʻliq hujjat — muqova va mundarija, qisqa xulosa, qatlam varaqlari, manbalar va usul
  const sum = swissSummary(I, p, W, H, M), pre: ((no: number, tot: number) => Page)[] = [swissCover(I, p, W, H, M, 1 + sum.length), ...sum];
  const post = sourcesPages(I, p, W, H, M, 3);
  const nPre = pre.length, tot = nPre + I.layers.length + post.length;
  return [...pre.map((f, i) => f(i + 1, tot)), ...I.layers.map((l, i) => {
    const b: string[] = [];
    for (let k = 0; k <= 12; k++) b.push(`<line x1="${n2(M + k * (W - 2 * M) / 12)}" x2="${n2(M + k * (W - 2 * M) / 12)}" y1="0" y2="${H}" stroke="${p.line}" stroke-width="0.15" stroke-opacity="0.7"/>`);
    b.push(t(M, M + 3, I.L.kicker.toUpperCase(), 3, p.ink, ' font-weight="700" letter-spacing="0.6"'));
    b.push(t(M - 1.5, M + 52, String(i + 1).padStart(2, '0'), 62, p.ink, ' letter-spacing="-3"'));
    let y = M + 72;
    b.push(`<rect x="${M}" y="${y}" width="17" height="1.6" fill="${l.color}"/>`); y += 13;
    { const nmL = lines(M, y, [l.name], 10, 11.5, p.ink, 118, 3, ' font-weight="700"', 0.64); b.push(nmL.svg); y += nmL.h - 3.5; }
    const tx = lines(M, y + 4, l.text, 3.3, 5, p.sub, 118, 5); b.push(tx.svg); y += tx.h + 18;
    { const bg = wrap(l.big, 118, 12, 0.64).slice(0, 2); bg.forEach((s, k) => b.push(t(M, y + k * 13, s, 12, p.ink, ' font-weight="700"'))); y += 9 + bg.length * 13; }
    // 16.11 (egasi: «tavsiflari juda kam»): manba va usul toʻliq matn (kesilmaydi), asosiy koʻrsatkichlar jadvali
    const srcL = l.src ? wrap(l.src, 112, 2.4, 0.52).slice(0, 6) : [], srcTop = H - M - 10 - srcL.length * 3.3;
    if (srcL.length) { b.push(icon(l.id, M, srcTop - 3.2, 4.5, p.mut, 1.6)); srcL.forEach((s, k) => b.push(t(M + 6.5, srcTop + k * 3.3, s, 2.4, p.mut))); }
    const lg = legendSvg(p, l.legend, M, y, 118); if (y + lg.h < srcTop - 8) { b.push(lg.svg); y += lg.h + 4; }
    if (l.norms.length && y < srcTop - 16) {
      b.push(t(M, y + 2, I.L.value.toUpperCase(), 2.3, p.mut, ' letter-spacing="0.3"')); y += 4;
      for (const n of l.norms.slice(0, 8)) {
        const kl = wrap(n.k, 70, 2.7).slice(0, 2), rh = 5.2 + (kl.length - 1) * 3.2 + (n.lim ? 3 : 0); if (y + rh > srcTop - 6) break;
        b.push(`<line x1="${M}" x2="${M + 118}" y1="${n2(y + 0.6)}" y2="${n2(y + 0.6)}" stroke="${p.line}" stroke-width="0.2"/>`);
        kl.forEach((s, k) => b.push(t(M, y + 4.4 + k * 3.2, s, 2.7, p.ink)));
        b.push(t(M + 118, y + 4.4, n.v, 2.9, n.warn ? '#b4620e' : n.ok ? '#2b7449' : p.ink, ' text-anchor="end" font-weight="700"'));
        if (n.lim) b.push(t(M + 118, y + 7.6, n.lim.slice(0, 60), 2.2, p.mut, ' text-anchor="end"'));
        y += rh;
      }
    }
    const ms = H - 2 * M - 10; b.push(mapBox(I, p, l.map, W - M - ms, M, ms, { ov: l.ov, rose: l.rose }));
    b.push(t(M, H - M + 2, `${I.L.org} · ${I.addr} · ${I.coords}`, 2.3, p.mut), t(W - M, H - M + 2, `${no2(nPre + i + 1)} / ${no2(tot)}`, 2.4, p.ink, ` text-anchor="end" font-family="${MONO}"`));
    return { svg: doc(W, H, p, b.join('')), w: W, h: H, name: `${String(i + 1).padStart(2, '0')} ${l.name}` };
  }), ...post.map((f, i) => f(nPre + I.layers.length + i + 1, tot))];
}
/** A3 muqova: chapda sarlavha va mundarija (varaq raqamlari bilan), oʻngda umumiy xarita */
function swissCover(I: AlbumInput, p: Pal, W: number, H: number, M: number, nPre: number): (no: number, tot: number) => Page {
  return () => {
    const b: string[] = [], ms = H - 2 * M - 8, mx = W - M - ms, lw = mx - M - 14;
    for (let k = 0; k <= 12; k++) b.push(`<line x1="${n2(M + k * (W - 2 * M) / 12)}" x2="${n2(M + k * (W - 2 * M) / 12)}" y1="0" y2="${H}" stroke="${p.line}" stroke-width="0.15" stroke-opacity="0.7"/>`);
    b.push(t(M, M + 3, I.L.org.toUpperCase(), 3, p.ink, ' font-weight="700" letter-spacing="0.6"'));
    b.push(t(M, M + 20, `${I.L.kicker} · ${I.radius} m`.toUpperCase(), 3, p.mut, ' letter-spacing="0.5"'));
    const tl = wrap(I.addr, lw, 13, 0.62).slice(0, 3); tl.forEach((s2, k) => b.push(t(M, M + 36 + k * 14, s2, 13, p.ink, ' font-weight="700" letter-spacing="-0.3"')));
    let y = M + 36 + (tl.length - 1) * 14 + 10;
    b.push(t(M, y, [I.city, I.coords, I.date].filter(Boolean).join(' · '), 3.2, p.mut)); y += 14;
    b.push(`<rect x="${M}" y="${n2(y)}" width="17" height="1.6" fill="${p.ink}"/>`); y += 10;
    b.push(t(M, y, (I.L.contents ?? '').toUpperCase(), 2.6, p.mut, ' letter-spacing="0.4"')); y += 3;
    const n = I.layers.length, bot = H - M - 6, rh = Math.max(4.2, Math.min(7, (bot - y) / Math.max(1, n))), fs = Math.min(3.2, rh * 0.5);
    I.layers.forEach((l, i) => {
      const yy = y + (i + 1) * rh; if (yy > bot) return;
      b.push(`<line x1="${M}" x2="${n2(M + lw)}" y1="${n2(yy + rh * 0.32)}" y2="${n2(yy + rh * 0.32)}" stroke="${p.line}" stroke-width="0.18"/>`);
      b.push(t(M, yy, no2(i + 1), fs * 0.85, p.mut, ` font-family="${MONO}"`), `<rect x="${n2(M + 8)}" y="${n2(yy - fs * 0.75)}" width="${n2(fs * 0.85)}" height="${n2(fs * 0.85)}" rx="0.6" fill="${l.color}"/>`);
      b.push(t(M + 8 + fs * 1.6, yy, wrap(l.name, lw * 0.6, fs, 0.56)[0] ?? '', fs, p.ink, ' font-weight="700"'), t(M + lw * 0.68, yy, l.groupName, fs * 0.8, GROUP_COL[l.group] ?? p.mut));
      b.push(t(M + lw, yy, no2(nPre + i + 1), fs * 0.85, p.ink, ` text-anchor="end" font-family="${MONO}"`));
    });
    b.push(mapBox(I, p, I.overview, mx, M + 4, ms, { north: true, scale: true }));
    return { svg: doc(W, H, p, b.join('')), w: W, h: H, name: I.L.kicker };
  };
}
/** A3 qisqa xulosa: barcha qatlamlar ikki ustunda (sigʻmasa — davomi varaqda) */
function swissSummary(I: AlbumInput, p: Pal, W: number, H: number, M: number): ((no: number, tot: number) => Page)[] {
  const gap = 12, cw = (W - 2 * M - gap) / 2, rows = sumRows(I, cw * 0.66 - 26), top = M + 52, bot = H - M - 16;
  const pages = flowCols(rows, 2, top, top, bot);
  return pages.map((pg, pi) => (no: number, tot: number) => {
    const b: string[] = [t(M, M + 3, `${I.L.summary}${pages.length > 1 ? ` · ${pi + 1} / ${pages.length}` : ''}`.toUpperCase(), 3, p.ink, ' font-weight="700" letter-spacing="0.6"')];
    wrap(I.addr, W - 2 * M, 10, 0.62).slice(0, 1).forEach(s2 => b.push(t(M, M + 20, s2, 10, p.ink, ' font-weight="700"')));
    b.push(lines(M, M + 30, [I.L.summaryLead], 3.4, 4.8, p.sub, W - 2 * M, 2).svg);
    for (const c of [0, 1]) { const x = M + c * (cw + gap); b.push(t(x + 20, top - 3, I.L.layer.toUpperCase(), 2.3, p.mut, ' letter-spacing="0.3"'), t(x + Math.max(64, cw * 0.34), top - 3, I.L.value.toUpperCase(), 2.3, p.mut, ' letter-spacing="0.3"'), t(x + cw, top - 3, I.L.normsOk.toUpperCase(), 2.3, p.mut, ' text-anchor="end" letter-spacing="0.3"')); }
    for (const q of pg) b.push(sumRowSvg(p, q.it, M + q.col * (cw + gap), q.y, cw));
    b.push(lines(M, H - M - 6, [I.L.note], 2.3, 3.2, p.mut, W - 2 * M, 2).svg);
    b.push(t(W - M, H - M + 2, `${no2(no)} / ${no2(tot)}`, 2.4, p.ink, ` text-anchor="end" font-family="${MONO}"`));
    return { svg: doc(W, H, p, b.join('')), w: W, h: H, name: I.L.summary };
  });
}

/* ============ Galereya plakati: 50 × 70 sm (tik) yoki 70 × 50 sm (yotiq, 25.11) ============ */
export function galleryPoster(I: AlbumInput, l: AlbumLayer | null, land = false): Page {
  const W = land ? 700 : 500, H = land ? 500 : 700, p = PAL[I.theme], s = 380, b: string[] = [];
  // tik: xarita tepada, matn ostida; yotiq: xarita chapda, matn oʻng ustunda (vertikal markazda)
  const x = land ? 60 : (W - s) / 2, y = land ? (H - s) / 2 : 80, cx = land ? x + s + (W - x - s) / 2 : W / 2, ty = land ? H / 2 - 62 : y + s;
  b.push(mapBox(I, p, l?.map ?? I.overview, x, y, s, { north: false, scale: false, border: false, rose: l?.rose, ov: l?.ov }));
  const city = (I.city || I.addr).toUpperCase(), sp = land ? 6 : 9, fs = land ? Math.min(30, 230 / Math.max(6, city.length) * 1.6) : 30;
  b.push(t(cx, ty + 62, city, fs, p.ink, ` text-anchor="middle" letter-spacing="${sp}"`));
  b.push(`<line x1="${cx - 14}" x2="${cx + 14}" y1="${ty + 80}" y2="${ty + 80}" stroke="${p.ink}" stroke-width="0.5"/>`);
  b.push(t(cx, ty + 96, I.addr, 8, p.ink, ' text-anchor="middle"'));
  b.push(t(cx, ty + 108, I.coords, 5, p.mut, ` text-anchor="middle" font-family="${MONO}" letter-spacing="1"`));
  if (l) { const lab = `${l.name.toUpperCase()} · ${I.radius} M`, tw = lab.length * 4.6 * 0.62 + 10; b.push(icon(l.id, cx - tw / 2 - 2, ty + 126, 7, l.color, 1.7), t(cx + 4, ty + 131.5, lab, 4.6, l.color, ' text-anchor="middle" letter-spacing="2"')); }
  b.push(t(cx, H - 26, I.L.org.toUpperCase(), 4, p.mut, ' text-anchor="middle" letter-spacing="3"'));
  return { svg: doc(W, H, p, b.join('')), w: W, h: H, name: l ? l.name : I.L.kicker };
}
