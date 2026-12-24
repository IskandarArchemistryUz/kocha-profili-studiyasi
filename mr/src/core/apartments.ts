/**
 * Kvartiralar (massing bosqichi uchun sxema) va deraza insolyatsiyasi — SanQvaN 0102-25.
 *
 * Seksiya fasadi perimetr boʻylab ~3,3 m li modullarga boʻlinadi (bir modul — bitta xona derazasi).
 * Qoʻshni seksiyaga tegib turgan devor — berk (derazasiz). Ketma-ket modullar kvartiralarga guruhlanadi:
 * k xonali kvartira = k yashash xonasi + 1 oshxona moduli. Burchakda guruh ikki fasadga chiqadi (ikki tomonlama kvartira).
 * Xonalar joylashuvi «optimistik»: yashash xonalari kvartiraning eng yaxshi yoʻnalishdagi derazalarini oladi,
 * oshxona — gʻarbiy yoki eng shimoliy derazani (loyihachi shunday qiladi; aniq reja 5-bosqichda).
 *
 * Meʼyor — SanQvaN 0102-25 (SEOJSQ qarori 04.08.2025, 22-son; Adliya 15.09.2025, №370; kuchga kirgan 16.12.2025; 2-band: 0331-16 kuchini yoʻqotgan), asl matndan:
 *  94 — «1 — 3 xonali kvartiralarning kamida bitta xonasiga va 4-5 xonali kvartiralarda kamida ikkita xonasiga quyosh nurining davomiy tushishi»;
 *  95 — «xona 22-martdan 22-sentabrgacha boʻlgan davrda 2 h (soat) davomida ... uzluksiz quyosh nuri taʼsiri ostida»; uy atrofidagi hududda 0,5 — 1 h;
 *       (eski 0331-16 8.5 dagi «uzlukli +0,5 soat» va «rekonstruksiyada −0,5 soat» yangi normada YOʻQ — uzlukli rejim mos deb hisoblanmaydi);
 *  15 — «derazalarni ufqning gʻarbiy tomoniga 200 — 290° oraligʻida yoʻnaltirishga yoʻl qoʻyilmaydi» (istisnosiz);
 *       «Ikki xonali kvartirani bitta xonasi, uch xonali kvartirani ikkita xonasi ... janubiy, janubiy-sharqiy, sharqiy tomoniga» (1 va 4–5 xonali — aytilmagan).
 */
import { blankAt, blankEnds, blankOn } from './ends';
import type { XY } from './geo';
import { signedArea, obb2 } from './geo';
import type { Prism, SunStep } from './sun';
import { rulePlan, planVariants, applyEdit, finishPlan, xformPlan, type RulePlan, type PlanVariant, type GridSys, type SecOpts } from './sectionplan';
import { structGrid, systemOf, stepSet, type StructGrid } from './axes';
import { bLevels } from './levels';
import { fixLiftAdj } from './liftadj';
import { tierParts, type Tier } from './tiers';
import { facadeMods, gridLines, gridMods, MOD_W, type Module } from './facademods';
import { kesish, tomParts, tomQavatlar, type TomQavat } from './tomqavat';
import { stepPlan, stepRing, coreShare, editFits, faceCourt, round3, widenPlan, lowerPlan, type StepNote, type StepPlan } from './stepplan';
import { planFrame } from './planframe';
import { bkShakl } from './bkshakl';
import { bkRejasi } from './bkreja';

export { facadeMods, MOD_W, type Module } from './facademods';
export interface Apt { rooms: number; /** modullar indekslari */ mods: number[]; /** yashash xonalari modullari */ living: number[]; /** qator oxirida joy yetmay kichraytirilgan — miksdan tashqari */ forced?: boolean; /** rejadagi umumiy maydon, m² (yalpi × 0,85) */ area?: number }
/** plan — qavat rejasi (kommunikatsiya → kvartiralar), kvartiralar shundan olinadi */
export interface Layout { mods: Module[]; apts: Apt[]; plan?: RulePlan }

export const MIX_DEFAULT: [number, number, number, number] = [20, 40, 30, 10];
/** Kvartira oʻlchami: k xonali kvartiraga qoʻshimcha modullar (S — ixcham, M — oʻrtacha, L — keng) */
export type AptSize = 'S' | 'M' | 'L';
export const APT_SIZES: { id: AptSize; name: string; note: string }[] = [{ id: 'S', name: 'S', note: 'ixcham: 1x ≈ 36, 2x ≈ 52, 3x ≈ 70 m²' }, { id: 'M', name: 'M', note: 'oʻrtacha: 1x ≈ 42, 2x ≈ 60, 3x ≈ 80 m²' }, { id: 'L', name: 'L', note: 'keng: 1x ≈ 50, 2x ≈ 72, 3x ≈ 95 m²' }];
export const extraMods = (size: AptSize, rooms: number) => size === 'L' ? 1 : size === 'M' && rooms >= 3 ? 1 : 0;
/** Kvartira netto maydoni, m² — TAXMIN: modullar × 3,3 m × seksiya yarim chuqurligi × 0,8 (devorlar, umumiy joylar) */
export const aptArea = (mods: number, halfDepth: number) => mods * MOD_W * halfDepth * 0.8;

export const isWest = (a: number) => a >= 200 && a <= 290;
/** oshxonaga eng mos (yashash uchun eng yomon) deraza: gʻarb, keyin shimol */
export const badness = (a: number) => (isWest(a) ? 2 : 0) + Math.cos(a * Math.PI / 180);

/**
 * Seksiya rejasi. ring — mahalliy XY; blindAt(p) — nuqta qoʻshni binoning ichidami (berk devor).
 * Fasad ~3,3 m li modullarga (derazalar) boʻlinadi; kvartiralar QAVAT REJASIDAN olinadi (sectionplan.ts):
 * avval zina-lift yadrosi va koridor, keyin har kvartira koridorga eshik va fasadga deraza bilan.
 */
export function layoutSection(ring0: XY[], blindAt: (p: XY) => boolean, mix: number[] = MIX_DEFAULT, modW = MOD_W, size: AptSize = 'M', court: XY | null = null, walls: [XY, XY][] = [], gs?: GridSys, so?: SecOpts): Layout {
  const ring = signedArea(ring0) < 0 ? [...ring0].reverse() : ring0;
  const mods = facadeMods(ring, blindAt, modW);
  // reja generatori bir necha variant yasaydi (sekin) — natija kesh: kontur, berk modullar, aralashma, oʻlcham, hovli nuqtasi, qavat koʻrsatkichlari (06.12)
  const key = JSON.stringify([ring.map(p => [Math.round(p[0] * 1e3), Math.round(p[1] * 1e3)]), mods.map(m => m.blind ? 1 : 0).join(''), mix, modW, size, court && [Math.round(court[0] * 1e3), Math.round(court[1] * 1e3)], walls.map(w => w.map(p => [Math.round(p[0] * 10), Math.round(p[1] * 10)]))]);
  const key2 = (gs ? key + JSON.stringify(gs) : key) + (so ? JSON.stringify(so) : '') + pnKey();
  // 10.12: eng koʻp ishlatilgani oxirida (LRU) — avval birinchi kirgani oʻchirilardi (FIFO) va 183 binoli loyihada (2–3 oʻtish × 179 seksiya)
  // kerakli yozuvlar siqib chiqarilardi. Katta loyihada takroriy hisobdan asosan binoma-bino kesh (SEC_CACHE) saqlaydi; bu kesh — uning ostidagi qatlam
  let base = PLAN_CACHE.get(key2);
  if (base) { PLAN_CACHE.delete(key2); PLAN_CACHE.set(key2, base); }
  else { base = rulePlan(ring, mods, mix, size, court, walls, gs, so); PLAN_CACHE.set(key2, base); if (PLAN_CACHE.size > 400) PLAN_CACHE.delete(PLAN_CACHE.keys().next().value!); }
  return alignPlan(structuredClone(base), ring, mods, blindAt, modW, size, gs);
}
/** Generator rejasi yakuniy fasad modullari bilan */
function alignPlan(plan: RulePlan, ring: XY[], mods: Module[], blindAt: (p: XY) => boolean, modW: number, size: AptSize, gs?: GridSys): Layout {
  // 08.12 (egasi): qanotlar zanjiri generatori bino uchini uzaytirgan boʻlsa — fasad modullari va reja uzaytirilgan kontur boʻyicha
  if (plan.extRing) ring = signedArea(plan.extRing) < 0 ? [...plan.extRing].reverse() : plan.extRing;
  // 05.11 (egasi: «devorlar oynaga borib urilyapti»): toʻr birinchi — fasad modullari konstruktiv oʻqlar oraligʻiga moslanadi:
  // har oraliqda bitta deraza (oʻrtada), karkasda — yarim oraliqlarda; kvartira va xona devorlari modul chegarasida (= oʻqda) — derazaga tegmaydi
  // minora (nuqtali) rejasi — kvartiralar fasadga tik kesilgan: koʻndalang devorlar (bir uchi fasadda) oʻq boʻladi
  if (gs && !plan.axisLines?.length) { const wl = wallLines(plan, ring); if (wl.length) plan.axisLines = wl; }
  if (plan.axisLines?.length) {
    const m2 = facadeMods(ring, blindAt, modW, plan.axisLines, gs ? stepSet(gs.system, gs.seismic) : undefined);
    finishPlan(plan, m2, size, true);
    return { mods: m2, apts: aptsOf(plan, m2), plan };
  }
  return { mods, apts: aptsOf(plan, mods), plan };
}
/** Kvartira chegaralaridagi koʻndalang devorlar: bir uchi fasadda (konturda), fasadga tik — konstruktiv oʻq chizigʻi sifatida */
function wallLines(plan: RulePlan, ring: XY[]): [XY, XY][] {
  const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };
  const onEdge = (p: XY): number => { for (let i = 0; i < ring.length; i++) if (segD(p, ring[i], ring[(i + 1) % ring.length]) < 0.15) return i; return -1; };
  const out: [XY, XY][] = [];
  for (const a of plan.apts) for (let k = 0; k < a.ring.length; k++) {
    const p = a.ring[k], q = a.ring[(k + 1) % a.ring.length], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); if (L < 1) continue;
    const ep = onEdge(p), eq = onEdge(q); if ((ep < 0) === (eq < 0)) continue;   // bitta uchi fasadda
    const e = ep >= 0 ? ep : eq, A = ring[e], B = ring[(e + 1) % ring.length], ex = B[0] - A[0], ey = B[1] - A[1], el = Math.hypot(ex, ey) || 1;
    if (Math.abs((dx * ex + dy * ey) / (L * el)) > 0.1) continue;   // fasadga tik emas
    if (!out.some(([u, v]) => Math.hypot(u[0] - p[0], u[1] - p[1]) + Math.hypot(v[0] - q[0], v[1] - q[1]) < 0.3 || Math.hypot(u[0] - q[0], u[1] - q[1]) + Math.hypot(v[0] - p[0], v[1] - p[1]) < 0.3)) out.push([p, q]);
  }
  return out;
}
const PLAN_CACHE = new Map<string, RulePlan>();
/** Rejadagi kvartiralar → insolyatsiya va hisob uchun roʻyxat (yashash xonalari — eng yaxshi yoʻnalishdagi derazalar) */
export function aptsOf(plan: RulePlan, mods: Module[]): Apt[] {
  return plan.apts.map(a => ({ rooms: a.rooms, mods: a.mods, living: [...a.mods].sort((x, y) => badness(mods[x].az) - badness(mods[y].az)).slice(0, a.rooms), area: a.net ?? a.area * 0.85 }));
}


