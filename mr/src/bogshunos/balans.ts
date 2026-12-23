/**
 * Bogʻshunos — hudud balansi (22.12.2026, egasi: «albom va smeta»): yuzalar vektor shakllardan, yigʻindisi hudud maydoniga teng.
 *
 * Nega: 3 m li hisob toʻridan olingan yuza kichik hovlida 44–475 m² ga xato berardi (maydoncha chetlari katakka toʻgʻri kelmaydi), maysa esa
 * Master reja yashil maydonidan olinib, ustidagi yoʻlak va maydonchalar ayirilmasdi. Smeta ham, albom ham shu yerdagi sonlarni oladi.
 *
 * Hovlida (yangi qurilish) qoplama va maydoncha tushmagan hamma yuza koʻkalamzorlashtiriladi. Bogʻda (rekonstruksiya) yangi maysa faqat
 * mavjud maysa yuzasida, yoʻl va element ostidan tashqarida.
 */
import type { MPoly, Variant } from './types';
import type { Ctx } from './analyze';
import type { DesignOut } from './design';
import { ZONES, type ZoneKind } from './catalog';
import { minus, mpArea, overlap } from './masofa';

export interface Balans {
  /** hudud, m² */ site: number; /** yoʻlaklar qoplamasi */ yolak: number; /** yongʻin-qutqaruv yoʻli */ yongin: number;
  /** maydoncha va zonalar (kalit — ZoneKind), oʻtloqdan tashqari */ zona: Record<string, number>;
  /** oʻtloq (urugʻ) */ otloq: number; /** maysa */ maysa: number; /** bino va suv */ bino: number; suv: number;
  /** hovlida maysa shakli: boshqa hech narsa tushmagan yuza (DXF uchun) */ qoldiq?: MPoly;
}

/** Birin-ketin ayirish: har qatlam oldingilaridan qolgan yuzadan oladi, shuning uchun hech bir joy ikki marta sanalmaydi */
export function balans(C: Ctx, DO: DesignOut, hovli: boolean): Balans {
  const V = DO.V, G = C.G, P = V.prog; let rest: MPoly = [[C.boundary]];
  const ol = (L: MPoly | undefined): number => { if (!L?.length) return 0; const a = mpArea(rest); rest = minus(rest, L); return Math.max(0, a - mpArea(rest)); };
  const site = mpArea(rest), B: Balans = { site, yolak: 0, yongin: 0, zona: {}, otloq: 0, maysa: 0, bino: 0, suv: 0 };
  if (hovli) {
    B.bino = ol(C.blds.flat()); B.suv = ol(C.lakes.flat()); B.yongin = ol(P.yongin);
    for (const k of Object.keys(P)) if (k !== 'yongin' && k !== 'otloq' && k !== 'tadbir') { const a = ol(P[k]); if (a > 0.5) B.zona[k] = a; }
    B.yolak = ol(V.pave); B.otloq = ol(P.otloq); B.maysa = mpArea(rest); B.qoldiq = rest;
    return B;
  }
  // bogʻ: zonalar vektordan, maysa — mavjud maysa kataklaridan yoʻl va elementlar ostidagisi ayirib
  for (const [k, mp] of Object.entries(P)) if (k !== 'otloq' && k !== 'tadbir' && k !== 'sport_mavjud' && k !== 'yongin') { let a = mpArea(mp); if (k === 'bolalar') a = Math.max(0, a - overlap(mp, C.playgrounds.flat())); if (a > 0.5) B.zona[k] = a; }
  B.yongin = mpArea(P.yongin ?? []); B.otloq = V.m.meadow;
  const band = Object.entries(DO.masks).filter(([k]) => k !== 'tadbir').map(([, m]) => m); let n = 0;
  for (let k = 0; k < G.n; k++) if (C.grass[k] && C.site[k] && !C.water[k] && !C.bld[k] && !band.some(m => m[k])) n++;
  B.maysa = n * G.cellA; B.yolak = V.paths.reduce((s, p) => s + p.w * p.g.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - p.g[i - 1][0], q[1] - p.g[i - 1][1]) : 0), 0), 0);
  return B;
}

/**
 * Hovlida ekiladigan yuza, m²: maysa, oʻtloq, gulzor, yomgʻir bogʻi va boshqa oʻsimlikli zonalar. Yoʻlak va maydonchalar kirmaydi (ShNQ 2.07.01-23, 87-band
 * ularni uchastkaning 30 foizigacha qoʻshishga ruxsat beradi, bu yerda ehtiyot tomonga qoʻshilmagan).
 * Nega: 3 m li toʻrdagi hisob Master rejaning sport maydonchasini va bolalar maydonchasini ham koʻkalamzor deb olardi, ulush 23 punktgacha oshib ketardi.
 */
export const ekiladigan = (B: Balans): number => B.maysa + B.otloq + Object.entries(B.zona).reduce((s, [k, a]) => s + (ZONES[k as ZoneKind]?.hab ? a : 0), 0);
/** Hovli variantining yuza koʻrsatkichlari shu balansdan: panel, tekshiruv, albom va smeta bitta sonni koʻrsatadi */
export function balansdan(V: Variant, B: Balans): void {
  const m = V.m, yer = ekiladigan(B), boshqa = Math.max(0, yer - B.maysa - B.otloq), f1 = (v: number) => Math.round(v * 10) / 10;
  Object.assign(m, { greenPct: f1(yer / B.site * 100), hard: Math.round(B.site - B.suv - yer), lawn: Math.round(B.maysa), meadow: Math.round(B.otloq), other: Math.round(boshqa), rain: Math.round(B.zona.yomgir_bogi ?? 0),
    irrLo: Math.round((B.maysa * 15 + (B.otloq + boshqa) * 3) / 1000), irrHi: Math.round((B.maysa * 20 + (B.otloq + boshqa) * 4) / 1000) });
}
