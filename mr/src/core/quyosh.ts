/**
 * Quyosh panellari — ShNQ 2.04.15-23 «Fotoelektrik stansiyalar (tizimlar)» boʻyicha (07.12, egasi: «solar panel qanday hisoblanadi, kilovati»).
 * 93-band: W = P · (E / I_sin) · K₀ · (1 − K_yoʻq), kWh/yil;  I_sin = 1 kW/m².
 *  - E — gorizontal yuzaga yillik quyosh energiyasi: Toshkent uchun 1 684 kWh/m²·yil (2-ilova, ShNQ 2.01.01-22, 10-jadval asosida);
 *  - K₀ — gorizontaldan panel yuzasiga oʻtkazish koeffitsienti: 3-ilova, 1-jadval (qiyalik × janubdan ogʻish);
 *  - K_yoʻq — yoʻqotishlar: 3-ilova misoli 0,01 + 0,05 + 0,06 + 0,02 + 0,02 + 0,005 = 0,165.
 * Tekis tomda: panellar janubga, 10° qiyalikda (30-band tavsiyasi), qatorlar oraligʻi — 22 dekabr tushdagi quyosh balandligida soya tushmasligi
 * (1-ilova sxemasi; GCR = 1 / (cos β + sin β / tg h)). Qiya tomda: janubga qaragan qiyaliklar (ogʻish ≤ 90°), qiyalik burchagida, 80 % toʻldirish.
 * Modul quvvati zichligi 0,21 kWp/m² — ANDOZA (zamonaviy monokristall modullar, 2026). Boʻsh qism — tomust.ts.
 */
import { frame } from './geo';
import { roofParts, roofUseOf, shapeOf, type RoofPart } from './roof';
import type { Project } from './doc';
import { projNorm } from './projnorm';
import type { RoofBal } from './tomust';

export const PV2 = {
  /** Toshkent, kWh/m²·yil — ShNQ 2.04.15-23, 2-ilova */ E: 1684,
  /** yoʻqotishlar — 3-ilova misoli */ Kyoq: 0.165,
  /** modul quvvati zichligi, kWp/m² — ANDOZA */ p: 0.21,
  /** tekis tomda panel qiyaligi, ° — 30-band tavsiyasi */ tilt: 10,
  /** 41,3° sh. k., 22 dekabr tushda quyosh balandligi, ° (90 − 41,3 − 23,44) */ hMin: 25.26,
  /** qiya tomda qiyalikning panel bilan toʻldirilishi — ANDOZA */ fill: 0.8,
} as const;

/** ShNQ 2.04.15-23, 3-ilova, 1-jadval: qator — qiyalik 0…90° (5° qadam), ustun — janubdan ogʻish −90…0° (5° qadam).
 *  TALQIN: 4 katak bosma xatosi deb qoʻshnilariga koʻra tuzatilgan (asl qiymat izohda): 20°/0° 1,01→1,11; 35°/0° 1,03→1,13; 60°/−55° 1,00→0,97; 90°/−30° 0,97→0,79. */
