/**
 * Ukraina: nuqta qaysi hromada ichida, uning aholisi (soni, sanasi, manbasi) va aholi modelini (GHS-POP) shu songa moslash (22.12.2026).
 * GHS-POP Ukrainada tuman darajasidagi 2001-yil roʻyxatining prognozi: oʻsgan shahar atrofida kam, boʻshagan joyda koʻp chiqadi (Irpinda 2,5 marta kam).
 * Har katak oʻz hromadasining nisbatiga (aholi soni ÷ GHS-POP yigʻindisi) koʻpaytiriladi, yaʼni model faqat hromada ichidagi taqsimotni beradi.
 * Maʼlumot: data/ua-hromada.json — yigʻish va manbalar tools/aholi/ua_hromada.py da. Chegara aniqligi ≈ 150 m.
 */
export interface Hromada {
  /** rasmiy nomi («Ірпінська міська»; Kiyev — «місто Київ») va viloyati (Kiyevda boʻsh) */
  nom: string; vil: string;
  /** Держстат, 01.01.2022 — oxirgi rasmiy son; НСЗУ, 06.11.2026 — oilaviy shifokor bilan tuzilgan deklaratsiyalar (0 — maʼlumot yoʻq) */
  n22: number; n26: number;
  /** 1000 kishidan: 0–5, 6–17, 60 va undan katta yosh (deklaratsiyalar boʻyicha) */
  yosh: [number, number, number] | null;
  /** GHS-POP yigʻindisi va modelni moslash koeffitsiyenti (1 — moslanmaydi) */
  ghs: number; k: number;
}
export const HROM_SANA = { n26: '06.11.2026', n22: '01.01.2022' } as const;
/** Toʻliq nomi: «Ірпінська міська громада»; Kiyev — oʻzi */
export const hromNom = (q: Hromada): string => q.vil ? `${q.nom} громада` : q.nom;
export interface HromIx { list: Hromada[]; at(lng: number, lat: number): Hromada | null }
/** Aholi oynasi (joyshunos/population.ts PopWin) — bu yerda faqat toʻr kerak */
export interface PopGrid { lon0: number; lat0: number; dx: number; dy: number; w: number; h: number; v: Float32Array; cite: string; hromada?: Hromada }

interface Raw { q: number; vil: string[]; a: number[][]; h: (string | number | number[][])[][] }
/** Deklaratsiya shifokor ishlaydigan joyda sanaladi: 2022-yilgi sonning yarmidan kam boʻlsa, u aholini koʻrsatmaydi — model oʻzgarmaydi */
const MIN = 0.5;

function ochish(d: Raw): HromIx {
  const arcs = d.a.map(a => { const o = a.slice(); for (let i = 2; i < o.length; i++) o[i] += o[i - 2]; return o; });   // [x0, y0, x1, y1, …], birlik 1/q gradus
  const list: Hromada[] = [], geo: { box: [number, number, number, number]; ids: number[] }[] = [];
  for (const [nom, vil, n22, n26, a, b, c, ghs, rings] of d.h as [string, number, number, number, number, number, number, number, number[][]][]) {
    const ids = rings.flat().map(i => i < 0 ? ~i : i), box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const i of ids) { const p = arcs[i]; for (let j = 0; j < p.length; j++) { const e = j % 2; if (p[j] < box[e]) box[e] = p[j]; if (p[j] > box[e + 2]) box[e + 2] = p[j]; } }
    list.push({ nom, vil: d.vil[vil], n22, n26, yosh: n26 && a + b + c ? [a, b, c] : null, ghs, k: n26 && ghs && n26 >= n22 * MIN ? n26 / ghs : 1 }); geo.push({ box, ids });
  }
  return { list, at(lng, lat) {
    const x = lng * d.q, y = lat * d.q;
    for (let n = 0; n < geo.length; n++) {
      const { box: b, ids } = geo[n]; if (!(x >= b[0] && y >= b[1] && x <= b[2] && y <= b[3])) continue;
      let ich = false;   // juft-toq qoidasi: yoylar tartibi va yoʻnalishi ahamiyatsiz, teshiklar ham hisobda
      for (const i of ids) { const p = arcs[i]; for (let j = 2; j < p.length; j += 2) if ((p[j + 1] > y) !== (p[j - 1] > y) && x < (p[j - 2] - p[j]) * (y - p[j + 1]) / (p[j - 1] - p[j + 1]) + p[j]) ich = !ich; }
      if (ich) return list[n];
    }
    return null;
  } };
}

let P: Promise<HromIx> | null = null, IX: HromIx | null = null;
/** Hromadalar jadvali — faqat kerak boʻlganda yuklanadi (alohida fayl) */
export function loadHromada(): Promise<HromIx> {
  return P ??= import('../data/ua-hromada.json').then(m => IX = ochish(m.default as unknown as Raw)).catch(e => { P = null; throw e; });
}
/** Allaqachon yuklangan jadval (panel miltillamasin) */
export const hromadaIx = (): HromIx | null => IX;

/** Oyna kataklarini hromada aholisiga moslash; natijada hromada — c nuqtadagisi. Hech narsa oʻzgarmasa (Ukrainadan tashqarida) — oynaning oʻzi */
export function moslash<T extends PopGrid>(w: T, ix: HromIx, c: readonly [number, number]): T {
  const v = w.v.slice(); let bor = false;
  for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) {
    const n = j * w.w + i; if (!(v[n] > 0)) continue;
    const q = ix.at(w.lon0 + (i + 0.5) * w.dx, w.lat0 - (j + 0.5) * w.dy); if (q && q.k !== 1) { v[n] *= q.k; bor = true; }
  }
  if (!bor) return w;
  const m = ix.at(c[0], c[1]);
  return { ...w, v, cite: `${w.cite}; НСЗУ, ${HROM_SANA.n26}`, ...(m && m.k !== 1 ? { hromada: m } : {}) };
}
