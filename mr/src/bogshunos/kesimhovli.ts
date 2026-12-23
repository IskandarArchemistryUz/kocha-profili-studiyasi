/**
 * Bogʻshunos · hovli kesimi (22.12.2026, 3-bosqich «Albom va smeta»): uylar kesilgan holda, maydonchalar, daraxtlar va quyosh.
 *
 * Nega alohida: kesim.ts relyef boʻylab yuradi va faqat uchastka ichini koʻradi, shuning uchun hovlida boʻsh chiqardi. Hovlida esa asosiy savol boshqa:
 * uylar orasi qancha, qish quyoshi maydonchaga tushadimi, daraxt qaysi qavatgacha yetadi.
 *
 * Qoidalar:
 *  · A–A — hovlining shimolga eng yaqin oʻqi boʻylab, B–B — unga tik. Oʻrni maydonchalar, daraxtlar va ikki uchidagi uylar boʻyicha tanlanadi (12–88 %);
 *  · uy balandligi qavat × 3 m (Master reja), uy qisqartirilmaydi; yer sathi tekis (aniq nishab geodezik syomkadan keyin);
 *  · quyosh: tush paytidagi balandlik 90° − φ ± 23,44°, kesim tekisligiga proyeksiyasi tg h′ = tg h ÷ cos δ, δ — kesimning shimoldan ogʻishi;
 *  · kuzatuvchi A–A da gʻarbga, B–B da shimolga qaraydi: chapda janub yoki gʻarb.
 * Grafika kesim.ts bilan bir oilada (siluetlar, yer tasmasi, oʻlcham zanjiri).
 */
import type { MPoly, Ring, XY } from './types';
import type { Ctx } from './analyze';
import type { DesignOut } from './design';
import type { Planting } from './planting';
import type { Lamp } from './nets';
import { ptInPoly } from './grid';
import { daraxtShakli, odamShakli, siluet, YETUK, type STree } from './kesim';
import { soz } from './albomtil';
import { K, L, R, T, clip, f2, fmt, matnEni } from './varaq';

/** Kesimdagi yer yuzasi: hovli ichi va atrofi */
export type Yer = 'uy' | 'maysa' | 'otloq' | 'gul' | 'yol' | 'yongin' | 'bolalar' | 'sport' | 'kattalar' | 'xizmat' | 'trotuar' | 'qatnov' | 'yashil' | 'tashqi';
export const YER: Record<Yer, [string, string]> = {
  uy: ['#d9d5cc', 'Uy'], maysa: ['#bcd3a8', 'Maysa'], otloq: ['#d9dfa0', 'Oʻtloq'], gul: ['#e3b3c2', 'Gulzor'], yol: ['#d9c49a', 'Yoʻlak'], yongin: ['#aeb3ae', 'Yongʻin-qutqaruv yoʻli'],
  bolalar: ['#f0c868', 'Bolalar maydonchasi'], sport: ['#aab6c4', 'Sport maydonchasi'], kattalar: ['#d8bf94', 'Dam olish maydonchasi'], xizmat: ['#c2beb6', 'Xoʻjalik maydonchasi'],
  trotuar: ['#dcd6ca', 'Trotuar'], qatnov: ['#c9c6c0', 'Koʻcha'], yashil: ['#cfdcc2', 'Koʻkalamzor'], tashqi: ['#eceae5', 'Atrof'],
};
const ZY: Record<string, Yer> = { bolalar: 'bolalar', oyin_tabiiy: 'bolalar', suv_oyin: 'bolalar', sport_yangi: 'sport', sport_mavjud: 'sport', workout: 'sport', skeyt: 'sport', kattalar: 'kattalar', sokin_bog: 'kattalar', piknik: 'kattalar', maydon: 'kattalar', terrasa: 'kattalar', amfiteatr: 'kattalar', xojalik: 'xizmat', xizmat: 'xizmat', avtoturargoh: 'xizmat', gulzor: 'gul', yomgir_bogi: 'gul' };

