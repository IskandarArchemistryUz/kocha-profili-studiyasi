/**
 * Bogʻshunos · varaq qolipi (22.12.2026): A3 oʻlchami, yozuv, jadval, shartli belgilar, masshtab va proyeksiya.
 * Bogʻ albomi (albom.ts), hovli albomi (albomhovli.ts) va reja qatlamlari (reja.ts) shu asboblar bilan chizadi. Bu yerda loyiha mantigʻi yoʻq.
 *
 * Hovli albomi qoidalari (egasi, 16.12 va 22.12): chizma varaqni yuritadi va standart masshtabda (GOST 2.302-68), uzun tomoni boʻylab burilishi mumkin,
 * shimol 90° dan ortiq ogʻmaydi (GOST 21.508-2010, 3.6); jadvallar rangsiz, ingichka chiziqli; bitta urgʻu rang; mayda yozuv yoʻq.
 */
import type { MPoly, Ring, XY } from './types';
import { belgisiz, SHIMOL, tarj } from './albomtil';

/* ---------- varaq: A3, ramka va shtamp (Koʻchasoz albomi bilan bir xil) ---------- */
export const PW = 420, PH = 297, FR = { x: 20, y: 5, w: 395, h: 287 }, STW = 185, STH = 40;
export const WORK = { x: FR.x + 6, y: FR.y + 18, w: FR.w - 12, h: FR.h - 18 - STH - 5 };
/** Reja varaqlari: reja chapda varaqning toʻliq balandligida (shtamp oʻng-pastda), maʼlumot oʻngda shtamp ustida */
export const PL = { x: WORK.x, y: WORK.y, w: 198, h: FR.y + FR.h - 4 - WORK.y }, X2 = PL.x + PL.w + 8, W2 = FR.x + FR.w - 6 - X2;
export const SCALES = [200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000];
/** GOST 2.302-68: kichraytirish masshtablari (1:250, 1:300, 1:7 500 roʻyxatda yoʻq) */
export const GOST = [100, 200, 400, 500, 800, 1000, 2000, 5000, 10000, 20000, 50000];
export const RED = '#d62828';
export const K = { ink: '#151413', mut: '#77716c', line: '#d9d4ce', soft: '#f3f1ee', land: '#efede9', block: '#d9d4cd', green: '#c9dcc0', green2: '#7fa874', water: '#cbdde3', waterL: '#8fb3c1', acc: '#c0643a', acc2: '#3f6fa8', acc3: '#c9a227', ok: '#3c8a5a' };
export const FF = 'Arial, Helvetica, sans-serif';

export const f2 = (v: number) => (Math.round(v * 100) / 100).toString();
export const esc = (s: unknown) => belgisiz(String(s ?? '')).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export const fmt = (v: number, d = 0): string => { if (!Number.isFinite(v)) return '—'; const s = Math.abs(v).toFixed(d).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return (v < 0 ? '−' : '') + s.join(','); };
export const dec = (s: string) => s.replace(/(\d)\.(\d)/g, '$1,$2');
export interface TO { s?: number; w?: number; a?: 'start' | 'middle' | 'end'; c?: string; i?: boolean }
/** Yozuv qanday berilsa shunday chiziladi: qatorlarga boʻlingan yoki tarjima qilingan matn uchun */
export const T0 = (x: number, y: number, s: unknown, o: TO = {}) => `<text x="${f2(x)}" y="${f2(y)}" font-size="${o.s ?? 3}" font-family="${FF}"${o.w ? ` font-weight="${o.w}"` : ''}${o.a ? ` text-anchor="${o.a}"` : ''}${o.i ? ' font-style="italic"' : ''} fill="${o.c ?? K.ink}">${esc(s)}</text>`;
/** Yozuv albom tilida (albomtil.ts) */
export const T = (x: number, y: number, s: unknown, o: TO = {}) => T0(x, y, typeof s === 'string' ? tarj(s) : s, o);
export const R = (x: number, y: number, w: number, h: number, f = 'none', s = K.ink, sw = 0.35, ex = '') => `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(Math.max(0, w))}" height="${f2(Math.max(0, h))}" fill="${f}" stroke="${s}" stroke-width="${sw}"${ex}/>`;
export const L = (x1: number, y1: number, x2: number, y2: number, s = K.ink, sw = 0.25, ex = '') => `<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" stroke="${s}" stroke-width="${sw}"${ex}/>`;
/**
 * Belgi kengliklari, 1/100 em (oddiy va qalin): yozuv ustunga sigʻishini brauzersiz (hisob oqimida) bilish uchun. Ekranda Arial, PDF da DejaVu Sans Condensed
 * (ui/pdf.ts, `tor`) chiqadi, shuning uchun har belgida ikkalasining kattarogʻi olingan: ekranda sigʻgan yozuv PDF da ham sigʻadi.
 */
