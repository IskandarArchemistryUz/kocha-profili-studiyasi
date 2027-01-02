/**
 * Bogʻshunos · hovli albomi (22.12.2026, egasi: «albom va smeta»). Master rejadan kelgan hovli uchun A3 varaqlar.
 *
 * Nega alohida: bogʻ albomi 3–60 ga uchun qurilgan. Yarim gektarli hovli unda 1:1 000 da varaqning 4 foizini egallardi, bogʻ meʼyorlari (481, 501-band)
 * va suv boʻyi belgilari ham chiqardi. Bu yerda:
 *  · reja varaqning toʻliq balandligida, uchastka cheti varaq chetiga parallel burilgan, masshtab — GOST 2.302 dagi eng yirik sigʻadigani;
 *  · hamma rejada burilish bir xil, atrofdagi uylar qavati bilan; oʻng ustunda sarlavha, jadval, belgilar;
 *  · yuzalar vektordan (balans.ts), narxlar kitobi va tekshiruvlar paneldagi bilan bitta manbadan;
 *  · mazmunsiz varaq chiqmaydi, belgilarda faqat rejada bor narsa.
 */
import { inventoryBalance, garageRings } from './garaj';
import type { MPoly, Ring, Variant, XY } from './types';
import { bbox, chaikin, distSeg, ptInPoly, simplify } from './grid';
import { plant, type Planting } from './planting';
import { applyTreeEdits } from './edits';
import { PHEN } from './assort';
import { tojBelgi, turNomi } from './turlar';
import { csym, symOf } from './symbols';
import { fauna, type Hab } from './fauna';
import { nets, lampTree, netLim, NET } from './nets';
import { smeta } from './cost';
import { jamiOraliq, smetaVaraq } from './smetavaraq';
import { balans } from './balans';
import { akso } from './akso';
import { h4Areas, qc } from './nazorat';
import { pathShade, sampleLine, sunAt, sunHours } from './soya';
import { ELEM, bldNeed, H4_OF, type ElKey, type H4K } from './dastur';
import { ZONES, type ZoneKind } from './catalog';
import { furnById } from './library';
import { parkNorm } from './parknorm';
import { UA_GAP } from '../core/uanum';
import { bandWidth, birlashma, kesishma, minus, mpArea } from './masofa';
import { KOST, YER, chizHovliKesim, hovliKesimlar, kesimH, tushSoyasi, type HKesim, type Yer } from './kesimhovli';
import { FR, GOST, K, L, PH, PW, R, RED, T, belgilar, burilish, clip, f2, fillD, fmt, idNol, jadval, masshtab, matn, matnEni, mp, nomli, para, pj, qamrov, qatorla, scaleBar, shimol, strokeD, T0, ustun, yangiId, type Belgi, type Blok, type Pj, type Satr } from './varaq';
import { STP, border, render, type AlbomSheet, type AlbomSrc } from './reja';
import { asl, belgisiz, soz, tarj, tarjSvg } from './albomtil';

/* ---------- varaq joylashuvi (mm) ---------- */
/** chizma maydoni — ramkaning chap qismi, toʻliq balandlik; oʻngda matn ustuni va asosiy yozuv */
const CHZ = { x: FR.x, y: FR.y, w: 294, h: FR.h }, UX = 318, UW = 94, SHT = { x: 314, y: 259, w: 101, h: 33 };
/** uchastka chizma maydoniga chetidan 8 mm qoldirib sigʻadi */
const ICH = { w: 277, h: 271 };
/** toʻliq kenglikdagi varaq: jadval va qatorli chizmalar */
const TOLA = { x: 26, y: 23, w: 383 };
/** bitta urgʻu rang (egasi, 16.12) */
const SARIQ = '#f0b323';

/** shimol va masshtab taglik oʻlchami */
const PLT = { w: 50, h: 19 };

/** Reja ranglari: oq qogʻoz, bosiq yashil; maydonchalar iliq kulrang tonda, urgʻu faqat varaq mavzusiga */
const RNG = { yer: '#fafaf7', maysaA: '#eaf0e2', qopA: '#f2f0ea', maysa: '#dbe7cd', otloq: '#e7ebc3', gul: '#edd2da', yol: '#f0e9db', yolC: '#978c7a', yongin: '#d2d5d0', bolalar: '#f5dfab', sport: '#d8dde3', kattalar: '#eadfcb', xizmat: '#dcd9d3', toj: '#86ab78', tojC: '#54794c', uy: '#f7f5f1' };
/** titul: shu ranglar toʻyinganroq */
const TRNG: Record<string, string> = { bolalar: '#f2cd86', sport_mavjud: '#c9d1de', sport_yangi: '#c9d1de', workout: '#c9d1de', gulzor: '#eab9c8', otloq: '#e3e6ae', yongin: '#c9ccc6' };
const zrang = (k: string): string => (['bolalar', 'oyin_tabiiy', 'suv_oyin'].includes(k) ? RNG.bolalar : ['sport_yangi', 'sport_mavjud', 'workout', 'skeyt'].includes(k) ? RNG.sport : ['kattalar', 'sokin_bog', 'piknik', 'maydon', 'terrasa', 'amfiteatr'].includes(k) ? RNG.kattalar : ['xojalik', 'xizmat', 'avtoturargoh'].includes(k) ? RNG.xizmat : k === 'gulzor' ? RNG.gul : k === 'otloq' ? RNG.otloq : k === 'yongin' ? RNG.yongin : ZONES[k as ZoneKind]?.c ?? RNG.kattalar);
const ZNOM: Record<string, string> = { bolalar: 'Bolalar oʻyin maydonchasi', sport_mavjud: 'Sport maydonchasi', sport_yangi: 'Sport maydonchasi', workout: 'Trenajyorlar maydonchasi', kattalar: 'Kattalar dam olish maydonchasi', xojalik: 'Xoʻjalik maydonchasi', gulzor: 'Gulzor' };
/** eksplikatsiyada raqamlanmaydigan zonalar (yer yuzasi, yoʻl) */
const YUZA = new Set(['otloq', 'yomgir_bogi', 'botqoq', 'swale', 'yongin', 'tadbir', 'ormoncha', 'yovvoyi']);

/* ---------- maydonchalar ---------- */
interface Mayd { no: number; k: string; n: string; pg: Ring[]; m2: number; c: XY; ich: number; el?: ElKey; tur?: H4K; kerak: number | null; d: number; a: XY; b: XY }
/** koʻpburchak ichidagi chetdan eng uzoq nuqta (raqam va yozuv uchun) va shu masofa */
export function orta(pg: Ring[], ok?: (p: XY) => boolean, st = 1): { c: XY; r: number } {
  const [x0, y0, x1, y1] = bbox(pg[0]), q = Math.max(st, Math.max(x1 - x0, y1 - y0) / 40), S = pg.flatMap(r => r.map((a, i) => [a, r[(i + 1) % r.length]] as [XY, XY])); let c: XY = pg[0][0], m = -1;
  const ds = (p: XY) => { let d = Infinity; for (const [a, b] of S) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1e-9))); d = Math.min(d, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)); } return d; };
  const L: [XY, number][] = []; for (let y = y0 + q / 2; y < y1; y += q) for (let x = x0 + q / 2; x < x1; x += q) { const p: XY = [x, y]; if (!ptInPoly(p, pg) || (ok && !ok(p))) continue; const d = ds(p); L.push([p, d]); m = Math.max(m, d); }
  // teng keng joylar koʻp (toʻrtburchakda butun oʻrta chiziq): ogʻirlik markaziga eng yaqini olinadi
  let a = 0, mx = 0, my = 0; pg[0].forEach((u, i) => { const v = pg[0][(i + 1) % pg[0].length], k = u[0] * v[1] - v[0] * u[1]; a += k; mx += (u[0] + v[0]) * k; my += (u[1] + v[1]) * k; }); const M: XY = Math.abs(a) > 1e-6 ? [mx / 3 / a, my / 3 / a] : [(x0 + x1) / 2, (y0 + y1) / 2]; let e = Infinity;
  for (const [p, d] of L) if (d >= m * 0.8) { const h = Math.hypot(p[0] - M[0], p[1] - M[1]); if (h < e - 1e-9) { e = h; c = p; } }
  return { c, r: Math.max(0, m) };
}
/** maydoncha chetidan eng yaqin uy devorigacha: ikki nuqta va masofa */
function engYaqin(r: Ring, uylar: { r: Ring }[]): { a: XY; b: XY; d: number } {
  let o = { a: r[0], b: r[0], d: Infinity };
  const on = (p: XY, a: XY, b: XY): XY => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1e-9))); return [a[0] + t * dx, a[1] + t * dy]; };
  for (const u of uylar) for (let i = 0; i < r.length; i++) for (let j = 0; j < u.r.length; j++) { const p = r[i], p2 = r[(i + 1) % r.length], q = u.r[j], q2 = u.r[(j + 1) % u.r.length];
    for (const [a, b] of [[p, on(p, q, q2)], [on(q, p, p2), q]] as [XY, XY][]) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < o.d - 1e-6) o = { a, b, d }; } }
  return o;
}
function maydonlar(S: AlbomSrc, V: Variant, ua: boolean): Mayd[] {
  const out: Mayd[] = [], TR = ['bolalar', 'sport', 'kattalar', 'xojalik'];
  for (const [k, m] of Object.entries(V.prog)) if (!YUZA.has(k)) for (const pg of m) {
    const m2 = mpArea([pg]); if (m2 < 4) continue;
    const bl = (V.blocks ?? []).find(b => ptInPoly(b.p, pg)), el = bl?.el, tur = H4_OF[k], q = orta(pg), y = engYaqin(pg[0], S.C.uylar);
    // 4-jadval: bolalar 10, kattalar 6, sport 10–40, xoʻjalik 20 m (N); Ukraina — табл. 6.4, soni yoʻqlariga andoza (dastur.ts bldNeed)
    const kerak = el ? bldNeed(el, ua) || null : tur ? (ua ? { bolalar: UA_GAP.andoza, kattalar: UA_GAP.andoza, sport: UA_GAP.sport, xojalik: null }[tur] : { bolalar: 10, kattalar: 6, sport: 10, xojalik: 20 }[tur]) : null;
    out.push({ no: 0, k, n: el ? ELEM[el].n : ZNOM[k] ?? ZONES[k as ZoneKind]?.n ?? k, pg, m2, c: q.c, ich: q.r, el, tur, kerak, ...y });
  }
  const o = (m: Mayd) => { const i = TR.indexOf(m.tur ?? ''); return i < 0 ? 9 : i; };
  return out.sort((a, b) => o(a) - o(b) || b.m2 - a.m2).map((m, i) => ({ ...m, no: i + 1 }));
}

