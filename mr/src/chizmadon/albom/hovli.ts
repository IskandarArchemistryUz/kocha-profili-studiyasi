/**
 * Albom (TIA): «Hovli landshafti» sahifasi (17.12, albom kanvasidagi 7-sahifa uslubida, renderlarsiz).
 * Bitta hovli — Lab obodonlashtirish hisobidan (core/landscape): maydoncha turlari eng koʻp, kvartali katta hovli. Oʻngda hovli rejasi
 * (burilgan: kesim chizigʻi gorizontal, kesim yoʻnalishi shimol–janubga yaqin) va aynan shu oʻqdagi kesim — Bogʻshunos kesimi uslubida:
 * iliq tuproq, yuza turi tasmasi, ingichka yer chizigʻi, orqadagi xira binolar va daraxtlar, siluetlar (Koʻchasoz ua.json), tush paytidagi
 * yoz va qish quyoshi nuri, pastda yuza tasmasi, oʻlcham zanjiri va soya uzunligi. Chapda xulosa, hovli va mavze jadvallari, kalit reja,
 * meʼyor izohlari (86-band yashil hudud, 89-band 4-jadval maydonchalar). Daraxt balandligi, odamlar va jihozlar — shartli.
 */
import { tf } from '../../i18n';
import { projNorm } from '../../core/projnorm';
import type { Project } from '../../core/doc';
import { frame } from '../../core/geo';
import { bLevels } from '../../core/levels';
import { computePlan, pointIn } from '../../core/plan';
import type { Yard, PlayKind } from '../../core/landscape';
import type { KitPart } from '../../core/playkit';
import { INK, MUT, ACC, TUSH, G1, G3, G4, PW, PH, mpx, n2, num, tx, tw, para, ktable, fnotes, mix } from './uslub';
import { rejaBurchagi, burgich } from './burchak';
import { uaSil, uaDefs } from './kesimks';

type XY = [number, number];
type SK = 'bino' | 'trotuar' | 'yolak' | 'yongin' | 'maysa' | PlayKind | 'kocha' | 'boshqa' | 'tashqi';
export interface HvRule { id: string; status: string; value?: number; limit?: string }
export interface HvIn {
  doc: Project; yards: Yard[];
  D: { greenShareTotal: number; playGot: number; playNeed: number; yardTrees: number };
  rules: HvRule[];
}

/** yuza ranglari (reja va kesim tasmasi) — och, bitta iliq-kulrang oila; maysa — och yashil */
const SC: Record<SK, string> = { bino: '#ffffff', trotuar: '#e8e7e1', yolak: '#f5f4f0', yongin: '#dcdad2', maysa: '#d8e2cb', bolalar: '#eee0bf', kattalar: '#ebe3d3', sport: '#dde3da', xojalik: '#e2e1da', tajriba: '#e6dfc8', kocha: '#d6d6d0', boshqa: '#ecece7', tashqi: '#f3f3f0' };
/** kesim tasmasi va oʻlcham zanjiri — toʻqroq */
const SB: Record<SK, string> = { bino: '#7c7d76', trotuar: '#c3c2ba', yolak: '#d6d4cc', yongin: '#aeaca4', maysa: '#a9bf93', bolalar: '#dcc286', kattalar: '#d2c5a8', sport: '#a9b6a5', xojalik: '#bdbcb3', tajriba: '#cdbf95', kocha: '#9a9b94', boshqa: '#d9d9d3', tashqi: '#e6e6e1' };
/** oʻlcham zanjiridagi qisqa nom */
const SN: Record<SK, string> = { bino: 'Bino', trotuar: 'Trotuar', yolak: 'Yoʻlak', yongin: 'Yongʻin yoʻlagi', maysa: 'Maysa', bolalar: 'Bolalar', kattalar: 'Kattalar', sport: 'Sport', xojalik: 'Xoʻjalik', tajriba: 'Tajriba', kocha: 'Koʻcha', boshqa: '', tashqi: '' };
/** maydoncha nomi (rejada va jadvalda) */
const PN: Record<PlayKind, string> = { bolalar: 'Bolalar maydonchasi', kattalar: 'Kattalar maydonchasi', sport: 'Sport maydonchasi', xojalik: 'Xoʻjalik maydonchasi', tajriba: 'Oʻquv-tajriba uchastkasi' };
const KIT: Record<KitPart['c'], string> = { qum: '#e8d6a6', jihoz: '#b9b4a8', yogoch: '#c8b796', oq: '#ffffff', chiziq: '#ffffff', gul: '#e3c9bf', ekin: '#c9d8b4' };
const TG = ['#a9bb98', '#b9c8aa', '#9bb08a', '#c4d0b6'], TB = ['#dfe6d8', '#e6ebe0', '#d9e1d1'];
const TREES = ['T_bulut', 'T_bulut2', 'T_doirali', 'T_tuxum'];
const UK = 1.78 / 165;   // Koʻchasoz odam siluetlari: 165 birlik = 1,78 m
const SCALES = [200, 250, 300, 400, 500, 600, 750, 1000, 1250, 1500, 2000];

