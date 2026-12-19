/**
 * Ijtimoiy binolar avtomat: maktab, MTM (bogʻcha), poliklinika — parsel maydoni, aholi va meʼyordan sigʻim,
 * soʻng tanlangan modul (dunyo amaliyotidagi tipologiyalar) parselga joylashtiriladi.
 *
 * Meʼyorlar (asl matndan, ShNQ 2.07.01-23):
 *  548-band — maktab qamrovi: boshlangʻich va tayanch (1–9 sinf) 100 %, oʻrta (10–11) 75 %;
 *  549-band, 41-jadval — maktab uchastkasi: 20 / 15 / 10 m² oʻquvchiga (40–660 / 661–989 / > 989);
 *  542-band — MTM qamrovi (1–5 yosh 85 %, 5 yoshdan katta 100 %); 543-band — MTM uchastkasi 40 / 35 m² oʻringa;
 *  560-band, 45-jadval — poliklinika: 1000 kishiga smenada 26 qatnov (13 katta + 13 bolalar), uchastka 0,3–0,5 ga;
 *  39-jadval — maktab va MTM binosi devoridan qizil chiziqqacha ≥ 25 m (shaharda).
 * Bino maydoni (GFA) oʻringa — TAXMIN (Oʻzbekistonda maktab/MTM binolari meʼyori ushbu toʻplamda yoʻq): xalqaro va MDH
 * tipik loyihalari oraligʻidan; panelda oʻzgartiriladi.
 */
import { area, obb2, signedArea, type XY } from './geo';
import { offsetEdges } from './tiers';
import { insetRobust } from './offset';
import { freeRect } from './labels';
import { pointIn } from './plan';
import { perThousand, mtmNeedPerThousand, type DemoRow } from './demography';
import { schoolCapacity, mtmCapacity } from './derive';

export type SocialUse = 'maktab' | 'mtm' | 'poliklinika';
export type Module = 'taroq' | 'hovli' | 'kompakt' | 'chiziq' | 'u' | 'blok' | 'l';

export const SOCIAL: Record<SocialUse, { name: string; unit: string; m2: number; floors: number; maxFloors: number; modules: { id: Module; name: string; note: string }[] }> = {
  // 04.11 (audit): m2 — binoning hisobiy maydoni 1 oʻringa, ShNQ 2.07.01-23, 5-ilova (5-ustun): maktab 24, MTM 33 (avval 10 / 12 — manbasiz)
  maktab: { name: 'Maktab', unit: 'oʻquvchi', m2: 24, floors: 3, maxFloors: 4, modules: [
    { id: 'taroq', name: 'Taroq (finger-plan)', note: 'koridor-oʻq va sinf qanotlari; qanotlar orasida yorugʻ hovlichalar — Yevropa va MDH maktablarida keng tarqalgan' },
    { id: 'hovli', name: 'Hovlili (atrium)', note: 'yopiq hovli atrofida sinflar — issiq iqlimda soyali ichki hovli (Oʻrta Osiyo madrasasi tamoyili)' },
    { id: 'kompakt', name: 'Kompakt blok', note: 'chuqur korpus, markazda yorugʻlik qudugʻi — Skandinaviya maktablari kabi qisqa yoʻllar, kam energiya' } ] },
  mtm: { name: 'MTM (bogʻcha)', unit: 'oʻrin', m2: MTM_M2, floors: 2, maxFloors: 3, modules: [
    { id: 'chiziq', name: 'Guruh yacheykalari qatori', note: 'har guruh — alohida yacheyka, oʻyin maydoniga chiqishi bilan; janubga qaratiladi' },
    { id: 'u', name: 'U shakl', note: 'guruhlar himoyalangan hovli atrofida — shamol va changdan panoh' } ] },
  poliklinika: { name: 'Poliklinika', unit: 'qatnov/smena', m2: 15, floors: 4, maxFloors: 6, modules: [
    { id: 'blok', name: 'Chiziqli blok', note: '18 m chuqurlik, ikki tomonlama koridor' },
    { id: 'l', name: 'L shakl', note: 'kattalar va bolalar boʻlimlari alohida kirish bilan' } ] },
};
export const isSocial = (u: string): u is SocialUse => u === 'maktab' || u === 'mtm' || u === 'poliklinika';

