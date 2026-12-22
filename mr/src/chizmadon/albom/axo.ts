/**
 * Albom: navbat holatidagi mavze aksonometriyasi (17.12, kanvasdagi gen/pul.py stage_axo dan).
 * Planometrik koʻrinish 30° burilgan, balandlik 0,85; janubi-gʻarbdan. Navbat oxiridagi holat:
 * oldingi navbatlar — och (oq tom, kulrang devor), shu navbat — toʻq, keyingilari — yerda shtrix izi; bogʻcha — sariq (aksent).
 */
import { n2, INK, G1, G2, G3, ACC } from './uslub';

type XY = [number, number];
export interface AxoBld { r: XY[]; z0: number; h: number; st: number; soc: boolean; /** qavatlar soni (qavat chiziqlari va yorliqlar uchun) */ fl?: number; res?: boolean; /** loyiha bino id si (xizmat radiusi natijasi bilan bogʻlash) */ id?: string }
export interface AxoIn { site: XY[][]; blds: AxoBld[]; streets: XY[][]; /** parsellar (bogʻcha — sariq tus) */ parcels?: { use: string; r: XY[] }[]; /** hovli daraxtlari va maysalari (Lab landshafti keshda boʻlsa) */ trees?: XY[]; green?: XY[][]; /** kerakli bino hajmi (sxema) — shtrix sim karkas */ ghost?: { r: XY[]; h: number } }
export type AxoF = (x: number, y: number, z?: number) => XY;

const A = Math.PI / 6, CA = Math.cos(A), SA = Math.sin(A), K = 0.45, KZ = 0.85;
const dep = (x: number, y: number) => x * SA + y * CA;
const area2 = (r: XY[]) => r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0);
const ccw = (r: XY[]): XY[] => { const q = r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r; return area2(q) < 0 ? [...q].reverse() : q; };
const cen = (r: XY[]): XY => { const q = ccw(r); return [q.reduce((t, p) => t + p[0], 0) / q.length, q.reduce((t, p) => t + p[1], 0) / q.length]; };
const d = (r: XY[], f: (x: number, y: number) => XY) => r.map((p, i) => { const q = f(p[0], p[1]); return (i ? 'L' : 'M') + n2(q[0]) + ' ' + n2(q[1]); }).join('') + 'Z';

const axf = (s: number, ox: number, oy: number): AxoF => (x, y, z = 0) => [ox + (x * CA - y * SA) * s, oy - ((x * SA + y * CA) * K + z * KZ) * s];

/**
 * Asos («plita»): uchastkaning oʻz chegarasi. 22.12 (egasi: «katta masshtabdagi obyektlarda deyarli bir narsani ilgʻab boʻlmayapti») —
 * oldin uni oʻrab turgan toʻrtburchak edi, notoʻgʻri shaklli uchastkada model kadrning yarmini ham egallamasdi. Uchastkasiz — binolar atrofi.
 */
function plateOf(A0: AxoIn): XY[][] {
  if (A0.site.length) return A0.site;
  const pts = A0.blds.flatMap(b => b.r);
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
  const m = Math.max(x1 - x0, y1 - y0) * 0.03;
  return [[[x0 - m, y0 - m], [x1 + m, y0 - m], [x1 + m, y1 + m], [x0 - m, y1 + m]]];
}
/** s = 1 dagi chegaralar (ekran) */
function extent(A0: AxoIn): { x0: number; x1: number; y0: number; y1: number } {
  const f = axf(1, 0, 0), pts = [...plateOf(A0).flat().map(p => f(p[0], p[1], 0)), ...A0.blds.flatMap(b => b.r.map(p => f(p[0], p[1], b.z0 + b.h))), ...(A0.ghost ? A0.ghost.r.map(p => f(p[0], p[1], A0.ghost!.h)) : [])];
  return { x0: Math.min(...pts.map(p => p[0])), x1: Math.max(...pts.map(p => p[0])), y0: Math.min(...pts.map(p => p[1])), y1: Math.max(...pts.map(p => p[1])) };
}
/** bino: koʻrinadigan devorlar (orqadan oldinga) va tom */
function bld(b: AxoBld, f: AxoF, roof: string, ws: string, ww: string, st: string, sw: number, lines?: string): string {
  const p = ccw(b.r), n = p.length, walls: { k: number; s: string }[] = [], z0 = b.z0, z1 = b.z0 + b.h, nf = lines && b.fl && b.fl > 1 ? b.fl : 0, every = nf > 24 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % n], nx = y2 - y1, ny = -(x2 - x1);
    if (nx * SA + ny * CA >= 0) continue;
    const west = -nx / (Math.hypot(nx, ny) || 1), a = f(x1, y1, z0), b2 = f(x2, y2, z0), c = f(x2, y2, z1), e = f(x1, y1, z1);
    let fls = '';
    for (let k = every; k < nf; k += every) { const z = z0 + (b.h * k) / nf, u = f(x1, y1, z), v = f(x2, y2, z); fls += `M${n2(u[0])} ${n2(u[1])}L${n2(v[0])} ${n2(v[1])}`; }
    walls.push({ k: dep((x1 + x2) / 2, (y1 + y2) / 2), s: `<path d="M${n2(a[0])} ${n2(a[1])}L${n2(b2[0])} ${n2(b2[1])}L${n2(c[0])} ${n2(c[1])}L${n2(e[0])} ${n2(e[1])}Z" fill="${west > 0.5 ? ww : ws}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"/>` + (fls ? `<path d="${fls}" stroke="${lines}" stroke-width=".3" fill="none"/>` : '') });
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
  const plate = plateOf(A0), pd = plate.map(r => d(r, g0)).join(''), o: string[] = [];
  o.push(`<defs><clipPath id="${id}c"><path d="${pd}" clip-rule="evenodd"/></clipPath></defs>`);
  o.push(`<path d="${pd}" fill="#ffffff" fill-rule="evenodd" stroke="${INK}" stroke-width=".45" stroke-linejoin="round"/>`);
  if (A0.streets.length) o.push(`<g clip-path="url(#${id}c)">${A0.streets.map(r => `<path d="${d(r, g0)}" fill="#ecece8"/>`).join('')}</g>`);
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

