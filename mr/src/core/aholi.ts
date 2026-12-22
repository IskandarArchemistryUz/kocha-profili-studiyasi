/**
 * Aholi va ijtimoiy ehtiyoj varagʻi uchun maʼlumot (02.12.2026) — sof funksiyalar.
 * Aholi — bitta son (derive.ts, `population`); yosh tarkibi — tuman ulushlari (stat.uz, demography.ts) shu songa koʻpaytiriladi.
 * Ehtiyoj (social.ts bilan bir xil formula):
 *  - maktab — ShNQ 2.07.01-23, 548-band: 1–9 sinf 100 %, 10–11 sinf 75 %; 5-ilova oraligʻi 165–280 / 1000 (solishtirish);
 *  - MTM — 542-band: 1–5 yosh 85 %, 5 yoshdan katta 100 %; 5-ilova 70–125 / 1000;
 *  - poliklinika — 560-band, 45-jadval: 26 qatnov smenada / 1000 kishi.
 * Sigʻim: maktab va MTM — derive.ts (`schoolCap`, `mtmCap`, 11-qadam bilan bir xil); poliklinika — bino maydoni ÷ 15 m² qatnovga (ANDOZA, social.ts).
 * Loyiha hujjati: claude/varaqlar-royxati-02-12.md.
 */
import type { DemoRow } from './demography';
import { socialDemand } from './social';
import { NOT_DBN, UA_SOC_SRC } from './uanum';

export const AGE_GROUPS: { k: keyof DemoRow; label: string; a: number; b: number }[] = [
  { k: 'a0_2', label: '0–2', a: 0, b: 2 }, { k: 'a3_5', label: '3–5', a: 3, b: 5 }, { k: 'a6_7', label: '6–7', a: 6, b: 7 }, { k: 'a8_15', label: '8–15', a: 8, b: 15 },
  { k: 'a16_17', label: '16–17', a: 16, b: 17 }, { k: 'a18_19', label: '18–19', a: 18, b: 19 }, { k: 'a20_24', label: '20–24', a: 20, b: 24 }, { k: 'a25_29', label: '25–29', a: 25, b: 29 },
  { k: 'a30_34', label: '30–34', a: 30, b: 34 }, { k: 'a35_39', label: '35–39', a: 35, b: 39 }, { k: 'a40_49', label: '40–49', a: 40, b: 49 }, { k: 'a50_59', label: '50–59', a: 50, b: 59 },
  { k: 'a60_64', label: '60–64', a: 60, b: 64 }, { k: 'a65', label: '65+', a: 65, b: 99 },
];
/** guruh qaysi ehtiyojga tegishli (rang): maktabgacha 0–5, maktab 6–17, keksalar 65+ */
export const ageKind = (a: number, b: number): 'mtm' | 'maktab' | 'keksa' | '' => b <= 5 ? 'mtm' : a >= 6 && b <= 17 ? 'maktab' : a >= 65 ? 'keksa' : '';

/** Loyiha aholisi yosh guruhlari boʻyicha — eng katta qoldiq usulida butun songa (yigʻindi = pop) */
export function ageSplit(pop: number, r: DemoRow): { label: string; a: number; b: number; n: number; share: number }[] {
  const tot = AGE_GROUPS.reduce((s, g) => s + (r[g.k] as number), 0) || 1;
  const raw = AGE_GROUPS.map(g => pop * (r[g.k] as number) / tot), fl = raw.map(Math.floor);
  let rest = Math.round(pop) - fl.reduce((s, v) => s + v, 0);
  raw.map((v, i) => [v - fl[i], i] as const).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (rest > 0) { fl[i]++; rest--; } });
  return AGE_GROUPS.map((g, i) => ({ label: g.label, a: g.a, b: g.b, n: fl[i], share: (r[g.k] as number) / tot }));
}

