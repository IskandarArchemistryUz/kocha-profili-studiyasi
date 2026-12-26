/**
 * Bogʻshunos — bogʻ yoʻllari tarmogʻi (22.12.2026, egasi: «bogʻ yoʻllari» prototipi).
 * Avval marshrut 3 m li toʻrda izlanardi, mavjud yoʻllar esa keyin nuqtama-nuqta qoʻshilardi: chiziq ilon izi boʻlib chiqar, saqlangan yoʻllar
 * bir-birining chorrahasini oʻchirib yuborar va tarmoq oʻnlab boʻlakka uzilardi.
 * Endi mavjud yoʻllar — aniq chiziqli graf (tugun — chorraha). Marshrut shu graf boʻylab yuradi, toʻrga faqat yangi ulama kerak boʻlgan joyda chiqadi.
 * Har yoʻl tugundan tugungacha chiziladi: mavjud yoʻl oʻz oʻrnida qoladi, yangi yoʻl esa chorrahada tugaydi.
 * Faqat bogʻ uchun: Master reja hovlisi yoʻllari design.ts da, u yerda asos — podyezd va yongʻin yoʻlagi.
 */
import type { Ctx } from './analyze';
import type { VarDef } from './design';
import type { MPoly, Variant, XY } from './types';
import { distance, distLine, len, ptInPoly, ptInRing, simplify, strokeLine } from './grid';
import { crosses, mpArea, nearPoly, nearestOn, nearestPt } from './masofa';

type Yol = Variant['paths'][number];
export interface Od { a: XY; b: XY; f: number; path: XY[]; prd: number; /** manzil — loyiha qoʻshadigan inshoot: yoʻl uning chetida tugaydi */ q?: MPoly }
/** h — OSM turi (footway, pedestrian…), SOHIL — loyihaning yangi sohil yoʻli, KOPRIK — yangi koʻprik */
interface Chiziq { g: XY[]; h: string }
const SOHIL = 'sohil', KOPRIK = 'koprik', YANGI = 'yangi';

/** Oʻlchamlar (T — loyiha qoidasi), m */
const TASHQI = 3;        // koʻcha boʻyi yoʻli chegaradan shuncha chiqib qaytsa — uzilmaydi
const TUT = 1.5;         // yoʻl uchi boshqa yoʻlga shundan yaqin — tutashgan
const QADAM = 3;         // graf nuqtalari orasi: yangi yoʻl mavjud yoʻlga istalgan joyidan ulana olsin
const ULASH = 8;         // grafdan toʻrga chiqish yoki unga qaytish «narxi»: yangi yoʻl ≥ 16 m tejamasa, mavjud yoʻldan yuriladi
const QAMROV = { A: 18, B: 18, C: 26 };   // boshqa yoʻldan shundan uzoqdagi mavjud yoʻl saqlanadi (har nuqtadan yoʻlgacha ≤ 35 m; tabiiy variantda siyrakroq)
const KOL_MIN = 500;     // shundan kichik suv havzasi atrofida sohil yoʻli qilinmaydi, m²
const DAVOM = Math.cos(35 * Math.PI / 180);   // chorrahada shundan kam burilgan yoʻl — bitta xiyobonning davomi
const OXIR = 40;         // xiyobonning shundan qisqa oxirgi boʻlagi kesib tashlanmaydi, m
const HALQA = 300;       // haykal, favvora yoki maydon atrofidagi dumaloq halqa shundan qisqa: yaxlit va bir xil enda boʻladi, m
const KICHIK = 100;      // shundan qisqa halqa (gulzor yoki haykal aylanasi) bir chetidan foydalanilsa ham butun qoladi: chorak yoy yoʻl emas, kesik joy boʻlib koʻrinadi, m
const YETDI = 0.5;       // yoʻl cheti bilan maydoncha orasida shundan koʻp maysa qolsa — qisqa kirish yoʻli chiziladi, m
const AYLANMA = 1.2;     // mavjud yoʻllar boʻylab toʻgʻriroq yurish mumkin boʻlsa, marshrut umumiy yoʻlga qoʻshilish uchun undan shuncha martadan koʻp aylanib oʻtmaydi (piyoda baribir toʻgʻrisidan yuradi)
const BURUN = 15;        // … va shundan koʻp metr uzaymaydi: darvozadan maydonga toʻgʻri xiyobon turganda marshrut yonidagi yoʻldan oʻtmaydi, m
const KESMA = 1.45;      // eng toʻgʻri mavjud yoʻl ham havo chizigʻidan shuncha marta uzun boʻlsa — yangi toʻgʻri yoʻlga arziydi
const SUVBOYI = 40;      // suv boʻylab shundan qisqa ketgan mavjud yoʻl sohil yoʻli hisoblanmaydi, m
const SILJISH = 0.4;     // xaritadagi siniq chiziq ravonlashtirilganda oʻz oʻrnidan shundan koʻp siljimaydi, m
const YONMA = 8;         // sohil yoʻli mavjud yoʻlga shundan yaqin (yoki mavjud yoʻl u bilan suv orasida) boʻlsa — alohida chizilmaydi, mavjudi sohil yoʻli boʻladi

const uzoq = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ora = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const kalit = (p: XY) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;
const zich = (g: XY[], st: number): XY[] => { const o: XY[] = [g[0]]; for (let i = 1; i < g.length; i++) { const n = Math.max(1, Math.ceil(uzoq(g[i - 1], g[i]) / st)); for (let k = 1; k <= n; k++) o.push(ora(g[i - 1], g[i], k / n)); } return o; };
/** ortiqcha nuqtalarsiz chiziq; bosh va oxiri bitta nuqtada boʻlgan halqa ikki yarimga boʻlib olinadi (aks holda bitta nuqtaga yigʻilib qolardi) */
const sodda = (g: XY[], e = 0.02): XY[] => { const h = g.length >> 1; return h > 1 && uzoq(g[0], g[g.length - 1]) < 0.01 ? [...simplify(g.slice(0, h + 1), e), ...simplify(g.slice(h), e).slice(1)] : simplify(g, e); };
/** a–b va c–d kesishgan joy: ikkala kesmadagi ulushi */
function kesish(a: XY, b: XY, c: XY, d: XY): [number, number] | null {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx; if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}

/** Chiziqning hudud ichidagi qismlari: chiqish joyi aynan chegara chizigʻida; chegaradan ≤ 3 m chiqib qaytgan joy uzilmaydi */
function ichki(g: XY[], B: XY[]): XY[][] {
  const H = [...B, B[0]], R: { g: XY[]; ich: boolean }[] = []; let cur: XY[] = [g[0]];
  const yop = () => { if (cur.length > 1) R.push({ g: cur, ich: ptInRing(ora(cur[0], cur[1], 0.5), B) }); };
  for (let i = 1; i < g.length; i++) {
    const T: number[] = []; for (let k = 0; k < B.length; k++) { const x = kesish(g[i - 1], g[i], H[k], H[k + 1]); if (x) T.push(x[0]); }
    for (const t of T.sort((p, q) => p - q)) { const q = ora(g[i - 1], g[i], t); if (uzoq(q, cur[cur.length - 1]) > 1e-6) cur.push(q); yop(); cur = [q]; }
    if (uzoq(g[i], cur[cur.length - 1]) > 1e-6) cur.push(g[i]);
  }
  yop();
  const out: XY[][] = []; let o: XY[] = [];
  R.forEach((r, i) => {
    if (r.ich || (o.length && R[i + 1]?.ich && zich(r.g, 1).every(q => distLine(q, H) <= TASHQI))) o.push(...(o.length ? r.g.slice(1) : r.g));
    else if (o.length) { out.push(o); o = []; }
  });
  if (o.length) out.push(o);
  return out;
}

/** Tugunlash: kesishgan joy ikkala chiziqqa uch boʻlib qoʻshiladi, boshqa yoʻlga ≤ 1,5 m yetmagan uch unga yetkaziladi */
function tugunla(L: Chiziq[]): Chiziq[] {
  const son = new Map<string, number>(); for (const l of L) for (const k of new Set(l.g.map(kalit))) son.set(k, (son.get(k) ?? 0) + 1);
  const qosh: { s: number; t: number; q: XY }[][] = L.map(() => []), bosh: (XY | null)[] = L.map(() => null), oxir: (XY | null)[] = L.map(() => null);
  const E = 1e-6, ichda = (t: number) => t > E && t < 1 - E;
  for (let i = 0; i < L.length; i++) for (let j = i; j < L.length; j++) { const A = L[i].g, D = L[j].g;
    for (let s = 1; s < A.length; s++) for (let r = i === j ? s + 2 : 1; r < D.length; r++) {
      const a = A[s - 1], b = A[s], c = D[r - 1], d = D[r];
      if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) < Math.min(a[0], b[0]) || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.max(c[1], d[1]) < Math.min(a[1], b[1])) continue;
      const x = kesish(a, b, c, d); if (!x || (!ichda(x[0]) && !ichda(x[1]))) continue;
      const q = !ichda(x[0]) ? (x[0] < 0.5 ? a : b) : !ichda(x[1]) ? (x[1] < 0.5 ? c : d) : ora(a, b, x[0]);
      if (ichda(x[0])) qosh[i].push({ s, t: x[0], q }); if (ichda(x[1])) qosh[j].push({ s: r, t: x[1], q });
    } }
  L.forEach((l, i) => { for (const uch of [0, 1]) { const e = uch ? l.g[l.g.length - 1] : l.g[0]; if ((son.get(kalit(e)) ?? 0) > 1) continue;
    let bd = TUT, bj = -1, bs = 0, bt = 0, bq: XY = e;
    L.forEach((o, j) => { if (j === i) return; for (let s = 1; s < o.g.length; s++) { const a = o.g[s - 1], b = o.g[s], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((e[0] - a[0]) * dx + (e[1] - a[1]) * dy) / (dx * dx + dy * dy || 1e-9))), q = ora(a, b, t), d = uzoq(q, e); if (d < bd) { bd = d; bj = j; bs = s; bt = t; bq = q; } } });
    if (bj < 0) continue; const q = ichda(bt) ? bq : bt < 0.5 ? L[bj].g[bs - 1] : L[bj].g[bs];
    if (ichda(bt)) qosh[bj].push({ s: bs, t: bt, q }); if (kalit(q) !== kalit(e)) { if (uch) oxir[i] = q; else bosh[i] = q; } } });
  return L.map((l, i) => { const g: XY[] = bosh[i] ? [bosh[i]!] : []; g.push(l.g[0]);
    for (let s = 1; s < l.g.length; s++) { for (const { q } of qosh[i].filter(v => v.s === s).sort((a, b) => a.t - b.t)) g.push(q); g.push(l.g[s]); }
    if (oxir[i]) g.push(oxir[i]!); return { h: l.h, g: g.filter((q, k) => !k || kalit(q) !== kalit(g[k - 1])) }; }).filter(l => l.g.length > 1);
}

