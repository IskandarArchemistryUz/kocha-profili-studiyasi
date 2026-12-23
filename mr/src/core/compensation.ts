/**
 * Koʻchirish (buziladigan mavjud binolar) xarajati — dastlabki baho.
 *
 * Huquqiy asos (asl matndan, D:\Work\normalar):
 *  OʻRQ-781 (29.06.2022) «Yer uchastkalarini kompensatsiya evaziga jamoat ehtiyojlari uchun olib qoʻyish tartib-taomillari toʻgʻrisida»:
 *   23-modda — koʻchmas mulk va yerga boʻlgan huquqning bozor qiymati, dov-daraxtlar, koʻchish va vaqtinchalik ijara,
 *   boy berilgan foyda (≤ 1 yil), noqulaylik uchun koʻchmas mulk bozor qiymatining 5 % i;
 *   24-modda — yangi uy 24 oydan kechiksa, kuniga baholash qiymatining 0,05 % i penya;
 *   25-modda — koʻp kvartirali uy uchun teng qiymatli, ijtimoiy normadan kam boʻlmagan kvartira; farq huquq egasiga qoplanadi;
 *   29-modda — qiymatni baholovchi tashkilot belgilaydi (tartib-taomil boshlanguncha boʻlgan holatda).
 *  OʻRQ-1149 (10.06.2026, kuchga kirishi 12.12.2026) «Shaharsozlik renovatsiyasi toʻgʻrisida»:
 *   40-modda — xuddi shu turlar, boy berilgan foyda — ikki yillik;
 *   41-modda — noqulaylik uchun aniqlangan kompensatsiya miqdorining 12 % i;
 *   42-modda — beriladigan uy-joy maydoni renovatsiya qilinayotganidan kam boʻlmasligi;
 *   7-modda — renovatsiya hududining kamida 1/4 qismi yashil zona; 36-modda — avariya uyi uchun 4/5 rozilik shart emas.
 *
 * Bu baholovchi xulosasi EMAS: bozor qiymati — eʼlonlardagi soʻralgan narx (monitoring) yoki foydalanuvchi kiritgan qiymat.
 */
import { area, centroid, type XY } from './geo';

export type Regime = 'orq781' | 'orq1149';
export type DemoKind = 'hovli' | 'kvartira' | 'noturar' | 'yordamchi' | 'tekshirish' | 'nomalum';
/** kadastr uchastkasining turi (context/kadastr kdDemo) */
export type DemoKad = 'yakka' | 'kop' | 'noturar';
/** 23.12 (egasi): xaritada qoʻlda chizilgan kontur — ichidagi binolar haqida joyidagi bilim */
export type MarkTuri = 'mahalla' | 'kop' | 'noturar';
export interface MarkArea { ring: XY[]; turi: MarkTuri; floors?: number }
/** mahallada tomlar qoʻshilib ketadi: tomning har shuncha m² iga bir xonadon (taxmin) */
export const TOM_XONADON = 200;
/** bundan kichik, turi yozilmagan qurilma — shiypon, oshxona, garaj: alohida xonadon emas */
export const YORDAMCHI_M2 = 40;
/** «koʻp qavatli» konturida qavat soni berilmagan boʻlsa */
export const KOP_SUKUT = 9;

export interface CompParams {
  regime: Regime;
  /** bozor narxi, $/m² umumiy maydon */
  priceFlat: number; priceHouse: number; priceNonres: number;
  /** narx manbasi (matn: «uybor.uz Mirobod, 2026-10-16» yoki «qoʻlda») */
  priceSource: string;
  /** koʻp kvartirali uyda umumiy maydon / qavatlar maydoni */
  flatNet: number;
  /** oʻrtacha kvartira, m² — xonadonlar sonini baholash uchun */
  avgFlat: number;
  /** vaqtinchalik ijara: oy va $/m²·oy (0 — kiritilmagan) */
  rentMonths: number; rentRate: number;
  /** koʻchish (yuk tashish), $ har xonadon (0 — kiritilmagan) */
  movingPerHh: number;
  /** noturar: yillik foyda, $/m² (0 — kiritilmagan) */
  profitRate: number;
}

export const COMP_DEFAULT: CompParams = { regime: 'orq781', priceFlat: 0, priceHouse: 0, priceNonres: 0, priceSource: '', flatNet: 0.8, avgFlat: 60, rentMonths: 24, rentRate: 0, movingPerHh: 0, profitRate: 0 };