const jadvalEni = (q: [number, string][]): Record<string, number> => Object.fromEntries(q.flatMap(([w, c]) => [...c].map(k => [k, w / 100])));
const ENI = [
  jadvalEni([[25, '\'ijl'], [28, 'I'], [29, ' ,.ʻʼ‘’'], [31, '/:;\\|'], [32, 'f'], [34, '-·'], [36, '!()[]t²³¹'], [37, 'r'], [42, '"'], [45, '*`°'], [47, '“”'], [48, 'гз'], [50, 'Jcszс'], [51, 'э'], [53, 'kть'], [54, 'vxyвухч'], [55, 'Гкя'], [56, '?L_aeoаеоё«»–éö'], [57, 'hnu'], [58, '$0123456789bdgpq{}бр'], [59, 'ийлнп'], [61, 'З'], [62, 'FTZТц'], [63, 'д'], [64, 'КУъ'], [66, 'БЬ'], [67, 'ABEKPSVXYАВЕРХЧЁ'], [68, 'Л'], [69, 'м'], [71, '&Д'], [72, 'ИЙПЭы'], [73, 'CDHNRUНСЯ'], [74, 'wЦ'], [76, '#+<=>^~ю×−±≥≤÷'], [78, 'GOQОФØ'], [80, 'Ъ'], [82, 'ж'], [83, 'фш'], [84, 'MМ'], [85, 'щ'], [88, 'm'], [89, '%Ы✓✗'], [90, '☐'], [95, 'W'], [97, 'ЖШ'], [99, 'Щ'], [100, '—…→'], [101, 'Ю'], [102, '@'], [108, '№']]),
  jadvalEni([[28, '\''], [31, 'ijl'], [32, ' '], [33, '/\\|'], [34, 'I'], [35, ',.ʻʼ‘’·'], [36, ':;'], [38, '-'], [40, 'f²³¹'], [41, '!'], [42, '()[]'], [43, 't'], [45, '`r°'], [47, '*г'], [48, '"'], [53, 'zзт'], [56, 'J_csсэ–'], [58, 'xГх'], [59, 'vyуя«»'], [60, 'k“”'], [61, 'aeаеёé'], [62, '?FLToТвкочьö'], [63, '$0123456789бийнп'], [64, 'З'], [65, 'bdghnpqu{}р'], [66, 'Zл'], [67, 'EPSYЕРцЁ'], [70, 'VXУХ'], [72, 'БЬЭЯ'], [73, 'ABCKRUАВСЧдъ'], [74, 'Км'], [75, 'DЛ'], [76, '#+<=>HN^~ИЙНП×−±≥≤÷'], [78, 'GOQОØ'], [79, '&'], [81, 'Д'], [84, 'wЦ'], [86, 'ы'], [87, 'Ъ'], [88, 'ю'], [89, '✓✗'], [90, 'MМФжф☐'], [91, '%'], [94, 'm'], [96, 'ш'], [98, '@Ы'], [100, 'Wщ—…→'], [106, 'Ю'], [111, 'Ж'], [112, 'Ш№'], [120, 'Щ']]),
];
/** Yozuv eni, mm */
export const matnEni = (s: string, fs: number, bold = false): number => { const E = ENI[+bold]; let w = 0; for (const c of belgisiz(s)) w += E[c] ?? 0.64; return w * fs; };
/** Qator oxirida ajralmaydigan juftliklar: son va birlik («85 %», «25 m»), minglik oraliq («1 054»), hujjat bandi («п. 90», «Table 4») */
const ULA = /(?<=\d) (?=(?:\d{3}(?!\d)|(?:%|°|m|m²|m³|мм|м|м²|м³|га|ha|кВ|kV|шт|л|ч|h|эт|fl)(?![\p{L}\d])))|(?<=(?<!\p{L})(?:п|пп|табл|дод|cl|Table|No)\.?) (?=\d)/giu;
/** Matnni kenglik boʻyicha qatorlarga boʻlish; bitta soʻz ustundan keng boʻlsa — tire, chiziqcha yoki oʻrtasidan boʻlinadi */
export function qatorla(s: string, w: number, fs: number, bold = false): string[] {
  const out: string[] = []; let line = '';
  const sigadi = (t: string) => matnEni(t, fs, bold) <= w;
  for (let wd of s.replace(ULA, '\u00a0').split(/ +/)) {
    if (sigadi(line ? line + ' ' + wd : wd)) { line = line ? line + ' ' + wd : wd; continue; }
    if (line) out.push(line); line = '';
    while (!sigadi(wd) && wd.length > 2) { let k = wd.length - 1; while (k > 1 && !sigadi(wd.slice(0, k) + (/[-–/]/.test(wd[k - 1]) ? '' : '-'))) k--; const b = Math.max(wd.lastIndexOf('-', k - 1), wd.lastIndexOf('–', k - 1), wd.lastIndexOf('/', k - 1)) + 1; const c = b > 2 ? b : k; out.push(wd.slice(0, c) + (/[-–/]$/.test(wd.slice(0, c)) ? '' : '-')); wd = wd.slice(c); }
    line = wd;
  }
  if (line) out.push(line);
  return out.length ? out.map(l => l.replace(/\u00a0/g, ' ')) : [''];
}
/** Matnni kenglikka boʻlib yozish */
export function para(x: number, y: number, w: number, txt: string, fs = 2.8, lh = 1.4, c = K.ink, max = 99): { g: string; h: number } {
  const ls = qatorla(tarj(txt.trim()), w, fs).slice(0, max); return { g: ls.map((l, i) => T0(x, y + fs + i * fs * lh, l, { s: fs, c })).join(''), h: ls.length * fs * lh + fs * 0.4 };
}
/** Jadval: cols — [sarlavha, kenglik mm, tekislash] */
export function table(x: number, y: number, cols: [string, number, ('l' | 'r' | 'c')?][], rows: string[][], o: { rh?: number; fs?: number } = {}): { g: string; h: number } {
  const rh = o.rh ?? 5.2, fs = o.fs ?? 2.4, W = cols.reduce((a, c) => a + c[1], 0);
  let g = R(x, y, W, rh, K.soft, K.ink, 0.25), cx = x;
  cols.forEach(([t, w, al]) => { g += T(al === 'r' ? cx + w - 1.2 : al === 'c' ? cx + w / 2 : cx + 1.2, y + rh * 0.68, t, { s: fs * 0.92, w: 700, a: al === 'r' ? 'end' : al === 'c' ? 'middle' : 'start' }); cx += w; });
  rows.forEach((r, i) => {
    const yy = y + rh * (i + 1); cx = x;
    r.forEach((v, j) => { const [, w, al] = cols[j] ?? ['', 20]; const col = v === '✓' ? K.ok : v === '✗' ? RED : K.ink; g += T(al === 'r' ? cx + w - 1.2 : al === 'c' ? cx + w / 2 : cx + 1.2, yy + rh * 0.68, v, { s: fs, a: al === 'r' ? 'end' : al === 'c' ? 'middle' : 'start', c: col, w: v === '✓' || v === '✗' ? 700 : undefined }); cx += w; });
    g += L(x, yy + rh, x + W, yy + rh, K.line, 0.2);
  });
  return { g: g + R(x, y, W, rh * (rows.length + 1), 'none', K.ink, 0.3), h: rh * (rows.length + 1) };
}
export interface LegIt { t: 'fill' | 'line' | 'dash' | 'dot' | 'x'; c: string; s?: string; l: string }
export function legend(x: number, y: number, items: LegIt[], title = 'Shartli belgilar', fs = 2.3, fit?: { maxY: number; colW: number }): { g: string; h: number } {
  const lh = fs * 1.45; let g = T(x, y + fs, title, { s: fs * 1.05, w: 700 });
  // joy yetmasa — shtampga tushmasligi uchun bir necha ustunga oqadi
  const per = fit ? Math.max(1, Math.floor((fit.maxY - y - fs * 2.4) / lh) + 1) : items.length;
  items.forEach((it, k0) => {
    const col = Math.floor(k0 / per), k = k0 % per; x += col && k === 0 ? fit!.colW : 0;
    const cy = y + fs * 2.4 + k * lh;
    if (it.t === 'line' || it.t === 'dash') g += L(x, cy, x + 7, cy, it.c, 0.7, it.t === 'dash' ? ' stroke-dasharray="1.2 0.8"' : '');
    else if (it.t === 'dot') g += `<circle cx="${f2(x + 3.5)}" cy="${f2(cy)}" r="1.2" fill="${it.c}" stroke="${it.s ?? 'none'}" stroke-width=".15"/>`;
    else if (it.t === 'x') g += L(x + 2.3, cy - 1.2, x + 4.7, cy + 1.2, it.c, 0.45) + L(x + 2.3, cy + 1.2, x + 4.7, cy - 1.2, it.c, 0.45);
    else g += R(x, cy - 1.3, 7, 2.6, it.c, it.s ?? K.mut, 0.12);
    g += T(x + 9, cy + fs * 0.35, it.l, { s: fs });
  });
  return { g: `<g class="leg">${g}</g>`, h: fs * 2.4 + Math.min(per, items.length) * lh };
}

