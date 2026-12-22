/**
 * 11.11 (L5) / 12.11 (yongʻin marshrutlari varagʻi): balandligi 28 m dan past koʻp kvartirali turar joy binosiga yongʻin-qutqaruv
 * avtomobilining yetib kelishi — ShNQ 2.07.01-23, 666-band (kamida bitta uzun tomondan, butun uzunligi boʻylab), 675-band (kelish
 * joyining ichki chetidan devorgacha 5–8 m), 669-band (asosiy kirish bilan birlashgan piyoda yoʻlagi oʻtish yoʻli eniga qoʻshiladi — TALQIN).
 * Yetib keladigan sirt: loyiha koʻchalari va oʻtish yoʻllarining qatnov qismi va trotuari + hovlidagi yongʻin yoʻlagi.
 * `fire-666-low` qoidasi va «Yongʻin marshrutlari» varagʻi shu natijadan foydalanadi.
 */
import type { Project } from './doc';
import { bLevels } from './levels';
import { landscape, docDrive, fireStreetSide } from './landscape';
import { frame, type XY } from './geo';
import { pointIn } from './plan';
import { useDef } from './uses';
import { projNorm } from './projnorm';
import { homeIds } from './lowhome';
import { UA_FIRE, uaFireAllSides } from './uanum';

/** 675-band: H < 28 m — kelish joyining ichki chetidan devorgacha koʻpi bilan, m */
export const FIRE_LOW_D = 8;
/** Baland bino: ShNQ — 28 m; Ukraina — 9 qavat, jamoat binosi 5 qavat (ДБН Б.2.2-12, п. 15.3.1: «з усіх сторін») */
export const fireHigh = (doc: Project, b: Project['buildings'][number]): boolean => projNorm(doc) === 'UA' ? uaFireAllSides(b) : bLevels(doc.settings, b).top >= 28;
export interface FireLow {
  /** tekshiriladigan binolar (F1.3, 3+ qavat, H < 28 m) */
  ids: string[];
  /** uzun tomoni yetib kelmaydiganlar */
  bad: string[];
  /** faqat uchastka chegarasidagi mavjud koʻcha tomonidan yetib boriladiganlar (chetlar turi loyihada aniq belgilanmagan — foydalanuvchi tasdiqlaydi) */
  assumed: string[];
  /** yetib keladigan uzun tomon (mahalliy metr) — bino → [a, b] */
  side: Map<string, [XY, XY]>;
  /** yetib keladigan sirt (mahalliy metr): koʻchalar va hovli yongʻin yoʻlaklari (burilish maydonchasi bilan — 335-band, u ham qattiq qoplama) */
  drive: XY[][][]; lanes: XY[][][];
}
export function fireLowAccess(doc: Project): FireLow {
  const fr = frame(doc.origin), ua = projNorm(doc) === 'UA', homes = ua ? homeIds(doc) : null, reach = ua ? UA_FIRE.low[1] : FIRE_LOW_D;
  // F1.3 — koʻp kvartirali turar joy (past uylar — yakka/blokli — boshqa qoida; 28 m dan baland — fire-666)
  const bs = doc.buildings.filter(b => useDef(b.use).res > 0 && b.gen?.kind !== 'stilobat' && !b.gen?.plot && b.gen?.kind !== 'uy' && b.gen?.kind !== 'taunhaus' && b.use !== 'yakka' && (homes ? !homes.has(b.id) : b.floors >= 3) && !fireHigh(doc, b) && !((b.z0 ?? 0) > 0));
  const lanes: XY[][][] = doc.settings.yards ? landscape(doc).flatMap(y => y.fire && !y.z ? [...y.fire.lane, ...(y.fire.turns ?? [])] : []) : [];
  const street = bs.length ? docDrive(doc) : [];
  const drive: XY[][][] = [...street, ...lanes];
  const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };
  const dist = (p: XY): number => { let m = Infinity; for (const poly of drive) { if (poly[0] && pointIn(p, [poly[0]])) return 0; for (const r of poly) for (let i = 0; i < r.length; i++) m = Math.min(m, segD(p, r[i], r[(i + 1) % r.length])); } return m; };
  const bad: string[] = [], assumed: string[] = [], onStreet = fireStreetSide(doc), side = new Map<string, [XY, XY]>();
  for (const b of bs) {
    const r = b.footprint.map(fr.toLocal), n = r.length, len = (i: number) => Math.hypot(r[(i + 1) % n][0] - r[i][0], r[(i + 1) % n][1] - r[i][1]);
    const mx = Math.max(...r.map((_, i) => len(i))), sides = r.map((_, i) => i).filter(i => len(i) >= 0.6 * mx);
    // uzun tomon butun uzunligi boʻylab (666-band): tomon boʻyicha 5 nuqta
    const hit = sides.find(i => { const a = r[i], c = r[(i + 1) % n]; return [0.05, 0.27, 0.5, 0.73, 0.95].every(t => dist([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]) <= reach + 0.5); });
    // uchastka chegarasidagi mavjud koʻcha tomoni (landscape.ts fireStreetSide)
    const ex = hit != null ? null : sides.find(i => { const a = r[i], c = r[(i + 1) % n], l = len(i); let m: XY = [(c[1] - a[1]) / l, -(c[0] - a[0]) / l]; if (pointIn([(a[0] + c[0]) / 2 + m[0] * 0.3, (a[1] + c[1]) / 2 + m[1] * 0.3], [r])) m = [-m[0], -m[1]]; return [0.05, 0.27, 0.5, 0.73, 0.95].every(t => onStreet([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], m) != null); });
    if (ex != null) { side.set(b.id, [r[ex], r[(ex + 1) % n]]); if (doc.siteEdges !== 'kocha') assumed.push(b.id); } else if (hit == null) bad.push(b.id); else side.set(b.id, [r[hit], r[(hit + 1) % n]]);
  }
  return { ids: bs.map(b => b.id), bad, assumed, side, drive: street, lanes };
}
