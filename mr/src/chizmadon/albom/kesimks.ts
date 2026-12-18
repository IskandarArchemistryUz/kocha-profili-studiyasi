/**
 * Albom koʻcha kesimi — Koʻchasoz B kesimi uslubida (boards/b.ts: KS_GROUND tuproq va shtrix, KS_BUILDINGS toʻldirma, yopmalar,
 * qalin kontur va uzilish, KS_ZONE_* koʻtarilgan tasmalar, siluetlar, qizil chiziq «QCh», oʻlcham qatorlari), grafikasi albom
 * tokenlarida (16.12 egasi: «kesimlarda oʻzimizning kesim uslubimiz, faqat grafikasi albomga moslansin»).
 * Kanvasdagi albom-16-12/gen/parts.py → ksection (detail 2) ning koʻchirmasi; binolar Lab kesimidan (core/streetcut: cutGeom).
 * Siluetlar — Koʻchasozning oʻz ua.json i (alohida boʻlak, uaLoad); yuklanmagan boʻlsa daraxt oddiy toj bilan, odamlarsiz.
 */
import { tf } from '../../i18n';
import type { Part, PartKind } from '../../core/profiles';
import { INK, MUT, PAPER, NEG, G3, G4, n2, num, tx, tw } from './uslub';

type Ua = Record<string, { d: (string | boolean)[][]; w: number; h: number; ox: number; oy: number }>;
let UA: Ua | null = null, uaP: Promise<void> | null = null;
/** Koʻchasoz siluetlarini yuklash (bir marta; sahifa chizilishidan oldin boshlanadi) */
export function uaLoad(): Promise<void> {
  return (uaP ??= import('../../kochasoz/boards/ua.json').then(m => { const v = m as unknown as { default?: Ua }; UA = v.default ?? (m as unknown as Ua); }, () => { uaP = null; }));
}

/** Koʻchasoz siluetining oʻlchami (boshqa sahifalar uchun; yuklanmagan boʻlsa null) */
export const uaSil = (nm: string): { w: number; h: number } | null => UA?.[nm] ?? null;
/** ishlatilgan siluetlar — <defs> boʻlagi (id: uid-nom; <use href="#uid-nom"> bilan, asos pastki markazda) */
export function uaDefs(uid: string, used: Iterable<string>): string {
  return [...used].filter(nm => UA?.[nm]).map(nm => { const a = UA![nm]; return `<g id="${uid}-${nm}" transform="translate(${-a.ox} ${-a.oy})">${a.d.map(p => `<path d="${p[0]}"${p[1] ? ' fill="#fff"' : ''}/>`).join('')}</g>`; }).join('');
}

/** kesimdagi bino: qizil chiziqdan masofa, chuqurlik, qavatlar, balandlik, qavat sathlari (0…floors), pastki noturar qavatlar */
export interface KsSide { dist: number; depth: number; floors: number; H: number; lv: number[]; nonRes: number; mtm: boolean }
export interface KsIn { parts: Part[]; left: KsSide | null; right: KsSide | null }