/* ---------------- deraza insolyatsiyasi ---------------- */
const RAD = Math.PI / 180;

function rayEnter(p: XY, d: XY, r: XY[]): number {
  let best = Infinity, inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[j], b = r[i];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    const ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-12) continue;
    const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, s = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den;
    if (t >= 0 && s >= 0 && s <= 1 && t < best) best = t;
  }
  return inside ? 0 : best;
}

/**
 * Har deraza uchun: eng uzun uzluksiz quyoshli davr va jami (soat). Quyosh fasad oldida boʻlishi shart
 * (normal bilan burchak < 90°). steps — teng qadamli, vaqt tartibida.
 */
export function windowSun(pts: XY[], z: number[], nAz: number[], prisms: Prism[], steps: SunStep[], maxDist = 500): { run: Float32Array; total: Float32Array } {
  const C = 20, grid = new Map<string, number[]>();
  let maxTop = 0;
  prisms.forEach((pr, k) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; maxTop = Math.max(maxTop, pr.top);
    for (const p of pr.ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(y0 / C); j <= Math.floor(y1 / C); j++) { const key = `${i},${j}`; (grid.get(key) || grid.set(key, []).get(key)!).push(k); }
  });
  const N = pts.length, run = new Float32Array(N), total = new Float32Array(N), cur = new Float32Array(N), stamp = new Int32Array(prisms.length).fill(-1);
  let tick = 0;
  for (const st of steps) {
    const tanA = Math.tan(st.alt * RAD), d: XY = [Math.sin(st.az * RAD), Math.cos(st.az * RAD)];
    for (let n = 0; n < N; n++) {
      let lit = Math.cos((st.az - nAz[n]) * RAD) > 0;
      const p = pts[n], zp = z[n]; tick++;
      for (let s = 0; s <= maxDist && lit; s += C * 0.7) {
        if (s * tanA > maxTop - zp) break;
        const qx = p[0] + d[0] * s, qy = p[1] + d[1] * s;
        for (let di = -1; di <= 1 && lit; di++) for (let dj = -1; dj <= 1 && lit; dj++) {
          const ids = grid.get(`${Math.floor(qx / C) + di},${Math.floor(qy / C) + dj}`); if (!ids) continue;
          for (const k of ids) {
            if (stamp[k] === tick) continue; stamp[k] = tick;
            const pr = prisms[k], dh = pr.top - zp; if (dh <= 0) continue;
            const t = rayEnter(p, d, pr.ring);
            if (t < Infinity && t > 0.01 && t * tanA < dh) { lit = false; break; }
          }
        }
      }
      if (lit) { total[n] += st.dt; cur[n] += st.dt; if (cur[n] > run[n]) run[n] = cur[n]; } else cur[n] = 0;
    }
  }
  return { run, total };
}

/* ---------------- baholash ---------------- */
/**
 * 19.12 — Ukraina: ДБН В.2.2-15:2019, 10.2 (1–3 xonali — 1 xona, 4–5 — 2, 6+ — 3) va ДБН Б.2.2-12:2019, 14.9.2. Soat raqami — 2,5 (22 mart – 22 sentabr):
 * ДСП 173-96 ning avvalgi tahriridan, 2026 tahririda raqam yoʻq — TEKSHIRILMAGAN, interfeysda shunday yoziladi. Gʻarb / janub-sharq yoʻnalishi talabi DBN da yoʻq.
 */
export const UA_INSOL = 2.5;
export interface InsolNorm { /** yoʻnalish talablari (15-band) tekshirilmaydi — DBN */ ua?: boolean; /** uzluksiz talab, soat (95-band: 2,0) */ need: number }
/** 95-band: faqat uzluksiz davr hisoblanadi (eski 0331-16 8.5 «uzlukli +0,5» — bekor; egasi qarori 30.10: tugma olib tashlandi) */
export const roomOk = (run: number, _total: number, n: InsolNorm) => run >= n.need - 1e-6;
/** 94-band: kamida nechta xona (1–3 xonali — 1, 4–5 xonali — 2) */
export const roomsNeeded = (k: number, ua = false) => (ua && k >= 6 ? 3 : k >= 4 ? 2 : 1);
/** 15-band: gʻarbga (200–290°) qaragan yashash xonasi — yoʻl qoʻyilmaydi (istisnosiz; eski 9.2 istisnolari bekor) */
export const westAllowed = (_k: number) => 0;
/** 15-band, 2-xatboshi: janub / janubi-sharq / sharq — sektorlar ±22,5°: 67,5° ≤ az < 200° (200° dan — gʻarb taqiqi) */
export const isSE = (a: number) => a >= 67.5 && a < 200;
/** 15-band: janub/janubi-sharq/sharqqa qarashi shart boʻlgan xonalar soni (2 xonali — 1, 3 xonali — 2; 1 va 4–5 xonali — meʼyorda aytilmagan → 0) */
export const seNeeded = (k: number) => (k === 2 ? 1 : k === 3 ? 2 : 0);

/* ---------------- loyiha boʻyicha ---------------- */
import type { PlanEdit, Project } from './doc';

/** Kvartiralar jamlanmasi: turlari boʻyicha soni, oʻrtacha maydoni, miksdan tashqari */
export function aptSummary(plans: SecPlan[]): { total: number; forced: number; byK: { k: number; n: number; share: number; area: number }[] } {
  const byK = new Map<number, { n: number; area: number }>(); let total = 0, forced = 0;
  for (const pl of plans.flatMap(floorParts)) { const nf = pl.f1 - pl.f0; for (const a of pl.layout.apts) { total += nf; if (a.forced) forced += nf; const e = byK.get(a.rooms) ?? { n: 0, area: 0 }; e.n += nf; e.area += (a.area ?? aptArea(a.mods.length, pl.halfDepth)) * nf; byK.set(a.rooms, e); } }
  return { total, forced, byK: [1, 2, 3, 4].map(k => { const e = byK.get(k); return { k, n: e?.n ?? 0, share: total && e ? e.n / total : 0, area: e && e.n ? e.area / e.n : 0 }; }) };
}
import { frame } from './geo';
import { projNorm } from './projnorm';
import { pnKey, pnStar, pnUA, withPN } from './plannorm';
import { inZone, NOTE_9S } from './seiszona';
import { UA_HOUSEHOLD } from './uanum';
import { useDef } from './uses';