export interface DemoBuilding {
  id: number; area: number; h: number; kind?: string;
  /** qavat soni xaritada yozilmagan: `h` — izi boʻyicha taxmin */
  guess?: boolean;
  /** mahalliy halqalar (tashqi va hovlilar) — binoning ichki kengligi uchun */
  rings?: XY[][];
  /** bino turgan kadastr uchastkasi; maʼlumot boʻlmasa — yoʻq */
  kad?: DemoKad;
  /** qoʻlda belgilangan kontur turi — kadastr va taxmindan ustun */
  mark?: MarkTuri;
  /** shu binoga taʼsir qilgan konturning tartib raqami */
  markN?: number;
}

/** Turar uy seksiyasining kengligi, m: 24 m dan chuqur uyga yorugʻlik yetmaydi, 10 m dan ensizi — garaj yoki doʻkon qatori */
export const UY_KENGLIGI = { min: 10, max: 24 };

/** Kontur ichiga diametri `d` m boʻlgan aylana sigʻadimi (tashqi halqa va hovlilar; kataklarni toʻrtga boʻlib qidiruv) */
function sigadi(rings: XY[][], d: number): boolean {
  const r = d / 2, xs = rings[0].map(p => p[0]), ys = rings[0].map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, l = Math.max(...ys) - y0;
  /** chegaragacha masofa: ichkarida musbat, tashqarida manfiy */
  const dist = (x: number, y: number): number => {
    let inside = false, m = Infinity;
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[j], [bx, by] = ring[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      if ((by > y) !== (ay > y) && x < dx * (y - ay) / dy + ax) inside = !inside;
      const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
      m = Math.min(m, Math.hypot(ax + t * dx - x, ay + t * dy - y));
    }
    return inside ? m : -m;
  };
  const q: [number, number, number][] = [[x0 + w / 2, y0 + l / 2, Math.max(w, l) / 2]];   // markaz va yarim tomon
  while (q.length) {
    const [cx, cy, s] = q.pop()!, v = dist(cx, cy);
    if (v >= r) return true;
    if (v + s * Math.SQRT2 < r || s < 0.25) continue;
    const k = s / 2;
    q.push([cx - k, cy - k, k], [cx + k, cy - k, k], [cx - k, cy + k, k], [cx + k, cy + k, k]);
  }
  return false;
}

/** panel har chizilganda qayta hisoblamaslik uchun (halqalar kontekst qurilguncha oʻzgarmaydi) */
const shaklKesh = new WeakMap<XY[][], boolean>();
/** yarim metr — xarita konturining xatosi */
function turarShakl(rings: XY[][]): boolean {
  let v = shaklKesh.get(rings);
  if (v == null) shaklKesh.set(rings, v = sigadi(rings, UY_KENGLIGI.min - 0.5) && !sigadi(rings, UY_KENGLIGI.max + 0.5));
  return v;
}

const RES_HOUSE = /^(house|detached|semidetached_house|bungalow|farm|hut|cabin)$/;
const RES_FLAT = /^(apartments|dormitory)$/;
const NONRES = /^(commercial|retail|office|industrial|warehouse|garage|garages|shed|kiosk|school|kindergarten|hospital|public|civic|government|mosque|church|service|supermarket|hotel|construction|transportation|train_station|roof|parking)$/;

const kichik = (b: DemoBuilding) => b.area < YORDAMCHI_M2 && !RES_HOUSE.test(b.kind ?? 'yes') && !RES_FLAT.test(b.kind ?? 'yes');

/** turni kadastr uchastkasi hal qildimi: xaritada noturar deb yozilgan bino va koʻp kvartirali yerdagi kichik iz — yoʻq */
const kadHal = (b: DemoBuilding) => !!b.kad && !NONRES.test(b.kind ?? 'yes') && !kichik(b) && (b.kad !== 'kop' || b.area > 250);

/** OSM tegi, qavatlar va dogʻ boʻyicha tur */
export function classify(b: DemoBuilding): DemoKind {
  const k = b.kind ?? 'yes', floors = Math.max(1, Math.round(b.h / 3.2));
  if (NONRES.test(k) || b.mark === 'noturar') return 'noturar';
  if (kichik(b)) return 'yordamchi';
  // 23.12 (egasi): joyidagi bilim xaritadagi taxmindan ham, kadastrdan ham ustun
  if (b.mark) return b.mark === 'mahalla' ? 'hovli' : 'kvartira';
  // 23.12 (egasi): kadastr birinchi. Noturar yerdagi uy — alohida guruh: odam yashashi mumkin, joyida tekshiriladi
  if (b.kad === 'noturar') return 'tekshirish';
  if (b.kad === 'yakka') return 'hovli';
  if (b.kad === 'kop' && b.area > 250) return 'kvartira';
  if (RES_FLAT.test(k)) return 'kvartira';
  if (RES_HOUSE.test(k)) return 'hovli';
  // building=yes / residential: 3+ qavat va katta dogʻ — koʻp kvartirali, qolgani — hovli uy
  if (floors < 3 || b.area <= 250) return 'hovli';
  // qavati taxmin boʻlsa va shakli turar uyga oʻxshamasa (ombor, bozor, qoʻshilib ketgan tomlar) — xonadon yasalmaydi
  return b.guess && b.rings && !turarShakl(b.rings) ? 'nomalum' : 'kvartira';
}

