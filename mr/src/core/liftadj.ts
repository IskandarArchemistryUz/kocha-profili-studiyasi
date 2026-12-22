/**
 * Lift shaxtasi va zinapoya katagining kvartira xonalariga tutashuvi (05.11, egasi: «lift va zina shaxtalari kvartiralardan
 * ajratilgan boʻlishi kerakmi?»).
 *
 * NORMA — ShNQ 2.08.01-24 (asl matn):
 *   230-band: «Lift shaxtalari yashash xonalari bilan yonma-yon joylashishiga yoʻl qoʻyilmaydi.»
 *   231-band: «Liftlarning mashina xonalarini yashash xonalarining bevosita ustida va yonida joylashtirishga yoʻl qoʻyilmaydi.»
 * TALQIN: yashash xonasi — umumiy xona (oshxona-mehmonxona), yotoqxona, xona; oshxona, sanuzel, dahliz, yoʻlak, kiyimxona — emas
 *   (46-band «oshxona va yashash xonalari»ni alohida sanaydi).
 * AMALIYOT: zinapoya katagi yotoqxonaga tutashmasin — papkadagi normalarda taqiq topilmadi (shovqin — SHNQ 2.01.08-24, matni yoʻq),
 *   shuning uchun «koʻrib chiqish».
 */
import { pnUA } from './plannorm';
import { pickInterior, type InKind, type AptInterior } from './aptplan';
import { sharedEdge, type RulePlan, type FacadeMod, type PlanCheck, type RuleApt } from './sectionplan';
import { area, type XY } from './geo';

/**
 * 07.12 (S11, egasi «ok»): ichki reja chiziladigan eng katta kvartira, m². Generator 1–4 xonali kvartira beradi
 * (komfort 4 xona ≈ 100–140 m², biznes / premium ≈ 200 m² gacha). Undan kattasi — seksiya boʻlinishi nuqsoni
 * (chuqur korpus: 60 × 48 m → 4 ta 384–1 754 m² li «kvartira»); bunda `aptInterior` 7–23 s ishlaydi, 1,7 ming m² da
 * `Invalid array length` gacha xotira oladi (brauzerda 2,4–2,9 GB, CI da Excel eksportida «Page crashed»).
 * Bunday kvartiraning ichki rejasi chizilmaydi — tutashuv «nomaʼlum» (lift-230 → koʻrib chiqish).
 * Bu — reyestr yoʻli uchun himoya; `aptInterior` ning oʻz chegarasi va boʻlinish — generator ishi
 * (`claude/s11-lift-tekshiruv-xotira-07-12.md`).
 */
export const INTERIOR_MAX_M2 = 250;
const tooBig = (a: RuleApt) => area(a.ring) > INTERIOR_MAX_M2;

const LIVING: InKind[] = ['umumiy', 'xona', 'yotoq', 'master'];
const BED: InKind[] = ['xona', 'yotoq', 'master'];
const touch = (a: XY[], b: XY[]) => sharedEdge(a, b, 0.3).len;

export interface AdjHit { apt: number; len: number; kind: InKind }
/** Kvartira ichki rejasidagi yashash xonalari lift shaxtasiga / yotoqxonalar zinaga tegadimi */
export function liftAdj(P: RulePlan, mods: FacadeMod[], interior: (a: RuleApt) => AptInterior | null = a => pickInterior(a, mods)): { lift: AdjHit[]; stair: AdjHit[]; unknown: number } {
  const lift: AdjHit[] = [], stair: AdjHit[] = []; let unknown = 0;
  P.apts.forEach((a, i) => {
    const nl = P.lifts.filter(l => touch(a.ring, l) > 0.3), ns = P.stairs.filter(s => touch(a.ring, s) > 0.3);
    if (!nl.length && !ns.length) return;
    if (tooBig(a)) { if (nl.length) unknown++; return; }
    let I: AptInterior | null = null; try { I = interior(a); } catch { I = null; }
    if (!I) { if (nl.length) unknown++; return; }
    for (const r of I.rooms) {
      if (LIVING.includes(r.kind)) { const len = nl.reduce((t, l) => t + touch(r.ring, l), 0); if (len > 0.3) lift.push({ apt: i, len, kind: r.kind }); }
      if (BED.includes(r.kind)) { const len = ns.reduce((t, s) => t + touch(r.ring, s), 0); if (len > 0.3) stair.push({ apt: i, len, kind: r.kind }); }
    }
  });
  return { lift, stair, unknown };
}