export interface SiteAxo { svg: string; w: number; h: number; f: AxoF; /** har bino tomining markazi (ekran) va proyeksiyadagi chegarasi */ roof: XY[]; box: { x0: number; y0: number; x1: number; y1: number }[]; /** asos chegarasi (ekran, yopiq) — yorliq ustiga tushmasin */ edge: XY[]; /** sxema hajmining eng baland tom burchagi (ekran) */ ghostTop?: XY }
/**
 * Butun mavze aksonometriyasi («Koʻrsatkichlar» sahifasi): oq binolar qavat chiziqlari bilan, hovli maysasi va daraxtlari,
 * koʻchalar, bogʻcha va uning parseli sariq (aksent — faqat shu). Eni W, balandligi maxH gacha.
 */
export function siteAxo(A0: AxoIn, W: number, maxH: number, id: string): SiteAxo {
  const ex = extent(A0), s = Math.min(W / Math.max(1, ex.x1 - ex.x0), maxH / Math.max(1, ex.y1 - ex.y0));
  const w = (ex.x1 - ex.x0) * s, h = (ex.y1 - ex.y0) * s, f = axf(s, -ex.x0 * s + (W - w) / 2, -ex.y0 * s), g0 = (x: number, y: number) => f(x, y, 0);
  const plate = plateOf(A0), pd = plate.map(r => d(r, g0)).join(''), o: string[] = [];
  o.push(`<defs><clipPath id="${id}c"><path d="${pd}" clip-rule="evenodd"/></clipPath></defs>`);
  o.push(`<path d="${pd}" fill="#ffffff" fill-rule="evenodd" stroke="${INK}" stroke-width=".45" stroke-linejoin="round"/>`);
  const inner: string[] = [];
  for (const r of A0.green ?? []) inner.push(`<path d="${d(r, g0)}" fill="#eef1e7"/>`);
  for (const r of A0.streets) inner.push(`<path d="${d(r, g0)}" fill="#ecece8"/>`);
  for (const q of A0.parcels ?? []) if (q.use === 'mtm') inner.push(`<path d="${d(q.r, g0)}" fill="#fbf0d2" stroke="${ACC}" stroke-width=".6" stroke-dasharray="3 2"/>`);
  const tr0 = Math.max(0.9, 2.2 * s);
  for (const t of A0.trees ?? []) { const q = g0(t[0], t[1]); inner.push(`<ellipse cx="${n2(q[0])}" cy="${n2(q[1])}" rx="${n2(tr0)}" ry="${n2(tr0 * 0.62)}" fill="#c9d2bd"/>`); }
  o.push(`<g clip-path="url(#${id}c)">${inner.join('')}</g>`);
  const order = A0.blds.map((b, i) => ({ b, i, k: dep(...cen(b.r)) })).sort((a, b) => b.k - a.k);
  for (const { b } of order) o.push(b.soc ? bld(b, f, ACC, '#f6d27a', '#e2b53e', INK, 0.4) : bld(b, f, '#ffffff', '#f6f6f3', '#e8e8e3', '#8a8b84', 0.35, '#c4c5be'));
  const roof = A0.blds.map(b => { const c = cen(b.r); return f(c[0], c[1], b.z0 + b.h); });
  const box = A0.blds.map(b => { const ps = [...b.r.map(p => f(p[0], p[1], b.z0)), ...b.r.map(p => f(p[0], p[1], b.z0 + b.h))]; return { x0: Math.min(...ps.map(p => p[0])), y0: Math.min(...ps.map(p => p[1])), x1: Math.max(...ps.map(p => p[0])), y1: Math.max(...ps.map(p => p[1])) }; });
  let ghostTop: XY | undefined;
  if (A0.ghost) {
    const G = A0.ghost, n = G.r.length, lo = G.r.map(p => f(p[0], p[1], 0)), hi = G.r.map(p => f(p[0], p[1], G.h)), seg = (a: XY, b: XY) => `M${n2(a[0])} ${n2(a[1])}L${n2(b[0])} ${n2(b[1])}`;
    let dd = ''; for (let i = 0; i < n; i++) dd += seg(lo[i], lo[(i + 1) % n]) + seg(hi[i], hi[(i + 1) % n]) + seg(lo[i], hi[i]);
    o.push(`<path d="${dd}" fill="none" stroke="${INK}" stroke-width=".6" stroke-dasharray="3 2"/>`);
    ghostTop = hi.reduce((a, b) => (b[1] < a[1] ? b : a));
  }
  const edge = plate[0].map(p => g0(p[0], p[1])); if (edge.length) edge.push(edge[0]);
  return { svg: o.join(''), w: W, h, f, roof, box, edge, ...(ghostTop ? { ghostTop } : {}) };
}