/** Koʻl chetidan off metr uzoqlikdagi silliq chiziq (halqa): botiq burchakda oʻzini kesgan qism tashlanadi, qavariq burchakda yoy */
function chetdan(r: XY[], off: number): XY[] {
  let s = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; });
  const H = [...r, r[0]], tash = s > 0 ? -1 : 1, N = r.map((p, i) => { const q = r[(i + 1) % r.length], l = uzoq(p, q) || 1; return [-(q[1] - p[1]) / l * tash, (q[0] - p[0]) / l * tash] as XY; }), o: XY[] = [];
  r.forEach((p, i) => { const q = r[(i + 1) % r.length], n0 = N[(i + r.length - 1) % r.length], n = N[i], burch = Math.atan2(n0[0] * n[1] - n0[1] * n[0], n0[0] * n[0] + n0[1] * n[1]), m = Math.ceil(Math.abs(burch) * off / 2);
    for (let k = 1; k < m; k++) { const a = Math.atan2(n0[1], n0[0]) + burch * k / m; o.push([p[0] + Math.cos(a) * off, p[1] + Math.sin(a) * off]); }
    for (const c of zich([p, q], 2)) o.push([c[0] + n[0] * off, c[1] + n[1] * off]); });
  return o.filter(q => distLine(q, H) > off - 0.05);
}
/** Sohil yoʻli: suv chetidan off m da; mavjud yoʻl yonma-yon ketgan joyda chizilmaydi, uchi oʻsha yoʻlga ravon qoʻshiladi (yon — oʻsha joylar: mavjud yoʻl sohil yoʻli vazifasini oladi) */
function sohilYoli(C: Ctx, off: number, mavjud: XY[][]): { yangi: XY[][]; yon: { p: XY; u: XY }[] } {
  const out: XY[][] = [], yonma: { p: XY; u: XY }[] = [], dKan = distance(C.G, C.canal), uy = nearPoly(C.blds.flat()), kol = nearPoly(C.lakes.flat());
  const yaqin = (q: XY, r = YONMA) => { let m: XY | null = null, bd = r; for (const l of mavjud) { if (distLine(q, l) >= bd) continue; m = nearestOn(q, l); bd = uzoq(m, q); } return m; };
  const joy = (q: XY) => { const k = C.G.idx(q[0], q[1]); return k >= 0 && ptInRing(q, C.boundary) && dKan[k] > 7 && uy(q, 2) >= 2 && kol(q, off) >= off - 0.3; };
  for (const pg of C.lakes.flat()) {
    let a = 0; pg[0].forEach((p, i) => { const q = pg[0][(i + 1) % pg[0].length]; a += p[0] * q[1] - q[0] * p[1]; }); if (Math.abs(a / 2) < KOL_MIN) continue;
    const R = zich([...chetdan(pg[0], off)].filter((q, i, l) => !i || uzoq(q, l[i - 1]) > 0.3), 3); if (R.length < 6) continue;
    // mavjud yoʻl suv bilan sohil yoʻli orasidan (qirgʻoqqa yaqinroq) ketgan joy ham yonma-yon; qirgʻoqqa koʻndalang kelgan yoʻl hisobga kirmaydi: unda eng yaqin nuqta siljimaydi
    const n = R.length, ich = R.map(q => yaqin(nearestPt(q, [pg]), off + 3)), M = R.map((q, i) => { const a = ich[i], b = ich[(i + 1) % n], c = ich[(i + n - 1) % n]; return yaqin(q) ?? (a && ((b && uzoq(a, b) > 1.5) || (c && uzoq(a, c) > 1.5)) ? a : null); }), yon = M.map(Boolean), bor = R.map(joy);
    // boshqa yoʻl bilan ≥ 25 m yonma-yon — takror; qisqa yaqinlashish (kesishish) — chorraha
    const holat = R.map(() => 1), boshla = Math.max(0, yon.findIndex((v, i) => !v && yon[(i + 1) % n]));
    for (let i = 0; i < n;) { const k = (boshla + 1 + i) % n; if (!yon[k]) { i++; continue; } let j = 0; while (j < n && yon[(k + j) % n]) j++; if (j * 3 >= 25) for (let q = 0; q < j; q++) { const m = (k + q) % n, a = R[(m + n - 1) % n], b = R[(m + 1) % n], l = uzoq(a, b) || 1; holat[m] = 0; yonma.push({ p: uzoq(M[m]!, R[m]) < YONMA ? R[m] : M[m]!, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }); } i += j; }
    bor.forEach((v, i) => { if (!v) holat[i] = 0; });
    if (holat.every(Boolean)) { out.push([...R, R[0]]); continue; }
    const st = holat.findIndex((v, i) => v && !holat[(i + n - 1) % n]); if (st < 0) continue;
    for (let i = 0; i < n;) { if (!holat[(st + i) % n]) { i++; continue; } let g: XY[] = []; const i0 = i; while (i < n && holat[(st + i) % n]) { g.push(R[(st + i) % n]); i++; } if (len(g) < 25) continue;
      // uchi mavjud yoʻl yonida toʻxtagan boʻlsa — yoʻnalishi boʻyicha oldinroqdagi nuqtasiga qoʻshiladi
      for (const [k, d] of [[(st + i0 + n - 1) % n, -1], [(st + i) % n, 1]] as const) { if (!yon[k]) continue; const e = d > 0 ? g[g.length - 1] : g[0], f = d > 0 ? g[g.length - 2] : g[1], u: XY = [e[0] - f[0], e[1] - f[1]], l = uzoq(e, f) || 1, q = yaqin([e[0] + u[0] / l * 6, e[1] + u[1] / l * 6]) ?? yaqin(R[k]); if (q) g = d > 0 ? [...g, q] : [q, ...g]; }
      out.push(g); }
  }
  return { yangi: out, yon: yonma };
}

class Uyum { k: number[] = []; v: number[] = []; get size() { return this.k.length; }
  push(n: number, d: number) { const { k, v } = this; let i = k.length; k.push(n); v.push(d); while (i > 0) { const p = (i - 1) >> 1; if (v[p] <= d) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = n; v[i] = d; }
  pop(): [number, number] { const { k, v } = this, r: [number, number] = [k[0], v[0]], n = k.pop()!, d = v.pop()!, m = k.length; if (m) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && v[c + 1] < v[c]) c++; if (v[c] >= d) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = n; v[i] = d; } return r; } }
const MOV: [number, number, number][] = ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [1, 2], [-2, 1], [-1, 2], [2, -1], [1, -2], [-2, -1], [-1, -2]] as [number, number][]).map(([a, b]) => [a, b, Math.hypot(a, b)]);

export interface TarmoqIn {
  C: Ctx; vd: VarDef; tarixiy: boolean;
  /** toʻr: yurish mumkin boʻlgan kataklar va 1 m narxi */
  ok: Uint8Array; pen: Float32Array; nishab: (g: number) => number;
  gates: XY[]; bridges: Variant['bridges'];
  /** darvoza ↔ manzil juftlari: b — manzil markazi */
  ods: Od[];
  /** nishab boʻyicha boʻlaklab qoʻshish (zina, rampa); mavjud — xaritadagi yoʻl boʻlsa, uning turi */
  qosh: (out: Yol[], g: XY[], tier: Yol['tier'], w: number, mavjud?: string) => void;
}

