/**
 * Albom: «Hudud va iqlim» sahifasi (22.12, egasi: «hudud, tuman, respublika geometriyasi bir-birining ichiga toʻliq tushsin»).
 * Yuqorida ketma-ket kattalashadigan uchta xarita: davlat → viloyat → tuman (uchastka haqiqiy shakli bilan). Har keyingi xaritaning
 * kadri oldingisida toʻrtburchak bilan koʻrsatiladi. Chegaralar bitta topologiyadan (public/chizmadon/uz-geo.json, OpenStreetMap):
 * tuman viloyatga, viloyat davlatga aynan tushadi.
 * Oʻzbekistondan tashqarida — ikki xarita: davlat qoʻshnilari orasida va davlatning oʻzi (world.json; viloyat chegaralari ulanmagan).
 * Pastki qator — quyosh yoʻli, hudud pasporti va loyihaga xulosa: oʻz kataklaridagi alohida materiallar («la-hudud» varagʻi), shu sahifa uslubida
 * chiziladi (hudBlok). Shuning uchun har biri oldingidek tanlanadi, almashtiriladi, oʻchiriladi, xulosa matni varaqning oʻzida tahrirlanadi.
 */
import { tf, getLang, tr as trG } from '../../i18n';
import { geo, geoLod, world, loadGeo, loadWorld, uzBB, rings, inGeom, bboxOf, bbHit, rName, dName, countryName, sun, hm, autoNote, type Area, type Geom, type LL, type Resolved, type UzGeo } from '../location';
import { INK, MUT, ACC, RULE, G1, G3, G4, PAPER, PW, mpx, n2, num, tx, tw, para, ktable, hit, niceStep, type Box, type TxO } from './uslub';

type XY = [number, number];
/** tuslar: qoʻshni davlat < boshqa viloyat < shu viloyat (davlat xaritasida — hamma viloyat) < tanlangan hudud */
const ABR = '#f7f7f4', NEAR = '#ecece7', LAND = '#dfe0d9', SEL = '#bdc0b4';
/** davlat xaritasidagi qisqa nomlar («Andijon viloyati» → «Andijon») */
const R_SHORT: Record<string, string> = { 'Andijan Region': 'Andijon', 'Namangan Region': 'Namangan', 'Fergana Region': 'Fargʻona', 'Republic of Karakalpakstan': 'Qoraqalpogʻiston', 'Xorazm Region': 'Xorazm', 'Navoiy Region': 'Navoiy', 'Surxondaryo Region': 'Surxondaryo', 'Samarqand Region': 'Samarqand', 'Tashkent Region': 'Toshkent', 'Sirdaryo Region': 'Sirdaryo', 'Jizzakh Region': 'Jizzax', 'Bukhara Region': 'Buxoro', 'Qashqadaryo Region': 'Qashqadaryo' };
const shortN = (s: string): string => s.replace(/\s(tumani|shahri|district|city|район)$/i, '').replace(/^г\.\s*/, '');

