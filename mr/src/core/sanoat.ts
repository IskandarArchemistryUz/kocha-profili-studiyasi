/**
 * Sanoat turi (25.12, egasi tasdiqlagan sinov sahifasi — Fayzobod sanoat parki): «Sanoat» zonasining faoliyati ZoneLabel.sub da.
 * Turi tanlanmagan zona avvalgidek ishlaydi (SMZ 100 m andoza, bitta «Ombor bloki»).
 *
 * SMZ — SanQvaN 0103-25, 7-band (3-sinf 300 · 4 — 100 · 5 — 50 m) va 1-ilova; q — ilovadagi tartib raqami, t — qatorning asl matni.
 * «Qogʻoz va kartondan buyumlar ishlab chiqarish» 1-ilovada ikki marta bor: 372 (4-sinf) va 452 (5-sinf) — TALQIN, sukut — ehtiyotkori.
 * Tikuvchilik uchun alohida qator yoʻq — eng yaqini 440 (TALQIN).
 * bcr, far, m2 (umumiy maydon, m² bir ish oʻrniga) — ANDOZA: Fayzobod sanoat parki konsepsiyasi (2026-yil dekabr); meʼyor emas.
 */
import type { XY } from './geo';
import type { Flag } from './logistics';

export interface SanoatType { id: string; name: string; cls: 3 | 4 | 5; q: number; t: string; flag: Flag; bcr: number; far: number; m2: number; /** oziq-ovqat korxonasi — 0103-25, 12-band */ food?: boolean }
export const SANOAT: SanoatType[] = [
  { id: 'tikuv', name: 'Bichish va tikish (boʻyoqsiz)', cls: 5, q: 440, t: 'Mato va toʻquv mahsulotlarini ishlab chiqarish', flag: 'TALQIN', bcr: 0.5, far: 0.65, m2: 25 },
  { id: 'tikuv_boyoq', name: 'Tikuvchilik, boʻyash bilan', cls: 4, q: 368, t: 'Toʻqimachilik mahsulotlarini boʻyash', flag: 'NORMA', bcr: 0.5, far: 0.65, m2: 25 },
  { id: 'elektr', name: 'Elektr jihozlarini yigʻish', cls: 4, q: 340, t: 'Elektrotexnika sanoati uchun uskuna va jihozlar (elektr chirogʻi, fonar va boshqa) ishlab chiqarish (simob ishlatilmaganda)', flag: 'NORMA', bcr: 0.5, far: 0.6, m2: 35 },
  { id: 'kabel', name: 'Kabel ishlab chiqarish', cls: 3, q: 220, t: 'Kabel ishlab chiqarish', flag: 'NORMA', bcr: 0.5, far: 0.6, m2: 35 },
  { id: 'mebel', name: 'Mebel yigʻish (lak va boʻyoqsiz)', cls: 5, q: 441, t: 'Tayyor mahsulotlardan mebellarni yigʻish (lak va boʻyashsiz)', flag: 'NORMA', bcr: 0.45, far: 0.45, m2: 50 },
  { id: 'mebel_toliq', name: 'Mebel ishlab chiqarish', cls: 4, q: 364, t: 'Mebel ishlab chiqarish, yigʻish va taʼmirlash', flag: 'NORMA', bcr: 0.45, far: 0.45, m2: 50 },
  { id: 'qadoq', name: 'Qogʻoz va karton qadoq (4-sinf)', cls: 4, q: 372, t: 'Qogʻoz va kartondan buyumlar ishlab chiqarish', flag: 'TALQIN', bcr: 0.5, far: 0.5, m2: 65 },
  { id: 'qadoq_besh', name: 'Qogʻoz va karton qadoq (5-sinf)', cls: 5, q: 452, t: 'Qogʻoz va kartondan buyumlar ishlab chiqarish', flag: 'TALQIN', bcr: 0.5, far: 0.5, m2: 65 },
  { id: 'meva', name: 'Meva-sabzavotni qayta ishlash', cls: 5, q: 474, t: 'Meva va sabzavotlarni qayta ishlash va saqlash (quritish, tuzlash va fermentatsiya qilish)', flag: 'NORMA', bcr: 0.45, far: 0.495, m2: 45, food: true },
  { id: 'sharbat', name: 'Sharbat ishlab chiqarish', cls: 5, q: 470, t: 'Sharbatlar va alkogolsiz ichimliklar ishlab chiqarish', flag: 'NORMA', bcr: 0.45, far: 0.495, m2: 45, food: true },
];
/** turi yoʻq yoki notanish — undefined (avvalgi andoza ishlaydi) */
export const sanoatType = (id?: string): SanoatType | undefined => SANOAT.find(t => t.id === id);
export const sanoatSzz = (t: SanoatType) => ({ szz: { 3: 300, 4: 100, 5: 50 }[t.cls], ref: `SanQvaN 0103-25, 1-ilova, ${t.cls}-sinf, ${t.q} («${t.t}»)`, flag: t.flag });
/** joylarning bandligi — ANDOZA (Fayzobod konsepsiyasi) */
export const SANOAT_BAND = 0.85;
export const sanoatJobs = (t: SanoatType, gfa: number): number => gfa * SANOAT_BAND / t.m2;

/** korpuslar orasi, korpus chuqurliklari, eng kichik va eng katta uzunlik, m — ANDOZA (normada yoʻq; yongʻin oraligʻi alohida tekshiriladi) */
export const HALL_GAP = 18, HALL_D = [18, 24, 30, 36, 48, 60, 72], HALL_MIN = 18, HALL_MAX = 180, HALL_H = 9;