/** Yoʻl tarmogʻi: paths — tugundan tugungacha yoʻllar; ods ning marshruti va prd si shu yerda toʻldiriladi */
export function bogTarmogi({ C, vd, tarixiy, ok, pen, nishab, gates, bridges, ods, qosh }: TarmoqIn): Yol[] {
  const G = C.G, nx = G.nx, nG = G.n, B = C.boundary, saqla = vd.keepExist, uylar = C.blds.flat(), maydon: MPoly = [...C.playgrounds, ...C.pitches].flat();
  // ---- 1. mavjud yoʻllar grafi (loyihaning sohil yoʻli va koʻpriklari bilan) ----
  const eski = C.paths.flatMap(p => ichki(p.g, B).map(g => ({ g, h: p.h })));
  const off = vd.id === 'B' ? 6 : 9, sohil = vd.promenade ? sohilYoli(C, off, eski.map(l => l.g)) : { yangi: [], yon: [] };
  const L = tugunla([...eski, ...sohil.yangi.map(g => ({ g, h: SOHIL })), ...bridges.map(b => ({ g: b.g, h: KOPRIK }))]);
  L.filter(l => l.h === KOPRIK).forEach((l, i) => { bridges[i].g = [l.g[0], l.g[l.g.length - 1]]; });   // uchi yoʻlga ≤ 1,5 m yetmagan koʻprik uzaytirildi
  const P: XY[] = [], id = new Map<string, number>(), nuq = (q: XY) => { const k = kalit(q); let i = id.get(k); if (i == null) { i = P.length; P.push(q); id.set(k, i); } return i; };
  // qirralar: [qoʻshni, narx, tur]; 0…nG−1 — toʻr kataklari, undan keyin — graf nuqtalari
  const bogl = new Map<number, [number, number, string][]>(), N = () => nG + P.length;
  const ula = (a: number, b: number, c: number, h: string) => { for (const [x, y] of [[a, b], [b, a]]) { const l = bogl.get(x); if (l) { if (!l.some(e => e[0] === y)) l.push([y, c, h]); } else bogl.set(x, [[y, c, h]]); } };
  // balandlik katak markazlari orasida silliq olinadi: 3 m li katakdan zinapoya boʻlib, tekis mavjud yoʻl ham «tik» koʻrinardi
  // Chetda oxirgi katak balandligi saqlanadi. Bitta ustun yoki qatorda ham indeks toʻrdan chiqmaydi.
  const E = (p: XY) => {
    const x = Math.max(0, Math.min(nx - 1, (p[0] - G.x0) / G.step - 0.5));
    const y = Math.max(0, Math.min(G.ny - 1, (p[1] - G.y0) / G.step - 0.5));
    const i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j;
    const row = (r: number) => C.E[r * nx + i] * (1 - s) + C.E[r * nx + Math.min(nx - 1, i + 1)] * s;
    return row(j) * (1 - t) + row(Math.min(G.ny - 1, j + 1)) * t;
  };
  const qiya = (a: XY, b: XY) => { const g = Math.abs(E(a) - E(b)) / Math.max(1, uzoq(a, b)) * 100; return nishab(Number.isFinite(g) ? g : 0); };
  // qoʻpol relyef mavjud yoʻlni «yurib boʻlmaydi» deb koʻrsatolmaydi: u yerda hozir ham yurishadi
  const qiyaM = (a: XY, b: XY) => Math.min(qiya(a, b), C.rough ? 1.6 : Infinity);
  const bolim = new Set<string>();
  for (const l of L) for (let i = 1; i < l.g.length; i++) { const a = nuq(l.g[i - 1]), b = nuq(l.g[i]), s = a < b ? `${a} ${b}` : `${b} ${a}`; if (a === b || bolim.has(s)) continue; bolim.add(s);
    const n = Math.max(1, Math.ceil(uzoq(P[a], P[b]) / QADAM)), k = l.h === SOHIL || l.h === KOPRIK ? Math.max(vd.exist, 0.6) : vd.exist; let o = a;
    for (let q = 1; q <= n; q++) { let c = b; if (q < n) { c = P.length; P.push(ora(P[a], P[b], q / n)); } ula(nG + o, nG + c, uzoq(P[o], P[c]) * k * (l.h === SOHIL || l.h === KOPRIK ? qiya : qiyaM)(P[o], P[c]), l.h); o = c; } }
  const nGraf = P.length, daraja = (v: number) => (bogl.get(v) ?? []).filter(e => e[2] !== YANGI).length;
  const boshi = new Set<number>(); for (let i = 0; i < nGraf; i++) if (daraja(nG + i) === 1) boshi.add(nG + i);   // mavjud yoʻlning boshi berk uchi yoki kirish
  // grafdan toʻrga chiqish: nuqta atrofidagi 3 × 3 katak
  const atrof = (q: XY, r = 1) => { const o: number[] = [], i0 = Math.floor((q[0] - G.x0) / G.step), j0 = Math.floor((q[1] - G.y0) / G.step); for (let j = Math.max(0, j0 - r); j <= Math.min(G.ny - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i0 + r); i++) if (ok[j * nx + i]) o.push(j * nx + i); return o; };
  const mk = (k: number): XY => (k < nG ? [G.cx(k % nx), G.cy((k / nx) | 0)] : P[k - nG]);
  for (let i = 0; i < nGraf; i++) for (const k of atrof(P[i])) ula(nG + i, k, uzoq(P[i], mk(k)) * pen[k] * qiya(P[i], mk(k)) + ULASH, YANGI);
  // langar — darvoza yoki manzil: grafda boʻlsa oʻsha tugun, aks holda alohida nuqta; ichida turgan maydoncha yoki bino chetigacha yetish kifoya
  const qobiq = new Map<number, MPoly>(), egasi = new Map<MPoly[number], number>();
  const langar = (q: XY, joy?: MPoly): number => { if (!joy) for (let i = 0; i < nGraf; i++) if (uzoq(P[i], q) < 0.6) return nG + i;
    // ichma-ich maydonlarda (yugurish yoʻlagi ichidagi futbol) — tashqisi, hammasiga bitta kirish
    const k0 = id.get(kalit(q)); if (k0 != null) return nG + k0; const sh = joy ?? [...maydon, ...uylar].filter(r => ptInPoly(q, r)).sort((a, b) => mpArea([b]) - mpArea([a])).slice(0, 1), e0 = sh.length ? egasi.get(sh[0]) : undefined; if (e0 != null) return e0;
    const i = P.length, v = nG + i; id.set(kalit(q), i); P.push(q); if (sh.length) egasi.set(sh[0], v);
    if (sh.length) { // maydoncha yoki bino — markaziga emas, eng qulay chetigacha boriladi
      qobiq.set(v, sh); const d = nearPoly(sh); for (let j = 0; j < nGraf; j++) { const m = d(P[j], 4); if (m < 4) ula(v, nG + j, m, YANGI); }
      // chetigacha boʻlgan oxirgi qadam bino burchagini kesmasin va suvdan oʻtmasin (koʻpriksiz oroldagi binoga yoʻl chizilmaydi)
      const boshqa = [...uylar.filter(r => !sh.includes(r)), ...(joy ? [] : C.lakes.flat())], ochiq = (k: number) => !crosses(mk(k), nearestPt(mk(k), sh), boshqa);
      let l: number[] = []; for (let c = 2.2; !l.length && c < 40; c += 3) l = [...Array(nG).keys()].filter(k => ok[k] && d(mk(k), c) < c && ochiq(k)); for (const k of l) ula(v, k, d(mk(k), 40) * pen[k], YANGI); return v; }
    for (let j = 0; j < nGraf; j++) if (uzoq(P[j], q) < 5) ula(v, nG + j, uzoq(P[j], q) + ULASH, YANGI);
    let r = 1, l = atrof(q); while (!l.length && r < 14) l = atrof(q, ++r); for (const k of l) ula(v, k, uzoq(q, mk(k)) * pen[k], YANGI); return v; };
  const dar = gates.map(g => langar(g)), odL = ods.map(o => [langar(o.a), langar(o.b, o.q)] as [number, number]);

  // ---- 2. marshrutlar: kuchli oqim birinchi, keyingilari uning yoʻliga qoʻshiladi ----
  const n = N(), oqim = new Map<number, number>(), bor = new Uint8Array(n), qk = (a: number, b: number) => (a < b ? a * n + b : b * n + a);
  const dist = new Float64Array(n), prev = new Int32Array(n);
  /** graf — faqat mavjud yoʻllar boʻylab; yoq — taqiqlangan qirralar; beta — umumiy yoʻl chegirmasi; yangi — berilsa, yangi ulama faqat shu qirralardan (va tarmoqda bor boʻlganidan).
   *  Tarmoqqa kirgan yangi yoʻl keyingi marshrutlar uchun mavjud yoʻl bilan teng (undan chiqish ham xuddi shunday «narx»li): aks holda uning yonidan yana bitta yangi yoʻl chizilardi */
  const izla = (src: number[], goal: (v: number) => boolean, o: { graf?: boolean; yoq?: Set<number>; beta?: number; yangi?: Set<number> } = {}): number[] | null => { const beta = o.beta ?? vd.beta;
    dist.fill(Infinity); prev.fill(-1); const H = new Uyum(); for (const s of src) { dist[s] = 0; H.push(s, 0); }
    const qadam = (u: number, v: number, du: number, c: number, yangi: boolean) => { if (o.yoq?.has(qk(u, v))) return; const t = bor[u] === 1 && bor[v] === 1 && oqim.has(qk(u, v)); if (t) c = (yangi ? uzoq(mk(u), mk(v)) * vd.exist : c) * (1 - beta); else if (yangi) { if (o.yangi && !o.yangi.has(qk(u, v))) return; if (u < nG && v < nG && (bor[u] || bor[v])) c += ULASH; } const d = du + c; if (d < dist[v]) { dist[v] = d; prev[v] = u; H.push(v, d); } };
    while (H.size) { const [u, du] = H.pop(); if (du > dist[u]) continue; if (goal(u) && prev[u] >= 0) { const r = [u]; while (prev[r[r.length - 1]] >= 0) r.push(prev[r[r.length - 1]]); return r.reverse(); }
      if (prev[u] >= 0 && qobiq.has(u)) continue;   // bino yoki maydoncha — manzil, ichidan oʻtib ketilmaydi
      for (const [v, c, h] of bogl.get(u) ?? []) if (!o.graf || h !== YANGI) qadam(u, v, du, c, h === YANGI);
      if (u >= nG || o.graf) continue; const ui = u % nx, uj = (u / nx) | 0;
      for (const [di, dj, dl] of MOV) { const vi = ui + di, vj = uj + dj; if (vi < 0 || vj < 0 || vi >= nx || vj >= G.ny) continue; const v = vj * nx + vi; if (!ok[v]) continue;
        if (di * dj === 2 || di * dj === -2) { const m = (uj + (Math.abs(dj) === 2 ? dj / 2 : 0)) * nx + ui + (Math.abs(di) === 2 ? di / 2 : 0); if (!ok[m]) continue; }
        const d = G.step * dl, g = Math.abs(C.E[u] - C.E[v]) / d * 100; qadam(u, v, du, d * (pen[u] + pen[v]) / 2 * (g > 0 ? nishab(g) : 1), true); } }
    return null; };
  /** binoga birinchi yetgan yoʻl uning kirishini belgilaydi: keyingi marshrutlar ham shu kirishdan (aks holda yoʻllar binoning ikki tomonida uzilib qolardi) */
  const kirish = (r: number[]) => { for (const [v, u] of [[r[0], r[1]], [r[r.length - 1], r[r.length - 2]]]) { if (!qobiq.has(v)) continue; const e = bogl.get(v)!.filter(q => q[0] === u); for (const [q] of bogl.get(v)!) if (q !== u) bogl.set(q, bogl.get(q)!.filter(t => t[0] !== v)); bogl.set(v, e); } };
  const yoz = (r: number[], f: number) => { kirish(r); for (let i = 1; i < r.length; i++) { const k = qk(r[i - 1], r[i]); oqim.set(k, (oqim.get(k) ?? 0) + f); bor[r[i - 1]] = bor[r[i]] = 1; } };
  const juft = new Map<string, { a: number; b: number; f: number; o: Od[] }>();   // bir darvozadan bir manzilga — bitta marshrut
  ods.forEach((o, i) => { const [a, b] = odL[i]; if (a === b) return; const k = `${a} ${b}`, e = juft.get(k) ?? { a, b, f: 0, o: [] }; e.f += o.f; e.o.push(o); juft.set(k, e); });
  const manzil = new Set<number>(dar), qoshni = (v: number) => (bogl.get(v) ?? []).filter(e => e[2] !== YANGI);
  /** dumaloq halqalar: chorrahadan chiqib, mavjud yoʻl boʻylab chapga bir tekis burilib, shu chorrahaga qaytadigan aylana (nurlar tashqariga ham, ichkariga ham ketishi mumkin) */
  const halqalar: number[][] = [];
  { const kor = new Set<number>(), bur = (a: number, b: number, c: number) => { const p = mk(a), q = mk(b), r = mk(c), x = q[0] - p[0], y = q[1] - p[1], z = r[0] - q[0], t = r[1] - q[1]; return Math.atan2(x * t - y * z, x * z + y * t) * 180 / Math.PI; };
    const mumkin = (t: number) => t > -12 && t < 75, eskiQ = (v: number) => qoshni(v).filter(e => e[2] !== SOHIL && e[2] !== KOPRIK).map(e => e[0]);
    for (let s = nG; s < nG + nGraf; s++) { if (eskiQ(s).length < 3) continue; for (const b of eskiQ(s)) { const r = [s, b]; let l = uzoq(mk(s), mk(b)), yopiq = false; if (kor.has(s * n + b)) continue;
      while (l < HALQA) { const u = r[r.length - 2], v = r[r.length - 1]; let c = -1, ct = -Infinity; for (const q of eskiQ(v)) { const t = q === u ? 180 : bur(u, v, q); if (mumkin(t) && t > ct) { ct = t; c = q; } } if (c < 0) break; l += uzoq(mk(v), mk(c)); if (c === s) { yopiq = mumkin(bur(v, s, b)); break; } if (r.includes(c)) break; r.push(c); }
      if (!yopiq || l >= HALQA) continue; const yuza = r.reduce((q, v, i) => { const p = mk(v), t = mk(r[(i + 1) % r.length]); return q + (p[0] * t[1] - t[0] * p[1]) / 2; }, 0); if (4 * Math.PI * yuza / (l * l) < 0.8) continue;
      halqalar.push(r); r.forEach((v, i) => kor.add(v * n + r[(i + 1) % r.length])); } } }
  const uzun = (r: number[]) => len(r.map(mk)), yurish: { r: number[]; o: Od[] }[] = [];
  const belgila = (r: number[], O: Od[]) => { const g = r.map(mk), p = len(g) / Math.max(10, uzoq(g[0], g[g.length - 1])); for (const o of O) { o.path = g; o.prd = p; } };
  for (const j of [...juft.values()].sort((x, y) => y.f - x.f)) { let r = izla([j.a], v => v === j.b); if (!r) continue;
    // umumiy yoʻl juda aylanma boʻlsa — mavjud yoʻllar boʻylab toʻgʻrirogʻi; yangi yoʻl bunga qoʻshilmaydi: boʻsh joyda yonma-yon chiziqlar koʻpayib ketardi
    const h = uzoq(mk(j.a), mk(j.b)), chek = (l: number) => Math.min(AYLANMA * l + 1, l + BURUN);
    if (uzun(r) > chek(h)) { const yangi = new Set(r.slice(1).map((v, i) => qk(r![i], v))), k = izla([j.a], v => v === j.b, { beta: 0.1, yangi }); if (k && uzun(r) > chek(uzun(k))) { const y = izla([j.a], v => v === j.b, { beta: vd.beta / 2, yangi }); r = y && uzun(y) <= chek(uzun(k)) ? y : k; }
      if (uzun(r) > KESMA * h + 20) { const t = izla([j.a], v => v === j.b, { beta: vd.beta / 2 }); if (t && uzun(r) > AYLANMA * uzun(t)) r = t; } }
    yoz(r, j.f); manzil.add(j.b); belgila(r, j.o); yurish.push({ r, o: j.o }); }

  // ---- 3. saqlanadigan mavjud yoʻllar ----
  const qosh2 = (): Map<number, number[]> => { const A = new Map<number, number[]>(); for (const k of oqim.keys()) { const a = Math.floor(k / n), b = k % n; (A.get(a) ?? A.set(a, []).get(a)!).push(b); (A.get(b) ?? A.set(b, []).get(b)!).push(a); } return A; };
  const ushla = (r: number[]) => yoz(r, 0);
  /** grafning hali olinmagan zanjirlari: chorraha, uch yoki tarmoqdagi tugundan shundaygacha */
  const zanjir = (): number[][] => { const o: number[][] = [], kor = new Set<number>(), uz = (v: number) => bor[v] === 1 || qoshni(v).length !== 2, bosh = [...Array(nGraf).keys()].map(i => nG + i);
    for (const s of [...bosh.filter(uz), ...bosh]) for (const [b] of qoshni(s)) { if (kor.has(qk(s, b)) || oqim.has(qk(s, b))) continue; const r = [s, b]; kor.add(qk(s, b));
      while (!uz(r[r.length - 1]) && r[r.length - 1] !== s) { const c = r[r.length - 1], e = qoshni(c).find(q => q[0] !== r[r.length - 2]); if (!e || kor.has(qk(c, e[0]))) break; kor.add(qk(c, e[0])); r.push(e[0]); } o.push(r); }
    return o; };
  /** v tugundan t tomonga ketgan mavjud yoʻlning yoʻnalishi (≈ 6 m: chorraha yonidagi mayda egrilik adashtirmasin) */
  const yonal = (v: number, t: number): XY => { let a = v, b = t, l = uzoq(mk(a), mk(b)); while (l < 6) { const e = qoshni(b).filter(q => q[0] !== a); if (e.length !== 1) break; l += uzoq(mk(b), mk(e[0][0])); a = b; b = e[0][0]; } const p = mk(v), q = mk(b), m = uzoq(p, q) || 1; return [(q[0] - p[0]) / m, (q[1] - p[1]) / m]; };
  const turi = (a: number, b: number) => (a < nG && b < nG ? YANGI : bogl.get(a)?.find(e => e[0] === b)?.[2] ?? YANGI);
  /** halqa va xiyobon butunligi: tashlangan boʻlak ikki uchida ham saqlangan yoʻlning toʻgʻri davomi boʻlsa — qaytariladi (chorak halqasi yoʻq maydon boʻlmasin) */
  const davom = (v: number, t: number) => { const u = yonal(v, t); return qoshni(v).some(([q]) => { if (q === t || !oqim.has(qk(v, q))) return false; const w = yonal(v, q); return u[0] * w[0] + u[1] * w[1] < -DAVOM; }); };
  const butunla = () => { for (let yana = true; yana;) { yana = false;
    for (const h of halqalar) { const Q = h.map((v, i) => [v, h[(i + 1) % h.length]]), L = (q: number[][]) => q.reduce((s, e) => s + uzoq(mk(e[0]), mk(e[1])), 0), yoq = Q.filter(([a, b]) => !oqim.has(qk(a, b))); if (yoq.length && L(yoq) <= L(Q) * (L(Q) < KICHIK ? 0.9 : 2 / 3)) { yoq.forEach(ushla); yana = true; } }
    for (const z of zanjir()) { const o = z[z.length - 1]; if (!bor[z[0]] || !bor[o] || z[0] === o) continue; const s = +davom(z[0], z[1]) + +davom(o, z[z.length - 2]); if (s === 2 || (s && len(z.map(mk)) <= OXIR)) { ushla(z); yana = true; } } } };
  for (const z of zanjir()) { const h = turi(z[0], z[1]); if (saqla || h === SOHIL || h === KOPRIK) ushla(z); }
  // sohil yoʻli uzilmaydi: suv boʻylab ketgan mavjud yoʻl uning davomi sifatida saqlanadi
  if (sohil.yon.length) for (const [a, l] of [...bogl]) for (const [b, , h] of l) { if (a < nG || b < a || h === YANGI || oqim.has(qk(a, b))) continue; const p = mk(a), q = mk(b), m = ora(p, q, 0.5), d = uzoq(p, q) || 1; if (sohil.yon.some(s => uzoq(s.p, m) < YONMA && Math.abs(s.u[0] * (q[0] - p[0]) + s.u[1] * (q[1] - p[1])) / d > 0.75)) ushla([a, b]); }
  if (!saqla) {
    // mavjud kirish yopilmaydi: oqim tushmagan darvozadan ham eng yaqin manzilga eng toʻgʻri yoʻl boradi (tarmoqning eng yaqin nuqtasiga ulansa, markaziy xiyobon oʻrniga yonlama yoʻlak qolib ketardi)
    const maqsad = new Set([...juft.values()].map(j => j.b).filter(b => !dar.includes(b))), fm = 0.1 * Math.max(0, ...oqim.values());
    if (maqsad.size) for (const v of dar) if (!bor[v]) { const r = izla([v], q => maqsad.has(q), { beta: 0.1 }); if (r) yoz(r, fm); }
    // haykal va favvora atrofidagi yoʻl, suv ustidan oʻtgan mavjud koʻprik oʻz oʻrnida qoladi (tarmoqqa 4-qadamda ulanadi)
    const obyekt = C.fixed ?? [], suvda = (v: number) => C.lakes.some(mp => mp.some(pg => ptInPoly(mk(v), pg)));
    for (const z of zanjir()) if (obyekt.some(f => z.filter(v => uzoq(mk(v), f.p) < f.r + 4).length >= 0.7 * z.length) || z.filter(suvda).length > 1) ushla(z);
    // qamrov: tarmoqdan 18 m dan uzoqda qolgan mavjud yoʻl saqlanadi — ikkala uchi mavjud yoʻllar boʻylab tarmoqqa ulanadi
    const m = G.u8(), chiz = (r: number[]) => strokeLine(G, m, r.map(mk), G.step); for (const k of oqim.keys()) chiz([Math.floor(k / n), k % n]);
    for (;;) { const d = distance(G, m), Z = zanjir().map(z => ({ z, u: z.reduce((s, v, i) => { if (!i) return 0; const q = ora(mk(z[i - 1]), mk(v), 0.5), k = G.idx(q[0], q[1]); return s + (k >= 0 && d[k] > QAMROV[vd.id] ? uzoq(mk(z[i - 1]), mk(v)) : 0); }, 0) })).sort((a, b) => b.u - a.u)[0];
      if (!Z || Z.u < 12) break; const eskiBor = bor.slice(), yoq = new Set(Z.z.slice(1).map((v, i) => qk(Z.z[i], v))); ushla(Z.z); chiz(Z.z);
      // ikki uchi tarmoqning ikki joyiga ulanadi: bitta chorrahadan chiqib, aylanib yana oʻsha chorrahaga qaytadigan yoʻl hech qayerga olib bormaydi
      const uchlar = [Z.z[0], Z.z[Z.z.length - 1]], joy = uchlar.map(e => (eskiBor[e] ? e : -1));
      uchlar.forEach((e, i) => { if (eskiBor[e] || boshi.has(e)) return; let r = izla([e], v => eskiBor[v] === 1, { graf: true, yoq }); if (!r) return; const b = joy[1 - i];
        if (r[r.length - 1] === b) { const t = izla([e], v => eskiBor[v] === 1, { graf: true, yoq: new Set([...yoq, ...qoshni(b).map(q => qk(b, q[0]))]) }); if (t && uzun(t) <= uzun(r) + 60) r = t; }
        joy[i] = r[r.length - 1]; ushla(r); chiz(r); }); }
    // mavjud kirish yopilmaydi: har darvoza tarmoqqa ulanadi
    for (const v of dar) if (!bor[v]) { const r = izla([v], q => bor[q] === 1 && q !== v); if (r) ushla(r); }
    butunla();
    // qisqa dum: hech qayerga olib bormaydigan < 12 m qoldiq olinadi
    for (const [v, l] of qosh2()) { if (l.length !== 1 || manzil.has(v) || boshi.has(v)) continue; const A = qosh2(), r = [v, l[0]]; let s = uzoq(mk(v), mk(l[0])); while (s < 12) { const e = (A.get(r[r.length - 1]) ?? []).filter(q => q !== r[r.length - 2]); if (e.length !== 1 || manzil.has(r[r.length - 1])) break; s += uzoq(mk(r[r.length - 1]), mk(e[0])); r.push(e[0]); }
      if (s < 12 && r.slice(1).every((q, i) => oqim.get(qk(r[i], q)) === 0)) r.slice(1).forEach((q, i) => { oqim.delete(qk(r[i], q)); bor[r[i]] = 0; }); }
  }

  // ---- 4. yaxlitlik: osilgan uchlar va alohida boʻlaklar ulanadi ----
  /** yangi yoʻl boshqa yoʻlni tugunsiz kesib oʻtgan joy — chorraha: yangi yoʻl kesishgan yoʻlning eng yaqin tugunidan oʻtkaziladi (≤ 1,5 m) */
  const chorraha = () => { const uch = (k: number): [number, number] => [Math.floor(k / n), k % n], Q = [...oqim.keys()].filter(k => turi(...uch(k)) === YANGI);
    for (let i = 0; i < Q.length && i < 9999; i++) { const f = oqim.get(Q[i]); if (f == null) continue; const [u, v] = uch(Q[i]), p = mk(u), q = mk(v), x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]); if (qobiq.has(u) || qobiq.has(v)) continue;
      for (const k of oqim.keys()) { const [a, b] = uch(k); if (a === u || a === v || b === u || b === v) continue; const c = mk(a), d = mk(b); if ((c[0] < x0 && d[0] < x0) || (c[0] > x1 && d[0] > x1) || (c[1] < y0 && d[1] < y0) || (c[1] > y1 && d[1] > y1) || qobiq.has(a) || qobiq.has(b)) continue;
        const t = kesish(p, q, c, d); if (!t) continue; const m = t[1] < 0.5 ? a : b; oqim.delete(Q[i]); for (const e of [qk(u, m), qk(m, v)]) { oqim.set(e, (oqim.get(e) ?? 0) + f); if (turi(...uch(e)) === YANGI) Q.push(e); } bor[m] = 1; break; } } };
  chorraha();
  { const A = qosh2(); for (const [v, l] of A) { if (l.length !== 1 || manzil.has(v) || boshi.has(v) && turi(v, l[0]) !== SOHIL && turi(v, l[0]) !== KOPRIK) continue;
    // oʻz zanjiri boʻylab orqaga emas, oldinga: yaqin (≤ 60 m) yoʻl topilmasa va oqim boʻlmasa — bogʻ oʻrtasida tugagan yoʻl olinadi
    const oz = [v]; for (let c = v, o = -1; ;) { const t = (A.get(c) ?? []).filter(q => q !== o); if (t.length !== 1 || (o >= 0 && manzil.has(c))) break; o = c; c = t[0]; oz.push(c); if (oz.length > 400) break; }
    const bosh = new Set(oz), yoq = new Set(oz.slice(1).map((q, i) => qk(oz[i], q))), r = izla([v], q => bor[q] === 1 && !bosh.has(q), { yoq });
    if (r && len(r.map(mk)) <= 60) ushla(r); else if (!saqla && oz.slice(1).every((q, i) => oqim.get(qk(oz[i], q)) === 0)) oz.slice(1).forEach((q, i) => { oqim.delete(qk(oz[i], q)); bor[oz[i]] = 0; }); } }
  const yolgiz = new Set<number>();   // ulab boʻlmaydigan boʻlaklar (suv yoki devor ortida)
  for (let urin = 0; urin < 200; urin++) { const A = qosh2(), kom = new Map<number, number>(), K: { v: number[]; l: number }[] = [];
    for (const s of A.keys()) { if (kom.has(s)) continue; const c = K.length, v = [s]; kom.set(s, c); let l = 0; for (let i = 0; i < v.length; i++) for (const t of A.get(v[i])!) { l += uzoq(mk(v[i]), mk(t)) / 2; if (!kom.has(t)) { kom.set(t, c); v.push(t); } } K.push({ v, l }); }
    if (K.length < 2) break; const c = K.map((k, i) => ({ ...k, i })).sort((a, b) => a.l - b.l).find(k => !k.v.some(v => yolgiz.has(v))); if (!c) break;
    const r = izla(c.v, v => kom.has(v) && kom.get(v) !== c.i); if (r) ushla(r); else for (const v of c.v) yolgiz.add(v); }
  if (!saqla) butunla();   // hozir ulangan yoʻl ham xiyobonning davomi boʻlishi mumkin
  // ortiqcha ulama: yonidagi yoʻldan yurilsa atigi bir necha metr uzoq boʻlgan yangi yoʻl olinadi (mayda uchburchak va yonma-yon chiziqlar), oqimi oʻsha yoʻlga oʻtadi
  const ichidan = (A: Map<number, number[]>, a: number, b: number, chek = Infinity, yoq?: Set<number>): number[] | null => { const d = new Map([[a, 0]]), p = new Map<number, number>(), H = new Uyum(); H.push(a, 0);
    while (H.size) { const [u, du] = H.pop(); if (du > d.get(u)!) continue; if (u === b) { const r = [u]; while (r[r.length - 1] !== a) r.push(p.get(r[r.length - 1])!); return r.reverse(); }
      for (const v of A.get(u) ?? []) { const dv = du + uzoq(mk(u), mk(v)); if (dv <= chek && dv < (d.get(v) ?? Infinity) && !yoq?.has(qk(u, v))) { d.set(v, dv); p.set(v, u); H.push(v, dv); } } }
    return null; };
  chorraha();
  const olindi = new Set<number>();
  for (let yana = true; yana;) { yana = false; const A = qosh2(), kor = new Set<number>(), Z: { r: number[]; q: number[]; f: number; l: number }[] = [], uz = (v: number) => A.get(v)!.length !== 2 || manzil.has(v) || A.get(v)!.some(u => turi(v, u) !== YANGI);
    for (const s of A.keys()) if (uz(s)) for (const b of A.get(s)!) { if (turi(s, b) !== YANGI || kor.has(qk(s, b))) continue; const r = [s, b]; while (!uz(r[r.length - 1])) r.push(A.get(r[r.length - 1])!.find(v => v !== r[r.length - 2])!); const q = r.slice(1).map((v, i) => qk(r[i], v)); q.forEach(k => kor.add(k)); Z.push({ r, q, f: Math.max(...q.map(k => oqim.get(k)!)), l: uzun(r) }); }
    for (const z of Z.sort((a, b) => a.f - b.f || b.l - a.l)) { const r = ichidan(A, z.r[0], z.r[z.r.length - 1], Math.min(z.l + 15, 1.5 * z.l + 5), new Set(z.q)); if (!r) continue; for (const k of z.q) { oqim.delete(k); olindi.add(k); } for (const v of z.r.slice(1, -1)) bor[v] = 0; yoz(r, z.f); yana = true; break; } }
  if (olindi.size) { const A = qosh2(); for (const y of yurish) if (y.r.some((v, i) => i > 0 && olindi.has(qk(y.r[i - 1], v)))) { const r = ichidan(A, y.r[0], y.r[y.r.length - 1]); if (r) belgila(r, y.o); } }

  // ---- 5. zanjirlar → yoʻllar ----
  const A = qosh2(), fmax = Math.max(1e-9, ...oqim.values()), kor = new Set<number>(), paths: Yol[] = [], Z: Zanjir[] = [];
  // maydoncha mavjud yoʻlning shundoq yonida: kirishi oxirida chiziladi, yoʻl esa shu joyda ikkiga boʻlinmaydi (eni ham almashmaydi)
  const yonida: MPoly[] = []; for (const [v, sh] of qobiq) { const l = A.get(v), u = l?.[0] ?? -1; if (l?.length !== 1 || u < nG || u >= nG + nGraf || A.get(u)!.length < 3) continue; A.set(u, A.get(u)!.filter(q => q !== v)); A.delete(v); yonida.push(sh); }
  const tugun = (v: number) => { const l = A.get(v)!; return l.length !== 2 || dar.includes(v) || turi(v, l[0]) !== turi(v, l[1]); };
  const yirik = C.trees.filter(t => t.d >= 40), devor = nearPoly(uylar), yon = nearPoly([...uylar, ...maydon]), R = vd.id === 'C' ? 14 : 9;
  const toza = (q: XY) => { const k = G.idx(q[0], q[1]); return k >= 0 && ok[k] === 1; };
  const narx = (a: XY, b: XY) => { if (crosses(a, b, uylar)) return Infinity; const l = uzoq(a, b), m = Math.max(1, Math.ceil(l / 1.5)); let s = 0; for (let i = 0; i <= m; i++) { const q = ora(a, b, i / m), k = G.idx(q[0], q[1]); if (k < 0 || !ok[k]) { if (i === 0 || i === m) { s += 1; continue; } return Infinity; } s += pen[k]; } return s / (m + 1) * l; };
  // sohil yoʻli vazifasini oladigan mavjud yoʻl: suvga yaqin va u bilan suv orasida boshqa yoʻl yoʻq
  const sohilda = (g: XY[]) => { if (!vd.promenade || !C.lakes.length || len(g) <= 15) return false; const Q = zich(g, 3), boshqa = Z.map(z => z.r.map(mk)).filter(l => !l.some(q => distLine(q, g) < 0.05 && uzoq(q, g[0]) > 0.1 && uzoq(q, g[g.length - 1]) > 0.1));
    return Q.filter(q => { const s = nearestPt(q, C.lakes.flat()); return uzoq(q, s) <= off + YONMA / 2 && !boshqa.some(l => l.some((b, i) => i > 0 && kesish(q, s, l[i - 1], b) && distLine(q, [l[i - 1], b]) > 0.3)); }).length > 0.7 * Q.length; };
  const koprik: [number, number][] = [];
  for (const s of [...[...A.keys()].filter(tugun), ...A.keys()]) for (const b of A.get(s)!) { if (kor.has(qk(s, b))) continue; const r = [s, b]; kor.add(qk(s, b));
    while (!tugun(r[r.length - 1]) && r[r.length - 1] !== s) { const c = r[r.length - 1], t = A.get(c)!.find(q => q !== r[r.length - 2]); if (t == null || kor.has(qk(c, t))) break; kor.add(qk(c, t)); r.push(t); }
    const h = turi(r[0], r[1]); if (h === KOPRIK) { koprik.push([s, r[r.length - 1]]); continue; } let f = 0; for (let i = 1; i < r.length; i++) f = Math.max(f, oqim.get(qk(r[i - 1], r[i]))!);
    Z.push({ r, h, f: f / fmax, d: f / fmax >= 0.35 ? 2 : f / fmax >= 0.1 ? 1 : 0, l: len(r.map(mk)), y: [-1, -1], halqa: -1 }); }
  halqalar.forEach((r, i) => { const Q = new Set(r.map((v, k) => qk(v, r[(k + 1) % r.length]))); for (const z of Z) if (z.halqa < 0 && z.r.every((v, k) => !k || Q.has(qk(z.r[k - 1], v)))) z.halqa = i; });
  xiyobon(Z, mk, new Set(dar));
  const sohilHalqa = halqalar.map(r => sohilda([...r, r[0]].map(mk)));
  // sohil yoʻli — suv boʻylab ≥ 40 m davom etgan yoʻl: suv yonidan oʻtib ketgan xiyobonning qisqa boʻlagi oʻz enida qoladi
  const suvYon = Z.map(z => z.h === SOHIL || (z.h !== YANGI && (z.halqa < 0 ? sohilda(z.r.map(mk)) : sohilHalqa[z.halqa])));
  const sohilmi = (i: number) => { if (!suvYon[i]) return false; const Q = new Set([i]); let l = 0; for (const j of Q) { l += Z[j].l; for (const k of Z[j].y) if (k >= 0 && suvYon[k]) Q.add(k); } return l >= SUVBOYI || Z[i].halqa >= 0; };
  const sohilEni = vd.id === 'B' ? 4 : 2.4, sohilda2 = Z.map((z, i) => z.h === SOHIL || (z.h !== YANGI && z.h !== 'steps' && sohilmi(i)));
  if (tarixiy) for (const z of Z) if (z.h === 'pedestrian') z.d = 2;   // tarixiy bogʻning piyoda koʻchasi — asosiy yoʻl
  uzluksiz(Z, koprik, sohilEni >= vd.wMain - 1 ? sohilda2 : Z.map(() => false), new Set(dar), v => qobiq.has(v));
  const doiralar = halqalar.map((r, i) => {
    // haykal yoki favvora atrofidagi halqa xaritada 8–12 burchakli chiziq: aylanaga mos kelsa — aniq aylana boʻladi, tugunlari (nurlarning uchi) ham aylanaga oʻtadi
    const c = Z.some(z => z.halqa === i) ? doira(r.map(mk)) : null; if (c) for (const v of r) { const q = mk(v); P[v - nG] = ora(c.p, q, c.r / uzoq(c.p, q)); }
    return c; });
  for (const [i, { r, h, d, halqa }] of Z.entries()) { const eskimi = h !== YANGI && h !== SOHIL; let tier: Yol['tier'] = d === 2 ? 'asosiy' : d ? 'ikkinchi' : 'soqmoq', w = d === 2 ? vd.wMain : d ? vd.wSec : vd.wTrail, g = r.map(mk);
    // element yoki maydonchaga kirish yoʻli keng boʻlishi shart emas
    if (h === YANGI && d === 2 && [r[0], r[r.length - 1]].some(v => qobiq.has(v))) { tier = 'ikkinchi'; w = vd.wSec; }
    if (eskimi && saqla) { if (tarixiy && tier !== 'asosiy') { tier = 'ikkinchi'; w = 2.5; } else w = Math.max(w, 2.5); }
    if (h !== YANGI) { const c = doiralar[halqa]; g = c ? sodda(yoylar(g, c.p), 0.03) : simplify(yoy(sodda(g), 1e4, () => true, SILJISH), 0.03); }
    else { for (const bosh of [true, false]) { const pg = qobiq.get(bosh ? r[0] : r[r.length - 1]); if (!pg) continue; const o = g[bosh ? 1 : g.length - 2]; if (!pg.some(q => ptInPoly(o, q))) g[bosh ? 0 : g.length - 1] = nearestPt(o, pg); g = kesib(g, pg, bosh); }
      if (g.length < 2 || len(g) < 0.3) continue;
      // burilish yoyi devor yoki maydonchaga yoʻlning yarim enidan yaqin kelmaydi (burchakning oʻzi yaqin boʻlsa — undan yaqin emas)
      g = aylan(yoy(tort(g, narx), R, (q, b) => toza(q) && yon(q, w / 2 + 0.3) >= Math.min(w / 2 + 0.3, yon(b, w / 2 + 0.3)) - 0.01), yirik, w, q => toza(q) && devor(q, w / 2) >= w / 2); }
    if (h === SOHIL || (sohilda2[i] && tier !== 'asosiy')) paths.push({ g, tier: 'sohil', w: sohilEni }); else qosh(paths, g, tier, w, eskimi ? h : undefined); }
  // yoʻl yonidagi maydonchaga qisqa kirish: yoʻlning unga eng yaqin joyidan, maydoncha oʻrtasiga yaqinroq
  for (const sh of yonida) { const d = nearPoly(sh), m = sh[0][0].reduce((s, q) => [s[0] + q[0] / sh[0][0].length, s[1] + q[1] / sh[0][0].length] as XY, [0, 0] as XY), J = [...A.keys()].filter(v => v >= nG && v < nG + nGraf).map(mk).filter(q => d(q, 4) < 4 && !crosses(q, nearestPt(q, sh), uylar)).sort((a, b) => d(a, 4) - d(b, 4) + 0.02 * (uzoq(a, m) - uzoq(b, m)));
    const q = J[0], y = q && paths.map(p => ({ p, d: distLine(q, p.g) })).sort((a, b) => a.d - b.d)[0]; if (y && d(q, 4) - y.p.w / 2 > YETDI) paths.push({ g: [nearestOn(q, y.p.g), ora(nearestPt(q, sh), q, 0.02)], tier: 'ikkinchi', w: vd.wSec }); }
  return paths;
}

