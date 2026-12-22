/**
 * Albom varagʻi «Kesim va fasad 1–1» (egasi 5-qadamda qoʻygan kesim chizigʻi). 22.12 (egasi: «kichik masshtabda katta obyektlarda deyarli
 * bir nimani ilgʻash qiyin», «albomga AI kesim qoʻyilmasin»): oldin 1,2 km li chiziq bitta ingichka tasmada, 1:4 000 da chizilardi.
 *  · endi uchastka kesimi standart masshtabda, sigʻmasa 2–3 qatorga boʻlinadi (boʻlinish bino ustiga tushmaydi);
 *  · grafika — Koʻchasoz kesimlaridagidek: oʻsha ranglar, daraxt va odam siluetlari, sath belgisi, oʻlchamlar qatori;
 *  · fasad — binoning koʻrinadigan devorlari va loyihadagi derazalari (tur, naqsh, 3,3 m modul — sahnadagi bilan bir xil qoida);
 *  · geometriya — core/siluet.ts (Varaqlardagi kesim bilan bir xil manba); koʻrish tomoni teskari boʻlsa chizma ham koʻzgudagidek emas, toʻgʻri aylanadi.
 */
import type { Building, Project } from '../../core/doc';
import type { SheetCtx } from '../../core/sheet';
import { frame, type XY } from '../../core/geo';
import { bLevels } from '../../core/levels';
import { profileById, profileWidth, type PartKind } from '../../core/profiles';
import { silhouette, type SilGeom, type SilItem } from '../../core/siluet';
import { strSeed, winAt, winDef } from '../../core/facade';
import { useDef } from '../../core/uses';
import { insideR } from '../../core/axokadr';
import { tf } from '../../i18n';
import type { PlanMap } from '../materials';
import { aksoDoc, chizgich, type AksoDoc } from './akso';
import { uaDefs, uaSil } from './kesimks';
import { G1, G3, INK as TITLE, MUT, PH, PW, hit, mix, n2, num, para, pxmm, tw, tx, wrap, type Box } from './uslub';

/** Koʻchasoz B taxtasi ranglari (kskesim.ts dagidek) */
const INK = '#2f2e2b', LIGHT = '#8f8a80', TXT = '#3a3936', SOIL = '#f6f2ea', BASE = '#ebe7df', BLD = '#f4f3f0', SLAB = '#cfcbc3', RED = '#c0392b', DERAZA = '#aeb9c1';
const MONO = 'IBM Plex Mono, monospace';
const ZONA: Record<PartKind, string> = { trotuar: '#f1e9da', yashil: '#cfe3bd', velo: '#cf7f70', parkovka: '#dcdde1', qatnov: '#bfc3cb', ajratuvchi: '#cfe3bd', avtobus: '#e3c9a0', tramvay: '#d8d3c8' };
const MASSHTAB = [100, 200, 400, 500, 800, 1000, 2000, 5000, 10000];   // GOST 2.302-68 qatori
const DARAXT = ['T_bulut', 'T_bulut2', 'T_doirali', 'T_tuxum', 'T_shoxli'], ODAM = ['ayol_yurgan', 'erkak_yurgan', 'ona_bola', 'ryukzak', 'erkak_3', 'ayol_sumka2'];
const MODUL = 3.3, DOKON = { w: 0.86, sill: 0.15, head: 3 };   // scene/facade3d.ts MOD va SHOP
const hash = (v: number): number => { const s = Math.sin(v * 12.9898) * 43758.5453; return s - Math.floor(s); };

type Zona = { k: PartKind; a: number; b: number };
/** zanjir boʻlagi: kocha — chiziq kesib oʻtgan koʻcha, boylab — chiziq koʻcha ichida, uning boʻylab yuradi, hovli — yer uchastkasi, tashqi — loyiha chegarasidan tashqari */
export interface Boʻlak { a: number; b: number; tur: 'bino' | 'kocha' | 'boylab' | 'hovli' | 'tashqi'; nom: string; w?: number; parts?: Zona[] }
/** chiziq kesib oʻtgan koʻchalar: oraliq (chiziq boʻylab, m), nomi, eni va profil qismlari */
export function kochalar(doc: Project, g: SilGeom, S: (s: number) => number): Boʻlak[] {
  const fr = frame(doc.origin), out: (Boʻlak & { w: number })[] = [];
  for (const st of doc.streets) {
    const p = profileById(st.profile), W = profileWidth(p), ax = st.axis.map(q => fr.toLocal(q) as XY);
    for (let i = 1; i < ax.length; i++) {
      const D = (q: XY) => (q[0] - g.A[0]) * g.n[0] + (q[1] - g.A[1]) * g.n[1], d0 = D(ax[i - 1]), d1 = D(ax[i]); if ((d0 > 0) === (d1 > 0)) continue;
      const t = d0 / (d0 - d1), at: XY = [ax[i - 1][0] + (ax[i][0] - ax[i - 1][0]) * t, ax[i - 1][1] + (ax[i][1] - ax[i - 1][1]) * t], s0 = (at[0] - g.A[0]) * g.u[0] + (at[1] - g.A[1]) * g.u[1];
      const l = Math.hypot(ax[i][0] - ax[i - 1][0], ax[i][1] - ax[i - 1][1]) || 1, k = (g.u[0] * -(ax[i][1] - ax[i - 1][1]) + g.u[1] * (ax[i][0] - ax[i - 1][0])) / l;   // chiziqning koʻcha chap normaliga proyeksiyasi
      if (s0 < 0 || s0 > g.L || Math.abs(k) < 0.34) continue;   // deyarli parallel koʻcha — kesim emas
      const P: Zona[] = []; let q = -W / 2;
      for (const z of p.parts) { const a = S(s0 + q / k), b = S(s0 + (q + z.w) / k); P.push({ k: z.k, a: Math.min(a, b), b: Math.max(a, b) }); q += z.w; }
      const h = W / 2 / Math.abs(k), c = S(s0); out.push({ a: c - h, b: c + h, tur: 'kocha', nom: p.name, w: W, parts: P.sort((x, y) => x.a - y.a) });
    }
  }
  // chorrahada ustma-ust tushsa — kengi qoladi
  const keep: (Boʻlak & { w: number })[] = [];
  for (const x of out.sort((a, b) => b.w - a.w)) if (!keep.some(y => x.a < y.b - 0.5 && x.b > y.a + 0.5)) keep.push(x);
  return keep.sort((a, b) => a.a - b.a);
}