/* ---------- reja qatlamlari ---------- */
/** Atrof: blok yeri, qoʻshni hovlilar, koʻchalar va uylar (qavati bilan). ich — yozuv sigʻadigan joy tekshiruvi */
function atrof(S: AlbomSrc, P: Pj, o: { nom?: (p: [number, number]) => boolean; fs?: number; uy?: string } = {}): string {
  const X = S.C.mrCtx; let g = ''; if (!X) return g;
  if (X.block) g += fillD(mp(P, X.block), RNG.yer);
  for (const k of ['paving', 'green', 'paths']) for (const l of X.land) if (l.part === k) g += fillD(mp(P, l.mp), k === 'green' ? RNG.maysaA : RNG.qopA);
  for (const s of X.streets) g += fillD(mp(P, s.mp), s.part === 'yashil' || s.part === 'ajratuvchi' ? RNG.maysaA : STP[s.part] ?? '#e3e0da', s.part === 'qatnov' || s.part === 'trotuar' ? ` stroke="#cfcac2" stroke-width=".1"` : '');
  for (const b of X.blds) g += fillD(mp(P, b.mp), '#000', ` fill-opacity=".1" transform="translate(.7 .7)"`);
  for (const b of X.blds) g += fillD(mp(P, b.mp), o.uy ?? RNG.uy, ` stroke="${K.ink}" stroke-width=".3"`);
  if (o.nom) for (const b of X.blds) { if (!b.fl || !b.mp[0]?.length) continue; const fs = o.fs ?? 2.8, s = soz(`${b.fl} qavat`), w = matnEni(s, fs, true) / 2 + 1, q = orta(b.mp[0], p => { const [x, y] = P.p(p); return ([[-w, -fs], [w, -fs], [w, fs], [-w, fs]] as XY[]).every(d => o.nom!([x + d[0], y + d[1]])); }); if (q.r > 0) { const [x, y] = P.p(q.c); g += T(x, y + fs * 0.35, s, { s: fs, w: 700, a: 'middle' }); } }
  return g;
}
/** Hovli yuzasi: maysa, oʻtloq, zonalar, yongʻin yoʻli, yoʻlak qoplamasi va jihozlar. rang — zona ranglarini almashtirish; och — fon uchun */
function yuza(S: AlbomSrc, V: Variant, P: Pj, o: { rang?: (k: string) => string; maysa?: string; yol?: string; jihoz?: boolean } = {}): string {
  let g = fillD(P.d([S.site.boundary]), o.maysa ?? RNG.maysa); const zc = o.rang ?? zrang;
  for (const k of ['otloq', ...Object.keys(V.prog).filter(k => k !== 'otloq' && k !== 'yongin' && k !== 'tadbir')]) if (V.prog[k]?.length) g += fillD(mp(P, V.prog[k]), zc(k), YUZA.has(k) ? '' : ` stroke="${RNG.yolC}" stroke-width=".14"`);
  if (V.prog.yongin?.length) g += fillD(mp(P, V.prog.yongin), zc('yongin'));
  if (V.pave?.length) g += fillD(mp(P, V.pave), o.yol ?? RNG.yol, ` stroke="${RNG.yolC}" stroke-width=".14"`);
  if (V.prog.yongin?.length) g += fillD(mp(P, V.prog.yongin), 'none', ` stroke="${K.ink}" stroke-width=".22" stroke-dasharray="1.6 .9"`);
  for (const l of S.C.lakes) g += fillD(mp(P, l), K.water, ` stroke="${K.waterL}" stroke-width=".15"`);
  return o.jihoz === false ? g : g + jihozlar(S, V, P);
}
/** Maydoncha chiziqlari (Master reja) va jihozlar */
function jihozlar(S: AlbomSrc, V: Variant, P: Pj): string {
  let g = '';
  for (const k of S.C.mrCtx?.kit ?? []) if (k.pg) g += fillD(mp(P, k.pg), '#ffffff', ` stroke="${K.ink}" stroke-width=".12"`); else if (k.ln) g += strokeD(P.ln(k.ln), K.ink, 0.12);
  for (const l of V.marks ?? []) g += strokeD(P.ln(l), K.ink, 0.12);
  for (const fu of V.furn ?? []) { const f = furnById(fu.id); if (!f) continue; const [x, y] = P.p(fu.p), w = Math.max(0.6, f.w * P.k), d = Math.max(0.5, f.d * P.k); g += f.shape === 'circle' ? `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(w / 2)}" fill="#ffffff" stroke="${K.ink}" stroke-width=".16"/>` : `<rect x="${f2(-w / 2)}" y="${f2(-d / 2)}" width="${f2(w)}" height="${f2(d)}" fill="#ffffff" stroke="${K.ink}" stroke-width=".16" transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(P.rot - fu.a * 180 / Math.PI)})"/>`; }
  return g;
}
const tojlar = (P: Pj, D: Planting, o: { op?: number; nuqta?: boolean } = {}): string => D.trees.map(t => { const [x, y] = P.p(t.p); return `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(t.crown / 2 * P.k)}" fill="${RNG.toj}" fill-opacity="${o.op ?? 0.34}" stroke="${RNG.tojC}" stroke-width=".16"/>${o.nuqta === false ? '' : `<circle cx="${f2(x)}" cy="${f2(y)}" r=".4" fill="${RNG.tojC}"/>`}`; }).join('') + D.shrubs.map(s => { const [x, y] = P.p(s.p); return csym('butaGuruh', x, y, 1.5 * P.k + 0.5); }).join('');
/** Kirishlar: qora uchburchak uy eshigiga (uchi devorda) yoki uylar oraligʻidan hovli ichiga qaragan */
function kirish(S: AlbomSrc, V: Variant, P: Pj): string {
  const B = S.site.boundary, a0 = P.rot * Math.PI / 180, uz = B.map((p, i) => Math.hypot(B[(i + 1) % B.length][0] - p[0], B[(i + 1) % B.length][1] - p[1])), per = uz.reduce((t, l) => t + l, 0); let g = '';
  /** halqadagi eng yaqin nuqta, shu qirraning birlik yoʻnalishi va halqa boʻylab oʻrni */
  const yaqin = (r: Ring, p: XY) => { let o = { d: Infinity, q: p, t: [1, 0] as XY, s: 0 }, s = 0; r.forEach((u, i) => { const v = r[(i + 1) % r.length], dx = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dx, dy); if (l > 1e-6) { const t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / l / l)), q: XY = [u[0] + dx * t, u[1] + dy * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < o.d - 1e-6) o = { d, q, t: [dx / l, dy / l], s: s + t * l }; } s += l; }); return o; };
  const nuq = (s0: number): XY => { let s = ((s0 % per) + per) % per, i = 0; while (i < B.length - 1 && s > uz[i]) s -= uz[i++]; const u = B[i], v = B[(i + 1) % B.length], t = uz[i] ? s / uz[i] : 0; return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]; };
  for (const e of V.gates) {
    // hovli ichiga qaragan yoʻnalish: chegaraning 6 m li boʻlagiga tik (yumaloq burchakda bitta mayda qirra aldamasin)
    const c = yaqin(B, e.p), u0 = nuq(c.s - 3), u1 = nuq(c.s + 3), l = Math.hypot(u1[0] - u0[0], u1[1] - u0[1]); let n: XY = l > 0.5 ? [-(u1[1] - u0[1]) / l, (u1[0] - u0[0]) / l] : [-c.t[1], c.t[0]]; if (!ptInPoly([c.q[0] + n[0] * 1.2, c.q[1] + n[1] * 1.2], [B])) n = [-n[0], -n[1]];
    // eshik: tashqi tomonda 5 m gacha yaqin, hovliga yuz turgan devor bor. Oraliqda devor yon tomonda boʻladi
    let q = c.q, bor = false, dm = 5; for (const h of S.C.uylar) { const y = yaqin(h.r, c.q); if (y.d >= dm) continue; const w: XY = [-y.t[1], y.t[0]], k = w[0] * n[0] + w[1] * n[1]; if (Math.abs(k) < 0.6 || (y.d > 0.6 && -((y.q[0] - c.q[0]) * n[0] + (y.q[1] - c.q[1]) * n[1]) < 0.75 * y.d)) continue; dm = y.d; bor = true; q = y.q; n = k < 0 ? [-w[0], -w[1]] : w; }
    // varaqda: n hovli ichiga qaraydi; eshikda uch devorda, oraliqda uch hovli ichida
    const [x, y] = P.p(q), nx = n[0] * Math.cos(a0) + n[1] * Math.sin(a0), ny = -(n[1] * Math.cos(a0) - n[0] * Math.sin(a0)), u = bor ? 0 : 2.6, z = bor ? 2.6 : 0;
    g += `<path d="M${f2(x + nx * u)} ${f2(y + ny * u)}L${f2(x + nx * z - ny * 1.5)} ${f2(y + ny * z + nx * 1.5)}L${f2(x + nx * z + ny * 1.5)} ${f2(y + ny * z - nx * 1.5)}Z" fill="${K.ink}"/>`;
  }
  return g;
}
/** Odamlar oqimi yoʻlak oʻqi boʻylab: har juftlik (kirish va maydoncha yoki ikki kirish) tarmoqdagi eng qisqa yoʻldan yuradi, boʻlaklarda yuki yigʻiladi */
function oqimlar(V: Variant, ods: { a: XY; b: XY; f: number }[]): { g: XY[]; f: number }[] {
  const N: XY[] = [], A: [number, number][][] = [], zan: number[][] = [], ds = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const tugun = (p: XY) => { N.push(p); A.push([]); return N.length - 1; }, ula = (i: number, j: number) => { const d = ds(N[i], N[j]); A[i].push([j, d]); A[j].push([i, d]); };
  for (const p of V.paths) { const c: number[] = []; p.g.forEach((q, i) => { if (!i) { c.push(tugun(q)); return; } const a = p.g[i - 1], n = Math.max(1, Math.ceil(ds(a, q))); for (let k = 1; k <= n; k++) { c.push(tugun([a[0] + (q[0] - a[0]) * k / n, a[1] + (q[1] - a[1]) * k / n])); ula(c[c.length - 2], c[c.length - 1]); } }); zan.push(c); }
  zan.forEach((c, i) => zan.forEach((d, j) => { if (i === j) return; for (const e of [c[0], c[c.length - 1]]) { const q = d.reduce((m, n) => (ds(N[n], N[e]) < ds(N[m], N[e]) ? n : m)); if (ds(N[q], N[e]) < 3) ula(e, q); } if (j > i) for (const e of c) { const q = d.reduce((m, n) => (ds(N[n], N[e]) < ds(N[m], N[e]) ? n : m)); if (ds(N[q], N[e]) < 0.75) ula(e, q); } }));
  if (!N.length) return [];
  // yongʻin-qutqaruv yoʻli ham piyoda yuradigan yuza: 1 m li toʻr, oʻrtasidan yurish arzonroq. Yoʻlak uchlari shu toʻrga ulanadi
  const n0 = N.length, YL = V.prog.yongin ?? []; if (YL.length) {
    const [x0, y0, x1, y1] = bbox(YL.flatMap(g => g[0])), nx = Math.ceil(x1 - x0) + 1, E = YL.flatMap(g => g.flatMap(r => r.map((a, i) => [a, r[(i + 1) % r.length]] as [XY, XY]))), id = new Map<number, number>(), och = new Map<number, number>();
    for (let y = y0 + 0.5; y < y1; y++) for (let x = x0 + 0.5; x < x1; x++) { const p: XY = [x, y]; if (!YL.some(g => ptInPoly(p, g))) continue; let d = 3; for (const [a, b] of E) d = Math.min(d, distSeg(p, a, b)); const i = tugun(p); id.set(Math.round(y - y0 - 0.5) * nx + Math.round(x - x0 - 0.5), i); och.set(i, 1 + 1.5 * Math.max(0, 1.8 - d)); }
    for (const [k, i] of id) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const j = id.get(k + dy * nx + dx); if (j == null || Math.abs(N[j][0] - N[i][0]) > 1.5) continue; const d = ds(N[i], N[j]) * (och.get(i)! + och.get(j)!) / 2; A[i].push([j, d]); A[j].push([i, d]); }
    const L = [...id.values()]; if (L.length) for (const c of zan) for (const e of [c[0], c[c.length - 1]]) { const q = L.reduce((m, n) => (ds(N[n], N[e]) < ds(N[m], N[e]) ? n : m)); if (ds(N[q], N[e]) < 4.5) ula(e, q); }
  }
  const yaqin = (p: XY) => N.slice(0, n0).reduce((m, q, i) => (ds(q, p) < ds(N[m], p) ? i : m), 0), yuk = new Map<string, number>(), guruh = new Map<number, { t: number; f: number }[]>();
  for (const o of ods) { const s = yaqin(o.a), t = yaqin(o.b); if (ds(N[s], o.a) > 8 || s === t) continue; (guruh.get(s) ?? guruh.set(s, []).get(s)!).push({ t, f: o.f }); }
  for (const [s, L] of guruh) {
    const d = new Float64Array(N.length).fill(Infinity), pr = new Int32Array(N.length).fill(-1), bol = new Uint8Array(N.length); d[s] = 0;
    for (;;) { let u = -1; for (let i = 0; i < N.length; i++) if (!bol[i] && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i; if (u < 0) break; bol[u] = 1; for (const [v, w] of A[u]) if (d[u] + w < d[v]) { d[v] = d[u] + w; pr[v] = u; } }
    for (const { t, f } of L) for (let v = t; pr[v] >= 0; v = pr[v]) { const k = `${Math.min(v, pr[v])}|${Math.max(v, pr[v])}`; yuk.set(k, (yuk.get(k) ?? 0) + f); }
  }
  const out: { g: XY[]; f: number }[] = [], ozi = new Set(zan.flatMap(c => c.slice(1).map((v, i) => `${Math.min(c[i], v)}|${Math.max(c[i], v)}`))); const ulama = new Map<number, [number, number][]>(); for (const [k, f] of yuk) if (!ozi.has(k)) { const [i, j] = k.split('|').map(Number); if (i < n0 && j < n0) { out.push({ g: [N[i], N[j]], f }); continue; } for (const [a, b] of [[i, j], [j, i]]) (ulama.get(a) ?? ulama.set(a, []).get(a)!).push([b, f]); }
  // yongʻin yoʻlidagi boʻlaklar: tarmoqlanish joylari orasida bitta silliq chiziq
  const uch = (i: number) => { const q = ulama.get(i)!; return i < n0 || q.length !== 2 || Math.abs(q[0][1] - q[1][1]) > 1e-9 * Math.max(1, q[0][1]); }, bosilgan = new Set<string>(), kal = (a: number, b: number) => `${Math.min(a, b)}|${Math.max(a, b)}`;
  for (const i0 of ulama.keys()) if (uch(i0)) for (const [j0, f] of ulama.get(i0)!) { if (bosilgan.has(kal(i0, j0))) continue; const c = [i0, j0]; bosilgan.add(kal(i0, j0)); for (let v = j0, u = i0; !uch(v);) { const nx = ulama.get(v)!.find(q => q[0] !== u); if (!nx || bosilgan.has(kal(v, nx[0]))) break; bosilgan.add(kal(v, nx[0])); u = v; v = nx[0]; c.push(v); } out.push({ g: chaikin(simplify(c.map(i => N[i]), 0.7), 2, false), f }); }
  for (const c of zan) for (let i = 1, b: { g: XY[]; f: number } | null = null; i < c.length; i++) { const f = yuk.get(`${Math.min(c[i - 1], c[i])}|${Math.max(c[i - 1], c[i])}`) ?? 0; if (b && Math.abs(b.f - f) < 1e-9 * Math.max(1, f)) b.g.push(N[c[i]]); else { b = f > 0 ? { g: [N[c[i - 1]], N[c[i]]], f } : null; if (b) out.push(b); } }
  return out;
}
/** Kesim chizigʻining rejadagi izi: ikki uchida qalin chiziq, qarash yoʻnalishi va harf */
function kesimIzi(P: Pj, Q: HKesim): string {
  const h = Q.name[0], v: XY = [-Q.u[1], Q.u[0]], at = (s: number): XY => [Q.o[0] + Q.u[0] * s, Q.o[1] + Q.u[1] * s]; let g = '';
  for (const [s, d] of [[Q.s0, -1], [Q.s1, 1]] as [number, number][]) { const a = P.p(at(s + d * 1.2)), m = 1 / P.k, b = P.p(at(s + d * (1.2 + 6 * m))), e = P.p([at(s + d * 1.2)[0] + v[0] * 4 * m, at(s + d * 1.2)[1] + v[1] * 4 * m]), ux = (e[0] - a[0]) / 4, uy = (e[1] - a[1]) / 4;
    g += L(a[0], a[1], b[0], b[1], K.ink, 0.9) + L(a[0], a[1], e[0], e[1], K.ink, 0.3) + `<path d="M${f2(e[0])} ${f2(e[1])}L${f2(e[0] - ux * 1.8 - uy * 0.7)} ${f2(e[1] - uy * 1.8 + ux * 0.7)}L${f2(e[0] - ux * 1.8 + uy * 0.7)} ${f2(e[1] - uy * 1.8 - ux * 0.7)}Z" fill="${K.ink}"/>` + T((a[0] + b[0]) / 2 + ux * 3.4, (a[1] + b[1]) / 2 + uy * 3.4 + 1.2, h, { s: 3.6, w: 700, a: 'middle' }); }
  return g;
}
/** iz yozuvlari egallagan joylar (qavat yozuvi ustiga tushmasin) */
const izJoy = (P: Pj, KS: HKesim[]): [number, number][] => KS.flatMap(Q => ([[Q.s0, -1], [Q.s1, 1]] as [number, number][]).map(([s, d]) => { const m = 1 / P.k, q = s + d * (1.2 + 3 * m); return P.p([Q.o[0] + Q.u[0] * q - Q.u[1] * 2 * m, Q.o[1] + Q.u[1] * q + Q.u[0] * 2 * m]); }));
/** birinchi harf bosh harf */
const bosh1 = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** matndagi sonlar: vergulli kasr va minglik oraliq (hujjat raqamlariga tegmaydi) */
const sonli = (s: string): string => s.replace(/(^|[^\d.])(\d+)\.(\d+)(?![\d.])/g, '$1$2,$3').replace(/(^|[^\d.,-])(\d{4,})(?![\d.-])/g, (_, a: string, n: string) => a + fmt(+n));
/** Halqadagi nina uchlari (qirra oʻz ustidan qaytgan) va takror nuqtalar olinadi: chegara chizigʻi uchastkadan chiqib turmasin */
function tozaHalqa(r: Ring): Ring {
  let q = r.slice(); for (let it = 0; it < 8 && q.length > 3; it++) { const n = q.length, o = q.filter((p, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n], ux = a[0] - p[0], uy = a[1] - p[1], vx = b[0] - p[0], vy = b[1] - p[1], la = Math.hypot(ux, uy), lb = Math.hypot(vx, vy); return la > 0.02 && (lb < 0.02 || (ux * vx + uy * vy) / (la * lb) < 0.995); }); if (o.length === n) break; q = o; }
  return q;
}
/** Chizmani hovli chegarasi ichida qoldiradi */
const ichkarida = (P: Pj, B: Ring, g: string): string => { const id = `bgi${yangiId()}`; return `<clipPath id="${id}"><path d="${P.d([B])}"/></clipPath><g clip-path="url(#${id})">${g}</g>`; };
/** Chizma katagi: och fon va kesish */
const kadr = (r: { x: number; y: number; w: number; h: number }, ich: string): string => clip(r, R(r.x, r.y, r.w, r.h, '#f5f4f0', 'none', 0) + ich);
const raqam = (x: number, y: number, n: number | string): string => `<circle cx="${f2(x)}" cy="${f2(y)}" r="2.7" fill="${K.ink}"/>` + T(x, y + 1.1, n, { s: 3.1, w: 700, a: 'middle', c: '#ffffff' });
const oq = (x: number, y: number, s: string, fs = 2.8, a: 'start' | 'middle' | 'end' = 'middle'): string => { s = soz(s); const w = matnEni(s, fs, true); return R(x - (a === 'middle' ? w / 2 : a === 'end' ? w : 0) - 0.6, y - fs * 0.86, w + 1.2, fs * 1.14, '#ffffff', 'none', 0, ' fill-opacity=".88"') + T(x, y, s, { s: fs, w: 700, a }); };
/** Oʻlcham chizigʻi (45° li kertik) va oʻrtasida qiymat; band — varaqda egallangan joylar [x0, y0, x1, y1]: qiymat ularga tushmaydigan joyga suriladi */
function olcham(P: Pj, a: XY, b: XY, s: string, band: number[][] = []): string {
  const [x1, y1] = P.p(a), [x2, y2] = P.p(b), l = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / l, uy = (y2 - y1) / l, tk = (x: number, y: number) => L(x - (ux + uy) * 0.9, y - (uy - ux) * 0.9, x + (ux + uy) * 0.9, y + (uy - ux) * 0.9, K.ink, 0.35);
  const w = matnEni(soz(s), 2.9, true), nx = -uy, ny = ux, sg = ny > 0 || (Math.abs(ny) < 0.01 && nx < 0) ? -1 : 1, off = Math.abs(nx) * (w / 2 + 1.4) + Math.abs(ny) * 2.6;
  const joy = [0.5, 0.36, 0.64, 0.22, 0.78].flatMap(t => [sg, -sg].map(q => { const x = x1 + (x2 - x1) * t + nx * q * off, y = y1 + (y2 - y1) * t + ny * q * off + 1; return { x, y, r: [x - w / 2 - 0.6, y - 2.6, x + w / 2 + 0.6, y + 0.9] }; })), e = joy.find(j => !band.some(v => j.r[0] < v[2] && j.r[2] > v[0] && j.r[1] < v[3] && j.r[3] > v[1])) ?? joy[0];
  band.push(e.r); return L(x1, y1, x2, y2, K.ink, 0.25) + tk(x1, y1) + tk(x2, y2) + oq(e.x, e.y, s, 2.9);
}
/** Shimol va masshtab taglik joyi: uchastkaga eng kam tushadigan burchak */
function shimolJoy(P: Pj, B: Ring, r = CHZ): [number, number] {
  const { w, h } = PLT, C4: [number, number][] = [[r.x + 3, r.y + r.h - h - 3], [r.x + 3, r.y + 3], [r.x + r.w - w - 3, r.y + 3], [r.x + r.w - w - 3, r.y + r.h - h - 3]], pr = B.map(p => P.p(p)) as XY[];
  const us = (c: [number, number]) => { let n = 0; for (let i = 0; i <= 10; i++) for (let j = 0; j <= 4; j++) if (ptInPoly([c[0] + w * i / 10, c[1] + h * j / 4], [pr])) n++; return n; };
  return C4.reduce((m, c) => (us(c) < us(m) ? c : m));
}
function shimolMasshtab(P: Pj, B: Ring, r = CHZ): string {
  const [x, y] = shimolJoy(P, B, r), { w, h } = PLT; return R(x, y, w, h, '#ffffff', 'none', 0, ' fill-opacity=".9"') + shimol(x + 9, y + h / 2 + 0.6, P.rot, 5) + scaleBar(x + 21, y + 7.5, P, w - 23);
}

