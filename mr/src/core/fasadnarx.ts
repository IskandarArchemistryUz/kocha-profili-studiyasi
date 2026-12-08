/**
 * 08.12: fasad maydoni va fasad tizimi narxi.
 *
 * Maydon — sahna fasadi bilan bir xil qoidalar (scene/facade3d.ts): pogʻonalar (tierParts), 1-qavat va noturar qavatlar — vitrina
 * (SHOP: eni modulning 0,86 i, tokcha 0,15 m, tepa ≤ 3,0 m), ofis va mehmonxona — lenta-vitraj (0,94; 0,05 m; qavat − 0,25 m),
 * turar qavatlar — bino derazasi (b.win; yoʻq boʻlsa sahna sukuti — klassik) va naqshi (b.winPat: ulush × kenglik koeffitsiyenti),
 * katta oraliqli zal va yopiq turargoh — derazasiz. Qoʻshni bino bilan tutash devor (oraliq 0,3 m) — qoʻshni balandligigacha chiqariladi.
 * Parapet — fasad qoplamasi davomi (perimetr × parapet balandligi). Balkon eshiklari va ravoq tepasi — alohida hisoblanmaydi (taxminiy).
 *
 * Narx — oʻrnatilgan fasad tizimi, soʻm / m² fasad yuzasi (material + ish + podsistema; issiqlik izolyatsiyasi — devor narxida,
 * Lab bazasidagi 7 qavatli uy hisobidagidek). Belgi: M — manbali, P — eʼlon / taxmin. Narxi topilmagan material — null («—»), raqam oʻylab topilmaydi.
 * Asos (bino narxidagi fasad): Lab bazasi bino narxi (8,0–9,2 mln soʻm/m²) hisoblaridagi fasad — ventfasad, keramogranit (FAS_BASE).
 * Kurs — smeta bilan bir xil (Markaziy bank, 02.12.2026): 1 rubl = 145,12 soʻm; 1 $ = 12 021,82 soʻm.
 */
import type { Project, Building } from './doc';
import type { Mat } from './roof';
import { MATS } from './roof';
import { frame, type XY } from './geo';
import { bLevels } from './levels';
import { tierParts } from './tiers';
import { winDef, winAt, strSeed, type WinPat } from './facade';

export interface FasPrice {
  /** pastki va yuqori narx, soʻm / m² fasad; hi null — faqat pastki chegara maʼlum */
  lo: number; hi: number | null;
  mark: 'M' | 'P';
  src: string;
  /** narx sanasi (yil-oy) */
  date: string;
  note?: string;
}

const RUB = 145.12;
/** Fasad tizimlari narx kitobi. Lab bazasi — egasi bergan quruvchi smetalari (manba nomi koʻrsatilmaydi, `claude/smeta-holat.md`, 1-boʻlim, 16:59) */
export const FAS0: Partial<Record<Mat, FasPrice>> = {
  keramogranit: { lo: 1_200_000, hi: Math.round(12_000 * RUB), mark: 'M', date: '2026-12', src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026)', note: 'ventfasad, keramogranit, podsistema bilan' },
  kompozit: { lo: Math.round(12_000 * RUB), hi: Math.round(12_000 * RUB), mark: 'M', date: '2026-12', src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026)', note: 'ventfasad, alyuminiy kompozit panel (kasseta), podsistema bilan' },
  gisht: { lo: Math.round(18_000 * RUB), hi: Math.round(18_000 * RUB), mark: 'M', date: '2026-12', src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026)', note: 'gʻisht / klinker podsistemada' },
  shisha: { lo: Math.round(20_000 * RUB), hi: Math.round(25_000 * RUB), mark: 'M', date: '2026-12', src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026)', note: 'alyuminiy vitraj (strukturali oynalash) — butun fasad yuzasiga' },
  suvoq: { lo: Math.round(6 * 12_021.82), hi: 120_000, mark: 'P', date: '2026-10', src: 'eʼlonlar: olx.uz (10.2026, 6–7 $/m²), fasad-doma.uz', note: 'dekorativ fasad suvogʻi: material, ish va havoza; xususiy uylar narxi — koʻp qavatli uyda havoza va koʻtarish qimmatroq' },
  // tosh: ventfasaddagi tabiiy tosh narxi topilmadi (ustabor.uz: travertin plita ≥ 400 ming + devorga yopishtirish ≥ 160 ming soʻm/m² — boshqa tizim; asosdan arzon chiqib, chalgʻitadi)
};
/** Asos — bino narxi ichidagi fasad (Lab bazasi hisoblarida: ventfasad, keramogranit) */
export const FAS_BASE: Mat = 'keramogranit';
/** Deraza (PVX, ikki kamerali oyna paketi) — Lab bazasi; vitraj fasadda oddiy derazalar oʻrniga */
export const WIN_PRICE: FasPrice = { lo: 1_500_000, hi: 1_500_000, mark: 'M', date: '2026-12', src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026)', note: 'PVX deraza, ikki kamerali' };