export interface KesimHisob { g: SilGeom; S: (s: number) => number; items: SilItem[]; site: [number, number] | null; seg: Boʻlak[]; a: number; b: number; L: number }
/** chizma oʻqidagi maʼlumot (oʻng — koʻruvchining oʻngi), chegarasi va oʻlchamlar zanjiri */
export function kesimHisob(doc: Project, ctx: SheetCtx | null, secId: string, D: AksoDoc | null = aksoDoc(doc)): KesimHisob | null {
  const sec = (doc.sections ?? []).find(c => c.id === secId), g = sec ? silhouette(doc, ctx, sec) : null; if (!g) return null;
  const flip = sec!.look === -1, S = (s: number) => (flip ? g.L - s : s);
  const items = g.items.map(i => (flip ? { ...i, s0: g.L - i.s1, s1: g.L - i.s0 } : i)), st = g.site.map(S).sort((a, b) => a - b), site: [number, number] | null = st.length > 1 ? [st[0], st[st.length - 1]] : null;
  // koʻrsatiladigan oraliq: uchastka va ikki yonidan 12 m; uchastka chiziqqa tushmasa — butun chiziq
  const a = site ? Math.max(0, site[0] - 12) : 0, b = site ? Math.min(g.L, site[1] + 12) : g.L;
  // zanjir: binolar (yonma-yon seksiyalar bitta), koʻchalar, orasidagi hovli va ochiq joylar
  const B: Boʻlak[] = [];
  for (const q of items.filter(i => i.cut).sort((x, y) => x.s0 - y.s0)) { const p = B[B.length - 1]; if (p && q.s0 - p.b < 0.6) p.b = Math.max(p.b, q.s1); else B.push({ a: q.s0, b: q.s1, tur: 'bino', nom: '' }); }
  const K = kochalar(doc, g, S).filter(k => !B.some(q => k.a < q.b - 1 && k.b > q.a + 1)), H = [...B, ...K].sort((x, y) => x.a - y.a), seg: Boʻlak[] = [];
  // chiziq boʻylab ketgan (deyarli parallel) koʻchalar: chiziq shu koʻcha ichida yursa — nomi va profil qismi
  const fr = frame(doc.origin), Yon = doc.streets.flatMap(st => { const p = profileById(st.profile), W = profileWidth(p), ax = st.axis.map(q => fr.toLocal(q) as XY); return ax.slice(1).map((r, i) => { const o = ax[i], l = Math.hypot(r[0] - o[0], r[1] - o[1]) || 1, v: XY = [(r[0] - o[0]) / l, (r[1] - o[1]) / l]; return { o, v, l, W, p }; }).filter(e => Math.abs(e.v[0] * g.n[0] + e.v[1] * g.n[1]) < 0.34); });
  const joy = (s: number): { nom: string; k?: PartKind } => {   // ochiq joy: qaysi yer uchastkasi (hovli, maktab, park…) yoki koʻcha
    const q = flip ? g.L - s : s, c: XY = [g.A[0] + g.u[0] * q, g.A[1] + g.u[1] * q];
    for (const e of Yon) {
      const dx = c[0] - e.o[0], dy = c[1] - e.o[1], t = dx * e.v[0] + dy * e.v[1], off = dy * e.v[0] - dx * e.v[1] + e.W / 2; if (t < 0 || t > e.l || off < 0 || off > e.W) continue;
      let w = 0; for (const z of e.p.parts) { w += z.w; if (off <= w + 1e-6) return { nom: e.p.name, k: z.k }; }
    }
    const pl = D?.plots.find(p => insideR(c, [p.r])); if (!pl) return { nom: '' };
    return { nom: !pl.build ? useDef(pl.use).name : !pl.blds.length ? 'Boʻsh uchastka' : ['turar', 'aralash', 'yakka'].includes(pl.use) ? 'Hovli' : useDef(pl.use).name };
  };
  const ochiq = (x: number, y: number, tur: 'hovli' | 'tashqi') => {
    if (y - x < 0.05) return;
    if (tur === 'tashqi') { seg.push({ a: x, b: y, tur, nom: '' }); return; }
    // 1 m qadam bilan: uchastkalar almashgan joyda boʻlinadi; 8 m dan qisqa boʻlak (oʻtish yoʻli, uchastka cheti) qoʻshnisiga qoʻshiladi
    const n = Math.max(1, Math.round(y - x)), R: { a: number; b: number; nom: string; k: boolean }[] = [], Z: Zona[] = [];
    for (let i = 0; i < n; i++) {
      const p = x + (y - x) * i / n, q = x + (y - x) * (i + 1) / n, m = joy((p + q) / 2), l = R[R.length - 1], z = Z[Z.length - 1]; if (l && l.nom === m.nom) l.b = q; else R.push({ a: p, b: q, nom: m.nom, k: !!m.k });
      if (m.k) { if (z && z.k === m.k && Math.abs(z.b - p) < 1e-6) z.b = q; else Z.push({ k: m.k, a: p, b: q }); }
    }
    for (;;) {
      const i = R.length < 2 ? -1 : R.findIndex(r => r.b - r.a < 8 || !r.nom && r.b - r.a < 14); if (i < 0) break;
      const l = R[i - 1], r = R[i + 1], to = !l ? r : !r ? l : l.b - l.a >= r.b - r.a ? l : r; to.a = Math.min(to.a, R[i].a); to.b = Math.max(to.b, R[i].b); R.splice(i, 1);
      for (let j = R.length - 1; j > 0; j--) if (R[j].nom === R[j - 1].nom) { R[j - 1].b = R[j].b; R.splice(j, 1); }
    }
    for (const r of R) seg.push({ a: r.a, b: r.b, tur: r.k ? 'boylab' : tur, nom: r.nom, ...(r.k ? { parts: Z.filter(z => z.b > r.a && z.a < r.b) } : {}) });
  };
  let x = a; const cutAt = (y: number) => { for (const q of site ?? []) if (q > x + 0.05 && q < y - 0.05) { ochiq(x, q, x < site![0] ? 'tashqi' : 'hovli'); x = q; } ochiq(x, y, site && (x + y) / 2 > site[1] ? 'tashqi' : 'hovli'); };
  for (const h of H) { if (h.b <= a || h.a >= b) continue; const ha = Math.max(a, h.a), hb = Math.min(b, h.b); if (ha > x) cutAt(ha); if (hb > x) { seg.push({ ...h, a: Math.max(x, ha), b: hb }); x = hb; } }
  if (b > x) cutAt(b);
  // 1,5 m dan qisqa boʻlak zanjirda oʻqilmaydi — kattaroq qoʻshnisiga qoʻshiladi (bino oʻlchami oʻzgarmaydi)
  for (let i = seg.length - 1; i >= 0; i--) if (seg[i].b - seg[i].a < 1.5 && seg[i].tur !== 'bino' && seg.length > 1) { const N = [seg[i - 1], seg[i + 1]].filter(q => q && q.tur !== 'bino').sort((p, q) => q.b - q.a - (p.b - p.a))[0]; if (N) { N.a = Math.min(N.a, seg[i].a); N.b = Math.max(N.b, seg[i].b); seg.splice(i, 1); } }
  return { g, S, items, site, seg, a, b, L: b - a };
}
/** qatorlarga boʻlish: chegara iloji boricha ochiq joyga tushsin (bino va koʻcha kesilmasin) */
export function qatorlar(a: number, b: number, per: number, n: number, seg: { a: number; b: number; tur: string }[]): [number, number][] {
  const out: [number, number][] = []; let x = a;
  for (let i = 1; i < n; i++) {
    const lo = Math.max(x + 1, b - (n - i) * per), hi = Math.min(x + per, b - 1), mid = Math.max(lo, Math.min(hi, a + (b - a) * i / n));
    // boʻlaklar chegarasi (oʻlcham butun qoladi) — oʻrtadan 25 m gacha; boʻlmasa ochiq joyning oʻrtaga yaqin nuqtasi
    const ch = seg.slice(1).map(q => q.a).filter(v => v >= lo && v <= hi && Math.abs(v - mid) < 25).sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid))[0];
    const F = seg.filter(q => q.tur !== 'bino' && q.tur !== 'kocha').map(q => [Math.max(lo, q.a + 2), Math.min(hi, q.b - 2)] as [number, number]).filter(q => q[1] > q[0]).map(q => Math.max(q[0], Math.min(q[1], mid))).sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid));
    const c = ch ?? F[0] ?? mid; out.push([x, c]); x = c;
  }
  out.push([x, b]); return out;
}