/* ---------- rangsiz jadval, belgilar va ustun (hovli albomi va smeta) ---------- */
/** «77,0 %^2» — oxirida izoh raqami (kichik, yuqorida). Egasi qoidasi: meʼyordan farq rang bilan emas, raqamli izoh bilan koʻrsatiladi */
const izohli = (s: string): [string, string] => { const m = /^(.*)\^(\d+)$/.exec(s); return m ? [m[1], m[2]] : [s, '']; };
/** Yozuv va uning izoh raqami; a = 'end' boʻlsa raqam ham ustun ichida qoladi */
export function yozuv(x: number, y: number, s: string, o: TO = {}): string {
  const [t, n] = izohli(s), fs = o.s ?? 3; if (!n) return T0(x, y, t, o);
  const wn = matnEni(n, fs * 0.68), w = matnEni(t, fs, !!o.w), x0 = o.a === 'end' ? x - wn - 0.3 : o.a === 'middle' ? x - wn / 2 : x;
  return T0(x0, y, t, o) + T0((o.a === 'end' ? x0 : o.a === 'middle' ? x0 + w / 2 : x0 + w) + 0.3, y - fs * 0.32, n, { s: fs * 0.68, w: 700, c: o.c });
}
/** Jadval satri: oddiy — kataklar («**» bilan boshlangan katak qalin); { q } — qalin (jami); { g } — guruh sarlavhasi (butun eni) */
export type Satr = string[] | { q: string[] } | { g: string };
/** Klassik jadval: sarlavha ustida va ostida qalinroq chiziq, satrlar orasida ingichka; uzun yozuv katak ichida boʻlinadi. cols — [sarlavha, eni (mm), tekislash] */
export function jadval(x: number, y: number, cols: [string, number, ('l' | 'r' | 'c')?][], rows: Satr[], fs = 2.6, zich = 0.36): { g: string; h: number } {
  const W = cols.reduce((a, c) => a + c[1], 0), px = 0.9, lh = fs * 1.2, py = fs * zich, chap = (j: number) => cols[j] != null && (cols[j][2] ?? 'l') === 'l';   // yonma-yon ikki chap ustun yozuvi bir-biriga tegmasin
  const qator = (cells: string[], y0: number, w: number | undefined, f: number): { g: string; h: number } => {
    const C = cells.map((v0, j) => { const q0 = v0.startsWith('**'), b = w ?? (q0 ? 700 : undefined), [t1, n] = izohli(q0 ? v0.slice(2) : v0), t = tarj(t1), q = qatorla(t, (cols[j]?.[1] ?? 20) - 2 * px - (n ? matnEni(n, f * 0.68) + 0.4 : 0) - (chap(j) && chap(j + 1) ? f * 0.6 : 0), f, !!b); if (n) q[q.length - 1] += '^' + n; return { q, b }; });
    const m = Math.max(1, ...C.map(l => l.q.length)); let g = '', cx = x;
    C.forEach(({ q, b }, j) => { const [, cw, al] = cols[j] ?? ['', 20]; q.forEach((t, i) => { if (t) g += yozuv(al === 'r' ? cx + cw - px : al === 'c' ? cx + cw / 2 : cx + px, y0 + py + f * 0.78 + i * lh, t, { s: f, w: b, a: al === 'r' ? 'end' : al === 'c' ? 'middle' : 'start' }); }); cx += cw; });
    return { g, h: m * lh + py * 2 - (lh - f) * 0.6 };
  };
  const hd = qator(cols.map(c => c[0]), y, 700, fs * 0.94); let g = L(x, y, x + W, y, K.ink, 0.3) + hd.g + L(x, y + hd.h, x + W, y + hd.h, K.ink, 0.3), yy = y + hd.h;
  rows.forEach((r, i) => {
    if ('g' in r) { const q = qator2(r.g, x + px, yy + fs * 0.45, W - 2 * px, fs); g += q.g; yy += q.h + fs * 0.45; }
    else { const b = 'q' in r, q = qator(b ? r.q : r, yy, b ? 700 : undefined, fs); if (b && i) g += L(x, yy, x + W, yy, K.ink, 0.2); g += q.g; yy += q.h; }
    if (i < rows.length - 1) g += L(x, yy, x + W, yy, K.line, 0.15);
  });
  return { g: g + L(x, yy, x + W, yy, K.ink, 0.3), h: yy - y };
}
const qator2 = (s: string, x: number, y: number, w: number, fs: number): { g: string; h: number } => { const l = qatorla(tarj(s), w, fs, true); return { g: l.map((t, i) => T0(x, y + fs * 1.1 + i * fs * 1.2, t, { s: fs, w: 700 })).join(''), h: l.length * fs * 1.2 + fs * 0.7 }; };
/** Belgi: tayyor turlar yoki chizmadagi belgining oʻzi (svg: markaz (x, y), eni 7 × 3 mm joy) */
export type Belgi = LegIt | { svg: (x: number, y: number) => string; l: string };
/** Shartli belgilar w kenglikda: qisqa nomlar ikki ustunga oqadi. Faqat chizmada bor narsa beriladi */
export function belgilar(x: number, y: number, items: Belgi[], w: number, fs = 2.6): { g: string; h: number } {
  const ic = 7, lh = fs * 1.72, two = items.length > 5 && items.every(i => matnEni(tarj(i.l), fs) <= w / 2 - ic - 4), n = two ? Math.ceil(items.length / 2) : items.length, cw = two ? w / 2 : w; let g = '', h = 0;
  for (let c = 0; c < (two ? 2 : 1); c++) { let cy = y; for (const it of items.slice(c * n, (c + 1) * n)) {
    const x0 = x + c * cw, ls = qatorla(tarj(it.l), cw - ic - 3, fs), my = cy + lh / 2;
    if ('svg' in it) g += it.svg(x0 + ic / 2, my);
    else if (it.t === 'line' || it.t === 'dash') g += L(x0, my, x0 + ic, my, it.c, 0.7, it.t === 'dash' ? ' stroke-dasharray="1.4 .8"' : '');
    else if (it.t === 'dot') g += `<circle cx="${f2(x0 + ic / 2)}" cy="${f2(my)}" r="1.3" fill="${it.c}" stroke="${it.s ?? 'none'}" stroke-width=".18"/>`;
    else if (it.t === 'x') g += L(x0 + ic / 2 - 1.2, my - 1.2, x0 + ic / 2 + 1.2, my + 1.2, it.c, 0.45) + L(x0 + ic / 2 - 1.2, my + 1.2, x0 + ic / 2 + 1.2, my - 1.2, it.c, 0.45);
    else g += R(x0, my - 1.4, ic, 2.8, it.c, it.s ?? K.mut, 0.12);
    ls.forEach((t, i) => { g += T0(x0 + ic + 2, my + fs * 0.36 + i * fs * 1.2, t, { s: fs }); }); cy += lh + (ls.length - 1) * fs * 1.2;
  } h = Math.max(h, cy - y); }
  return { g: `<g class="leg">${g}</g>`, h };
}
/** Ustun boʻlagi: harf oʻlchami va boshlanish y si beriladi, chizma va balandlik qaytadi */
export type Blok = (fs: number, y: number) => { g: string; h: number };
/** Boʻlaklar ustma-ust; harf oʻlchami — hammasi y0…y1 ga sigʻadigan eng yirigi (3,2 dan 2,0 mm gacha) */
export function ustun(y0: number, y1: number, bl: (Blok | null | false | undefined)[]): { g: string; h: number; fs: number } {
  const B = bl.filter(Boolean) as Blok[]; let out = { g: '', h: 0, fs: 2 };
  for (const fs of [3.2, 3.1, 3, 2.9, 2.8, 2.7, 2.6, 2.5, 2.4, 2.3, 2.2, 2.1, 2]) { let y = y0, g = ''; for (const b of B) { const q = b(fs, y); g += q.g; y += q.h + fs * 1.5; } out = { g, h: y - fs * 1.5 - y0, fs }; if (y - fs * 1.5 <= y1) break; }
  return out;
}
/** Ustun ichidagi kichik sarlavha + boʻlak */
export const nomli = (x: number, s: string, b: Blok): Blok => (fs, y) => { const q = b(fs, y + fs * 1.75); return { g: T(x, y + fs, s, { s: fs * 1.12, w: 700 }) + q.g, h: q.h + fs * 1.75 }; };
export const matn = (x: number, w: number, s: string, o: { c?: string; k?: number } = {}): Blok => (fs, y) => para(x, y, w, s, fs * (o.k ?? 1), 1.38, o.c ?? K.ink);