export interface FasArea {
  bid: string;
  /** devorlar yalpi yuzasi (ochiq qismi, parapet bilan), m² */
  gross: number;
  /** derazalar va vitrinalar, m² */
  glass: number;
  /** berk (qoplanadigan) yuza, m² */
  opaque: number;
}

const MOD = 3.3, SHOP_W = 0.86, SHOP_SILL = 0.15, SHOP_HEAD = 3.0;
/** naqsh boʻyicha deraza ulushi: yoqilgan modullar × kenglik koeffitsiyenti (core/facade winAt — oʻrtacha) */
function patFill(p: WinPat | undefined, nm: number, seed: number, k: number, f0: number, f1: number, topF: number): number {
  if (nm < 1 || f1 <= f0) return 0;
  let s = 0, n = 0;
  for (let f = f0; f < f1; f++) for (let j = 0; j < nm; j++) { const w = winAt(p, j, nm, f, topF > 1 ? f / (topF - 1) : 0, seed, k); s += w.on ? w.wk : 0; n++; }
  return n ? s / n : 0;
}
const segD = (p: XY, a: XY, b: XY): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};

/** Binolar fasad maydoni */
export function facadeAreas(doc: Project): FasArea[] {
  const fr = frame(doc.origin), S = doc.settings, rings = doc.buildings.map(b => b.footprint.map(fr.toLocal) as XY[]);
  const tops = doc.buildings.map(b => bLevels(S, b).top);
  return doc.buildings.map((b, i) => {
    const L = bLevels(S, b), stil = b.gen?.kind === 'stilobat', parking = stil && b.use === 'avtoturargoh';
    const office = b.use === 'ofis' || b.use === 'mehmonxona', house = b.gen?.kind === 'uy' || b.gen?.kind === 'taunhaus';
    const nr = house ? 0 : Math.min(b.nonRes ?? 0, b.floors - (stil ? 0 : 1));
    const spec = winDef(b.win ?? 'klassik'), seed = strSeed(b.id);
    const parts = tierParts(rings[i], b.floors, b.tiers);
    let gross = 0, glass = 0;
    parts.forEach((t, ti) => {
      const r = t.ring, last = ti === parts.length - 1;
      for (let k = 0; k < r.length; k++) {
        const a = r[k], c = r[(k + 1) % r.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 0.3) continue;
        const z0 = L.at(t.f0), z1 = L.at(t.f1) + (last ? Math.max(0, b.parapet ?? 0) : 0), m: XY = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
        // qoʻshni bino bilan tutash devor — qoʻshni tepasigacha yopiq
        let cov = z0;
        if (ti === 0) doc.buildings.forEach((_o, j) => { if (j !== i && rings[j].some((q, kk) => segD(m, q, rings[j][(kk + 1) % rings[j].length]) < 0.3)) cov = Math.max(cov, Math.min(z1, tops[j])); });
        const h = Math.max(0, z1 - cov); if (h <= 0) continue;
        gross += len * h;
        if (b.hall || parking) continue;
        const nm = len >= 2.6 ? Math.max(1, Math.round(len / MOD)) : 0; if (!nm) continue;
        const bw = len / nm;
        for (let f = t.f0; f < t.f1; f++) {
          const fz0 = L.at(f), fh = L.at(f + 1) - fz0; if (fh <= 0) continue;
          const vis = Math.max(0, Math.min(1, (fz0 + fh - Math.max(fz0, cov)) / fh)); if (!vis) continue;   // qoʻshni devor ortidagi qavat — derazasiz
          let a1: number;
          if (f < nr) a1 = nm * Math.min(SHOP_W * bw, bw - 0.3) * Math.max(0, Math.min(SHOP_HEAD, fh - 0.45) - SHOP_SILL);
          else if (office) a1 = nm * Math.min(0.94 * bw, bw - 0.3) * Math.max(0, fh - 0.25 - 0.05);
          else a1 = nm * Math.min(spec.w * bw, bw - 0.3) * patFill(b.winPat, nm, seed, k, f, f + 1, b.floors) * Math.max(0, Math.min(spec.head, fh - 0.15) - spec.sill);
          glass += Math.max(0, a1) * vis;
        }
      }
    });
    glass = Math.min(glass, gross);
    return { bid: b.id, gross, glass, opaque: gross - glass };
  });
}