export interface NeedRow { use: 'maktab' | 'mtm' | 'poliklinika'; name: string; unit: string; need: number; cap: number; lo?: number; hi?: number; clause: string; capNote: string; /** DBN da 1000 kishiga son yoʻq — talab hisoblanmaydi */ na?: true }
/** Ehtiyoj va sigʻim. r yoʻq (tuman tanlanmagan) — oʻrtacha ulushlar (social.ts) */
/** butun songa yuqoriga — suzuvchi nuqta qoldigʻisiz (10 000 × 0,07 = 700,000…1 → 700) */
const up = (v: number) => Math.ceil(v - 1e-6);
export function needs(d: { population: number; schoolCap: number; mtmCap: number; gfaByUse?: Record<string, number> }, r: DemoRow | null, ua = false): NeedRow[] {
  const p = d.population;
  // ДБН Б.2.2-12:2019, дод. Е.1: maktab va bogʻcha — «За демографією», tibbiyot tarmogʻi — qonunchilik boʻyicha; ShNQ sonlari ishlatilmaydi
  if (ua) return [
    { use: 'maktab', name: 'Maktab', unit: 'oʻquvchi', need: 0, cap: d.schoolCap, clause: UA_SOC_SRC, capNote: 'uchastka sigʻimi (ДБН Б.2.2-12:2019, дод. Е.4)', na: true },
    { use: 'mtm', name: 'MTM (bogʻcha)', unit: 'oʻrin', need: 0, cap: d.mtmCap, clause: UA_SOC_SRC, capNote: 'uchastka sigʻimi (ДБН Б.2.2-12:2019, дод. Е.4)', na: true },
  ];
  return [
    { use: 'maktab', name: 'Maktab', unit: 'oʻquvchi', need: up(socialDemand('maktab', p, r)), cap: d.schoolCap, lo: up(p * 0.165), hi: up(p * 0.28), clause: '548-band; 5-ilova', capNote: 'uchastka (41-jadval) va bino (24 m²) sigʻimining kichigi' },
    { use: 'mtm', name: 'MTM (bogʻcha)', unit: 'oʻrin', need: up(socialDemand('mtm', p, r)), cap: d.mtmCap, lo: up(p * 0.07), hi: up(p * 0.125), clause: '542-band; 5-ilova', capNote: 'uchastka (543-band) va bino (33 m²) sigʻimining kichigi' },
    { use: 'poliklinika', name: 'Poliklinika', unit: 'qatnov/smena', need: up(socialDemand('poliklinika', p, r)), cap: Math.floor((d.gfaByUse?.poliklinika ?? 0) / 15), clause: '560-band, 45-jadval', capNote: 'bino maydoni ÷ 15 m² (andoza)' },
  ];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const sp = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const AGE_COL = { mtm: '#d08a12', maktab: '#2a6fb0', keksa: '#7d6a8a', '': '#b9b4aa' } as const;

/**
 * Yosh tarkibi diagrammasi (SVG, mm): gorizontal ustunlar — har guruhda kishi va ulush; maktabgacha, maktab va 65+ yoshlar rangda.
 * Guruhlar teng emas (stat.uz) — shuning uchun ustun uzunligi «1 yoshga kishi» (zichlik), yozuv — guruhdagi jami. Pastda izoh va manba.
 */
export function ageChartSvg(pop: number, r: DemoRow, place: string, year: string, tr: (k: string) => string = k => k): { svg: string; w: number; h: number } {
  const rows = ageSplit(pop, r), W = 170, top = 4, rh = 6.2, H = top + rows.length * rh + 20, x0 = 16, x1 = W - 32;
  const dens = rows.map(g => g.n / (g.b === 99 ? 10 : g.b - g.a + 1)), mx = Math.max(...dens, 1);
  const out: string[] = [`<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>`];
  rows.forEach((g, i) => {
    const y = top + i * rh, w = (x1 - x0) * dens[i] / mx, kind = ageKind(g.a, g.b);
    out.push(`<text x="${x0 - 2}" y="${(y + rh * 0.68).toFixed(2)}" font-size="2.8" text-anchor="end" fill="#3a3732">${g.label}</text>`,
      `<rect x="${x0}" y="${(y + 0.9).toFixed(2)}" width="${Math.max(0.4, w).toFixed(2)}" height="${(rh - 1.8).toFixed(2)}" fill="${AGE_COL[kind]}"/>`,
      `<text x="${(x0 + w + 1.6).toFixed(2)}" y="${(y + rh * 0.68).toFixed(2)}" font-size="2.6" fill="#1d1d1b" font-family="IBM Plex Mono, Menlo, monospace">${sp(g.n)} · ${(g.share * 100).toFixed(1).replace('.', ',')} %</text>`);
  });
  const ly = top + rows.length * rh + 6;
  out.push(`<path d="M${x0},${top}V${top + rows.length * rh}" stroke="#1d1d1b" stroke-width="0.25"/>`);
  let lx = x0;
  for (const [k, l] of [['mtm', 'Maktabgacha (0–5)'], ['maktab', 'Maktab yoshi (6–17)'], ['keksa', '65 va undan katta']] as const) {
    const s = esc(tr(l)); out.push(`<rect x="${lx}" y="${ly - 2.4}" width="3.2" height="3" fill="${AGE_COL[k]}"/><text x="${lx + 4.4}" y="${ly}" font-size="2.6" fill="#1d1d1b">${s}</text>`); lx += 9 + s.length * 1.35;
  }
  out.push(`<text x="${x0}" y="${ly + 6}" font-size="2.5" fill="#5d564d">${esc(tr('Ustun uzunligi — 1 yoshga kishi (guruhlar teng emas, 65+ — 10 yil deb); yozuv — guruhdagi jami.'))}</text>`,
    `<text x="${x0}" y="${ly + 10}" font-size="2.5" fill="#5d564d">${esc(`${tr('Loyiha aholisi')} ${sp(pop)} · ${tr('yosh tarkibi')}: ${place}, stat.uz, ${year}`)}</text>`);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm" font-family="Archivo, Arial, sans-serif">${out.join('')}</svg>`, w: W, h: H };
}

/** Chizmadon / varaq jadvali: [obyekt, meʼyor (band), talab, loyihada, farq] */
export function needTable(rows: NeedRow[], tr: (k: string) => string = k => k): string[][] {
  return [[tr('Obyekt'), tr('Meʼyor'), tr('Talab'), tr('Loyihada'), tr('Farq')],
    ...rows.map(r => r.na ? [`${tr(r.name)}, ${tr(r.unit)}`, r.clause, tr(NOT_DBN), sp(r.cap), '—'] : [`${tr(r.name)}, ${tr(r.unit)}`, `ShNQ 2.07.01-23, ${tr(r.clause)}`, sp(r.need), sp(r.cap), r.cap - r.need >= 0 ? `+${sp(r.cap - r.need)}` : `−${sp(r.need - r.cap)}`])];
}