type ZK = 'front' | 'piy' | 'yash' | 'park' | 'qat' | 'velo' | 'med' | 'bus' | 'tram';
const KMAP: Record<PartKind, ZK> = { trotuar: 'piy', yashil: 'yash', parkovka: 'park', qatnov: 'qat', velo: 'velo', ajratuvchi: 'med', avtobus: 'bus', tramvay: 'tram' };
/** zona rangi (albom tokenlari: piyoda, yashil, toʻxtash, qatnov — kulrang-yashil pogʻona) va koʻtarilishi, m */
const ZC: Record<ZK, string> = { front: '#f2f1eb', piy: '#ecece8', yash: '#dde5d2', park: '#e5e5e1', qat: '#d3d4cd', velo: '#e9dbd2', med: '#dde5d2', bus: '#e2dcd6', tram: '#e2dcd6' };
const ZH: Record<ZK, number> = { front: 0.15, piy: 0.15, yash: 0.15, park: 0, qat: 0, velo: 0.1, med: 0.15, bus: 0, tram: 0 };
/** zona nomi (tarjima kaliti) */
export const ZN: Record<ZK, string> = { front: 'Fasad oldi', piy: 'Piyoda', yash: 'Yashil', park: 'Toʻxtash', qat: 'Qatnov', velo: 'Velo', med: 'Ajratuvchi', bus: 'Avtobus', tram: 'Tramvay' };
const CARR = new Set<ZK>(['park', 'qat', 'bus', 'tram']);
const TGREEN = ['#a9bb98', '#b9c8aa', '#9bb08a', '#c4d0b6'], PCOL = '#63655d', SOIL = '#f4f3ee', BFILL = '#f8f8f5', SLAB = '#cfd0c9', NONRES = '#efe9dc', MTM = '#fbe7ae';
const UK = 1.78 / 165;   // b.ts: odam siluetlari masshtabi (165 birlik = 1,78 m)
const PPL = ['ayol_yurgan', 'erkak_yurgan', 'ona_bola', 'telefon', 'ayol_koylak', 'ryukzak', 'erkak_turgan', 'aravacha', 'ayol_sumka', 'qariya', 'yuguruvchi', 'erkak_palto', 'ayol_palto', 'qol_kotargan', 'erkak_3'];
/** bino koʻrsatiladigan chuqurlik va fasad oldi eng koʻpi, m (qolgani uzilish belgisi bilan) */
const BD = 5, FCAP = 12;

interface Z { k: ZK; x1: number; x2: number; st: boolean; real: number }

/** oʻlcham soni: chorak metr ikki xonali (3,25), qolgani bir xonali (2,5) */
const numm = (v0: number) => { const v = Math.round(v0 * 20) / 20; return num(v, Math.abs(v * 10 - Math.round(v * 10)) > 1e-6 ? 2 : 1); };   // 5 sm gacha yaxlitlanadi