/* ---------- quyoshli soat maydoni: toʻrdan silliq izochiziqlar ---------- */
interface Dala { x0: number; y0: number; st: number; nx: number; ny: number; v: Float64Array; ich: Uint8Array }
/** Uchastka ichidagi nuqtalarda f; chetidan tashqariga ikki katak cho‘zilgan va yumshatilgan, chizmada chegara bilan kesiladi */
function dala(B: Ring, st: number, f: (p: XY[]) => number[]): Dala {
  const [x0, y0, x1, y1] = bbox(B), nx = Math.ceil((x1 - x0) / st) + 6, ny = Math.ceil((y1 - y0) / st) + 6, X0 = x0 - 2.5 * st, Y0 = y0 - 2.5 * st, n = nx * ny, ich = new Uint8Array(n), pts: XY[] = [], ix: number[] = [];
  for (let k = 0; k < n; k++) { const p: XY = [X0 + (k % nx) * st, Y0 + Math.floor(k / nx) * st]; if (ptInPoly(p, [B])) { ich[k] = 1; pts.push(p); ix.push(k); } }
  const r = f(pts); let v = new Float64Array(n).fill(NaN); ix.forEach((k, i) => { v[k] = r[i]; });
  const qosh = (k: number) => { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = (k % nx) + dx, y = Math.floor(k / nx) + dy; if (x < 0 || y < 0 || x >= nx || y >= ny) continue; const q = v[y * nx + x]; if (Number.isFinite(q)) { const w = (dx ? 1 : 2) * (dy ? 1 : 2); s += q * w; c += w; } } return c ? s / c : NaN; };
  for (let it = 0; it < 3; it++) v = v.map((q, k) => (Number.isFinite(q) ? q : qosh(k)));
  v = v.map((q, k) => (Number.isFinite(q) ? qosh(k) : q));
  return { x0: X0, y0: Y0, st, nx, ny, v, ich };
}
/** v ≥ lev boʻlgan yuzalar chizigʻi (marching squares, kesishish nuqtasi chiziqli oraliqdan) */
function izo(D: Dala, lev: number): Ring[] {
  const { nx, ny, st } = D, val = (i: number, j: number) => { const q = i < 0 || j < 0 || i >= nx || j >= ny ? NaN : D.v[j * nx + i]; return Number.isFinite(q) ? q : lev - 1; }, seg = new Map<string, [XY, string][]>(), all: [XY, XY][] = [];
  const key = (p: XY) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`, at = (i: number, j: number): XY => [D.x0 + i * st, D.y0 + j * st], mid = (a: XY, va: number, b: XY, vb: number): XY => { const t = (lev - va) / (vb - va || 1e-9); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
    const v = [val(i, j), val(i + 1, j), val(i + 1, j + 1), val(i, j + 1)], p = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], c = v.reduce((s, q, z) => s + (q >= lev ? 1 << z : 0), 0); if (!c || c === 15) continue;
    const E = (z: number) => mid(p[z], v[z], p[(z + 1) % 4], v[(z + 1) % 4]), T4: Record<number, [number, number][]> = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 2], [1, 0]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[2, 1], [0, 3]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] };
    for (const [a, b] of T4[c]) all.push([E(a), E(b)]);
  }
  for (const [a, b] of all) { const k = key(a); if (!seg.has(k)) seg.set(k, []); seg.get(k)!.push([b, key(b)]); }
  const out: Ring[] = []; for (const [a] of all) { const k0 = key(a); let k = k0; const r: XY[] = []; let p = a; for (let g = 0; g < 1e5; g++) { const q = seg.get(k)?.pop(); if (!q) break; r.push(p); [p, k] = q; if (k === k0) break; } if (r.length > 2) out.push(r); }
  return out;
}

/* ---------- soya ---------- */
interface Uy { ring: Ring; h: number }
interface Toj { p: XY; r: number; hc: number }
const KENG = 41.3;   // Toshkent kengligi, ° (loyiha joyi nomaʼlum boʻlsa)
/** Bino va daraxt soyasi yerda (quyosh vaqti hr, yil kuni doy). Quyosh ufqda boʻlsa — boʻsh */
function soyaD(P: Pj, uy: Uy[], toj: Toj[], doy: number, hr: number, lat: number): string {
  const q = sunAt(lat, doy, hr); if (q.alt < 0.05) return '';
  const t = Math.tan(q.alt), dx = -Math.sin(q.az) / t, dy = -Math.cos(q.az) / t; let g = '';
  for (const b of uy) { const L = Math.min(b.h, 160 * t), o = b.ring.map(p => [p[0] + dx * L, p[1] + dy * L] as XY); g += P.d([b.ring]) + P.d([o]); for (let i = 0; i < b.ring.length; i++) { const j = (i + 1) % b.ring.length, a = b.ring[i], c = b.ring[j], r: Ring = [a, c, o[j], o[i]]; g += P.d([orient(r)]); } }
  g = g ? `<path d="${g}" fill="#000" fill-rule="nonzero"/>` : '';
  for (const k of toj) { const [x, y] = P.p([k.p[0] + dx * k.hc, k.p[1] + dy * k.hc]); g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(k.r * P.k)}" fill="#000"/>`; }
  return g;
}
/** halqani musbat yoʻnalishga keltirish — soya boʻlaklari bitta yoʻlda (nonzero) teshiksiz qoʻshiladi */
const orient = (r: Ring): Ring => { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return s < 0 ? [...r].reverse() : r; };

/* ---------- yashash muhitlari ---------- */
/** Har joy bitta muhitga tegishli: yetuk toj, buta, yomgʻir bogʻi, oʻtloq va gulzor, qolgani maysa. Yigʻindisi — ekiladigan yer (balans bilan bir xil) */
function muhitlar(S: AlbomSrc, V: Variant, D: Planting): { k: Hab; mp: MPoly; m2: number }[] {
  const { C } = S, zon = (f: (h: Hab | null) => boolean) => Object.keys(V.prog).filter(k => k !== 'tadbir' && f((ZONES[k as ZoneKind]?.hab ?? null) as Hab | null)).flatMap(k => V.prog[k]), doira = (p: XY, r: number): MPoly[number] => [Array.from({ length: 24 }, (_, i) => [p[0] + r * Math.cos(i * Math.PI / 12), p[1] + r * Math.sin(i * Math.PI / 12)] as XY)];
  let yer: MPoly = minus([[S.site.boundary]], [...C.blds.flat(), ...C.lakes.flat(), ...zon(h => !h), ...(V.pave ?? [])]);
  const ol = (L: MPoly): MPoly => { if (!L.length) return []; const U = birlashma(L), a = kesishma(yer, U); yer = minus(yer, U); return a; };
  const eski = C.trees.filter((_, i) => D.decisions[i] === 'saqlanadi' || D.decisions[i] === 'yol_suriladi').map(t => doira(t.p, Math.max(1, t.c / 2)));
  const L: [Hab, MPoly][] = [['suv', kesishma(C.lakes.flat(), [[S.site.boundary]])], ['daraxt', ol([...eski, ...D.trees.map(t => doira(t.p, t.crown / 2)), ...zon(h => h === 'daraxt')])], ['buta', ol([...D.shrubs.map(q => doira(q.p, 3)), ...zon(h => h === 'buta')])], ['botqoq', ol(zon(h => h === 'botqoq'))], ['otloq', ol(zon(h => h === 'otloq'))]];
  return [...L, ['maysa', yer] as [Hab, MPoly]].map(([k, mp]) => ({ k, mp, m2: mpArea(mp) })).filter(q => q.m2 > 0.5);
}
/** Oylar: jumla ichida */
const OYT = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
/** ketma-ket oylar «mart–iyun» koʻrinishida, boʻlaklari vergul bilan */
const oraliqOy = (L: string[]): string => { const o: string[] = []; let a = ''; L.forEach((m, i) => { const k = OYT.indexOf(m); if (!a) a = m; if (OYT.indexOf(L[i + 1]) !== k + 1) { o.push(a === m ? m : `${a}–${m}`); a = ''; } }); return o.join(', '); };
/** Muhit ranglari: boshqa varaqlar bilan bir oilada, yumshoq */
const MRNG: Record<Hab, string> = { suv: '#b9d6e2', botqoq: '#9cc7b1', daraxt: '#86ad7c', buta: '#b3c26f', otloq: '#e6e7b4', maysa: '#d3e4c4', yashil: '#e4eadb' };
/** Hovlidagi muhit nomlari va kim uchun nima qilinishi: faqat loyihada bor narsa yoziladi */
const MNOM: Record<Hab, string> = { suv: 'Ochiq suv', botqoq: 'Yomgʻir bogʻi', daraxt: 'Daraxt toji (yetuk)', buta: 'Buta guruhlari', otloq: 'Oʻtloq va gulzor', maysa: 'Maysa', yashil: 'Boshqa yashil yer' };

