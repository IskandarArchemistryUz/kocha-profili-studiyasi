/** Tutash seksiyalar (orasi < 0,5 m) — bitta bino. Panelda ham, hisobda ham shu qoida (core/spacing bilan bir xil) */
import { ringGap, type XY } from '../../core/snapbld';
const chet = (r: XY[]) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of r) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; };
/** Berilgan binolarga zanjir boʻlib tutashgan barcha seksiyalar (oʻzlari ham) */
export function zanjir<B extends { id: string; ring: XY[] }>(hamma: B[], ids: Iterable<string>): B[] {
  const bb = new Map(hamma.map(b => [b.id, chet(b.ring)])), tan = new Set(ids), nav = hamma.filter(b => tan.has(b.id));
  while (nav.length) { const x = nav.pop()!, p = bb.get(x.id)!; for (const y of hamma) { if (tan.has(y.id)) continue; const q = bb.get(y.id)!; if (p[0] > q[2] + 0.5 || p[2] < q[0] - 0.5 || p[1] > q[3] + 0.5 || p[3] < q[1] - 0.5 || ringGap(x.ring, y.ring) >= 0.5) continue; tan.add(y.id); nav.push(y); } }
  return hamma.filter(b => tan.has(b.id));
}