interface Qism { a: number; b: number; k: Yer }
export interface HKesim {
  name: string; /** chizma oraligʻi: boshlanish nuqtasi va birlik yoʻnalish */ o: XY; u: XY; len: number;
  /** hovli chegarasi kesim boʻylab */ s0: number; s1: number;
  yer: Qism[]; uy: { a: number; b: number; fl: number }[]; orqa: { a: number; b: number; fl: number; d: number }[];
  daraxt: STree[]; buta: number[]; chiroq: { s: number; h: number }[]; /** shimoldan ogʻishi, ° */ ogish: number;
}

const QAVAT = 3;
/** Nuqtadagi yuza turi. Hovlida ustuvorlik: yongʻin yoʻli, maydonchalar, yoʻlak, oʻtloq, qolgani maysa */
function turi(C: Ctx, DO: DesignOut): (p: XY) => { k: Yer; fl?: number; id?: number } {
  const V = DO.V, X = C.mrCtx, Z = Object.entries(V.prog).filter(([k, m]) => ZY[k] && m.length) as [string, MPoly][], ich = (p: XY, m: MPoly | undefined) => !!m && m.some(g => ptInPoly(p, g));
  return p => {
    for (let i = 0; i < (X?.blds.length ?? 0); i++) if (ich(p, X!.blds[i].mp)) return { k: 'uy', fl: X!.blds[i].fl || 1, id: i };
    if (ptInPoly(p, [C.boundary])) { if (ich(p, V.prog.yongin)) return { k: 'yongin' }; for (const [k, m] of Z) if (ich(p, m)) return { k: ZY[k] }; if (ich(p, V.pave)) return { k: 'yol' }; return { k: ich(p, V.prog.otloq) ? 'otloq' : 'maysa' }; }
    for (const s of X?.streets ?? []) if (ich(p, s.mp)) return { k: s.part === 'yashil' || s.part === 'ajratuvchi' ? 'yashil' : s.part === 'qatnov' ? 'qatnov' : 'trotuar' };
    for (const l of X?.land ?? []) if (l.part !== 'ground' && ich(p, l.mp)) return { k: l.part === 'green' ? 'yashil' : 'trotuar' };
    return { k: 'tashqi' };
  };
}