const ichida = (p: XY, r: XY[]) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};

/**
 * Qoʻlda chizilgan konturlarni binolar roʻyxatiga qoʻllaydi (ustma-ust boʻlsa oxirgisi ustun). «Koʻp qavatli» kontur ichida
 * bino boʻlmasa yoki binolar konturning yarmidan kamini egallasa — bino xaritada chizilmagan: konturning oʻzi qoʻshiladi,
 * ichidagi kichik qurilmalar oʻz holicha qoladi.
 */
export function applyMarks(list: DemoBuilding[], marks: MarkArea[]): DemoBuilding[] {
  if (!marks.length) return list;
  const covered = marks.map(() => 0);
  const own = list.map(b => {
    const ring = b.rings?.[0]; if (!ring) return -1;
    const c = centroid(ring);
    for (let i = marks.length - 1; i >= 0; i--) if (ichida(c, marks[i].ring)) { covered[i] += b.area; return i; }
    return -1;
  });
  const blok = marks.map((m, i) => m.turi === 'kop' && covered[i] < area(m.ring) / 2);
  const h = (m: MarkArea) => (m.turi === 'mahalla' ? 1 : m.floors ?? KOP_SUKUT) * 3.2;
  return [
    ...list.map((b, j) => {
      const i = own[j]; if (i < 0 || blok[i]) return b;
      const m = marks[i];
      return { ...b, mark: m.turi, markN: i, kad: undefined, ...(m.turi === 'noturar' ? {} : { h: h(m), guess: false }) };
    }),
    ...marks.flatMap((m, i): DemoBuilding[] => blok[i] ? [{ id: -(i + 1), area: area(m.ring), h: h(m), kind: 'yes', rings: [m.ring], mark: m.turi, markN: i }] : []),
  ];
}

export interface CompRow { kind: DemoKind; n: number; floorArea: number; households: number; market: number; rent: number; moving: number; profit: number }
export interface CompResult {
  rows: CompRow[]; market: number; inconvenience: number; rent: number; moving: number; profit: number; total: number;
  /** noqulaylik foizi (5 yoki 12) va boy berilgan foyda yillari (1 yoki 2) */
  pct: number; profitYears: number;
  /** turar joy maydoni (qaytariladigan, 42-modda / 25-modda) */
  resArea: number; households: number;
  /** narxi kiritilmagan toifalar */
  missing: DemoKind[];
  /** qavati nomaʼlum, shakli turar uyga oʻxshamagan binolar soni — xonadon, narx va jamiga kirmaydi */
  unknown: number;
  /** noturar yerdagi binolar soni (joyida tekshiriladi) va ularda odam yashasa chiqadigan xonadonlar — hisobga qoʻshilmaydi */
  check: number; checkHh: number;
  /** turi kadastrdan aniqlangan binolar soni */
  byKad: number;
}

