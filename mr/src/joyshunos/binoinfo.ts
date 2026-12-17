/**
 * Aksonometriya: binoni bossangiz — maʼlumot (17.12, egasi: Gaaga 3D xaritasidagidek).
 * Sof funksiyalar: bosilgan nuqtadan binoni topish va kartochka uchun maʼlumot. UI — axo.ts.
 */
import type { XY } from './windflow';
import type { CtxBuilding } from '../context/osm';

/** Devorga bosilganda nuqta poydevordan biroz tashqariga tushadi: shu masofagacha yaqin bino olinadi (m) */
const PICK_TOL = 1.5;

const inside = (r: XY[], [x, y]: XY): boolean => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const edgeDist = (r: XY[], [x, y]: XY): number => {
  let d = Infinity;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = r[j], [bx, by] = r[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
    d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return d;
};
const area = (r: XY[]): number => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(s) / 2; };

/** Nuqta (mahalliy XY, m) qaysi bino poydevori ichida: bir nechtasi boʻlsa — eng kichigi; hech biri boʻlmasa — chegarasi PICK_TOL dan yaqin eng yaqini; yoʻq — -1 */
export function pickBuilding(rings: XY[][], p: XY): number {
  let best = -1, bestA = Infinity;
  rings.forEach((r, i) => { if (r.length >= 3 && inside(r, p)) { const a = area(r); if (a < bestA) { bestA = a; best = i; } } });
  if (best >= 0) return best;
  let bd = PICK_TOL;
  rings.forEach((r, i) => { if (r.length < 3) return; const d = edgeDist(r, p); if (d <= bd) { bd = d; best = i; } });
  return best;
}

/** OSM building=* qiymatlari → kartochkadagi nom (oʻzbekcha kalit, tr() bilan tarjima) */
const KIND: Record<string, string> = {
  apartments: 'Koʻp kvartirali uy', residential: 'Turar joy binosi', dormitory: 'Turar joy binosi',
  house: 'Turar uy', detached: 'Turar uy', semidetached_house: 'Turar uy', terrace: 'Turar uy', bungalow: 'Turar uy',
  office: 'Ofis', commercial: 'Savdo-xizmat binosi', retail: 'Savdo binosi', supermarket: 'Savdo binosi', kiosk: 'Savdo binosi',
  school: 'Maktab', kindergarten: 'Bogʻcha', university: 'Oliy taʼlim binosi', college: 'Oliy taʼlim binosi',
  hospital: 'Kasalxona', clinic: 'Kasalxona', mosque: 'Masjid',
  industrial: 'Sanoat binosi', warehouse: 'Ombor', garage: 'Garaj', garages: 'Garaj',
  public: 'Jamoat binosi', civic: 'Jamoat binosi', government: 'Jamoat binosi',
  yes: 'Bino', building: 'Bino',
};
const SRC: Record<CtxBuilding['hSrc'], string> = {
  height: 'OSM: balandlik', levels: 'OSM: qavatlar soni', taxmin: 'Taxmin (tur va maydon boʻyicha)', overture: 'Overture Maps', loyiha: 'Loyiha',
};
/** Qavat balandligi — osm.ts dagi buildingHeight bilan bir xil (3,2 m) */
const LVL = 3.2;

export interface BinoInfo { kind: string; num?: string; floors: number; approx: boolean; h: number; src: string; osm: boolean }

/** Kartochka maʼlumoti. Qavat soni faqat OSM «building:levels» dan aniq; qolganida balandlikdan taxminiy (≈). */
export function binoInfo(b: Pick<CtxBuilding, 'h' | 'hSrc' | 'kind' | 'num'>): BinoInfo {
  const exact = b.hSrc === 'levels';
  // «levels»: h = qavat × 3,2 (+ tom qavati × 2,5) — tom qavati alohida sanalmaydi
  const floors = Math.max(1, exact ? Math.floor((b.h + 0.5) / LVL) : Math.round(b.h / LVL));
  return {
    kind: KIND[b.kind] ?? (b.kind || 'Bino'), num: b.num, floors, approx: !exact, h: Math.round(b.h),
    src: SRC[b.hSrc] ?? b.hSrc, osm: b.hSrc === 'height' || b.hSrc === 'levels' || b.hSrc === 'taxmin',
  };
}
