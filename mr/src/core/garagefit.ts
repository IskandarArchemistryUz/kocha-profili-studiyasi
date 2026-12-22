/**
 * Garaj hajmi — bitta hisob (22.12.2026; egasi, 10.12: «har kvartiraga 2 tadan oshiq joy … iqtisodga qimmat»; 22.12: «Nimalarni tuzatish kerak parkovkada?»).
 *
 * Binolar (qavatlar, lift-zina tugunlari) yakuniy boʻlgach bir marta chaqiriladi: iz, sathlar, joylar va izohlar shu yerdan chiqadi, shuning uchun
 * panel izohi, chizma, `garage.spaces` va tushum hisobi bir xil songa tayanadi. Avval generator tugunlarsiz bir marta, muharrir tugunlar bilan
 * ikkinchi marta hisoblardi — izohda bitta son, chizmada boshqasi turardi.
 *
 * Yer osti (meʼyor boʻyicha): sathlar soni toʻliq konturdagi haqiqiy rejadan (≤ 4), keyin iz talabgacha qisqaradi — dahaning eng uzun qirrasi boʻylab,
 * rampa ogʻzi turgan uchi saqlanadi. Stilobatda kontur va qavatlar binoniki — faqat kamomad yoki ortiqcha haqida ogohlantiriladi.
 */
import polygonClipping, { type Polygon } from 'polygon-clipping';
import type { XY } from './geo';
import { PARK_MOD, sumNeed, type ParkModule } from './parking';
import { ugPlan, type PlanOpts, type UgPlan } from './parkplan';
import { area, cen, dist } from './parkgeo';

export interface GarageAsk {
  kind: 'yer_osti' | 'stilobat'; /** ruxsat etilgan eng katta kontur (stilobatda — uning izi) */ A: XY[]; mod: ParkModule;
  /** stilobat qavatlari yoki qoʻlda tanlangan sathlar */ levels: number; /** 29-jadval talabi, joy; null — talab yoʻq (sigʻimicha) */ need: number | null;
  /** yer ostida: true — sathlar va iz talabga moslanadi; 'sath' — iz oʻzgarmaydi, joy yetmasa sath qoʻshiladi; false — berilgan sathlar bilan */ fit: boolean | 'sath';
  /** shu kontur uchun kirish, shaxtalar va binolar (kontur qisqarsa kirish joyi oʻzgarishi mumkin) */ opts: (ring: XY[]) => PlanOpts;
}
export interface GarageFit { ring: XY[]; levels: number; P: UgPlan; spaces: number; need: number | null; kind: 'yer_osti' | 'stilobat'; mod: ParkModule; notes: string[] }
type Inset = (r: XY[], d: number) => XY[] | null;
interface Try { ring: XY[]; levels: number; P: UgPlan }

/** eng koʻp sath; talabdan shuncha barobar koʻp boʻlsa — ogohlantirish; izni qisqartirish shu ortiqchadan boshlab (ANDOZA) */
export const LV_MAX = 4, OVER = 1.3;
/** yer osti sathida bir joyga yer, m² — sathlar sonining birinchi taxmini uchun (ANDOZA) */
export const M2_PER = 36;
const SLACK = 1.06;

export function fitGarage(q: GarageAsk, inset: Inset): GarageFit | null {
  const need = q.need ?? 0, ask = !!q.fit && q.kind === 'yer_osti' && need > 0, fit = ask && q.fit === true, notes: string[] = [], clamp = (n: number) => Math.max(1, Math.min(LV_MAX, n));
  const plan = (ring: XY[], levels: number): Try | null => { const P = ugPlan(ring, q.mod, levels, { ...q.opts(ring), atGrade: q.kind === 'stilobat' }, inset); return P && P.per > 0 ? { ring, levels, P } : null; };
  let f = plan(q.A, fit ? clamp(Math.ceil(need / (area(q.A) / M2_PER))) : Math.max(1, Math.round(q.levels))); if (!f) return null;
  if (ask) for (let k = 0; k < 3; k++) {
    const lv = clamp(Math.ceil(need / f.P.per)); if (lv === f.levels || (!fit && lv < f.levels)) break;
    const g = plan(q.A, lv); if (!g || (lv < f.levels && g.P.per * lv < need)) break;
    f = g;
  }
  if (f.levels > 1 && !f.P.downFit) {
    const g = plan(q.A, 1); if (g) { notes.push(`Ichki rampa sigʻmadi: pastki sathga yoʻl yoʻq, shuning uchun garaj bitta sathli (37-band)`); f = g; }
  }
  if (fit && f.P.per * f.levels > need * SLACK) f = shrink(f, Math.ceil(need / f.levels), plan);
  return { ...f, spaces: f.P.per * f.levels, need: q.need, kind: q.kind, mod: q.mod, notes };
}