/* ---------- proyeksiya ---------- */
/** rot — chizma varaqda soat mili boʻyicha necha daraja burilgan (0 — shimol tepada) */
export interface Pj { p: (q: XY) => [number, number]; k: number; N: number; d: (r: Ring[]) => string; ln: (l: XY[]) => string; rot: number }
/** N berilsa — aniq masshtab 1:N (markazda); berilmasa — katakka sigʻadigan eng kichik standart masshtab */
export function proj(bb: [number, number, number, number], r: { x: number; y: number; w: number; h: number }, N?: number, free = false): Pj {
  const bw = bb[2] - bb[0], bh = bb[3] - bb[1], need = Math.max(bw / r.w, bh / r.h) * 1000;
  const NN = N ?? (free ? need : (SCALES.find(s => s >= need) ?? Math.ceil(need / 1000) * 1000));
  return pj([(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2], [r.x + r.w / 2, r.y + r.h / 2], NN, 0);
}
/** c nuqta varaqning o nuqtasiga tushadi, masshtab 1:N, chizma rot darajaga burilgan */
export function pj(c: XY, o: [number, number], N: number, rot: number): Pj {
  const k = 1000 / N, a = rot * Math.PI / 180, cs = rot ? Math.cos(a) : 1, sn = rot ? Math.sin(a) : 0;
  const p = rot ? (q: XY): [number, number] => { const x = q[0] - c[0], y = q[1] - c[1]; return [o[0] + (x * cs + y * sn) * k, o[1] - (y * cs - x * sn) * k]; } : (q: XY): [number, number] => [o[0] + (q[0] - c[0]) * k, o[1] - (q[1] - c[1]) * k];
  const seg = (l: XY[]) => l.map((q, i) => { const b = p(q); return (i ? 'L' : 'M') + f2(b[0]) + ' ' + f2(b[1]); }).join('');
  return { p, k, N, d: rr => rr.map(x => seg(x) + 'Z').join(''), ln: seg, rot };
}
/** Burilgan halqa qamrovi: oʻrtasi (joy koordinatasida) va oʻlchami, m */
export function qamrov(r: Ring, rot: number): { c: XY; w: number; h: number } {
  const a = rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of r) { const X = x * cs + y * sn, Y = y * cs - x * sn; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
  const X = (x0 + x1) / 2, Y = (y0 + y1) / 2; return { c: [X * cs - Y * sn, X * sn + Y * cs], w: x1 - x0, h: y1 - y0 };
}
/** Uchastkani w × h mm joyga eng yirik GOST masshtabida sigʻdiradigan burilish: chetlaridan biri varaq chetiga parallel, shimol ≤ 90° ogʻadi */
export function burilish(r: Ring, w: number, h: number): { rot: number; N: number } {
  const E = r.map((p, i) => { const q = r[(i + 1) % r.length]; return { L: Math.hypot(q[0] - p[0], q[1] - p[1]), t: Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI }; }), M = Math.max(...E.map(e => e.L));
  let b: { rot: number; N: number; L: number } | null = null;
  for (const e of [...E, { L: 0, t: 0 }]) for (const j of [0, 90]) {
    let rot = (((e.t + j) % 180) + 180) % 180; if (rot > 90) rot -= 180; if (Math.abs(rot) < 0.5) rot = 0;
    const q = qamrov(r, rot), N = masshtab(q.w, q.h, w, h), L = Math.round(e.L / M * 20);
    if (!b || N < b.N || (N === b.N && (L > b.L || (L === b.L && Math.abs(rot) < Math.abs(b.rot) - 0.01)))) b = { rot, N, L };
  }
  return { rot: b!.rot, N: b!.N };
}
/** w × h metr joyga (mm) sigʻadigan eng yirik GOST masshtabi */
export const masshtab = (wm: number, hm: number, w: number, h: number): number => { const need = Math.max(wm / w, hm / h) * 1000 - 1e-6; return GOST.find(g => g >= need) ?? Math.ceil(need / 10000) * 10000; };
let CL = 0;
/** Varaqlar bitta sahifaga qoʻyiladi: kesish va gradient raqamlari takrorlanmasin */
export const yangiId = (): number => ++CL;
export const idNol = (): void => { CL = 0; };
export const clip = (r: { x: number; y: number; w: number; h: number }, inner: string) => { const id = `bgk${yangiId()}`; return `<clipPath id="${id}"><rect x="${f2(r.x)}" y="${f2(r.y)}" width="${f2(r.w)}" height="${f2(r.h)}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`; };
export const fillD = (d: string, f: string, ex = '') => (d ? `<path d="${d}" fill="${f}" fill-rule="evenodd"${ex}/>` : '');
export const strokeD = (d: string, c: string, w: number, ex = '') => (d ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f2(w)}" stroke-linejoin="round"${ex.includes('stroke-linecap') ? '' : ' stroke-linecap="round"'}${ex}/>` : '');   // ex da linecap boʻlsa — takror atribut SVG ni buzadi
export const mp = (P: Pj, g: MPoly) => g.map(poly => P.d(poly)).join('');
export const expand = (bb: [number, number, number, number], m: number): [number, number, number, number] => [bb[0] - m, bb[1] - m, bb[2] + m, bb[3] + m];
/** mx — eng katta uzunligi, mm (berilmasa eski qoida: 22 mm dan uzun birinchi yaxlit son) */
export function scaleBar(x: number, y: number, P: Pj, mx?: number): string {
  const M = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000], m = (mx ? [...M].reverse().find(v => v * P.k <= mx) ?? M[0] : M.find(v => v * P.k >= 22)) ?? 1000, w = m * P.k;
  return R(x, y, w / 2, 1.1, K.ink, K.ink, 0.15) + R(x + w / 2, y, w / 2, 1.1, '#fff', K.ink, 0.15) + T(x, y - 1, '0', { s: 2 }) + T(x + w, y - 1, `${m} m`, { s: 2, a: 'end' }) + T(x, y + 4, `M 1:${fmt(Math.round(P.N))}`, { s: 2.2, w: 700 });
}
export const north = (x: number, y: number) => `<path d="M${f2(x)} ${f2(y)}l2 5l-2 -1.4l-2 1.4Z" fill="${K.ink}"/>` + T0(x, y + 8.5, SHIMOL(), { s: 2.4, w: 700, a: 'middle' });
/** Burilgan reja uchun: markazi (x, y), strelka shimolga qaraydi, «N» harfi tik turadi */
export const shimol = (x: number, y: number, rot: number, r = 5): string => { const a = rot * Math.PI / 180; return `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="none" stroke="${K.ink}" stroke-width=".18"/><g transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(rot)})"><path d="M0 ${f2(-r)}L${f2(r * 0.42)} ${f2(r * 0.72)}L0 ${f2(r * 0.4)}Z" fill="${K.ink}"/><path d="M0 ${f2(-r)}L${f2(-r * 0.42)} ${f2(r * 0.72)}L0 ${f2(r * 0.4)}Z" fill="#fff" stroke="${K.ink}" stroke-width=".18"/></g>` + T0(x + Math.sin(a) * (r + 2.2), y - Math.cos(a) * (r + 2.2) + 0.95, SHIMOL(), { s: 2.6, w: 700, a: 'middle' }); };
