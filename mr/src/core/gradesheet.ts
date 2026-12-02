/**
 * Vertikal rejalashtirish varaqlari uchun geometriya va jadvallar (01.12.2026) — sof funksiyalar; chizish — core/sheet.ts.
 * Ikki varaq: «Relyefni tashkil etish rejasi» va «Yer massalari kartogrammasi» + hajmlar vedomosti.
 * Shakl manbasi: GOST 21.508-2020, 7 va 8-boʻlimlar, 6 va 7-shakllar (meganorm.ru matni boʻyicha qisqa bayon; Oʻzbekistonda
 * qabul qilinmagan — AMALIYOT, «andoza»): loyiha gorizontallari kesimi 0,10 / 0,20 m (bir xil nishabda 0,50 m) — 7.6;
 * bino burchagida loyiha / mavjud otmetka kasr bilan — 7.2; kvadrat tomoni odatda 20 m (10, 25, 40, 50 m mumkin) — 8.3;
 * burchaklarda loyiha, mavjud va ishchi otmetka, nol chizigʻi, qazish 45° shtrix, har kvadratda hajm — 8.2;
 * har ustun ostida toʻkish va qazish yigʻindisi, umumiysi oʻngda — 8.4.
 * Loyiha hujjati: claude/vertikal-reja-holat.md.
 */
import type { XY } from './geo';
import { sample, inPoly, type GGrid, type Carto } from './grading';
import type { GradeResult } from './gradeplan';

export interface SheetGrade {
  grid: GGrid; E: ArrayLike<number>; D: ArrayLike<number>; inside: Uint8Array; carto: Carto;
  cut: number; fill: number; net: number; area: number; shift: number; compact: number; balance: boolean;
  /** koʻcha oʻqi boʻyicha: [x, y, loyiha z, mavjud z] */
  profiles: [number, number, number, number][][];
  /** bino maydonchalari: kontur va burchaklardagi loyiha / mavjud otmetka */
  pads: { ring: XY[]; z: number; corners: { p: XY; d: number; e: number }[] }[];
  /** uchastka (mahalliy, metr) — varaq masshtabiga mos kvadratlar uchun kartogramma qayta yigʻiladi */
  site: XY[][];
  /** sath nishabi chegarasi, ulushda, va birlik belgisi */
  limits: [number, number]; unit: '‰' | '%';
  stale?: boolean;
}

export function sheetGrade(r: GradeResult, stale = false): SheetGrade {
  const g = r.inp.grid, D = r.out.D, E = r.inp.E;
  const pads = (r.inp.buildings ?? []).map(b => {
    const cx = b.ring.reduce((a, p) => a + p[0], 0) / b.ring.length, cy = b.ring.reduce((a, p) => a + p[1], 0) / b.ring.length;
    // burchakda loyiha otmetkasi — maydoncha sathi (maydoncha tekis; toʻrdan olinsa chetda tashqi tugunlar bilan aralashadi)
    const z = sample(g, D, cx, cy);
    return { ring: b.ring, z, corners: b.ring.map(p => ({ p, d: z, e: sample(g, E, p[0], p[1]) })) };
  });
  return { grid: g, E, D, inside: r.out.inside, carto: r.carto, site: r.inp.site, cut: r.out.cut, fill: r.out.fill, net: r.out.net, area: r.out.area, shift: r.out.shift,
    compact: r.set.compact, balance: r.set.balance, profiles: r.out.profiles, pads, limits: [r.limits.min, r.limits.max], unit: r.set.unit === 'foiz' ? '%' : '‰', stale };
}

/** Loyiha gorizontallari kesimi, m: 0,1 → 0,2 → 0,5 (GOST 7.6), katta farqda 1 / 2 / 5 — chiziqlar soni ≈ 40 dan oshmasin */
export function designStep(range: number): number {
  for (const s of [0.1, 0.2, 0.5, 1, 2, 5, 10]) if (range / s <= 40) return s;
  return 20;
}
export const levelsOf = (min: number, max: number, step: number): number[] => {
  const out: number[] = []; for (let k = Math.ceil(min / step - 1e-9); k * step <= max + 1e-9; k++) out.push(Math.round(k * step * 100) / 100);
  return out;
};
/** har 5-chi gorizontal qalin */
export const isIndex = (lv: number, step: number): boolean => Math.abs(lv / (step * 5) - Math.round(lv / (step * 5))) < 1e-6;

