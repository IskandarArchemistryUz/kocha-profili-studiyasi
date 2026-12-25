/**
 * 07.12 (topshiriq `claude/topshiriq-renderer-uslublar-07-12.md`, 3-bo‘lim; egasi 06.12 — «Niqobli tuman» tanlandi):
 * uchastka poligoni ichida tuman 0 — uchastka doim 100 % tiniq; tashqarida chegaradan masofa bo‘yicha
 * 40 m gacha 0 → 400 m da 0,55 → 800 m da 1 (smoothstep bo‘laklari), tuman rangi — uslub foni.
 * 09.12 (egasi: «uzoqlashgan sari umuman oq bo‘lib ketaversin, xarita ham ko‘rinmasin»): uzoqda 0,96 emas — 1 (to‘liq fon).
 * Bu fayl — sof hisob (three.js siz): sahna shaderi uchun maydon (`siteFade.ts` da ulanadi), sinovlar shu yerda.
 */
import type { XY } from '../core/geo';

export const FOG = { clear: 40, mid: 150, far: 350, midF: 0.8, farF: 1 } as const;   // 09.12 (egasi): 150 m da 0,8, 350 m dan toʻliq fon («dogʻlar» asli — soya tutqichi, u ham tumanda)

/** 25.12 (egasi: «tumanni uzoqlashtirib, yaqinlashtirsa boʻladigan»): tuman toʻliq fonga oʻtadigan masofa, m — siljitkich chegaralari; sukut — FOG.far */
export const FOG_R = { min: 100, max: 1000, step: 25, def: FOG.far as number } as const;
export const fogRange = (v: unknown): number => { const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v ?? NaN); return Number.isFinite(n) ? Math.min(FOG_R.max, Math.max(FOG_R.min, n)) : FOG_R.def; };

const ss = (t: number): number => { const x = t < 0 ? 0 : t > 1 ? 1 : t; return x * x * (3 - 2 * x); };

/**
 * Tuman ulushi 0…1: `d` — uchastka chegarasidan tashqariga masofa (m; ichkarida ≤ 0), `k` — uslub kuchi, `R` — toʻliq fon masofasi
 * (oraliqlar unga mutanosib). `soft` — sunʼiy yoʻldosh fonida: chegaradan toʻliq fongacha bitta silliq oʻtish (tasvir fondan keskin farq qiladi,
 * qisqa oraliqda chegara boʻylab «yoy» koʻrinardi). `siteFade.ts` dagi sheyder bilan bir xil.
 */