export function compensation(list: DemoBuilding[], p: CompParams): CompResult {
  const pct = p.regime === 'orq1149' ? 0.12 : 0.05, profitYears = p.regime === 'orq1149' ? 2 : 1;
  const by = new Map<DemoKind, CompRow>();
  const qavat = (b: DemoBuilding) => Math.max(1, Math.round(b.h / 3.2));
  const xonadon = (kind: DemoKind, usable: number) => (kind === 'hovli' ? 1 : kind === 'kvartira' ? Math.max(1, Math.round(usable / p.avgFlat)) : 0);
  /** yordamchi qurilma hovli tarkibida baholanadi */
  const narx = (kind: DemoKind) => (kind === 'kvartira' ? p.priceFlat : kind === 'noturar' ? p.priceNonres : p.priceHouse);
  let checkHh = 0;
  for (const b of list) {
    const kind = classify(b), aniqmas = kind === 'nomalum' || kind === 'tekshirish', fa = b.area * (aniqmas ? 1 : qavat(b));   // aniqlanmagan va tekshiriladigan — faqat izi
    const r = by.get(kind) ?? { kind, n: 0, floorArea: 0, households: 0, market: 0, rent: 0, moving: 0, profit: 0 };
    r.n++; r.floorArea += fa; by.set(kind, r);
    if (kind === 'tekshirish') { const k2 = classify({ ...b, kad: undefined }); checkHh += xonadon(k2, b.area * qavat(b) * p.flatNet); }
    if (aniqmas) continue;
    const usable = kind === 'kvartira' ? fa * p.flatNet : fa;
    const hh = kind === 'hovli' && b.mark === 'mahalla' ? Math.max(1, Math.round(b.area / TOM_XONADON)) : xonadon(kind, usable);
    r.households += hh;
    r.market += usable * narx(kind);
    if (kind === 'noturar') r.profit += usable * p.profitRate * profitYears;
    else if (kind !== 'yordamchi') { r.rent += usable * p.rentRate * p.rentMonths; r.moving += hh * p.movingPerHh; }
  }
  const rows = (['hovli', 'kvartira', 'noturar', 'yordamchi', 'tekshirish', 'nomalum'] as DemoKind[]).map(k => by.get(k)).filter((r): r is CompRow => !!r);
  const sum = (f: (r: CompRow) => number) => rows.reduce((t, r) => t + f(r), 0);
  const market = sum(r => r.market), rent = sum(r => r.rent), moving = sum(r => r.moving), profit = sum(r => r.profit);
  // 781: 5 % — koʻchmas mulk bozor qiymatidan; 1149: 12 % — aniqlangan kompensatsiya miqdoridan (bozor + ijara + koʻchish + foyda)
  const inconvenience = p.regime === 'orq1149' ? (market + rent + moving + profit) * pct : market * pct;
  const missing = rows.filter(r => r.kind !== 'nomalum' && r.kind !== 'tekshirish' && narx(r.kind) <= 0).map(r => r.kind);
  const unknown = rows.find(r => r.kind === 'nomalum')?.n ?? 0, check = rows.find(r => r.kind === 'tekshirish')?.n ?? 0;
  const resArea = rows.filter(r => r.kind === 'hovli' || r.kind === 'kvartira').reduce((t, r) => t + (r.kind === 'kvartira' ? r.floorArea * p.flatNet : r.floorArea), 0);
  return { rows, market, inconvenience, rent, moving, profit, total: market + inconvenience + rent + moving + profit, pct: pct * 100, profitYears, resArea, households: sum(r => r.households), missing, unknown, check, checkHh, byKad: list.filter(kadHal).length };
}

/** monitoring CSV (narx-monitoring tarmogʻi) dan oxirgi sana boʻyicha median $/m² */
/** Narx monitoringi (toshkent_uybor.csv): eng soʻnggi sanadagi butun shahar qatori («hudud» = Toshkent; ustun boʻlmasa — har qanday qator). */
export function parseMonitoring(csv: string): { date: string; flat?: number; house?: number } | null {
  const lines = csv.trim().split(/\r?\n/); if (lines.length < 2) return null;
  const head = lines[0].split(','), rows = lines.slice(1).map(l => l.split(','));
  const ix = (n: string) => head.indexOf(n), last = rows.map(r => r[ix('sana')]).sort().pop()!;
  const city = (x: string[]) => ix('hudud') < 0 || x[ix('hudud')] === 'Toshkent';
  const get = (cat: string, col: string) => { const r = rows.filter(x => x[ix('sana')] === last && x[ix('kategoriya')] === cat && city(x)).pop(); const v = r ? Number(r[ix(col)]) : NaN; return Number.isFinite(v) && v > 0 ? v : undefined; };
  return { date: last, flat: get('kvartira', 'median_usd_m2'), house: get('hovli', 'median_usd_m2') };
}

export const MONITORING_URL = 'https://raw.githubusercontent.com/IskandarArchemistryUz/kocha-profili-studiyasi/narx-monitoring/data/narx/toshkent_uybor.csv';

/** 12.11 (G1, 2-band): «Manba» matni hujjatda oʻzbekcha saqlanadi (sana bilan) — koʻrsatishda maʼlum boʻlaklari tarjima qilinadi */
export function priceSourceText(s: string, tr: (x: string) => string): string {
  return ['shahar median (soʻralgan narx)', 'noturar — qoʻlda', 'Toshkent', 'qoʻlda'].reduce((t, k) => t.split(k).join(tr(k)), s);
}