const K0T: number[][] = [
  [1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00],
  [1.00, 1.00, 1.00, 1.01, 1.01, 1.01, 1.02, 1.02, 1.02, 1.03, 1.03, 1.03, 1.03, 1.03, 1.03, 1.03, 1.04, 1.04, 1.04],
  [0.99, 1.00, 1.01, 1.01, 1.02, 1.02, 1.03, 1.04, 1.04, 1.05, 1.05, 1.05, 1.06, 1.06, 1.06, 1.06, 1.07, 1.07, 1.07],
  [0.98, 0.99, 1.00, 1.01, 1.02, 1.03, 1.04, 1.05, 1.05, 1.06, 1.07, 1.07, 1.08, 1.08, 1.09, 1.09, 1.09, 1.09, 1.10],
  [0.97, 0.98, 1.00, 1.01, 1.02, 1.03, 1.04, 1.05, 1.06, 1.07, 1.08, 1.09, 1.09, 1.10, 1.10, 1.11, 1.11, 1.11, 1.11],
  [0.96, 0.97, 0.99, 1.00, 1.02, 1.03, 1.05, 1.06, 1.07, 1.08, 1.09, 1.10, 1.10, 1.11, 1.12, 1.12, 1.12, 1.12, 1.12],
  [0.94, 0.96, 0.98, 1.00, 1.01, 1.03, 1.04, 1.06, 1.07, 1.08, 1.09, 1.10, 1.11, 1.12, 1.12, 1.13, 1.13, 1.13, 1.13],
  [0.93, 0.95, 0.97, 0.99, 1.00, 1.02, 1.04, 1.05, 1.07, 1.08, 1.09, 1.10, 1.11, 1.12, 1.12, 1.13, 1.13, 1.13, 1.13],
  [0.91, 0.93, 0.95, 0.97, 0.99, 1.01, 1.03, 1.04, 1.06, 1.07, 1.09, 1.10, 1.10, 1.11, 1.12, 1.12, 1.13, 1.13, 1.13],
  [0.88, 0.91, 0.93, 0.96, 0.98, 1.00, 1.01, 1.03, 1.05, 1.06, 1.07, 1.09, 1.10, 1.10, 1.11, 1.11, 1.12, 1.12, 1.12],
  [0.87, 0.89, 0.92, 0.94, 0.96, 0.98, 1.00, 1.01, 1.03, 1.04, 1.06, 1.07, 1.08, 1.09, 1.09, 1.10, 1.10, 1.10, 1.11],
  [0.85, 0.87, 0.89, 0.92, 0.94, 0.96, 0.97, 0.99, 1.01, 1.02, 1.04, 1.05, 1.06, 1.07, 1.07, 1.08, 1.08, 1.08, 1.08],
  [0.82, 0.84, 0.87, 0.89, 0.91, 0.93, 0.95, 0.97, 0.98, 1.00, 1.01, 1.02, 1.03, 1.04, 1.05, 1.05, 1.05, 1.06, 1.06],
  [0.80, 0.81, 0.84, 0.86, 0.88, 0.90, 0.92, 0.94, 0.95, 0.97, 0.98, 0.99, 1.00, 1.01, 1.02, 1.02, 1.02, 1.02, 1.02],
  [0.77, 0.78, 0.81, 0.83, 0.85, 0.87, 0.89, 0.91, 0.92, 0.93, 0.95, 0.96, 0.97, 0.98, 0.98, 0.99, 0.99, 0.99, 0.99],
  [0.74, 0.75, 0.78, 0.80, 0.82, 0.84, 0.86, 0.87, 0.89, 0.90, 0.91, 0.92, 0.93, 0.93, 0.94, 0.94, 0.94, 0.95, 0.95],
  [0.71, 0.71, 0.75, 0.77, 0.79, 0.80, 0.82, 0.83, 0.85, 0.86, 0.87, 0.88, 0.89, 0.89, 0.90, 0.90, 0.90, 0.90, 0.90],
  [0.67, 0.69, 0.71, 0.73, 0.75, 0.77, 0.78, 0.79, 0.81, 0.82, 0.83, 0.83, 0.84, 0.84, 0.85, 0.85, 0.85, 0.85, 0.85],
  [0.64, 0.66, 0.68, 0.69, 0.71, 0.72, 0.74, 0.75, 0.76, 0.77, 0.78, 0.79, 0.79, 0.79, 0.80, 0.80, 0.80, 0.80, 0.80],
];
/** K₀: qiyalik 0–90°, janubdan ogʻish (sharq yoki gʻarb) 0–90° — chiziqli interpolyatsiya */
export function k0(tilt: number, dev: number): number {
  const t = Math.max(0, Math.min(90, tilt)) / 5, d = 18 - Math.max(0, Math.min(90, Math.abs(dev))) / 5;
  const t0 = Math.floor(t), t1 = Math.min(18, t0 + 1), d0 = Math.floor(d), d1 = Math.min(18, d0 + 1), ft = t - t0, fd = d - d0;
  const v = (a: number, b: number) => K0T[a][b];
  return (v(t0, d0) * (1 - fd) + v(t0, d1) * fd) * (1 - ft) + (v(t1, d0) * (1 - fd) + v(t1, d1) * fd) * ft;
}
/** Qatorlar orasida soya tushmasligi uchun panel maydoni / tom maydoni */
export const gcr = (tilt: number = PV2.tilt, h: number = PV2.hMin): number => { const b = tilt * Math.PI / 180; return 1 / (Math.cos(b) + Math.sin(b) / Math.tan(h * Math.PI / 180)); };
/** 1 kWp ning yillik ishlab chiqarishi, kWh (93-band) */
export const yieldOf = (tilt: number, dev: number): number => PV2.E * k0(tilt, dev) * (1 - PV2.Kyoq);