/** tarmoqning tugundan tugungacha boʻlagi: f — oqimi (eng gavjum joyga nisbatan ulushi), d — daraja (2 asosiy, 1 ikkinchi, 0 soʻqmoq), y — ikki uchidagi toʻgʻri davomi (Z dagi oʻrni yoki −1), halqa — qaysi halqaning qismi (yoki −1) */
interface Zanjir { r: number[]; h: string; f: number; d: number; l: number; y: [number, number]; halqa: number }
/** Xiyobon — chorrahadan toʻgʻri oʻtib ketadigan yoʻl. Uning eni har chorrahada almashmaydi: maydon halqasi bir xil enda, ikki keng qism orasidagi qisqa tor joy kengayadi, yakka qisqa keng joy torayadi */
function xiyobon(Z: Zanjir[], mk: (k: number) => XY, dar: Set<number>): void {
  const T = new Map<number, [number, 0 | 1, XY][]>();
  Z.forEach((z, i) => { for (const u of [0, 1] as const) { const r = u ? [...z.r].reverse() : z.r, p = mk(r[0]); let k = 1; while (k < r.length - 1 && uzoq(mk(r[k]), p) < 6) k++; const q = mk(r[k]), l = uzoq(p, q) || 1; (T.get(r[0]) ?? T.set(r[0], []).get(r[0])!).push([i, u, [(q[0] - p[0]) / l, (q[1] - p[1]) / l]]); } });
  for (const [v, l] of T) { if (dar.has(v)) continue; const J: [number, number, number][] = []; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const c = -(l[a][2][0] * l[b][2][0] + l[a][2][1] * l[b][2][1]); if (c > DAVOM) J.push([c, a, b]); }
    const olindi = new Set<number>(); for (const [, a, b] of J.sort((x, y) => y[0] - x[0])) { if (olindi.has(a) || olindi.has(b)) continue; olindi.add(a); olindi.add(b); Z[l[a][0]].y[l[a][1]] = l[b][0]; Z[l[b][0]].y[l[b][1]] = l[a][0]; } }
  for (const h of new Set(Z.map(z => z.halqa))) { if (h < 0) continue; const S = Z.filter(z => z.halqa === h), l = S.reduce((s, z) => s + z.l, 0), d = [2, 1, 0].find(t => S.reduce((s, z) => s + (z.d >= t ? z.l : 0), 0) >= 0.3 * l)!; for (const z of S) z.d = d; }
  for (let it = 0; it < 8; it++) for (const z of Z) { if (z.halqa >= 0) continue; const [a, b] = z.y.map(j => (j >= 0 ? Z[j].d : -1)); if (a < 0 || b < 0) continue; if (z.l < 60 && Math.min(a, b) > z.d) z.d = Math.min(a, b); else if (z.l < 20 && Math.max(a, b) < z.d) z.d = Math.max(a, b); }
}
/**
 * Asosiy yoʻl uzluksiz: oqim bir necha xiyobonga boʻlingan joyda keng yoʻl oʻrtada torayib, boʻlaklarga uzilib qolardi. Har boʻlak qolganiga eng gavjum (zinasiz) yoʻl orqali
 * ulanadi, oʻsha yoʻl ham asosiy boʻladi; na darvozaga, na boshqa keng yoʻlga tutashgan < 40 m li boʻlak esa torayadi.
 * keng — asosiy yoʻl qatori keng sohil yoʻli (uning davomi hisoblanadi, darajasi oʻzgarmaydi); yopiq — maydoncha va bino, ichidan oʻtib ketilmaydi
 */