/**
 * Generator: liftga tutash yashash xonasi chiqqan kvartirada ichki rejaning ikkinchi varianti (umumiy xona narigi tomonda — inner.flip)
 * sinanadi; tutashuv yoʻqolsa yoki kamaysa — shu qoldiriladi. Qoʻlda tanlangan (inner.flip berilgan) kvartiraga tegilmaydi.
 */
export function fixLiftAdj(P: RulePlan, mods: FacadeMod[]): number {
  const lenOf = (a: RuleApt) => { let I: AptInterior | null = null; try { I = pickInterior(a, mods); } catch { I = null; } if (!I) return Infinity; return I.rooms.filter(r => LIVING.includes(r.kind)).reduce((t, r) => t + P.lifts.reduce((s, l) => s + touch(r.ring, l), 0), 0); };
  let fixed = 0;
  P.apts.forEach(a => {
    if (a.inner?.flip != null || tooBig(a) || !P.lifts.some(l => touch(a.ring, l) > 0.3)) return;
    const l0 = lenOf(a); if (!(l0 > 0.3)) return;
    const b: RuleApt = { ...a, inner: { ...(a.inner ?? {}), flip: true } }, l1 = lenOf(b);
    if (l1 < l0 - 0.3) { a.inner = b.inner; fixed++; }
  });
  return fixed;
}

const f1 = (v: number) => v.toFixed(1).replace('.', ',');
/** Reja tekshiruvlari: lift-230 (mos emas) va zina-amaliyot (koʻrib chiqish) */
export function liftChecks(P: RulePlan, mods: FacadeMod[]): PlanCheck[] {
  if (!P.lifts.length && !P.stairs.length) return [];
  const r = liftAdj(P, mods), nL = new Set(r.lift.map(h => h.apt)).size, nS = new Set(r.stair.map(h => h.apt)).size;
  const list: PlanCheck[] = [
    { id: 'lift-230', title: 'Lift shaxtasi yashash xonasiga tutashmaydi', ok: P.lifts.length ? (nL ? false : r.unknown ? null : true) : null, value: !P.lifts.length ? 'lift yoʻq' : nL ? `${nL} kvartirada yashash xonasi liftga tutash (${f1(Math.max(...r.lift.map(h => h.len)))} m)` : r.unknown ? `${r.unknown} kvartira ichki rejasi yoʻq — tekshirilmadi` : 'tutash yashash xonasi yoʻq', norm: 'yonma-yon yoʻl qoʻyilmaydi (oshxona, sanuzel, dahliz — mumkin)', source: 'ShNQ 2.08.01-24, 230–231-bandlar' },
    { id: 'zina-amaliyot', title: 'Zinapoya katagi yotoqxonaga tutashmaydi', ok: nS ? null : true, value: nS ? `${nS} kvartirada yotoqxona zinaga tutash` : 'tutash yotoqxona yoʻq', norm: 'yotoqxona — zinadan ajratilgan (shovqin)', source: 'AMALIYOT (SHNQ 2.01.08-24 papkada yoʻq)' },
  ];
  // 19.12: ДБН В.2.2-15:2019 — 7.10: lift shaxtasi yashash xonasi bilan yonma-yon boʻlmaydi; 10.10: zina katagini yashash xonasi yoniga qoʻyish tavsiya etilmaydi
  if (P.ns === 'UA' || pnUA()) { list[0].source = 'ДБН В.2.2-15:2019, 7.10'; list[1].source = 'ДБН В.2.2-15:2019, 10.10 (tavsiya)'; }
  return list;
}
