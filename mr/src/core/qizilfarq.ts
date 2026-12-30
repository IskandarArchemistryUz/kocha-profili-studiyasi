/**
 * 30.12.2026 (egasi: «Koʻraylikchi loyihalarda» → «Ok»): qizil chiziqlarni solishtirish — shahar bosh rejasidagi koʻcha (hozirgi qizil chiziq)
 * va loyihadagi koʻcha (taklif). Har kadastr uchastkasi uchun: hozir koʻchadan tashqarida qolgan maydon → loyihadagi maydon.
 * Farq ikkiga ajratiladi: (1) chiziq surilgani — oʻqi bosh rejadagi koʻcha ichida yotgan loyiha koʻchasi; (2) yangi koʻcha — bosh rejada
 * yoʻq ichki koʻcha. Yangi mavzeda farqning koʻpi ikkinchisidan chiqadi, bitta raqamda aralashsa chiziq surilgandek koʻrinadi.
 * TALQIN: ajratish oʻq boʻylab har 5 m da; surilgan chiziqdan qaytgan yer ham (1) ga kiradi. Hammasi mahalliy metrda.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import { area, type XY } from './geo';
import { corridor, interiorPoint } from './plan';

export interface QizilPlot { /** varaqdagi raqam: farqi katta birinchi */ n: number; polys: XY[][][]; at: XY; /** loyiha chegarasidagi qismi, m² */ jami: number; hozir: number; loyihada: number; /** chiziq surilgani: + qaytgan, − olingan */ surilgan: number; /** yangi koʻchaga olingan (≤ 0) */ yangi: number; farq: number }
export interface QizilFarq {
  plots: QizilPlot[]; jami: Omit<QizilPlot, 'n' | 'polys' | 'at' | 'jami'>;
  /** rasm uchun: chiziq surilib olingan, qaytgan va yangi koʻchaga olingan yer (kadastr uchastkalari ichida) */
  olingan: XY[][][]; qaytgan: XY[][][]; yangiKocha: XY[][][];
  /** bosh rejadagi koʻcha ustiga tushgan loyiha parsellari */
  ustida: { kod: string; m2: number; ulush: number; polys: XY[][][]; at: XY }[];
}
export interface QizilIn {
  site: XY[][]; /** bosh rejadagi koʻcha koridorlari */ koridor: XY[][][]; /** loyiha koʻchalari qizil chiziqlari oraligʻi (plan.corridors) */ kocha: XY[][][];
  oqlar: { axis: XY[]; half: number }[]; uchastkalar: XY[][][][]; parsellar: { kod: string; rings: XY[][] }[];
}
/** Bundan kichik kesishuv (m²) — chegara tegishi, roʻyxatga kirmaydi */
export const MIN_M2 = 20;
/** Parselning shundan koʻp ulushi koʻcha ustida — «butunlay» */
export const BUTUN = 0.985;

const ochiq = (mp: MultiPolygon): XY[][][] => mp.map(p => p.map(r => r.slice(0, -1) as XY[]));
export const mpM2 = (mp: XY[][][]): number => mp.reduce((s, p) => s + p.reduce((t, r, i) => t + (i ? -1 : 1) * Math.abs(area(r)), 0), 0);
/** Amal yiqilsa — koordinatalar yiriklashtirib qayta; baribir yiqilsa xato: 0 qaytarilsa jadvalda soxta raqam chiqardi */
function amal(f: 'union' | 'intersection' | 'difference', a: XY[][][], ...b: XY[][][][]): XY[][][] {
  let xato: unknown;
  for (const q of [1e3, 1e2, 20]) {
    const c = (m: XY[][][]): MultiPolygon => m.map(p => p.filter(r => r.length > 2).map(r => [...r, r[0]].map(v => [Math.round(v[0] * q) / q, Math.round(v[1] * q) / q] as [number, number])) as Polygon).filter(p => p.length);
    try { return ochiq(polygonClipping[f](c(a), ...b.map(c))); } catch (e) { xato = e; }
  }
  throw xato;
}
const inMp = (p: XY, mp: XY[][][]) => mp.some(pl => { let k = false; for (const r of pl) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; });

