/**
 * Albom (TIA) sahifalari — umumiy uslub (17.12, albom kanvasi «Loyiha albomi — prototip» dan, egasi tasdiqlagan qoidalar):
 *  · har sahifada bitta katta chizma, raqamlar chizma ustida ingichka tirsakli chiqarma bilan;
 *  · jadvallar rangsiz klassik (nom | birlik | miqdor, ingichka chiziqlar), meʼyordan farq — yuqori indeks va izoh;
 *  · iqtisodiy grafikda koʻpi bilan bitta tus (koʻk) + zarar uchun qizil; navbatlarga alohida rang berilmaydi;
 *  · aksent sariq faqat bitta obyektda (bogʻcha). Svetofor, progress chiziq, gistogramma yoʻq.
 * Birlik — kanvas pikseli (A3 landshaft albom katagi nisbati ≈ 1176 × 680); Chizmadon katakka butunicha sigʻdiradi.
 */
import { tr, getLang } from '../../i18n';
import type { PlanMap } from '../materials';
export const INK = '#1d1d1b', MUT = '#6b6c65', PAPER = '#fdfdfc', RULE = '#dcddd7', GRID = '#e6e6e1', HAIR = '#c9cac3';
/** foyda / tushum — koʻk; zarar — qizil; diverging oʻrtasi — kulrang (dataviz validatoridan oʻtgan: protan ΔE 18,5) */
export const TUSH = '#1f5a9e', NEG = '#b23a2e', MID = '#efefeb', ACC = '#f0b323';
export const G1 = '#f4f4f1', G2 = '#e3e4de', G3 = '#a9aaa3', G4 = '#7c7d76';
/** sahifa oʻlchami (kanvas pikseli) */
export const PW = 1176, PH = 680;

/**
 * Albom sahifasi → Chizmadon materiali. Ichki hoshiya: mazmun katak chetiga tegmasin (nisbat ≈ A3 albom katagi, 1,72).
 * 22.12 (qayta tekshiruv): sahifa albom varagʻi sarlavhasi ostida turadi — katak ramkasi chizilmaydi (ikkinchi ramka edi), chap va tepa
 * hoshiya 24/18 → 6: mazmun sarlavha bilan bir chiziqdan boshlanadi; oʻng va past hoshiya qoladi — ayrim sahifa oxirgi satri
 * (masalan Koʻrsatkichlardagi «va yana 7 ta») PH dan pastga tushadi va kesilib qolardi.
 */
/** ph — sahifa balandligi (px): sukut butun varaq; «Hudud va iqlim» xaritalari varaqning yuqori qismida (hudud.ts, HUD_H) */
export const albomPage = (svg: string, ph = PH): PlanMap => ({ svg: `<g font-family="Archivo, Arial, sans-serif">${svg}</g>`, vb: [-6, -6, PW + 30, ph + 24], w: PW + 30, h: ph + 24, contain: true, frame: false, mm: MM });

/**
 * Masshtab. Sahifa «Albom sahifasi» katagiga (A3 da 391,5 × 225,4 mm) butunicha sigʻdiriladi: varaqdagi 1 mm = 3,123 px.
 * 22.12 gacha sahifalar 2,8 px/mm bilan hisoblagan (A3 toʻliq eni 420 mm) — yozilgan «M 1:500» chizgʻich bilan 1:558 chiqardi.
 * Boshqa oʻlchamdagi varaqda (A2, A1) Chizmadon sahifani shu katak uchun qayta soʻraydi (PlanMap.mm, materials.ts).
 */
const KATAK = { w: 391.488, h: 225.423 };
const zichlik = (f?: { w: number; h: number }, ph = PH): number => (f?.w && f?.h ? Math.max((PW + 30) / f.w, (ph + 24) / f.h) : Math.max((PW + 30) / KATAK.w, (PH + 24) / KATAK.h));
let MM = zichlik();
/** varaqdagi 1 mm — necha piksel (joriy katakda) */
export const pxmm = (): number => MM;
/** M 1:N da 1 metr — necha piksel */
export const mpx = (N: number): number => 1000 * MM / N;
/** sahifani shu katak (mm) uchun chizish */
export function katakda<T>(fit: { w: number; h: number } | undefined, f: () => T, ph = PH): T { const o = MM; MM = zichlik(fit, ph); try { return f(); } finally { MM = o; } }

export function mix(c: string, t = '#ffffff', w = 0.5): string {
  const a = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), b = [1, 3, 5].map(i => parseInt(t.slice(i, i + 2), 16));
  return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * w).toString(16).padStart(2, '0')).join('');
}
/** xarajat — tushum koʻkining och tusi */
export const XARA = mix(TUSH, '#ffffff', 0.62);

