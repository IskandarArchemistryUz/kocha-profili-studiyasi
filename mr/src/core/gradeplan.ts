/**
 * Vertikal rejalashtirish — loyiha hujjatidan hisob kirishini yigʻish (01.12.2026). Yadro — core/grading.ts.
 * Meʼyor qiymatlari shu yerda, manbasi bilan. Loyiha hujjati: claude/vertikal-reja-holat.md.
 *
 * BIRLIK HAQIDA (TALQIN, egasi 01.12 tasdiqlagan): ShNQ 2.07.01-23 ning 55-jadvalida «foiz» yozilgan, lekin qiymatlar (2–50)
 * va shu hujjatning 346-bandi (trotuar «60 foiz»; ShNQ 2.07.06-24, 111-bandda xuddi shu qoida — 60 ‰) promille ekanini
 * koʻrsatadi. Sukut — ‰; foydalanuvchi «foiz» ga almashtira oladi (settings.grade.unit). 20 va 24-jadvallardagi
 * «uzunasiga eng katta qiyalik, foiz» (40–80) — faqat ‰ (65 % li koʻcha boʻlmaydi).
 */
import type { Project, GradeSet } from './doc';
import type { XY } from './geo';
import { frame } from './geo';
import { PROFILES, type Cat } from './profiles';
import { grade, cartogram, inPoly, type GGrid, type GradeIn, type GradeOut, type Carto } from './grading';

export type Soil = 'loy' | 'qum' | 'lyoss' | 'chokuvchan';
export const SOILS: Soil[] = ['loy', 'qum', 'lyoss', 'chokuvchan'];
export const SOIL_NAME: Record<Soil, string> = { loy: 'Loyli', qum: 'Qumli', lyoss: 'Lyoss, mayda qum', chokuvchan: 'II turdagi choʻkuvchan tuproq' };
/** yillik yogʻin ustunlari, mm: ≤ 150 · 151–300 · 301–450 · ≥ 450 */
export const RAIN_COLS = ['≤ 150', '151–300', '301–450', '≥ 450'] as const;
/** ShNQ 2.07.01-23, 601-band, 55-jadval: [eng kam, eng koʻp] — jadvaldagi sonlar (birlik — yuqoridagi izoh) */
export const TABLE55: Record<Soil, [number, number][]> = {
  loy: [[2, 50], [2, 50], [3, 50], [3, 50]],
  qum: [[2, 30], [10, 30], [20, 30], [30, 30]],
  lyoss: [[2, 10], [3, 10], [5, 10], [10, 10]],
  chokuvchan: [[2, 10], [3, 10], [5, 10], [5, 10]],
};
/** Koʻcha oʻqi boʻylama qiyaligining eng katta qiymati, ‰ — ShNQ 2.07.01-23: 20-jadval (shahar magistrali 3-sinf va tuman — 65, 70 km/soatda;
 *  mahalliy turar joy koʻchalari — 80; piyodalar koʻchalari — 50) va 24-jadval (asosiy oʻtish yoʻllari — 70) */
export const STREET_SMAX: Record<Cat, number> = { 'shahar-magistral-3': 65, 'tuman-magistral': 65, mahalliy: 80, otish: 70, piyoda: 50 };
/** Eng kam boʻylama qiyalik, ‰ — ShNQ 2.07.06-24, 112 va 114-bandlar (yon ariq va yopiq suv chetlatuvchi inshoot ≥ 4 ‰); koʻcha oʻqiga qoʻllash — TALQIN */
export const STREET_SMIN = 4;

export const GRADE_DEFAULT: Required<GradeSet> = { soil: 'lyoss', rain: 2, unit: 'promille', balance: true, compact: 1, q: 20 };
export const gradeSet = (doc: Project): Required<GradeSet> => ({ ...GRADE_DEFAULT, ...(doc.settings.grade ?? {}) });
/** daha sirti nishabi chegaralari, ulushda */
export function surfLimits(s: Required<GradeSet>): { min: number; max: number; raw: [number, number] } {
  const raw = TABLE55[s.soil][s.rain], k = s.unit === 'foiz' ? 100 : 1000;
  return { min: raw[0] / k, max: raw[1] / k, raw };
}

/** Atrof relyefi toʻri (context/tiles TerrainGrid): tugun (i, j) → c0 + (−radius + i·step, −radius + j·step) */
export interface Terrain { n: number; step: number; radius: number; c0: XY; h: ArrayLike<number> }
const tSample = (t: Terrain, x: number, y: number): number => {
  const fx = Math.max(0, Math.min(t.n - 1, (x - t.c0[0] + t.radius) / t.step)), fy = Math.max(0, Math.min(t.n - 1, (y - t.c0[1] + t.radius) / t.step));
  const i = Math.min(t.n - 2, Math.floor(fx)), j = Math.min(t.n - 2, Math.floor(fy)), u = fx - i, v = fy - j, H = t.h, n = t.n;
  return H[j * n + i] * (1 - u) * (1 - v) + H[j * n + i + 1] * u * (1 - v) + H[(j + 1) * n + i] * (1 - u) * v + H[(j + 1) * n + i + 1] * u * v;
};