/** binoning koʻrinadigan devorlari: chiziq boʻylab oraliq (s), chiziqdan uzoqligi, burilishi (1 — toʻgʻri qaragan) */
interface Devor { a: number; b: number; d: number; nd: number; len: number; rev: boolean; k: number }
function devorlar(q: KesimHisob, ring: XY[]): Devor[] {
  const g = q.g; let sa = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], r = ring[(i + 1) % ring.length]; sa += p[0] * r[1] - r[0] * p[1]; }
  const out: Devor[] = [], D = (p: XY) => (p[0] - g.A[0]) * g.n[0] + (p[1] - g.A[1]) * g.n[1], S = (p: XY) => q.S((p[0] - g.A[0]) * g.u[0] + (p[1] - g.A[1]) * g.u[1]);
  for (let k = 0; k < ring.length; k++) {
    const p = ring[k], r = ring[(k + 1) % ring.length], ex = r[0] - p[0], ey = r[1] - p[1], len = Math.hypot(ex, ey); if (len < 0.3) continue;
    const nx = (sa > 0 ? ey : -ey) / len, ny = (sa > 0 ? -ex : ex) / len, nd = -(nx * g.n[0] + ny * g.n[1]); if (nd < 0.02 || Math.max(D(p), D(r)) <= 0.05) continue;   // orqa devor yoki chiziqning bu tomoni
    // chiziqqacha qirqish: devorning kesim ortidagi qismi
    let P = p, R = r; const dp = D(p), dr = D(r); if (dp < 0 || dr < 0) { const t = dp / (dp - dr), m: XY = [p[0] + ex * t, p[1] + ey * t]; if (dp < 0) P = m; else R = m; }
    const s0 = S(P), s1 = S(R); out.push({ a: Math.min(s0, s1), b: Math.max(s0, s1), d: (D(P) + D(R)) / 2, nd, len: Math.hypot(R[0] - P[0], R[1] - P[1]), rev: s0 > s1, k });
  }
  return out.sort((x, y) => y.d - x.d);
}
/** qaysi tomonga qaralgan (toʻrt tomon) */
const TOMON = ['Shimolga qarab.', 'Sharqqa qarab.', 'Janubga qarab.', 'Gʻarbga qarab.'];