export const n2 = (v: number): string => (Math.round(v * 100) / 100).toString();
export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** oʻzbekcha son: minglar boʻshliq bilan, kasr vergul bilan, manfiy — «−» */
export function num(v: number, d = 0): string {
  const [a, b] = Math.abs(v).toFixed(d).split('.'), en = getLang() === 'en';   // ilova qoidasi (ui/dom.ts): inglizchada 1,091.4, qolganlarida 1 091,4
  return (v < 0 && Number(Math.abs(v).toFixed(d)) !== 0 ? '−' : '') + a.replace(/\B(?=(\d{3})+(?!\d))/g, en ? ',' : '\u00a0') + (b ? (en ? '.' : ',') + b : '');
}

export interface TxO { fs?: number; w?: number; c?: string; a?: 'start' | 'middle' | 'end'; halo?: boolean; it?: boolean }
/** matn (yorliq ostida qogʻoz rangli hoshiya — chiziq ustida oʻqilsin) */
export function tx(x: number, y: number, s: string, o: TxO = {}): string {
  const fs = o.fs ?? 10, w = o.w ?? 400, c = o.c ?? INK;
  return `<text x="${n2(x)}" y="${n2(y)}" font-size="${fs}" font-weight="${w}" fill="${c}"${o.a && o.a !== 'start' ? ` text-anchor="${o.a}"` : ''}${o.it ? ' font-style="italic"' : ''}${o.halo ? ` stroke="${PAPER}" stroke-width="3" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc(s)}</text>`;
}
/** matn eni (Archivo, taxminiy: oʻrtacha belgi ≈ 0,53 em; qalin — 0,56 em) */
export const tw = (s: string, fs = 10, w = 400): number => s.length * fs * (w >= 600 ? 0.56 : 0.53);

/** raqam va uning birligi («21,2 %», «12 m», «8 м») bir qatorda qolsin — oradagi boʻshliq boʻlinmas (\b kirillda ishlamaydi) */
export const birga = (s: string): string => s.replace(/(\d) (?=(?:%|m²|м²|m|м|km|км|ga|га|soat|daq|ч|мин)(?![\p{L}\d²]))/gu, '$1\u00a0');
/** soʻz boʻyicha qatorlarga boʻlish */
export function wrap(s: string, width: number, fs = 10, w = 400): string[] {
  const out: string[] = []; let cur = '';
  for (const wd of birga(s).split(/[ \t\n]+/).filter(Boolean)) {   // boʻlinmas boʻshliq (minglar, birlik) — soʻz ichida
    const t = cur ? cur + ' ' + wd : wd;
    if (cur && tw(t, fs, w) > width) { out.push(cur); cur = wd; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}
/** xatboshi: qatorlar va balandlik */
export function para(x: number, y: number, width: number, s: string, o: TxO & { lh?: number } = {}): { svg: string; h: number } {
  const fs = o.fs ?? 10, lh = o.lh ?? fs * 1.4, ls = wrap(s, width, fs, o.w);
  return { svg: ls.map((l, i) => tx(o.a === 'end' ? x + width : x, y + fs + i * lh, l, o)).join(''), h: ls.length * lh };
}

/** yuqori indeks (izoh raqami) — matn oxiridan keyin */
export const sup = (x: number, y: number, n: number | string, c = INK): string => `<text x="${n2(x + 1)}" y="${n2(y - 4)}" font-size="7" fill="${c}">${esc(String(n))}</text>`;

/** klassik jadval: sarlavha | birlik | miqdor; qatorlar: [nom, birlik, qiymat, izoh raqami?] */
export function ktable(x: number, y: number, w: number, title: string, rows: (string | number | undefined)[][], o: { c2?: number; c3?: number; fs?: number; heads?: [string, string]; bold?: number[]; /** ikkinchi ustun ham qiymat (birlik emas) — qora */ ink2?: boolean; /** ichki qatorlar (chekinish bilan) */ sub?: number[] } = {}): { svg: string; h: number } {
  const fs = o.fs ?? 10, c3 = o.c3 ?? 62, c2 = o.c2 ?? 58, rh = fs * 1.55 + 2, xv = x + w, xu = xv - c3 - 8, hd = o.heads ?? [tr('birlik'), tr('miqdor')];
  // sarlavha ustun nomlariga tegsa (uzun tarjima) — ustun nomlari yozilmaydi, birlik qatorlarda koʻrinadi
  const roomT = xu - tw(hd[0], fs) - 12 - x, heads = tw(title, 11, 600) * (/[\u0400-\u04ff]/.test(title) ? 0.96 : 0.8) <= roomT;   // tw Archivo lotinida ≈ 20 % keng, kirillda aniqroq
  let g = tx(x, y + 11, title, { fs: 11, w: 600 }) + (heads ? tx(xu, y + 11, hd[0], { fs, c: MUT, a: 'end' }) + tx(xv, y + 11, hd[1], { fs, c: MUT, a: 'end' }) : '');
  let yy = y + 17;
  g += `<line x1="${n2(x)}" y1="${n2(yy)}" x2="${n2(xv)}" y2="${n2(yy)}" stroke="${INK}" stroke-width=".8"/>`;
  rows.forEach((r, ri) => {
    const base = yy + rh - 5.5, v = String(r[2] ?? ''), nt = r[3], bw = o.bold?.includes(ri) ? 600 : 400;
    // nom birlik ustuniga kirmasin: sigʻmasa oxiri «…» bilan qisqaradi
    const ind = o.sub?.includes(ri) ? 12 : 0, u = String(r[1] ?? ''), room = xu - (u ? tw(u, fs) + 10 : 0) - x - ind;
    let nm = String(r[0] ?? ''); if (tw(nm, fs, bw) > room) { while (nm.length > 4 && tw(nm + '…', fs, bw) > room) nm = nm.slice(0, -1); nm = nm.trimEnd() + '…'; }
    g += tx(x + ind, base, nm, { fs, w: bw }) + tx(xu, base, u, { fs, c: o.ink2 ? INK : MUT, a: 'end' });
    if (nt != null && nt !== '') g += tx(xv - 6, base, v, { fs, a: 'end' }) + `<text x="${n2(xv - 5)}" y="${n2(base - 4)}" font-size="7" fill="${INK}">${esc(String(nt))}</text>`;
    else g += tx(xv, base, v, { fs, a: 'end' });
    yy += rh;
    g += `<line x1="${n2(x)}" y1="${n2(yy)}" x2="${n2(xv)}" y2="${n2(yy)}" stroke="${RULE}" stroke-width=".7"/>`;
  });
  void c2;
  return { svg: g, h: yy - y };
}
/** jadval katagi: matn yoki [matn, izoh raqami] */
export type Cell = string | [string, string];
/**
 * Koʻp ustunli klassik jadval (rangsiz): birinchi ustun — nom, qolganlari — qiymat (oʻngga tekislangan, ustun nomlari kulrang).
 * Izoh raqami: qiymatdan keyin (ktable kabi), nomda — yuqori indeks (tspan). cw — qiymat ustunlari eni; mut — kulrang ustunlar (masalan «meʼyor»).
 */
export function mtable(x: number, y: number, w: number, title: string, heads: Cell[], rows: Cell[][], o: { cw?: number[]; fs?: number; bold?: number[]; mut?: number[] } = {}): { svg: string; h: number } {
  const fs = o.fs ?? 10, nc = heads.length, rh = fs * 1.55 + 2, cw = o.cw ?? heads.map(() => Math.min(60, (w * 0.6) / Math.max(1, nc)));
  const xr: number[] = []; let xl = x + w;
  for (let i = nc - 1; i >= 0; i--) { xr[i] = xl; xl -= cw[i]; }
  const split = (c: Cell): [string, string] => (typeof c === 'string' ? [c, ''] : c);
  const val = (c: Cell, xa: number, yb: number, t: TxO): string => {
    const [v, n] = split(c);
    return n ? tx(xa - 6, yb, v, { ...t, a: 'end' }) + `<text x="${n2(xa - 5)}" y="${n2(yb - 4)}" font-size="7" fill="${t.c ?? INK}">${esc(n)}</text>` : tx(xa, yb, v, { ...t, a: 'end' });
  };
  const name = (c: Cell, yb: number, t: TxO): string => {
    const [v0, n] = split(c), room = xl - x - 8 - (n ? 8 : 0), bw = t.w ?? 400;
    let v = v0; if (tw(v, fs, bw) * 0.9 > room) { while (v.length > 4 && tw(v + '…', fs, bw) * 0.9 > room) v = v.slice(0, -1); v = v.trimEnd() + '…'; }
    return n ? tx(x, yb, v, t).replace('</text>', `<tspan dx="1.5" dy="-4" font-size="7">${esc(n)}</tspan></text>`) : tx(x, yb, v, t);
  };
  let g = name(title, y + 11, { fs: 11, w: 600 });
  heads.forEach((hd, i) => { g += val(hd, xr[i], y + 11, { fs, c: MUT }); });
  let yy = y + 17;
  g += `<line x1="${n2(x)}" y1="${n2(yy)}" x2="${n2(x + w)}" y2="${n2(yy)}" stroke="${INK}" stroke-width=".8"/>`;
  rows.forEach((r, ri) => {
    const base = yy + rh - 5.5, bw = o.bold?.includes(ri) ? 600 : 400;
    g += name(r[0] ?? '', base, { fs, w: bw });
    for (let i = 0; i < nc; i++) g += val(r[i + 1] ?? '', xr[i], base, { fs, w: bw, c: o.mut?.includes(i) ? MUT : INK });
    yy += rh;
    g += `<line x1="${n2(x)}" y1="${n2(yy)}" x2="${n2(x + w)}" y2="${n2(yy)}" stroke="${RULE}" stroke-width=".7"/>`;
  });
  return { svg: g, h: yy - y };
}
/** izohlar: «1  matn» — bir qatorda ketma-ket (har biri oʻz eni bilan), sigʻmasa keyingi qatorga */
export function notes(x: number, y: number, w: number, items: string[], fs = 9.5): { svg: string; h: number } {
  let g = '', cx = x, cy = y, lh = fs * 1.4;
  items.forEach((s, i) => {
    const t = `${i + 1}   ${s}`, ww = tw(t, fs) + 22;
    if (cx > x && cx + ww > x + w) { cx = x; cy += lh; }
    g += tx(cx, cy + fs, String(i + 1), { fs, c: MUT }) + tx(cx + 14, cy + fs, s, { fs, c: MUT });
    cx += ww;
  });
  return { svg: g, h: cy - y + lh };
}
/** izohlar: «3  matn» — har biri alohida qatorda (uzun boʻlsa oʻraladi) */
export function fnotes(x: number, y: number, w: number, items: [number, string][]): { svg: string; h: number } {
  let g = '', yy = y;
  for (const [n, s] of items) { const p = para(x + 14, yy, w - 14, s, { fs: 9, lh: 12.5, c: MUT }); g += tx(x, yy + 9, String(n), { fs: 9, c: MUT }) + p.svg; yy += p.h + 2; }
  return { svg: g, h: yy - y };
}
/** tirsakli chiqarma: (ax, ay) nuqtadan tik, keyin gorizontal matn ostigacha; matn (tx0, ty0) dan, anchor — chap yoki oʻng */
export function lead(ax: number, ay: number, tx0: number, ty0: number, l1: string, l2: string, a: 'start' | 'end' = 'start', dot: 'fill' | 'ring' = 'fill'): string {
  const w = Math.max(tw(l1, 10, 500), tw(l2, 9)), ly = ty0 + 4, ex = a === 'start' ? tx0 + w : tx0 - w;
  // chiziq matnning nuqtaga yaqin uchidan chiqadi. Matn eni taxminiy (tw), shuning uchun langar ham shu uchga koʻchiriladi —
  // aks holda chiziq bilan yozuv orasida boʻshliq qolardi (22.12: «Bor: 2 qavat …» 35 px uzilib turardi)
  const far = Math.abs(ex - ax) < Math.abs(tx0 - ax), A = far ? (a === 'start' ? 'end' : 'start') : a, X = far ? ex : tx0, near = A === 'start' ? X - 4 : X + 4;
  return `<path d="M${n2(near)} ${n2(ly)} L${n2(ax)} ${n2(ly)} L${n2(ax)} ${n2(ay)}" fill="none" stroke="${INK}" stroke-width=".5"/>`
    + (dot === 'fill' ? `<circle cx="${n2(ax)}" cy="${n2(ay)}" r="1.5" fill="${INK}"/>` : `<circle cx="${n2(ax)}" cy="${n2(ay)}" r="1.6" fill="#fff" stroke="${INK}" stroke-width=".6"/>`)
    + tx(X, ty0, l1, { fs: 10, w: 500, a: A, halo: true }) + (l2 ? tx(X, ty0 + 13, l2, { fs: 9, c: MUT, a: A, halo: true }) : '');
}
/** «chiroyli» oʻq qadami */
export function niceStep(span: number, n = 5): number {
  const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}

/* ---------- toʻqnashuvsiz yorliq joylash (oddiy toʻrtburchaklar) ---------- */
export interface Box { x0: number; y0: number; x1: number; y1: number }
export const hit = (a: Box, b: Box, pad = 0): boolean => a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;
/** chiziqni mayda qutilarga boʻlish (yorliq chiziq ustiga tushmasin) */
export function lineBoxes(pts: [number, number][], r = 2.5): Box[] {
  const out: Box[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; out.push({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }); }
  }
  return out;
}