/** Loyiha aholisiga koʻra ehtiyoj (oʻrin yoki qatnov) */
export function socialDemand(use: SocialUse, pop: number, r: DemoRow | null): number {
  if (pop <= 0) return 0;
  if (use === 'maktab') { if (!r) return pop * 0.165; const k = 1000 / r.pop; return pop * (r.a6_7 / 2 + r.a8_15 + 0.75 * r.a16_17) * k / 1000; }
  if (use === 'mtm') return r ? pop * mtmNeedPerThousand(r) / 1000 : pop * 0.07;
  return pop * 26 / 1000;
}
void perThousand;

/** Parsel maydonidan sigʻim (41-jadval, 543-band; poliklinika — 0,5 ga ga ~ 750 qatnov deb) */
export function plotCapacity(use: SocialUse, a: number, ua = false): number {
  if (use === 'maktab') return schoolCapacity(a, ua);
  if (use === 'mtm') return mtmCapacity(a, ua);
  if (ua) return a >= 3000 ? Math.floor(a / 10) : 0;   // ДБН Б.2.2-12:2019, дод. Е.4 — 100 qatnovga 0,1 ga, kamida 0,3 ga
  return Math.floor(a / 5000 * 750);
}

export interface SocialPlan { sections: { ring: XY[]; floors: number }[]; gfa: number; footprint: number; notes: string[]; /** modul kichraytirish koeffitsiyenti (1 — toʻliq sigʻim) */ scale?: number }

import { MTM_M2 } from './mtmrule';
export { MTM, mtmGroups, MTM_M2 } from './mtmrule';

const rot = (U: XY, c: XY) => (u: number, v: number): XY => [c[0] + U[0] * u - U[1] * v, c[1] + U[1] * u + U[0] * v];

/**
 * Modul joylashtirish. edgeSetback[k] — k-qirradan chekinish (qizil chiziqqa — 25 m, qoʻshni parselga — 6 m).
 */
/** Modul boʻyicha odatiy korpus eni, m (12-band: foydalanuvchi oʻzgartirishi mumkin) */
export const MOD_BW: Record<Module, number> = { taroq: 15, hovli: 14, u: 13, kompakt: 30, chiziq: 12, blok: 18, l: 18 };
/** 18.11 (egasi: «maktab, bogʻcha, poliklinika uchun ham Boshqa variant»): variant raqamidan joylashuv — oʻqlar almashinuvi (90°),
 *  koʻzgu (chap/oʻng, shimol/janub). MTM: bino doim shimolda (guruh maydonchalari quyosh tomonda) — faqat chap/oʻng koʻzgu.
 *  Chekinishlar (39-jadval) va sigʻim hisobi oʻzgarmaydi — faqat bino uchastka ichida qayerda turishi */