/** Hovlining ikki kesimi. rot — hovli oʻqining varaqdagi burilishi (varaq.ts burilish), kesim shu oʻqlarga parallel */
export function hovliKesimlar(C: Ctx, DO: DesignOut, PL: Planting, lamps: Lamp[], rot: number): HKesim[] {
  const B = C.boundary, a = rot * Math.PI / 180, ex: XY = [Math.cos(a), Math.sin(a)], ey: XY = [-Math.sin(a), Math.cos(a)], tur = turi(C, DO), dot = (p: XY, q: XY) => p[0] * q[0] + p[1] * q[1];
  const shim = Math.abs(ey[1]) >= Math.abs(ex[1]) ? ey : ex, uA: XY = shim[1] < 0 ? [-shim[0], -shim[1]] : shim, uB: XY = [uA[1], -uA[0]], uz = (m: Qism[], k: Yer) => m.filter(q => q.k === k).reduce((s, q) => s + q.b - q.a, 0);
  const olingan = new Set<Yer>(), out: HKesim[] = [];
  for (const [name, u] of [['A–A', uA], ['B–B', uB]] as [string, XY][]) {
    const v: XY = [-u[1], u[0]], S = B.map(p => dot(p, u)), W = B.map(p => dot(p, v)), sA = Math.min(...S), sB = Math.max(...S), wA = Math.min(...W), wB = Math.max(...W);
    /** w kenglikdagi chiziq boʻylab yer boʻlaklari, q qadamda */
    const yur = (w: number, s0: number, s1: number, q: number) => { const m: (Qism & { fl?: number; id?: number })[] = []; for (let s = s0 + q / 2; s < s1; s += q) { const t = tur([u[0] * s + v[0] * w, u[1] * s + v[1] * w]), l = m[m.length - 1]; if (l && l.k === t.k && l.id === t.id) l.b = s + q / 2; else m.push({ a: s - q / 2, b: s + q / 2, ...t }); } return m; };
    const HV = (k: Yer) => k !== 'uy' && k !== 'trotuar' && k !== 'qatnov' && k !== 'yashil' && k !== 'tashqi';
    // oʻrin tanlash: maydonchalar, ikki uchidagi uy (janubdagisi muhimroq: quyoshni oʻsha toʻsadi), daraxtlar
    let best = (wA + wB) / 2, bs = -Infinity;
    for (let w = wA + (wB - wA) * 0.12; w <= wA + (wB - wA) * 0.88 + 1e-6; w += Math.max(1, (wB - wA) / 60)) {
      const m = yur(w, sA - 24, sB + 24, 1), h = m.filter(q => HV(q.k)); if (!h.length) continue; const i0 = m.indexOf(h[0]), i1 = m.indexOf(h[h.length - 1]), yaqin = (i: number, d: number) => { let j = i + d, r = 0; while (m[j] && r < 25) { if (m[j].k === 'uy') return true; r += m[j].b - m[j].a; j += d; } return false; };
      let sc = (yaqin(i0, -1) ? (name === 'A–A' ? 5 : 3) : 0) + (yaqin(i1, 1) ? 3 : 0) + 0.02 * h.reduce((s, q) => s + q.b - q.a, 0) - (uz(m, 'uy') > 60 ? 4 : 0);
      for (const [k, b] of [['bolalar', 3.5], ['sport', 2], ['kattalar', 2], ['gul', 1], ['xizmat', 0.7]] as [Yer, number][]) if (uz(h, k) >= 4) sc += olingan.has(k) ? b * 0.3 : b;
      if (uz(h, 'yol') > 0.4 * (h[h.length - 1].b - h[0].a)) sc -= 2;
      sc += 0.25 * Math.min(8, PL.trees.filter(t => Math.abs(dot(t.p, v) - w) < 3).length);
      if (sc > bs + 1e-9) { bs = sc; best = w; }
    }
    // chizma oraligʻi: chetdagi uyning tashqi devoridan 7 m narigacha, uy boʻlmasa hovli chetidan 12 m
    const w = best, m = yur(w, sA - 40, sB + 40, 0.1), h = m.filter(q => HV(q.k)); if (!h.length) continue; const s0 = h[0].a, s1 = h[h.length - 1].b;
    const chet = (d: number) => { let j = d < 0 ? m.indexOf(h[0]) - 1 : m.indexOf(h[h.length - 1]) + 1, e = d < 0 ? s0 : s1, r = 0, uy = false; while (m[j]) { const L = m[j].b - m[j].a; if (m[j].k === 'uy') { uy = true; e = d < 0 ? m[j].a : m[j].b; } else { r += L; if (uy || r > 14) break; } j += d; } return d < 0 ? (uy ? e - 7 : s0 - 12) : uy ? e + 7 : s1 + 12; };
    const b0 = chet(-1), b1 = chet(1), kes = m.filter(q => q.b > b0 && q.a < b1).map(q => ({ ...q, a: Math.max(q.a, b0) - b0, b: Math.min(q.b, b1) - b0 }));
    for (const q of kes) if (HV(q.k) && q.b - q.a >= 4) olingan.add(q.k);
    const uy = kes.filter(q => q.k === 'uy').map(q => ({ a: q.a, b: q.b, fl: q.fl! })), kesilgan = new Set(kes.filter(q => q.k === 'uy').map(q => q.id));
    const orqa = (C.mrCtx?.blds ?? []).flatMap((x, i) => { if (kesilgan.has(i)) return []; const pts = x.mp.flatMap(g => g[0]), d = Math.min(...pts.map(p => dot(p, v))) - w, q = pts.map(p => dot(p, u) - b0), A = Math.max(0, Math.min(...q)), Z = Math.min(b1 - b0, Math.max(...q)); return d > -0.5 && Z - A > 1 ? [{ a: A, b: Z, fl: x.fl || 1, d }] : []; }).sort((p, q) => q.d - p.d);
    const daraxt: STree[] = []; for (const t of PL.trees) { const s = dot(t.p, u) - b0, d = dot(t.p, v) - w; if (s < 0 || s > b1 - b0 || d < -4 || d > 22) continue; daraxt.push({ s, z: 0, h: YETUK[t.sp.size] ?? 10, c: t.crown, key: siluet(t.sp, t.crown), isNew: true, off: d <= 3.5 ? Math.min(3, Math.abs(d)) : d }); }
    C.trees.forEach((t, i) => { if (PL.decisions[i] === 'kesiladi' || PL.decisions[i] === 'kochiriladi') return; const s = dot(t.p, u) - b0, d = dot(t.p, v) - w; if (s < 0 || s > b1 - b0 || d < -4 || d > 22) return; daraxt.push({ s, z: 0, h: Math.max(3, t.h || 8), c: Math.max(2, t.c || 4), key: (t.c || 4) >= 9 ? 'yirik' : 'kichik', isNew: false, off: d <= 3.5 ? Math.min(3, Math.abs(d)) : d }); });
    out.push({ name, o: [u[0] * b0 + v[0] * w, u[1] * b0 + v[1] * w], u, len: b1 - b0, s0: s0 - b0, s1: s1 - b0, yer: kes.map(({ a, b, k }) => ({ a, b, k })), uy, orqa, daraxt: daraxt.sort((p, q) => q.off - p.off),
      buta: PL.shrubs.filter(x => Math.abs(dot(x.p, v) - w) < 5).map(x => dot(x.p, u) - b0).filter(s => s > 0 && s < b1 - b0), chiroq: lamps.filter(l => Math.abs(dot(l.p, v) - w) < 5).map(l => ({ s: dot(l.p, u) - b0, h: l.kind === 'ustun' ? 4 : 1 })), ogish: Math.acos(Math.min(1, Math.abs(u[1]))) * 180 / Math.PI });
  }
  return out;
}