export const GRADE_STEP = 5, GRADE_MAX_NODES = 160_000;
/** null — uchastka yoʻq */
/** tPad — maydonchalar qoʻllangan relyef (core/pads.ts); berilsa, u `t` dan farq qilgan tugunlar qatʼiy loyiha otmetkasi boʻladi */
export function gradeInput(doc: Project, t: Terrain, tPad?: Terrain | null): GradeIn | null {
  if (!doc.site?.rings?.length) return null;
  const fr = frame(doc.origin), s = gradeSet(doc), lim = surfLimits(s);
  const site = doc.site.rings.map(r => r.map(p => fr.toLocal(p)));
  const xs = site[0].map(p => p[0]), ys = site[0].map(p => p[1]);
  const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
  // qadam: 5 m; katta uchastkada tugunlar soni chegarasiga qarab yirikroq (butun metr)
  let step = GRADE_STEP; while (((x2 - x1) / step + 7) * ((y2 - y1) / step + 7) > GRADE_MAX_NODES) step++;
  const x0 = Math.floor(x1 / step) * step - 3 * step, y0 = Math.floor(y1 / step) * step - 3 * step;
  const grid: GGrid = { x0, y0, step, nx: Math.ceil((x2 - x0) / step) + 4, ny: Math.ceil((y2 - y0) / step) + 4 };
  const E = new Float32Array(grid.nx * grid.ny);
  for (let j = 0; j < grid.ny; j++) for (let i = 0; i < grid.nx; i++) E[j * grid.nx + i] = tSample(t, x0 + i * step, y0 + j * step);
  const profs = new Map([...PROFILES, ...(doc.profiles ?? [])].map(p => [p.id, p]));
  const streets = doc.streets.filter(st => st.axis.length >= 2).map(st => {
    const p = profs.get(st.profile), w = p ? p.parts.reduce((a, q) => a + q.w, 0) : 15;
    return { axis: st.axis.map(q => fr.toLocal(q)), half: w / 2, smax: STREET_SMAX[p?.cat ?? 'mahalliy'] / 1000, smin: STREET_SMIN / 1000 };
  });
  const buildings = doc.buildings.filter(b => b.footprint.length >= 3).map(b => ({ ring: b.footprint.map(q => fr.toLocal(q)) }));
  let fixed: GradeIn['fixed'];
  if (tPad) {
    const Z = new Float32Array(E.length), mask = new Uint8Array(E.length), rings = (doc.pads ?? []).map(p => [p.ring.map(q => fr.toLocal(q))]); let any = false;
    for (let j = 0; j < grid.ny; j++) for (let i = 0; i < grid.nx; i++) {
      const q = j * grid.nx + i, x = x0 + i * step, y = y0 + j * step, z = tSample(tPad, x, y); Z[q] = z;
      if (Math.abs(z - E[q]) > 0.01 || rings.some(r => inPoly(x, y, r))) { mask[q] = 1; any = true; }   // maydoncha ichi (yer bilan teng joyi ham) va otkos
    }
    if (any) fixed = { mask, Z };
  }
  return { grid, E, site, streets, buildings, surfMin: lim.min, surfMax: lim.max, balance: s.balance, compact: s.compact, band: 30, ...(fixed ? { fixed } : {}) };
}

export interface GradeResult { inp: GradeIn; out: GradeOut; carto: Carto; set: Required<GradeSet>; limits: { min: number; max: number; raw: [number, number] }; ms: number }
export function gradeProject(doc: Project, t: Terrain, tPad?: Terrain | null): GradeResult | null {
  const inp = gradeInput(doc, t, tPad); if (!inp) return null;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0, out = grade(inp), set = gradeSet(doc);
  return { inp, out, carto: cartogram(inp.grid, inp.E, out.D, inp.site, set.q), set, limits: surfLimits(set), ms: (typeof performance !== 'undefined' ? performance.now() : 0) - t0 };
}

/** Xarita qatlami: ishchi otmetka boʻyicha rang (qazish — issiq, toʻkish — sovuq); |h| < 5 sm — chizilmaydi */
export const GRADE_BINS: [number, number, string][] = [   // [chegara (m, ≥), rang, yorliq]
  [-Infinity, 0x9c2f1f, 'qazish > 2 m'], [-2, 0xd9643a, 'qazish 1–2 m'], [-1, 0xf0a868, 'qazish 0,3–1 m'], [-0.3, 0xf6dcb8, 'qazish < 0,3 m'],
  [0.05, 0xcfe3f2, 'toʻkish < 0,3 m'], [0.3, 0x8dbfe3, 'toʻkish 0,3–1 m'], [1, 0x4a8fc7, 'toʻkish 1–2 m'], [2, 0x1f5c99, 'toʻkish > 2 m'],
];
export function gradeColor(h: number): number | null {
  if (Math.abs(h) < 0.05) return null;
  if (h < 0) return h <= -2 ? GRADE_BINS[0][1] : h <= -1 ? GRADE_BINS[1][1] : h <= -0.3 ? GRADE_BINS[2][1] : GRADE_BINS[3][1];
  return h < 0.3 ? GRADE_BINS[4][1] : h < 1 ? GRADE_BINS[5][1] : h < 2 ? GRADE_BINS[6][1] : GRADE_BINS[7][1];
}
export function gradeCells(r: GradeResult): { pts: XY[]; cols: number[]; cell: number } {
  const g = r.inp.grid, pts: XY[] = [], cols: number[] = [];
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const q = j * g.nx + i; if (!r.out.inside[q]) continue;
    const c = gradeColor(r.out.D[q] - r.inp.E[q]); if (c == null) continue;
    pts.push([g.x0 + i * g.step, g.y0 + j * g.step]); cols.push(c);
  }
  return { pts, cols, cell: g.step };
}