export interface PvRow { bid: string; zone: number; panel: number; kwp: number; mwh: number; tilt: number; k0: number; pitched: boolean }
/** Qiya tom qiyaliklari: maydoni, qiyaligi va janubdan ogʻishi (mahalliy koordinata: y — shimol) */
function slopes(parts: RoofPart[]): { a: number; tilt: number; dev: number }[] {
  const out: { a: number; tilt: number; dev: number }[] = [];
  for (const pr of parts) for (let i = 0; i < pr.tris.length; i += 9) {
    const A = pr.tris.slice(i, i + 3), B = pr.tris.slice(i + 3, i + 6), C = pr.tris.slice(i + 6, i + 9);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(x => x / L); if (n[2] < 0) n = n.map(x => -x);
    const tilt = Math.acos(Math.min(1, n[2])) * 180 / Math.PI; if (tilt < 1) continue;
    const az = Math.atan2(n[0], n[1]) * 180 / Math.PI;   // 0 — shimol, 180 — janub
    const dev = 180 - Math.abs(az);                        // janubdan ogʻish, 0…180
    if (dev <= 90) out.push({ a: L / 2, tilt, dev });
  }
  return out;
}
export function pvCalc(doc: Project, bal: RoofBal[]): PvRow[] {
  // Ukraina: yillik energiya qiymati DBN da yoʻq — hisoblanmaydi (mwh 0); qatorlar oraligʻi — joy kengligidagi 22-dekabr quyosh balandligidan
  const fr = frame(doc.origin), byId = new Map(bal.map(r => [r.bid, r])), ua = projNorm(doc) === 'UA', E = ua ? 0 : PV2.E, G = ua ? gcr(PV2.tilt, Math.max(3, 90 - doc.origin[1] - 23.44)) : gcr();
  return doc.buildings.flatMap((b): PvRow[] => {
    const u = roofUseOf(b); if (u.pv <= 0) return [];
    const sh = shapeOf(b.roof);
    if (sh === 'tekis') {
      const free = byId.get(b.id)?.free ?? 0, zone = free * u.pv, panel = zone * G, kwp = panel * PV2.p, K = k0(PV2.tilt, 0);
      return [{ bid: b.id, zone, panel, kwp, mwh: kwp * E * K * (1 - PV2.Kyoq) / 1000, tilt: PV2.tilt, k0: K, pitched: false }];
    }
    const parts = roofParts(b.footprint.map(fr.toLocal), sh) ?? [];
    const sl = slopes(parts); if (!sl.length) return [];
    let zone = 0, panel = 0, kwp = 0, mwh = 0, kw = 0;
    for (const s of sl) { const z = s.a * u.pv, pn = z * PV2.fill, p = pn * PV2.p, K = k0(s.tilt, s.dev); zone += z; panel += pn; kwp += p; mwh += p * E * K * (1 - PV2.Kyoq) / 1000; kw += K * p; }
    return [{ bid: b.id, zone, panel, kwp, mwh, tilt: sl[0].tilt, k0: kwp ? kw / kwp : 0, pitched: true }];
  });
}
/** SanQvaN 0102-25, 116-band (egasi 07.12: asos — boʻsh qism): koʻp qavatli turar joyda boʻsh qismning kamida 50 % i — quyosh panellari va geliokollektorlar */
export const PV_MIN = 0.5;

/** 116-band qamrovi: koʻp qavatli (3+) turar joy binolari (yakka uy, taunhaus — yoʻq) */
export function pvNeed(doc: Project): { bid: string; share: number; ok: boolean }[] {
  if (projNorm(doc) === 'UA') return [];   // SanQvaN talabi; DBN da bunday ulush yoʻq
  return doc.buildings.filter(b => b.floors >= 3 && !(b.gen && (b.gen.kind === 'uy' || b.gen.kind === 'taunhaus')) && ['turar', 'aralash'].includes(b.use))
    .map(b => { const sh = roofUseOf(b).pv; return { bid: b.id, share: sh, ok: sh >= PV_MIN - 1e-6 }; });
}
/** «Quyosh 50 %» tuzatishi: pv = 50 %, yashil va terrasa qolgan 50 % ga sigʻdiriladi */
export function withPvMin(u: { pv: number; green: number; terr: number; gt: 'ekstensiv' | 'intensiv' }): { pv: number; green: number; terr: number; gt: 'ekstensiv' | 'intensiv' } {
  const pv = Math.max(u.pv, PV_MIN), rest = u.green + u.terr, k = rest > 1 - pv ? (1 - pv) / rest : 1;
  return { pv, green: Math.round(u.green * k * 100) / 100, terr: Math.round(u.terr * k * 100) / 100, gt: u.gt };
}