export interface SecPlan { /** 24.12: 9* ball zonasi — toʻr tekshiruvi (T4c, T7) 3.1-jadvalning 9* ustunidan; tekshiruv oqimi hujjatni koʻrmaydi */ z9?: true; /** 23.12: terr — terrasa emas, tom ostidagi past joy */ terrPast?: true; /** 19.12: DBN toʻplami (boshqalarida maydon yoʻq) */ ns?: 'UA'; bid: string; ring: XY[]; layout: Layout; /** 05.11: konstruktiv toʻr (seysmik boʻlmalar, oʻqlar) — barcha qavatlar uchun bitta */ grid?: StructGrid; /** qoʻlda tahrir: qoʻllandi yoki bino oʻzgargani uchun eskirdi; binokor — reja Binokorda oʻzgartirilgan (core/bkreja.ts) */ edited?: 'ok' | 'eskirgan' | 'binokor'; /** tahrirdan oldingi (generatsiya qilingan) reja */ genPlan?: RulePlan; /** turar joy qavatlari [f0, f1) — bino pastidan */ f0: number; f1: number; z0: number; /** seksiya yarim chuqurligi, m (kvartira maydoni taxmini uchun) */ halfDepth: number; /** hovli markazi (variantlar uchun); pogʻonali binoda yadro tomoni almashgan boʻlsa — oʻsha tomondagi nuqta */ court?: XY | null; /** pogʻona qavati (atFloor beradi) — yerdan kirish talabi tekshirilmaydi */ pog?: true; /** eng pastki turar qavat (yoki atFloor bergan pogʻona qavati) atrofidagi terrasa — pastdagi qavat konturi */ terr?: XY[]; /** 22.12: pogʻonali bino — yuqori qavatlarning oʻz rejalari (core/stepplan.ts); layout — f1 gacha emas, birinchi pogʻonagacha amal qiladi (atFloor, floorParts) */ up?: UpPlan[]; /** 22.12: konturi asosiy rejanikidan boshqa noturar qavatlar (keng savdo qavati, konsol ostidagi 1-qavat) — kvartirasi yoʻq, faqat chizma uchun */ pod?: { f0: number; f1: number; ring: XY[]; layout: Layout }[] }
export interface UpPlan { f0: number; f1: number; ring: XY[]; layout: Layout; grid?: StructGrid; halfDepth: number; note: StepNote; /** pastki pogʻona tomi — terrasa (tom ichidagi qavatda yoʻq) */ terr?: XY[]; /** 23.12: tom ichidagi qavat — shifti past, kvartiraga kirmaydigan joy (core/tomqavat) */ past?: { parts: XY[][]; m2: number; /** tom ostidagi toʻliq kontur */ full: XY[] } }
/** Qavat oraliqlari boʻyicha rejalar: pogʻonasiz binoda — bitta (oʻzi). Kvartira sanogʻi, insolyatsiya va shaxmatka shundan yuradi */
export function floorParts(pl: SecPlan): SecPlan[] {
  if (!pl.up?.length) return [pl];
  const { up, pod: _p, terr: _t, ...lo } = pl;
  return [...(up[0].f0 > pl.f0 ? [{ ...lo, f1: up[0].f0 }] : []), ...up.map(u => ({ ...lo, ring: u.ring, layout: u.layout, grid: u.grid, halfDepth: u.halfDepth, f0: u.f0, f1: u.f1 }))];
}
/** f-qavat (1 dan) rejasi: f0/f1 — butun binoniki (1-qavat, noturar qavat turi oʻzgarmaydi) */
export function atFloor(pl: SecPlan, f: number): SecPlan {
  const p = pl.pod?.find(x => f > x.f0 && f <= x.f1), u = p ? undefined : pl.up?.find(x => f > x.f0 && f <= x.f1); if (!p && !u) return pl;
  const { up: _u, pod: _p, terr: _t, genPlan: _g, edited: _e, ...lo } = pl; if (p) return { ...lo, ring: p.ring, layout: p.layout };
  return { ...lo, ring: u!.ring, layout: u!.layout, grid: u!.grid, halfDepth: u!.halfDepth, pog: true, ...(f === u!.f0 + 1 && u!.terr ? { terr: u!.terr } : {}), ...(u!.past ? { terr: u!.past.full, terrPast: true as const } : {}) };
}
/** tipik qavat raqami: birinchi turar qavat, lekin 1-qavat emas */
export const typicalFloor = (pl: SecPlan): number => Math.min(pl.f1, Math.max(2, pl.f0 + 1));

/** Reja koʻzgusi — yadro qarama-qarshi tomonga oʻtadi (k: 0 — boʻylama, 1 — koʻndalang oʻqqa nisbatan); kontur koʻzguda oʻzgarsa null. Chaqiruvchi finishPlan ni oʻzi yurgizadi */
export function mirrorPlan(pl: RulePlan, r0: XY[], k: 0 | 1): RulePlan | null {
  const { U } = obb2(r0), W: XY = k ? [-U[1], U[0]] : U, mid = (a: number[]) => (Math.min(...a) + Math.max(...a)) / 2, cu = mid(r0.map(p => p[0] * U[0] + p[1] * U[1])), cv = mid(r0.map(p => -p[0] * U[1] + p[1] * U[0])), mx = U[0] * cu - U[1] * cv, my = U[1] * cu + U[0] * cv;
  const f = (p: XY): XY => { const dx = p[0] - mx, dy = p[1] - my, t = dx * W[0] + dy * W[1]; return [mx + 2 * t * W[0] - dx, my + 2 * t * W[1] - dy]; };
  return r0.every(p => { const q = f(p); return r0.some(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < 0.15); }) ? xformPlan(pl, f, '', true) : null;
}
/** Pogʻonali bino: reja variantlaridan faqat joriy yadroga mosi qoladi (kerak boʻlsa koʻzgusi) — yadrosi boshqa joydagisi yuqori qavatlarni kvartirasiz qoldiradi */
export function fitVariants(pl: SecPlan, vs: PlanVariant[], size: 'S' | 'M' | 'L'): PlanVariant[] {
  const P = pl.layout.plan; if (!(pl.up?.length || pl.pod?.length) || !P) return vs; const ok = (q: RulePlan) => editFits(P, [...q.apts, ...q.rooms].map(a => a.ring));
  return vs.flatMap(v => { if (ok(v.plan)) return [v];
    for (const k of [0, 1] as const) { const m = mirrorPlan(v.plan, pl.ring, k); if (!m || !ok(m)) continue; finishPlan(m, pl.layout.mods, size, true); if (m.apts.every(a => a.mods.length)) return [{ ...v, plan: m }]; }
    return []; });
}

const SKIP = new Set(['stilobat', 'uy', 'taunhaus']);