export function fogAt(d: number, k = 1, R: number = FOG.far, soft = false): number {
  const s = R / FOG.far, clear = FOG.clear * s, mid = FOG.mid * s;
  if (!(d > (soft ? 0 : clear))) return 0;
  const f = soft ? ss(d / R)
    : d <= mid ? FOG.midF * ss((d - clear) / (mid - clear))
    : FOG.midF + (FOG.farF - FOG.midF) * ss((d - mid) / (R - mid));
  const v = f * k;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
/** Nuqta halqalar ichidami (juft-toq qoida — teshiklar ham hisobga olinadi; `siteFade.ts` dagi shader bilan bir xil) */
export function insideRings(p: XY, rings: XY[][]): boolean {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Nuqtadan halqalar chegarasigacha eng qisqa masofa, m */
export function distToRings(p: XY, rings: XY[][]): number {
  let best = Infinity;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[j], b = r[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    let t = L > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1], d = x * x + y * y;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/**
 * Uchastka atrofidagi masofa maydoni: n × n katak (mahalliy metrlarda, sahna tizimi x, y), har katak — chegaragacha masofa, m (ichkarida 0).
 * 25.12: avval tayyor tuman ulushi saqlanardi — endi masofa: siljitkich surilganda maydon qayta hisoblanmaydi, faqat sheyder uniformi oʻzgaradi.
 */
export interface FogField { minX: number; minY: number; cell: number; n: number; data: Float32Array }

/** Maydonni silliqlash (r katakli kvadrat, ikki oʻtish): burchaklardan chiqadigan yoylar va ichki burchak qirralari yumshaydi */
function blur(a: Float32Array, n: number, r: number): Float32Array {
  let src = a;
  for (let pass = 0; pass < 4; pass++) {
    const out = new Float32Array(n * n), st = pass % 2 ? n : 1, ln = pass % 2 ? 1 : n;
    for (let q = 0; q < n; q++) {
      const at = (i: number) => src[q * ln + (i < 0 ? 0 : i >= n ? n - 1 : i) * st];
      let sum = 0; for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < n; i++) { out[q * ln + i * st] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
    src = out;
  }
  return src;
}

/**
 * Maydon uchastka bbox + `pad` m (har tomon) ni qoplaydi. Katak markazi bo‘yicha hisoblanadi; n = 256 da katak ≈ 9–12 m, shaderda
 * chiziqli interpolyatsiya. Uchastkadan 80 m dan narida silliqlangan masofa ishlatiladi.
 * Qirralar ko‘p bo‘lsa (> maxE) — har k-uchidan biri (shakl saqlanadi, aniqlik bir necha metr — `siteMask` dagidek).
 */
export function fogField(rings: XY[][] | null | undefined, n = 256, pad: number = FOG_R.max, maxE = 256): FogField | null {
  const rs0 = (rings ?? []).filter(r => r.length >= 3);
  if (!rs0.length) return null;
  const total = rs0.reduce((t, r) => t + r.length, 0), step = Math.max(1, Math.ceil(total / maxE));
  const rs = rs0.map(r => (step > 1 ? r.filter((_, i) => i % step === 0) : r)).filter(r => r.length >= 3);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rs0) for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  const size = Math.max(x1 - x0, y1 - y0) + 2 * pad, cell = size / n;
  const minX = (x0 + x1) / 2 - size / 2, minY = (y0 + y1) / 2 - size / 2;
  const raw = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p: XY = [minX + (i + 0.5) * cell, minY + (j + 0.5) * cell];
    raw[j * n + i] = insideRings(p, rs) ? 0 : distToRings(p, rs);
  }
  const sm = blur(raw, n, Math.max(1, Math.round(30 / cell))), data = new Float32Array(n * n);
  for (let i = 0; i < data.length; i++) { const k = ss(raw[i] / 80); data[i] = raw[i] * (1 - k) + sm[i] * k; }
  return { minX, minY, cell, n, data };
}

/** Maydondan nuqtadagi masofa, m (tashqarida — chetdagi qiymat), chiziqli interpolyatsiya — shader bilan bir xil */
export function fogDist(F: FogField, p: XY): number {
  const cl = (v: number) => Math.min(F.n - 1, Math.max(0, v)), u = cl((p[0] - F.minX) / F.cell - 0.5), v = cl((p[1] - F.minY) / F.cell - 0.5);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, i1 = Math.min(i + 1, F.n - 1), j1 = Math.min(j + 1, F.n - 1);
  const g = (a: number, b: number) => F.data[b * F.n + a];
  return (g(i, j) * (1 - fu) + g(i1, j) * fu) * (1 - fv) + (g(i, j1) * (1 - fu) + g(i1, j1) * fu) * fv;
}
export const fogSample = (F: FogField, p: XY, R: number = FOG.far, soft = false): number => fogAt(fogDist(F, p), 1, R, soft);

/**
 * Siljitkichning eng uzoq qiymati: tuman yuklangan atrof chetidan nariga surilmaydi (aks holda xarita qirrasi ochilib qoladi).
 * `area` — chegara boʻyicha yuklangan halqa, boʻlmasa `radius` li kvadrat (markaz 0, 0); atrof yuklanmagan (radius 0) — cheklov yoʻq.
 */
export function fogLimit(rings: XY[][] | null | undefined, radius: number, area?: XY[] | null): number {
  if (!rings?.length || !(radius > 0)) return FOG_R.max;
  const box: XY[] = area && area.length >= 3 ? area : [[-radius, -radius], [radius, -radius], [radius, radius], [-radius, radius]];
  let m = Infinity;
  for (const r of rings) for (const p of r) m = Math.min(m, insideRings(p, [box]) ? distToRings(p, [box]) : 0);
  return Math.min(FOG_R.max, Math.max(FOG_R.def, Math.floor(m / FOG_R.step) * FOG_R.step));
}
