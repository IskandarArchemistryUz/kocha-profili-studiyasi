/**
 * Albom: navbat holatidagi mavze aksonometriyasi (17.12, kanvasdagi gen/pul.py stage_axo dan).
 * Planometrik koʻrinish 30° burilgan, balandlik 0,85; janubi-gʻarbdan. Navbat oxiridagi holat:
 * oldingi navbatlar — och (oq tom, kulrang devor), shu navbat — toʻq, keyingilari — yerda shtrix izi; bogʻcha — sariq (aksent).
 */
import { n2, INK, G1, G2, G3, ACC } from './uslub';

type XY = [number, number];
export interface AxoBld { r: XY[]; z0: number; h: number; st: number; soc: boolean }
export interface AxoIn { site: XY[][]; blds: AxoBld[]; streets: XY[][] }
export type AxoF = (x: number, y: number, z?: number) => XY;

const A = Math.PI / 6, CA = Math.cos(A), SA = Math.sin(A), K = 0.45, KZ = 0.85;
const dep = (x: number, y: number) => x * SA + y * CA;
const area2 = (r: XY[]) => r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0);
const ccw = (r: XY[]): XY[] => { const q = r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r; return area2(q) < 0 ? [...q].reverse() : q; };
const cen = (r: XY[]): XY => { const q = ccw(r); return [q.reduce((t, p) => t + p[0], 0) / q.length, q.reduce((t, p) => t + p[1], 0) / q.length]; };
const d = (r: XY[], f: (x: number, y: number) => XY) => r.map((p, i) => { const q = f(p[0], p[1]); return (i ? 'L' : 'M') + n2(q[0]) + ' ' + n2(q[1]); }).join('') + 'Z';

const axf = (s: number, ox: number, oy: number): AxoF => (x, y, z = 0) => [ox + (x * CA - y * SA) * s, oy - ((x * SA + y * CA) * K + z * KZ) * s];

/** uchastka toʻrtburchagi (biroz kengroq) — «plita» */
function plateOf(A0: AxoIn): XY[] {
  const pts = A0.site.length ? A0.site.flat() : A0.blds.flatMap(b => b.r);
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
  const m = Math.max(x1 - x0, y1 - y0) * 0.03;
  return [[x0 - m, y0 - m], [x1 + m, y0 - m], [x1 + m, y1 + m], [x0 - m, y1 + m]];
}
/** s = 1 dagi chegaralar (ekran) */
function extent(A0: AxoIn): { x0: number; x1: number; y0: number; y1: number } {
  const f = axf(1, 0, 0), pts = [...plateOf(A0).map(p => f(p[0], p[1], 0)), ...A0.blds.flatMap(b => b.r.map(p => f(p[0], p[1], b.z0 + b.h)))];
  return { x0: Math.min(...pts.map(p => p[0])), x1: Math.max(...pts.map(p => p[0])), y0: Math.min(...pts.map(p => p[1])), y1: Math.max(...pts.map(p => p[1])) };
}
/** bino: koʻrinadigan devorlar (orqadan oldinga) va tom */
function bld(b: AxoBld, f: AxoF, roof: string, ws: string, ww: string, st: string, sw: number): string {
  const p = ccw(b.r), n = p.length, walls: { k: number; s: string }[] = [], z0 = b.z0, z1 = b.z0 + b.h;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % n], nx = y2 - y1, ny = -(x2 - x1);
    if (nx * SA + ny * CA >= 0) continue;
    const west = -nx / (Math.hypot(nx, ny) || 1), a = f(x1, y1, z0), b2 = f(x2, y2, z0), c = f(x2, y2, z1), e = f(x1, y1, z1);
    walls.push({ k: dep((x1 + x2) / 2, (y1 + y2) / 2), s: `<path d="M${n2(a[0])} ${n2(a[1])}L${n2(b2[0])} ${n2(b2[1])}L${n2(c[0])} ${n2(c[1])}L${n2(e[0])} ${n2(e[1])}Z" fill="${west > 0.5 ? ww : ws}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"/>` });
  }
  walls.sort((a, b2) => b2.k - a.k);
  return walls.map(w => w.s).join('') + `<path d="${d(p, (x, y) => f(x, y, z1))}" fill="${roof}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}

export interface AxoOut { svg: string; w: number; h: number; f: AxoF; anchor: XY | null }
/**
 * st-navbat oxiridagi holat, eni W gacha (balandligi maxH gacha). st = Infinity — toʻliq qurilgan (hammasi bir xil och).
 * Chiqish — <g> (0,0 chap-yuqori), oʻlchami va proyeksiya; anchor — shu navbat binolari markaziga eng yaqin bino tomi.
 */
export function stageAxo(A0: AxoIn, st: number, W: number, maxH: number, id: string): AxoOut {
  const ex = extent(A0), s = Math.min(W / Math.max(1, ex.x1 - ex.x0), maxH / Math.max(1, ex.y1 - ex.y0));
  const w = (ex.x1 - ex.x0) * s, h = (ex.y1 - ex.y0) * s, f = axf(s, -ex.x0 * s + (W - w) / 2, -ex.y0 * s), g0 = (x: number, y: number) => f(x, y, 0);
  const plate = plateOf(A0), o: string[] = [];
  o.push(`<defs><clipPath id="${id}c"><path d="${d(plate, g0)}"/></clipPath></defs>`);
  o.push(`<path d="${d(plate, g0)}" fill="#ffffff" stroke="${INK}" stroke-width=".45"/>`);
  if (A0.streets.length) o.push(`<g clip-path="url(#${id}c)">${A0.streets.map(r => `<path d="${d(r, g0)}" fill="#ecece8"/>`).join('')}</g>`);
  for (const r of A0.site) o.push(`<path d="${d(r, g0)}" fill="none" stroke="${G3}" stroke-width=".5" stroke-dasharray="3 2"/>`);
  for (const b of A0.blds) if (b.st > st) o.push(`<path d="${d(b.r, g0)}" fill="none" stroke="${G3}" stroke-width=".55" stroke-dasharray="2 1.4"/>`);
  const order = A0.blds.filter(b => b.st <= st).map(b => ({ b, k: dep(...cen(b.r)) })).sort((a, b) => b.k - a.k);
  for (const { b } of order) {
    if (b.soc) o.push(bld(b, f, ACC, '#f6d27a', '#e2b53e', INK, 0.4));
    else if (b.st === st) o.push(bld(b, f, '#6b6c65', '#4a4b45', '#33342f', INK, 0.4));
    else o.push(bld(b, f, '#ffffff', G1, G2, G3, 0.35));
  }
  // chiqarma nuqtasi: shu navbat (bogʻchadan tashqari) binolari markaziga eng yaqin bino tomi
  const cur = A0.blds.filter(b => b.st === st && !b.soc);
  let anchor: XY | null = null;
  if (cur.length) {
    const cs = cur.map(b => cen(b.r)), mx = cs.reduce((t, p) => t + p[0], 0) / cs.length, my = cs.reduce((t, p) => t + p[1], 0) / cs.length;
    let bi = 0, bd = Infinity; cs.forEach((p, i) => { const dd = Math.hypot(p[0] - mx, p[1] - my); if (dd < bd) { bd = dd; bi = i; } });
    anchor = f(cs[bi][0], cs[bi][1], cur[bi].z0 + cur[bi].h);
  }
  return { svg: o.join(''), w: W, h, f, anchor };
}