/* ---------- oyna: geografik qutidan px ga (mahalliy teng oraliqli proyeksiya, shimol tepada) ---------- */
export interface Win { x: number; y: number; w: number; h: number; N: number; S: number; bb: number[]; P: (p: LL) => XY }
const KY = 110570, kxAt = (lat: number) => 111320 * Math.cos(lat * Math.PI / 180);
export function winFit(x: number, y: number, w: number, h: number, bb: number[], scales: number[], pad = 12): Win {
  const c: LL = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2], kx = kxAt(c[1]), W = (bb[2] - bb[0]) * kx, H = (bb[3] - bb[1]) * KY;
  const N = scales.find(n => W * mpx(n) <= w - 2 * pad && H * mpx(n) <= h - 2 * pad) ?? Math.ceil(Math.max(W / (w - 2 * pad), H / (h - 2 * pad)) * mpx(1) / 1e6) * 1e6, S = mpx(N);
  const P = (p: LL): XY => [x + w / 2 + (p[0] - c[0]) * kx * S, y + h / 2 - (p[1] - c[1]) * KY * S];
  const dx = w / 2 / S / kx, dy = h / 2 / S / KY;
  return { x, y, w, h, N, S, bb: [c[0] - dx, c[1] - dy, c[0] + dx, c[1] + dy], P };
}
/** halqani oyna (va 6 px chet) bilan qirqish — Sazerlend–Xodjmen; qirqim chizigʻi oynadan tashqarida, koʻrinmaydi */
function clipRing(r: XY[], x0: number, y0: number, x1: number, y1: number): XY[] {
  let P = r; if (!P.some(p => p[0] < x0 || p[0] > x1 || p[1] < y0 || p[1] > y1)) return P;
  const side: [(p: XY) => boolean, (a: XY, b: XY) => XY][] = [
    [p => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]], [p => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
    [p => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]], [p => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]]];
  for (const [inn, cut] of side) {
    const o: XY[] = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b2 = P[i], ia = inn(a), ib = inn(b2); if (ia !== ib) o.push(cut(a, b2)); if (ib) o.push(b2); }
    P = o; if (!P.length) break;
  }
  return P;
}
/** yoʻl satri: oynaga qirqiladi, 0,1 px ga yaxlitlanadi, takror nuqtalar tashlanadi — umumiy chegara ikkala tomonda ham bir xil yaxlitlanadi */
export function geoPath(g: Geom, W: Win): string {
  let d = ''; const M = 6;
  for (const poly of rings(g)) for (const r of poly) {
    let px = NaN, py = NaN, n = 0, s = '';
    for (const q of clipRing(r.map(W.P), W.x - M, W.y - M, W.x + W.w + M, W.y + W.h + M)) { const a = Math.round(q[0] * 10) / 10, b = Math.round(q[1] * 10) / 10; if (a === px && b === py) continue; s += `${n++ ? 'L' : 'M'}${a} ${b}`; px = a; py = b; }
    if (n > 2) d += s + 'Z';
  }
  return d;
}
/** yozuv joyi: matn qutisi toʻliq shakl ichida, chetdan eng uzoq nuqta; sigʻmasa — null */
export function labelAt(g: Geom, W: Win, tWd: number, tH: number, busy: Box[] = []): XY | null {
  const inv = (q: XY): LL => [W.bb[0] + (q[0] - W.x) / W.w * (W.bb[2] - W.bb[0]), W.bb[3] - (q[1] - W.y) / W.h * (W.bb[3] - W.bb[1])];
  let best: XY | null = null, bs = 0;
  for (const poly of rings(g)) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of poly[0]) { const q = W.P(p); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    x0 = Math.max(x0, W.x + 3); y0 = Math.max(y0, W.y + 3); x1 = Math.min(x1, W.x + W.w - 3); y1 = Math.min(y1, W.y + W.h - 3);
    if (x1 - x0 < tWd || y1 - y0 < tH) continue;
    const pg: Geom = { type: 'Polygon', coordinates: poly }, edge: XY[] = poly.flatMap(r => r.map(W.P)), nx = 22, ny = 16;
    for (let i = 1; i < nx; i++) for (let j = 1; j < ny; j++) {
      const c: XY = [x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny], b: Box = { x0: c[0] - tWd / 2, y0: c[1] - tH / 2, x1: c[0] + tWd / 2, y1: c[1] + tH / 2 };
      if (b.x0 < W.x + 3 || b.x1 > W.x + W.w - 3 || b.y0 < W.y + 3 || b.y1 > W.y + W.h - 3 || busy.some(z => hit(z, b, 1.5))) continue;
      if (![[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1], [c[0], b.y0], [c[0], b.y1], c].every(q => inGeom(inv(q as XY), pg))) continue;
      let d = Infinity; for (const e of edge) { const ex = Math.max(0, Math.abs(e[0] - c[0]) - tWd / 2), ey = Math.max(0, Math.abs(e[1] - c[1]) - tH / 2); d = Math.min(d, ex * ex + ey * ey); }
      if (d > bs) { bs = d; best = c; }
    }
  }
  return best;
}

export interface HudIn { R: Resolved; /** uchastka halqalari [lon, lat] */ site: LL[][]; ha: number | null }
/** uch ustun — xaritalar va ostidagi boʻlaklar bir xil enda (A3 da varaq toʻrining 4 + 4 + 4 ustuniga tushadi); MH — xaritalar balandligi */
const GAP = 34, W1 = 381, W2 = 365, W3 = PW - W1 - W2 - 2 * GAP, Y0 = 26, MH = 383;
/** xaritalar sahifasining balandligi (px): katagi varaqning yuqori 5 qatori, masshtab boshqa albom sahifalari bilan bir xil */
export const HUD_H = Y0 + MH;
const SC0 = [8e6, 10e6, 12e6], SC1 = [2e5, 2.5e5, 3e5, 4e5, 5e5, 75e4, 1e6, 125e4, 15e5, 2e6, 25e5, 3e6, 4e6, 5e6, 6e6], SC2 = [5e4, 75e3, 1e5, 15e4, 2e5, 25e4, 3e5, 4e5, 5e5, 75e4, 1e6, 15e5, 2e6, 25e5, 3e6];
const SCW = [2e6, 25e5, 3e6, 4e6, 5e6, 6e6, 8e6, 10e6, 125e5, 15e6, 20e6, 25e6, 30e6, 40e6, 50e6, 75e6, 1e8];