function uzluksiz(Z: Zanjir[], koprik: [number, number][], keng: boolean[], dar: Set<number>, yopiq: (v: number) => boolean): void {
  const uch = (z: Zanjir) => [z.r[0], z.r[z.r.length - 1]] as const, yoq = new Set<number>(), T = new Map<number, number[]>();
  Z.forEach((z, i) => { for (const v of new Set(uch(z))) (T.get(v) ?? T.set(v, []).get(v)!).push(i); });
  for (let it = 0; it < Z.length; it++) {
    const par = new Map<number, number>(), f = (v: number): number => { let q = v; while (par.has(q)) q = par.get(q)!; return q; }, ula = (a: number, b: number) => { const p = f(a), q = f(b); if (p !== q) par.set(p, q); };
    for (const [a, b] of koprik) ula(a, b); Z.forEach((z, i) => { if (z.d === 2 || keng[i]) ula(...uch(z)); });
    const K = new Map<number, { l: number; z: Zanjir[] }>(); for (const z of Z) if (z.d === 2) { const c = f(z.r[0]), k = K.get(c) ?? K.set(c, { l: 0, z: [] }).get(c)!; k.l += z.l; k.z.push(z); }
    const c = [...K].filter(([, k]) => !k.z.some(z => yoq.has(z.r[0]))).sort((a, b) => a[1].l - b[1].l)[0]; if (K.size < 2 || !c) return;
    if (c[1].l < OXIR && !c[1].z.some(z => uch(z).some(v => dar.has(v)))) { for (const z of c[1].z) z.d = 1; continue; }
    const d = new Map<number, number>(), p = new Map<number, number>(), H = new Uyum(); let oxir = -1; for (const v of T.keys()) if (f(v) === c[0]) { d.set(v, 0); H.push(v, 0); }
    while (H.size) { const [u, du] = H.pop(); if (du > d.get(u)!) continue; if (f(u) !== c[0] && K.has(f(u))) { oxir = u; break; } if (yopiq(u)) continue;
      for (const i of T.get(u)!) { const z = Z[i], [a, b] = uch(z), v = a === u ? b : a, t = du + z.l / (0.15 + z.f) * (z.h === 'steps' ? 5 : keng[i] ? 0.3 : 1); if (t < (d.get(v) ?? Infinity)) { d.set(v, t); p.set(v, i); H.push(v, t); } } }
    if (oxir < 0) { yoq.add(c[1].z[0].r[0]); continue; }
    for (let v = oxir; p.has(v);) { const i = p.get(v)!, z = Z[i], [a, b] = uch(z); if (!keng[i]) for (const q of z.halqa < 0 ? [z] : Z.filter(q => q.halqa === z.halqa)) q.d = 2; v = a === v ? b : a; }
  }
}
/** Elementga boruvchi yoʻl: toʻrda topilgan pogʻonali chiziq toʻgʻrilanadi, burilishlari yoyga aylanadi */
export const silliq = (g: XY[], ochiq: (a: XY, b: XY) => boolean, R = 6): XY[] => yoy(tort(g, (a, b) => (ochiq(a, b) ? uzoq(a, b) : Infinity)), R, q => ochiq(q, q));