export interface FasCost {
  bid: string; mat: Mat; area: FasArea;
  /** tanlangan materialdagi fasad qiymati, soʻm (null — narx topilmadi) */
  lo: number | null; hi: number | null;
  /** asosdan (bino narxidagi fasad) farq, soʻm; material tanlanmagan bino — 0 */
  dLo: number | null; dHi: number | null;
  mark: 'M' | 'P' | null;
  /** material binoda aniq tanlanganmi (tanlanmagan — sahnada suvoq, smetada asos) */
  chosen: boolean;
}

/** Fasad qiymati va asosdan farq — bino boʻyicha. prices — foydalanuvchi narxi (soʻm/m²) material oʻrniga */
export function facadeCosts(doc: Project, prices: Partial<Record<Mat, number>> = {}): FasCost[] {
  const base = FAS0[FAS_BASE]!, A = facadeAreas(doc);
  return doc.buildings.map((b: Building, i) => {
    const mat: Mat = b.mat ?? 'suvoq', area = A[i], own = prices[mat], P = own != null ? { lo: own, hi: own, mark: 'M' as const } : FAS0[mat];
    const baseLo = area.opaque * base.lo, baseHi = area.opaque * (base.hi ?? base.lo);
    if (!P) return { bid: b.id, mat, area, lo: null, hi: null, dLo: b.mat ? null : 0, dHi: b.mat ? null : 0, mark: null, chosen: !!b.mat };
    const hi = P.hi ?? P.lo;
    // vitraj — butun yuza, derazalar oʻrniga; qolganlari — berk yuza
    const lo = mat === 'shisha' ? area.gross * P.lo : area.opaque * P.lo, hi2 = mat === 'shisha' ? area.gross * hi : area.opaque * hi;
    const winLo = mat === 'shisha' ? area.glass * WIN_PRICE.lo : 0, winHi = mat === 'shisha' ? area.glass * (WIN_PRICE.hi ?? WIN_PRICE.lo) : 0;
    // farq: bozor darajasi bir xil deb (pastki − pastki, yuqori − yuqori), oraliq tartiblanadi
    const d1 = lo - baseLo - winLo, d2 = hi2 - baseHi - winHi, open = P.hi == null && own == null;
    const dLo = b.mat ? (open ? d1 : Math.min(d1, d2)) : 0, dHi = b.mat ? (open ? null : Math.max(d1, d2)) : 0;
    return { bid: b.id, mat, area, lo, hi: open ? null : hi2, dLo, dHi, mark: P.mark, chosen: !!b.mat };
  });
}

/** Material nomi (narx jadvali va izoh uchun) */
export const matName = (m: Mat): string => MATS.find(x => x.id === m)?.name ?? m;

const mlnS = (v: number) => (v / 1e6).toFixed(2).replace('.', ',');
/** Smeta bandi «Fasad — tanlangan material farqi»: material aniq tanlangan binolar boʻyicha yigʻindi (soʻm); tanlangan bino yoʻq — null.
 *  Narxi topilmagan material boʻlsa — lo/hi null (band narxsiz, smeta «toʻliq emas»). */
export function facadeDelta(doc: Project): { lo: number | null; hi: number | null; t: 'M' | 'P'; src: string; at: string; n: number } | null {
  const C = facadeCosts(doc).filter(c => c.chosen); if (!C.length) return null;
  const miss = C.filter(c => c.dLo == null), by = new Map<Mat, number>();
  C.forEach(c => by.set(c.mat, (by.get(c.mat) ?? 0) + 1));
  const b = FAS0[FAS_BASE]!, used = [...by.keys()].map(m => FAS0[m]).filter((x): x is FasPrice => !!x);
  const mats = [...by].map(([m, n]) => `${matName(m)} — ${n} ta bino (${FAS0[m] ? `${mlnS(FAS0[m]!.lo)}${FAS0[m]!.hi != null && FAS0[m]!.hi !== FAS0[m]!.lo ? `–${mlnS(FAS0[m]!.hi!)}` : ''} mln, ${FAS0[m]!.mark}` : 'narx topilmadi'})`).join('; ');
  const src = `Fasad berk yuzasi × (tanlangan material narxi − asos narxi); vitrajda — butun yuza, oddiy derazalar narxi ayiriladi. Asos (bino narxi ichida) — keramogranit ventfasad ${mlnS(b.lo)}–${mlnS(b.hi ?? b.lo)} mln soʻm/m² (Archemistry Lab narx bazasi). Materiallar, soʻm/m²: ${mats}.`;
  const at = [b.date, ...used.map(x => x.date)].sort()[0];
  if (miss.length) return { lo: null, hi: null, t: 'P', src, at, n: C.length };
  const lo = C.reduce((t, c) => t + c.dLo!, 0), hi = C.reduce((t, c) => t + (c.dHi ?? c.dLo!), 0);
  return { lo: Math.min(lo, hi), hi: Math.max(lo, hi), t: C.every(c => c.mark === 'M') ? 'M' : 'P', src, at, n: C.length };
}