/** Oʻqning bosh rejadagi koʻcha ichida yotgan boʻlaklari */
export function eskiOqlar(axis: XY[], koridor: XY[][][], qadam = 5): XY[][] {
  const out: XY[][] = []; let cur: XY[] | null = null;
  for (let i = 0; i + 1 < axis.length; i++) {
    const a = axis[i], b = axis[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / qadam)), at = (t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let j = 0; j < n; j++) {
      if (inMp(at((j + 0.5) / n), koridor)) { if (!cur) out.push(cur = [at(j / n)]); cur.push(at((j + 1) / n)); } else cur = null;
    }
  }
  return out;
}

export function qizilFarq(q: QizilIn): QizilFarq {
  const site = [q.site], zero = { hozir: 0, loyihada: 0, surilgan: 0, yangi: 0, farq: 0 };
  const eski = q.koridor.length ? amal('intersection', amal('union', q.koridor), site) : [], loyiha = q.kocha.length ? amal('intersection', amal('union', q.kocha), site) : [];
  const olindi = loyiha.length ? (eski.length ? amal('difference', loyiha, eski) : loyiha) : [], qaytdi = eski.length ? (loyiha.length ? amal('difference', eski, loyiha) : eski) : [];
  const yol = eski.length ? q.oqlar.flatMap(o => eskiOqlar(o.axis, eski).flatMap(r => ochiq(corridor(r, o.half)))) : [];
  const yolU = yol.length ? amal('union', yol) : [];
  const surOl = yolU.length && olindi.length ? amal('intersection', olindi, yolU) : [], yanOl = yolU.length && olindi.length ? amal('difference', olindi, yolU) : olindi;
  const kes = (a: XY[][][], b: XY[][][]) => a.length && b.length ? amal('intersection', a, b) : [];
  const olingan: XY[][][] = [], qaytgan: XY[][][] = [], yangiKocha: XY[][][] = [], plots: QizilPlot[] = [];
  for (const u of q.uchastkalar) {
    const ich = kes(u, site), jami = mpM2(ich); if (jami < MIN_M2) continue;
    const a = kes(ich, surOl), b = kes(ich, qaytdi), c = kes(ich, yanOl), surilgan = mpM2(b) - mpM2(a), yangi = -mpM2(c) || 0, hozir = jami - mpM2(kes(ich, eski));
    olingan.push(...a); qaytgan.push(...b); yangiKocha.push(...c);
    const eng = ich.reduce((x, y) => mpM2([y]) > mpM2([x]) ? y : x);
    plots.push({ n: 0, polys: ich, at: interiorPoint(eng), jami, hozir, surilgan, yangi, farq: surilgan + yangi, loyihada: hozir + surilgan + yangi });
  }
  plots.sort((x, y) => Math.abs(y.farq) - Math.abs(x.farq)).forEach((p, i) => { p.n = i + 1; });
  const jami = plots.reduce((s, p) => ({ hozir: s.hozir + p.hozir, loyihada: s.loyihada + p.loyihada, surilgan: s.surilgan + p.surilgan, yangi: s.yangi + p.yangi, farq: s.farq + p.farq }), zero);
  const ustida = q.parsellar.flatMap(p => { const k = kes([p.rings], eski), m2 = mpM2(k), ulush = m2 / (mpM2([p.rings]) || 1); return m2 < MIN_M2 ? [] : [{ kod: p.kod, m2, ulush, polys: k, at: interiorPoint(k.reduce((x, y) => mpM2([y]) > mpM2([x]) ? y : x)) }]; }).sort((a, b) => +(b.ulush > BUTUN) - +(a.ulush > BUTUN) || b.m2 - a.m2);   // butunlay koʻchada turgani — birinchi
  return { plots, jami, olingan, qaytgan, yangiKocha, ustida };
}