/** manzil maydoncha yoki bino ichida: yoʻl uning chetida tugaydi */
function kesib(g: XY[], pg: MPoly, bosh: boolean): XY[] {
  const q = bosh ? [...g].reverse() : [...g], ich = (p: XY) => pg.some(r => ptInPoly(p, r)); while (q.length > 1 && ich(q[q.length - 2])) q.pop();
  if (q.length > 1 && ich(q[q.length - 1])) { let a = q[q.length - 2], b = q[q.length - 1]; for (let i = 0; i < 16; i++) { const m = ora(a, b, 0.5); if (ich(m)) b = m; else a = m; } q[q.length - 1] = a; }
  return bosh ? q.reverse() : q;
}
/** Toʻr marshrutini toʻgʻrilash: narxi oshmaydigan eng kam burilishli siniq chiziq (dinamik dasturlash) */
function tort(g: XY[], narx: (a: XY, b: XY) => number): XY[] {
  const n = g.length; if (n < 3) return g; const best = new Float64Array(n).fill(Infinity), pr = new Int32Array(n).fill(-1); best[0] = 0;
  for (let j = 1; j < n; j++) for (let i = Math.max(0, j - 70); i < j; i++) { const c = best[i] + Math.min(narx(g[i], g[j]), i === j - 1 ? 1e5 : Infinity) + 3; if (c < best[j]) { best[j] = c; pr[j] = i; } }
  const o: XY[] = []; for (let k = n - 1; k >= 0; k = pr[k]) o.push(g[k]); return o.reverse();
}
/** Nuqtalarga eng mos aylana (eng kichik kvadratlar) */
function mosAylana(g: XY[]): { p: XY; r: number } | null {
  const n = g.length, x = g.reduce((s, q) => s + q[0], 0) / n, y = g.reduce((s, q) => s + q[1], 0) / n; let uu = 0, vv = 0, uv = 0, us = 0, vs = 0;
  for (const q of g) { const u = q[0] - x, v = q[1] - y, s = u * u + v * v; uu += u * u; vv += v * v; uv += u * v; us += u * s; vs += v * s; }
  const d = 2 * (uu * vv - uv * uv), a = (vv * us - uv * vs) / d, b = (uu * vs - uv * us) / d; return d > 1e-6 ? { p: [x + a, y + b], r: Math.sqrt(a * a + b * b + (uu + vv) / n) } : null;
}
/**
 * Yopiq halqa aylanami: xaritadagi burchaklari bitta aylanada yotsa (± SILJISH), ular orasidagi toʻgʻri kesma — chizuvchining soddalashtirishi.
 * Kesmasi aylanadan 1 m dan koʻp ichkarida boʻlsa (katta sakkiz burchakli maydon) — aylana emas. Radiusi halqaning butun chizigʻiga moslanadi: yoʻl joyidan eng kam siljiydi
 */
