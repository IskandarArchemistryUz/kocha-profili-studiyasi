/**
 * TIA — navbatlar boʻyicha yillik pul oqimi (4c, 04.12.2026). Tahlil hujjati, 7-boʻlim 6-band va 11-band:
 *  · Har navbat (bino `stage`, 1–5) uchun xarajat va tushum; navbat ulushi — binolar yalpi maydoni boʻyicha.
 *  · Hudud xarajatlari (koʻchirish, koʻchalar, obodonlashtirish, yer ishlari, tarmoqlar) va yer toʻlovi — 1-navbat bilan, boshida.
 *  · Qurilish xarajati navbat qurilish yillariga teng boʻlinadi; tushum — sotuv yillariga teng (sukut: qurilish boshidan).
 *    Eskrou rejimi (ulushli qurilish qonuni loyihasi) yoqilsa — navbat tushumi topshirish yilida keladi.
 *  · Moliyalash — formula: foiz = Σ (yil boshidagi manfiy jamgʻarma qoldiq × qarz ulushi × stavka); qarz ulushi 0 — satr nol.
 *  · Natija: yillik va jamgʻarma oqim, eng katta mablagʻ ehtiyoji (eng chuqur manfiy jamgʻarma), oddiy qoplash yili.
 * Oqim — oʻrta qiymatlar boʻyicha, soliqdan oldin; NPV / IRR yoʻq (egasi, 04.12).
 */
import type { Estimate } from './cost';
import type { Feas } from './feas';

export interface FlowSet {
  /** navbat qurilish muddati, yil (sukut 2) */
  build?: number;
  /** navbatlar oraligʻi — keyingi navbat necha yildan keyin boshlanadi (sukut — qurilish muddati) */
  step?: number;
  /** sotuv muddati, yil — navbat qurilishi boshidan (sukut — qurilish muddati + 1) */
  sell?: number;
  /** eskrou: tushum topshirish yilida */
  escrow?: boolean;
  /** qarz ulushi, % (sukut 0) va kredit stavkasi, % yillik */
  debt?: number; rate?: number;
  /** 06.12 (B4): foydalanuvchi tanlagan navbatlar soni (1–5); binolarda qoʻlda navbat boʻlsa — u ustun; yoʻq — taklif shu songa, 1 — bitta navbat */
  phases?: number;
}
export interface FlowYear { y: number; cost: number; rev: number; interest: number; net: number; cum: number }
export interface Flow {
  years: FlowYear[]; build: number; step: number; sell: number; escrow: boolean; debt: number; rate: number | null;
  /** navbatlar: raqam, yalpi maydon ulushi, boshlanish yili; 06.12 (B4): `auto` — taklif (qoʻlda belgilanmagan) */
  stages: { st: number; share: number; start: number }[]; auto: boolean;
  /** eng katta mablagʻ ehtiyoji (musbat son), soʻm va u qaysi yil oxirida */
  peak: number; peakYear: number;
  /** jamgʻarma qaytadan ≥ 0 boʻladigan birinchi yil (1 dan sanaladi); null — loyiha muddatida qoplanmaydi */
  payback: number | null;
  interest: number;
  /** moliyalashdan keyingi foyda (soliqdan oldin) = F (yoki F₀) − foiz */
  profit: number;
  /** stavka kiritilmagan, lekin qarz bor — foiz hisoblanmadi */
  rateMissing: boolean;
}

const SITE = new Set(['kochirish', 'kocha', 'obod', 'yer', 'tarmoq']);
const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** `stages` — navbat raqami va yalpi maydoni (bino.stage boʻyicha); boʻsh boʻlsa — bitta navbat */
export function cashflow(e: Estimate, f: Feas, stagesIn: { st: number; gfa: number; auto?: boolean }[], s: FlowSet = {}): Flow {
  const build = int(s.build, 1, 10, 2), step = int(s.step, 0, 20, build), sell = int(s.sell, 1, 15, build + 1), escrow = !!s.escrow;
  const debt = num(s.debt) ? Math.min(100, s.debt) / 100 : 0, rate = num(s.rate) ? s.rate / 100 : null;
  const tot = stagesIn.reduce((t, x) => t + x.gfa, 0);
  const list = (tot > 0 ? stagesIn.filter(x => x.gfa > 0) : [{ st: 1, gfa: 1 }]).sort((a, b) => a.st - b.st);
  const T = list.reduce((t, x) => t + x.gfa, 0);
  const stages = list.map((x, i) => ({ st: x.st, share: x.gfa / T, start: i * step }));
  // xarajat: investor bandlari (byudjetsiz) — hudud va bino guruhiga; ustamalar (foizlar) ulushga mos taqsimlanadi
  const inv = e.lines.filter(l => l.payer === 'investor' && l.sum);
  const raw = inv.reduce((t, l) => t + l.sum!.mid, 0), k = raw > 0 ? e.investor.mid / raw : 1;
  const site = inv.filter(l => SITE.has(l.sec)).reduce((t, l) => t + l.sum!.mid, 0) * k, bld = e.investor.mid - site;
  const end = Math.max(...stages.map(x => x.start + Math.max(build, escrow ? build : sell))) + 1;
  const years: FlowYear[] = Array.from({ length: end }, (_, y) => ({ y: y + 1, cost: 0, rev: 0, interest: 0, net: 0, cum: 0 }));
  // 1-navbat boshida: hudud xarajatlari (qurilish yillariga), yer toʻlovi (1-yil)
  for (let y = 0; y < build; y++) years[stages[0].start + y].cost += site / build;
  if (f.land) years[0].cost += f.land;
  const sp = f.sales && f.T.mid > 0 ? f.sales.mid / f.T.mid : 0;
  for (const g of stages) {
    for (let y = 0; y < build; y++) years[g.start + y].cost += bld * g.share / build;
    const R = f.T.mid * g.share;
    if (escrow) years[g.start + build - 1].rev += R;
    else for (let y = 0; y < sell; y++) years[g.start + y].rev += R / sell;
  }
  const vr = f.vat?.on && f.T.mid > 0 ? f.vat.sum.mid / f.T.mid : 0;
  let cum = 0, interest = 0;
  for (const r of years) {
    r.cost += r.rev * (sp + vr);   // sotuv va reklama, 11.12: sotuvdagi QQS (tushumga mutanosib) — tushum bilan birga
    if (debt > 0 && rate != null && cum < 0) { r.interest = -cum * debt * rate; interest += r.interest; }
    r.net = r.rev - r.cost - r.interest; cum += r.net; r.cum = cum;
  }
  let peak = 0, peakYear = 0;
  for (const r of years) if (-r.cum > peak) { peak = -r.cum; peakYear = r.y; }
  const payback = peak > 0 ? years.find(r => r.y > peakYear && r.cum >= 0)?.y ?? null : 1;
  return { years, build, step, sell, escrow, debt: debt * 100, rate: rate == null ? null : rate * 100, stages, auto: stagesIn.some(x => x.auto === true), peak, peakYear, payback, interest, profit: (f.F ?? f.F0).mid - interest, rateMissing: debt > 0 && rate == null };
}