export function ksSection(K: KsIn, o: { w: number; h: number; tr: (s: string) => string; uid: string }): { svg: string; s: number; gy: number; x0: number; x1: number } {
  const tr = o.tr, Zs: Z[] = [];
  let x = 0;
  const add = (k: ZK, w: number, st: boolean, real = w) => { Zs.push({ k, x1: x, x2: x + w, st, real }); x += w; };
  const bL = K.left ? Math.min(K.left.depth, BD) : 0;
  x = bL;
  add('front', K.left ? Math.min(K.left.dist, FCAP) : 4, false, K.left ? K.left.dist : 4);
  const rl0 = x;
  for (const p of K.parts) { const n = p.k === 'qatnov' ? Math.max(1, p.lanes ?? 1) : 1; for (let i = 0; i < n; i++) add(KMAP[p.k], p.w / n, true); }
  const rl1 = x;
  add('front', K.right ? Math.min(K.right.dist, FCAP) : 4, false, K.right ? K.right.dist : 4);
  const bR = K.right ? Math.min(K.right.depth, BD) : 0, total = x + bR;
  // masshtab: kenglikka va balandlikka (daraxtlar ~10 m; baland bino uzilish bilan) sigʻadi
  const maxH = Math.max(K.left?.H ?? 0, K.right?.H ?? 0), top = Math.max(11.5, Math.min(15, maxH + 0.6)), dep = 2, DIMH = 80;
  const s = Math.min(o.w / total, (o.h - DIMH - 10) / (top + dep)), ox = (o.w - total * s) / 2;
  const gy = o.h - DIMH - dep * s, GB = gy + dep * s, X = (m: number) => ox + m * s;
  const XA = X(0), XB = X(total), g: string[] = [], out: string[] = [], used = new Set<string>();
  // tuproq va shtrix
  g.push(`<rect x="${n2(XA)}" y="${n2(gy)}" width="${n2(XB - XA)}" height="${n2(GB - gy)}" fill="${SOIL}"/>`);
  let hd = ''; for (let hx = XA; hx < XB - 3; hx += 6) hd += `M${n2(hx)} ${n2(GB + 5)}l5 -5`;
  out.push(`<path d="${hd}" stroke="${G3}" stroke-width=".45" fill="none"/><line x1="${n2(XA)}" y1="${n2(GB)}" x2="${n2(XB)}" y2="${n2(GB)}" stroke="${INK}" stroke-width=".8"/>`);
  const zigV = (xx: number, y1: number, y2: number, a = 3.2) => { const n = Math.max(3, Math.round(Math.abs(y2 - y1) / 16)); let d = `M${n2(xx)} ${n2(y1)}`; for (let q = 1; q <= n; q++) d += ` L${n2(xx + (q % 2 ? a : -a))} ${n2(y1 + (y2 - y1) * (q - 0.5) / n)} L${n2(xx)} ${n2(y1 + (y2 - y1) * q / n)}`; return d; };
  const zigH = (x1: number, x2: number, yy: number, a = 3.2) => { const n = Math.max(4, Math.round((x2 - x1) / 12)); let d = `M${n2(x1)} ${n2(yy)}`; for (let q = 1; q <= n; q++) d += ` L${n2(x1 + (x2 - x1) * (q - 0.5) / n)} ${n2(yy + (q % 2 ? -a : a))} L${n2(x1 + (x2 - x1) * q / n)} ${n2(yy)}`; return d; };
  // binolar: yertoʻla, toʻldirma, noturar qavat, yopmalar, qalin kontur, uzilish, qavat raqamlari, sath belgisi
  const lv: string[] = [];
  const bld = (S: KsSide, a: number, b: number, side: -1 | 1) => {
    const a1 = X(a), a2 = X(b), cut = S.depth > BD + 0.05, capd = S.H > top - 0.6, h = (capd ? top - 0.6 : S.H) * s, yt = gy - h, BRK = capd ? yt + Math.min(30, h * 0.25) : -1e9;
    const bd = (dep - 0.7) * s; let d = '';
    for (let hh = a1 - bd; hh < a2; hh += 6) { const p1 = Math.max(a1, hh), p2 = Math.min(a2, hh + bd); if (p2 > p1) d += `M${n2(p1)} ${n2(gy + bd - (p1 - hh))}L${n2(p2)} ${n2(gy + bd - (p2 - hh))}`; }
    g.push(`<rect x="${n2(a1)}" y="${n2(gy)}" width="${n2(a2 - a1)}" height="${n2(bd)}" fill="#ebebe6" stroke="${INK}" stroke-width=".8"/><path d="${d}" stroke="${G3}" stroke-width=".4" fill="none"/>`);
    g.push(`<rect x="${n2(a1)}" y="${n2(yt)}" width="${n2(a2 - a1)}" height="${n2(h)}" fill="${S.mtm ? MTM : BFILL}"/>`);
    if (S.nonRes > 0 && !S.mtm) { const hn = Math.min(h, (S.lv[S.nonRes] ?? S.nonRes * 3.3) * s); g.push(`<rect x="${n2(a1)}" y="${n2(gy - hn)}" width="${n2(a2 - a1)}" height="${n2(hn)}" fill="${NONRES}"/>`); }
    let fl = '';
    for (let f = 1; f < S.floors; f++) { const yy = gy - (S.lv[f] ?? f * 3.3) * s; if (yy <= yt + 1) break; if (capd && yy < BRK + 8) continue; fl += `M${n2(a1)} ${n2(yy)}H${n2(a2)}`; }
    g.push(`<path d="${fl}" stroke="${SLAB}" stroke-width=".9" fill="none"/>`);
    // kesilgan tomon (uzoq tomon) ochiq, zigzag bilan; koʻcha tomoni — qalin fasad
    const far = side < 0 ? a1 : a2;
    let sol = `M${n2(a1)} ${n2(gy)}V${n2(yt)}H${n2(a2)}V${n2(gy)}`;
    if (cut && side < 0) { sol = `M${n2(a1)} ${n2(yt)}H${n2(a2)}V${n2(gy)}`; g.push(`<path d="${zigV(far + 3.2, yt, gy)}" fill="none" stroke="${G3}" stroke-width=".7"/>`); }
    if (cut && side > 0) { sol = `M${n2(a1)} ${n2(gy)}V${n2(yt)}H${n2(a2)}`; g.push(`<path d="${zigV(far - 3.2, yt, gy)}" fill="none" stroke="${G3}" stroke-width=".7"/>`); }
    g.push(`<path d="${sol}" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="miter"/>`);
    if (capd) {
      g.push(`<rect x="${n2(a1 - 4)}" y="${n2(BRK - 10.4)}" width="${n2(a2 - a1 + 8)}" height="10.6" fill="${PAPER}"/>`,
        `<path d="${zigH(a1 - 3, a2 + 3, BRK + 1.6)}" fill="none" stroke="${G3}" stroke-width=".7"/><path d="${zigH(a1 - 3, a2 + 3, BRK - 9)}" fill="none" stroke="${G3}" stroke-width=".7"/>`);
    }
    // qavat raqamlari — koʻcha tomondagi fasad yonida
    const fh = S.floors > 1 ? ((S.lv[2] ?? 6.6) - (S.lv[1] ?? 3.3)) * s : 0;
    if (fh >= 9) {
      const nx = side < 0 ? a2 - 5 : a1 + 5, an = side < 0 ? 'end' : 'start';
      for (let f = 1; f <= S.floors; f++) {
        const y0 = gy - (S.lv[f - 1] ?? 0) * s, y1 = gy - (S.lv[f] ?? f * 3.3) * s; if ((capd && y1 < BRK + 8) || y1 < yt - 1) continue;
        g.push(tx(nx, (y0 + y1) / 2 + 2.6, String(f), { fs: 7, c: MUT, a: an }));
      }
    }
    if (a2 - a1 > 44) g.push(tx((a1 + a2) / 2, yt + 14, tf(tr('${n} qavat'), { n: S.floors }), { fs: 8.5, w: 600, a: 'middle' }));
    // sath belgisi (haqiqiy balandlik)
    const cx = (a1 + a2) / 2, yy = yt - 1.5, txt = `+${num(S.H, 1)}`;
    lv.push(`<path d="M${n2(cx - 2.8)} ${n2(yy - 3.6)}L${n2(cx + 2.8)} ${n2(yy - 3.6)}L${n2(cx)} ${n2(yy)}Z" fill="${INK}"/><line x1="${n2(cx - 4)}" y1="${n2(yy)}" x2="${n2(cx + 22 * -side)}" y2="${n2(yy)}" stroke="${INK}" stroke-width=".35"/>`
      + tx(cx + 6 * -side, yy - 2.6, txt, { fs: 8, a: side < 0 ? 'start' : 'end' }));
  };
  if (K.left) bld(K.left, 0, bL, -1);
  if (K.right) bld(K.right, total - bR, total, 1);
  // zona tasmalari: koʻtarilgan trotuar va yashil 0,15 m
  for (const z of Zs) g.push(`<rect x="${n2(X(z.x1))}" y="${n2(gy - ZH[z.k] * s)}" width="${n2((z.x2 - z.x1) * s)}" height="${n2(ZH[z.k] * s + 5)}" fill="${ZC[z.k]}" stroke="${INK}" stroke-width=".8"/>`);
  // fasad oldi qisqartirilgan boʻlsa — yerda uzilish belgisi
  for (const z of Zs) if (z.k === 'front' && z.real > z.x2 - z.x1 + 0.05) { const xm = X((z.x1 + z.x2) / 2); out.push(`<path d="M${n2(xm - 4)} ${n2(gy + 9)}l4 -14M${n2(xm + 1)} ${n2(gy + 9)}l4 -14" stroke="${INK}" stroke-width=".7"/><rect x="${n2(xm - 2.2)}" y="${n2(gy - 6)}" width="3.6" height="16" fill="${SOIL}"/>`); }
  // siluetlar: daraxt, chiroq, mashina, odam
  const sil = (nm: string, xx: number, yb: number, k: number, flip = false, fill = PCOL, op = 0) => {
    const a = UA?.[nm]; if (!a) return ''; used.add(nm);
    return `<use href="#${o.uid}-${nm}" transform="translate(${n2(xx)} ${n2(yb)}) scale(${(flip ? -k : k).toFixed(4)} ${k.toFixed(4)})" fill="${fill}"${op ? ` fill-opacity="${op}"` : ''}/>`;
  };
  const tree = (nm: string, xx: number, yb: number, hm: number, seed: number, flip = false) => {
    const a = UA?.[nm]; if (a) return sil(nm, xx, yb, (hm * s) / a.h, flip, TGREEN[seed % 4], 0.92);
    const r = hm * s * 0.3;   // siluet yuklanmagan: oddiy toj
    return `<path d="M${n2(xx)} ${n2(yb)}V${n2(yb - hm * s * 0.45)}" stroke="${G4}" stroke-width="${n2(Math.max(1, 0.2 * s))}"/><ellipse cx="${n2(xx)}" cy="${n2(yb - hm * s + r)}" rx="${n2(r * 1.1)}" ry="${n2(r)}" fill="${TGREEN[seed % 4]}" fill-opacity=".92"/>`;
  };
  const pq = (xx: number, yy: number, pts: [number, number][]) => 'M' + pts.map(([dx, dy]) => `${n2(xx + dx * s)} ${n2(yy - dy * s)}`).join(' L') + ' Z';
  const car = (xx: number, yy: number, body: string) => {
    const st = G4;
    let c = [-0.84, 0.6].map(dx => `<rect x="${n2(xx + dx * s)}" y="${n2(yy - 0.3 * s)}" width="${n2(0.24 * s)}" height="${n2(0.3 * s)}" rx="${n2(0.05 * s)}" fill="${st}"/>`).join('');
    c += `<path d="${pq(xx, yy, [[-0.9, 0.28], [-0.92, 0.72], [-0.82, 0.86], [-0.68, 1.38], [-0.55, 1.46], [0.55, 1.46], [0.68, 1.38], [0.82, 0.86], [0.92, 0.72], [0.9, 0.28]])}" fill="${body}" stroke="${st}" stroke-width=".8" stroke-linejoin="round"/>`;
    c += `<path d="${pq(xx, yy, [[-0.64, 0.92], [-0.54, 1.34], [0.54, 1.34], [0.64, 0.92]])}" fill="#dbe3e5" stroke="${st}" stroke-width=".5"/>`;
    if (s > 4) c += [-0.64, 0.64].map(dx => `<ellipse cx="${n2(xx + dx * s)}" cy="${n2(yy - 0.66 * s)}" rx="${n2(0.1 * s)}" ry="${n2(0.055 * s)}" fill="#fff" stroke="${st}" stroke-width=".5"/>`).join('')
      + `<line x1="${n2(xx - 0.3 * s)}" y1="${n2(yy - 0.5 * s)}" x2="${n2(xx + 0.3 * s)}" y2="${n2(yy - 0.5 * s)}" stroke="${st}" stroke-width=".55"/>`;
    return c;
  };
  const lamp = (xx: number, yy: number, d: number, cone: boolean, h = 9) => cone
    ? `<path d="${pq(xx, yy, [[d * 1.25, h + 0.42], [d * 1.95, h + 0.42], [d * 3.0, 0.05], [d * 0.2, 0.05]])}" fill="#efe6cc" fill-opacity=".55"/>`
    : `<path d="${pq(xx, yy, [[-0.1, 0], [0.1, 0], [0.06, h], [-0.06, h]])}" fill="${INK}"/>`
      + `<path d="M${n2(xx)} ${n2(yy - h * s)}Q${n2(xx)} ${n2(yy - (h + 0.5) * s)} ${n2(xx + d * 0.6 * s)} ${n2(yy - (h + 0.5) * s)}H${n2(xx + d * 1.45 * s)}" fill="none" stroke="${INK}" stroke-width="${n2(Math.max(0.6, 0.1 * s))}"/>`
      + `<path d="${pq(xx, yy, [[d * 1.2, h + 0.62], [d * 2.0, h + 0.62], [d * 1.95, h + 0.42], [d * 1.25, h + 0.42]])}" fill="${INK}"/>`;
  const umbrella = (xx: number, yy: number) => {
    const c = G4; let u = `<path d="${pq(xx, yy, [[-1.35, 2.0], [0, 2.45], [1.35, 2.0], [1.3, 1.92], [-1.3, 1.92]])}" fill="${c}"/>`;
    u += `<line x1="${n2(xx)}" y1="${n2(yy)}" x2="${n2(xx)}" y2="${n2(yy - 2.4 * s)}" stroke="${c}" stroke-width="${n2(Math.max(0.6, 0.06 * s))}"/>`;
    u += `<path d="${pq(xx, yy, [[-0.42, 0.74], [0.42, 0.74], [0.42, 0.8], [-0.42, 0.8]])}" fill="${c}"/>`;
    u += `<path d="M${n2(xx - 0.3 * s)} ${n2(yy)}V${n2(yy - 0.74 * s)}M${n2(xx + 0.3 * s)} ${n2(yy)}V${n2(yy - 0.74 * s)}" fill="none" stroke="${c}" stroke-width="${n2(Math.max(0.5, 0.04 * s))}"/>`;
    for (const q of [-1, 1]) u += `<path d="${pq(xx, yy, [[q * 0.55, 0], [q * 0.6, 0], [q * 0.6, 0.45], [q * 0.85, 0.45], [q * 0.88, 0.95], [q * 0.83, 0.95], [q * 0.8, 0.5], [q * 0.55, 0.5]])}" fill="${c}"/>`;
    return u;
  };
  const trees: string[] = [], lamps: string[] = [], cones: string[] = [], cars: string[] = [], ppl: string[] = [];
  let pi = 0;
  const man = (xm: number, yb: number, flip = false, nm?: string) => { const n = nm ?? PPL[pi++ % PPL.length]; ppl.push(sil(n, X(xm), yb, UK * s, flip)); };
  const qats = Zs.filter(z => z.k === 'qat').map(z => (z.x1 + z.x2) / 2);
  let qi = 0;
  Zs.forEach((z, i) => {
    const w = z.x2 - z.x1, cx = (z.x1 + z.x2) / 2, yb = gy - ZH[z.k] * s;
    if (z.k === 'piy') { const n = Math.max(1, Math.min(3, Math.floor(w / 1.25))); for (let a = 0; a < n; a++) man(z.x1 + (w * (a + 0.5)) / n, yb, (a + i) % 2 === 1); }
    else if (z.k === 'yash' || z.k === 'med') {
      const d = qats.length ? (qats.reduce((b, q) => (Math.abs(q - cx) < Math.abs(b - cx) ? q : b)) > cx ? 1 : -1) : 1;
      trees.push(tree(d < 0 ? 'T_bulut2' : 'T_bulut', X(cx), yb, z.k === 'med' ? 7.5 : d < 0 ? 9.6 : 10.2, i, d < 0));
      const lx = X(cx + d * w * 0.34);
      if (z.k === 'yash' && w >= 1.2) { lamps.push(lamp(lx, yb, d, false)); cones.push(lamp(lx, yb, d, true)); }
    } else if (z.k === 'park') cars.push(car(X(cx), gy, '#ffffff'));
    else if (z.k === 'qat' || z.k === 'bus') { cars.push(car(X(cx), gy, qi % 2 ? '#ffffff' : '#f6f6f3')); qi++; }
    else if (z.k === 'velo') man(cx, yb, i % 2 === 1, 'velo_1');
    else if (z.k === 'front') {
      const S = i === 0 ? K.left : K.right, shop = !!S && S.nonRes > 0 && !S.mtm, nearB = (i === 0 ? 1 : 0);
      const fx = (f: number) => (nearB ? z.x1 + w * f : z.x2 - w * f);   // f — binodan uzoqlashish ulushi
      if (w < 2) return;
      if (shop) { ppl.push(umbrella(X(fx(0.3)), yb)); man(fx(0.62), yb, !nearB); man(fx(0.85), yb, !!nearB); }
      else { man(fx(0.22), yb, !nearB, 'otirgan_blok'); man(fx(0.56), yb, !!nearB); man(fx(0.82), yb, !nearB); }
    }
  });
  g.push(...cones, ...trees, ...lamps, ...cars, ...ppl);
  // qizil chiziqlar
  const ry = gy - (top - 0.8) * s;
  for (const [xr, ins] of [[rl0, 1], [rl1, -1]] as const) {
    const xx = X(xr);
    out.push(`<line x1="${n2(xx)}" y1="${n2(ry)}" x2="${n2(xx)}" y2="${n2(GB + 5)}" stroke="${NEG}" stroke-width=".8" stroke-dasharray="5 3"/>`,
      tx(xx + 3 * ins, ry + 7, tr('QCh'), { fs: 7.5, w: 600, c: NEG, a: ins > 0 ? 'start' : 'end' }));
  }
  // oʻlcham qatorlari: zona eni va nomi, guruhlar, qizil chiziqlar orasi
  const D1 = GB + 20, D2 = D1 + 32, D3 = D2 + 19;
  const xs = [X(Zs[0].x1), ...Zs.map(z => X(z.x2))];
  out.push(`<line x1="${n2(xs[0])}" y1="${n2(D1)}" x2="${n2(xs[xs.length - 1])}" y2="${n2(D1)}" stroke="${INK}" stroke-width=".35"/>`);
  for (const xx of xs) out.push(`<line x1="${n2(xx - 2.4)}" y1="${n2(D1 + 2.4)}" x2="${n2(xx + 2.4)}" y2="${n2(D1 - 2.4)}" stroke="${INK}" stroke-width=".7"/><line x1="${n2(xx)}" y1="${n2(D1 - 5)}" x2="${n2(xx)}" y2="${n2(D1 + 3)}" stroke="${INK}" stroke-width=".3"/>`);
  let lastNm = -Infinity, alt = false;
  Zs.forEach(z => {
    const cx = X((z.x1 + z.x2) / 2), pw = (z.x2 - z.x1) * s;
    out.push(tx(cx, D1 - 3.4, numm(z.real), { fs: 8.5, a: 'middle' }));
    const nm = tr(ZN[z.k]), nw = tw(nm, 7.5);
    alt = cx - nw / 2 < lastNm + 3 && !alt;   // qoʻshni nom bilan toʻqnashsa — pastroq qatorga
    out.push(tx(cx, D1 + (alt ? 19 : 11), nm, { fs: 7.5, c: MUT, a: 'middle' }));
    if (!alt) lastNm = cx + nw / 2;
    void pw;
  });
  // guruhlar: chekinish · trotuar · qatnov qismi · trotuar · chekinish
  const ci = Zs.map((z, i) => (CARR.has(z.k) ? i : -1)).filter(i => i >= 0), c0 = ci[0] ?? -1, c1 = ci[ci.length - 1] ?? -1;
  const grp = (i: number) => (!Zs[i].st ? 'Chekinish' : c0 >= 0 && i >= c0 && i <= c1 ? 'Qatnov qismi' : 'Trotuar');
  const G: [string, number, number, number][] = [];
  Zs.forEach((z, i) => { const nm = grp(i), last = G[G.length - 1]; if (last && last[0] === nm) { last[2] = z.x2; last[3] += z.real; } else G.push([nm, z.x1, z.x2, z.real]); });
  for (const [nm, a, b, real] of G) {
    const p1 = X(a), p2 = X(b), full = `${tr(nm)} ${numm(real)}`, lab = p2 - p1 > tw(full, 8) + 10 ? full : numm(real);
    out.push(`<path d="M${n2(p1)} ${n2(D2 - 3.5)}V${n2(D2 + 3.5)}M${n2(p2)} ${n2(D2 - 3.5)}V${n2(D2 + 3.5)}M${n2(p1)} ${n2(D2)}H${n2(p2)}" fill="none" stroke="${G3}" stroke-width=".6"/>`,
      tx((p1 + p2) / 2, D2 - 3, lab, { fs: 8, c: G4, a: 'middle' }));
  }
  const p1 = X(rl0), p2 = X(rl1), W = Zs.filter(z => z.st).reduce((t, z) => t + z.real, 0);
  out.push(`<path d="M${n2(p1)} ${n2(D3)}H${n2(p2)}M${n2(p1)} ${n2(D3 - 4.5)}V${n2(D3 + 4.5)}M${n2(p2)} ${n2(D3 - 4.5)}V${n2(D3 + 4.5)}" fill="none" stroke="${INK}" stroke-width=".7"/>`,
    tx((p1 + p2) / 2, D3 - 3.5, `${tr('Qizil chiziqlar orasi')} ${num(W, Math.abs(W - Math.round(W)) > 0.05 ? 1 : 0)} ${tr('m')}`, { fs: 9, w: 600, a: 'middle' }));
  const defs = uaDefs(o.uid, used);
  const svg = `<defs>${defs}<clipPath id="${o.uid}-clip"><rect x="${n2(XA)}" y="0" width="${n2(XB - XA)}" height="${n2(o.h)}"/></clipPath></defs>`
    + `<g clip-path="url(#${o.uid}-clip)">${g.join('')}</g>${out.join('')}${lv.join('')}`;
  return { svg, s, gy, x0: XA, x1: XB };
}