export interface Soya { kun: string; /** tush paytidagi quyosh balandligi, ° */ q: number; /** kesim tekisligidagi balandlik, rad */ h: number; /** yerdagi soya uzunligi (hovli ichida qolgan qismi), m */ yer: number; /** toʻsiqsiz soya uzunligi, m */ toliq: number; /** qarshidagi uyda soya balandligi, m */ devor: number }
/** Janubdagi uyning tushdagi soyasi: 21-iyun va 21-dekabr. Janubda uy boʻlmasa yoki kesim sharq–gʻarb boʻylab boʻlsa — null */
export function tushSoyasi(Q: HKesim, lat: number): { s: number; H: number; /** soya tomonida, qarshida uy bormi */ qarshi: boolean; yoz: Soya; qish: Soya } | null {
  const J = [...Q.uy].reverse().find(x => x.b <= Q.s0 + 6), N = Q.uy.find(x => x.a >= Q.s1 - 6); if (!J || Q.ogish > 45) return null;
  const H = J.fl * QAVAT, D = (N?.a ?? Q.len) - J.b, f = (kun: string, q: number): Soya => { const h = Math.atan(Math.tan(q * Math.PI / 180) / Math.cos(Q.ogish * Math.PI / 180)), t = H / Math.tan(h); return { kun, q, h, toliq: t, yer: Math.min(t, D), devor: N && t > D ? Math.min(N.fl * QAVAT, H - D * Math.tan(h)) : 0 }; };
  return { s: J.b, H, qarshi: !!N, yoz: f('21-iyun', 90 - lat + 23.44), qish: f('21-dekabr', 90 - lat - 23.44) };
}
/** Kesimning eng baland nuqtasi, m */
export const kesimH = (Q: HKesim): number => Math.max(9, ...Q.uy.map(u => u.fl * QAVAT), ...Q.orqa.map(u => u.fl * QAVAT), ...Q.daraxt.map(t => t.h));
/** yer chizigʻi ostidagi joy (tasma, oʻlchamlar, nomlar), mm */
export const KOST = 19;