/** Tahrir kaliti: oyoq izi, kvartira miksi va oʻlchami — shulardan biri oʻzgarsa saqlangan tahrir eskiradi */
export function planKey(doc: { settings: Pick<Project['settings'], 'aptMix' | 'aptSize'> }, b: { footprint: [number, number][]; nonRes?: number; tiers?: Tier[] }): string {
  // 22.12: turar qavatlar konturi oyoq izidan boshqa boʻlsa (keng savdo qavati ustidagi minora, konsol) — tahrir shu konturga tegishli
  const low = (b.tiers ?? []).filter(t => t.from >= 2 && t.from <= (b.nonRes ?? 0) + 1 && t.inset !== 0);
  const s = JSON.stringify([b.footprint.map(p => [Math.round(p[0] * 1e6), Math.round(p[1] * 1e6)]), doc.settings.aptMix, doc.settings.aptSize ?? 'M', ...(low.length ? [low] : [])]);
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
/** 02.11 (egasi: «sahna, Chizmadon va Varaqlar juda ogʻir»): reja hujjat oʻzgarmaguncha qayta hisoblanmaydi — panel, albom, varaqlar
 * har chizishda chaqiradi. Hujjat oʻzgarmas (har oʻzgarishda yangi obyekt): binolar, joylashuv va sozlamalar boʻyicha kesh */
let aptMemo: { k: unknown[]; v: SecPlan[] } | null = null;
export function planApartments(doc: Project): SecPlan[] {
  const k = [doc.buildings, doc.origin, doc.settings, doc.nbrs];
  if (aptMemo && aptMemo.k.every((x, i) => x === k[i])) return aptMemo.v;
  const v = planApartmentsRaw(doc); aptMemo = { k, v }; return v;
}
/** Bitta binoning rejasi: hamma seksiyaning hisobi tayyor boʻlsa — oʻshandan, aks holda faqat shu binoniki hisoblanadi (butun loyihani asosiy oqimda kutish 10 s gacha) */
export function binoRejasi(doc: Project, bid: string): SecPlan | null {
  const mix = doc.settings.aptMix; if (!missingSecs(doc, mix).length) return planApartments(doc).find(p => p.bid === bid) ?? null;
  return inDoc(doc, () => { const { all, planOne, keyOf } = planCtx(doc, mix), i = all.findIndex(x => x.b.id === bid); return i >= 0 && keyOf(i) != null ? planOne(all[i]) : null; });
}
/** Turar joy seksiyalari rejasi (uylar, taunhauslar va stilobat — kvartirali emas) */
function planApartmentsRaw(doc: Project): SecPlan[] { const g = planSteps(doc); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
/** 10.12 (sovuq hisob parallel): xuddi shu hisob, lekin har oʻtishdan oldin `warm(miks)` kutiladi — hisob workeri shu paytda keshda yoʻq seksiyalarni
 *  yordamchi oqimlarga boʻlib beradi (missingSecs → planSecs → seedSecPlans), soʻng oʻtish keshdan yigʻiladi. Qadamlar ketma-ketligi bitta
 *  (planSteps) — natija sinxron hisob bilan aynan bir xil. Natija planApartments keshiga yoziladi (derive qayta hisoblamaydi) */
export async function planApartmentsAsync(doc: Project, warm: (mix: number[]) => Promise<void>): Promise<SecPlan[]> {
  const g = planSteps(doc); let r = g.next();
  while (!r.done) { await warm(r.value); r = g.next(); }
  aptMemo = { k: [doc.buildings, doc.origin, doc.settings, doc.nbrs], v: r.value }; return r.value;
}
/** hisob qadamlari: har `planWithMix` oldidan oʻsha oʻtish miksi tashqariga beriladi */
function* planSteps(doc: Project): Generator<number[], SecPlan[], void> {
  // 04.11 (Murad Buildings sinovi, 7-band: maqsad 20/40/30/10, natija 37/34/21/8): har seksiya oʻz miksiga yaqinlashtiriladi, lekin
  // burchak va kalta seksiyalar kichik kvartiralarga moyil — loyiha boʻyicha jami miks maqsaddan > 5 punkt farq qilsa, seksiyalarga
  // beriladigan miks teskari tomonga tuzatilib (×0,4…×2,5) qayta rejalanadi; jami farqi kichigi olinadi
  const want = doc.settings.aptMix, sw = want.reduce((a, b) => a + b, 0) || 1, W = want.map(x => x / sw);
  const dev = (pl: SecPlan[]) => { const sm = aptSummary(pl); return sm.total ? sm.byK.reduce((t, e, i) => t + Math.abs(e.share - (W[i] ?? 0)), 0) / 2 : 0; };
  yield want;
  let best = planWithMix(doc, want), bd = dev(best);
  let mix: number[] = want;
  for (let it = 0; it < 2 && bd > 0.05; it++) {
    // 10.12 (egasi qarori kutilmoqda — etalon-mu raqamlarini siljitadi): tuzatish koʻpaytuvchisi mixStep qadamiga yaxlitlanadi (0,05 → ×0,95, ×1,00,
    // ×1,05 …). Aks holda koʻpaytuvchi amaldagi ulushlarga uzluksiz bogʻliq: bitta binoda qavat ±1 ham miksni siljitadi va BARCHA seksiyalar yangi
    // miks bilan qayta rejalanadi (183 binoda ~9 s), garchi natija deyarli oʻzgarmasa ham. Yaxlitlangan koʻpaytuvchi kichik oʻzgarishda oʻsha-oʻsha
    // qoladi — qolgan binolar rejasi keshdan olinadi. Natija hujjatning oʻzidangina kelib chiqadi (tahrirlar tarixiga bogʻliq emas)
    const st = aptCache.mixStep, real = aptSummary(best).byK.map(e => e.share);
    const mul = (f: number) => st > 0 ? Math.round(f / st) * st : f;
    mix = mix.map((m, i) => W[i] > 0 ? m * mul(Math.min(2.5, Math.max(0.4, W[i] / Math.max(0.03, real[i] ?? 0)))) : 0);
    yield mix;
    const p = planWithMix(doc, mix), d = dev(p); if (d < bd - 0.005) { best = p; bd = d; } else break;
  }
  return best;
}
/** bitta oʻtish muhiti: binolar roʻyxati, bitta bino rejasi (planOne) va uning kesh kaliti (keyOf) — planWithMix va parallel hisob (planSecs) uchun bitta */
function planCtx(doc: PlanDoc, mix: number[]) {
  const fr = frame(doc.origin), S: PlanS = doc.settings;
  const all = doc.buildings.filter(b => !SKIP.has(b.gen?.kind ?? '')).map(b => {
    const r = b.footprint.map(fr.toLocal); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    // 23.12 (egasi): tom ichidagi qavat — shifti yetarli baland joygacha
    const tq: TomQavat[] = useDef(b.use).res > 0 ? tomQavatlar(doc, b, tierParts(r, b.floors, b.tiers)) : [];
    return { b, r, tq, bb: [x0, y0, x1, y1], out: (b.tiers ?? []).reduce((t, q) => t + Math.max(0, -q.inset), 0) };
  });
  const inside = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  // hovli tomoni: uchastka (yoki barcha binolar) markazi — yadro va kirish shu tomonda
  const site = doc.site?.rings[0]?.map(fr.toLocal);
  const pts = site && site.length >= 3 ? site : all.flatMap(x => x.r);
  const court: XY | null = pts.length ? [pts.reduce((t, p) => t + p[0], 0) / pts.length, pts.reduce((t, p) => t + p[1], 0) / pts.length] : null;
  // 10.12: bitta bino rejasi — faqat PlanB / PlanS maydonlari, qoʻshnilar (berk devor), miks va hovli nuqtasidan. Shu maydonlar secKey ga kiradi:
  // bu yerda boshqa maydon oʻqilsa — tur xatosi (PlanB, PlanS ni va secKey ni birga kengaytiring)
  /** kirish maʼlumoti (kontur, berk devorlar, choklar, qavat koʻrsatkichlari) — asosiy reja va «Variantlar» uchun bitta */
  const inputOf = (s: typeof all[number]) => {
    const b: PlanB = s.b;
    const z0 = b.z0 ?? 0, top = z0 + b.floors;
    // 22.12: turar qavatlar oyoq izida emas (keng savdo qavati ustidagi minora, 2-qavatdan konsol) — asosiy reja eng pastki turar qavat konturidan
    const { parts, steps, r0 } = lowRing(b, s.r, s.tq), others = parts.filter(t => t.ring !== r0);
    // 22.12: roʻparasidagi torets yaqin — shu torets oynasiz (core/ends.ts); pogʻona konturida — joylashuvi boʻyicha oʻsha tomondagi devor
    const ends = blankEnds(doc, b.id), blankOf = (ring: XY[]) => blankAt(ring, ends.length ? ring.map((_, k) => k).filter(blankOn(s.r, ends, ring)) : []), blank = blankOf(r0);
    // berk devor: qoʻshni seksiya shu sathda tegib tursa
    const blindAt = (p: XY) => all.some(o => o !== s && p[0] >= o.bb[0] && p[0] <= o.bb[2] && p[1] >= o.bb[1] && p[1] <= o.bb[3] && (o.b.z0 ?? 0) < top && (o.b.z0 ?? 0) + o.b.floors > z0 + b.nonRes && inside(p, o.r)) || blank(p);
    // 05.11: antiseysmik choklar avval (konstruktiv toʻr, QMQ 3.1.3) — reja seksiyalari chok chizigʻiga moslanadi, chok xonadan oʻtmaydi (3.1.4)
    const gOpts = { sys: S.construct ?? 'monolit', seismic: S.seismic ?? 8, H: bLevels(S, b).top, floors: b.floors } as const;
    const joints = structGrid(r0, null, gOpts).joints;
    const gs: GridSys = { system: systemOf(gOpts.sys), seismic: gOpts.seismic };
    return { z0, parts, steps, r0, others, ends, blankOf, blindAt, gOpts, gs, joints, so: secOpts(S, b, r0) };
  };
  const planOne = (s: typeof all[number], b: PlanB = s.b): SecPlan | null => {
    const { z0, parts, steps, r0, others, ends, blankOf, blindAt, gOpts, gs, joints, so } = inputOf(s), topZ = so.topZ!;
    // 24.12: qavat rejasi Binokorda oʻzgartirilgan boʻlsa — oʻsha reja (Master rejada keyin qoʻlda tahrirlangan boʻlsa — tahriri ustun)
    const bkR = b.bk?.j && Math.abs(Math.abs(signedArea(r0)) - Math.abs(signedArea(s.r))) < 0.5 && !(b.planEdit && b.planEdit.key === planKey({ settings: S }, b)) ? bkShakl(b, s.r) : null, bkP = bkR ? bkRejasi(bkR.R, r0, b.bk!.j!, so) : null;
    const size = S.aptSize ?? 'M', lay = (c: XY | null) => layoutSection(r0, blindAt, mix, MOD_W, size, c, joints, gs, so);
    // 22.12: pogʻonali binoda yadro torayuvchi tomonda turmasin — yuqori qavat konturiga sigʻadigan tomon tanlanadi (hovli tomoni sigʻsa — oʻsha)
    const mods0 = (plan: RulePlan) => { const R = plan.extRing ?? r0; return facadeMods(signedArea(R) < 0 ? [...R].reverse() : R, blindAt, MOD_W, plan.axisLines, stepSet(gs.system, gs.seismic)); };
    let layout: Layout = bkP ? { mods: mods0(bkP.core), apts: [], plan: bkP.core } : lay(court), side = court;
    // qoʻlda tahrir — qaysi variant ustida chizilgan boʻlsa, oʻsha (aks holda kvartiralar zina va yoʻlak ustiga tushadi); pogʻona keyin oʻzgarsa ham
    let ed = b.planEdit && b.planEdit.key === planKey({ settings: S }, b) ? [...b.planEdit.apts, ...b.planEdit.rooms].map(q => q.ring.map(fr.toLocal)) : null;
    const choose = (): void => {
      if (!(ed || others.length) || !layout.plan) return;
      const top = others.map(t => t.ring), sc = (L: Layout): number => !L.plan ? 0 : ed ? (editFits(L.plan, ed) ? 1 : 0) : top.reduce((t, r) => t + coreShare(L.plan!, r), 0) / top.length;
      const L0 = layout; let bs = sc(layout);
      if (bs < 0.97) { const { U, L } = obb2(r0), cx = r0.reduce((t, p) => t + p[0], 0) / r0.length, cy = r0.reduce((t, p) => t + p[1], 0) / r0.length;
        for (const [x, y] of [[-U[1], U[0]], [U[1], -U[0]]]) { const c: XY = [cx + x * L * 3, cy + y * L * 3], l2 = lay(c), v = sc(l2); if (v > bs + 0.02) { bs = v; layout = l2; side = c; } }
        // generator tomonni oʻzi tanlagan boʻlsa — reja koʻzgusi (kontur koʻzguda oʻzgarmaydigan seksiyada): boʻylama va koʻndalang oʻqqa nisbatan
        for (const k of [0, 1] as const) {
          const l1 = lay(court), pl2 = l1.plan ? mirrorPlan(l1.plan, r0, k) : null; if (!pl2) continue;
          const m2 = facadeMods(pl2.extRing ?? (signedArea(r0) < 0 ? [...r0].reverse() : r0), blindAt, MOD_W, pl2.axisLines, stepSet(systemOf(gOpts.sys), gOpts.seismic)); finishPlan(pl2, m2, size, true);
          const l2: Layout = { mods: m2, apts: aptsOf(pl2, m2), plan: pl2 }, v = pl2.apts.every(a => a.mods.length) ? sc(l2) : 0; if (v > bs + 0.02) { bs = v; layout = l2; side = court; }
        } }
      if (layout !== L0 && layout.plan) faceCourt(layout.plan, court);
    };
    // 23.12: tahrir oʻz zina-lifti bilan saqlangan boʻlsa (planEditOf) — oʻsha yadro: generator boshqa joy tanlasa ham kvartiralar zina-lift ustiga tushmaydi
    const gen0 = layout.plan, core = ed ? b.planEdit!.core : undefined, own = core && core.k === coreKey(S, so);
    if (own) {
      const from = frame(core.o), moved = core.o[0] !== doc.origin[0] || core.o[1] !== doc.origin[1];   // uchastka kengayib, loyiha markazi koʻchgan
      const plan = { ...(moved ? xformPlan(core.plan, p => fr.toLocal(from.toGeo(p))) : structuredClone(core.plan)), apts: [], rooms: [] } as unknown as RulePlan;
      layout = { mods: mods0(plan), apts: [], plan };
    } else if (!bkP) {
      choose();
      // yadro boshqa joyda (qavat soni, qoʻshni yoki reja qoidasi oʻzgargan) — tahrir qoʻllanmaydi, generator rejasi olinadi
      if (ed && !(layout.plan && editFits(layout.plan, ed))) { ed = null; layout = lay(court); side = court; choose(); }
    }
    // 23.12 (egasi: «bitta seksiyada ikkita kvartira boʻlishi oʻzini oqlamaydi, bitta shaftada kamida ikkita lift»): 12 × 12 m li minoraga kvartira joylanmaydi
    if (!ed && !bkP && fewFlats(layout)) return null;
    // qoʻlda tahrir: kalit mos boʻlsa — tahrirlangan reja
    let edited: SecPlan['edited'], genPlan: RulePlan | undefined;
    if (bkP) { layout.plan = applyEdit(bkP.core, bkP.edit, layout.mods, size); layout.apts = aptsOf(layout.plan, layout.mods); edited = 'binokor'; }
    else if (b.planEdit) {
      if (ed && layout.plan) {
        genPlan = own ? gen0 : layout.plan;
        layout.plan = applyEdit(layout.plan, { apts: b.planEdit.apts.map(a => ({ ring: a.ring.map(fr.toLocal), rooms: a.rooms, ...(a.inner ? { inner: a.inner } : {}) })), rooms: b.planEdit.rooms.map(q => ({ ring: q.ring.map(fr.toLocal), kind: q.kind })) }, layout.mods, size);
        layout.apts = aptsOf(layout.plan, layout.mods); edited = 'ok';
      } else edited = 'eskirgan';
    }
    // 04.11 (egasi): 1 xonalilar — studiya formati (loyiha sozlamasi); kvartiraning oʻz tanlovi (inner.studio) ustun
    if (S.studio1 && layout.plan) for (const a of layout.plan.apts) if ((a.rooms || 1) <= 1 && a.inner?.studio == null) a.inner = { ...(a.inner ?? {}), studio: true };
    // 05.11: ShNQ 2.08.01-24, 230-band — liftga tutash yashash xonasi boʻlsa ichki rejaning ikkinchi varianti (qoʻlda tahrir qilinmagan rejada)
    if (layout.plan && edited !== 'ok' && edited !== 'binokor') fixLiftAdj(layout.plan, layout.mods);
    // 08.12: bino uchi uzaytirilgan boʻlsa (qanotlar zanjiri generatori) — seksiya rejasi, toʻr va chizma uzaytirilgan kontur boʻyicha
    const sr = layout.plan?.extRing ?? r0;
    const halfDepth = Math.max(4, Math.min(9, sectionDepth(sr, layout.mods) / 2));
    // 05.11: konstruktiv toʻr — hujjat sozlamalari (tizim, seysmiklik) va shu seksiya rejasidan (yadro, kvartira devorlari — langarlar)
    const grid = layout.plan ? structGrid(sr, layout.plan, gOpts) : undefined;
    if (grid && pnStar() && gOpts.seismic >= 9) grid.notes.push(NOTE_9S);   // tekshiruv kesh kaliti ham shu bilan 9 balli toʻrdan farqlanadi
    // 05.11: fasad modullari toʻrning barcha oʻqlari (raqamli va harfli) fasadni kesgan joylarda boʻlinadi — deraza hech qachon oʻq ustida emas (T2)
    let gl: [XY, XY][] | undefined;
    if (grid && layout.plan && layout.plan.axisLines?.length) {
      gl = gridLines(grid);
      const m3 = gridMods(sr, blindAt, grid);
      if (m3.length) { layout.mods = m3; finishPlan(layout.plan, m3, size, true); layout.apts = aptsOf(layout.plan, m3); }
    }
    // 22.12 (egasi): har pogʻona — oʻz konturiga moslangan reja (yadro va yuk koʻtaruvchi devorlar joyida)
    let up: UpPlan[] | undefined, pod: SecPlan['pod'];
    if (others.length && layout.plan) {
      // hisob — bino oʻqlariga parallel koordinatalarda (F), natija asl joyiga qaytariladi
      const P0 = layout.plan, F = planFrame(sr, [sr, r0, ...parts.map(t => t.ring), ...P0.apts.map(a => a.ring), ...P0.rooms.map(q => q.ring), ...P0.mop, ...P0.stairs, ...P0.lifts, ...P0.rest, ...(P0.axisLines ?? [])]);
      const to = (r: XY[]) => r.map(F.to), back = (r: XY[]) => r.map(F.back), S0 = to(sr), R0 = r0 === sr ? S0 : to(r0);
      // fasad modullari yuqorida ham shu toʻr boʻyicha boʻlinadi — oʻzgarmagan kvartiraning derazalari qavatma-qavat bir joyda
      const axes = (gl ?? P0.axisLines)?.map(F.axis), main = round3({ ...xformPlan(P0, F.to), ...(axes ? { axisLines: axes.map(a => a.l) } : {}) });
      // xona boʻlinmalari pogʻona hisobiga kirmaydi (ular 5 sm toʻrda — bino joyiga bogʻliq)
      const lean: RulePlan = { ...main, apts: main.apts.map(a => ({ ...a, walls: [], wet: [] })) };
      /** chizmada derazalar asosiy qavatdagi oʻqlarning haqiqiy joyida */ const real = (ls?: [XY, XY][]) => ls?.map((l, k) => l.map(p => [p[0] + axes![k].d[0], p[1] + axes![k].d[1]]) as [XY, XY]);
      // berk devor: shu qavatlarda tegib turgan qoʻshni (qoʻshnining oʻz pogʻonalari bilan)
      const nbAt = (f0: number, f1: number): XY[][] => all.filter(o => o !== s && (o.b.z0 ?? 0) < z0 + f1 && (o.b.z0 ?? 0) + o.b.floors > z0 + f0).flatMap(o => tierParts(o.r, o.b.floors, o.b.tiers).filter(q => (o.b.z0 ?? 0) + q.f0 < z0 + f1 && (o.b.z0 ?? 0) + q.f1 > z0 + f0).map(q => q.ring));
      // fasad modullari ham shu koordinatalarda: chegaraviy oʻlchamda deraza soni bino joyiga yoki burilishiga bogʻliq boʻlib qolmasin
      const modsAt = (q: XY[], nb: XY[][], ax?: [XY, XY][]): Module[] => {
        const bl = blankOf(back(q)), lines = ax?.length ? ax : undefined; return facadeMods(q, p => { const w = F.back(p); return nb.some(n => inside(w, n)) || bl(w); }, MOD_W, lines, lines && stepSet(systemOf(gOpts.sys), gOpts.seismic));
      }, asl = (ms: Module[]): Module[] => ms.map(m => ({ ...m, a: F.back(m.a), b: F.back(m.b), p: F.back(m.p), az: (m.az - F.deg + 360) % 360 }));
      const rings = steps.map(t => stepRing(to(t.ring), R0, S0));
      up = steps.slice(1).map((t, i) => {
        const f0 = Math.max(t.f0, b.nonRes), f1 = t.f1, tom = s.tq.find(q => q.f0 === t.f0), nb = nbAt(f0, f1);
        // miks oʻtishlarida asosiy reja koʻpincha oʻzgarmaydi, kvartalda esa bir xil binolar koʻp — oʻsha pogʻona qayta hisoblanmaydi
        const key = hash2(JSON.stringify([lean, S0, rings[i + 1], to(s.r), ends, nb.filter(q => near(q, s.bb, NB + s.out)).map(to), gOpts.sys, gOpts.seismic, size, topZ]) + pnKey());
        let st = UP_CACHE.get(key);
        if (st) UP_CACHE.delete(key);
        else { const w = widenPlan(lean, S0, rings[i + 1]), ax = w.plan.axisLines; st = { ...stepPlan(w.plan, w.ring, rings[i + 1], r => modsAt(r, nb, ax), size, topZ, w.front, lean.apts), ax }; }   // konsol — reja avval tashqariga kengayadi
        UP_CACHE.set(key, st); if (UP_CACHE.size > 160) UP_CACHE.delete(UP_CACHE.keys().next().value!);
        const ring = back(st.ring), plan = xformPlan(st.plan, F.back), m0 = modsAt(st.ring, nb, real(st.ax)), mods = asl(m0.length === st.mods.length ? m0 : st.mods);
        if (S.studio1) for (const a of plan.apts) if ((a.rooms || 1) <= 1 && a.inner?.studio == null) a.inner = { ...(a.inner ?? {}), studio: true };
        fixLiftAdj(plan, mods);
        return { f0, f1, ring, layout: { mods, apts: aptsOf(plan, mods), plan }, ...(grid ? { grid } : {}), halfDepth: Math.max(2, Math.min(9, sectionDepth(ring, mods) / 2)), note: { ...st.note }, ...(tom ? { past: { parts: kesish(tom.past, sr), m2: tom.m2, full: kesish([tom.full], sr)[0] ?? tom.full } } : { terr: i ? back(rings[i]) : sr }) };
      });
      // konturi boshqa noturar qavatlar — asosiy rejaning yadrosi bilan, shu konturgacha
      pod = others.filter(t => t.f0 < b.nonRes).map(t => { const f1 = Math.min(t.f1, b.nonRes), w = lowerPlan(main, S0, stepRing(to(t.ring), R0, S0)); return { f0: t.f0, f1, ring: back(w.ring), layout: { mods: asl(modsAt(w.ring, nbAt(t.f0, f1), real(w.plan.axisLines))), apts: [], plan: xformPlan(w.plan, F.back) } }; });
    }
    const below = pod?.length ? pod[pod.length - 1].ring : null, terr = below && Math.abs(signedArea(below)) < 2.2 * Math.abs(signedArea(sr)) ? below : null;   // keng stilobat tomi chizmani maydalashtirmasin
    return layout.apts.length ? { ...(up?.length ? { up } : {}), ...(pod?.length ? { pod } : {}), ...(terr ? { terr } : {}), ...(pnUA() ? { ns: 'UA' as const } : {}), ...(pnStar() ? { z9: true as const } : {}), bid: b.id, ring: sr, layout, ...(grid ? { grid } : {}), f0: b.nonRes, f1: b.floors, z0, halfDepth, court: side, ...(edited ? { edited } : {}), ...(genPlan ? { genPlan } : {}) } : null;
  };
  // kalit: umumiy qism (joy, sozlamalar, miks, hovli nuqtasi) + binoning oʻzi + chegaraviy toʻrtburchagi NB m gacha yaqin qoʻshnilar
  // (berk devor namunasi fasaddan 0,8 m tashqarida olinadi — uzoqroq bino taʼsir qilmaydi; konsolli bino oyoq izidan chiqqanicha uzoqroqdan)
  const G = JSON.stringify([doc.origin, PLAN_S.map(k => S[k] ?? null), mix, court]) + pnKey();
  const nbSig = all.map(o => JSON.stringify([o.b.footprint, o.b.z0 ?? 0, o.b.floors, ...(o.b.tiers?.length ? [o.b.tiers] : [])]));
  /** seksiya kaliti; null — turar joy emas (rejalanmaydi) */
  const keyOf = (si: number): string | null => {
    const s = all[si], b: PlanB = s.b; if (useDef(b.use).res <= 0 || b.floors - b.nonRes < 1) return null;
    let key = G + '\u0001' + JSON.stringify([b.id, b.footprint, b.use, b.floors, b.nonRes, b.z0 ?? 0, b.gen?.kind ?? '', b.hall ?? null, b.gh ?? null, b.planEdit ?? null, blankEnds(doc, b.id), ...(b.bk ? [b.bk.y.q.map(q => [q[0], q[1]]), ...(b.bk.j ? [b.bk.j, b.bk.i, b.bk.dir, b.bk.L, b.bk.B, b.bk.x, b.bk.y0] : [])] : []), ...(b.tiers?.length ? [b.tiers] : []), ...(s.tq.length ? [s.tq.map(q => [q.f0, q.ring?.map(p => p.map(v => Math.round(v * 1000))) ?? 0])] : [])]);
    all.forEach((o, oi) => { const m = NB + s.out + o.out; if (oi !== si && o.bb[0] <= s.bb[2] + m && o.bb[2] >= s.bb[0] - m && o.bb[1] <= s.bb[3] + m && o.bb[3] >= s.bb[1] - m) key += '\u0001' + nbSig[oi]; });
    return hash2(key);
  };
  /** «Variantlar» (qavat albomi): asosiy reja bilan bir xil kirishdan, maqsad miks va oʻlcham boʻyicha; har biri saqlangandan keyingi koʻrinishda (oʻz derazalari, toʻri, pogʻonalari) */
  const variantsOf = (s: typeof all[number], pl: SecPlan, want: number[], size: AptSize, n: number): SecVariant[] => {
    const { r0, blindAt, gs, joints, so } = inputOf(s), ring = signedArea(r0) < 0 ? [...r0].reverse() : r0, mods = facadeMods(ring, blindAt, MOD_W);
    return fitVariants(pl, planVariants(ring, mods, want, size, pl.court ?? null, n, joints, gs, { ...so, mix: want }), size).flatMap(v => {
      const plan = alignPlan(structuredClone(v.plan), ring, mods, blindAt, MOD_W, size, gs).plan!, sec = planOne(s, { ...s.b, planEdit: planEditOf(doc, s.b, plan) });
      return sec?.edited === 'ok' ? [{ ...v, plan: sec.layout.plan!, sec: { ...sec, genPlan: pl.genPlan ?? pl.layout.plan! } }] : [];
    });
  };
  return { all, planOne, keyOf, variantsOf };
}
/** Liftli seksiyada qavatdagi eng kam kvartira (egasi, 23.12) */
export const MIN_FLATS = 3;
/** alohida turgan, liftli, bir seksiyali bino qavatida MIN_FLATS dan kam kvartira. Qator ichidagi seksiyaga (berk devori bor) taalluqli emas */
const fewFlats = ({ plan, mods }: Layout): boolean => !!plan && plan.lifts.length > 1 && plan.sections.length < 2 && plan.apts.length > 0 && plan.apts.length < MIN_FLATS && !mods.some(m => m.blind);
/** Qavati kvartiralarga kichiklik qilgan turar joy binolari: ularda reja yoʻq, panelda ogohlantirish chiqadi */
export function tooSmall(doc: Project): Project['buildings'] {
  const has = new Set(planApartments(doc).map(p => p.bid));
  return doc.buildings.filter(b => !has.has(b.id) && useDef(b.use).res > 0 && b.floors > b.nonRes && b.gen?.kind !== 'arka' && !SKIP.has(b.gen?.kind ?? ''));
}
/** eng pastki turar qavat konturi (22.12: keng savdo qavati ustidagi minora yoki konsolda oyoq izidan boshqa) */
function lowRing(b: PlanB, r: XY[], tq: TomQavat[] = []) {
  const parts = tomParts(b.tiers?.length || tq.length ? tierParts(r, b.floors, b.tiers) : [], tq), steps = parts.filter(t => t.f1 > b.nonRes);
  return { parts, steps, r0: steps.length ? steps[0].ring : r };
}
/** 06.12 (egasi, 4-talab): seksiya uzunligi va liftlar soni qavatdan — ShNQ 2.08.01-24 (222, 224, 228, 6-ilova; 173–175): binoning qavatlari,
 *  yuqori qavat polining sathi (yer sathidan), qavat balandligi, qavatdagi yashovchilar (hisob uchun: kvartiralar maydoni / 1 kishiga m²) */
function secOpts(S: PlanS, b: PlanB, r0: XY[]): SecOpts {
  const L = bLevels(S, b), floorH = b.floors > 1 ? (L.top - L.at(1)) / (b.floors - 1) : S.floorHeight;
  // popPerFloor yaxlitlanadi: maydonning oxirgi xonalari binoning joyiga bogʻliq, kesh kalitiga tushsa bir xil uylar qayta-qayta hisoblanadi
  return { mix: S.aptMix, floors: b.floors, topZ: L.at(b.floors - 1), floorH, popPerFloor: Math.round(Math.abs(signedArea(r0)) * (S.netToGross || 0.75) / (pnUA() ? Math.max(20, S.aptNet || 65) / UA_HOUSEHOLD : Math.max(10, S.m2PerPerson || 28)) * 1e4) / 1e4, lifts: 'ikki' };
}
/** saqlangan zina-lift yadrosi amal qiladigan shartlar: qavatlar, balandlik, yashovchilar, konstruktiv tizim, seysmiklik — lift soni, seksiya uzunligi va toʻr shulardan */
const coreKey = (S: PlanS, { mix: _m, popPerFloor: _p, ...so }: SecOpts): string => hash2(JSON.stringify([so, ...(['netToGross', 'm2PerPerson', 'aptNet', 'construct', 'seismic'] as const).map(k => S[k] ?? null)]) + pnKey());
/** Reja hisobi hujjat sharoitida: meʼyorlar toʻplami va 9* ball zonasi (24.12, core/seiszona) — yordamchi oqimlarda ham shu yerdan */
const inDoc = <T>(doc: PlanDoc, fn: () => T): T => inZone(doc, () => withPN(projNorm(doc), fn));
/** Qoʻlda tahrir yozuvi: kvartiralar, xonalar va ular chizilgan zina-lift yadrosi. Yadro mahalliy metrda (markazi bilan): lng/lat orqali oʻtgandagi nanometrlik farq
 *  toʻr oʻqini 15 sm ga surib yuborardi (60 m li T) */
export const planEditOf = (doc: PlanDoc, b: PlanB, pl: RulePlan): PlanEdit => inDoc(doc, () => {
  const fr = frame(doc.origin), { apts, rooms, ...core } = pl;
  return { key: planKey(doc, b), apts: apts.map(a => ({ ring: a.ring.map(fr.toGeo), rooms: a.rooms, ...(a.inner ? { inner: a.inner } : {}) })), rooms: rooms.map(q => ({ ring: q.ring.map(fr.toGeo), kind: q.kind })),
    core: { k: coreKey(doc.settings, secOpts(doc.settings, b, lowRing(b, b.footprint.map(fr.toLocal)).r0)), o: [doc.origin[0], doc.origin[1]], plan: structuredClone(core) as unknown as Record<string, unknown> } };
});
/** reja varianti: sec — butun seksiya shu variant bilan (derazalar, oʻqlar, yuqori pogʻonalar) */
export interface SecVariant extends PlanVariant { sec: SecPlan }
/** Seksiya reja variantlari — maqsad miksga (want) yaqinlari, n tagacha */
export const sectionVariants = (doc: PlanDoc, pl: SecPlan, want: number[], size: AptSize, n = 4): SecVariant[] => inDoc(doc, () => {
  const c = planCtx(doc, doc.settings.aptMix), s = c.all.find(x => x.b.id === pl.bid); return s ? c.variantsOf(s, pl, want, size, n) : [];
});
const planWithMix = (doc: PlanDoc, mix: number[]): SecPlan[] => inDoc(doc, () => planWithMix0(doc, mix));
function planWithMix0(doc: PlanDoc, mix: number[]): SecPlan[] {
  const { all, planOne, keyOf } = planCtx(doc, mix), out: SecPlan[] = [];
  aptCache.passes++; cacheCap = Math.max(400, all.length * 3 + 64);
  // keshda toza nusxa turadi, chaqiruvchiga har safar alohida nusxa beriladi (avvalgidek: har hujjat oʻzgarishida yangi obyektlar) — panel yoki
  // albom rejani joyida oʻzgartirsa ham kesh buzilmaydi. Keshdan olinganlar bitta structuredClone bilan nusxalanadi (179 seksiya ~30 ms;
  // har biriga alohida chaqiruv 3–4 marta sekin)
  const slots: (SecPlan | null)[] = [], hits: number[] = [];
  all.forEach((s, si) => {
    const key = keyOf(si); if (key == null) return;
    if (aptCache.collect) aptCache.used.add(key);
    const kept = SEC_CACHE.get(key);
    if (kept !== undefined) { SEC_CACHE.delete(key); SEC_CACHE.set(key, kept); aptCache.hit++; if (kept) hits.push(slots.length); slots.push(kept); return; }
    const sp = planOne(s), keep = sp && structuredClone(sp);
    SEC_CACHE.set(key, keep); aptCache.miss++; if (aptCache.collect) aptCache.fresh.push([key, keep]);
    while (SEC_CACHE.size > cacheCap) SEC_CACHE.delete(SEC_CACHE.keys().next().value!);
    slots.push(sp);
  });
  if (hits.length) { const cl = structuredClone(hits.map(i => slots[i])); hits.forEach((i, j) => { slots[i] = cl[j]; }); }
  for (const sp of slots) if (sp) out.push(sp);
  return out;
}
/** 10.12 (sovuq hisob parallel): shu miks bilan keshda yoʻq seksiyalar — `all` dagi tartib raqamlari (planSecs ga beriladi) */
export const missingSecs = (doc: PlanDoc, mix: number[]): number[] => inDoc(doc, () => missingSecs0(doc, mix));
function missingSecs0(doc: PlanDoc, mix: number[]): number[] {
  const { all, keyOf } = planCtx(doc, mix), out: number[] = [];
  all.forEach((_s, si) => { const k = keyOf(si); if (k != null && !SEC_CACHE.has(k)) out.push(si); });
  return out;
}
/** koʻrsatilgan seksiyalar rejasi — [kalit, reja], binoma-bino keshga yozmasdan (yordamchi oqim: natija egasiga joʻnatiladi va u yerda seedSecPlans) */
export const planSecs = (doc: PlanDoc, mix: number[], idxs: number[]): [string, SecPlan | null][] => inDoc(doc, () => planSecs0(doc, mix, idxs));
function planSecs0(doc: PlanDoc, mix: number[], idxs: number[]): [string, SecPlan | null][] {
  const { all, planOne, keyOf } = planCtx(doc, mix), out: [string, SecPlan | null][] = [];
  for (const si of idxs) { const k = si >= 0 && si < all.length ? keyOf(si) : null; if (k != null) out.push([k, planOne(all[si])]); }
  return out;
}

/* ---- 10.12: binoma-bino reja keshi (mazmun boʻyicha kalit — hisob workerida hujjat har safar nusxa boʻlib keladi) ---- */
/** reja oʻqiydigan bino maydonlari — boshqasi (material, rang, deraza, balkon, tom…) rejaga taʼsir qilmaydi va keshni eskirtirmaydi */
type PlanB = Pick<Project['buildings'][number], 'id' | 'footprint' | 'use' | 'floors' | 'nonRes' | 'z0' | 'planEdit' | 'tiers' | 'bk'> & { hall?: number; gh?: number; gen?: { kind?: string } };
const PLAN_S = ['construct', 'seismic', 'floorHeight', 'groundH', 'netToGross', 'm2PerPerson', 'aptNet', 'aptSize', 'studio1', 'aptMix'] as const;
/** reja oʻqiydigan sozlamalar */
type PlanS = Pick<Project['settings'], typeof PLAN_S[number]>;
/** reja oʻqiydigan hujjat qismi — yordamchi oqimga faqat shu yuboriladi */
export type PlanDoc = Pick<Project, 'origin' | 'settings' | 'buildings' | 'site' | 'nbrs'>;
const NB = 3;
const SEC_CACHE = new Map<string, SecPlan | null>();
/** 22.12: pogʻona rejalari (bino oʻqlaridagi koordinatalarda) — mazmun boʻyicha: miks tuzatish oʻtishlarida asosiy reja oʻzgarmasa qayta hisoblanmaydi */
const UP_CACHE = new Map<string, StepPlan<Module> & { ax?: [XY, XY][] }>();
/** halqa toʻrtburchakka m gacha yaqinmi */
const near = (r: XY[], bb: number[], m: number) => Math.min(...r.map(p => p[0])) <= bb[2] + m && Math.max(...r.map(p => p[0])) >= bb[0] - m && Math.min(...r.map(p => p[1])) <= bb[3] + m && Math.max(...r.map(p => p[1])) >= bb[1] - m;
/** binoma-bino kesh sigʻimi — bir hisobda eng koʻpi bilan 3 oʻtish × binolar soni yozuv kerak (+ oxirgi tahrirlar uchun zaxira) */
let cacheCap = 400;
/** oʻlchov va uzatish: hit/miss — kesh urilishi; fresh — collect yoqilganda yangi hisoblangan yozuvlar (worker → asosiy oqim) */
export const aptCache = { passes: 0, hit: 0, miss: 0, collect: false, fresh: [] as [string, SecPlan | null][], /** collect yoqilganda: shu hisobda ishlatilgan (keshdan olingan yoki hisoblangan) kalitlar */ used: new Set<string>(), /** miks tuzatish koʻpaytuvchisini yaxlitlash qadami (0 — oʻchiq: aniq, lekin har tahrirda toʻliq qayta hisob) */ mixStep: 0.05 };
/** hisob workeridan kelgan yozuvlar — asosiy oqim keshiga (panel shu rejani qayta hisoblamaydi) */
export function seedSecPlans(list: [string, SecPlan | null][]): void {
  cacheCap = Math.max(cacheCap, list.length + 64);
  for (const [k, v] of list) { SEC_CACHE.delete(k); SEC_CACHE.set(k, v); }
  while (SEC_CACHE.size > cacheCap) SEC_CACHE.delete(SEC_CACHE.keys().next().value!);
}
/** keshdagi yozuvlar (toza nusxalar — oʻzgartirilmaydi): workerdan asosiy oqimga va brauzer xotirasiga uzatish uchun */
export function peekSecPlans(keys: Iterable<string>): [string, SecPlan | null][] {
  const out: [string, SecPlan | null][] = [];
  for (const k of keys) { const v = SEC_CACHE.get(k); if (v !== undefined) out.push([k, v]); }
  return out;
}
/** sinov uchun: keshlarni boʻshatish */
export function clearAptCaches(): void { SEC_CACHE.clear(); PLAN_CACHE.clear(); UP_CACHE.clear(); aptMemo = null; aptCache.fresh = []; aptCache.used.clear(); }
/** uzun kalit → 106 bitli qisqa imzo (ikki xil urugʻli cyrb53) — xotirada uzun satr saqlanmaydi */
function hash2(str: string): string {
  const h = (seed: number) => { let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed; for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); a = Math.imul(a ^ ch, 2654435761); b = Math.imul(b ^ ch, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  return h(0) + h(0x9e3779b9) + str.length.toString(36);
}


/** Seksiya chuqurligi: modul oʻrtasidan ichki normal boʻylab qarshi devorgacha masofa — 30-protsentil (L shaklda tor qanot eni) */
export function sectionDepth(ring: XY[], mods: Module[]): number {
  const r = signedArea(ring) < 0 ? [...ring].reverse() : ring, ds: number[] = [];
  for (const m of mods) {
    if (m.blind) continue;
    const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy) || 1, n: XY = [-dy / l, dx / l], p: XY = [(m.a[0] + m.b[0]) / 2 + n[0] * 0.05, (m.a[1] + m.b[1]) / 2 + n[1] * 0.05];
    let best = Infinity;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], ex = b[0] - a[0], ey = b[1] - a[1], den = n[0] * ey - n[1] * ex; if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, u = ((a[0] - p[0]) * n[1] - (a[1] - p[1]) * n[0]) / den;
      if (t > 0.1 && u >= 0 && u <= 1 && t < best) best = t;
    }
    if (isFinite(best)) ds.push(best);
  }
  if (!ds.length) return obb2(r).S;
  ds.sort((a, b) => a - b); return ds[Math.floor(ds.length * 0.3)];   // pastki kvartil — L shaklda tor qanot eni olinsin
}