/** Toʻgʻri toʻrtburchak toʻrda izochiziqlar (marching squares). mask berilsa — faqat toʻrt tuguni ham mask ichida boʻlgan kataklar. */
export function gridContours(g: GGrid, H: (k: number) => number, levels: number[], mask?: ArrayLike<number>): { lv: number; segs: [XY, XY][] }[] {
  const P = (i: number, j: number): XY => [g.x0 + i * g.step, g.y0 + j * g.step], K = (i: number, j: number) => j * g.nx + i;
  return levels.map(lv => {
    const segs: [XY, XY][] = [];
    const cut = (i1: number, j1: number, i2: number, j2: number): XY => { const a = H(K(i1, j1)), b = H(K(i2, j2)), t = a === b ? 0.5 : (lv - a) / (b - a), p = P(i1, j1), q = P(i2, j2); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    for (let j = 0; j < g.ny - 1; j++) for (let i = 0; i < g.nx - 1; i++) {
      if (mask && !(mask[K(i, j)] && mask[K(i + 1, j)] && mask[K(i + 1, j + 1)] && mask[K(i, j + 1)])) continue;
      const k = (H(K(i, j)) >= lv ? 1 : 0) | (H(K(i + 1, j)) >= lv ? 2 : 0) | (H(K(i + 1, j + 1)) >= lv ? 4 : 0) | (H(K(i, j + 1)) >= lv ? 8 : 0);
      if (k === 0 || k === 15) continue;
      const B = () => cut(i, j, i + 1, j), R = () => cut(i + 1, j, i + 1, j + 1), T = () => cut(i, j + 1, i + 1, j + 1), L = () => cut(i, j, i, j + 1);
      switch (k) {
        case 1: case 14: segs.push([L(), B()]); break;
        case 2: case 13: segs.push([B(), R()]); break;
        case 3: case 12: segs.push([L(), R()]); break;
        case 4: case 11: segs.push([R(), T()]); break;
        case 6: case 9: segs.push([B(), T()]); break;
        case 7: case 8: segs.push([L(), T()]); break;
        case 5: segs.push([L(), T()], [B(), R()]); break;
        case 10: segs.push([L(), B()], [R(), T()]); break;
      }
    }
    return { lv, segs };
  });
}
/** Nol ishlar chizigʻi: ishchi otmetka (loyiha − mavjud) = 0 */
export function zeroLine(s: SheetGrade): [XY, XY][] {
  return gridContours(s.grid, k => s.D[k] - s.E[k], [0], s.inside)[0].segs;
}
/** Ishchi otmetka boʻyicha kataklar qatorlari (bir xil belgili ketma-ket kataklar birlashtirilgan): sign −1 qazish, +1 toʻkish; |h| < eps — tashlanadi */
export function workRuns(s: SheetGrade, eps = 0.05): { sign: -1 | 1; x0: number; x1: number; y0: number; y1: number }[] {
  const g = s.grid, h2 = g.step / 2, out: { sign: -1 | 1; x0: number; x1: number; y0: number; y1: number }[] = [];
  for (let j = 0; j < g.ny; j++) {
    let run = 0, i0 = 0;
    const flush = (i1: number) => { if (run) out.push({ sign: run as -1 | 1, x0: g.x0 + i0 * g.step - h2, x1: g.x0 + i1 * g.step + h2, y0: g.y0 + j * g.step - h2, y1: g.y0 + j * g.step + h2 }); };
    for (let i = 0; i < g.nx; i++) {
      const k = j * g.nx + i, h = s.inside[k] ? s.D[k] - s.E[k] : 0, c = h <= -eps ? -1 : h >= eps ? 1 : 0;
      if (c !== run) { flush(i - 1); run = c; i0 = i; }
    }
    flush(g.nx - 1);
  }
  return out;
}

/** Koʻcha oʻqi boʻyicha nishab koʻrsatkichlari: profil sinish nuqtalari orasida — yoʻnalish (pastga), nishab ‰ va uzunlik, m.
 *  Sinish nuqtalari — profilni (masofa, otmetka) tekisligida Duglas–Peyker bilan soddalashtirish: `tol` m dan kichik ogʻish — sinish emas. */
export interface SlopeSeg { a: XY; b: XY; za: number; zb: number; len: number; s: number }
export function streetSlopes(pr: [number, number, number, number][], tol = 0.05): SlopeSeg[] {
  if (pr.length < 2) return [];
  const st: number[] = [0]; for (let i = 1; i < pr.length; i++) st.push(st[i - 1] + Math.hypot(pr[i][0] - pr[i - 1][0], pr[i][1] - pr[i - 1][1]));
  const keep = new Uint8Array(pr.length); keep[0] = keep[pr.length - 1] = 1;
  const dp = (a: number, b: number): void => { let m = -1, md = tol; const L = st[b] - st[a] || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(pr[i][2] - (pr[a][2] + (pr[b][2] - pr[a][2]) * (st[i] - st[a]) / L)); if (d > md) { md = d; m = i; } }
    if (m > 0) { keep[m] = 1; dp(a, m); dp(m, b); } };
  dp(0, pr.length - 1);
  const out: SlopeSeg[] = []; let i0 = 0;
  for (let i = 1; i < pr.length; i++) { if (!keep[i]) continue; const l = st[i] - st[i0];
    if (l > 1e-6) { const A = pr[i0], B = pr[i], down = A[2] >= B[2], a = down ? A : B, b = down ? B : A; out.push({ a: [a[0], a[1]], b: [b[0], b[1]], za: a[2], zb: b[2], len: l, s: Math.abs(A[2] - B[2]) / l * 1000 }); }
    i0 = i; }
  return out;
}