/* ---------- albom ---------- */
export function hovliAlbom(S0: AlbomSrc): AlbomSheet[] {
  idNol(); const S: AlbomSrc = { ...S0, site: { ...S0.site, boundary: tozaHalqa(S0.site.boundary) } };
  const { A, C, site } = S, DO = S.D[S.chosen]!, B = site.boundary, ichida = (v: Variant): Variant => (v.pave?.length ? { ...v, pave: kesishma(v.pave, [[B]]) } : v), V = ichida(DO.V), PN = parkNorm(site, true), ua = PN.ua, date = S.date ?? new Date().toLocaleDateString('ru-RU');
  const ids = (['A', 'B', 'C'] as const).filter(k => S.D[k]), pop = S.data.pop.reduce((t, c) => t + c.n, 0);
  const D = applyTreeEdits(C, plant(C, A, DO, S.cls), S.edits ?? [], DO), BL = balans(C, DO, true), NT = nets(C, A, DO, D, S.data, site.kind, true), FA = fauna(C, DO, D), SM = smeta({ C, DO, PL: D, N: NT, hovli: true, uya: FA.boxes.length, earth: S.CG ? S.CG.cut + S.CG.fill : 0 }, S.prices);
  const uylar: Uy[] = (C.mrCtx?.blds ?? []).flatMap(b => b.mp.map(pg => ({ ring: orient(pg[0]), h: b.fl * 3 }))), toj = (d: Planting, yoz = true): Toj[] => d.trees.filter(t => yoz || t.sp.g === 'igna').map(t => ({ p: t.p, r: t.crown / 2, hc: Math.max(3, t.crown * 0.75) }));
  const bur = burilish(B, ICH.w, ICH.h), q0 = qamrov(B, bur.rot), P = pj(q0.c, [CHZ.x + CHZ.w / 2, CHZ.y + CHZ.h / 2], bur.N, bur.rot), pads = maydonlar(S, V, ua), KS = hovliKesimlar(C, { ...DO, V }, D, NT.lamps, bur.rot), lat = Math.abs(site.origin[1]) > 10 ? site.origin[1] : KENG;
  // «Hovli · D-2»: birinchi soʻz varaq tilida, kod va loyiha nomi oʻzicha
  const nomi = asl(site.name.replace(/^([^·]+?)(\s*·\s*)(.+)$/, (_, a: string, b: string, c: string) => tarj(a) + b + c)), M2 = (v: number) => fmt(v), foiz = (v: number, d = 0) => `${fmt(v, d)} %`;

  /* varaq yigʻish */
  const out: { id: string; title: string; scale?: string; body: string }[] = [];
  /** Chizma chapda, matn ustuni oʻngda. Q — chizma proyeksiyasi (shimol va masshtab uchun) */
  const varaq = (id: string, title: string, chizma: string, bl: (Blok | null | false | undefined)[], Q: Pj | null = P) => {
    const t = qatorla(tarj(title), UW, 5, true), y = FR.y + 8.5;
    out.push({ id, title, scale: Q ? `1:${fmt(Q.N)}` : undefined, body: kadr(CHZ, chizma) + (Q ? shimolMasshtab(Q, B) : '') + L(SHT.x, FR.y, SHT.x, SHT.y, K.ink, 0.25) + t.map((s, i) => T0(UX, y + i * 6, s, { s: 5, w: 700 })).join('') + ustun(y + (t.length - 1) * 6 + 5.5, SHT.y - 4, bl).g });
  };
  const tola = (id: string, title: string, body: string, scale?: string) => out.push({ id, title, scale, body: T(TOLA.x, FR.y + 10, title, { s: 5, w: 700 }) + body });
  const J = (cols: [string, number, ('l' | 'r' | 'c')?][], rows: Satr[]): Blok => (fs, y) => jadval(UX, y, cols, rows, fs), BL2 = (s: string, items: Belgi[]): Blok => nomli(UX, s, (fs, y) => belgilar(UX, y, items, UW, fs)), izoh = (s: string): Blok => matn(UX, UW, s, { c: K.mut, k: 0.92 });
  const yozuvJoy = (Q: Pj, r = CHZ) => { const t = shimolJoy(Q, B, r); return ([x, y]: [number, number]) => x > r.x + 0.8 && x < r.x + r.w - 0.8 && y > r.y + 0.8 && y < r.y + r.h - 0.8 && !(x > t[0] - 1 && x < t[0] + PLT.w + 1 && y > t[1] - 1 && y < t[1] + PLT.h + 1); };
  /** Hamma reja asosi: atrof, uylar «N qavat», hovli yuzasi */
  const reja = (Q: Pj, o: Parameters<typeof yuza>[3] & { iz?: boolean } = {}) => { const joy = yozuvJoy(Q), iz = o.iz ? izJoy(Q, KS) : []; return atrof(S, Q, { nom: q => joy(q) && iz.every(([x, y]) => Math.abs(q[0] - x) > 5 || Math.abs(q[1] - y) > 5) }) + yuza(S, V, Q, o); };
  const chegara = (Q: Pj, w = 0.7) => border(S, Q, w), CHB: Belgi = { t: 'line', c: RED, l: 'Loyiha chegarasi' }, KIR: Belgi = { svg: (x, y) => `<path d="M${f2(x)} ${f2(y + 1.3)}L${f2(x - 1.4)} ${f2(y - 1.1)}L${f2(x + 1.4)} ${f2(y - 1.1)}Z" fill="${K.ink}"/>`, l: 'Kirish' };
  const TOJB: Belgi = { t: 'dot', c: RNG.toj, s: RNG.tojC, l: 'Yangi daraxt (yetuk toj)' }, YONB: Belgi | null = V.prog.yongin?.length ? { svg: (x, y) => R(x - 3.5, y - 1.4, 7, 2.8, RNG.yongin, K.ink, 0.22, ' stroke-dasharray="1.6 .9"'), l: 'Yongʻin-qutqaruv yoʻli' } : null;
  const bg = (c: string, l: string, ...bor: unknown[]): Belgi | null => (!bor.length || bor[0] ? { t: 'fill', c, s: RNG.yolC, l } : null), bor = <X,>(a: (X | null | false | undefined)[]) => a.filter(Boolean) as X[];

  /* 1. Titul: tanlangan variantning illyustrativ rejasi, yozgi soya bilan */
  out.push({ id: 'titul', title: 'Titul varagʻi', body: '', scale: `1:${fmt(bur.N)}` });
  const titul = (list: string[][]) => {
    const rasm = atrof(S, P) + render(S, V, P, D, false, { asos: '#d3e4b8', rang: k => TRNG[k] ?? zrang(k), ost: jihozlar(S, V, P) }) + `<g opacity=".15">${soyaD(P, uylar, [], 172, 14, lat)}</g>` + atrofUy(S, P) + chegara(P, 0.8), nm = qatorla(tarj(nomi), UW, 9, true); let y = FR.y + 9;
    let g = kadr(CHZ, rasm) + shimolMasshtab(P, B) + L(SHT.x, FR.y, SHT.x, SHT.y, K.ink, 0.25) + T(UX, y, 'Landshaft loyihasi, konsepsiya', { s: 2.8, w: 700, c: K.mut }); y += 10;
    nm.forEach(s => { g += T0(UX, y, s, { s: 9, w: 700 }); y += 10; });
    return g + ustun(y - 5, SHT.y - 4, [matn(UX, UW, site.place, { k: 1.15 }), nomli(UX, `Variant: ${V.name}`, matn(UX, UW, V.desc)), J([['Asosiy koʻrsatkich', 58], ['Qiymat', 36, 'r']], bor<string[]>([['Hovli maydoni', `${M2(BL.site)} m²`], pop > 0 && ['Aholi', `${fmt(pop)} kishi`], ['Koʻkalamzor (ekiladigan yer)', foiz(V.m.greenPct)], ['Maydonchalar', `${M2(Object.values(h4Areas(V.prog)).reduce((a, b) => a + b, 0))} m²`], ['Yangi daraxtlar', `${D.trees.length} dona`], ['Taxminiy qiymat', `${jamiOraliq(SM)} mln soʻm`]])), J([['№', 9, 'c'], ['Varaq', 62], ['Masshtab', 23, 'r']], list)]).g;
  };

  /* 2. Umumiy maʼlumotlar: hovli atrofi bilan, koʻrsatkichlar va hudud balansi */
  {
    const N = masshtab(q0.w + 30, q0.h + 30, CHZ.w, CHZ.h), Q = pj(q0.c, [CHZ.x + CHZ.w / 2, CHZ.y + CHZ.h / 2], N, bur.rot), nom = yozuvJoy(Q), kod = site.name.replace(/^.*·\s*/, '');
    // hovlining ichki oʻlchami: devordan devorgacha, kesim chiziqlari boʻylab
    const at = (q: HKesim, s: number): XY => [q.o[0] + q.u[0] * s, q.o[1] + q.u[1] * s], olch = KS.map(q => [at(q, q.s0), at(q, q.s1), `${fmt(q.s1 - q.s0, 1)} m`] as [XY, XY, string]), chiziq = olch.map(([a, b]) => [Q.p(a), Q.p(b)]);
    const c = orta([B], p => { const [x, y] = Q.p(p); return chiziq.every(([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = Math.abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / l; return d > (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 9 : 17); }); }).c, [cx, cy] = Q.p(c);
    const band = [[cx - 11, cy - 7, cx + 11, cy + 7]]; // hovli nomi va yuzasi turgan joy: oʻlcham qiymati unga tushmaydi
    const g = atrof(S, Q, { nom, fs: 3 }) + fillD(Q.d([B]), '#ffffff') + fillD(Q.d([B]), SARIQ, ' fill-opacity=".5"') + olch.map(([a, b, t]) => olcham(Q, a, b, t, band)).join('') + kirish(S, V, Q) + chegara(Q) + T(cx, cy, asl(kod), { s: 7, w: 700, a: 'middle' }) + T(cx, cy + 5.4, `${M2(BL.site)} m²`, { s: 3.6, a: 'middle' });
    const zn = new Map<string, number>(); for (const [k, a] of Object.entries(BL.zona)) { const n = ZNOM[k] ?? ZONES[k as ZoneKind]?.n ?? k; zn.set(n, (zn.get(n) ?? 0) + a); }
    const Z = [...zn].sort((a, b) => b[1] - a[1]), fl = (C.mrCtx?.blds ?? []).map(b => b.fl), yol = V.paths.reduce((s, p) => s + p.g.reduce((a, r, i) => (i ? a + Math.hypot(r[0] - p.g[i - 1][0], r[1] - p.g[i - 1][1]) : 0), 0), 0);
    const bal: [string, number][] = [['Maysa', BL.maysa], ['Oʻtloq (kam oʻriladigan)', BL.otloq], ...Z, ['Yoʻlaklar', BL.yolak], ['Yongʻin-qutqaruv yoʻli', BL.yongin], ['Suv yuzasi', BL.suv]];
    varaq('umumiy', 'Umumiy maʼlumotlar', g, [
      J([['Koʻrsatkich', 60], ['Qiymat', 34, 'r']], bor<string[]>([['Hovli maydoni', `${M2(BL.site)} m²`], pop > 0 && ['Aholi (Master reja)', `${fmt(pop)} kishi`], pop > 0 && ['Bir kishiga hovli', `${fmt(BL.site / pop, 1)} m²`], KS.length > 1 && ['Uzunligi va eni', `${fmt(Math.max(...KS.map(q => q.s1 - q.s0)))} × ${fmt(Math.min(...KS.map(q => q.s1 - q.s0)))} m`], fl.length > 0 && ['Atrofdagi uylar', `${fl.length} ta, ${Math.min(...fl)}–${Math.max(...fl)} qavat`], ['Kirishlar', `${V.gates.length} ta`], ['Yoʻlaklar uzunligi', `${fmt(yol)} m`], ['Yangi daraxtlar', `${D.trees.length} dona`], ['Toj soyasi, daraxtlar yetilganda', foiz(D.canopy1)]])),
      nomli(UX, 'Hudud balansi', J([['Yuza', 54], ['m²', 20, 'r'], ['%', 20, 'r']], [...bal.filter(b => b[1] > 0.5).map(([n, a]) => [n, M2(a), fmt(a / BL.site * 100, 1)]), { q: ['Jami', M2(BL.site), '100'] }])),
      izoh(`Koʻkalamzor (ekiladigan yer) ${foiz(V.m.greenPct, 1)}, meʼyor ≥ ${PN.green} % (${PN.greenSrc}).`),
      nomli(UX, 'Manbalar', izoh(`Chegara, uylar, koʻchalar va aholi Master rejadan. Uy balandligi: qavat × 3 m. ${ua ? 'Meʼyorlar: ДБН Б.2.2-12:2019, ДБН В.2.3-5:2018.' : 'Meʼyorlar: ShNQ 2.07.01-23, ShNQ 2.01.05-24.'}`)),
    ], Q);
  }

  /* 3. Uch variant: bir masshtabda yonma-yon, qaror uchun kerakli sonlar bilan; satrdagi eng yaxshi natija qalin */
  if (ids.length > 1) {
    // yonma-yon qator; keng hovli unda mayda chiqsa — 2 × 2: uch reja va jadval
    const n = ids.length, y0 = TOLA.y + 7, past = FR.y + FR.h - 5, keng = (TOLA.w - 8) / 2, bal = 117, N1 = masshtab(q0.w, q0.h, (TOLA.w - 6 * (n - 1)) / n - 3, 132), N2 = n === 3 ? masshtab(q0.w, q0.h, keng - 3, bal - 3) : Infinity, tort = N2 < N1 * 0.7, gap = tort ? 8 : 6, cw = tort ? keng : (TOLA.w - gap * (n - 1)) / n, N = tort ? N2 : N1; let g = '';
    const X = ids.map(i => { const d = S.D[i]!, bu = i === S.chosen, pl = bu ? D : plant(C, A, d, S.cls), nt = bu ? NT : nets(C, A, d, pl, S.data, site.kind, true), b = bu ? BL : balans(C, d, true), sm = bu ? SM : smeta({ C, DO: d, PL: pl, N: nt, hovli: true, uya: fauna(C, d, pl).boxes.length }, S.prices);
      return { i, V: ichida(d.V), pl, b, sm, soya: pathShade({ pts: d.V.paths.flatMap(p => sampleLine(p.g)), trees: toj(pl), blds: uylar, sun: sunAt(lat, 172, 15) }) }; });
    const dh = Math.max(...X.map(x => matn(0, cw, x.V.desc)(2.8, 0).h)), kw = tort ? 82 : 86, w1 = tort ? cw : SHT.x - 5 - TOLA.x, cwT = (w1 - kw) / n, sonlar: { k: string; f: (x: (typeof X)[number]) => string; q?: (x: (typeof X)[number]) => number; kop?: boolean }[] = [
      { k: 'Koʻkalamzor (ekiladigan yer), %', f: x => fmt(x.V.m.greenPct, 1), q: x => x.V.m.greenPct, kop: true }, { k: 'Maydonchalar, m²', f: x => M2(Object.values(h4Areas(x.V.prog)).reduce((a, b) => a + b, 0)) }, { k: 'Yoʻlaklar, m²', f: x => M2(x.b.yolak) },
      { k: 'Yangi daraxtlar, dona', f: x => String(x.pl.trees.length), q: x => x.pl.trees.length, kop: true }, { k: 'Toj soyasi, daraxtlar yetilganda, %', f: x => fmt(x.pl.canopy1), q: x => Math.round(x.pl.canopy1), kop: true }, { k: 'Yoʻlakning soyali qismi, 21-iyun 15:00, %', f: x => fmt(x.soya * 100), q: x => Math.round(x.soya * 100), kop: true },
      { k: 'Sugʻorish, iyulda, m³/sut', f: x => `${fmt(x.V.m.irrLo)}–${fmt(x.V.m.irrHi)}`, q: x => -(x.V.m.irrLo + x.V.m.irrHi) }, { k: 'Taxminiy qiymat, mln soʻm', f: x => jamiOraliq(x.sm), q: x => -Math.round((x.sm.lo + x.sm.hi) / 2e6) }];
    const qator = sonlar.map(r => { const q = r.q ? X.map(r.q) : [], m = Math.max(...q), farq = q.length > 0 && Math.min(...q) < m; return [r.k, ...X.map((x, i) => (farq && q[i] === m ? '**' : '') + r.f(x))]; });
    const xj = tort ? TOLA.x + cw + gap : TOLA.x, jd = (y: number, fs: number) => jadval(xj, y, [['Koʻrsatkich', kw], ...X.map(x => [x.V.name, cwT, 'r'] as [string, number, 'r'])], qator, fs), hq = q0.h / N * 1000 + 6; let fs = tort ? 3.4 : 3.8; while (fs > 2.3 && (tort ? jd(0, fs).h > 80 : past - jd(0, fs).h - dh - 9 - y0 < hq)) fs -= 0.2;
    const hj = jd(0, fs).h, ch = tort ? (past - y0 - 2 * dh - 14.8) / 2 : Math.min(past - hj - dh - 9 - y0, hq + 44), qad = ch + dh + 12.4, yj = tort ? y0 + qad - 3 : y0 + ch + dh + 9 + Math.max(0, past - hj - dh - 9 - y0 - ch) / 2;
    X.forEach((x, k) => { const r = { x: TOLA.x + (tort ? k % 2 : k) * (cw + gap), y: y0 + (tort && k > 1 ? qad : 0), w: cw, h: ch }, Q = pj(q0.c, [r.x + cw / 2, r.y + ch / 2], N, bur.rot);
      g += T(r.x, r.y - 2.6, x.V.name + (x.i === S.chosen ? ' (tanlangan)' : ''), { s: 3.6, w: 700 }) + kadr(r, atrof(S, Q) + yuza(S, x.V, Q, { jihoz: false }) + tojlar(Q, x.pl, { nuqta: false }) + chegara(Q, x.i === S.chosen ? 0.8 : 0.4)) + (k ? '' : R(r.x + 2, r.y + ch - 15, 34, 13, '#ffffff', 'none', 0, ' fill-opacity=".9"') + scaleBar(r.x + 4, r.y + ch - 8, Q, 30)) + matn(r.x, cw, x.V.desc)(2.8, r.y + ch + 2.4).g; });
    g += jd(yj, fs).g;
    // tanlov nimani beradi: variantlar farqi soʻz bilan
    const tan = X.find(x => x.i === S.chosen)!, bosh = (r: (typeof sonlar)[number]) => X.filter(x => r.q!(x) === Math.max(...X.map(r.q!))), nomi = (L: typeof X) => L.map(x => x.V.name).join(', ');
    const gap3 = [`Eng koʻp yangi daraxt: ${nomi(bosh(sonlar[3]))}.`, `Eng kam suv: ${nomi(bosh(sonlar[6]))}.`, `Eng arzon: ${nomi(bosh(sonlar[7]))}, tanlangan variantdan farqi ${fmt(Math.abs((tan.sm.lo + tan.sm.hi) / 2 - Math.min(...X.map(x => (x.sm.lo + x.sm.hi) / 2))) / 1e6)} mln soʻm.`];
    const xf = tort ? xj : SHT.x + 1, wf = tort ? SHT.x - 6 - xj : UW; g += ustun(tort ? yj + hj + 6 : yj, tort ? past : SHT.y - 3, [nomli(xf, 'Farqi nimada', matn(xf, wf, gap3.join(' '))), matn(xf, wf, 'Satrdagi eng yaxshi natija qalin yozilgan. Maydonchalar Master rejada belgilangan, shuning uchun uchala variantda deyarli bir xil.', { c: K.mut, k: 0.92 })]).g;
    tola('variant', 'Uch variant', g, `1:${fmt(N)}`);
  }

  /* 4. Bosh reja: maydonchalar raqam bilan, eksplikatsiya */
  {
    let g = reja(P, { iz: true }) + tojlar(P, D); g += kirish(S, V, P) + chegara(P) + KS.map(q => kesimIzi(P, q)).join('');
    for (const m of pads) { const [x, y] = P.p(m.c); g += raqam(x, y, m.no); }
    const jm = new Map<string, number>(); for (const f of V.furn ?? []) { const q = furnById(f.id); if (q) jm.set(q.n, (jm.get(q.n) ?? 0) + 1); } const jih = [...jm].sort((a, b) => b[1] - a[1]);
    varaq('bosh', 'Bosh reja', g, [
      pads.length > 0 && nomli(UX, 'Eksplikatsiya', J([['№', 9, 'c'], ['Nomi', 63], ['m²', 22, 'r']], pads.map(m => [String(m.no), m.n, M2(m.m2)]))),
      jih.length > 0 && nomli(UX, 'Jihozlar', J([['Nomi', 72], ['Soni', 22, 'r']], jih.map(([n, k]) => [n, String(k)]))),
      BL2('Shartli belgilar', bor<Belgi>([bg(RNG.maysa, 'Maysa', BL.maysa > 0.5), bg(RNG.otloq, 'Oʻtloq', BL.otloq > 0.5), bg(RNG.gul, 'Gulzor', BL.zona.gulzor), bg(RNG.bolalar, 'Bolalar maydonchasi', V.prog.bolalar?.length), bg(RNG.sport, 'Sport maydonchasi', V.prog.sport_mavjud?.length || V.prog.sport_yangi?.length), bg(RNG.kattalar, 'Dam olish maydonchasi', V.prog.kattalar?.length), bg(RNG.xizmat, 'Xoʻjalik maydonchasi', V.prog.xojalik?.length), bg(RNG.yol, 'Yoʻlak', V.pave?.length), YONB, D.trees.length > 0 && TOJB, D.shrubs.length > 0 && { svg: (x: number, y: number) => csym('butaGuruh', x, y, 1.6), l: 'Buta guruhi' }, V.gates.length > 0 && KIR, CHB])),
      izoh('Uylar va koʻchalar Master rejadan. Daraxt doirasi yetilgan toj oʻlchamida.'),
    ]);
  }

  /* 5. Kesimlar: uylar kesilgan holda, qish va yoz quyoshi */
  if (KS.length) {
    // nomi chizma yonida turadi (joy boʻlsa), boʻlmasa ustida
    const y0 = FR.y + 13, y1 = FR.y + FR.h - 33, sig = (q: HKesim, n: number) => q.len * 1000 / n <= TOLA.w, hk = (q: HKesim, n: number) => kesimH(q) * 1000 / n + ((TOLA.w - q.len * 1000 / n) / 2 > 40 ? 3 : 12) + KOST, jami = (M: number[]) => KS.reduce((t, q, i) => t + hk(q, M[i]), 0);
    // ikkala kesim bir masshtabda; kaltasi kamida 1,5 marta yirikroq sigʻsa — oʻz masshtabida
    const N0 = GOST.find(n => KS.every(q => sig(q, n)) && jami(KS.map(() => n)) <= y1 - y0) ?? 1000, NK = KS.map(() => N0); KS.forEach((q, i) => { const n = GOST.find(v => v <= N0 / 1.5 && sig(q, v) && jami(NK.map((m, j) => (j === i ? v : m))) <= y1 - y0); if (n) NK[i] = n; });
    const bosh = Math.min(22, (y1 - y0 - jami(NK)) / KS.length); let g = '', y = y0;
    KS.forEach((q, i) => { const N = NK[i], k = 1000 / N; y += bosh * 0.6; const x0 = TOLA.x + (TOLA.w - q.len * k) / 2, yb = y + hk(q, N) - KOST; g += T(TOLA.x, y + 4, `Kesim ${q.name}`, { s: 4, w: 700 }) + T(TOLA.x, y + 9, `M 1:${fmt(N)}`, { s: 2.8, c: K.mut }) + chizHovliKesim(q, x0, yb, N, lat);
      // oxirgi kesimning oʻng yonida joy boʻlsa — kesimlar oʻrni kichik rejada
      const bx = x0 + q.len * k + 5, bw = TOLA.x + TOLA.w - bx, bh = Math.min(74, yb + 14 - (y + 6)); if (i === KS.length - 1 && bw > 44 && bh > 36) { const w = Math.min(bw, 62), x = TOLA.x + TOLA.w - w, Q = pj(q0.c, [x + w / 2, yb + 14 - bh / 2], Math.max(q0.w / (w - 18), q0.h / (bh - 18)) * 1000, bur.rot); g += (C.mrCtx?.blds ?? []).map(b => (b.mp.every(pg => pg[0].every(p => { const [px, py] = Q.p(p); return px > x - 1 && px < x + w + 1 && py > yb + 10 - bh && py < yb + 18; })) ? fillD(mp(Q, b.mp), '#e9e6df') : '')).join('') + fillD(Q.d([B]), '#eef3e8') + pads.map(m => fillD(Q.d(m.pg), zrang(m.k))).join('') + strokeD(Q.d([B]), RED, 0.35) + KS.map(z => { const [a, b] = [z.s0 - 3, z.s1 + 3].map(t => Q.p([z.o[0] + z.u[0] * t, z.o[1] + z.u[1] * t])), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; return L(a[0], a[1], b[0], b[1], K.ink, 0.35, ' stroke-dasharray="3 .8 .6 .8"') + T(a[0] - ux * 2.6, a[1] - uy * 2.6 + 1.1, z.name[0], { s: 3, w: 700, a: 'middle' }) + T(b[0] + ux * 2.6, b[1] + uy * 2.6 + 1.1, z.name[0], { s: 3, w: 700, a: 'middle' }); }).join(''); }
      y = yb + KOST + bosh * 0.4; });
    const ts = tushSoyasi(KS[0], lat), yt: string[] = [];
    if (ts) { const qv = Math.ceil(ts.qish.devor / 3 - 0.05); yt.push(`21-dekabr, tush: quyosh ${fmt(ts.qish.q, 1)}°, janubdagi uy soyasi ${fmt(ts.qish.toliq)} m${qv > 0 ? `, qarshidagi uyning ${qv === 1 ? 'birinchi qavatigacha' : `${qv}-qavatigacha`} koʻtariladi` : ts.qarshi ? ', qarshidagi uyga yetmaydi' : ''}.`, `21-iyun, tush: quyosh ${fmt(ts.yoz.q, 1)}°, soya ${fmt(ts.yoz.toliq)} m, hovlining oʻrtasi ochiq qoladi, shuning uchun maydonchalarga daraxt soyasi kerak.`); }
    else if (KS[0].ogish <= 45) yt.push(`Kesim boʻylab janubda uy yoʻq: qishki past quyosh (21-dekabr tushda ${fmt(90 - lat - 23.44, 1)}°) maydonchalarga toʻsiqsiz tushadi.`);
    if (KS.length > 1) { const b = KS[1], h = b.uy.length ? b.uy.reduce((t, u) => t + u.fl * 3, 0) / b.uy.length : 0; if (h) yt.push(`Uylar orasi ${fmt(b.s1 - b.s0)} m, balandligi oʻrtacha ${fmt(h)} m: nisbati ${fmt((b.s1 - b.s0) / h, 1)} : 1.`); }
    const yb = FR.y + FR.h - 31, bor2 = (Object.keys(YER) as Yer[]).filter(t => t !== 'uy' && KS.some(q => q.yer.some(z => z.k === t && z.b - z.a > 0.5)));
    g += belgilar(TOLA.x, yb, [...bor2.map(t => ({ t: 'fill' as const, c: YER[t][0], s: 'none', l: YER[t][1] })), ...(ts ? [{ t: 'line' as const, c: '#e09c0c', l: 'Quyosh nuri, 21-iyun tush' }, { t: 'dash' as const, c: '#e09c0c', l: 'Quyosh nuri, 21-dekabr tush' }] : [])], 128, 2.4).g + ustun(yb, FR.y + FR.h - 3, [matn(TOLA.x + 136, 146, yt.join(' ')), matn(TOLA.x + 136, 146, 'Uy balandligi qavat × 3 m, yer sathi tekis olingan. Daraxtlar yetilgan holda. Kesim oʻrni bosh rejada koʻrsatilgan.', { c: K.mut })]).g;
    tola('kesim', 'Kesimlar', g, [...new Set(NK)].map(n => `1:${fmt(n)}`).join(', '));
  }

  /* 5. Maydonchalar va masofalar */
  if (pads.some(m => m.kerak != null)) {
    const NP = pads.filter(m => m.kerak != null), bor4 = new Set(NP.map(m => m.k)), och = (k: string) => (bor4.has(k) ? SARIQ : k === 'yongin' ? '#e6e7e4' : '#eef3e8'), kam = NP.filter(m => m.kerak != null && m.d < m.kerak - 0.05), nt: string[] = [];
    let g = reja(P, { rang: och, maysa: '#eef3e8', yol: '#f7f4ee', jihoz: false });
    const band = NP.map(m => { const [x, y] = P.p(m.c); return [x - 3.2, y - 3.2, x + 3.2, y + 3.2]; }); for (const m of NP) if (m.kerak && m.d < 60) g += olcham(P, m.a, m.b, `${fmt(m.d, 1)} m`, band);
    g += chegara(P); for (const m of NP) { const [x, y] = P.p(m.c); g += raqam(x, y, m.no); }
    const NM: Record<H4K, string> = { bolalar: 'Bolalar oʻyini', kattalar: 'Kattalar dam olishi', sport: 'Sport', xojalik: 'Xoʻjalik' }, have = h4Areas(V.prog), ks = (Object.keys(NM) as H4K[]).filter(k => PN.play[k] != null && pop > 0);
    const kamI = (s: string) => { let i = nt.indexOf(s); if (i < 0) { nt.push(s); i = nt.length - 1; } return `^${i + 1}`; };
    const r2 = ks.map(k => { const kerak = (PN.play[k] ?? 0) * pop, y = have[k] < kerak * 0.99; return [NM[k], fmt(PN.play[k] ?? 0, 1), M2(kerak), M2(have[k]) + (y ? kamI(ua ? 'Yetmagan qism Master rejada loyiha miqyosida hisoblanadi: qoʻshni hovli yoki mahalla maydonchasi.' : 'Yetmagan qism Master rejada loyiha miqyosida hisoblanadi: qoʻshni hovli yoki mahalla maydonchasi. Sharoitga qarab ikki baravargacha qisqartirish mumkin (90-band).') : '')]; });
    varaq('dastur', 'Maydonchalar va masofalar', g, [
      J([['№', 8, 'c'], ['Maydoncha', 46], ['Uygacha, m', 20, 'r'], ['Meʼyor, m', 20, 'r']], NP.map(m => [String(m.no), m.n, Number.isFinite(m.d) ? fmt(m.d, 1) + (kam.includes(m) ? kamI('Meʼyordan yaqin: maydonchani surish yoki turini almashtirish kerak.') : '') : '—', m.kerak ? `≥ ${m.kerak}` : '—'])),
      r2.length > 0 && nomli(UX, `Maydoncha taʼminoti, ${fmt(pop)} kishi`, J([['Toifa', 34], ['m²/kishi', 18, 'r'], ['Kerak, m²', 20, 'r'], ['Bor, m²', 22, 'r']], [...r2, { q: ['Jami', fmt(ks.reduce((s, k) => s + (PN.play[k] ?? 0), 0), 1), M2(ks.reduce((s, k) => s + (PN.play[k] ?? 0) * pop, 0)), M2(ks.reduce((s, k) => s + have[k], 0))] }])),
      ...nt.map((s, i) => izoh(`${i + 1}. ${s}`)),
      izoh(ua ? 'Masofa: ДБН Б.2.2-12:2019, табл. 6.4; soni yoʻq maydonchaga andoza 10 m.' : 'Masofa: ShNQ 2.07.01-23, 89-band, 4-jadval. Maydoncha chetidan eng yaqin uy devorigacha oʻlchangan.'),
      izoh('Masofa derazadagi osoyishtalikni saqlaydi: shovqin va chang uyga yetmaydi, bola esa derazadan koʻrinib turadi.'),
    ]);
  }

  /* 6. Yoʻlaklar va qoplamalar, odamlar oqimi */
  {
    const QOP: [string, string, number, string][] = [['#e8d2a4', 'Bruschatka: yoʻlak va dam olish maydonchasi', BL.yolak + (BL.zona.kattalar ?? 0) + (BL.zona.xojalik ?? 0) + (BL.zona.maydon ?? 0), 'yol'], ['#d9b79a', 'Rezina plita: bolalar va sport maydonchasi', (BL.zona.bolalar ?? 0) + (BL.zona.sport_mavjud ?? 0) + (BL.zona.sport_yangi ?? 0) + (BL.zona.workout ?? 0), 'rez'], ['#b9beb8', 'Avtomobil yuki koʻtaradigan plitka: yongʻin-qutqaruv yoʻli', BL.yongin, 'avto']];
    const zc = (k: string) => (k === 'yongin' ? QOP[2][0] : ['bolalar', 'sport_mavjud', 'sport_yangi', 'workout'].includes(k) ? QOP[1][0] : ZONES[k as ZoneKind]?.hard ? QOP[0][0] : '#eef3e8'), oq = oqimlar(V, DO.ods), fm = Math.max(1e-9, ...oq.map(o => o.f)); let g = reja(P, { rang: zc, maysa: '#eef3e8', yol: QOP[0][0], jihoz: false });
    const eni = (f: number) => 0.5 + 2.3 * f / fm, chiz = (c: string, q: number) => oq.map(o => strokeD(P.ln(o.g), c, eni(o.f) + q)).join(''), oqim = oq.length ? ichkarida(P, B, chiz('#a87404', 0.4) + chiz(SARIQ, 0)) : ''; g += oqim + kirish(S, V, P) + chegara(P);
    const enlar = [...new Set(V.paths.map(p => p.w))].sort((a, b) => a - b), w0 = enlar[0], w1 = enlar[enlar.length - 1];
    varaq('zona', 'Yoʻlaklar va qoplamalar', g, [
      J([['Qoplama', 70], ['m²', 24, 'r']], QOP.filter(q => q[2] > 0.5).map(q => [q[1], M2(q[2])])),
      matn(UX, UW, bor<string>([enlar.length > 0 && `Yoʻlak eni ${w0 === w1 ? fmt(w0, 1) : `${fmt(w0, 1)}–${fmt(w1, 1)}`} m.`, !!V.prog.yongin?.length && `Yongʻin-qutqaruv yoʻli eni ${fmt(bandWidth(V.prog.yongin), 1)} m.`]).join(' ')),
      nomli(UX, 'Qoplama qatlamlari, mm (1:10)', (fs, y) => qatlamlar(UX, y, fs, QOP.filter(q => q[2] > 0.5).map(q => q[3]))),
      BL2('Shartli belgilar', bor<Belgi>([...QOP.filter(q => q[2] > 0.5).map(q => bg(q[0], q[1].split(':')[0])), oq.length > 0 && { t: 'line' as const, c: SARIQ, l: 'Odamlar oqimi (qalinligi: soni)' }, V.gates.length > 0 && KIR, CHB])),
      izoh('Oqim: har kirishdan bekat, qoʻshni uy va maydonchalarga eng qisqa yoʻl. Yoʻlak odamlar yuradigan chiziqqa qoʻyilsa, maysa toptalmaydi.'),
    ]);
  }

  /* 7. Quyosh: yozgi kun yirik, bahor va qish kichik */
  if (uylar.length) {
    const st = Math.max(1.5, Math.sqrt(BL.site / 1500)), KUN: [string, number, boolean][] = [['21-iyun', 172, true], ['21-mart', 80, false], ['21-dekabr', 355, false]], LEV = [2, 4, 6, 8, 10], RP = ['#f3f1ec', '#fbeecb', '#f8dc94', '#f0b323', '#d38f0f', '#a4690a'];
    const DD = KUN.map(([, d, yoz]) => dala(B, st, p => sunHours(p, uylar, toj(D, yoz), d, lat)));
    const IZ = DD.map(F => LEV.map(l => izo(F, l).map(silliq)));
    const xarita = (d: number, Q: Pj) => { let m = fillD(Q.d([B]), RP[0]); IZ[d].forEach((r, i) => { if (r.length) m += fillD(Q.d(r), RP[i + 1], ' stroke="#ffffff" stroke-width=".12"'); }); return ichkarida(Q, B, m); };
    let g = atrof(S, P, { nom: yozuvJoy(P) }) + xarita(0, P); for (const p of V.pave ?? []) g += fillD(P.d(p), 'none', ' stroke="#8a8378" stroke-width=".12"'); for (const m of pads) g += fillD(P.d(m.pg), 'none', ` stroke="${K.ink}" stroke-width=".3"`);
    for (const t of D.trees) { const [x, y] = P.p(t.p); g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(t.crown / 2 * P.k)}" fill="none" stroke="${RNG.tojC}" stroke-width=".16"/>`; }
    g += chegara(P); for (const m of pads) { const [x, y] = P.p(m.c); g += raqam(x, y, m.no); }
    const urta = (F: Dala, f: (p: XY) => boolean) => { let s = 0, n = 0; for (let k = 0; k < F.v.length; k++) if (F.ich[k] && f([F.x0 + (k % F.nx) * F.st, F.y0 + Math.floor(k / F.nx) * F.st])) { s += F.v[k]; n++; } return n ? fmt(s / n, 1) : '—'; };
    const pp = pads.filter(m => m.tur && m.tur !== 'xojalik').slice(0, 7), soat = (F: Dala, m: Mayd) => parseFloat(urta(F, p => ptInPoly(p, m.pg)).replace(',', '.')) || 0, bol = pp.find(m => m.tur === 'bolalar'), qb = bol ? soat(DD[2], bol) : 9;
    const issiq = pp.filter(m => m !== bol).map(m => ({ m, s: soat(DD[2], m) })).sort((a, b) => b.s - a.s)[0], qish = bol && qb < 2 ? `Qishda bolalar maydonchasiga ${fmt(qb, 1)} soat quyosh tushadi: janubdagi uylar toʻsadi.${issiq && issiq.s > qb + 1 ? ` Qishki sayr uchun ${issiq.m.no}-maydoncha qulay: ${fmt(issiq.s, 1)} soat.` : ''}` : '';
    varaq('quyosh', 'Quyosh tushadigan soatlar, 21-iyun', g, [
      J([['Joy', 37], ...KUN.map(k => [k[0], 19, 'r'] as [string, number, 'r'])], [...pp.map(m => [`${m.no}. ${m.n}`, ...DD.map(F => urta(F, p => ptInPoly(p, m.pg)))]), { q: ['Hovli, oʻrtacha', ...DD.map(F => urta(F, () => true))] }]),
      BL2('Quyoshli soatlar, bir kunda', bor<Belgi>(RP.map((c, i) => (i === 0 ? DD.some(F => F.v.some((v, k) => F.ich[k] && v < LEV[0])) : IZ.some(z => z[i - 1].length > 0)) && { t: 'fill' as const, c, s: '#ffffff', l: i === 0 ? '2 soatdan kam' : i === RP.length - 1 ? '10 soatdan koʻp' : `${LEV[i - 1]}–${LEV[i]} soat` }))),
      (fs, y) => {
        // ustma-ust: ustun enida, pastdagi izohlarga 46 mm qoladi; sigʻmasa — yonma-yon
        const joy = SHT.y - 4 - 46 - y, hU = Math.min(UW * q0.h / q0.w + 2, joy / 2 - fs * 2.6), tik = hU > Math.min(62, (UW - 4) / 2 * q0.h / q0.w * 1.02 + 2) * 1.25, w = tik ? UW : (UW - 4) / 2, h = tik ? hU : Math.min(62, w * q0.h / q0.w * 1.02 + 2); let m = '';
        [1, 2].forEach((d, i) => { const x = tik ? UX : UX + i * (w + 4), y1 = tik ? y + i * (h + fs * 2.6) : y, N = Math.max(q0.w / (w - 1), q0.h / (h - 1)) * 1000, e = Math.min(w, q0.w / N * 1000 + 1), Q = pj(q0.c, [x + e / 2, y1 + fs * 1.5 + h / 2], N, bur.rot); m += T(x, y1 + fs, KUN[d][0], { s: fs, w: 700 }) + clip({ x, y: y1 + fs * 1.5, w: e, h }, xarita(d, Q) + strokeD(Q.d([B]), RED, 0.35)); });
        return { g: m, h: tik ? h * 2 + fs * 4.3 : h + fs * 1.7 };
      },
      izoh(`Quyosh vaqti 7:00–19:00, kenglik ${fmt(lat, 1)}°. Uy balandligi qavat × 3 m. Mart va dekabr hisobida faqat igna bargli daraxt soyasi bor, yalangʻoch shoxlar soyasi olinmagan.`),
      matn(UX, UW, 'Yozda oʻyin maydonchasiga soya, qishda quyosh kerak. Barg toʻkuvchi daraxt ikkalasini beradi.'),
      !!qish && matn(UX, UW, qish),
    ]);
    /* 8. Soya seriyasi: 8 lahza */
    const HRS = [9, 12, 15, 17], gap = 2, cw = (FR.w - gap * 3) / 4, y0 = TOLA.y - 3, ch = (SHT.y - 2 - y0 - gap) / 2; let gs = '';
    ([['21-iyun', 172, true], ['21-mart', 80, false]] as [string, number, boolean][]).forEach(([nm, doy, yoz], j) => HRS.forEach((hr, i) => {
      const r = { x: FR.x + i * (cw + gap), y: y0 + j * (ch + gap), w: cw, h: ch }, N = Math.max(q0.w / (cw - 4), q0.h / (ch - 4)) * 1000, Q = pj(q0.c, [r.x + cw / 2, r.y + ch / 2], N, bur.rot), sy = soyaD(Q, uylar, toj(D, yoz), doy, hr, lat);
      let m = atrof(S, Q) + yuza(S, V, Q, { jihoz: false }) + (sy ? `<g opacity=".34">${sy}</g>` : fillD(Q.d([[[-1e4, -1e4], [1e4, -1e4], [1e4, 1e4], [-1e4, 1e4]]]), '#000', ' fill-opacity=".34"')); m += tojlar(Q, D, { nuqta: false, op: yoz ? 0.7 : 0.12 }) + atrofUy(S, Q) + chegara(Q, 0.4);
      gs += kadr(r, m) + R(r.x + 1.6, r.y + 1.6, matnEni(soz(`${nm}, ${hr}:00`), 3, true) + 3, 5.6, '#ffffff', 'none', 0) + T(r.x + 3, r.y + 5.6, `${nm}, ${hr}:00`, { s: 3, w: 700 }) + (i === 0 && j === 0 ? R(r.x + 1.6, r.y + ch - 15.6, 14, 14, '#ffffff', 'none', 0, ' fill-opacity=".9"') + shimol(r.x + 8.6, r.y + ch - 7.8, bur.rot, 4) : '');
    }));
    const ulushi = (doy: number, hr: number, yoz: boolean) => foiz(pathShade({ pts: V.paths.flatMap(p => sampleLine(p.g)), trees: toj(D, yoz), blds: uylar, sun: sunAt(lat, doy, hr) }) * 100), kun = (doy: number, yoz: boolean) => HRS.map(h => (sunAt(lat, doy, h).alt < 0.05 ? '—' : ulushi(doy, h, yoz)));
    gs += jadval(TOLA.x, SHT.y + 1.5, [['Yoʻlakning soyali qismi', 72], ...HRS.map(h => [`${h}:00`, 26, 'r'] as [string, number, 'r'])], [['21-iyun', ...kun(172, true)], ['21-mart', ...kun(80, false)]], 2.7).g + para(TOLA.x + 184, SHT.y + 1, 98, 'Quyosh vaqti. Uy soyasi qavat × 3 m balandlikdan, daraxt soyasi yetilgan toj oʻlchamidan. Martda barg toʻkuvchi daraxt soya bermaydi.', 2.4, 1.38, K.mut).g;
    tola('soya', 'Soya seriyasi', gs);
  }

  /* 9. Mavjud daraxtlar (boʻlsa) */
  if (C.trees.length || C.garageTrees?.length) {
    const QR: Record<string, [string, string]> = { saqlanadi: ['#7fa874', 'Saqlanadi'], yol_suriladi: ['#7a3fa8', 'Saqlanadi, yoʻl suriladi'], kochiriladi: ['#b5651d', 'Koʻchiriladi'], kesiladi: [RED, 'Kesiladi'] }; let g = reja(P, { jihoz: false });
    const garage = inventoryBalance(C, D);
    const counts: Record<string, number> = garage.counts;
    QR.protect = ['#a22078', 'Saqlanishi shart obyektlar'];
    QR.review = ['#485c72', 'Tekshirilsin'];
    if (garage.rows.length) for (const ring of garageRings(S.data)) {
      g += `<path d="${P.d([ring])}" fill="none" stroke="#245fa6" stroke-width=".45" stroke-dasharray="2 1"/>`;
    }
    const drawTree = (t: typeof S.data.trees[number], d: string) => {
      const [x, y] = P.p(t.p), r = Math.max(0.6, Math.max(1.5, t.c / 2) * P.k), c = QR[d]?.[0] ?? K.mut;
      if (d === 'protect' || d === 'review') {
        g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="white" fill-opacity=".7" stroke="${c}" stroke-width=".4"/><circle cx="${f2(x)}" cy="${f2(y)}" r=".55" fill="${c}"/>`;
        return;
      }
      g += d === 'saqlanadi' || d === 'yol_suriladi' ? `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="#7fa874" fill-opacity=".5" stroke="${c}" stroke-width=".3"/>` : `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="none" stroke="${c}" stroke-width=".3"/>` + L(x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7, c, 0.3) + L(x - r * 0.7, y + r * 0.7, x + r * 0.7, y - r * 0.7, c, 0.3);
    };
    C.trees.forEach((t, i) => drawTree(t, D.decisions[i]));
    for (const { tree, action } of garage.rows) drawTree(tree, action);
    const ks = Object.keys(QR).filter(k => counts[k] > 0);
    varaq('saqlash', 'Mavjud daraxtlar', g + chegara(P), [J([['Qaror', 70], ['Soni', 24, 'r']], [...ks.map(k => [QR[k][1], fmt(counts[k])]), { q: ['Jami', fmt(C.trees.length + garage.rows.length)] },
      // 02.01.2027: toʻlov va kompensatsiya (ekrandagi panel va bogʻ albomi bilan bir xil)
      ...(!ua && garage.lawBal ? [['Ruxsatnoma toʻlovi, mln soʻm (VMQ-86)', fmt(garage.lawBal.feeSom / 1e6, 1)], ['Kompensatsiya koʻchatlari (VMQ-86)', fmt(garage.lawBal.compSaplings)], ...(garage.lawBal.review ? [['Turi yoki diametri tekshiriladi', fmt(garage.lawBal.review)]] : [])] : [])]), BL2('Shartli belgilar', bor<Belgi>([garage.rows.length ? { t: 'dash', c: '#245fa6', l: 'Yer osti avtoturargohi' } : null, ...ks.map(k => (k === 'protect' || k === 'review' ? { svg: (x: number, y: number) => `<g transform="translate(${f2(x)} ${f2(y)})"><circle r="1.45" fill="white" stroke="${QR[k][0]}" stroke-width=".4"/><circle r=".55" fill="${QR[k][0]}"/></g>`, l: QR[k][1] } : k === 'saqlanadi' || k === 'yol_suriladi' ? { t: 'dot' as const, c: '#7fa874', s: QR[k][0], l: QR[k][1] } : { t: 'x' as const, c: QR[k][0], l: QR[k][1] })), CHB])), izoh('Kesish va koʻchirish alohida ruxsat bilan rasmiylashtiriladi.')]);
  }

  /* 10. Ekish rejasi */
  if (D.trees.length || D.shrubs.length) {
    const sp = [...new Map([...D.trees.map(t => [t.sp.lat, t.sp] as const), ...D.shrubs.map(s => [s.sp.lat, s.sp] as const)]).values()], no = new Map(sp.map((s, i) => [s.lat, i + 1])), soni = (l: string) => D.trees.filter(t => t.sp.lat === l).length + D.shrubs.filter(s => s.sp.lat === l).reduce((a, s) => a + s.n, 0);
    let g = reja(P, { rang: k => (YUZA.has(k) ? zrang(k) : '#f1efe9'), jihoz: false });
    C.trees.forEach((t, i) => { if (D.decisions[i] === 'kesiladi' || D.decisions[i] === 'kochiriladi') return; const [x, y] = P.p(t.p); g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(Math.max(1.5, t.c / 2) * P.k)}" fill="none" stroke="${K.mut}" stroke-width=".25" stroke-dasharray="1 .6"/>`; });
    for (const t of D.trees) { const [x, y] = P.p(t.p), r = t.crown / 2 * P.k; g += csym(symOf(t.sp), x, y, r, { sh: r * 0.14, fc: PHEN[t.sp.lat]?.fc, line: r > 2 }); }
    for (const s of D.shrubs) { const [x, y] = P.p(s.p); g += csym('butaGuruh', x, y, 1.6 * P.k + 0.6, { fc: PHEN[s.sp.lat]?.fc }); }
    for (const t of [...D.trees, ...D.shrubs]) { const [x, y] = P.p(t.p); g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="1.9" fill="#ffffff" fill-opacity=".92"/>` + T(x, y + 0.85, no.get(t.sp.lat), { s: 2.4, w: 700, a: 'middle' }); }
    const bk = new Set(D.trees.map(t => symOf(t.sp)));
    varaq('ekish', 'Ekish rejasi', g + chegara(P), [
      J([['№', 8, 'c'], ['Tur', 72], ['Soni', 14, 'r']], sp.map(s => [String(no.get(s.lat)), `${turNomi(s)}${s.native ? '*' : ''}, ${asl(s.lat)}`, fmt(soni(s.lat))])),
      izoh(`* Oʻzbekistonda tabiiy oʻsadigan tur (${foiz(D.native)}). Kam suv talab qiladigan turlar ${foiz(D.lowWater)}. Daraxt uy devoridan kamida 5 m (${ua ? 'ДБН В.2.3-5:2018, табл. 11.1' : 'ShNQ 2.07.01-23, 35-jadval'}).`),
      BL2('Shartli belgilar', bor<Belgi>([...tojBelgi(bk, D.shrubs.length > 0, PHEN[D.trees.find(t => symOf(t.sp) === 'gul')?.sp.lat ?? '']?.fc), CHB])),
    ]);
    /* 11. Fasllar */
    const OY = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'], xn = 96, cw = 18.5, x0 = TOLA.x + xn, y0 = TOLA.y + 6, rh = Math.min(14, (SHT.y - 6 - y0) / sp.length), nf = Math.min(3.4, rh * 0.42), xi = x0 + 12 * cw + 4;
    let c = OY.map((o, i) => T(x0 + cw * (i + 0.5), y0 - 2, o, { s: 2.7, w: 700, a: 'middle' })).join('') + T(TOLA.x, y0 - 2, 'Tur', { s: 2.7, w: 700 }) + T(xi, y0 - 2, 'Suv talabi', { s: 2.7, w: 700 }) + T(TOLA.x + TOLA.w, y0 - 2, 'Soni', { s: 2.7, w: 700, a: 'end' }) + L(TOLA.x, y0, TOLA.x + TOLA.w, y0, K.ink, 0.3);
    sp.forEach((s, j) => { const y = y0 + j * rh, f = PHEN[s.lat] ?? {}, my = y + rh * 0.5 + nf * 0.36, nm = turNomi(s);
      c += T(TOLA.x, my, nm, { s: nf, w: 700 }) + T(TOLA.x + matnEni(nm, nf, true) + 1.6, my, asl(s.lat), { s: nf * 0.88, i: true, c: K.mut }) + T(xi, my, s.water === 'НТ' ? 'kam' : 'oʻrta va koʻp', { s: nf * 0.95 }) + T(TOLA.x + TOLA.w, my, fmt(soni(s.lat)), { s: nf, a: 'end' }) + L(TOLA.x, y + rh, TOLA.x + TOLA.w, y + rh, K.line, 0.15);
      for (let m = 1; m <= 12; m++) { const x = x0 + cw * (m - 1), b = f.e ? '#6f9a63' : m >= 4 && m <= 9 ? '#cfe0bd' : (m === 10 || m === 11) ? f.a ?? '#e3d9a8' : ''; if (b) c += R(x, y + rh * 0.22, cw, rh * 0.56, b, 'none', 0); if (f.f?.includes(m)) c += R(x, y + rh * 0.22, cw, rh * 0.28, f.fc ?? '#f4c2cc', '#ffffff', 0.12); if (f.fr?.includes(m)) c += `<circle cx="${f2(x + cw / 2)}" cy="${f2(y + rh * 0.64)}" r="${f2(Math.min(0.95, rh * 0.12))}" fill="#7a2e2e"/>`; } });
    const yl = y0 + sp.length * rh + 4, gul = OYT.filter((_, i) => i >= 2 && i <= 9 && !FA.flower[i]), gulR = [...new Set(sp.map(s => PHEN[s.lat]).filter(f => f?.f).map(f => f!.fc ?? '#f4c2cc'))].slice(0, 5);
    c += belgilar(TOLA.x, yl, bor<Belgi>([{ t: 'fill', c: '#cfe0bd', s: 'none', l: 'Bargli davr' }, sp.some(s => PHEN[s.lat]?.e) && { t: 'fill', c: '#6f9a63', s: 'none', l: 'Doim yashil' }, gulR.length > 0 && { svg: (x: number, y: number) => gulR.map((q, i) => R(x - 2.2 + 4.4 / gulR.length * i, y - 1.2, 4.4 / gulR.length, 2.4, q, 'none', 0)).join('') + R(x - 2.2, y - 1.2, 4.4, 2.4, 'none', K.line, 0.12), l: 'Gullash (gul rangida)' }, sp.some(s => PHEN[s.lat]?.fr) && { t: 'dot', c: '#7a2e2e', l: 'Meva' }]), 120, 2.6).g;
    c += para(TOLA.x + 128, yl, Math.min(150, SHT.x - 8 - TOLA.x - 128), `${gul.length ? `Hech narsa gullamaydigan oylar: ${oraliqOy(gul)}. ` : ''}Muddatlar umumiy dendrologik maʼlumot boʻyicha, mahalliy kuzatuv bilan aniqlanadi.`, 2.6, 1.38, K.mut).g;
    tola('fasl', 'Fasllar boʻyicha koʻrinish', c);
  }

  /* 12. Yashash muhitlari */
  {
    const MH = muhitlar(S, V, D), tot = MH.reduce((t, q) => t + q.m2, 0), bk = new Set(MH.map(q => q.k)), gul = OYT.filter((_, i) => FA.flower[i] > 0), meva = OYT.filter((_, i) => FA.fruit[i] > 0);
    let g = atrof(S, P, { nom: yozuvJoy(P) }) + yuza(S, V, P, { rang: k => (k === 'yongin' ? '#e4e4e0' : '#f4f1ea'), maysa: MRNG.maysa, jihoz: false }); for (const q of [...MH].reverse()) g += fillD(mp(P, q.mp), MRNG[q.k], q.k === 'daraxt' ? ` stroke="${RNG.tojC}" stroke-width=".16"` : '');
    for (const b of FA.boxes) { const [x, y] = P.p(b.p); g += b.kind === 'qush' ? `<path d="M${f2(x)} ${f2(y - 1.8)}l1.7 2.9h-3.4Z" fill="#ffffff" stroke="${K.ink}" stroke-width=".3"/>` : R(x - 1.2, y - 1.2, 2.4, 2.4, K.ink, '#ffffff', 0.25); }
    const kim = bor<string[]>([(bk.has('daraxt') || bk.has('buta')) && ['Shoxda uya quruvchi qushlar', 'Daraxt va buta yonma-yon ekiladi, aprel–iyunda butalmaydi'], gul.length > 0 && ['Asalari va kapalaklar', `Daraxt va butalar ${soz(oraliqOy(gul))} oylarida gullaydi${bk.has('otloq') ? ', oʻtloq yiliga 1–2 marta oʻriladi' : ''}`], meva.length > 0 && ['Mevaxoʻr qushlar', `Meva ${soz(oraliqOy(meva))} oylarida pishadi`], FA.boxes.some(b => b.kind === 'qush') && ['Kovakda uya quruvchi qushlar', `Keksa daraxtlar saqlanadi, ${FA.boxes.filter(b => b.kind === 'qush').length} ta uya qutisi`], FA.boxes.some(b => b.kind === 'kshap') && ['Koʻrshapalaklar', `${FA.boxes.filter(b => b.kind === 'kshap').length} ta quti, yonidagi soʻqmoq past yoritiladi`], bk.has('botqoq') && ['Suv boʻyi hasharotlari', 'Yomgʻir bogʻida suv 48 soat ichida shimiladi, kimyoviy ishlov berilmaydi']]);
    varaq('fauna', 'Yashash muhitlari', g + chegara(P), [
      J([['Muhit', 54], ['m²', 20, 'r'], ['%', 20, 'r']], [...MH.map(q => [MNOM[q.k], M2(q.m2), fmt(q.m2 / tot * 100, 1)]), { q: ['Jami ekiladigan yer', M2(tot), '100'] }]),
      kim.length > 0 && nomli(UX, 'Kimlar uchun', J([['Guruh', 34], ['Loyihada nima bor', 60]], kim)),
      BL2('Shartli belgilar', bor<Belgi>([...MH.map(q => ({ t: 'fill' as const, c: MRNG[q.k], s: q.k === 'daraxt' ? RNG.tojC : 'none', l: MNOM[q.k] })), FA.boxes.some(b => b.kind === 'qush') && { svg: (x: number, y: number) => `<path d="M${f2(x)} ${f2(y - 1.5)}l1.5 2.6h-3Z" fill="#ffffff" stroke="${K.ink}" stroke-width=".3"/>`, l: 'Qush uyasi qutisi' }, FA.boxes.some(b => b.kind === 'kshap') && { t: 'fill' as const, c: K.ink, l: 'Koʻrshapalak qutisi' }, CHB])),
      izoh('Daraxt, buta va gul qatlamlari birga boʻlsa, hovliga qush va changlatuvchi hasharotlar keladi. Turlar soni bashorat qilinmagan.'),
    ]);
  }

  /* 13. Sugʻorish */
  {
    const Q15: [string, string, number, number, number][] = [['#a9cdd8', 'Maysa', BL.maysa, 15, 20], ['#d6e6ea', 'Oʻtloq, gulzor, yomgʻir bogʻi', V.m.meadow + V.m.other, 3, 4]], ko = Q15.filter(q => q[2] > 0.5), sug = NT.routes.find(r => r.kind === 'sugorish'), kl = NT.cons.filter(c => c.id.startsWith('irr'));
    let g = reja(P, { rang: k => (k === 'yongin' ? '#e9e9e6' : ZONES[k as ZoneKind]?.hab ? Q15[1][0] : '#f1efe9'), maysa: Q15[0][0], yol: '#ffffff', jihoz: false }) + tojlar(P, D, { op: 0.12, nuqta: true });
    if (sug) for (const l of sug.lines) g += strokeD(P.ln(l), NET.sugorish.c, 0.55); for (const c of kl) { const [x, y] = P.p(c.p); g += R(x - 1.1, y - 1.1, 2.2, 2.2, '#ffffff', NET.sugorish.c, 0.4); }
    varaq('suv', 'Sugʻorish', g + chegara(P), [
      J([['Zona', 34], ['m²', 16, 'r'], ['l/m²', 18, 'r'], ['m³/sut', 26, 'r']], [...ko.map(q => [q[1], M2(q[2]), `${q[3]}–${q[4]}`, `${fmt(q[2] * q[3] / 1000, 1)}–${fmt(q[2] * q[4] / 1000, 1)}`]), { q: ['Jami, iyul', M2(ko.reduce((s, q) => s + q[2], 0)), '', `${fmt(V.m.irrLo)}–${fmt(V.m.irrHi)}`] }]),
      J([['Tizim', 64], ['Miqdor', 30, 'r']], bor<string[]>([sug && ['Magistral quvur', `${fmt(sug.len)} m`], kl.length > 0 && ['Boshqaruv klapani', `${kl.length} ta`], BL.maysa > 0.5 && ['Sepgich (20 m² ga bitta)', `${Math.ceil(BL.maysa / 20)} ta`], ['Yomgʻir oqimi, 20 mm', `${fmt(NT.storm.V)} m³`], NT.storm.cap > 0.5 && ['Yomgʻir bogʻi sigʻimi', `${fmt(NT.storm.cap)} m³`]])),
      BL2('Shartli belgilar', bor<Belgi>([...ko.map(q => bg(q[0], q[1])), sug && { t: 'line' as const, c: NET.sugorish.c, l: 'Sugʻorish magistrali' }, kl.length > 0 && { svg: (x: number, y: number) => R(x - 1.1, y - 1.1, 2.2, 2.2, '#ffffff', NET.sugorish.c, 0.4), l: 'Klapan' }, D.trees.length > 0 && TOJB, CHB])),
      izoh('Sutkalik meʼyor taxminiy: maysaga 15–20, oʻtloq va gulzorga 3–4 l/m². Ishchi loyihada mahalliy meʼyor bilan aniqlanadi.'),
      BL.maysa > 0.5 && matn(UX, UW, `Maysaning yarmi oʻtloqqa almashtirilsa, iyulda kuniga ${fmt(BL.maysa / 2 * 13.5 / 1000)} m³ gacha suv tejaladi.`),
    ]);
  }

  /* 14. Yoritish va tarmoqlar */
  {
    const tarm = NT.routes.filter(r => r.kind !== 'sugorish' && r.len > 0.5), TN: Record<string, string> = { asosiy: 'Asosiy yoʻlak', ikkinchi: 'Yon yoʻlak', soqmoq: 'Soʻqmoq', sohil: 'Sohil yoʻli', promenada: 'Promenada', rampa: 'Rampa', zina: 'Zina' }, IC: [RegExp, string, string][] = [[/^wc/, 'H', 'Hojatxona'], [/^kafe/, 'K', 'Kafe'], [/^sahna/, 'S', 'Sahna'], [/^s?fav/, 'F', 'Ichimlik favvorasi'], [/^cam/, 'V', 'Kuzatuv kamerasi'], [/^sport/, 'M', 'Maydoncha yoritkichi']], bz = NT.lamps.filter(l => l.conflict).length;
    let g = reja(P, { rang: k => (k === 'yongin' ? '#e9e9e6' : YUZA.has(k) ? '#eef3e8' : '#f1efe9'), maysa: '#eef3e8', yol: '#f7f4ee', jihoz: false }) + tojlar(P, D, { op: 0.14, nuqta: false }); const sur: Record<string, number> = { suv: -0.9, kanal: 0.9, elektr: 0, aloqa: 1.4 };
    for (const r of tarm) for (const l of r.lines) g += `<g transform="translate(${sur[r.kind] ?? 0} ${sur[r.kind] ?? 0})">${strokeD(P.ln(l), NET[r.kind].c, 0.5, NET[r.kind].dash ? ` stroke-dasharray="${NET[r.kind].dash}"` : '')}</g>`;
    for (const l of NT.lamps) { const [x, y] = P.p(l.p); g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${l.kind === 'ustun' ? 1.1 : 0.75}" fill="${SARIQ}" stroke="${K.ink}" stroke-width=".22"/>`; }
    g += chegara(P); const hq = B.map(p => P.p(p)) as XY[], chD = (x: number, y: number) => Math.min(...hq.map((a, i) => { const b = hq[(i + 1) % hq.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1e-9))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }));
    const ul = tarm.map(r => P.p(r.src)), ck = new Set<string>(); for (const c of NT.cons) { const i = IC.find(q => q[0].test(c.id)); if (!i) continue; ck.add(i[1]); let [x, y] = P.p(c.p); const u = ul.find(q => Math.hypot(q[0] - x, q[1] - y) < 4.2); if (u) { const [mx, my] = P.p(q0.c), l = Math.hypot(mx - u[0], my - u[1]) || 1; x = u[0] + (mx - u[0]) / l * 4.6; y = u[1] + (my - u[1]) / l * 4.6; } else if (chD(x, y) < 2.6) { const [mx, my] = P.p(q0.c), l = Math.hypot(mx - x, my - y) || 1; x += (mx - x) / l * 3; y += (my - y) / l * 3; } g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="2.2" fill="#ffffff" stroke="${K.ink}" stroke-width=".3"/>` + T(x, y + 0.95, i[1], { s: 2.6, w: 700, a: 'middle' }); }
    for (const r of tarm) { const [x, y] = P.p(r.src); g += R(x - 1.4, y - 1.4, 2.8, 2.8, r.srcTu ? K.ink : '#ffffff', K.ink, 0.35); }
    varaq('tarmoq', 'Yoritish va tarmoqlar', g, [
      NT.light.length > 0 && nomli(UX, 'Yoritish', J([['Yoʻlak', 38], ['Meʼyor, lk', 20, 'r'], ['Oraliq, m', 20, 'r'], ['Soni', 16, 'r']], [...NT.light].sort((a, b) => b.lux - a.lux).map(l => [TN[l.tier] ?? l.tier, fmt(l.lux), fmt(l.s), String(l.n)]))),
      tarm.length > 0 && nomli(UX, 'Tarmoqlar', J([['Tarmoq', 42], ['Uzunligi, m', 23, 'r'], ['Ulanish', 29, 'r']], tarm.map(r => [NET[r.kind].n, fmt(r.len), r.srcTu ? 'TSh' : 'taxminiy']))),
      J([['Yuklama', 64], ['Qiymat', 30, 'r']], [['Elektr, jami', `${fmt(NT.kw.total, 1)} kVt`], ['shundan yoritish', `${fmt(NT.kw.light, 1)} kVt`]]),
      BL2('Shartli belgilar', bor<Belgi>([NT.lamps.length > 0 && { t: 'dot' as const, c: SARIQ, s: K.ink, l: 'Yoritkich' }, ...tarm.map(r => ({ t: (NET[r.kind].dash ? 'dash' : 'line') as 'line', c: NET[r.kind].c, l: NET[r.kind].n })), ...IC.filter(i => ck.has(i[1])).map(i => ({ svg: (x: number, y: number) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="1.7" fill="#ffffff" stroke="${K.ink}" stroke-width=".3"/>` + T(x, y + 0.75, i[1], { s: 2.1, w: 700, a: 'middle' }), l: i[2] })), tarm.length > 0 && { svg: (x: number, y: number) => R(x - 1.3, y - 1.3, 2.6, 2.6, tarm.some(r => r.srcTu) ? K.ink : '#ffffff', K.ink, 0.35), l: 'Ulanish nuqtasi' }, CHB])),
      izoh(`${ua ? 'Yoritilganlik andoza boʻyicha, ДБН В.2.5-28:2018 bilan solishtiriladi.' : 'Yoritilganlik: ShNQ 2.01.05-24, 18-jadval.'} Ustun daraxtdan kamida ${lampTree(ua)} m${bz ? `, ${bz} ta ustun yaqinroq: joyi suriladi` : ', hammasi mos'}. Tarmoqdan daraxtgacha va uygacha, m: ${tarm.map(r => `${NET[r.kind].n.replace(/ \(.*/, '').toLowerCase().replace(/ ([\d,]+) kv$/, ' ($1 kV)')} ${fmt(netLim(r.kind, ua).tree, 1)} va ${fmt(netLim(r.kind, ua).bld, 1)}`).join('; ')}.`),
      izoh(NT.tuN ? `Texnik shartlar (TSh): ${NT.tuN} ta nuqta.` : 'Texnik shartlar (TSh) hali olinmagan, ulanish nuqtalari taxminiy.'),
    ]);
  }

  /* 15. Saqlangan aksonometriyalar */
  for (let s0 = 0; s0 < (S.akso?.length ?? 0); s0 += 2) {
    const part = S.akso!.slice(s0, s0 + 2), cw = (TOLA.w - 8) / part.length, h = SHT.y - 4 - TOLA.y; let g = '';
    part.forEach((q, i) => { const r = akso(S.CG?.C ?? C, S.data, DO, D, q), x = TOLA.x + i * (cw + 8), sc = Math.min(cw / r.w, h / r.h), vb = /viewBox="([^"]+)"/.exec(r.svg)![1], ich = r.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/akTop/g, `akTop${s0 + i}`).replace(/akN/g, `akN${s0 + i}`).replace(/akG/g, `akG${s0 + i}_`); g += `<svg x="${f2(x)}" y="${f2(TOLA.y)}" width="${f2(r.w * sc)}" height="${f2(r.h * sc)}" viewBox="${vb}">${tarjSvg(ich)}</svg>`; });
    tola(`akso${s0}`, S.akso!.length > 2 ? `Aksonometriyalar (${s0 / 2 + 1})` : 'Aksonometriyalar', g);
  }

  /* 16. Smeta */
  tola('smeta', 'Taxminiy smeta', smetaVaraq(SM, { x: TOLA.x, y: TOLA.y - 2, w: TOLA.w, h: SHT.y - 4 - TOLA.y + 2, m2: BL.site }));

  /* 17. Meʼyorlar: hamma tekshiruv bitta reyestrda, talab va manbasi bilan */
  {
    const q = (V.qc ?? qc(C, A, DO, { norm: PN, hovli: true, pop })).filter(r => C.trees.length > 0 || !/^(Yirik|Koʻchiriladigan) daraxtlar/.test(r.k)), soni = (x: string) => q.filter(r => r.s === x).length, XL = { ok: 'mos', ogoh: 'eʼtibor', xato: 'mos emas' } as Record<string, string>;
    const bosh = matn(TOLA.x, TOLA.w, `${q.length} ta tekshiruv: ${soni('ok')} tasi mos${soni('ogoh') ? `, ${soni('ogoh')} tasi eʼtibor talab qiladi` : ''}${soni('xato') ? `, ${soni('xato')} tasi mos emas` : ''}. Tekshiruv avtomatik: ekspertiza va joyidagi oʻlchov oʻrnini bosmaydi.`)(3.2, TOLA.y - 1), y = TOLA.y + bosh.h + 2, qator = q.map((r, i) => [String(i + 1), (r.s === 'ok' ? '' : '**') + r.k, (r.s === 'ok' ? '' : '**') + sonli(r.v).replace(/^([\d\s\u00a0\u202f,]+?) \/ ([\d\s\u00a0\u202f,]+?) m²$/, '$1 m², kerak $2 m²'), bosh1(r.n ?? (r.t === 'A' ? 'Xorijiy orientir' : r.t === 'N' ? 'Meʼyor' : 'Loyiha qoidasi')), (r.s === 'ok' ? '' : '**') + XL[r.s]]);
    // mos kelmagan bandlar uchun keyingi qadam: nima va qayerda tuzatiladi
    const qad = q.flatMap((r, i): string[][] => { if (r.s === 'ok') return []; const z = QADAM.find(x => x[0].test(r.k)); if (!z) return []; const ish = ua ? z[1].replace(/ yoki 90-band boʻyicha qisqartirishni asoslang/, '') : z[1], m = /^(\d+) \/ (\d+) m²$/.exec(r.v); return [[String(i + 1), m && +m[2] > +m[1] ? `${fmt(+m[2] - +m[1])} m² yetishmaydi. ${ish}` : ish, z[2]]]; });
    const chiz = (fs: number, zich: number) => { const j = jadval(TOLA.x, y, [['№', 9, 'c'], ['Tekshiruv', 84], ['Loyihada', 92], ['Talab va manba', 164], ['Xulosa', 34]], qator, fs, zich), y2 = y + j.h + 9, k = qad.length ? jadval(TOLA.x, y2, [['№', 9, 'c'], ['Keyingi qadam', 176], ['Qayerda', 90]], qad, fs, zich) : null; return { g: j.g + (k?.g ?? ''), b: k ? y2 + k.h : y + j.h }; };
    const past = SHT.y - 5, fs = [4, 3.8, 3.6, 3.4, 3.2, 3, 2.8, 2.6, 2.4, 2.2].find(f => chiz(f, 0.36).b <= past) ?? 2, zich = [1.8, 1.65, 1.5, 1.4, 1.3, 1.2, 1.1, 1, 0.9, 0.8, 0.7, 0.6, 0.5].find(z => chiz(fs, z).b <= past) ?? 0.36, g = bosh.g + chiz(fs, zich).g;
    tola('nazorat', 'Meʼyorlar bilan solishtirish', g);
  }

  out[0].body = titul(out.slice(1).map((s, i) => [String(i + 2), s.title, s.scale ?? '—']));
  return out.map((s, i) => ({ id: s.id, title: belgisiz(tarj(s.title)), w: PW, h: PH, svg: ramka(i + 1, out.length, s, nomi, site.place, S.author, date) }));
}