/** kerakli maʼlumot yuklanganmi (dangasa): Oʻzbekiston chegaralari, tashqarida — dunyo davlatlari */
export const hudReady = (R: Resolved): boolean => (R.inside ? !!geo() : !!world() && !!R.country);
let failed = false;
/** chegaralarni yuklash: avval Oʻzbekiston; nuqta undan tashqarida boʻlsa — dunyo davlatlari */
export const hudLoad = async (R: Resolved): Promise<void> => { const g = await loadGeo(); failed = !g; if (g && !inGeom(R.p, g.c)) failed = !(await loadWorld()); };
/** chegaralar kelguncha turadigan sahifa (material «maʼlumotsiz» deb oʻchib qolmasin); nuqta dengizda boʻlsa — shu yoziladi */
export const hudWaitPage = (tr: (s: string) => string, R?: Resolved): string => para(0, 28, 372, world() && R && !R.inside && !R.country ? tr(R.cn) : failed ? tr('Hudud xaritasi yuklanmadi. Internet aloqasini tekshirib, sahifani yangilang.') : tr('Hudud xaritasi yuklanmoqda…'), { fs: 15, lh: 21 }).svg;

export function hududPage(H: HudIn, tr: (s: string) => string, uid = 'hd'): string | null {
  const { R } = H; if (!hudReady(R)) return null;
  const o: string[] = [];
  const clip = (W: Win, k: string) => `<clipPath id="${uid}-${k}"><rect x="${W.x}" y="${W.y}" width="${W.w}" height="${W.h}"/></clipPath>`;
  const path = (g: Geom, W: Win, fill: string, st = 'none', sw = 0) => `<path d="${geoPath(g, W)}" fill="${fill}" fill-rule="evenodd"${st === 'none' ? '' : ` stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"`}/>`;
  const head = (W: Win, name: string) => tx(W.x, 12, name, { fs: 11, w: 600 }) + tx(W.x + W.w, 12, `M 1:${num(W.N)}`, { fs: 9.5, c: MUT, a: 'end' });
  const dot = (q: XY, r = 3.4) => `<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="${r}" fill="${ACC}" stroke="${INK}" stroke-width=".8"/>`;
  const paper = (W: Win) => `<rect x="${W.x}" y="${W.y}" width="${W.w}" height="${W.h}" fill="${PAPER}"/>`;
  const frameR = (W: Win) => `<rect x="${W.x}" y="${W.y}" width="${W.w}" height="${W.h}" fill="none" stroke="${INK}" stroke-width=".8"/>`;
  /** keyingi xarita kadri shu xaritada (px) */
  const cadre = (A: Win, B: Win): Box => { const a = A.P([B.bb[0], B.bb[3]]), b = A.P([B.bb[2], B.bb[1]]); return { x0: a[0], y0: a[1], x1: b[0], y1: b[1] }; };
  /** kadr toʻrtburchagi va uning burchaklaridan oyna chetigacha chiziqlar (xarita ustida och, oynalar orasida — toʻliq) */
  const zoom = (A: Win, B: Win) => {
    const k = cadre(A, B), xe = A.x + A.w, f = (xe - k.x1) / Math.max(1, B.x - k.x1), yt = k.y0 + (B.y - k.y0) * f, yb = k.y1 + (B.y + B.h - k.y1) * f;
    o.push(`<path d="M${xe} ${n2(yt)}L${B.x} ${B.y}M${xe} ${n2(yb)}L${B.x} ${B.y + B.h}" stroke="${INK}" stroke-width=".6" fill="none"/>`);
    return `<path d="M${n2(k.x1)} ${n2(k.y0)}L${xe} ${n2(yt)}M${n2(k.x1)} ${n2(k.y1)}L${xe} ${n2(yb)}" stroke="${INK}" stroke-width=".6" stroke-opacity=".3" fill="none"/>`
      + `<rect x="${n2(k.x0)}" y="${n2(k.y0)}" width="${n2(k.x1 - k.x0)}" height="${n2(k.y1 - k.y0)}" fill="none" stroke="${INK}" stroke-width=".9"/>`;
  };
  /** masshtab chizgʻichi (oynaning pastki chap burchagida) */
  const bar = (W: Win) => {
    const st = niceStep(W.w * 0.22 / W.S / 1000, 1) * 1000, bw = st * W.S, x = W.x + 10, y = W.y + W.h - 9, l = tf(tr('${d} km'), { d: num(st / 1000, st < 1000 ? 1 : 0) });
    return { svg: `<rect x="${x - 5}" y="${y - 15}" width="${n2(bw + 10)}" height="19" fill="${PAPER}" fill-opacity=".86"/><path d="M${x} ${y - 3}V${y}H${n2(x + bw)}V${y - 3}" fill="none" stroke="${INK}" stroke-width=".9"/>` + tx(x + bw / 2, y - 5, l, { fs: 8.5, c: INK, a: 'middle', halo: true }), box: { x0: x - 4, y0: y - 16, x1: x + bw + 6, y1: y + 6 } as Box };
  };
  const wOf = (s: string, fs: number) => tw(s, fs) * (/[\u0400-\u04ff]/.test(s) ? 1.02 : 0.92);
  const boxAt = (c: XY, s: string, fs: number): Box => ({ x0: c[0] - wOf(s, fs) / 2, y0: c[1] - fs * 0.6, x1: c[0] + wOf(s, fs) / 2, y1: c[1] + fs * 0.6 });
  /** nomni shakl ichiga yozish; sigʻmasa — false */
  const put = (out: string[], g: Geom, W: Win, s: string, fs: number, busy: Box[], t: TxO = {}): boolean => {
    const c = labelAt(g, W, wOf(s, fs), fs, busy); if (!c) return false;
    out.push(tx(c[0], c[1] + fs * 0.35, s, { fs, c: MUT, a: 'middle', ...t })); busy.push(boxAt(c, s, fs)); return true;
  };
  /** nomni chiqarma bilan yozish: shakl ichiga sigʻmagan muhim birlik; chegara chiziqlari kam joy tanlanadi */
  const callout = (out: string[], W: Win, at: XY, s: string, fs: number, busy: Box[], lines: Geom[], w = 500) => {
    const wd = wOf(s, fs) + 6, h = fs + 4, L: XY[] = lines.flatMap(g => rings(g).flat(2).map(W.P)).filter(q => Math.abs(q[0] - at[0]) < 170 && Math.abs(q[1] - at[1]) < 130);
    let best: { b: Box; v: number } | null = null;
    for (const r of [16, 24, 34, 46, 60, 78, 98]) for (let k = 0; k < 24; k++) {
      const ux = Math.cos(k * Math.PI / 12), uy = Math.sin(k * Math.PI / 12), x = at[0] + ux * r - (ux < -0.3 ? wd : ux > 0.3 ? 0 : wd / 2), y = at[1] + uy * r - (uy < -0.3 ? h : uy > 0.3 ? 0 : h / 2), b = { x0: x, y0: y, x1: x + wd, y1: y + h };
      const v = r * 0.35 + (x < W.x + 5 || x + wd > W.x + W.w - 5 || y < W.y + 5 || y + h > W.y + W.h - 5 ? 1e3 : 0) + busy.filter(z => hit(z, b, 2)).length * 60 + Math.min(24, L.filter(q => q[0] > b.x0 && q[0] < b.x1 && q[1] > b.y0 && q[1] < b.y1).length * 3);
      if (!best || v < best.v) best = { b, v };
    }
    const b = best!.b, q: XY = [Math.max(b.x0, Math.min(at[0], b.x1)), Math.max(b.y0, Math.min(at[1], b.y1))]; busy.push(b);
    out.push(`<line x1="${n2(at[0])}" y1="${n2(at[1])}" x2="${n2(q[0])}" y2="${n2(q[1])}" stroke="${INK}" stroke-width=".6"/>`, tx(b.x0 + 3, b.y0 + fs, s, { fs, w, halo: true }));
  };
  /** tuman nomi xaritada qisqa; shu viloyatda shahar va tuman bir xil atalsa — toʻliq («Samarqand tumani») */
  const nameIn = (g: UzGeo) => { const N = new Map<string, number>(), k = (d: Area) => `${d.r}|${shortN(tr(dName(d.n)))}`; for (const d of g.d) N.set(k(d), (N.get(k(d)) ?? 0) + 1); return (d: Area) => (N.get(k(d))! > 1 || shortN(dName(d.n)) === 'Toshkent' ? tr(dName(d.n)) : shortN(tr(dName(d.n)))); };
  let wins: Win[] = [];

  if (R.inside) {
    const rn = R.reg?.n, dn = R.dis?.n;
    const A = winFit(0, Y0, W1, MH, uzBB(), SC0, 3), B = winFit(W1 + GAP, Y0, W2, MH, R.reg?.bb ?? uzBB(), SC1, 12), C = winFit(W1 + W2 + 2 * GAP, Y0, W3, MH, R.dis?.bb ?? R.reg?.bb ?? uzBB(), SC2, 16);
    wins = [A, B, C];
    o.push(`<defs>${clip(A, 'a')}${clip(B, 'b')}${clip(C, 'c')}</defs>`);
    /** qoʻshni davlatlar — uchala xaritada bir xil asos */
    const abroad = (W: Win, g: UzGeo) => g.n.filter(a => bbHit(a.bb!, W.bb)).map(a => path(a.g, W, ABR, G3, 0.5)).join('');
    const abroadNames = (out: string[], W: Win, g: UzGeo, busy: Box[]) => { for (const a of g.n) if (bbHit(a.bb!, W.bb)) put(out, a.g, W, countryName(a.n, getLang()), 9.5, busy, { c: G4, it: true }); };
    const win = (k: string, art: string[]) => o.push(`<g clip-path="url(#${uid}-${k})">${art.join('')}</g>`);

    /* 1 — davlat */
    {
      const g = geoLod(0.3 / A.S)!, s = [paper(A), abroad(A, g)], busy: Box[] = [bar(A).box, cadre(A, B)];
      for (const r of g.r) s.push(path(r.g, A, r.n === rn ? SEL : LAND, '#fff', 0.9));
      s.push(path(g.c, A, 'none', INK, 0.9), zoom(A, B));
      for (const r of g.r) if (R_SHORT[r.n]) put(s, r.g, A, tr(R_SHORT[r.n]), 8.5, busy, { c: INK });
      abroadNames(s, A, g, busy);
      s.push(dot(A.P(R.p), 2.8), bar(A).svg);
      o.push(head(A, tr('Oʻzbekiston Respublikasi'))); win('a', s);
    }
    /** oynadagi tuman va shaharlar, viloyat hamda davlat chegaralari */
    const units = (W: Win, g: UzGeo, own: (d: Area) => boolean, D: Area | undefined) => [paper(W), abroad(W, g), ...g.d.filter(d => bbHit(d.bb!, W.bb)).map(d => path(d.g, W, d === D ? SEL : own(d) ? LAND : NEAR, '#fff', 0.9)),
      ...g.r.filter(r => bbHit(r.bb!, W.bb)).map(r => path(r.g, W, 'none', G4, 0.8)), path(g.c, W, 'none', INK, 1.1), ...(D ? [path(D.g, W, 'none', INK, 1.1)] : [])];
    /* 2 — viloyat */
    if (rn) {
      const g = geoLod(0.3 / B.S)!, rg = g.r.find(r => r.n === rn)!, D = g.d.find(d => d.n === dn && d.r === rn), s = units(B, g, d => d.r === rn, D), pq = B.P(R.p), busy: Box[] = [bar(B).box, cadre(B, C)];
      if (D) s.push(zoom(B, C));
      // viloyat ichidagi boshqa viloyat (Toshkent shahri) — bitta nom
      const enc = g.r.filter(r => r !== rg && r.bb![0] >= rg.bb![0] && r.bb![1] >= rg.bb![1] && r.bb![2] <= rg.bb![2] && r.bb![3] <= rg.bb![3]);
      for (const r of enc) if (!put(s, r.g, B, tr(rName(r.n)), 8.5, [bar(B).box], { c: INK, w: 500 })) callout(s, B, B.P([(r.bb![0] + r.bb![2]) / 2, (r.bb![1] + r.bb![3]) / 2]), tr(rName(r.n)), 8.5, busy, [rg.g]);
      const nm = nameIn(g); for (const d of g.d) if (d.r === rg.n && d !== D) put(s, d.g, B, nm(d), 7.5, busy, { c: INK });
      for (const r of g.r) if (r !== rg && !enc.includes(r) && bbHit(r.bb!, B.bb)) put(s, r.g, B, tr(rName(r.n)), 8.5, busy);
      abroadNames(s, B, g, busy);
      s.push(dot(pq, 2.8), bar(B).svg);
      o.push(head(B, tr(rName(rg.n)))); win('b', s);
    }
    /* 3 — tuman */
    if (dn) {
      const g = geoLod(0.3 / C.S)!, D = g.d.find(d => d.n === dn && d.r === rn)!, s = units(C, g, d => d.r === D.r, D), busy: Box[] = [bar(C).box, { x0: C.x + C.w - 34, y0: C.y, x1: C.x + C.w, y1: C.y + 40 }], q = C.P(R.p);
      const sp = H.site.map(r => r.map(C.P)), sb = sp[0]?.length ? sp[0].reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]) : null;
      const big = !!sb && Math.max(sb[2] - sb[0], sb[3] - sb[1]) >= 5, at: XY = big ? [(sb![0] + sb![2]) / 2, (sb![1] + sb![3]) / 2] : q;
      s.push(big ? `<path d="${sp.map(r => r.map((p, i) => `${i ? 'L' : 'M'}${n2(p[0])} ${n2(p[1])}`).join('') + 'Z').join('')}" fill="${ACC}" stroke="${INK}" stroke-width=".7" fill-rule="evenodd"/>` : dot(q));
      busy.push(big ? { x0: sb![0], y0: sb![1], x1: sb![2], y1: sb![3] } : { x0: q[0] - 5, y0: q[1] - 5, x1: q[0] + 5, y1: q[1] + 5 });
      callout(s, C, at, H.ha ? tf(tr('Uchastka, ${a} ga'), { a: num(H.ha, 1) }) : tr('Uchastka'), 10, busy, [D.g], 600);
      put(s, D.g, C, tr(dName(D.n)), 10, busy, { c: INK, w: 500 });
      const nm = nameIn(g); for (const d of g.d) if (d !== D && bbHit(d.bb!, C.bb)) put(s, d.g, C, nm(d), 8.5, busy, { c: d.r === D.r ? INK : MUT });
      abroadNames(s, C, g, busy);
      s.push(bar(C).svg);
      o.push(head(C, tr(dName(D.n)))); win('c', s);
    }
  } else {
    /* Oʻzbekistondan tashqarida: davlat qoʻshnilari orasida → davlatning oʻzi */
    const c = R.country!, bb = c.bb ?? bboxOf(c.g), W2x = 560, k = 1.5, cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
    const A = winFit(0, Y0, W2x, MH, [cx - (bb[2] - bb[0]) * k, Math.max(-80, cy - (bb[3] - bb[1]) * k), cx + (bb[2] - bb[0]) * k, Math.min(82, cy + (bb[3] - bb[1]) * k)], SCW, 0), B = winFit(W2x + GAP, Y0, PW - W2x - GAP, MH, bb, SCW, 14);
    wins = [A, B]; o.push(`<defs>${clip(A, 'a')}${clip(B, 'b')}</defs>`);
    [A, B].forEach((W, i) => {
      const s = [paper(W)], q = W.P(R.p), busy: Box[] = [bar(W).box, { x0: W.x + W.w - 34, y0: W.y, x1: W.x + W.w, y1: W.y + 40 }, { x0: q[0] - 6, y0: q[1] - 6, x1: q[0] + 6, y1: q[1] + 6 }], vis = world()!.filter(a => a.n !== c.n && bbHit(a.bb!, W.bb));
      for (const a of vis) s.push(path(a.g, W, NEAR, '#fff', 0.9));
      s.push(path(c.g, W, i ? LAND : SEL, INK, 1)); if (!i) { s.push(zoom(A, B)); put(s, c.g, W, countryName(c.n, getLang()), 10, busy, { c: INK, w: 600 }); }
      for (const a of vis) put(s, a.g, W, countryName(a.n, getLang()), 8.5, busy);
      s.push(dot(q)); if (i) callout(s, B, q, tr('Uchastka'), 10, busy, [c.g], 600); s.push(bar(W).svg);
      o.push(head(W, i ? countryName(c.n, getLang()) : tr('Qoʻshni davlatlar')), `<g clip-path="url(#${uid}-${i ? 'b' : 'a'})">${s.join('')}</g>`);
    });
  }
  for (const W of wins) o.push(frameR(W));
  // shimol belgisi — oxirgi oynaning oʻng-yuqori burchagida
  { const W = wins[wins.length - 1], x = W.x + W.w - 16, y = W.y + 11; o.push(`<path d="M${x} ${y}L${x + 4} ${y + 13}L${x} ${y + 10}L${x - 4} ${y + 13}Z" fill="${INK}"/>`, tx(x, y + 22, tr('Sh'), { fs: 7.5, w: 600, a: 'middle', halo: true })); }

  if (R.inside) o.push(tx(PW, HUD_H + 13, tr('Chegaralar: OpenStreetMap, 2026-yil dekabr'), { fs: 8.5, c: MUT, a: 'end' }));
  return o.join('');
}