/** Hisob nuqtalari: har seksiya × turar qavat × kvartiraga tegishli modul */
/** Deraza nuqtalari — koʻr boʻlmagan BARCHA modullar (oshxona, qolgan modullar ham; egasi 30.10: hamma oyna koʻrinsin, reja tahrirlangach ham) */
export function windowPoints(plans: SecPlan[]): { sec: number; f: number; m: number }[] {
  const out: { sec: number; f: number; m: number }[] = [];
  plans.forEach((p0, sec) => {
    for (const pl of floorParts(p0)) for (let f = pl.f0; f < pl.f1; f++) for (let m = 0; m < pl.layout.mods.length; m++) if (!pl.layout.mods[m].blind) out.push({ sec, f, m });
  });
  return out;
}

export interface AptStats {
  apts: number; insolOk: number; westOk: number; /** 15-band 2-xatboshi: janub/janubi-sharq/sharq talabi bajarilgan kvartiralar */ seOk: number; bothOk: number; rooms: number; roomsOk: number;
  byRooms: { k: number; n: number; ok: number }[];
  /** seksiyalar boʻyicha: kvartiralar va mos emaslari */
  bySec: { bid: string; apts: number; bad: number; west: number }[];
  /** har nuqta holati: 0 — yashash xonasi mos (uzluksiz), 1 — faqat uzlukli (eski 8.5 boʻyicha mos boʻlardi; 0102-25 boʻyicha mos emas), 2 — mos emas, 3 — yordamchi xona; west — 15-band buzilgan kvartira xonasi (1 — gʻarbga, 2 — janub/sharq yetarli emas) */
  cls: Uint8Array; west: Uint8Array;
}