export function socialVary(use: SocialUse, v0: number): { swap: boolean; mu: 1 | -1; mv: 1 | -1 } {
  const v = Math.max(0, Math.round(v0));
  if (use === 'mtm') return { swap: false, mu: v % 2 ? -1 : 1, mv: 1 };
  const k = v % 8;
  return { swap: k >= 4, mu: k % 2 ? -1 : 1, mv: Math.floor(k / 2) % 2 ? -1 : 1 };
}
export function socialPlan(ring: XY[], use: SocialUse, cap: number, mod: Module, m2: number, floors: number, edgeSetback: number[], bw?: number, bl?: number, variant = 0): SocialPlan {
  const r = socialPlanRaw(ring, use, cap, mod, m2, floors, edgeSetback, bw, bl, variant);
  // 90° burilgan joylashuv sigʻimni kamaytirsa — burilmagani olinadi (variant sigʻim hisobiga boʻlmaydi; takror — editor oʻtkazib yuboradi)
  if (socialVary(use, variant).swap) { const b = socialPlanRaw(ring, use, cap, mod, m2, floors, edgeSetback, bw, bl, variant - 4); if (b.gfa > r.gfa * 1.02 || (b.sections.length && !r.sections.length)) return b; }
  return r;
}
function socialPlanRaw(ring: XY[], use: SocialUse, cap: number, mod: Module, m2: number, floors: number, edgeSetback: number[], bw: number | undefined, bl: number | undefined, variant: number): SocialPlan {
  const VR = socialVary(use, variant);
  const BW = bw && bw > 0 ? bw : MOD_BW[mod], BL = bl && bl > 0 ? bl : Infinity;   // korpus eni va eng katta uzunligi
  const notes: string[] = [];
  const ccw = signedArea(ring) > 0, R = ccw ? ring : [...ring].reverse(), d = ccw ? edgeSetback : [...edgeSetback.slice(0, -1)].reverse().concat(edgeSetback.slice(-1));
  let inner = offsetEdges(R, d) ?? insetRobust(R, d, 20);   // oʻtkir burchak / botiq parsel — tasma ayirish usuli
  if (!inner || area(inner) < 400) { inner = offsetEdges(R, R.map(() => 6)) ?? insetRobust(R, 6, 20); notes.push('Qizil chiziqdan 25 m chekinish (39-jadval) sigʻmadi — 6 m qabul qilindi: meʼyordan chetlanish, ekspertizada asoslash kerak.'); }
  if (!inner || area(inner) < 200) return { sections: [], gfa: 0, footprint: 0, notes: ['Parsel juda kichik — bino sigʻmaydi'] };
  const gfaT = cap * m2, A = gfaT / floors;
  const ob = obb2(inner), U: XY = VR.swap ? [-ob.U[1], ob.U[0]] : ob.U, L = VR.swap ? ob.S : ob.L, S = VR.swap ? ob.L : ob.S, V: XY = [-U[1], U[0]];
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const p of inner) { const u = p[0] * U[0] + p[1] * U[1], v = p[0] * V[0] + p[1] * V[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  void L; void S;
  const c: XY = [U[0] * (u0 + u1) / 2 + V[0] * (v0 + v1) / 2, U[1] * (u0 + u1) / 2 + V[1] * (v0 + v1) / 2];
  const P00 = rot(U, c);
  let P = VR.mu === 1 && VR.mv === 1 ? P00 : (u: number, v: number) => P00(VR.mu * u, VR.mv * v), W = u1 - u0, D = v1 - v0;
  // 06.11 (c62): MTM — bino uchastkaning shimoliy chetida, guruh maydonchalari janubda (quyosh tomonda); toʻrtburchak qirralar
  // uchastka OBB oʻqiga parallel (90°). v = −D/2 — shimol: V shimolga qarasa oʻq teskari olinadi
  const flip = use === 'mtm' && V[1] > 1e-6, P1 = P;
  if (flip) P = (u, v) => P1(u, -v);
  const P0 = P, W0 = W, D0 = D;
  const box = (a: number, b: number, w: number, h: number): XY[] => { const r: XY[] = [P(a, b), P(a + w, b), P(a + w, b + h), P(a, b + h)]; return signedArea(r) < 0 ? r.reverse() : r; };
  const secs: XY[][] = [], gym: XY[][] = [];
  const fit = (scale: number) => {
    secs.length = 0; gym.length = 0;
    const At = A * scale;
    if (mod === 'taroq') {
      const sp = BW, wd = Math.max(9, BW - 3), Ls = Math.min(W, BL, Math.max(40, At / sp * 0.45)), Lw = Math.min(D - sp - 2, 36);
      secs.push(box(-Ls / 2, -D / 2, Ls, sp));
      const n = Math.max(1, Math.min(Math.floor((Ls + 12) / 26), Math.ceil(Math.max(0, At - Ls * sp) / (wd * Math.max(6, Lw)))));
      for (let i = 0; i < n; i++) { const x = n === 1 ? -wd / 2 : -Ls / 2 + i * (Ls - wd) / (n - 1); if (Lw > 6) secs.push(box(x, -D / 2 + sp, wd, Lw)); }
      if (use === 'maktab' && W - Ls > 26) gym.push(box(Ls / 2 + 2, -D / 2, Math.min(36, W / 2 - Ls / 2 - 2), 24));
    } else if (use === 'mtm' && mod === 'chiziq') {
      // 06.11 (c62): bitta yaxlit bino — guruh yacheykalari qatori (eni BW) shimoliy chetda; sigʻmasa — janubga qanotlar (taroq),
      // qanotlar orasi ≥ 24 m (ANDOZA): guruh maydonchalari qanotlar orasiga tushadi. Avvalgi alohida kataklar (19 ta quti) — oʻrniga
      const t = BW, Lmax = Math.min(W, BL), Lb = At / t;
      if (Lb <= Lmax) { const L1 = Math.max(Math.min(Lmax, 24), Lb); secs.push(box(-L1 / 2, -D / 2, L1, t)); }
      else {
        const Ls = Lmax; secs.push(box(-Ls / 2, -D / 2, Ls, t));
        const rest = At - Ls * t, nMax = Math.max(1, Math.floor((Ls - t) / (t + 24)) + 1);
        let Lw = Math.min(D - t - 8, 30), n = Math.ceil(rest / (t * Math.max(6, Lw)));
        if (n > nMax) { n = nMax; Lw = Math.min(D - t - 6, rest / (n * t)); }
        if (Lw >= 6) for (let i = 0; i < n; i++) { const x = n === 1 ? -t / 2 : -Ls / 2 + i * (Ls - t) / (n - 1); secs.push(box(x, -D / 2 + t, t, Lw)); }
      }
    } else if (mod === 'hovli' || mod === 'u') {
      const t = BW;
      let a = Math.min(W, Math.max(36, Math.sqrt(At) * 1.25)), b = (At / t + 4 * t - 2 * a) / 2; if (mod === 'u') b = (At / t + 2 * t - a) / 2;
      b = Math.min(D, Math.max(2 * t + 8, b));
      const x0 = -a / 2, y0 = -D / 2;
      secs.push(box(x0, y0, a, t)); secs.push(box(x0, y0 + t, t, b - t)); secs.push(box(x0 + a - t, y0 + t, t, b - t));
      if (mod === 'hovli') secs.push(box(x0 + t, y0 + b - t, a - 2 * t, t));
    } else if (mod === 'kompakt') {
      const dpt = Math.min(D, BW), len = Math.min(W, BL, At / dpt); secs.push(box(-len / 2, -dpt / 2, len, dpt));
    } else if (mod === 'chiziq') {
      const cw = 18, ch = BW, n = Math.max(1, Math.ceil(At / (cw * ch)));
      const perRow = Math.max(1, Math.floor(Math.min(W, BL) / (cw + 1))), rows = Math.ceil(n / perRow);
      for (let i = 0; i < n; i++) { const r = Math.floor(i / perRow), k = i % perRow, off = (k % 2) * 3; secs.push(box(-W / 2 + k * (cw + 1), -D / 2 + r * (ch + 14) + off, cw, ch)); void rows; }
    } else if (mod === 'blok' || mod === 'l') {
      const dp = BW, len = Math.min(W, BL, At / dp);
      secs.push(box(-W / 2, -D / 2, len, dp));
      const rest = At - len * dp; if (rest > 50 && (mod === 'l' || len >= W - 0.1)) secs.push(box(-W / 2, -D / 2 + dp, dp, Math.min(D - dp, rest / dp)));
    }
  };
  // 04.11 (Murad Buildings sinovi, 1-band — red-line-39): avval qatʼiy — bino va sport zali chekinish ichida (39-jadval: 25 m);
  // sigʻmasa — parsel ichida (avvalgidek), izohda chetlanish aytiladi
  let strict = true;
  // 18.11: burchak chekinish chizigʻining aynan ustida boʻlsa (−W/2 chet) suzuvchi nuqta xatosi «tashqarida» deb hisoblardi — toʻrtburchak
  // parselda ham maktab 44 % ga kichrayardi. Tekshiruv nuqtasi bino markaziga 5 sm suriladi
  const tin = (r: XY[]) => { const cx = r.reduce((a, q) => a + q[0], 0) / r.length, cy = r.reduce((a, q) => a + q[1], 0) / r.length; return r.map(q => { const dx = cx - q[0], dy = cy - q[1], l = Math.hypot(dx, dy) || 1; return [q[0] + dx / l * 0.05, q[1] + dy / l * 0.05] as XY; }); };
  const inside = () => [...secs, ...gym].every(r => tin(r).every(p => pointIn(p, [inner!]) || (!strict && pointIn(p, [ring]))));
  let sc = 1; fit(sc);
  for (let k = 0; k < 14 && (!inside() || secs.some(r => area(r) < 20)); k++) { sc *= 0.85; fit(sc); }   // 04.11: 5-ilova maydoni kattaroq — koʻproq qadam
  if (!inside()) {
    /* uchburchak / qiya parsel: OBB oʻrniga chekinish ichidagi eng katta toʻrtburchak — modul shu ramkaga joylanadi */
    const fr = freeRect([inner], [], 0);
    if (fr && fr.w >= 12 && fr.h >= 12) {
      const u: XY = [Math.cos(fr.ang), Math.sin(fr.ang)], long = fr.w >= fr.h;
      const U2: XY = long ? u : [-u[1], u[0]];
      P = rot(U2, fr.c); if (use === 'mtm' && U2[0] > 1e-6) { const P2 = P; P = (u, v) => P2(u, -v); } W = (long ? fr.w : fr.h) * 0.98; D = (long ? fr.h : fr.w) * 0.98;
      sc = 1; fit(sc);
      for (let k = 0; k < 16 && (!inside() || secs.some(r => area(r) < 20)); k++) { sc *= 0.85; fit(sc); }
    }
  }
  if (!inside()) {
    // qatʼiy sigʻmadi — chekinishdan chiqishga ruxsat (avvalgi xatti-harakat), meʼyordan chetlanish izohda
    strict = false; P = P0; W = W0; D = D0; sc = 1; fit(sc);
    for (let k = 0; k < 14 && (!inside() || secs.some(r => area(r) < 20)); k++) { sc *= 0.85; fit(sc); }
    if (inside() && edgeSetback.some(x => x > 6)) notes.push('Bino qizil chiziqdan 25 m chekinish (39-jadval) ichiga sigʻmadi — chekinishdan chiqadi: modulni ixchamroq tanlang yoki parselni kattalashtiring');
  }
  if (!inside()) return { sections: [], gfa: 0, footprint: 0, notes: [...notes, 'Modul parselga sigʻmadi — boshqa modulni tanlang yoki parselni kattalashtiring'] };
  const fp = secs.reduce((t, r) => t + area(r), 0), gfa = fp * floors + gym.reduce((t, r) => t + area(r) * 2, 0);
  if (BL < Infinity && gfa < gfaT * 0.95 && sc >= 0.99) notes.push(`Korpus uzunligi ${Math.round(BL)} m bilan cheklangan — sigʻim ~${Math.round(cap * gfa / gfaT)} ${SOCIAL[use].unit}.`);
  if (sc < 0.99) notes.push(`Parsel kichik: modul ${Math.round(sc * 100)} % ga kichraytirildi — sigʻim ~${Math.round(cap * sc)} ${SOCIAL[use].unit}.`);
  return { sections: [...secs.map(r => ({ ring: r, floors })), ...gym.map(r => ({ ring: r, floors: 2 }))], gfa, footprint: fp, notes, scale: sc };
}