/* ---------- pastki qator: quyosh yoʻli, hudud pasporti, loyihaga xulosa ---------- */
type Tr = (s: string) => string;
/** boʻlak sarlavhasi va ostidagi chiziq (ktable bilan bir xil) */
const bosh = (w: number, s: string) => tx(0, 11, s, { fs: 11, w: 600 }) + `<line x1="0" y1="17" x2="${n2(w)}" y2="17" stroke="${INK}" stroke-width=".8"/>`;

function quyoshB(R: Resolved, w: number, title: string, tr: Tr): string {
  const cr = Math.max(34, Math.min(80, (w - 218) / 2)), cx = cr + 14, cy = 32 + cr, q = (alt: number, az: number): XY => { const r = cr * (90 - alt) / 90, a = az * Math.PI / 180; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
  const o = [tx(0, 11, title, { fs: 11, w: 600 }), `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(cr)}" fill="${G1}"/>`];
  for (const a of [0, 30, 60]) o.push(`<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(cr * (90 - a) / 90)}" fill="none" stroke="${a ? '#d3d4cc' : G3}" stroke-width=".6"/>`, a ? tx(cx + 2, cy - cr * (90 - a) / 90 + 8, `${a}°`, { fs: 7, c: G4 }) : '');
  o.push(`<path d="M${n2(cx - cr)} ${n2(cy)}H${n2(cx + cr)}M${n2(cx)} ${n2(cy - cr)}V${n2(cy + cr)}" stroke="#d3d4cc" stroke-width=".6"/>`);
  for (const [s, x, y, a] of [['Sh', cx, cy - cr - 4, 'middle'], ['J', cx, cy + cr + 10, 'middle'], ['Shq', cx + cr + 4, cy + 3, 'start'], ['Gʻ', cx - cr - 4, cy + 3, 'end']] as const) o.push(tx(x, y, tr(s), { fs: 8.5, c: MUT, a }));
  const D3: [number, string, string][] = [[R.sd, ` stroke="${INK}" stroke-width="1.8"`, R.south ? '22-dekabr' : '22-iyun'], [0, ` stroke="${G4}" stroke-width="1.2"`, '21-mart, 23-sentabr'], [-R.sd, ` stroke="${INK}" stroke-width="1.2" stroke-dasharray="4 2.6"`, R.south ? '22-iyun' : '22-dekabr']];
  const TX = 2 * cr + 44, cB = w, cA = cB - 82, y1 = 17;
  o.push(tx(cA, 11, tr('balandlik'), { fs: 9.5, c: MUT, a: 'end' }), tx(cB, 11, tr('kun uzunligi'), { fs: 9.5, c: MUT, a: 'end' }), `<line x1="${n2(TX)}" y1="${y1}" x2="${n2(cB)}" y2="${y1}" stroke="${INK}" stroke-width=".8"/>`);
  D3.forEach(([dec, st, nm], i) => {
    let d = '', on = false;
    for (let h = -180; h <= 180; h += 4) { const s = sun(R.lat, dec, h); if (s.alt < 0) { on = false; continue; } const p = q(s.alt, s.az); d += `${on ? 'L' : 'M'}${n2(p[0])} ${n2(p[1])}`; on = true; }
    o.push(`<path d="${d}" fill="none"${st} stroke-linejoin="round"/>`);
    const noon = sun(R.lat, dec, 0); if (noon.alt > 0) { const p = q(noon.alt, noon.az); o.push(`<circle cx="${n2(p[0])}" cy="${n2(p[1])}" r="2.2" fill="${PAPER}" stroke="${INK}" stroke-width=".9"/>`); }
    // qator boshidagi chiziq — diagrammadagi yoʻlning oʻzi (jadval ayni paytda belgilar izohi)
    const y = y1 + 28 + i * 46, alt = i === 0 ? R.sumAlt : i === 1 ? R.eqAlt : R.winAlt;
    o.push(`<line x1="${n2(TX)}" y1="${y - 14}" x2="${n2(TX + 26)}" y2="${y - 14}"${st}/>`, para(TX, y - 9.5, cA - TX - 32, tr(nm), { fs: 9.5, lh: 11 }).svg, tx(cA, y, `${num(alt, 1)}°`, { fs: 11, w: 600, a: 'end' }), tx(cB, y, i === 1 ? tf(tr('${h} soat'), { h: 12 }) : hm(i === 0 ? R.sumLen : R.winLen, (k, v) => tf(tr(k), v)), { fs: 10, a: 'end' }));
    o.push(`<line x1="${n2(TX)}" y1="${y + 17}" x2="${n2(cB)}" y2="${y + 17}" stroke="${RULE}" stroke-width=".7"/>`);
  });
  o.push(para(TX, y1 + 148, cB - TX, tr('Balandlik — tush paytida, ufqdan. Hisob hududning geografik kengligi boʻyicha.'), { fs: 9, lh: 12.5, c: MUT }).svg);
  return o.join('');
}
function pasportB(R: Resolved, w: number, title: string, tr: Tr): string {
  const rows: [string, string, string][] = [];
  if (!R.inside) rows.push([tr('Davlat'), '', tr(R.cn)]);   // dunyo xaritasi hali kelmagan — «—», dengizda — «Okean / maʼlumot yoʻq»
  if (R.reg) rows.push([tr('Viloyat'), '', tr(rName(R.reg.n))]);
  if (R.dis) rows.push([tr('Tuman yoki shahar'), '', tr(dName(R.dis.n))]);
  if (R.dis && R.dArea) rows.push([/shahri$/.test(dName(R.dis.n)) ? tr('Shahar maydoni') : tr('Tuman maydoni'), '', tf(tr('${a} km²'), { a: num(R.dArea, R.dArea < 100 ? 1 : 0) })]);
  rows.push([tr('Kenglik'), '', `${Math.abs(R.lat).toFixed(4)}° ${R.lat >= 0 ? 'N' : 'S'}`], [tr('Uzunlik'), '', `${Math.abs(R.lon).toFixed(4)}° ${R.lon >= 0 ? 'E' : 'W'}`]);
  return ktable(0, 0, w, title, rows, { fs: 10.5, heads: ['', ''] }).svg;
}
/** matn: 11,5 px; katakka sigʻmasa (uzun qoʻlda yozilgan xulosa) — sigʻguncha maydalanadi */
function xulosaB(R: Resolved, w: number, h: number, title: string, text: string | null | undefined, tr: Tr): string {
  const t = text ?? autoNote(R, (k, v) => tf(tr(k), v)), own = text != null, free = h - 26 - (own ? 14 : 0);
  let fs = 11.5, P = para(0, 26, w, t, { fs, lh: fs * 1.48 }); while (P.h > free && fs > 7) { fs -= 0.5; P = para(0, 26, w, t, { fs, lh: fs * 1.48 }); }
  return bosh(w, title) + P.svg + (own ? tx(0, Math.min(h - 2, 26 + P.h + 13), tr('qoʻlda tahrirlangan'), { fs: 8.5, c: MUT }) : '');
}
/** «Hudud va iqlim» varagʻida sahifaning oʻrni: 1 px — necha mm (k) va sahifa chap chetining x i (mm); album.ts beradi */
export interface HudK { k: number; x: number }
/** xaritalar sahifasi shu katakda (mm) qanday turadi — materials.ts fitMap «contain» bilan bir xil hisob */
export const hudK = (r: { x: number; w: number; h: number }): HudK => { const k = Math.min(r.w / (PW + 30), r.h / (HUD_H + 24)); return { k, x: r.x + (r.w - (PW + 30) * k) / 2 + 6 * k }; };
const USTUN: Record<string, [number, number]> = { sunpath: [0, W1], passport: [W1 + GAP, W2], note: [W1 + W2 + 2 * GAP, W3] };
/** pastki qatordagi material (mm, SVG boʻlagi) — shu sahifa uslubida; boshqa material (kun uzunligi va h.k.) boʻlsa — null */
export function hudBlok(el: { kind?: string; title: string; text?: string | null; scale?: number }, r: { y: number; h: number }, H: HudK, R: Resolved, tr: Tr = trG): string | null {
  const U = USTUN[el.kind ?? '']; if (!U) return null;
  const s = el.scale || 1, w = U[1] / s, t = tr(el.title);   // «Matn va chiziq oʻlchami»: yozuv yiriklashadi, ustun eni oʻzgarmaydi
  const svg = el.kind === 'sunpath' ? quyoshB(R, w, t, tr) : el.kind === 'passport' ? pasportB(R, w, t, tr) : xulosaB(R, w, r.h / H.k / s, t, el.text, tr);
  return `<g font-family="Archivo, Arial, sans-serif" transform="translate(${n2(H.x + U[0] * H.k)} ${n2(r.y)}) scale(${(H.k * s).toFixed(5)})">${svg}</g>`;
}
