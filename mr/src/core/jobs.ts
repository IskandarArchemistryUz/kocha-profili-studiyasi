/**
 * Ish oʻrinlari — noturar GFA ÷ bir ish oʻrniga toʻgʻri keladigan maydon.
 * TAXMIN: xalqaro amaliyotdagi bandlik zichligi (masalan, Homes and Communities Agency, «Employment Density Guide», 3-nashr, 2015;
 * u yerda qiymatlar netto maydonda — bu yerda umumiy maydon (GFA) ga keltirilgan va yaxlitlangan). Oʻzbekiston uchun meʼyor emas.
 */
export const JOB_M2: Record<string, number> = {
  ofis: 15, savdo: 30, mehmonxona: 60, maktab: 50, mtm: 45, poliklinika: 30, ijtimoiy: 40, logistika: 110,
  // turar joy va aralash binolarning pastki noturar qavatlari — doʻkon, xizmat
  turar: 30, aralash: 30, yakka: 30, sport: 100, texnik: 200, avtoturargoh: 0, yashil: 0, maydon: 0,
};
/** 25.12: ANDOZA — Fayzobod sanoat parki konsepsiyasi (HCA dan emas) */
export const JOBS_NOTE_PROD = 'Ombor — 110 m² GFA/ish oʻrni, sanoat — turi boʻyicha 25–65 m² (85 % bandlik): loyiha amaliyotidan, andoza.';
export const JOBS_NOTE = 'Ish oʻrinlari — taxmin: noturar GFA ÷ bandlik zichligi (ofis 15, savdo va pastki qavat xizmatlari 30, poliklinika 30, ijtimoiy 40–50, mehmonxona 60 m² GFA/ish oʻrni; HCA Employment Density Guide 2015 asosida GFA ga keltirilgan).';

/** sanoat — turi tanlangan binolar maydoni (core/sanoatish): oʻz zichligi bilan, qolgani umumiy koeffitsiyentda */
export function jobsFrom(gfaByUse: Record<string, number>, sanoat: { gfa: number; jobs: number } = { gfa: 0, jobs: 0 }): number {
  let j = sanoat.jobs;
  for (const [u, a0] of Object.entries(gfaByUse)) { const a = u === 'sanoat' ? Math.max(0, a0 - sanoat.gfa) : a0; const m = JOB_M2[u] ?? 40; if (m > 0) j += a / m; }
  return j;
}