interface Tartib { N: number; s: number; ustun: boolean; n: number; W: number; Q: [number, number][]; /** qatordagi eng past yer va undan eng baland tom, m */ past: number[]; z: number[]; h: number }
const TOP = 30, BOT = 61, GAP = 6, HEAD = 142, USTUN = 238;
/** masshtab va joylashuv: eng yirik standart masshtab; maʼlumot yuqorida (qator toʻliq enli) yoki chap ustunda (boʻy koʻproq) — qaysi biri sigʻsa, ikkalasi sigʻsa qatorlar eni toʻlaroq boʻlgani */
function tartib(q: KesimHisob, W: number, H: number, mm: number): Tartib {
  const bor = q.items.filter(i => i.kind !== 'daraxt'), yer = q.g.ground.map(p => [q.S(p[0]), p[1]] as XY);
  const past1 = (a: number, b: number) => { const v = yer.filter(p => p[0] >= a - 4 && p[0] <= b + 4).map(p => p[1]); return v.length ? Math.min(...v) : Math.min(...yer.map(p => p[1])); };
  const qur = (N: number, ustun: boolean): Tartib => {
    const s = 1000 * mm / N, w = W - (ustun ? USTUN : 0), n = Math.max(1, Math.ceil(q.L * s / w - 1e-6)); if (n > 3) return { N, s, ustun, n, W: w, Q: [], past: [], z: [], h: 1e9 };
    const Q = qatorlar(q.a, q.b, w / s, n, q.seg), past = Q.map(r => past1(r[0], r[1])), z = Q.map((r, k) => Math.max(12, ...bor.filter(i => i.s1 > r[0] && i.s0 < r[1]).map(i => i.z0 + i.h - past[k])));
    return { N, s, ustun, n, W: w, Q, past, z, h: z.reduce((t, v) => t + v * s + TOP + BOT, 0) + (n - 1) * GAP };
  };
  for (const N of MASSHTAB) {
    const F = [qur(N, false), qur(N, true)].filter(t => t.n <= 3 && t.h <= H - (t.ustun ? 0 : HEAD)); if (F.length) return F.sort((x, y) => q.L * y.s / (y.n * y.W) - q.L * x.s / (x.n * x.W))[0];
  }
  const N = Math.ceil(q.L * 1000 * mm / W / 5000) * 5000; return qur(Math.max(20000, N), false);
}

