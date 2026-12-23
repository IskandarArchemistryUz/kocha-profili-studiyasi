/**
 * Yer osti avtoturargoh va qimmatbaho daraxt (23.12.2026, egasi: «qimmatbaho tur kesilmaydi, avtoturargoh chegarasi oʻzgaradi, ≤ 15 sm koʻchiriladi»).
 * Kesib ham, koʻchirib ham boʻlmaydigan daraxt (core/treelaw) atrofi garajning ruxsat etilgan konturidan chiqariladi — hisob (core/garagefit) qolgan konturda boradi.
 * Halqa bitta va teshiksiz boʻlishi kerak (reja va hujjat shunday), shuning uchun daraxt atrofi eng yaqin chetgacha ochiladi.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { Garage, Project } from './doc';
import { frame, type XY } from './geo';
import { docCarriage } from './landscape';
import { area, dist, inside, ringD } from './parkgeo';
import { pointIn } from './plan';
import { decide, minDist } from './treelaw';

/** p — daraxt poyasi (mahalliy m), r — garaj devorigacha eng kam masofa */
export interface KeepTree { p: XY; r: number }
/** qoldiq boʻlak shundan ensiz boʻlsa joy sigʻmaydi (yoʻlak va bir qator joy) — qirqimga qoʻshiladi, m (ANDOZA) */
const THIN = 11;

/** Kesish ham, koʻchirish ham mumkin emas: Qizil kitob turi yoki 15 sm dan yoʻgʻon (yoki oʻlchanmagan) qimmatbaho tur */
export function mustKeep(t: { sp?: string; d?: number; c?: number }): boolean {
  if (!t.sp) return false;
  const r = decide({ name: t.sp, dbh: t.d ?? 0, crown: t.c, conflict: 'dog' });
  return r.decision === 'loyiha_ozgaradi' || (r.decision === 'review' && ['qizil_kitob', 'qimmatbaho', 'ziddiyat'].includes(r.law.cls));
}

/** Garaj chetlab oʻtadigan daraxtlar. Bino yoki qatnov qismi ostidagisi kirmaydi: u yerda toʻqnashuv garajniki emas */
export function keepTrees(doc: Project): KeepTree[] {
  const ts = (doc.treeInv ?? []).filter(mustKeep); if (!ts.length) return [];
  const fr = frame(doc.origin), foot = doc.buildings.map(b => b.footprint.map(fr.toLocal)), carr = docCarriage(doc);
  return ts.map(t => ({ p: fr.toLocal(t.at) as XY, r: minDist('bino', t.c ?? 0).m })).filter(({ p }) => !foot.some(f => inside(p, f)) && !carr.some(g => pointIn(p, g)));
}

/** Chegarasi qimmatbaho daraxtga tegib turgan yer osti avtoturargohlari (reyestr garajdan keyin yuklangan loyiha) */
export function garagesHit(doc: Project): Garage[] {
  const gs = doc.garages.filter(g => g.kind === 'yer_osti'), keep = gs.length ? keepTrees(doc) : []; if (!keep.length) return [];
  const fr = frame(doc.origin); return gs.filter(g => { const A = g.ring.map(fr.toLocal); return avoidRings(A, keep)[0] !== A; });
}

interface Box { s0: number; s1: number; t0: number; t1: number }
/**
 * Daraxtlardan xoli konturlar (nomzodlar): yaqin daraxtlar alohida-alohida yoki bitta boʻlib qirqiladi — qaysi biri koʻp joy berishini reja hal qiladi.
 * Daraxt xalaqit bermasa — [A] (oʻsha obyekt), joy qolmasa — [].
 */
export function avoidRings(A: XY[], trees: KeepTree[]): XY[][] {
  const hit = trees.filter(({ p, r }) => inside(p, A) || ringD(p, A) < r - 0.05); if (!hit.length) return [A];
  // oʻqlar — konturning eng uzun qirrasi boʻylab
  let u: XY = [1, 0], L = 0; A.forEach((a, i) => { const b = A[(i + 1) % A.length], l = dist(a, b); if (l > L) { L = l; u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } });
  const S = (p: XY) => p[0] * u[0] + p[1] * u[1], T = (p: XY) => p[1] * u[0] - p[0] * u[1], at = (s: number, t: number): [number, number] => [u[0] * s - u[1] * t, u[1] * s + u[0] * t];
  const poly = (r: XY[]): Polygon => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])];
  const cut = (R: XY[], b: Box): XY[] | null => {
    let m: MultiPolygon; try { m = polygonClipping.difference(poly(R), [[at(b.s0, b.t0), at(b.s1, b.t0), at(b.s1, b.t1), at(b.s0, b.t1), at(b.s0, b.t0)]]); } catch { return null; }
    return m.filter(x => x.length === 1).map(x => x[0].slice(0, -1) as XY[]).sort((x, y) => area(y) - area(x))[0] ?? null;
  };
  const boxes = hit.map(({ p, r }): Box => ({ s0: S(p) - r, s1: S(p) + r, t0: T(p) - r, t1: T(p) + r })), out: XY[][] = [];
  for (const bs of [boxes, merged(boxes)]) {
    let R: XY[] | null = A;
    for (const b of bs) {
      const q: XY[] = R!, ss = q.map(S), ts = q.map(T), s0 = Math.min(...ss) - 1, s1 = Math.max(...ss) + 1, t0 = Math.min(...ts) - 1, t1 = Math.max(...ts) + 1;
      const w: Box = { s0: b.s0 - s0 < THIN ? s0 : b.s0, s1: s1 - b.s1 < THIN ? s1 : b.s1, t0: b.t0 - t0 < THIN ? t0 : b.t0, t1: t1 - b.t1 < THIN ? t1 : b.t1 };
      // toʻrt tomondan qaysi biriga ochilsa kontur eng katta qoladi; qutining oʻzi ham (chetdagi daraxt)
      R = [{ ...b }, { ...w, s0 }, { ...w, s1 }, { ...w, t0 }, { ...w, t1 }].map(x => cut(q, x)).filter((x): x is XY[] => !!x).sort((x, y) => area(y) - area(x))[0] ?? null;
      if (!R) break;
    }
    if (R && !out.some(o => Math.abs(area(o) - area(R!)) < 0.5)) out.push(R);
  }
  return out;
}

/** Oraligʻi THIN dan kam qutilar bittaga birlashadi */
function merged(bs: Box[]): Box[] {
  const out = bs.map(b => ({ ...b }));
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j]; if (Math.max(a.s0, b.s0) - Math.min(a.s1, b.s1) >= THIN || Math.max(a.t0, b.t0) - Math.min(a.t1, b.t1) >= THIN) continue;
      out[i] = { s0: Math.min(a.s0, b.s0), s1: Math.max(a.s1, b.s1), t0: Math.min(a.t0, b.t0), t1: Math.max(a.t1, b.t1) }; out.splice(j, 1); again = true; break;
    }
  }
  return out;
}