/** Meʼyorlar varagʻi: mos kelmagan tekshiruv uchun keyingi qadam va uni bajarish joyi */
const QADAM: [RegExp, string, string][] = [
  [/^Koʻkalamzor ulushi/, 'Yoʻlak va maydonchalarning ortiqcha qoplamasini maysaga qaytaring', 'Bogʻshunos, tahrir'], [/^Hovli sigʻimi/, 'Yetishmagan maydonchalarni qoʻshni hovli yoki mahalla maydonchasida ajrating', 'Master reja, hovlilar'],
  [/^Xoʻjalik maydonchalari/, 'Chiqindi konteynerlari maydonchasini kengaytiring yoki 90-band boʻyicha qisqartirishni asoslang', 'Master reja, maydonchalar'], [/maydonchalari$/, 'Maydonchani kengaytiring yoki 90-band boʻyicha qisqartirishni asoslang', 'Master reja, maydonchalar'],
  [/^Podyezdlar/, 'Ulanmagan podyezdga yoʻlak torting', 'Bogʻshunos, tahrir'], [/^Yongʻin/, 'Yoʻl enini tiklang va ustidagi toʻsiqni suring', 'Master reja, yongʻin yoʻli'], [/^Yirik daraxtlar/, 'Yoʻlak yoki maydonchani daraxtdan uzoqlashtiring', 'Bogʻshunos, tahrir'], [/^Koʻchiriladigan/, 'Har daraxt uchun koʻchirish joyini belgilang', 'Ekish rejasi'],
  [/^Nishabi/, 'Geodezik syomkadan keyin tik boʻlakni egri yoʻlak bilan yumshating', 'Geodeziya, keyin Bogʻshunos'], [/^Zinalar/, 'Zina yoniga rampa yoki aylanma yoʻlak qoʻshing', 'Bogʻshunos, tahrir'], [/^Dastur/, 'Joylanmagan elementga boshqa joy toping yoki uni dasturdan oling', 'Bogʻshunos, dastur'], [/^Yoʻlga ulanmagan/, 'Elementga yoʻlak torting', 'Bogʻshunos, tahrir'],
  [/^Chegaradan|^Bir-birining|^Saqlanadigan/, 'Elementni boʻsh joyga suring', 'Bogʻshunos, tahrir'], [/^Shovqinli/, 'Sokin elementni 35 m ga uzoqlashtiring yoki orasiga buta devori eking', 'Bogʻshunos, tahrir'], [/^Sport maydonlari oʻqi/, 'Maydonni shimol–janub oʻqiga buring', 'Bogʻshunos, tahrir'], [/^Atrofdagi binolar/, 'Elementni uydan uzoqlashtiring yoki sokinroq turiga almashtiring', 'Bogʻshunos, tahrir'],
  [/^Oʻyin jihozlari/, 'Jihozlar orasini kengaytiring yoki sonini kamaytiring', 'Bogʻshunos, tahrir'],
];