export interface SanoatOut { sections: { ring: XY[]; floors: number; hall?: number }[]; footprint: number; gfa: number; /** maqsadli izga nisbati (1 — toʻliq sigʻdi) */ fit: number; notes: string[] }

export const inRing = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** y sathida koʻpburchak ichidagi barcha kesmalar [a, b] */
function spans(P: XY[], y: number): [number, number][] {
  const xs: number[] = [];
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
  xs.sort((p, q) => p - q); const o: [number, number][] = [];
  for (let i = 0; i + 1 < xs.length; i += 2) o.push([xs[i], xs[i + 1]]);
  return o;
}
/** [y0, y1] tasmasida toʻliq sigʻadigan eng uzun [a, b]: uchlar sathlarida ham kesiladi, shuning uchun aniq */
function stripRun(P: XY[], y0: number, y1: number): [number, number] | null {
  const e = 1e-6, ys = [y0 + e, y1 - e, ...P.map(p => p[1]).filter(y => y > y0 && y < y1).flatMap(y => [y - e, y + e])];
  let cur: [number, number][] | null = null;
  for (const y of ys) { const s = spans(P, y); cur = cur ? cur.flatMap(([a, b]) => s.map(([c, d]) => [Math.max(a, c), Math.min(b, d)] as [number, number]).filter(([p, q]) => q > p)) : s; }
  return (cur ?? []).reduce<[number, number] | null>((m, s) => (!m || s[1] - s[0] > m[1] - m[0] ? s : m), null);
}

/**
 * Parallel korpuslar: A — chekinishdan keyingi kvartal (mahalliy metr), site — kvartalning toʻliq maydoni (BCR va FAR shundan).
 * Maqsad — BCR boʻyicha iz, eng kam korpus bilan. FAR / BCR butun boʻlmasa, korpusning bir qismi bir qavat baland (ishlab chiqarish zali va
 * yonidagi koʻp qavatli qism) — shunda umumiy maydon FAR ga teng chiqadi. null — bitta korpus ham sigʻmadi.
 */
export function sanoatLayout(A: XY[], site: number, t: SanoatType, o: { bcr?: number; far?: number } = {}): SanoatOut | null {
  const bcr = Math.min(0.9, Math.max(0.05, Math.min(o.bcr ?? t.bcr, o.far ?? Infinity))), far = Math.max(bcr, o.far ?? t.far), target = site * bcr;
  let L = -1, an = 0;
  A.forEach((a, i) => { const b = A[(i + 1) % A.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > L) { L = l; an = Math.atan2(b[1] - a[1], b[0] - a[0]); } });
  let best: { sc: number; area: number; r: [number, number, number, number][]; u: XY; v: XY } | null = null;
  for (const ang of [an, an + Math.PI / 2]) {
    const u: XY = [Math.cos(ang), Math.sin(ang)], v: XY = [-u[1], u[0]], P = A.map(p => [p[0] * u[0] + p[1] * u[1], p[0] * v[0] + p[1] * v[1]] as XY);
    const lo = Math.min(...P.map(p => p[1])), hi = Math.max(...P.map(p => p[1]));
    for (const d of HALL_D) for (let off = 0; off < d + HALL_GAP; off += 3) {
      const r: [number, number, number, number][] = [];
      for (let y = lo + off; y + d <= hi + 1e-6; y += d + HALL_GAP) { const s = stripRun(P, y, y + d); if (s && s[1] - s[0] >= HALL_MIN) r.push([s[0], Math.min(s[1], s[0] + HALL_MAX), y, y + d]); }
      if (!r.length) continue;
      const area = r.reduce((z, q) => z + (q[1] - q[0]) * d, 0), sc = Math.max(0, target - area) + r.length * 60;
      if (!best || sc < best.sc - 1e-6) best = { sc, area, r, u, v };
    }
  }
  if (!best) return null;
  const { u, v } = best, k = Math.min(1, target / best.area), at = (x: number, y: number): XY => [u[0] * x + v[0] * y, u[1] * x + v[1] * y];
  const ratio = far / bcr, F = Math.max(1, Math.ceil(ratio - 1e-6)), part = F - ratio < 1e-6 ? 1 : ratio - (F - 1);   // part — F qavatli ulush
  const out: SanoatOut = { sections: [], footprint: 0, gfa: 0, fit: Math.min(1, best.area / target), notes: [] };
  const put = (x0: number, x1: number, y0: number, y1: number, floors: number) => {
    out.sections.push({ ring: [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)], floors, ...(floors === 1 ? { hall: HALL_H } : {}) });
    const a = (x1 - x0) * (y1 - y0); out.footprint += a; out.gfa += a * floors;
  };
  for (const [a, b, y0, y1] of best.r) {
    const m = (a + b) / 2, h = (b - a) / 2 * k, x0 = m - h, x1 = m + h, xs = x0 + (x1 - x0) * part;
    if (part >= 1) put(x0, x1, y0, y1, F); else { put(x0, xs, y0, y1, F); put(xs, x1, y0, y1, F - 1); }
  }
  const pc = (x: number) => String(Math.round(x * 100));
  out.notes.push(`${t.name}: ${best.r.length} korpus, qurilish zichligi ${pc(out.footprint / site)} %, FAR ${(out.gfa / site).toFixed(2).replace('.', ',')} (ANDOZA)`);
  if (out.fit < 0.97) out.notes.push(`Korpuslar maqsadli izning ${pc(out.fit)} % iga sigʻdi — chekinish yoki qurilish zichligini kamaytiring`);
  return out;
}