/** Izni talabgacha qisqartirish: toʻliq rejadagi joylardan kesim joyi taxmin qilinadi, 2–4 marta aniqlanadi */
function shrink(full: Try, want: number, plan: (r: XY[], lv: number) => Try | null): Try {
  const A = full.ring; let bi = 0, L0 = 0; A.forEach((a, i) => { const l = dist(a, A[(i + 1) % A.length]); if (l > L0) { L0 = l; bi = i; } });
  const a = A[bi], b = A[(bi + 1) % A.length], u: XY = [(b[0] - a[0]) / L0, (b[1] - a[1]) / L0], v: XY = [-u[1], u[0]], tOf = (p: XY) => p[0] * u[0] + p[1] * u[1], sOf = (p: XY) => p[0] * v[0] + p[1] * v[1];
  const t0 = Math.min(...A.map(tOf)), t1 = Math.max(...A.map(tOf)), s0 = Math.min(...A.map(sOf)) - 1, s1 = Math.max(...A.map(sOf)) + 1, L = t1 - t0;
  const cut = (side: number, w: number): XY[] | null => {
    const lo = side ? t1 - w : t0 - 1, hi = side ? t1 + 1 : t0 + w, P = (t: number, s: number): [number, number] => [u[0] * t + v[0] * s, u[1] * t + v[1] * s];
    try {
      const r = polygonClipping.intersection([[...A, A[0]].map(p => [p[0], p[1]] as [number, number])] as Polygon, [[P(lo, s0), P(hi, s0), P(hi, s1), P(lo, s1), P(lo, s0)]] as Polygon);
      return r.map(x => x[0].slice(0, -1) as XY[]).sort((x, y) => area(y) - area(x))[0] ?? null;
    } catch { return null; }
  };
  const near = full.P.mouth ? (tOf(full.P.mouth.at) - t0 <= L / 2 ? 0 : 1) : 0; let best = full;
  for (const side of [near, 1 - near]) {
    const ds = full.P.stalls.map(q => side ? t1 - tOf(cen(q)) : tOf(cen(q)) - t0).sort((x, y) => x - y), w1 = ds[Math.min(ds.length, want) - 1], dens = want / Math.max(1, w1);
    let lo = 0, hi = L, w = w1 + 7;   // kesilgan uchda koʻndalang yoʻlak qoʻshiladi
    for (let k = 0; k < 4 && w < hi - 1.5; k++) {
      const R = cut(side, w), g = R && plan(R, full.levels), ok = !!g && g.P.per >= want && g.P.rampFit && (full.levels === 1 || g.P.downFit);
      if (ok) { hi = w; if (best === full || area(g.ring) < area(best.ring)) best = g; const over = g.P.per - want; if (over <= Math.max(3, want * 0.05)) break; w = Math.max(lo + 1, w - over * 0.8 / dens); }
      else { lo = w; w += Math.max(4, (want - (g?.P.per ?? want * 0.8)) / dens + 2); if (w >= hi - 1.5) w = (lo + hi) / 2; }
      if (hi - lo < 3) break;
    }
    if (best !== full) break;
  }
  return best;
}

const NEED_NAME: Record<string, string> = { kvartiralar: 'xonadonlar', ofis: 'ofis', savdo: 'savdo', xizmat: 'xizmat', mehmonxona: 'mehmonxona', poliklinika: 'poliklinika', maktab: 'maktab', mtm: 'MTM', park: 'park' };
const KIND_NAME = { yer_osti: 'Yer osti', stilobat: 'Stilobat ichida' }, num = (v: number) => String(v).replace('.', ',');
/** «Talab» izohi: 29-jadval qismlari bilan */
export const needNote = (parts: Record<string, number>): string => `Talab: ${sumNeed(parts)} joy (29-jadval: ${Object.entries(parts).filter(([, v]) => v > 0).map(([k, v]) => `${NEED_NAME[k] ?? k} ${v}`).join(' · ')})`;
/** Panel izohlari: sigʻim, tipik sath, talab, kamomad yoki ortiqcha — hammasi bitta natijadan. parts — 29-jadval qismlari */
export function garageNotes(f: GarageFit, parts: Record<string, number>): string[] {
  const M = PARK_MOD[f.mod], P = f.P, need = sumNeed(parts), out = [
    `Avtoturargoh (${KIND_NAME[f.kind]}): ${f.spaces} joy — ${f.levels} sath × ${P.per} joy (${M.name}, ${num(M.W)} × ${num(M.L)} m, boʻlak ${num(M.A)} m; tipik sath: rampa ${P.nRamps}, zina-lift tuguni ${P.cores.length}, yongʻin boʻlmasi ${P.otsek} (≤ 3000 m²), eng uzoq joydan zinagacha ${num(P.evac)} m yoʻlak boʻylab (≤ 40 m, 1081-band))`,
    ...f.notes, ...P.notes];
  if (f.need == null || need <= 0) return out;
  out.push(needNote(parts));
  if (f.spaces < need) {
    const more = Math.ceil((need - f.spaces) / P.per);
    out.push(`Yetishmaydi: ${need - f.spaces} joy — ${f.kind === 'yer_osti' && f.levels + more <= LV_MAX && P.downFit ? `yana ${more} sath yoki ` : ''}«Avtoturargoh» yer uchastkasi kerak`);
  } else if (f.spaces >= OVER * need) out.push(`Ortiqcha: talabdan ${f.spaces - need} joy koʻp (${num(Math.round(f.spaces / need * 10) / 10)} barobar) — ${f.kind === 'stilobat' ? 'stilobatning bir qismini savdo yoki xizmatga bering' : 'sathlar sonini kamaytiring'}`);
  return out;
}