/** Kartogramma yozuvlari zichligi: kvadratning varaqdagi tomoni (mm) boʻyicha.
 *  'full' — burchakda loyiha / mavjud / ishchi (≥ 16 mm); 'work' — faqat ishchi otmetka (≥ 9 mm); 'vol' — faqat hajmlar */
export const cartoMode = (qMm: number): 'full' | 'work' | 'vol' | 'none' => qMm >= 19 ? 'full' : qMm >= 11 ? 'work' : qMm >= 7 ? 'vol' : 'none';
/** Varaq masshtabiga mos kvadrat tomoni, m: sozlamadagi q dan kichik emas va varaqda ≥ 19 mm (burchak yozuvlari sigʻadi); mmPerM — 1 m necha mm */
export function cartoSide(q: number, mmPerM: number): number { for (const s of [10, 20, 40, 50, 100, 200]) if (s >= q && s * mmPerM >= 19) return s; return 200; }
/** 45° shtrix kesmalari: qatorlar (toʻgʻri toʻrtburchaklar) ichida, chiziqlar qatordan qatorga uzluksiz (x − y = c, c — d ga karrali) */
export function hatchRuns(runs: { x0: number; x1: number; y0: number; y1: number }[], d: number): [XY, XY][] {
  const out: [XY, XY][] = [];
  for (const r of runs) for (let c = Math.ceil((r.x0 - r.y1) / d) * d; c <= r.x1 - r.y0; c += d) {
    const xa = Math.max(r.x0, r.y0 + c), xb = Math.min(r.x1, r.y1 + c); if (xb - xa > 1e-6) out.push([[xa, xa - c], [xb, xb - c]]);
  }
  return out;
}

/** Kartogrammada koʻrinadigan kvadratlar (uchastkaga tegmaganlari — yoʻq) va tugunlar (kamida bitta shunday kvadratga tegishli) */
export function cartoCells(c: Carto): { cells: { c: number; r: number; fill: number; cut: number }[]; nodes: { c: number; r: number; d: number; e: number; w: number }[] } {
  const cells: { c: number; r: number; fill: number; cut: number }[] = [], used = new Uint8Array((c.cols + 1) * (c.rows + 1));
  for (let r = 0; r < c.rows; r++) for (let q = 0; q < c.cols; q++) { const k = r * c.cols + q; if (Number.isNaN(c.fill[k])) continue;
    cells.push({ c: q, r, fill: c.fill[k], cut: c.cut[k] }); for (const [a, b] of [[q, r], [q + 1, r], [q, r + 1], [q + 1, r + 1]]) used[b * (c.cols + 1) + a] = 1; }
  const nodes: { c: number; r: number; d: number; e: number; w: number }[] = [];
  for (let r = 0; r <= c.rows; r++) for (let q = 0; q <= c.cols; q++) { const k = r * (c.cols + 1) + q; if (used[k]) nodes.push({ c: q, r, d: c.design[k], e: c.exist[k], w: c.work[k] }); }
  return { cells, nodes };
}

/**
 * Hajmlar vedomosti (GOST 21.508-2020, 7-shakl tuzilishi; hisoblanmagan qatorlar ochiq koʻrsatiladi):
 * [nomi, toʻkish (+), qazish (−)] — m³, butun son. Yaroqli grunt jami: toʻkish tomonida — zichlanish bilan birga kerak boʻladigan hajm.
 */
export function vedomost(s: Pick<SheetGrade, 'cut' | 'fill' | 'compact'>, tr: (k: string) => string = k => k): { rows: [string, string, string][]; need: number; have: number; diff: number } {
  const f = (v: number) => Math.round(v).toLocaleString('ru-RU').replace(/ | /g, ' ');
  const comp = s.fill * (s.compact - 1), need = s.fill + comp, have = s.cut, diff = have - need;
  const rows: [string, string, string][] = [
    [tr('1. Hududni tekislash grunti'), f(s.fill), f(s.cut)],
    [tr('2. Siqib chiqarilgan grunt'), '', '—'],
    [tr('3. Zichlanishga tuzatish'), s.compact > 1 ? f(comp) : '—', ''],
    [tr('4. Jami yaroqli grunt'), f(need), f(have)],
    [tr(diff > -0.5 ? '5. Yaroqli grunt ortiqchasi' : '5. Yaroqli grunt yetishmovchiligi'), diff > -0.5 ? f(Math.max(0, diff)) : '', diff > -0.5 ? '' : f(-diff)],
    [tr('6. Unumdor qatlam va yaroqsiz grunt'), '', '—'],
  ];
  return { rows, need, have, diff };
}

/** Otmetka yozuvi: ikki xonali, vergul bilan */
export const mark = (v: number): string => v.toFixed(2).replace('.', ',');
/** Ishchi otmetka: belgisi bilan (+ toʻkish, − qazish) */
export const workMark = (v: number): string => `${v >= 0.005 ? '+' : v <= -0.005 ? '−' : ''}${Math.abs(v).toFixed(2).replace('.', ',')}`;
export { inPoly };