export function evaluateApts(plans: SecPlan[], pts: { sec: number; f: number; m: number }[], run: Float32Array, total: Float32Array, norm: InsolNorm): AptStats {
  const idx = new Map<string, number>(); pts.forEach((p, i) => idx.set(`${p.sec}|${p.f}|${p.m}`, i));
  const cls = new Uint8Array(pts.length).fill(3), west = new Uint8Array(pts.length);
  const byK = new Map<number, { n: number; ok: number }>(), bySec: AptStats['bySec'] = [];
  let apts = 0, insolOk = 0, westOk = 0, seOk = 0, bothOk = 0, rooms = 0, roomsOk = 0;
  plans.forEach((p0, sec) => {
    const S = { bid: p0.bid, apts: 0, bad: 0, west: 0 };
    for (const pl of floorParts(p0)) for (const a of pl.layout.apts) {
      const wBad = !norm.ua && a.living.filter(m => isWest(pl.layout.mods[m].az)).length > westAllowed(a.rooms);
      const sBad = !norm.ua && a.living.filter(m => isSE(pl.layout.mods[m].az)).length < seNeeded(a.rooms);
      for (let f = pl.f0; f < pl.f1; f++) {
        let ok = 0;
        for (const m of a.living) {
          const i = idx.get(`${sec}|${f}|${m}`)!; rooms++;
          const good = roomOk(run[i], total[i], norm); if (good) { ok++; roomsOk++; }
          cls[i] = run[i] >= norm.need - 1e-6 ? 0 : total[i] >= norm.need + 0.5 - 1e-6 ? 1 : 2; if (wBad && isWest(pl.layout.mods[m].az)) west[i] = 1; else if (sBad) west[i] = 2;
        }
        const iOk = ok >= roomsNeeded(a.rooms, norm.ua);
        apts++; S.apts++; if (iOk) insolOk++; if (!wBad) westOk++; if (!sBad) seOk++; if (iOk && !wBad && !sBad) bothOk++; else S.bad++; if (wBad || sBad) S.west++;
        const e = byK.get(a.rooms) ?? { n: 0, ok: 0 }; e.n++; if (iOk && !wBad && !sBad) e.ok++; byK.set(a.rooms, e);
      }
    }
    bySec.push(S);
  });
  return { apts, insolOk, westOk, seOk, bothOk, rooms, roomsOk, byRooms: [...byK.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => ({ k, ...v })), bySec, cls, west };
}