/** Sahifa: W×H px (varaqdagi 1 mm = mm px); masshtab maxraji va qatorlar soni ham qaytadi. Kesim yoʻq boʻlsa — null */
export function kesimPage(doc: Project, ctx: SheetCtx | null, secId: string, tr: (s: string) => string, o: { w?: number; h?: number; mm?: number; uid?: string } = {}): { svg: string; N: number; n: number } | null {
  const D = aksoDoc(doc), q = kesimHisob(doc, ctx, secId, D); if (!q) return null;
  const W = o.w ?? PW, H = o.h ?? PH, uid = o.uid ?? `ks${secId.replace(/[^\w-]/g, '_')}`, g = q.g, Lb = g.sec.label, T = (k: string, v: Record<string, string | number>) => tf(tr(k), v);
  const inR = (i: SilItem, a: number, b: number) => i.s1 > a && i.s0 < b, F = tartib(q, W, H, o.mm ?? pxmm()), { N, s, n, Q } = F, X0 = F.ustun ? W - F.W : 0, y00 = F.ustun ? 0 : HEAD, free = Math.max(0, H - y00 - F.h);
  const fr = frame(doc.origin), bById = new Map<string, Building>(doc.buildings.map(b => [b.id, b])), used = new Set<string>(), out: string[] = [];
  const path = (d: string, f: string, st = 'none', w = 0, more = '') => (d ? `<path d="${d}" fill="${f}" stroke="${st}"${w ? ` stroke-width="${n2(w)}"` : ''}${more}/>` : '');
  const quti = (a: number, b: number, c: number, d: number) => `M${n2(a)} ${n2(b)}H${n2(c)}V${n2(d)}H${n2(a)}Z`, rect = (a: number, b: number, c: number, d: number, f: string, st = 'none', w = 0) => path(quti(a, b, c, d), f, st, w);
  const mono = (x: number, y: number, v: string, fs: number, c: string, a: 'start' | 'middle' | 'end' = 'middle', w = 500, halo = false) => tx(x, y, v, { fs, c, a, w, halo }).replace('<text ', `<text font-family="${MONO}" `);
  const sil = (nm: string, x: number, y: number, hm: number, fill: string, flip: boolean) => { const u = uaSil(nm); if (!u) return ''; used.add(nm); const k = hm * s / u.h; return `<use href="#${uid}-${nm}" transform="translate(${n2(x)} ${n2(y)}) scale(${(flip ? -k : k).toFixed(4)} ${k.toFixed(4)})" fill="${fill}"/>`; };
  const gz = (x: number) => { const P = g.ground, v = q.S(x); let i = 1; while (i < P.length - 1 && P[i][0] < v) i++; const [a, b] = [P[i - 1], P[i]], t = b[0] > a[0] ? Math.max(0, Math.min(1, (v - a[0]) / (b[0] - a[0]))) : 0; return a[1] + (b[1] - a[1]) * t; };
  const lvOf = (i: SilItem): number[] => { const b = i.kind === 'loyiha' ? bById.get(i.id) : null, L = b ? bLevels(doc.settings, b) : null, f = Math.max(1, i.floors ?? Math.round(i.h / 3.3)); return Array.from({ length: f + 1 }, (_, k) => (L ? L.at(k) : i.h * k / f)); };
  const uzoq = (d: number) => Math.max(0, Math.min(1, d / Math.max(30, g.depth)));

  let y = y00 + free * (n > 1 ? 0.25 : 0.5);
  Q.forEach(([a, b], ri) => {
    const zM = F.z[ri], z00 = F.past[ri], gy = y + TOP + zM * s, y0 = y; y += zM * s + TOP + BOT + GAP + (n > 1 ? free * 0.5 / (n - 1) : 0);
    const X = (v: number) => X0 + (v - a) * s, Y = (z: number) => gy - (z - z00) * s, xL = X(a), xR = X(b), back: string[] = [], front: string[] = [], text: string[] = [], busy: Box[] = [];
    const G: [number, number][] = [[a, gz(a)]]; for (let v = a + 3; v < b; v += 3) G.push([v, gz(v)]); G.push([b, gz(b)]);
    const line = (dy: number) => G.map(([v, z], i) => `${i ? 'L' : 'M'}${n2(X(v))} ${n2(Y(z) + dy)}`).join('');
    const yer = (v0: number, v1: number, dy0: number, dy1: number) => { const P = [v0, ...G.map(p => p[0]).filter(v => v > v0 && v < v1), v1]; return `M${P.map(v => `${n2(X(v))} ${n2(Y(gz(v)) + dy0)}`).join('L')}L${[...P].reverse().map(v => `${n2(X(v))} ${n2(Y(gz(v)) + dy1)}`).join('L')}Z`; };
    /* orqadagi binolar va daraxtlar: uzoqdan yaqinga, uzoqlashgan sari och */
    const orqa = q.items.filter(i => !i.cut && i.kind !== 'daraxt' && inR(i, a, b));
    for (const i of q.items) {
      if (i.cut || !inR(i, a, b)) continue; const t = uzoq(i.d);
      if (i.kind === 'daraxt') {
        // chiziq yonidagi daraxtlar hammasi, uzoqdagilar siyraklashadi (joyiga bogʻliq tanlov — har safar bir xil)
        const k = hash(i.s0 * 0.37 + i.d * 0.71), c = (i.s0 + i.s1) / 2; if (c < a + 1 || c > b - 1 || k > (i.d < 14 ? 1 : i.d < 60 ? 0.34 : 0.12)) continue;
        const j = Math.floor(hash(k * 7.1 + i.s0) * 997); back.push(sil(DARAXT[j % DARAXT.length], X(c), Y(gz(c)), Math.min(12, i.h), mix(j % 2 ? '#9fba86' : '#b3cb9b', '#ffffff', 0.05 + 0.6 * t), j % 2 === 0)); continue;
      }
      const B = i.kind === 'loyiha' ? bById.get(i.id) : undefined, lv = lvOf(i), yt = Y(i.z0 + i.h), yb = Y(Math.min(i.z0, gz((Math.max(a, i.s0) + Math.min(b, i.s1)) / 2))) + 1, qav = (lv[1] - lv[0]) * s, st = mix(LIGHT, '#ffffff', 0.6 * t), sw = 0.9 - 0.4 * t;
      if (!B) {   // atrofdagi mavjud bino
        const x0 = X(Math.max(a, i.s0)), x1 = X(Math.min(b, i.s1)); back.push(rect(x0, yt, x1, yb, mix('#e4dfd4', '#ffffff', 0.55 * t)));
        if (qav > 2.4) back.push(path(lv.slice(1, -1).map(z => `M${n2(x0)} ${n2(Y(i.z0 + z))}H${n2(x1)}`).join(''), 'none', mix(SLAB, '#ffffff', 0.5 * t), 0.5));
        back.push(path(`M${n2(x0)} ${n2(yb)}V${n2(yt)}H${n2(x1)}V${n2(yb)}`, 'none', st, sw)); continue;
      }
      const W0 = devorlar(q, B.footprint.map(p => fr.toLocal(p) as XY)), nr = Math.min(B.nonRes, B.floors), spec = winDef(B.win ?? 'klassik'), seed = strSeed(B.id);
      for (const w of W0) {
        if (w.b <= a || w.a >= b) continue; const x0 = X(w.a), x1 = X(w.b), xx = (r: number) => (w.rev ? x1 - (x1 - x0) * r : x0 + (x1 - x0) * r);
        back.push(rect(x0, yt, x1, yb, mix(mix('#e6e1d6', '#ffffff', Math.min(1, 0.25 + w.nd * 0.75)), '#ffffff', 0.4 * t)));
        if (nr) back.push(rect(x0, Y(i.z0 + (lv[nr] ?? lv[1])), x1, yb, mix('#f1e9da', '#ffffff', 0.4 * t)));
        const nm = w.len >= 2.6 ? Math.max(1, Math.round(w.len / MODUL)) : 0;
        if (qav >= 6 && !B.hall && nm && (x1 - x0) / nm > 3.6) {   // derazalar — sahnadagi qoida bilan; juda qiya devorda faqat qavat chiziqlari
          let d = '';
          for (let f = 0; f < B.floors; f++) for (let j = 0; j < nm; j++) {
            const dk = f < nr, wa = dk ? { on: true, off: 0, wk: 1 } : winAt(B.winPat, j, nm, f, f / Math.max(1, B.floors - 1), seed, w.k); if (!wa.on) continue; const sp = dk ? DOKON : spec;
            const c = (j + 0.5 + wa.off) / nm, hw = sp.w * wa.wk / nm / 2; if (c - hw < 0 || c + hw > 1) continue; const e0 = xx(c - hw), e1 = xx(c + hw), fl = lv[f + 1] - lv[f];
            if (Math.abs(e1 - e0) > 0.5) d += quti(Math.min(e0, e1), Y(i.z0 + lv[f] + Math.min(sp.head, fl - 0.3)), Math.max(e0, e1), Y(i.z0 + lv[f] + sp.sill));
          }
          back.push(path(d, mix(DERAZA, '#ffffff', 0.12 + 0.62 * t)));
        } else if (qav > 2.4) back.push(path(lv.slice(1, -1).map(z => `M${n2(x0)} ${n2(Y(i.z0 + z))}H${n2(x1)}`).join(''), 'none', mix(SLAB, '#ffffff', 0.25 + 0.5 * t), 0.5));
        back.push(path(`M${n2(x0)} ${n2(yb)}V${n2(yt)}H${n2(x1)}V${n2(yb)}`, 'none', st, sw, ' stroke-linejoin="round"'));
      }
    }
    /* yer: tuproq, zonalar tasmasi, chiziq va shtrix */
    front.push(path(yer(a, b, 0, 15), SOIL));
    for (const z of q.seg) {
      const v0 = Math.max(a, z.a), v1 = Math.min(b, z.b); if (v1 <= v0) continue;
      if (z.tur === 'hovli') front.push(path(yer(v0, v1, 0, 3.4), '#dbe8cc'));
      if (z.parts) for (const p of z.parts) { const p0 = Math.max(a, p.a), p1 = Math.min(b, p.b); if (p1 > p0) front.push(path(yer(p0, p1, 0, 4.6), ZONA[p.k])); }
    }
    let hd = ''; for (let v = a; v < b - 6 / s; v += 7 / s) hd += `M${n2(X(v))} ${n2(Y(gz(v)) + 21)}l6 -6`;
    front.push(path(line(0), 'none', INK, 1.1), path(line(15), 'none', INK, 0.7), path(hd, 'none', LIGHT, 0.5));
    /* kesilgan binolar: kontur, yopmalar, qavat raqamlari, poydevor */
    const C = q.items.filter(i => i.cut && inR(i, a, b)).sort((x, z) => x.s0 - z.s0);
    for (const i of C) {
      const x0 = X(Math.max(a, i.s0)), x1 = X(Math.min(b, i.s1)), yt = Y(i.z0 + i.h), yb = Y(i.z0), lv = lvOf(i), fh = lv.length > 2 ? (lv[2] - lv[1]) * s : 99, st = fh >= 11 ? 1 : fh >= 6 ? 2 : fh >= 3 ? 5 : 0, bh = 9;
      let hs = ''; for (let v = x0 - bh; v < x1; v += 5) { const p1 = Math.max(x0, v), p2 = Math.min(x1, v + bh); if (p2 > p1) hs += `M${n2(p1)} ${n2(yb + bh - (p1 - v))}L${n2(p2)} ${n2(yb + bh - (p2 - v))}`; }
      front.push(rect(x0, yb, x1, yb + bh, BASE, INK, 0.7), path(hs, 'none', LIGHT, 0.45), `<g data-sec-cut="${i.kind}">${rect(x0, yt, x1, yb, i.kind === 'atrof' ? '#e2ddd3' : BLD)}</g>`);
      if (lv.length > 2 && fh > 2.4) front.push(path(lv.slice(1, -1).map(z => `M${n2(x0)} ${n2(Y(i.z0 + z))}H${n2(x1)}`).join(''), 'none', SLAB, 0.8));
      front.push(rect(x0, yt, x1, yb, 'none', INK, 1.4));
      if (st && x1 - x0 > 16) for (let k = 1; k < lv.length; k += st) front.push(mono(x0 + 4, (Y(i.z0 + lv[k - 1]) + Y(i.z0 + lv[k])) / 2 + 2.5, String(k), 7, LIGHT, 'start'));
      busy.push({ x0: x0 - 1, y0: yt - 1, x1: x1 + 1, y1: yb });
    }
    /* uchastka chegarasi: yozuv tuproq qatlamida — fasad va qavat yozuvlariga tegmaydi */
    for (const [k, v] of (q.site ?? []).entries()) if (v >= a && v <= b) {
      const x = X(v), t = tr('Uchastka chegarasi'), tl = tw(t, 8.5, 600), en = k === 0 ? x + 5 + tl < xR : x - 5 - tl < xL;
      front.push(path(`M${n2(x)} ${n2(Y(gz(v)) - Math.min(16, zM) * s)}V${n2(gy + 26)}`, 'none', RED, 1.1, ' stroke-dasharray="6 4"')); text.push(tx(en ? x + 5 : x - 5, Y(gz(v)) + 12.4, t, { fs: 8.5, c: RED, w: 600, a: en ? 'start' : 'end' }));
    }
    /* sath belgilari: avval kesilgan binolar, keyin orqadagi yaqin va baland binolar (tomi koʻrinadigan joyda) — yozuvlar bir-biriga tegmasin */
    const yozuv = (x0: number, x1: number, yt: number, l1: string, l2: string, kes: boolean): boolean => {
      const w1 = Math.max(l1 ? l1.length * 5.5 + (kes ? 13 : 0) : 0, tw(l2, 9)), hh = l1 ? 23 : 11, cx = [(x0 + x1 - w1) / 2, x0, x1 - w1].map(v => Math.max(xL, Math.min(xR - w1, v)));
      for (const dy of kes ? [0, 14, 28] : [0]) for (const x of cx) {
        const bx: Box = { x0: x - 2, y0: yt - 4 - hh - dy, x1: x + w1 + 2, y1: yt - 3 - dy }; if (bx.y0 < y0 - 2 || busy.some(z => hit(bx, z, 1.5))) continue; busy.push(bx);
        if (dy) text.push(path(`M${n2(Math.max(x0 + 2, Math.min(x1 - 2, x + 4)))} ${n2(yt)}V${n2(bx.y1 + 1)}`, 'none', INK, 0.6));
        if (l1) text.push((kes ? path(`M${n2(x)} ${n2(yt - 9.6 - dy)}h9l-4.5 4.6z`, '#fff', INK, 0.8) : '') + mono(x + (kes ? 13 : 0), yt - 5.5 - dy, l1, 9, kes ? INK : LIGHT, 'start', 600, true));
        text.push(tx(x, yt - (l1 ? 17 : 5.5) - dy, l2, { fs: 9, c: kes ? TXT : MUT, a: 'start', halo: true })); return true;
      }
      return false;
    };
    // yonma-yon, bir xil balandlikdagi seksiyalarga bitta yozuv; balandlik — binoning oʻz yeridan
    interface Tom { x0: number; x1: number; z: number; h: number; fl: number; d: number }
    const guruh = (L: SilItem[]): Tom[] => { const R: Tom[] = []; for (const i of L) { const p = R[R.length - 1], x0 = X(Math.max(a, i.s0)), x1 = X(Math.min(b, i.s1)), z = i.z0 + i.h; if (p && x0 - p.x1 < 2 && Math.abs(p.z - z) < 0.3 && Math.abs(p.d - i.d) < 25) { p.x1 = Math.max(p.x1, x1); p.d = Math.min(p.d, i.d); } else R.push({ x0, x1, z, h: i.h, fl: i.floors ?? 0, d: i.d }); } return R; };
    for (const z of guruh(C.filter(i => i.kind === 'loyiha'))) yozuv(z.x0, z.x1, Y(z.z), `+${num(z.h, 1)}`, T('${n} qavat', { n: z.fl }), true);
    // tomning koʻrinadigan eng uzun boʻlagi: oldidagi balandroq binolar yopgan joyi chiqarib tashlanadi
    const ochiqTom = (z: Tom): [number, number] | null => {
      let R: [number, number][] = [[z.x0, z.x1]]; for (const i of [...orqa, ...C]) if (i.d < z.d - 1 && i.z0 + i.h > z.z - 1) { const p = X(i.s0), r = X(i.s1); R = R.flatMap(([u, v]) => (r <= u || p >= v ? [[u, v]] : [[u, Math.min(v, p)], [Math.max(u, r), v]]) as [number, number][]).filter(e => e[1] - e[0] > 1); }
      R.sort((u, v) => v[1] - v[0] - (u[1] - u[0])); return R[0] && R[0][1] - R[0][0] > 24 ? R[0] : null;
    };
    const O = guruh(orqa.filter(i => i.kind === 'loyiha').sort((x, z) => x.s0 - z.s0)), eng = Math.max(0, ...O.map(z => z.z)); let sn = 0;
    const bor: Tom[] = [];   // yonidagi teng balandlikdagi tomga yozuv qoʻyilgan boʻlsa — takrorlanmaydi
    for (const z of O.sort((x, w) => (w.z === eng ? 1 : 0) - (x.z === eng ? 1 : 0) || x.d - w.d)) {
      if (sn >= 8 || bor.some(t => t.fl === z.fl && Math.abs(t.z - z.z) < 0.3 && z.x0 < t.x1 + 60 && z.x1 > t.x0 - 60)) continue;
      const e = ochiqTom(z); if (e && yozuv(e[0], e[1], Y(z.z), z.z === eng ? `+${num(z.h, 1)}` : '', T('${n} qavat', { n: z.fl }), false)) { sn++; bor.push(z); }
    }
    /* oldingi reja: odamlar (kesilgan bino ichida emas) */
    let son = 0; for (const p of g.people) { const v = q.S(p.s); if (v < a + 3 || v > b - 3 || C.some(i => v > i.s0 - 1 && v < i.s1 + 1)) continue; front.push(sil(ODAM[son++ % ODAM.length], X(v), Y(gz(v)), 1.75, '#4a4842', p.flip)); }
    /* oʻlchamlar zanjiri va nomlar; qator oxiri ham zanjir belgisi — har qatorning yigʻindisi toʻliq */
    const DY = gy + 38, ticks = new Set<string>();
    for (const z of q.seg) {
      const v0 = Math.max(a, z.a), v1 = Math.min(b, z.b), x0 = X(v0), x1 = X(v1), c = (x0 + x1) / 2; if (v1 - v0 < 0.3) continue; ticks.add(n2(x0)); ticks.add(n2(x1));
      const v = num(v1 - v0, v1 - v0 < 10 ? 1 : 0); if (x1 - x0 > v.length * 5.4 + 3) text.push(mono(c, DY - 4, v, 9, z.tur === 'tashqi' ? LIGHT : '#141414'));
      if (!z.nom) continue; const w = x1 - x0 - 3; for (const fs of [9, 8]) { const L = wrap(tr(z.nom), Math.max(10, w / 0.95), fs); if (L.length > 2 || Math.max(...L.map(l => tw(l, fs))) * 0.95 > w) continue; L.forEach((l, j) => text.push(tx(c, DY + 11 + j * (fs + 1.5), l, { fs, c: z.tur === 'kocha' || z.tur === 'boylab' ? TXT : MUT, a: 'middle' }))); break; }
    }
    text.push(path(`M${n2(xL)} ${n2(DY)}H${n2(xR)}${[...ticks].map(x => `M${x} ${n2(DY - 4)}v8`).join('')}`, 'none', INK, 0.8));
    // qator uchi: davomi keyingi qatorda
    for (const x of [...(ri > 0 ? [xL] : []), ...(ri < n - 1 ? [xR] : [])]) text.push(path(`M${n2(x)} ${n2(gy - Math.min(zM, 16) * s)}V${n2(gy + 26)}`, 'none', LIGHT, 0.8, ' stroke-dasharray="10 3 2 3"'));
    out.push(`<g data-sec-row="${ri + 1}"><clipPath id="${uid}r${ri}"><rect x="${n2(xL - 0.7)}" y="${n2(y0 - 2)}" width="${n2(xR - xL + 1.4)}" height="${n2(gy - y0 + BOT + 2)}"/></clipPath><g clip-path="url(#${uid}r${ri})">${back.join('')}${front.join('')}</g>${text.join('')}</g>`);
  });

  /* maʼlumot: kalit reja, izoh, belgilar, masshtab — yuqorida yoki chap ustunda */
  const KW = F.ustun ? USTUN - 30 : 190, KH = F.ustun ? 200 : 126, h0: string[] = []; let kh = 0;
  if (D) {
    const P = D.site.flat(), xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min((KW - 40) / (x1 - x0), KH / (y1 - y0)), ox = 14 + (KW - 40 - (x1 - x0) * k) / 2; kh = (y1 - y0) * k;
    const oy = F.ustun ? 4 : (KH - kh) / 2, p2 = (p: XY): XY => [ox + (p[0] - x0) * k, oy + (y1 - p[1]) * k], d = (r: XY[]) => `M${r.map(p => p2(p).map(n2).join(' ')).join('L')}Z`, at = (v: number): XY => { const z = q.S(v); return p2([g.A[0] + g.u[0] * z, g.A[1] + g.u[1] * z]); };
    h0.push(path(D.site.map(d).join(''), G1, TITLE, 0.8, ' stroke-linejoin="round" fill-rule="evenodd"'), path(D.blds.map(b => d(b.r)).join(''), G3));
    const e0 = at(q.a - 4 / k), e1 = at(q.b + 4 / k), nx = g.n[0], ny = -g.n[1], ul = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) || 1, ux = (e1[0] - e0[0]) / ul, uy = (e1[1] - e0[1]) / ul;
    h0.push(path(`M${n2(e0[0])} ${n2(e0[1])}L${n2(e1[0])} ${n2(e1[1])}`, 'none', RED, 1.4));
    for (const [i, e] of [e0, e1].entries()) { const tip: XY = [e[0] + nx * 9, e[1] + ny * 9], o2 = i ? 9 : -9; h0.push(path(`M${n2(e[0])} ${n2(e[1])}L${n2(tip[0])} ${n2(tip[1])}`, 'none', RED, 1), path(`M${n2(tip[0] + nx * 4)} ${n2(tip[1] + ny * 4)}L${n2(tip[0] - ny * 2.4)} ${n2(tip[1] + nx * 2.4)}L${n2(tip[0] + ny * 2.4)} ${n2(tip[1] - nx * 2.4)}Z`, RED), tx(e[0] + ux * o2, e[1] + uy * o2 + 3.5, Lb, { fs: 10, w: 600, a: 'middle', c: RED, halo: true })); }
    for (const [, b] of Q.slice(0, -1)) { const m = at(b); h0.push(`<circle cx="${n2(m[0])}" cy="${n2(m[1])}" r="2.6" fill="#fff" stroke="${RED}" stroke-width="1"/>`); }
    h0.push(path(`M${KW - 14} 14L${KW - 10} 0L${KW - 6} 14L${KW - 10} 11Z`, TITLE), tx(KW - 10, 24, tr('Sh'), { fs: 8, w: 600, a: 'middle' }));
  }
  const X1 = F.ustun ? 0 : KW + 34, Y1 = F.ustun ? kh + 34 : 0, W1 = F.ustun ? KW : 380, nb = q.seg.filter(z => z.tur === 'bino').length, nk = q.seg.filter(z => z.tur === 'kocha').length, top = q.items.filter(i => i.kind === 'loyiha' && inR(i, q.a, q.b)).sort((x, z) => z.h - x.h)[0];
  const az = (Math.atan2(g.n[0], g.n[1]) * 180 / Math.PI + 360) % 360, lead = [
    q.site ? T('Kesim chizigʻi uchastkadan ${d} m oʻtadi.', { d: num(q.site[1] - q.site[0]) }) : T('Kesim chizigʻi uzunligi ${d} m.', { d: num(q.L) }), tr(TOMON[Math.round(az / 90) % 4]),
    nb ? T('Kesilgan binolar: ${n} ta.', { n: nb }) : '', nk ? T('Kesib oʻtilgan koʻchalar: ${n} ta.', { n: nk }) : '', top ? T('Eng baland bino ${n} qavat, ${h} m.', { n: top.floors ?? 0, h: num(top.h, 1) }) : ''].filter(Boolean).join(' ');
  const L = para(X1, Y1 + 11, W1, lead, { fs: 12, lh: 17.5, c: TXT }); h0.push(L.svg); let yy = Y1 + 11 + L.h + 4;
  if (n > 1) { const p = para(X1, yy, W1, T('Kesim ${n} qatorda, har qatorning davomi keyingisida.', { n }), { fs: 9.5, lh: 13, c: MUT }); h0.push(p.svg); yy += p.h; }
  const X2 = F.ustun ? 0 : X1 + W1 + 40; let ly = F.ustun ? yy + 14 : 1.5;
  const qator = (sw: (y: number) => string, t: string) => { const ls = wrap(t, F.ustun ? KW - 32 : 230, 10); h0.push(sw(ly), ...ls.map((l, j) => tx(X2 + 32, ly + 9 + j * 13, l, { fs: 10 }))); ly += 19 + (ls.length - 1) * 13; };
  const katak = (f: string, st: string, w: number) => (v: number) => rect(X2, v, X2 + 22, v + 11, f, st, w), yaqin = (k: string) => q.items.some(i => i.kind === k && inR(i, q.a, q.b));
  if (q.items.some(i => i.cut && i.kind === 'loyiha' && inR(i, q.a, q.b))) qator(katak(BLD, INK, 1.4), tr('Kesilgan bino'));
  if (yaqin('loyiha')) qator(v => rect(X2, v, X2 + 22, v + 11, '#ffffff', LIGHT, 0.8) + path([3, 9.2, 15.4].map(x => quti(X2 + x, v + 3.4, X2 + x + 3.6, v + 7.6)).join(''), DERAZA), T('Orqadagi binolar, ${d} m gacha', { d: num(g.depth) }));
  if (yaqin('atrof')) qator(katak('#e4dfd4', LIGHT, 0.8), tr('Mavjud binolar'));
  if (yaqin('daraxt')) { const u = uaSil('T_bulut'); if (u) used.add('T_bulut'); qator(v => (u ? `<use href="#${uid}-T_bulut" transform="translate(${n2(X2 + 11)} ${n2(v + 13)}) scale(${(15 / u.h).toFixed(4)})" fill="#9fba86"/>` : `<circle cx="${n2(X2 + 11)}" cy="${n2(v + 6)}" r="5.5" fill="#9fba86"/>`), tr('Daraxtlar')); }
  if (q.site) qator(v => path(`M${X2} ${n2(v + 6)}h22`, 'none', RED, 1.1, ' stroke-dasharray="6 4"'), tr('Uchastka chegarasi'));
  const cz = chizgich(0, 0, s, F.ustun ? KW * 0.9 : 170, tr);
  h0.push(F.ustun ? tx(0, H - 26, `1 : ${num(N)}`, { fs: 12, w: 600 }) + `<g transform="translate(0 ${H - 4})">${cz.svg}</g>` : tx(W - cz.w - 12, 11, `1 : ${num(N)}`, { fs: 12, w: 600 }) + `<g transform="translate(${n2(W - cz.w - 12)} 33)">${cz.svg}</g>`);
  const defs = uaDefs(uid, used);
  return { N, n, svg: (defs ? `<defs>${defs}</defs>` : '') + h0.join('') + out.join('') };
}

/** Chizmadon materiali: «Loyiha albomi»da butun varaq; kichik katakda chizma oʻz oʻlchamida tuziladi va butunicha kichrayadi (yozuvlar ustma-ust tushmasin) */
export function kesimPlan(doc: Project, ctx: SheetCtx | null, secId: string, tr: (s: string) => string, fit?: { w: number; h: number }): PlanMap | null {
  const mw = fit?.w ?? 391.5, mh = fit?.h ?? 225.4, r = Math.max(1.2, Math.min(2.6, mw / mh)), h = Math.max(480, Math.min(760, PW / r - 12)), mm = Math.max((PW + 12) / mw, (h + 12) / mh), P = kesimPage(doc, ctx, secId, tr, { h, mm }); if (!P) return null;
  return { svg: `<g font-family="Archivo, Arial, sans-serif">${P.svg}</g>`, vb: [-6, -6, PW + 12, h + 12], w: mw, h: mw * (h + 12) / (PW + 12), contain: true, frame: false, mm };
}