/* ---------- mayda chizmalar ---------- */
/** Yozgi soya ustidan uylar qayta chiziladi: soya tomga tushmaydi */
const atrofUy = (S: AlbomSrc, P: Pj): string => (S.C.mrCtx?.blds ?? []).map(b => fillD(mp(P, b.mp), RNG.uy, ` stroke="${K.ink}" stroke-width=".3"`)).join('');
/** Chaikin silliqlash (2 marta): toʻr konturi pogʻonali koʻrinmasin */
const silliq = (r: Ring): Ring => { let q = r; for (let k = 0; k < 2; k++) q = q.flatMap((a, i) => { const b = q[(i + 1) % q.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]] as XY[]; }); return q; };
/** Qoplama qatlamlari 1:10 da: smetadagi asos bilan bir xil (piyoda 15 sm, avtomobil yuki 40 sm) */
const QAT: Record<string, [string, number, string][]> = {
  yol: [['bruschatka', 60, '#e8d2a4'], ['qum-sement', 30, '#efe6d2'], ['chaqiq tosh', 150, '#d9d6cf']], rez: [['rezina plita', 40, '#d9b79a'], ['qum-sement', 30, '#efe6d2'], ['chaqiq tosh', 150, '#d9d6cf']],
  avto: [['beton plitka', 80, '#b9beb8'], ['qum-sement', 40, '#efe6d2'], ['chaqiq tosh', 250, '#d9d6cf'], ['qum', 150, '#f3ecd9']],
};
const QNM: Record<string, string> = { yol: 'Yoʻlak', rez: 'Bolalar va sport', avto: 'Yongʻin yoʻli' };
function qatlamlar(x: number, y: number, fs: number, ks: string[]): { g: string; h: number } {
  const w = UW / Math.max(1, ks.length), m = Math.max(0, ...ks.map(k => QAT[k].reduce((s, l) => s + l[1], 0))) / 10; let g = '';
  ks.forEach((k, i) => { const x0 = x + i * w, sw = Math.min(9, w * 0.3); let yy = y + fs * 1.7, past = y + fs * 1.4; g += T(x0, y + fs, QNM[k], { s: fs * 0.95 }); for (const [n, t, c] of QAT[k]) { const h = t / 10; g += R(x0, yy, sw, h, c, K.ink, 0.18); const ls = qatorla(tarj(`${n} ${t}`), w - sw - 3.2, fs * 0.86), H = ls.length * fs * 0.96, a = Math.max(yy + h / 2 - H / 2, past), m = a + H / 2; past = a + H + 0.9; if (Math.abs(m - yy - h / 2) > 0.4) g += L(x0 + sw, yy + h / 2, x0 + sw + 1.6, m, K.mut, 0.12); ls.forEach((s, j) => { g += T0(x0 + sw + 2, a + fs * 0.77 + j * fs * 0.96, s, { s: fs * 0.86 }); }); yy += h; } });
  return { g, h: m + fs * 1.9 };
}
/** Varaq ramkasi va ixcham asosiy yozuv */
function ramka(no: number, n: number, v: { title: string; scale?: string; body: string }, nomi: string, joy: string, author: string | undefined, date: string): string {
  const { x, y, w, h } = SHT, xr = x + w - 34; const bitta = (s: string, m: number, fs: number, b = false) => { let f = fs; while (f > 1.8 && matnEni(tarj(s), f, b) > m) f -= 0.1; return f; };
  const st = R(x, y, w, h, '#ffffff', K.ink, 0.5) + L(x, y + 13, x + w, y + 13) + L(x, y + 26, x + w, y + 26) + L(xr, y, xr, y + 26) + L(xr + 17, y + 13, xr + 17, y + 26)
    + T(x + 2, y + 5.4, nomi, { s: bitta(nomi, w - 38, 3.6, true), w: 700 }) + T(x + 2, y + 10.4, joy, { s: bitta(joy, w - 38, 2.5) }) + T(xr + 2, y + 5.4, 'Bosqich', { s: 2, c: K.mut }) + T(xr + 2, y + 10.4, 'Konsepsiya', { s: 2.8, w: 700 })
    + T(x + 2, y + 18.6, v.title, { s: bitta(v.title, w - 38, 3.2, true), w: 700 }) + T(x + 2, y + 23.6, v.scale ? `Masshtab ${v.scale}` : 'Masshtabsiz', { s: 2.4 }) + T(xr + 2, y + 16.4, 'Varaq', { s: 2, c: K.mut }) + T(xr + 8.5, y + 23.4, no, { s: 4.6, w: 700, a: 'middle' }) + T(xr + 19, y + 16.4, 'Varaqlar', { s: 2, c: K.mut }) + T(xr + 25.5, y + 23.4, n, { s: 4.6, a: 'middle' })
    + T(x + 2, y + 30.6, author ? `Ishlab chiqdi: ${asl(author)}` : asl('Archemistry Lab, Bogʻshunos'), { s: 2.4 }) + T(x + w - 2, y + 30.6, date, { s: 2.4, a: 'end' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}mm" height="${PH}mm" viewBox="0 0 ${PW} ${PH}"><rect width="${PW}" height="${PH}" fill="#ffffff"/>${v.body}${R(FR.x, FR.y, FR.w, FR.h, 'none', K.ink, 0.6)}${st}</svg>`;
}