const dot = (a: XY, b: XY): number => a[0] * b[0] + a[1] * b[1];
const inMP = (p: XY, mp: XY[][][]): boolean => mp.some(poly => poly.length > 0 && pointIn(p, poly));
const bbox = (pts: XY[]): [number, number, number, number] => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
};
const hash = (v: number): number => { const s = Math.sin(v * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** eng toʻliq hovli: maydoncha turlari koʻp, kvartali katta (maktab, MTM va stilobat tomi emas) */
export function pickYard(yards: Yard[]): Yard | null {
  const c = yards.filter(y => !y.social && !y.z && y.play.length);
  if (!c.length) return null;
  const sc = (y: Yard) => new Set(y.play.map(p => p.kind)).size * 1e5 + y.areas.block + y.trees.length * 10;
  return c.reduce((a, b) => (sc(b) > sc(a) ? b : a));
}

export function hovliPage(H: HvIn, tr: (s: string) => string, uid = 'hv'): string | null {
  const { doc, yards, D } = H;
  const y = pickYard(yards); if (!y) return null;
  const plan = computePlan(doc), B = plan.blocks[y.block]?.rings[0];
  if (!B || B.length < 3) return null;
  const fr = frame(doc.origin), L = (r: [number, number][]) => r.map(p => fr.toLocal(p) as XY);
  const blds = doc.buildings.filter(b => b.floors > 0 && b.footprint.length >= 3).map(b => {
    const r = L(b.footprint as [number, number][]), lv = bLevels(doc.settings, b);
    return { id: b.id, r, bb: bbox(r), top: lv.top, z0: lv.z0, fl: b.floors, lvs: Array.from({ length: b.floors + 1 }, (_, f) => lv.at(f)) };
  });

  /* ---------- kesim yoʻnalishi va joyi ---------- */
  // yoʻnalish — kvartalning eng uzun tomoni yoki unga perpendikulyar, qaysi biri shimol–janubga yaqin; u shimolga qaraydi (rejada shimol oʻngda)
  let e: XY = [1, 0], el = 0;
  for (let i = 0; i < B.length; i++) { const a = B[i], b = B[(i + 1) % B.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > el) { el = l; e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } }
  const e2: XY = [-e[1], e[0]];
  let u: XY = Math.abs(e[1]) >= Math.abs(e2[1]) ? e : e2;
  if (u[1] < -1e-9 || (Math.abs(u[1]) <= 1e-9 && u[0] < 0)) u = [-u[0], -u[1]];
  const w: XY = [-u[1], u[0]];   // rejada tepaga; kesim shu tomonga qarab koʻriladi
  const pu = B.map(p => dot(p, u)), pv = B.map(p => dot(p, w));
  const a0 = Math.min(...pu), a1 = Math.max(...pu), b0 = Math.min(...pv), b1 = Math.max(...pv), span = b1 - b0;
  const at = (s: number, t: number): XY => [u[0] * s + w[0] * t, u[1] * s + w[1] * t];
  // joyi — koʻproq maydoncha turini kesib oʻtadigan, janubiy uchida bino turgan (hovliga soya tushishi koʻrinadi), daraxtlar yonidan, oʻrtaga yaqin chiziq
  const hitB = (s0: number, s1: number, tt: number) => { for (let s = s0; s <= s1; s += 1) { const p = at(s, tt); if (blds.some(b => pointIn(p, [b.r]))) return true; } return false; };
  let t = (b0 + b1) / 2, best = -Infinity;
  for (let tt = b0 + 0.12 * span; tt <= b1 - 0.12 * span + 1e-6; tt += Math.max(0.5, span / 120)) {
    const kinds = new Set<string>(); let len = 0;
    for (let s = a0; s <= a1; s += 0.5) { const p = at(s, tt), q = y.play.find(z => pointIn(p, [z.ring])); if (q) { kinds.add(q.kind); len += 0.5; } }
    const tn = y.trees.filter(p => Math.abs(dot(p, w) - tt) < 4).length;
    const sc = kinds.size * 1000 + len + tn * 3 - (Math.abs(tt - (b0 + b1) / 2) / Math.max(1, span)) * 40 + (hitB(a0, a0 + 20, tt) ? 800 : 0) + (hitB(a1 - 20, a1, tt) ? 200 : 0);
    if (sc > best) { best = sc; t = tt; }
  }
  // kesim uzunligi: kvartal + 8 m koʻcha; juda katta kvartalda (> 150 m) — maydonchalar atrofidagi 150 m
  const MG = 8, LMAX = 150;
  let sA = a0 - MG, sB = a1 + MG;
  if (sB - sA > LMAX + 2 * MG) {
    const ps: number[] = []; for (let s = a0; s <= a1; s += 1) if (y.play.some(z => pointIn(at(s, t), [z.ring]))) ps.push(s);
    const sc = ps.length ? (Math.min(...ps) + Math.max(...ps)) / 2 : (a0 + a1) / 2;
    sA = Math.max(a0 - MG, sc - LMAX / 2); sB = sA + LMAX; if (sB > a1 + MG) { sB = a1 + MG; sA = sB - LMAX; }
  }
  // masshtab: kesim va reja bir enda; koʻcha hoshiyasi sal (≤ 8 %) sigʻmasa qisqartiriladi — M 1:500 oʻrniga 1:600 ga tushib ketmasin
  const X0 = 0, LW = 270, PX = 300, WR = PW - PX;
  const N = SCALES.find(n => (sB - sA) * 0.92 * mpx(n) <= WR) ?? Math.ceil((sB - sA) * mpx(1) / WR / 500) * 500, S = mpx(N), ort = (sB - sA - WR / S) / 2;
  if (ort > 0) { sA += ort; sB -= ort; }
  const Ls = sB - sA;

  /* ---------- profil: har 0,25 m da yuza turi ---------- */
  const yb = yards.map(q => { const r = plan.blocks[q.block]?.rings[0]; return r ? bbox(r) : null; });
  const corr = plan.corridors;
  const blocksR = plan.blocks.map(b => b.rings);
  const kindAt = (p: XY): { k: SK; bid?: string } => {
    for (const b of blds) if (p[0] >= b.bb[0] && p[0] <= b.bb[2] && p[1] >= b.bb[1] && p[1] <= b.bb[3] && pointIn(p, [b.r])) return { k: 'bino', bid: b.id };
    for (let i = 0; i < yards.length; i++) {
      const q = yards[i], bb = yb[i]; if (!bb || p[0] < bb[0] || p[0] > bb[2] || p[1] < bb[1] || p[1] > bb[3]) continue;
      const pl = q.play.find(z => pointIn(p, [z.ring])); if (pl) return { k: pl.kind };
      if (q.fire && inMP(p, q.fire.lane)) return { k: 'yongin' };
      if (inMP(p, q.paths)) return { k: 'yolak' };
      if (inMP(p, q.paving)) return { k: 'trotuar' };
      if (inMP(p, q.green)) return { k: 'maysa' };
    }
    if (corr.some(poly => poly.length > 0 && pointIn(p, poly))) return { k: 'kocha' };
    if (blocksR.some(r => r.length > 0 && pointIn(p, r))) return { k: 'boshqa' };
    return { k: 'tashqi' };
  };
  const ST = 0.25, runs: { a: number; b: number; k: SK; bid?: string }[] = [];
  for (let s = sA; s < sB - 1e-6; s += ST) {
    const q = kindAt(at(s + ST / 2, t)), r = runs[runs.length - 1];
    if (r && r.k === q.k && r.bid === q.bid) r.b = s + ST; else runs.push({ a: s, b: s + ST, k: q.k, bid: q.bid });
  }
  const bOf = (id?: string) => blds.find(b => b.id === id);

  /* ---------- quyosh (tush payti): yoz va qish balandligi, janubdagi binoning soyasi ---------- */
  const lat = doc.origin[1], altS = Math.min(89.5, 90 - lat + 23.44), altW = Math.max(1, 90 - lat - 23.44), cosT = u[1];
  const tanR = (a: number) => Math.tan((a * Math.PI) / 180);
  const mid = (sA + sB) / 2, south = runs.filter(r => r.k === 'bino' && r.b <= mid + 1e-6).pop();
  const sb = south ? bOf(south.bid) : undefined, sun = cosT >= 0.5 && !!sb;
  const Hs0 = sb ? sb.top : 0, sf = south ? south.b : 0;
  const shS = Hs0 / tanR(altS), shW = Hs0 / tanR(altW);   // haqiqiy soya uzunligi (shimolga), m
  const reachS = sf + shS / Math.max(0.5, cosT), reachW = sf + shW / Math.max(0.5, cosT);   // kesim chizigʻi boʻylab

  /* ---------- joylashuv ---------- */
  // kesim balandligi — chiziqdagi binolardan (orqadagi balandroqlari uzilish belgisi bilan)
  const HT = Math.max(0, ...runs.filter(r => r.k === 'bino').map(r => bOf(r.bid)?.top ?? 0));
  // tik: reja (PY dan) + kesim sarlavhasi 22 + 14 + ABV + kesim balandligi Zt·S + yer ostidagi tasma, zanjir, soya BEL
  const BEL = 64, ABV = 16, PY = 24, FIX = PY + 22 + 14 + ABV + BEL;
  let Zt = Math.max(11.5, Math.min(HT + 1.5, 34));
  const roomZ = (PH - FIX - 190) / S; if (Zt > roomZ) Zt = Math.max(11.5, roomZ);
  const hv = Math.max(10, Math.min((PH - FIX - Zt * S) / 2 / S, span / 2 + 14));
  // reja oynasi: kesim chizigʻi va maydonchalar oʻrtasida (kvartal chetidan 14 m dan oshmaydi), chiziq oynada qoladi
  const pvs = y.play.flatMap(z => z.ring.filter(p => dot(p, u) > sA && dot(p, u) < sB).map(p => dot(p, w)));
  let vc = (Math.min(t, ...pvs) + Math.max(t, ...pvs)) / 2;
  vc = Math.max(b0 - 14 + hv, Math.min(b1 + 14 - hv, vc));
  vc = Math.max(t - hv + 6, Math.min(t + hv - 6, vc));
  const Hp = 2 * hv * S, Wp = Ls * S, PX0 = PX + (WR - Wp) / 2, oyc = PY + Hp / 2 - (t - vc) * S;
  const P = (p: XY): XY => [PX0 + (dot(p, u) - sA) * S, oyc - (dot(p, w) - t) * S];
  const vis = (r: XY[]) => { const q = bbox(r.map(P)); return q[2] >= PX0 && q[0] <= PX0 + Wp && q[3] >= PY && q[1] <= PY + Hp; };
  const rd = (r: XY[]) => 'M' + r.map(p => { const v = P(p); return `${n2(v[0])} ${n2(v[1])}`; }).join('L') + 'Z';
  const mpd = (mp: XY[][][]) => mp.filter(poly => poly.length && vis(poly[0])).map(poly => poly.map(rd).join('')).join('');
  const o: string[] = [];
  let fn = 0; const notesL: [number, string][] = [];

  /* ---------- oʻng tepa: hovli rejasi ---------- */
  o.push(tx(PX0, 11, tf(tr('Hovli rejasi, M 1:${n}'), { n: N }), { fs: 11, w: 600 }));
  const rot = Math.round((Math.atan2(u[0], u[1]) * 180) / Math.PI);
  o.push(tx(PX0 + tw(tf(tr('Hovli rejasi, M 1:${n}'), { n: N }), 11, 600) + 12, 11, tr('Reja burilgan: reja va kesim bir oʻqda turadi.'), { fs: 9.5, c: MUT }));
  {
    // masshtab chizgʻichi (0–10–20 m) va shimol yoʻnalishi
    const xr = PX0 + Wp, s10 = 10 * S;
    o.push(`<path d="M${n2(xr - 2 * s10)} 10H${n2(xr)}M${n2(xr - 2 * s10)} 7V10M${n2(xr - s10)} 7V10M${n2(xr)} 7V10" fill="none" stroke="${INK}" stroke-width=".7"/><rect x="${n2(xr - 2 * s10)}" y="9" width="${n2(s10)}" height="1.6" fill="${INK}"/>`,
      tx(xr - 2 * s10, 4, '0', { fs: 7.5, c: MUT, a: 'middle' }), tx(xr - s10, 4, '10', { fs: 7.5, c: MUT, a: 'middle' }), tx(xr, 4, `20 ${tr('m')}`, { fs: 7.5, c: MUT, a: 'end' }));
    const nx = xr - 2 * s10 - 30, ny = 8, dx = u[1], dy = -dot([0, 1], w), dl = Math.hypot(dx, dy) || 1, ex = (dx / dl) * 9, ey = (dy / dl) * 9;
    o.push(`<path d="M${n2(nx - ex)} ${n2(ny - ey)}L${n2(nx + ex)} ${n2(ny + ey)}" stroke="${INK}" stroke-width=".8"/><path d="M${n2(nx + ex)} ${n2(ny + ey)}l${n2(-ex * 0.45 - ey * 0.3)} ${n2(-ey * 0.45 + ex * 0.3)}M${n2(nx + ex)} ${n2(ny + ey)}l${n2(-ex * 0.45 + ey * 0.3)} ${n2(-ey * 0.45 - ex * 0.3)}" fill="none" stroke="${INK}" stroke-width=".8"/>`,
      tx(nx - 14, 11, tr('shimol'), { fs: 8.5, c: MUT, a: 'end' }));
    void rot;
  }
  {
    const g: string[] = [`<defs><clipPath id="${uid}-pc"><rect x="${n2(PX0)}" y="${n2(PY)}" width="${n2(Wp)}" height="${n2(Hp)}"/></clipPath>`
      + `<pattern id="${uid}-fl" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(${45 - rot})"><rect width="4" height="4" fill="${SC.yongin}"/><line x1="0" y1="0" x2="0" y2="4" stroke="#c6c4bb" stroke-width="1"/></pattern></defs>`,
      `<g clip-path="url(#${uid}-pc)"><rect x="${n2(PX0)}" y="${n2(PY)}" width="${n2(Wp)}" height="${n2(Hp)}" fill="${G1}"/>`];
    for (const poly of corr) if (poly.length && vis(poly[0])) g.push(`<path d="${poly.map(rd).join('')}" fill="${SC.kocha}" fill-rule="evenodd"/>`);
    for (const r of blocksR) if (r.length && vis(r[0])) g.push(`<path d="${r.map(rd).join('')}" fill="${SC.boshqa}" fill-rule="evenodd"/>`);
    // qoʻshni hovlilar — xira
    for (const q of yards) {
      if (q === y) continue;
      const gp = mpd(q.green), pv2 = mpd(q.paving), pa = mpd(q.paths);
      if (pv2) g.push(`<path d="${pv2}" fill="${mix(SC.trotuar, '#ffffff', 0.4)}" fill-rule="evenodd"/>`);
      if (gp) g.push(`<path d="${gp}" fill="${mix(SC.maysa, '#ffffff', 0.45)}" fill-rule="evenodd"/>`);
      if (pa) g.push(`<path d="${pa}" fill="#f8f8f6" fill-rule="evenodd"/>`);
      for (const z of q.play) if (vis(z.ring)) g.push(`<path d="${rd(z.ring)}" fill="${mix(SC[z.kind], '#ffffff', 0.45)}" stroke="#d6d4cd" stroke-width=".5"/>`);
    }
    // tanlangan hovli
    { const d = mpd(y.paving); if (d) g.push(`<path d="${d}" fill="${SC.trotuar}" fill-rule="evenodd"/>`); }
    { const d = mpd(y.green); if (d) g.push(`<path d="${d}" fill="${SC.maysa}" fill-rule="evenodd"/>`); }
    if (y.fire) { const d = mpd(y.fire.lane); if (d) g.push(`<path d="${d}" fill="url(#${uid}-fl)" fill-rule="evenodd" stroke="#b9b7ae" stroke-width=".5" stroke-dasharray="3 2"/>`); }
    { const d = mpd(y.paths); if (d) g.push(`<path d="${d}" fill="${SC.yolak}" stroke="#d4d2ca" stroke-width=".5" fill-rule="evenodd"/>`); }
    for (const z of y.play) {
      if (!vis(z.ring)) continue;
      g.push(`<path d="${rd(z.ring)}" fill="${SC[z.kind]}" stroke="#9d998f" stroke-width=".6"/>`);
      for (const k of z.kit ?? []) {
        if (k.f && k.f.length >= 3) g.push(`<path d="${rd(k.f)}" fill="${KIT[k.c]}" stroke="${k.c === 'oq' ? '#c9c6bd' : '#9d998f'}" stroke-width=".4"/>`);
        if (k.l && k.l.length >= 2) g.push(`<path d="M${k.l.map(p => P(p).map(n2).join(' ')).join('L')}" fill="none" stroke="${k.c === 'chiziq' ? '#ffffff' : '#8f8b81'}" stroke-width="${k.c === 'chiziq' ? 1 : 0.6}"/>`);
      }
    }
    // daraxtlar: soyasi, toji, markazi (toj Ø 5,6 m — shartli)
    const R = 2.8 * S, sx = 0.6 * S, sy = 0.6 * S;
    const trs = yards.flatMap(q => q.trees.map(p => ({ p: P(p), own: q === y }))).filter(q => q.p[0] > PX0 - R && q.p[0] < PX0 + Wp + R && q.p[1] > PY - R && q.p[1] < PY + Hp + R);
    g.push(trs.map(q => `<circle cx="${n2(q.p[0] + sx)}" cy="${n2(q.p[1] + sy)}" r="${n2(R)}" fill="#000" fill-opacity="${q.own ? 0.07 : 0.03}"/>`).join(''));
    g.push(trs.map((q, i) => `<circle cx="${n2(q.p[0])}" cy="${n2(q.p[1])}" r="${n2(R)}" fill="${q.own ? TG[i % 4] : TB[i % 3]}" fill-opacity=".92" stroke="${q.own ? '#7f9570' : '#c2ccb9'}" stroke-width=".5"/>`).join(''));
    g.push(trs.filter(q => q.own).map(q => `<circle cx="${n2(q.p[0])}" cy="${n2(q.p[1])}" r=".9" fill="#5f7352"/>`).join(''));
    // binolar va qavatlar
    for (const b of blds) {
      if (!vis(b.r)) continue;
      g.push(`<path d="${rd(b.r)}" fill="#ffffff" stroke="${INK}" stroke-width=".8"/>`);
    }
    // podyezdlar
    for (const en of y.entries ?? []) {
      if (en.kind !== 'podyezd') continue;
      const p = P(en.p), dd = P([en.p[0] - en.d[0], en.p[1] - en.d[1]]), vx = dd[0] - p[0], vy = dd[1] - p[1], vl = Math.hypot(vx, vy) || 1, ax = (vx / vl) * 4.5, ay = (vy / vl) * 4.5;
      g.push(`<path d="M${n2(p[0] + ax)} ${n2(p[1] + ay)}L${n2(p[0] - ay * 0.7)} ${n2(p[1] + ax * 0.7)}L${n2(p[0] + ay * 0.7)} ${n2(p[1] - ax * 0.7)}Z" fill="${INK}"/>`);
    }
    g.push('</g>');
    // qavatlar soni — binoning koʻrinadigan qismi oʻrtasida
    for (const b of blds) {
      const q = bbox(b.r.map(P)), x0 = Math.max(q[0], PX0 + 2), x1 = Math.min(q[2], PX0 + Wp - 2), y0 = Math.max(q[1], PY + 2), y1 = Math.min(q[3], PY + Hp - 2);
      const lb = tf(tr('${n} qavat'), { n: b.fl });
      if (x1 - x0 < tw(lb, 8) + 6 || y1 - y0 < 12) continue;
      let cy = (y0 + y1) / 2 + 3; if (Math.abs(cy - 3 - oyc) < 9) cy = y1 - y0 > 40 ? (cy < oyc + 3 ? oyc - 8 : oyc + 15) : cy;   // kesim chizigʻi ustiga tushmasin
      const cx = (x0 + x1) / 2, cp = [(cx - PX0) / S + sA, t - (cy - 3 - oyc) / S] as const;
      if (!pointIn(at(cp[0], cp[1]), [b.r])) continue;
      g.push(tx(cx, cy, lb, { fs: 8, c: MUT, a: 'middle' }));
    }
    // maydonchalar nomi va maydoni — maydoncha ustida (sigʻmasa yozilmaydi; jadvalda bor)
    for (const z of y.play) {
      if (!vis(z.ring)) continue;
      const q = bbox(z.ring.map(P)), x0 = Math.max(q[0], PX0), x1 = Math.min(q[2], PX0 + Wp), y0 = Math.max(q[1], PY), y1 = Math.min(q[3], PY + Hp);
      const nm = tr(z.comb ? 'Bolalar va kattalar maydonchasi' : PN[z.kind]), ar = `${num(z.area)} m²`;
      const cx = (x0 + x1) / 2; let cy = (y0 + y1) / 2;
      if (Math.abs(cy - oyc) < 14) cy = oyc - y0 > y1 - oyc ? Math.max(y0 + 12, oyc - 14) : Math.min(y1 - 12, oyc + 16);   // kesim chizigʻi ustiga tushmasin
      if (x1 - x0 >= tw(nm, 8.5, 600) + 8 && y1 - y0 >= 26) g.push(tx(cx, cy - 2, nm, { fs: 8.5, w: 600, a: 'middle', halo: true }), tx(cx, cy + 9, ar, { fs: 8.5, a: 'middle', halo: true }));
      else if (x1 - x0 >= tw(ar, 8.5) + 6 && y1 - y0 >= 12) g.push(tx(cx, cy + 3, ar, { fs: 8.5, a: 'middle', halo: true }));
    }
    // kesim chizigʻi: uchlarida harf va qarash yoʻnalishi (tepaga)
    const ly = oyc;
    g.push(`<path d="M${n2(PX0 - 6)} ${n2(ly)}H${n2(PX0 + Wp + 6)}" stroke="${INK}" stroke-width=".9" stroke-dasharray="10 3 2 3"/>`);
    for (const xx of [PX0 - 6, PX0 + Wp + 6]) g.push(`<path d="M${n2(xx)} ${n2(ly)}V${n2(ly - 9)}" stroke="${INK}" stroke-width="1.4"/><path d="M${n2(xx - 3)} ${n2(ly - 6)}L${n2(xx)} ${n2(ly - 10)}L${n2(xx + 3)} ${n2(ly - 6)}" fill="none" stroke="${INK}" stroke-width="1"/>`
      + tx(xx, ly + 12, 'A', { fs: 10, w: 600, a: 'middle' }));
    o.push(g.join(''));
  }

  /* ---------- oʻng past: kesim A–A ---------- */
  const SY = PY + Hp + 22, gy = SY + 14 + ABV + Zt * S;
  const XS = (s: number) => PX0 + (s - sA) * S, YS = (z: number) => gy - z * S;
  {
    const view = Math.abs(w[0]) > Math.abs(w[1]) ? (w[0] > 0 ? 'Sharqqa qarab.' : 'Gʻarbga qarab.') : (w[1] > 0 ? 'Shimolga qarab.' : 'Janubga qarab.');
    const ttl = tf(tr('Kesim A–A, M 1:${n}'), { n: N });
    let sub = tr(view);
    if (sun) {
      sub += ' ' + tf(tr('Tush payti janubdagi bino soyasi yozda ${a} m, qishda ${b} m.'), { a: num(shS), b: num(shW) });
      const shade = [...new Set(runs.filter(r => (r.k === 'bolalar' || r.k === 'kattalar' || r.k === 'sport' || r.k === 'xojalik') && r.a < reachW && r.b > sf).map(r => r.k as PlayKind))];
      const pn = (k: PlayKind) => tr(y.play.some(z => z.kind === k && z.comb) ? 'Bolalar va kattalar maydonchasi' : PN[k]).toLocaleLowerCase();
      if (shade.length) sub += ' ' + tf(tr('Qishda soyada: ${l}.'), { l: shade.map(pn).join(', ') });
    }
    o.push(tx(PX0, SY, ttl, { fs: 11, w: 600 }));
    const sp = para(PX0 + tw(ttl, 11, 600) + 12, SY - 10, Math.max(200, Wp - tw(ttl, 11, 600) - 12), sub, { fs: 9.5, c: MUT, lh: 12.5 });
    o.push(sp.svg);
  }
  {
    const g: string[] = [], used = new Set<string>();
    const top = SY + 14, xa = XS(sA), xb = XS(sB);
    const sil = (nm: string, x: number, yb2: number, k: number, flip = false, fill = '#4a4846', op = 1) => {
      const a = uaSil(nm); if (!a) return ''; used.add(nm);
      return `<use href="#${uid}-${nm}" transform="translate(${n2(x)} ${n2(yb2)}) scale(${(flip ? -k : k).toFixed(4)} ${k.toFixed(4)})" fill="${fill}"${op < 1 ? ` fill-opacity="${op}"` : ''}/>`;
    };
    const tree = (x: number, hm: number, i: number, fill: string, back: boolean) => {
      const nm = TREES[i % TREES.length], a = uaSil(nm);
      if (a) return sil(nm, x, gy, (hm * S) / a.h, i % 2 === 1, fill, back ? 1 : 0.95);
      const r = hm * S * 0.3;
      return `<path d="M${n2(x)} ${n2(gy)}V${n2(gy - hm * S * 0.45)}" stroke="${back ? '#cfd5c8' : G4}" stroke-width="${n2(Math.max(0.8, 0.2 * S))}"/><ellipse cx="${n2(x)}" cy="${n2(gy - hm * S + r)}" rx="${n2(r * 1.1)}" ry="${n2(r)}" fill="${fill}"/>`;
    };
    const capTop = (x0: number, x1: number, z: number, cut: boolean) => {
      const yt = YS(z); if (!cut) return `M${n2(x0)} ${n2(yt)}H${n2(x1)}`;
      const n = Math.max(2, Math.round((x1 - x0) / 10)), st = (x1 - x0) / n; let d = `M${n2(x0)} ${n2(yt)}`;
      for (let i = 0; i < n; i++) d += `L${n2(x0 + st * (i + 0.5))} ${n2(yt + (i % 2 ? 3 : -3))}`;
      return d + `L${n2(x1)} ${n2(yt)}`;
    };
    const Zc = Zt - 0.6;
    // orqadagi binolar (kesim tekisligidan nariroqda, 60 m gacha) — xira fasad
    const onLine = new Set(runs.filter(r => r.k === 'bino').map(r => r.bid));
    const back = blds.filter(b => !onLine.has(b.id)).map(b => { const vs = b.r.map(p => dot(p, w) - t), ss = b.r.map(p => dot(p, u)); return { b, v: Math.min(...vs), vmax: Math.max(...vs), s0: Math.max(sA, Math.min(...ss)), s1: Math.min(sB, Math.max(...ss)) }; })
      .filter(q => q.vmax > 0 && q.v < 60 && q.s1 - q.s0 > 0.5).sort((p, q) => q.v - p.v);
    for (const q of back) {
      const H2 = q.b.top, cut = H2 > Zc, zt = Math.min(H2, Zc), x0 = XS(q.s0), x1 = XS(q.s1), f = Math.min(0.75, 0.35 + q.v / 120);
      g.push(`<path d="M${n2(x0)} ${n2(gy)}V${n2(YS(zt))}${capTop(x0, x1, zt, cut).replace(/^M[^L]*/, '')}V${n2(gy)}Z" fill="${mix('#e9e9e4', '#ffffff', f)}" stroke="${mix('#bdbdb6', '#ffffff', f)}" stroke-width=".6"/>`);
      const fl = q.b.lvs.slice(1, -1).filter(z => z < zt - 0.3).map(z => `M${n2(x0)} ${n2(YS(z))}H${n2(x1)}`).join('');
      if (fl) g.push(`<path d="${fl}" stroke="${mix('#d4d4ce', '#ffffff', f)}" stroke-width=".5"/>`);
    }
    // orqadagi daraxtlar (8–45 m) — xira; old qatordagilar (−2…8 m) — toʻliq
    const allT = yards.flatMap(q => q.trees).map(p => ({ s: dot(p, u), v: dot(p, w) - t })).filter(q => q.s > sA + 1 && q.s < sB - 1);
    allT.filter(q => q.v > 8 && q.v <= 45).sort((p, q) => q.v - p.v).forEach((q, i) => g.push(tree(XS(q.s), 7 + hash(q.s * 3.1 + q.v) * 4, i, TB[i % 3], true)));
    // kesimdagi binolar
    const bl: string[] = [];
    for (const r of runs.filter(q => q.k === 'bino')) {
      const b = bOf(r.bid); if (!b) continue;
      const cut = b.top > Zc, zt = Math.min(b.top, Zc), x0 = XS(r.a), x1 = XS(r.b);
      bl.push(`<path d="M${n2(x0)} ${n2(gy)}V${n2(YS(zt))}${capTop(x0, x1, zt, cut).replace(/^M[^L]*/, '')}V${n2(gy)}Z" fill="#f7f7f4" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>`);
      const fl = b.lvs.slice(1, -1).filter(z => z < zt - 0.3).map(z => `M${n2(x0)} ${n2(YS(z))}H${n2(x1)}`).join('');
      if (fl) bl.push(`<path d="${fl}" stroke="${G3}" stroke-width=".5"/>`);
      const lb = tf(tr('${n} qavat'), { n: b.fl }), hz = `+${num(b.top, 1)}`, inside = x1 - x0 >= tw(lb, 8.5, 600) + 8;
      const lx = inside ? (x0 + x1) / 2 : x1 + 4, la = inside ? 'middle' : 'start';
      bl.push(tx(lx, YS(zt) + (cut ? 16 : 12), lb, { fs: 8.5, w: 600, a: la, halo: !inside }), tx(lx, YS(zt) + (cut ? 27 : 23), hz, { fs: 8, c: MUT, a: la, halo: !inside }));
    }
    // old daraxtlar
    const front = allT.filter(q => q.v >= -2 && q.v <= 8).sort((p, q) => q.v - p.v);
    const tf2: string[] = front.map((q, i) => tree(XS(q.s), 7.5 + hash(q.s * 1.7 + q.v) * 3, i + 1, q.v > 3 ? mix(TG[i % 4], '#ffffff', 0.35) : TG[i % 4], false));
    // jihozlar, chiroqlar, odamlar
    const eq: string[] = [], st = G4, lw2 = n2(Math.max(0.7, 0.07 * S));
    const playset = (x: number) => {   // oʻyin uychasi va tepalik (shartli)
      const p = (dx: number, z: number) => `${n2(x + dx * S)} ${n2(YS(z))}`;
      return `<path d="M${p(-0.7, 0)}V${n2(YS(2.6))}M${p(0.7, 0)}V${n2(YS(2.6))}M${p(-0.9, 2.4)}L${p(0, 3.2)}L${p(0.9, 2.4)}M${p(-0.7, 1.1)}H${n2(x + 0.7 * S)}M${p(0.7, 1.1)}L${p(2.6, 0)}" fill="none" stroke="${st}" stroke-width="${lw2}" stroke-linejoin="round"/>`;
    };
    const swing = (x: number) => { const p = (dx: number, z: number) => `${n2(x + dx * S)} ${n2(YS(z))}`; return `<path d="M${p(-1.1, 0)}L${p(-0.4, 2.3)}L${p(0.4, 2.3)}L${p(1.1, 0)}M${p(0, 2.3)}V${n2(YS(0.5))}M${p(-0.25, 0.5)}H${n2(x + 0.25 * S)}" fill="none" stroke="${st}" stroke-width="${lw2}"/>`; };
    const hoop = (x: number, d: number) => { const p = (dx: number, z: number) => `${n2(x + d * dx * S)} ${n2(YS(z))}`; return `<path d="M${p(0, 0)}V${n2(YS(3.4))}M${p(0, 3.2)}H${n2(x + d * 0.9 * S)}M${p(0.9, 2.7)}V${n2(YS(3.8))}M${p(0.9, 3.05)}H${n2(x + d * 1.35 * S)}" fill="none" stroke="${st}" stroke-width="${lw2}"/>`; };
    const dry = (x: number) => { const p = (dx: number, z: number) => `${n2(x + dx * S)} ${n2(YS(z))}`; return `<path d="M${p(-1.6, 0)}V${n2(YS(1.9))}M${p(1.6, 0)}V${n2(YS(1.9))}M${p(-1.6, 1.8)}H${n2(x + 1.6 * S)}M${p(-1.6, 1.55)}H${n2(x + 1.6 * S)}" fill="none" stroke="${st}" stroke-width="${lw2}"/>`; };
    const lamp = (x: number) => { const p = (dx: number, z: number) => `${n2(x + dx * S)} ${n2(YS(z))}`; return `<path d="M${p(0, 0)}V${n2(YS(4.3))}" stroke="${G4}" stroke-width="${lw2}"/><path d="M${p(-0.35, 4.3)}H${n2(x + 0.35 * S)}" stroke="${G4}" stroke-width="${n2(Math.max(1.4, 0.18 * S))}"/>`; };
    const ppl: string[] = [], PPL = ['ayol_yurgan', 'erkak_yurgan', 'qariya', 'aravacha', 'ayol_sumka', 'erkak_turgan'];
    let pi = 0;
    for (const r of runs) {
      const wd = r.b - r.a, cx = (r.a + r.b) / 2;
      if (r.k === 'bolalar' || r.k === 'kattalar') {
        if (wd >= 6) { eq.push(playset(XS(r.a + wd * 0.28)), swing(XS(r.a + wd * 0.7))); }
        for (let s = r.a + 2.2; s < r.b - 1; s += 6.5) ppl.push(sil(pi % 2 ? 'velo_bola' : 'ona_bola', XS(s), gy, UK * S, pi++ % 2 === 0));
      } else if (r.k === 'sport') {
        if (wd >= 8) eq.push(hoop(XS(r.a + 0.8), 1), hoop(XS(r.b - 0.8), -1));
        for (let s = r.a + wd * 0.35; s < r.b - 2; s += 8) ppl.push(sil('yuguruvchi', XS(s), gy, UK * S, pi++ % 2 === 0));
      } else if (r.k === 'xojalik') { if (wd >= 4) eq.push(dry(XS(cx))); }
      else if (r.k === 'yolak' || r.k === 'trotuar') {
        if (r.k === 'yolak' && wd >= 6) eq.push(lamp(XS(cx + Math.min(2, wd / 4))));
        if (wd >= 2.5) for (let s = r.a + Math.min(1.5, wd / 2); s < r.b - 0.8; s += 14) ppl.push(sil(PPL[pi % PPL.length], XS(s), gy, UK * S, pi++ % 2 === 1));
      } else if (r.k === 'maysa' && wd >= 16) ppl.push(sil(pi % 3 ? 'otirgan_stul' : 'it', XS(cx), gy, UK * S, pi++ % 2 === 0));
    }
    // quyosh nurlari (tush payti): janubdagi binoning shimoliy yuqori qirrasidan
    const rays: string[] = [];
    if (sun && sb) {
      for (const [al, reach, col, lab] of [[altW, reachW, TUSH, tf(tr('Qish, 22 dekabr, ${a}°'), { a: num(altW) })], [altS, reachS, '#9a6a2f', tf(tr('Yoz, 22 iyun, ${a}°'), { a: num(altS) })]] as [number, number, string, string][]) {
        const tg = tanR(al) * Math.max(0.5, cosT), z0 = Math.min(sb.top, Zc), s0 = sf + (sb.top - z0) / tg;
        let s1 = reach, z1 = 0; if (s1 > sB) { s1 = sB; z1 = sb.top - (sB - sf) * tg; }
        rays.push(`<path d="M${n2(XS(s0))} ${n2(YS(z0))}L${n2(XS(s1))} ${n2(YS(z1))}" stroke="${col}" stroke-width=".8" stroke-dasharray="5 3" fill="none"/>`);
        if (al === altW) { const lx = XS(s0 + (s1 - s0) * 0.18), lyy = YS(z0 + (z1 - z0) * 0.18); rays.push(tx(lx + 6, lyy - 5, lab, { fs: 8.5, c: col, halo: true })); }
        else {
          // yozgi nur tik — yozuv u bilan qishki nur orasida, sigʻadigan balandlikda
          const tgW = tanR(altW) * Math.max(0.5, cosT), gap = 1 / tgW - 1 / tg, d = (tw(lab, 8.5) + 16) / (S * Math.max(1e-6, gap));
          const zL = Math.max(1.6, Math.min(z0 - 1, z0 - d)), lx = XS(sf + (sb.top - zL) / tg);
          rays.push(tx(lx + 6, YS(zL) + 3, lab, { fs: 8.5, c: col, halo: true }));
        }
      }
    }
    // tuproq, yuza tasmasi, yer chizigʻi
    const soil = `<defs><linearGradient id="${uid}-so" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6dccb"/><stop offset="1" stop-color="#f6f2eb" stop-opacity="0"/></linearGradient></defs>`
      + `<rect x="${n2(xa)}" y="${n2(gy)}" width="${n2(xb - xa)}" height="14" fill="url(#${uid}-so)"/>`
      + runs.filter(r => r.k !== 'bino' && r.k !== 'tashqi').map(r => `<rect x="${n2(XS(r.a))}" y="${n2(gy)}" width="${n2((r.b - r.a) * S + 0.3)}" height="2.6" fill="${SB[r.k]}"/>`).join('')
      + `<path d="M${n2(xa)} ${n2(gy)}H${n2(xb)}" stroke="#2a2826" stroke-width=".8"/>`;
    // 0,00 belgisi — chap tomondagi birinchi bino yonida
    const fb = runs.find(r => r.k === 'bino');
    const mk = fb ? (() => { const x = XS(fb.b) + 10; return `<path d="M${n2(x)} ${n2(gy - 1)}l-3 -5h6Z" fill="${INK}"/>` + tx(x + 5, gy - 2, '0,00', { fs: 8, c: MUT }); })() : '';
    g.push(...bl, ...tf2, ...eq, ...ppl, soil, ...rays, mk);
    // oʻlcham zanjiri: yuza tasmasi + uzunliklar + nomlar (kichik boʻlaklar qoʻshnisiga qoʻshiladi)
    const chain: { a: number; b: number; k: SK }[] = [];
    for (const r of runs) { const Lq = chain[chain.length - 1]; if (Lq && ((r.b - r.a) * S < 9 || (Lq.b - Lq.a) * S < 9) && r.k !== 'bino' && Lq.k !== 'bino') { if (r.b - r.a > Lq.b - Lq.a) Lq.k = r.k; Lq.b = r.b; } else chain.push({ a: r.a, b: r.b, k: r.k }); }
    const C1 = gy + 12, C2 = gy + 19;
    const ch: string[] = [`<path d="M${n2(xa)} ${n2(C2)}H${n2(xb)}" stroke="${G3}" stroke-width=".5"/>`];
    for (const q of chain) {
      const x0 = XS(q.a), x1 = XS(q.b), wd = x1 - x0;
      ch.push(`<rect x="${n2(x0)}" y="${n2(C1)}" width="${n2(wd + 0.2)}" height="4" fill="${SB[q.k]}"/>`, `<path d="M${n2(x0 - 2)} ${n2(C2 + 2)}L${n2(x0 + 2)} ${n2(C2 - 2)}" stroke="${G4}" stroke-width=".6"/>`);
      const lv = q.b - q.a, lt = num(lv, lv < 9.95 && Math.abs(lv - Math.round(lv)) > 0.05 ? 1 : 0);
      if (wd >= tw(lt, 8) + 4) ch.push(tx(x0 + wd / 2, C2 + 10, lt, { fs: 8, c: G4, a: 'middle' }));
      const nm = SN[q.k] ? tr(SN[q.k]) : '';
      if (nm && wd >= tw(nm, 7.5) + 4) ch.push(tx(x0 + wd / 2, C2 + 20, nm, { fs: 7.5, c: MUT, a: 'middle' }));
    }
    ch.push(`<path d="M${n2(xb - 2)} ${n2(C2 + 2)}L${n2(xb + 2)} ${n2(C2 - 2)}" stroke="${G4}" stroke-width=".6"/>`);
    // soya uzunligi: kesim chizigʻi boʻylab
    if (sun) {
      const D3 = gy + 50, xs = XS(sf);
      const xw = XS(Math.min(sB, reachW)), xs2 = XS(Math.min(sB, reachS));
      ch.push(`<path d="M${n2(xs)} ${n2(D3)}H${n2(xw)}" stroke="${TUSH}" stroke-width="1"/><path d="M${n2(xs)} ${n2(D3)}H${n2(xs2)}" stroke="#9a6a2f" stroke-width="2.4"/>`,
        `<path d="M${n2(xs)} ${n2(D3 - 3)}V${n2(D3 + 3)}M${n2(xw)} ${n2(D3 - 3)}V${n2(D3 + 3)}" stroke="${TUSH}" stroke-width=".8"/>`);
      const lS = tf(tr('Yozda ${a} m'), { a: num(shS) }), lW = tf(tr('Qishda ${a} m'), { a: num(shW) });
      ch.push(tx(xs, D3 + 11, lS, { fs: 8, c: '#9a6a2f' }));
      if (xw - xs > tw(lS, 8) + tw(lW, 8) + 16) ch.push(tx(xw, D3 + 11, lW, { fs: 8, c: TUSH, a: 'end' }));
      else ch.push(tx(xw + 4, D3 + 3, lW, { fs: 8, c: TUSH }));
    }
    const defs = uaDefs(uid, used);
    o.push(`<defs>${defs}<clipPath id="${uid}-sc"><rect x="${n2(xa)}" y="${n2(top)}" width="${n2(xb - xa)}" height="${n2(gy - top + 16)}"/></clipPath></defs><g clip-path="url(#${uid}-sc)">${g.join('')}</g>${ch.join('')}`);
  }

  /* ---------- chap: xulosa, jadvallar, kalit reja, izohlar ---------- */
  const rule = (id: string) => H.rules.find(r => r.id === id);
  // Ukraina: ДБН Б.2.2-12:2019, табл. 8.2 — turar joy hududi ≥ 25 %; Oʻzbekiston: 86-band — 30 %
  const gMin = projNorm(H.doc) === 'UA' ? 25 : 30, g86 = rule('green-86') ?? rule('ua-green-82'), share = D.greenShareTotal * 100;
  const lead = [tr('Hovli Lab hisobidan: meʼyoriy maydonchalar, bino atrofida trotuar, yoʻlaklar va daraxtlar. Rejada maydonchalari eng toʻliq hovli.')];
  lead.push(share >= gMin ? tf(tr(gMin === 25 ? 'Mavze boʻyicha yashil hudud ${a} %, meʼyor kamida 25 %.' : 'Mavze boʻyicha yashil hudud ${a} %, meʼyor kamida 30 %.'), { a: num(share, 1) }) : tf(tr(gMin === 25 ? 'Mavze boʻyicha yashil hudud ${a} %, meʼyordan (25 %) kam.' : 'Mavze boʻyicha yashil hudud ${a} %, meʼyordan (30 %) kam.'), { a: num(share, 1) }));
  if (D.playNeed > 0 && D.playGot < D.playNeed - 0.5) lead.push(tf(tr('Hovli maydonchalari ${a} m², kerak ${b} m².'), { a: num(D.playGot), b: num(D.playNeed) }));
  const LP = para(X0, 0, LW, lead.join(' '), { fs: 13, lh: 19 });
  o.push(LP.svg);
  let ly = LP.h + 22;
  // tanlangan hovli
  {
    const by = new Map<string, { k: PlayKind; comb: boolean; a: number; n: number }>();
    for (const z of y.play) { const key = z.comb ? 'comb' : z.kind, e2 = by.get(key) ?? { k: z.kind, comb: !!z.comb, a: 0, n: 0 }; e2.a += z.area; e2.n += z.need; by.set(key, e2); }
    const rows: (string | number | undefined)[][] = [[tr('Kvartal maydoni'), tr('ga'), num(y.areas.block / 1e4, 2)], [tr('Maysa'), 'm²', num(y.areas.green)], [tr('Maydonchalar'), 'm²', num(y.areas.play)]];
    const sub: number[] = [];
    for (const q of by.values()) {
      sub.push(rows.length);
      const nm = tr(q.comb ? 'Bolalar va kattalar maydonchasi' : PN[q.k]);
      let nt = '';
      if (q.a < q.n - 0.5) { fn++; nt = String(fn); notesL.push([fn, tf(tr('${k}: meʼyor ${a} m² (ShNQ 2.07.01-23, 89-band, 4-jadval).'), { k: nm, a: num(q.n) })]); }
      rows.push([nm, 'm²', num(q.a), nt]);
    }
    const fire = y.fire?.area ?? 0;
    rows.push([tr('Trotuar va yoʻlak'), 'm²', num(Math.max(0, y.areas.paving - fire) + y.areas.paths)]);
    if (fire > 0) rows.push([tr('Yongʻin yoʻlagi'), 'm²', num(fire)]);
    rows.push([tr('Daraxtlar'), tr('tup'), String(y.trees.length)]);
    const T = ktable(X0, ly, LW, tr('Rejadagi hovli'), rows, { sub });
    o.push(T.svg); ly += T.h + 20;
  }
  // butun mavze
  {
    const rows: (string | number | undefined)[][] = [];
    let n1 = '';
    if (share < gMin || g86?.status === 'fail') { fn++; n1 = String(fn); notesL.push([fn, tr('ShNQ 2.07.01-23, 86-band: turar joy zonasining yashil hududi kamida 30 %.')]); }
    rows.push([tr('Yashil hudud ulushi'), '%', num(share, 1), n1]);
    let n2t = '';
    if (D.playNeed > 0 && D.playGot < D.playNeed - 0.5) { fn++; n2t = String(fn); notesL.push([fn, tf(tr('Kerak ${a} m² (aholi soniga 3,1 m²/kishi; 89-band, 4-jadval).'), { a: num(D.playNeed) })]); }
    rows.push([tr('Hovli maydonchalari'), 'm²', num(D.playGot), n2t]);
    rows.push([tr('Hovlilardagi daraxtlar'), tr('tup'), num(D.yardTrees)]);
    const T = ktable(X0, ly, LW, tr('Butun mavze'), rows);
    o.push(T.svg); ly += T.h + 22;
  }
  // shartli belgilar — ikki ustunda (uzun yozuv butun qatorda)
  {
    const it: { sym: (x: number, yy: number) => string; label: string }[] = [];
    const box = (fill: string) => (x: number, yy: number) => `<rect x="${n2(x)}" y="${n2(yy)}" width="16" height="10" fill="${fill}" stroke="${G3}" stroke-width=".6"/>`;
    it.push({ sym: box(SC.maysa), label: tr('Maysa') }, { sym: box(SC.trotuar), label: tr('Trotuar va yoʻlak') });
    if (y.fire?.area) it.push({ sym: box(`url(#${uid}-fl)`), label: tr('Yongʻin yoʻlagi') });
    if ((y.entries ?? []).some(q => q.kind === 'podyezd')) it.push({ sym: (x, yy) => `<path d="M${n2(x + 4)} ${n2(yy + 1)}L${n2(x + 12)} ${n2(yy + 1)}L${n2(x + 8)} ${n2(yy + 9)}Z" fill="${INK}"/>`, label: tr('Podyezdga kirish') });
    it.push({ sym: (x, yy) => `<circle cx="${n2(x + 8)}" cy="${n2(yy + 5)}" r="5.5" fill="${TG[0]}" stroke="#7f9570" stroke-width=".5"/>`, label: tr('Daraxt (toj Ø 5,6 m, shartli)') });
    const cw = LW / 2; let col = 0;
    for (const q of it) {
      const wide = 24 + tw(q.label, 10) * 0.9 > cw - 6;
      if (wide && col === 1) { col = 0; ly += 18; }
      const x = X0 + col * cw;
      o.push(q.sym(x, ly), tx(x + 24, ly + 9, q.label, { fs: 10 }));
      if (wide || col === 1) { col = 0; ly += 18; } else col = 1;
    }
    if (col === 1) ly += 18;
    ly += 8;
  }
  // kalit reja: mavze, tanlangan kvartal (sariq — sahifadagi yagona aksent) va reja oynasi
  {
    const site = doc.site ? doc.site.rings.map(r => L(r as [number, number][])) : [];
    const pts = [...site.flat(), ...blds.flatMap(b => b.r)];
    const need = (notesL.length ? fnotes(X0, 0, LW, notesL).h + 6 : 0) + para(X0, 0, LW, tr('Daraxt va maydoncha joylari Lab hisobidan. Daraxt balandligi, odamlar va jihozlar shartli.'), { fs: 9, lh: 12.5 }).h;
    const room = PH - ly - 18 - 14 - need;
    if (pts.length && room >= 50) {
      const RB = burgich(rejaBurchagi(site[0])), [x0, y0, x1, y1] = bbox(pts.map(RB)), pad = 4, KW = 130, k = Math.min(KW / (x1 - x0 + 2 * pad), Math.min(150, room) / (y1 - y0 + 2 * pad)), KH = (y1 - y0 + 2 * pad) * k;
      const Q = (p0: XY) => { const p = RB(p0); return `${n2(X0 + (p[0] - x0 + pad) * k)} ${n2(ly + 18 + (y1 + pad - p[1]) * k)}`; }, ring = (r: XY[]) => `M${r.map(Q).join('L')}Z`;
      o.push(tx(X0, ly + 10, tr('Kalit reja'), { fs: 11, w: 600 }));
      let g = `<defs><clipPath id="${uid}-kc"><rect x="${n2(X0)}" y="${n2(ly + 18)}" width="${n2((x1 - x0 + 2 * pad) * k)}" height="${n2(KH)}"/></clipPath></defs><g clip-path="url(#${uid}-kc)">`;
      for (const poly of corr) g += `<path d="${poly.map(ring).join('')}" fill="#e3e3de" fill-rule="evenodd"/>`;
      g += `<path d="${ring(B)}" fill="${mix(ACC, '#ffffff', 0.45)}"/>`;
      for (const r of site) g += `<path d="${ring(r)}" fill="none" stroke="${G3}" stroke-width=".7" stroke-dasharray="3 2"/>`;
      for (const b of blds) g += `<path d="${ring(b.r)}" fill="#ffffff" stroke="${INK}" stroke-width=".45"/>`;
      const win = [at(sA, vc - hv), at(sB, vc - hv), at(sB, vc + hv), at(sA, vc + hv)];
      g += `<path d="${ring(win)}" fill="none" stroke="${INK}" stroke-width=".7"/><path d="M${Q(at(sA, t))}L${Q(at(sB, t))}" stroke="${INK}" stroke-width=".7" stroke-dasharray="4 1.5 1 1.5"/></g>`;
      o.push(g);
      const cap = para(X0 + (x1 - x0 + 2 * pad) * k + 12, ly + 18, Math.max(90, LW - (x1 - x0 + 2 * pad) * k - 12), tr('Sariq: rejadagi kvartal. Toʻrtburchak: reja oynasi, chiziq: kesim A–A.'), { fs: 9, c: MUT, lh: 12.5 });
      o.push(cap.svg);
      ly += 18 + Math.max(KH, cap.h) + 14;
    }
  }
  if (notesL.length) { const F = fnotes(X0, ly, LW, notesL); o.push(F.svg); ly += F.h + 6; }
  o.push(para(X0, ly, LW, tr('Daraxt va maydoncha joylari Lab hisobidan. Daraxt balandligi, odamlar va jihozlar shartli.'), { fs: 9, c: MUT, lh: 12.5 }).svg);
  return o.join('');
}