function doira(h: XY[]): { p: XY; r: number } | null {
  const N = h.length, g = h.filter((b, i) => { const a = h[(i + N - 1) % N], c = h[(i + 1) % N], x = b[0] - a[0], y = b[1] - a[1], z = c[0] - b[0], t = c[1] - b[1]; return Math.abs(Math.atan2(x * t - y * z, x * z + y * t)) > 0.02; }), c = g.length < 6 ? null : mosAylana(g);
  return c && g.every((q, i) => Math.abs(uzoq(q, c.p) - c.r) <= SILJISH && c.r - uzoq(ora(q, g[(i + 1) % g.length], 0.5), c.p) <= 1) ? mosAylana(h) : null;
}
/** c markazli aylana nuqtalari orasi yoy bilan toʻldiriladi (≤ 6° qadam) */
const yoylar = (g: XY[], c: XY): XY[] => g.flatMap((b, i) => { if (!i) return [b]; const a = g[i - 1], t = Math.atan2(a[1] - c[1], a[0] - c[0]), s = Math.atan2(b[1] - c[1], b[0] - c[0]) - t, d = Math.atan2(Math.sin(s), Math.cos(s)), r = uzoq(b, c), m = Math.max(1, Math.ceil(Math.abs(d) / 0.1)); return Array.from({ length: m }, (_, k): XY => (k === m - 1 ? b : [c[0] + r * Math.cos(t + d * (k + 1) / m), c[1] + r * Math.sin(t + d * (k + 1) / m)])); });
/** Burilishlar yoy bilan: urinma uzunligi qoʻshni boʻlakning yarmigacha; yoy toʻsiqqa tegsa — kichrayadi; siljish — yoy burchakdan koʻpi bilan shuncha uzoqlashadi */
function yoy(g: XY[], R: number, toza: (p: XY, burchak: XY) => boolean, siljish = Infinity): XY[] {
  const o: XY[] = [g[0]];
  for (let i = 1; i < g.length - 1; i++) { const a = g[i - 1], b = g[i], c = g[i + 1], l1 = uzoq(a, b) || 1e-6, l2 = uzoq(b, c) || 1e-6, u: XY = [(a[0] - b[0]) / l1, (a[1] - b[1]) / l1], v: XY = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], bur = Math.PI - Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    let t = Math.min(R * Math.tan(Math.min(bur, 2.6) / 2), l1 * (i === 1 ? 0.9 : 0.5), l2 * (i === g.length - 2 ? 0.9 : 0.5), 2 * siljish / Math.max(1e-6, Math.sin(bur / 2))), y: XY[] = [b];
    for (let k = 0; k < 4 && bur > 0.06; k++, t /= 2) { const p: XY = [b[0] + u[0] * t, b[1] + u[1] * t], q: XY = [b[0] + v[0] * t, b[1] + v[1] * t], m = Math.max(3, Math.ceil(bur * 6)), z = Array.from({ length: m + 1 }, (_, s) => ora(ora(p, b, s / m), ora(b, q, s / m), s / m)); if (z.every(q => toza(q, b))) { y = z; break; } }
    o.push(...y); }
  o.push(g[g.length - 1]); return o;
}
/** Yirik daraxt tanasidan chetga surish: tanagacha eni/2 + 1,2 m; uchlari (chorraha) joyidan jilmaydi */
export function aylan(g: XY[], T: { p: XY; d: number }[], w: number, toza: (p: XY) => boolean = () => true): XY[] {
  const yaqin = T.filter(t => distLine(t.p, g) < w / 2 + 1.2 + t.d / 200); if (!yaqin.length) return g;
  let q = zich(g, 1); const n = q.length, uch = (i: number) => Math.min(1, Math.min(i, n - 1 - i) / 4);
  for (let it = 0; it < 6; it++) for (const t of yaqin) { const r = w / 2 + 1.2 + t.d / 200; let c = 0, bd = Infinity; q.forEach((p, i) => { const d = uzoq(p, t.p); if (d < bd) { bd = d; c = i; } }); if (bd >= r) continue;
    const a = q[Math.max(0, c - 1)], b = q[Math.min(n - 1, c + 1)]; let u: XY = [q[c][0] - t.p[0], q[c][1] - t.p[1]]; if (bd < 0.05) u = [-(b[1] - a[1]), b[0] - a[0]]; const l = Math.hypot(u[0], u[1]) || 1, s = r - bd + 0.05;
    const sur = (z: number) => q.map((p, i) => { const k = Math.abs(i - c); if (k > 12) return p; const f = 0.5 * (1 + Math.cos(Math.PI * k / 13)) * uch(i) * z / l; return [p[0] + u[0] * f, p[1] + u[1] * f] as XY; });
    const oldin = sur(s); q = oldin.every((p, i) => p === q[i] || toza(p)) ? oldin : sur(-(r + bd + 0.05)); }
  return simplify(q, 0.1);
}

