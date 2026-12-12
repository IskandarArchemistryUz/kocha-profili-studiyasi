/**
 * TIA — sezgirlik tahlili (4d, 04.12.2026). Tahlil hujjati, 7-boʻlim 8-band va 10-boʻlim:
 *  · Natija — yerdan keyingi foyda F (yer kiritilmasa — yersiz foyda F₀), soliqdan oldin, oʻrta qiymatlar boʻyicha.
 *  · Omillar: turar joy sotuv narxi, qurilish narxi (binolar va yer osti qismi), yer toʻlovi (kiritilgan boʻlsa), sotuv muddati (pul oqimi orqali).
 *  · F narx va qurilish narxiga chiziqli bogʻliq — qayta hisob formulasi bilan, taxminsiz:
 *      F(kₚ, k_c) = Tᵣ·kₚ·(1 − s) + Tₒ·(1 − s) − X₀ − (k_c − 1)·Q − Y,
 *    bu yerda Tᵣ — turar joy tushumi, Tₒ — boshqa tushum, s — sotuv foizi, X₀ — smetaning investor ulushi, Q — uning bino qismi, Y — yer toʻlovi.
 *    11.12: sotuvdagi QQS yoqiq boʻlsa — F = (1 − k)·(…) − k·Kₖ − Y, k = 12/112, Kₖ — koʻchirish kompensatsiyasi (QQS siz); qavs manfiy boʻlsa QQS 0.
 *  · Chegara: foyda nolga tushadigan narx pasayishi va qurilish qimmatlashishi (%).
 *  · Jadval: narx × qurilish narxi (−20 … +20 %) → foyda ÷ tushum.
 * NPV / IRR yoʻq; soliq va moliyalash (sotuv muddatidan tashqari) — oʻzgarmas.
 */
import type { Estimate } from './cost';
import type { Feas } from './feas';
import { cashflow, type FlowSet } from './cashflow';

const BLD = new Set(['bino', 'yerosti']);
export const SENS_STEPS = [-20, -10, 0, 10, 20];

export interface SensBar { k: 'price' | 'cost' | 'land' | 'sell' | 'park'; n: string; lo: { d: string; v: number }; hi: { d: string; v: number } }
export interface Sens {
  base: number; T: number;
  bars: SensBar[];
  /** foyda nolga tushadigan narx pasayishi va qurilish qimmatlashishi, % (null — hech qachon yoki maʼnosiz) */
  priceBreak: number | null; costBreak: number | null;
  /** jadval: qatorlar — narx oʻzgarishi, ustunlar — qurilish narxi oʻzgarishi; qiymat — foyda ÷ tushum (0..1) yoki null */
  grid: { p: number; c: number; m: number | null }[][];
  /** 10.12 (X7): xorijiy loyiha — varaqda dollarda (1 $ = cur soʻm) */
  cur?: number;
}

export function sensitivity(e: Estimate, f: Feas, stages: { st: number; gfa: number }[], flow: FlowSet = {}): Sens {
  const s = f.sales && f.T.mid > 0 ? f.sales.mid / f.T.mid : 0;
  const Tr = f.rev.find(r => r.k === 'res')?.sum?.mid ?? 0, To = f.T.mid - Tr, X0 = f.cost.mid, Y = f.land ?? 0;
  const inv = e.lines.filter(l => l.payer === 'investor' && l.sum), raw = inv.reduce((t, l) => t + l.sum!.mid, 0), k = raw > 0 ? e.investor.mid / raw : 1;
  const Q = inv.filter(l => BLD.has(l.sec)).reduce((t, l) => t + l.sum!.mid, 0) * k;
  // 11.12: sotuvdagi QQS — feas bilan bir xil (tushum − QQS li xarajat) × k
  const vk = f.vat?.on ? f.vat.rate / (100 + f.vat.rate) : 0, g = 1 - vk;
  const nv = e.lines.filter(l => l.k === 'kochirish_komp' && l.payer === 'investor' && l.sum).reduce((t, l) => t + l.sum!.mid, 0);
  const F = (kp: number, kc: number, y = Y) => { const p = Tr * kp * (1 - s) + To * (1 - s) - X0 - (kc - 1) * Q; return p - vk * Math.max(0, p + nv) - y; };
  const T = (kp: number) => Tr * kp + To;
  const base = F(1, 1);
  const bars: SensBar[] = [
    { k: 'price', n: 'Turar joy sotuv narxi', lo: { d: '−10 %', v: F(0.9, 1) }, hi: { d: '+10 %', v: F(1.1, 1) } },
    { k: 'cost', n: 'Qurilish narxi', lo: { d: '+10 %', v: F(1, 1.1) }, hi: { d: '−10 %', v: F(1, 0.9) } },
  ];
  if (Y > 0) bars.push({ k: 'land', n: 'Yer toʻlovi', lo: { d: '+20 %', v: F(1, 1, Y * 1.2) }, hi: { d: '−20 %', v: F(1, 1, Y * 0.8) } });
  // 06.12 (B2): turargoh sotilish ulushi — hech biri sotilmadi (tushum − hozirgi turargoh tushumi) … hammasi sotildi (sotuv foizi bilan birga)
  const Tp = f.rev.find(r => r.k === 'park')?.sum?.mid ?? 0, Tpf = f.park.full?.mid ?? 0;
  if (Tpf > 0) bars.push({ k: 'park', n: 'Turargoh sotilishi', lo: { d: '0 %', v: base - Tp * (1 - s) * g }, hi: { d: '100 %', v: base + (Tpf - Tp) * (1 - s) * g } });
  // sotuv muddati: faqat moliyalash orqali taʼsir qiladi (qarz boʻlsa) — pul oqimidan
  const fl0 = cashflow(e, f, stages, flow), sell = fl0.sell;
  const fl1 = cashflow(e, f, stages, { ...flow, sell: sell + 2 }), fl2 = cashflow(e, f, stages, { ...flow, sell: Math.max(1, sell - 1) });
  const dS = Math.max(Math.abs(fl1.interest - fl0.interest), Math.abs(fl2.interest - fl0.interest));
  if (fl0.debt > 0 && fl0.rate != null && dS > Math.abs(base) * 0.001) bars.push({ k: 'sell', n: 'Sotuv muddati', lo: { d: '+2 yil', v: base - (fl1.interest - fl0.interest) }, hi: { d: '−1 yil', v: base - (fl2.interest - fl0.interest) } });
  bars.sort((a, b) => Math.abs(b.hi.v - b.lo.v) - Math.abs(a.hi.v - a.lo.v));
  const priceBreak = Tr > 0 && s < 1 ? (base / (Tr * (1 - s) * g)) * 100 : null, costBreak = Q > 0 ? (base / (Q * g)) * 100 : null;
  const grid = SENS_STEPS.map(p => SENS_STEPS.map(c => { const t = T(1 + p / 100); return { p, c, m: t > 0 ? F(1 + p / 100, 1 + c / 100) / t : null }; }));
  return { base, T: f.T.mid, bars, priceBreak, costBreak, grid, ...(f.cur ? { cur: f.cur } : {}) };
}
