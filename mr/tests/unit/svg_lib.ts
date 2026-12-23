// @ts-ignore
import fs from 'node:fs';
/** Varaq sinovlari uchun: SVG ni oʻqib, yozuv, rang va shakllarni varaq millimetrida qaytaradi (brauzersiz) */
export interface Yozuv { x: number; y: number; w: number; h: number; s: string; reja: boolean }
export interface Shakl { pts: [number, number][]; fill: string; stroke: string; reja: boolean; leg: boolean }
type M = [number, number, number, number, number, number];
const mul = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
function mat(t: string | undefined): M {
  let m: M = [1, 0, 0, 1, 0, 0];
  for (const q of (t ?? '').matchAll(/(translate|scale|rotate|matrix)\(([^)]*)\)/g)) {
    const v = q[2].split(/[\s,]+/).map(Number);
    if (q[1] === 'translate') m = mul(m, [1, 0, 0, 1, v[0], v[1] ?? 0]);
    else if (q[1] === 'scale') m = mul(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0]);
    else if (q[1] === 'matrix') m = mul(m, v as unknown as M);
    else { const a = v[0] * Math.PI / 180, r: M = [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]; m = v.length > 1 ? mul(mul(mul(m, [1, 0, 0, 1, v[1], v[2]]), r), [1, 0, 0, 1, -v[1], -v[2]]) : mul(m, r); }
  }
  return m;
}
/** Arial kengliklari (1/1000 em): oʻlchov kod bilan bir xil jadvaldan emas, sinovning oʻz jadvalidan */
const EN: Record<string, number> = {}; const qoy = (s: string, w: number) => { for (const c of s) EN[c] = w; };
qoy(' !,./:;[]\\|I·', 278); qoy("ijl'ʻʼ‘’", 222); qoy('ft', 278); qoy('()r-–{}*²³', 333); qoy('0123456789abdeghnopqu_$?#«»', 556); qoy('ckvsxyz', 500); qoy('m', 833); qoy('w', 722); qoy('ABEKPSVXY', 667); qoy('CDHNRU', 722); qoy('GOQ', 778); qoy('FTZ', 611); qoy('L', 556); qoy('M', 833); qoy('W', 944); qoy('J', 500); qoy('%', 889); qoy('+=<>~×−±≥≤', 584); qoy('—…→№', 1000); qoy('°', 400);
qoy('аеёоэ', 556); qoy('бгзтх', 500); EN['г'] = 365; EN['з'] = 458; EN['т'] = 458; qoy('внийпцял', 555); qoy('к', 438); qoy('м', 688); qoy('ж', 669); qoy('с', 500); qoy('у', 500); qoy('р', 556); qoy('д', 583); qoy('ф', 823); qoy('ч', 521); qoy('ш', 802); qoy('щ', 823); qoy('ы', 719); qoy('ьъ', 560); qoy('ю', 750);
qoy('АВЕРЁЧ', 667); qoy('БЛЬ', 656); qoy('ГТ', 580); qoy('ДНПСЯЙИ', 720); qoy('ЖШЩЮ', 940); qoy('З', 604); qoy('К', 583); qoy('М', 833); qoy('ОФ', 778); qoy('У', 635); qoy('Х', 667); qoy('ЦЭЫ', 760);
export const eni = (s: string, fs: number, bold = false): number => { let w = 0; for (const c of s) w += EN[c] ?? 600; return w / 1000 * fs * (bold ? 1.06 : 1); };
/** PDF shrifti (ui/pdf.ts, `tor`) kengliklari shrift faylining oʻzidan: cmap (4-format) va hmtx jadvallari */
function shrift(fayl: string): (c: string) => number {
  const b = fs.readFileSync(`node_modules/dejavu-fonts-ttf/ttf/${fayl}.ttf`) as { readUInt16BE(o: number): number; readUInt32BE(o: number): number; toString(e: string, a: number, z: number): string }, u = (o: number) => b.readUInt16BE(o), T: Record<string, number> = {};
  for (let i = 0; i < u(4); i++) T[b.toString('latin1', 12 + 16 * i, 16 + 16 * i)] = b.readUInt32BE(20 + 16 * i);
  let c = 0; for (let i = 0; i < u(T.cmap + 2); i++) { const o = T.cmap + b.readUInt32BE(T.cmap + 8 + 8 * i); if (u(T.cmap + 4 + 8 * i) === 3 && u(o) === 4) c = o; }
  const n = u(c + 6) / 2, em = u(T.head + 18), nh = u(T.hhea + 34);
  return ch => { const k = ch.charCodeAt(0); let g = 0; for (let i = 0; i < n; i++) if (u(c + 14 + 2 * i) >= k) { const a = u(c + 16 + 2 * (n + i)), d = u(c + 16 + 2 * (2 * n + i)), ro = c + 16 + 2 * (3 * n + i), r = u(ro); if (a <= k) g = r ? u(ro + r + 2 * (k - a)) : k + d & 0xffff; if (g && r) g = g + d & 0xffff; break; } return u(T.hmtx + 4 * Math.min(g, nh - 1)) / em; };
}
const PDF = new Map<boolean, (c: string) => number>(), ESDA = new Map<string, number>();
export const eniPdf = (s: string, fs: number, bold = false): number => { if (!PDF.has(bold)) PDF.set(bold, shrift(bold ? 'DejaVuSansCondensed-Bold' : 'DejaVuSansCondensed')); const f = PDF.get(bold)!; let w = 0; for (const c of s) { const k = c + +bold; let e = ESDA.get(k); if (e === undefined) ESDA.set(k, e = f(c)); w += e; } return w * fs; };
const yech = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
/** d dagi mutlaq va nisbiy M/L/H/V/C/Q/S/A/Z nuqtalari (egrilarning faqat oxirgi nuqtasi) */
function dPts(d: string): [number, number][] {
  const out: [number, number][] = []; let x = 0, y = 0, sx = 0, sy = 0;
  for (const m of d.matchAll(/([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g)) {
    const c = m[1], r = c === c.toLowerCase(), v = (m[2].match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number), n: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }, k = n[c.toLowerCase()];
    if (!k) { x = sx; y = sy; continue; }
    for (let i = 0; i + k <= v.length; i += k) { const e = v.slice(i, i + k), C = c.toLowerCase(); if (C === 'h') x = r ? x + e[0] : e[0]; else if (C === 'v') y = r ? y + e[0] : e[0]; else { x = r ? x + e[k - 2] : e[k - 2]; y = r ? y + e[k - 1] : e[k - 1]; } if (C === 'm' && i === 0) { sx = x; sy = y; } out.push([x, y]); }
  }
  return out;
}
export function oqi(svg: string, pdf = false): { matn: Yozuv[]; shakl: Shakl[] } {
  const matn: Yozuv[] = [], shakl: Shakl[] = [], st: { m: M; reja: boolean; leg: boolean; skip: boolean; fill: string; stroke: string }[] = [{ m: [1, 0, 0, 1, 0, 0], reja: false, leg: false, skip: false, fill: '', stroke: '' }];
  for (const q of svg.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>([^<]*)/g)) {
    const [, yop, nom, atr, oz, ich] = q;
    if (yop) { if (['g', 'defs', 'clipPath', 'svg'].includes(nom)) st.pop(); continue; }
    const a = (k: string) => new RegExp(`\\s${k}="([^"]*)"`).exec(atr)?.[1], T = st[st.length - 1], m = mul(T.m, mat(a('transform'))), p = (x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    if (['g', 'defs', 'clipPath', 'svg'].includes(nom)) { if (!oz) st.push({ m: nom === 'svg' ? T.m : m, reja: T.reja || (nom === 'g' && !!a('clip-path')), leg: T.leg || a('class') === 'leg', skip: T.skip || nom === 'defs' || nom === 'clipPath', fill: a('fill') ?? T.fill, stroke: a('stroke') ?? T.stroke }); continue; }
    if (T.skip) continue;
    const S = (pts: [number, number][]) => shakl.push({ pts: pts.map(z => p(z[0], z[1])), fill: a('fill') ?? T.fill, stroke: a('stroke') ?? T.stroke, reja: T.reja, leg: T.leg });
    if (nom === 'text') { const fs = +(a('font-size') ?? 3), s = yech(ich), w = (pdf ? eniPdf : eni)(s, fs, !!a('font-weight')), an = a('text-anchor') ?? 'start', [x, y] = p(+(a('x') ?? 0), +(a('y') ?? 0)), k = Math.hypot(m[0], m[1]); matn.push({ x: x - (an === 'end' ? w * k : an === 'middle' ? w * k / 2 : 0), y: y - fs * 0.74 * k, w: w * k, h: fs * 0.78 * k, s, reja: T.reja }); }
    else if (nom === 'path') S(dPts(a('d') ?? ''));
    else if (nom === 'rect') { const x = +(a('x') ?? 0), y = +(a('y') ?? 0), w = +(a('width') ?? 0), h = +(a('height') ?? 0); S([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]); }
    else if (nom === 'line') S([[+(a('x1') ?? 0), +(a('y1') ?? 0)], [+(a('x2') ?? 0), +(a('y2') ?? 0)]]);
    else if (nom === 'circle') { const x = +(a('cx') ?? 0), y = +(a('cy') ?? 0), r = +(a('r') ?? 0); S([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]]); }
  }
  return { matn, shakl };
}
/** koʻpburchak yuzasi */
export const yuzaMm = (r: [number, number][]): number => { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s) / 2; };