/** Tarmoq nechta boʻlakdan iborat: oʻqlari yoki qoplamasi tutashgan yoʻllar — bitta boʻlak (loyiha tekshiruvi) */
export function boglam(P: { g: XY[]; w: number }[]): number {
  return new Set(yolGuruhlari(P)).size;
}

/** Bir-biriga tutash qoplamalar bir xil guruh raqamini oladi. */
export function yolGuruhlari(P: { g: XY[]; w: number }[]): number[] {
  const n = P.length, par = P.map((_, i) => i), f = (i: number): number => (par[i] === i ? i : (par[i] = f(par[i]))), Q = P.map(p => zich(p.g, 1)), bx = P.map(({ g, w }) => { const x = g.map(q => q[0]), y = g.map(q => q[1]); return [Math.min(...x) - w, Math.min(...y) - w, Math.max(...x) + w, Math.max(...y) + w]; });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (f(i) === f(j) || bx[i][0] > bx[j][2] || bx[j][0] > bx[i][2] || bx[i][1] > bx[j][3] || bx[j][1] > bx[i][3]) continue; const d = (P[i].w + P[j].w) / 2; if (Q[i].some(q => distLine(q, P[j].g) <= d) || Q[j].some(q => distLine(q, P[i].g) <= d)) par[f(i)] = f(j); }
  return P.map((_, i) => f(i));
}