/** Kesim chizmasi: x0 — chap chet, y — yer chizigʻi, N — masshtab 1:N */
export function chizHovliKesim(Q: HKesim, x0: number, y: number, N: number, lat: number): string {
  const k = 1000 / N, X = (s: number) => x0 + s * k, Y = (z: number) => y - z * k, w = Q.len * k, top = kesimH(Q) * k + 6; let g = '';
  // orqadagi uylar: uzoqdagisi ochroq, qavat chiziqlari bilan
  for (const b of Q.orqa) { const h = b.fl * QAVAT, near = b.d < 40; g += R(X(b.a), Y(h), (b.b - b.a) * k, h * k, near ? '#f0eeea' : '#f6f5f2', '#cdc8c0', 0.14); for (let z = QAVAT; z < h - 0.1; z += QAVAT) g += L(X(b.a), Y(z), X(b.b), Y(z), '#dfdbd4', 0.1); }
  const S = tushSoyasi(Q, lat);
  // tushdagi soya: qishki va yozgi uchburchak
  if (S) for (const [q, op] of [[S.qish, 0.07], [S.yoz, 0.12]] as [Soya, number][]) g += `<path d="M${f2(X(S.s))} ${f2(Y(0))}V${f2(Y(S.H))}L${f2(X(S.s + q.yer))} ${f2(Y(q.devor))}V${f2(Y(0))}Z" fill="${K.ink}" fill-opacity="${op}"/>`;
  // daraxtlar: bir-birini koʻp yopadigan orqadagilari tashlanadi
  const T0: STree[] = []; for (const t of [...Q.daraxt].sort((p, q) => p.off - q.off)) if (!(t.off > 1.5 && T0.some(q => Math.abs(q.s - t.s) < 0.45 * Math.max(q.c, t.c))) && t.s - t.c / 2 > 0.5 && t.s + t.c / 2 < Q.len - 0.5) T0.push(t);
  for (const t of T0.sort((p, q) => q.off - p.off)) g += daraxtShakli(t, X(t.s), Y(0), k);
  for (const s of Q.buta) g += odamShakli('B_yumaloq', X(s), Y(0), 1.3, k, false, '#8fae72');
  for (const l of Q.chiroq) g += l.h > 2 ? odamShakli('fonar-07', X(l.s), Y(0), 4.2, k, false, '#6f6a63') : L(X(l.s), Y(0), X(l.s), Y(1), '#6f6a63', 0.4);
  // odamlar: yuzaga qarab
  const KIM: Partial<Record<Yer, [string, number][]>> = { bolalar: [['bola-03', 1.15], ['bola-20', 1.1], ['ona_bola', 1.65], ['bola-36', 1.2], ['bola-56', 1.15]], sport: [['sport-05', 1.75], ['sport-14', 1.6], ['sport-17', 1.75], ['sport-00', 1.9]], kattalar: [['otirgan_blok', 1.25], ['qariya', 1.6], ['otirgan_stul', 1.25]], yol: [['ayol_yurgan', 1.65], ['aravacha', 1.65], ['erkak_yurgan', 1.75], ['velo_bola', 1.4], ['ayol_sumka', 1.65]], maysa: [['it', 0.55]], xizmat: [['ayol_sumka2', 1.65]], trotuar: [['erkak_2', 1.75], ['ayol_koylak', 1.65]] };
  let pi = 0; for (const q of Q.yer) { const M = KIM[q.k], L0 = q.b - q.a; if (!M || L0 < 1.6 || (q.k === 'maysa' && L0 < 12)) continue; const st = q.k === 'bolalar' ? 4.5 : q.k === 'sport' ? 8 : q.k === 'kattalar' ? 3.5 : 30, n = Math.max(1, Math.floor(L0 / st)); for (let i = 0; i < n; i++) { const [nm, h] = M[(pi + i) % M.length]; g += odamShakli(nm, X(q.a + L0 * (i + 0.5) / n), Y(0), h, k, (pi + i) % 2 === 1); } pi++; }
  // yer: iliq tuproq qatlami, yuza rangi tasmasi, qalin yer chizigʻi
  g += R(x0, y, w, 5, '#f1ece3', 'none', 0); for (const q of Q.yer) if (q.k !== 'uy') g += R(X(q.a), y, (q.b - q.a) * k, 2.2, YER[q.k][0], 'none', 0);
  // kesilgan uylar: devor va qavat plitalari
  for (const b of Q.uy) { const h = b.fl * QAVAT, xa = X(b.a), W = (b.b - b.a) * k; g += R(xa, Y(h), W, h * k + 2.6, '#ffffff', 'none', 0); for (let z = QAVAT; z < h - 0.1; z += QAVAT) g += L(xa, Y(z), xa + W, Y(z), K.ink, 0.16); g += `<path d="M${f2(xa)} ${f2(y + 2.6)}V${f2(Y(h + 0.5))}M${f2(xa + W)} ${f2(y + 2.6)}V${f2(Y(h + 0.5))}M${f2(xa)} ${f2(Y(h))}H${f2(xa + W)}M${f2(xa - 0.8)} ${f2(y + 2.6)}H${f2(xa + W + 0.8)}" fill="none" stroke="${K.ink}" stroke-width=".55"/>`;
    const fs = Math.min(3, W / 6.2), s1 = soz(`${b.fl} qavat`), s2 = soz(`${fmt(h)} m`); if (fs > 1.7) { const tw = Math.max(matnEni(s1, fs, true), matnEni(s2, fs)) + 1.4; g += R(xa + W / 2 - tw / 2, Y(h / 2) - fs * 1.35, tw, fs * 2.75, '#ffffff', 'none', 0) + T(xa + W / 2, Y(h / 2) - fs * 0.25, s1, { s: fs, w: 700, a: 'middle' }) + T(xa + W / 2, Y(h / 2) + fs * 1, s2, { s: fs, a: 'middle' }); } }
  // yer chizigʻi (uylar ostida uziladi)
  let p0 = 0; for (const b of [...Q.uy, { a: Q.len, b: Q.len, fl: 0 }]) { if (b.a > p0) g += L(X(p0), y, X(b.a), y, K.ink, 0.6); p0 = b.b; }
  // quyosh nurlari: tom chetidan yergacha yoki qarshidagi devorgacha
  let nur = ''; if (S) for (const [q, dash] of [[S.qish, ' stroke-dasharray="2.4 1.2"'], [S.yoz, '']] as [Soya, string][]) { const up = Math.min(7 / k, 6), xu = S.s - up * Math.cos(q.h), zu = S.H + up * Math.sin(q.h); nur += L(X(xu), Y(zu), X(S.s + q.yer), Y(q.devor), '#e09c0c', 0.45, dash); }
  g += nur;
  // oʻlcham zanjiri: hovli boʻlaklari, devordan devorgacha, soya uzunliklari
  const LG = '#5f5a55', kt = (x: number, yy: number) => L(x - 0.8, yy + 0.8, x + 0.8, yy - 0.8, LG, 0.25), chiz = (a: number, b: number, yy: number, s: string, fs = 2.4) => L(X(a), yy, X(b), yy, LG, 0.18) + kt(X(a), yy) + kt(X(b), yy) + (matnEni(s, fs) < (b - a) * k - 1 ? T((X(a) + X(b)) / 2, yy - 0.8, s, { s: fs, a: 'middle', c: LG }) : '');
  const z: Qism[] = []; for (const q of Q.yer.filter(q => q.b > Q.s0 - 0.01 && q.a < Q.s1 + 0.01)) { const l = z[z.length - 1]; if (l && (q.b - q.a < 1 || l.k === q.k)) l.b = q.b; else if (l && l.b - l.a < 1) { l.b = q.b; l.k = q.k; } else z.push({ ...q }); }
  for (const q of z) { const W = (q.b - q.a) * k, s = fmt(q.b - q.a, 1), nm = soz(YER[q.k][1]); g += chiz(q.a, q.b, y + 8.6, s, W < 8 ? 2.1 : 2.4); if (matnEni(nm, 2.3) < W - 1) g += T(X((q.a + q.b) / 2), y + 11.6, nm, { s: 2.3, a: 'middle', c: K.mut }); }
  const D = Q.s1 - Q.s0; g += chiz(Q.s0, Q.s1, y + 16.4, soz(`${fmt(D, 1)} m`), 2.6);
  return clip({ x: x0 - 1, y: y - top - 8, w: w + 2, h: top + 8 + KOST }, g);
}
export type { Ring };
