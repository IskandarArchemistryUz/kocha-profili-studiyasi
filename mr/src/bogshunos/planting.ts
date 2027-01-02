/**
 * Bogʻshunos — ekish moduli (9-qadam): mavjud daraxtlar boʻyicha qaror + yangi daraxt va butalar + xilma-xillik.
 *
 * Qoidalar (teg bilan):
 *  · Mavjud daraxt: yangi qattiq qoplama / sport / amfiteatr ostida va mavjud yoʻlda emas → ziddiyat. Qaror — core/treelaw (docs/daraxt-normalar-toshkent.md):
 *    qimmatbaho yoki Qizil kitob turi, koʻchirib boʻlmaydigan oʻlcham → saqlanadi, yoʻl suriladi (moratoriy: PF-46, 2-band; VMQ-464, 5 va 31-bandlar, N);
 *    d ≤ 15 sm → koʻchiriladi (VMQ-342, 2-band, N); kam qimmatli → kesiladi, toʻlov va 10 koʻchat bilan (VMQ-86, 15-ilova, N); turi yoki diametri nomaʼlum →
 *    tekshirilguncha saqlanadi. Ailanthus altissima — invaziv (ekologik baho, T), ziddiyatsiz ham olib tashlanadi. Ukraina (C.ua): bu qonun qoʻllanmaydi —
 *    dbh < 40 sm koʻchiriladi, ≥ 40 sm saqlanadi (T). Qolgani saqlanadi.
 *  · Yangi daraxt joyi: hudud ichida, suv, bino, kanal sohili (cheklov «qizil») va dastur elementlaridan tashqarida;
 *    bino devoridan ≥ 5 m, toji 5 m dan katta boʻlsa — yarim toj + 2,5 m (35-jadval va izohi, N); baland tur (Д1, Д2) turar joydan ≥ 10 m
 *    (SanQvaN 0102-25, 103-band, N); yoʻl va qattiq maydoncha chetidan ≥ 1,5 m (35-jadval 0,7 m — N; zaxira T); yongʻin yoʻlagidan ≥ 3 m va
 *    yoʻlak bilan uy orasida emas (676-band, N); mavjud toj chetidan ≥ 0,6 r. 22.12: masofalar devor va yoʻlak chizigʻidan aniq oʻlchanadi (masofa.ts).
 *  · Ustuvorlik: asosiy/sohil yoʻl chetidan 2–6 m (soya, T) → bolalar maydonidan ≤ 15 m → suv boʻyi ≤ 20 m → > 12 % qiyalik (eroziya, T) → maysa cheti.
 *  · Maqsad: toj qoplami ≥ 30 % (3-30-300, Konijnendijk 2023 — A); yetuk toj diametri — kattalik sinfidan (assort.CROWN, P).
 *  · Tur: zona boʻyicha filtr (soya — Д1; suv — namlikka talabchan; bolalar — tikonsiz, gullaydigan; qiyalik — chuqur ildizli, kam suv),
 *    keyin R22 xilma-xillik (tur ≤ 5 %, turkum ≤ 10 %, oila ≤ 20 % — loyiha qoidasi; Santamour 10-20-30 asosida, A) eng kam buziladigan tur;
 *    teng boʻlsa — mahalliy, kam suv talab qiladigan, reyestrda kam uchraydigan.
 *  · Butalar: guruhlar (5 tup, T) eshik va darvozadan 4–8,5 m chetda (oʻtish ochiq qoladi), bolalar maydonlari atrofida 3–6 m halqada;
 *    devordan ≥ 3 m (35-jadval: 1,5 m + guruh radiusi), yoʻlak va maydoncha chetidan ≥ 1,5 m.
 *  · Ukraina loyihasi (C.ua): devordan 5 m (daraxt) va 1 m + guruh radiusi (buta) — ДБН В.2.3-5:2018, табл. 11.1; krona va turga qoʻshimcha masofa yoʻq;
 *    yoʻl bilan bino orasi — ДБН Б.2.2-12:2019, п. 15.3.7 (yoʻl binodan 11 m gacha, п. 15.3.1).
 */
import type { XY } from './types';
import { UA_FIRE, UA_PLANT } from '../core/uanum';
import type { Ctx, Analysis } from './analyze';
import type { DesignOut } from './design';
import { distance, strokeLine, area, andNot } from './grid';
import { ASSORT, FAMILY, genus, crownOf, type Sp } from './assort';
import { SPECIES } from './species';
import { ZONE_HARD } from './catalog';
import { balance, decide, mustKeep, type Balance, type TreeOut } from '../core/treelaw';
import { crosses, nearestPt, nearLine, nearPoly } from './masofa';

export type Zone = 'soya' | 'bolalar' | 'suv' | 'qiyalik' | 'ochiq';
export interface NewTree { p: XY; sp: Sp; crown: number; zone: Zone }
export interface ShrubGroup { p: XY; sp: Sp; n: number }
export type Decision = 'saqlanadi' | 'kochiriladi' | 'yol_suriladi' | 'kesiladi';
export interface Planting {
  decisions: Decision[]; counts: Record<Decision, number>;
  /** har mavjud daraxtning huquqiy qarori (ziddiyatsiz — null) va balansi: toʻlov, kompensatsiya, tekshiriladiganlar. Ukrainada boʻsh */
  law: (TreeOut | null)[]; lawBal: Balance | null;
  trees: NewTree[]; shrubs: ShrubGroup[];
  canopy0: number; canopy1: number; target: number;
  mix: { lat: string; ru: string; n: number; nNew: number; share: number }[];
  r22: { sp: [string, number]; genus: [string, number]; family: [string, number]; ok: boolean }; r22_0: { sp: [string, number]; genus: [string, number]; family: [string, number] };
  native: number; lowWater: number; zones: Record<Zone, number>;
}

const THORNY = new Set(['Gleditsia triacanthos', 'Elaeagnus angustifolia', 'Berberis vulgaris', 'Hippophae rhamnoides', 'Rosa canina', 'Crataegus turkestanica', 'Crataegus pontica', 'Ziziphus jujuba', 'Prunus bucharica']);
const isTree = (s: Sp) => s.g !== 'buta';
/** Baland turlar (1- va 2-kattalik): turar joydan ≥ 10 m */
const TALL = new Set(['Д1', 'Д2', 'Д1К', 'Д2К']);
/** Reyestr nomi (oʻzbekcha) → lotincha */
const latOfReg = (sp: string) => SPECIES[sp]?.[0] ?? sp;

/** Deterministik tasodif (bir xil kirish → bir xil reja) */
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Huquqiy qaror → Bogʻshunos qarori. Diametri yoki turi aniqlanmagan (review) — tekshirilguncha saqlanadi, yoʻl suriladi */
export const lawDecision = (r: TreeOut): Decision => (r.decision === 'kochiriladi' || r.decision === 'kesiladi' ? r.decision : 'yol_suriladi');
export const lawBalOf = (law: (TreeOut | null)[]): Balance | null => { const L = law.filter((x): x is TreeOut => !!x && x.decision !== 'saqlanadi'); return L.length ? balance(L) : null; };
/** Roʻyxatda yoʻq turni kesishga hukm qilinmaydi: turi aniqlanguncha saqlanadi (garaj.ts bilan bir xil) */
export function qonun(t: { sp: string; d: number; c: number }, preferCut = false): TreeOut { const r = decide({ name: t.sp, dbh: t.d, crown: t.c, conflict: 'dog', preferCut }); return r.decision === 'kesiladi' && r.law.cls === 'nomalum' ? { ...r, decision: 'review', feeBhm: 0, compSaplings: 0, careYears: 0 } : r; }
/** Yoʻl yoki maydoncha ostida qolsa loyiha oʻzgarishi shart boʻlgan daraxt */
export const kesilmas = (C: Pick<Ctx, 'ua'>, t: { sp: string; d: number }): boolean => (C.ua ? t.d >= 40 : mustKeep(t.sp, t.d));

/** Oʻsimlik joyi uchun aniq masofalar, m: uy — devorgacha, res — turar joy devorigacha, yol — yoʻlak chetigacha, pad — maydoncha va gulzorgacha, yongin — yongʻin yoʻlagigacha */
export function joy(C: Ctx, V: Pick<DesignOut['V'], 'paths' | 'prog'>) {
  const U = C.uylar.map(u => [u.r]), lane = C.fireV ?? [], yongin = nearPoly(lane), R = C.ua ? UA_FIRE.high[1] : 10;
  return {
    uy: nearPoly(U), res: nearPoly(C.uylar.filter(u => u.res).map(u => [u.r])), yol: nearLine(V.paths), pad: nearPoly([...ZONE_HARD, 'bolalar', 'sport_mavjud', 'tajriba', 'gulzor'].flatMap(k => (k === 'yongin' ? [] : V.prog[k] ?? []))), yongin,
    /** yongʻin yoʻlagi bilan uy orasidami (676-band): yoʻlakdan shu joy orqali oʻtgan chiziq 10 m ichida uyga uriladi (yoʻlak uydan 8–10 m da, 675-band; Ukraina — 11 m gacha) */
    oraliq: (p: XY) => { const d = yongin(p, R); if (d <= 0 || d >= R) return false; const q = nearestPt(p, lane), f = R / d; return crosses(p, [p[0] + (p[0] - q[0]) * f, p[1] + (p[1] - q[1]) * f], U); },
  };
}

type Opt = { target?: number; maxNew?: number };
/** asl variantlar ekishi: tahrirda har safar qayta hisoblanmasligi uchun (kalit — variant, assortiment va soʻrov) */
const ASL = new WeakMap<DesignOut, { k: string; C: Ctx; cls: Uint8Array; P: Planting }>();
function aslEkish(C: Ctx, A: Analysis, DO: DesignOut, cls: Uint8Array, opt: Opt): Planting {
  const k = JSON.stringify([opt, ASSORT.map(s => [s.lat, s.size, s.water, s.native])]), q = ASL.get(DO); if (q && q.k === k && q.C === C && q.cls === cls) return q.P;
  const P = plant(C, A, DO, cls, opt); ASL.set(DO, { k, C, cls, P }); return P;
}

/**
 * 02.01.2027: tahrirlangan variant (DO.asos bor) noldan emas, aslining ekishidan boshlanadi — yangi rejaga sigʻadigan har daraxt va buta joyida qoladi,
 * boʻshagan soya avval oʻzgargan joy yonida (≤ 15 m, T), yetmasa boshqa boʻsh joylarda toʻldiriladi. Avval maydoncha 5 m surilsa, hovlidagi
 * daraxtlarning yarmidan koʻpi joyini almashtirardi. Natija faqat asl variant va tahrirlar roʻyxatiga bogʻliq, shuning uchun bekor qilish aynan avvalgisini qaytaradi.
 */
export function plant(C: Ctx, A: Analysis, DO: DesignOut, cls: Uint8Array, opt: Opt = {}): Planting {
  const asl = DO.asos && aslEkish(C, A, DO.asos, cls, opt); if (asl && DO.masks === DO.asos!.masks) return asl;
  const G = C.G, M = DO.masks, V = DO.V, target = opt.target ?? 30, maxNew = opt.maxNew ?? 600;
  void A;
  // ---- 1. mavjud daraxtlar ----
  const hit = (k: number) => !!(M.hard?.[k] || M.sport_yangi?.[k] || M.amfiteatr?.[k]) && !C.exPath[k];
  const law: (TreeOut | null)[] = C.trees.map(() => null);
  const decisions: Decision[] = C.trees.map((t, i) => {
    const k = G.idx(t.p[0], t.p[1]), inv = latOfReg(t.sp) === 'Ailanthus altissima', zid = k >= 0 && hit(k);
    if (C.ua) return inv ? 'kesiladi' : !zid ? 'saqlanadi' : t.d >= 40 ? 'yol_suriladi' : 'kochiriladi';
    if (!zid && !inv) return 'saqlanadi';
    const r = law[i] = qonun(t, inv), q = lawDecision(r); return q === 'yol_suriladi' && !zid ? 'saqlanadi' : q;
  });
  const counts = { saqlanadi: 0, kochiriladi: 0, yol_suriladi: 0, kesiladi: 0 } as Record<Decision, number>; for (const d of decisions) counts[d]++;
  // ---- 2. toj niqobi (saqlanadigan + koʻchirilgan daraxtlar oʻz joyida emas — hisobga olinmaydi) ----
  const crown = G.u8(); C.trees.forEach((t, i) => { if (decisions[i] === 'saqlanadi' || decisions[i] === 'yol_suriladi') strokeLine(G, crown, [t.p, t.p], Math.max(2, t.c)); });
  const land = andNot(C.site, C.water), siteA = area(G, C.site), canopyOf = (m: Uint8Array) => { let n = 0; for (let k = 0; k < G.n; k++) if (m[k] && land[k]) n++; return n * G.cellA / siteA * 100; };
  const canopy0 = canopyOf(crown);
  // ---- 3. nomzod kataklar ----
  const block = G.u8(); for (let k = 0; k < G.n; k++) block[k] = !C.site[k] || C.water[k] || C.bld[k] || cls[k] === 2 || M.hard?.[k] || M.sport_yangi?.[k] || M.sport_mavjud?.[k] || M.bolalar?.[k] || M.amfiteatr?.[k] || M.terrasa?.[k] || M.qushxona?.[k] || M.botqoq?.[k] || M.yongin?.[k] || M.kattalar?.[k] || M.xojalik?.[k] || M.tajriba?.[k] || M.gulzor?.[k] ? 1 : 0;   // hovli: yongʻin yoʻlagi (676-band), MR maydonchalari
  const J = joy(C, V), dHard = distance(G, M.hard ?? G.u8()), dCrown = distance(G, crown), dW = distance(G, C.water), dPlay = distance(G, M.bolalar ?? G.u8());
  const main = G.u8(); for (const p of V.paths) if (p.tier === 'asosiy' || p.tier === 'sohil' || p.tier === 'ikkinchi') strokeLine(G, main, p.g, p.w); const dMain = distance(G, main);
  type Cand = { k: number; p: XY; s: number; z: Zone; uy: number; res: number; yon: number };
  // tor hovlida har metr hisobda: katak (3 m) markazi toʻgʻri kelmasa, oʻsha katak ichida 1 m surib koʻriladi; katta bogʻda joy yetarli
  const SUR: XY[] = G.n < 20000 ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[0, 0]];
  const R = rng(17), cand: Cand[] = [], UY = C.ua ? UA_PLANT.tree[0] : 5, BUY = C.ua ? UA_PLANT.bush[0] + 1.5 : 3;
  for (let k = 0; k < G.n; k++) {
    if (block[k] || dHard[k] < 1.5) continue;
    let p: XY = [0, 0], uy = 0, yon = 0, ok = false;
    // 16.12: yongʻin yoʻlagi chetidan ≥ 3 m — katta boʻlgan toj (r ~ 3 m) mashina oʻtadigan 4,5 m balandlikni toʻsmasin (T); yoʻlak bilan uy orasida daraxt yoʻq (676-band)
    for (const [dx, dy] of SUR) { p = [G.cx(k % G.nx) + dx, G.cy((k / G.nx) | 0) + dy]; uy = J.uy(p, 10); yon = J.yongin(p, 10); ok = uy >= UY && yon >= 3 && J.yol(p, 1.5) >= 1.5 && J.pad(p, 1.5) >= 1.5 && !J.oraliq(p); if (ok) break; }
    if (!ok) continue;
    let z: Zone = 'ochiq', s = C.grass[k] ? 1 : 0.6;
    if (dMain[k] >= 2 && dMain[k] <= 6) { z = 'soya'; s = 4; }
    else if (dPlay[k] <= 15) { z = 'bolalar'; s = 3; }
    else if (dW[k] <= 20) { z = 'suv'; s = 2.5; }
    else if (C.S[k] > 12) { z = 'qiyalik'; s = 2; }
    if (M.otloq?.[k]) s *= 0.5;   // oʻtloqlar asosan ochiq qoladi (T)
    cand.push({ k, p, s: s + R() * 0.5, z, uy, res: J.res(p, 10), yon });
  }
  cand.sort((a, b) => b.s - a.s);
  // zonalar navbat bilan (vazn: soya 3, bolalar 2, suv 2, qiyalik 1, ochiq 1 — T): bitta zona hammasini olib qoʻymaydi
  const Z: Zone[] = ['soya', 'bolalar', 'suv', 'qiyalik', 'ochiq'], WZ: Record<Zone, number> = { soya: 3, bolalar: 2, suv: 2, qiyalik: 1, ochiq: 1 };
  const byZ = Object.fromEntries(Z.map(z => [z, cand.filter(c => c.z === z)])) as Record<Zone, typeof cand>;
  const order: typeof cand = []; const idx = Object.fromEntries(Z.map(z => [z, 0])) as Record<Zone, number>;
  for (let more = true; more;) { more = false; for (const z of Z) for (let w = 0; w < WZ[z]; w++) { const q = byZ[z][idx[z]++]; if (q) { order.push(q); more = true; } } }
  // ---- 4. tur tanlash (R22) ----
  const comp = { sp: new Map<string, number>(), ge: new Map<string, number>(), fa: new Map<string, number>() }; let N = 0;
  const addC = (lat: string) => { const g = genus(lat), f = FAMILY[g] ?? g; comp.sp.set(lat, (comp.sp.get(lat) ?? 0) + 1); comp.ge.set(g, (comp.ge.get(g) ?? 0) + 1); comp.fa.set(f, (comp.fa.get(f) ?? 0) + 1); N++; };
  C.trees.forEach((t, i) => { if (decisions[i] !== 'kesiladi') addC(latOfReg(t.sp)); });
  const top0 = (m: Map<string, number>): [string, number] => { let b: [string, number] = ['', 0]; for (const [k, v] of m) if (v > b[1]) b = [k, v]; return [b[0], b[1] / Math.max(1, N) * 100]; };
  const r22_0 = { sp: top0(comp.sp), genus: top0(comp.ge), family: top0(comp.fa) };
  const viol = (lat: string) => { const g = genus(lat), f = FAMILY[g] ?? g, n = N + 1; return Math.max(((comp.sp.get(lat) ?? 0) + 1) / n / 0.05, ((comp.ge.get(g) ?? 0) + 1) / n / 0.10, ((comp.fa.get(f) ?? 0) + 1) / n / 0.20); };
  const POOL: Record<Zone, (s: Sp) => boolean> = {
    soya: s => isTree(s) && (s.size === 'Д1' || s.size === 'Д2') && s.g === 'barg',
    bolalar: s => isTree(s) && !THORNY.has(s.lat) && (s.size === 'Д3' || s.size === 'Д2' || s.size === 'Д4'),
    suv: s => isTree(s) && s.water === 'Т' && s.g === 'barg',
    qiyalik: s => isTree(s) && s.water === 'НТ' && (s.size !== 'Д1К'),
    ochiq: s => isTree(s),
  };
  /** shu joyga sigʻadigan tur: devorgacha 35-jadval (toji kattasiga koʻproq), baland tur turar joydan ≥ 10 m, toj yongʻin yoʻlagi ustiga chiqmaydi. Ukraina: faqat oxirgisi (devorgacha 5 m nomzodlarda tekshirilgan) */
  const fits = (s: Sp, c: Cand) => { const r = crownOf(s.size) / 2; return isTree(s) && (!!C.ua || (c.uy >= 2.5 + r && (c.res >= 10 || !TALL.has(s.size)))) && c.yon >= r * 0.85; };
  const pick = (c: Cand, igna: number, total: number): Sp | null => {
    let pool = ASSORT.filter(s => POOL[c.z](s) && fits(s, c)); if (!pool.length) pool = ASSORT.filter(s => fits(s, c) && !(c.z === 'bolalar' && THORNY.has(s.lat))); if (!pool.length) return null; if (igna / Math.max(1, total) >= 0.15) { const p2 = pool.filter(s => s.g !== 'igna'); if (p2.length) pool = p2; }   // igna bargli ≤ 15 % (T)
    return pool.map(s => ({ s, v: viol(s.lat) - (s.native ? 0.15 : 0) - (s.water === 'НТ' ? 0.08 : 0) + Math.min(0.1, s.reg / 2e6) })).sort((a, b) => a.v - b.v)[0].s;
  };
  // ---- 5. joylashtirish (ochkoʻz, toʻqnashuvsiz) ----
  const trees: NewTree[] = [], cur = crown.slice(); let canopy = canopy0, igna = 0;
  let eski: ShrubGroup[] = [];
  const qosh = (t: NewTree) => { trees.push(t); addC(t.sp.lat); if (t.sp.g === 'igna') igna++; strokeLine(G, cur, [t.p, t.p], t.crown); };
  let navbat = order;
  if (asl) { const M0 = DO.asos!.masks, oz = G.u8(); for (const k of new Set([...Object.keys(M), ...Object.keys(M0)])) { const a = M[k], b = M0[k]; if (a !== b) for (let i = 0; i < G.n; i++) if ((a?.[i] ?? 0) !== (b?.[i] ?? 0)) oz[i] = 1; }
    const dP0 = M.bolalar === M0.bolalar ? dPlay : distance(G, M0.bolalar ?? G.u8());   // bolalar maydonchasi yaqinlashgan tikonli tur almashtiriladi
    for (const t of asl.trees) { const p = t.p, k = G.idx(p[0], p[1]), c = { k, p, s: 0, z: t.zone, uy: J.uy(p, 10), res: J.res(p, 10), yon: J.yongin(p, 10) };
      if (!block[k] && dHard[k] >= 1.5 && dCrown[k] >= 0.3 * t.crown && c.uy >= UY && c.yon >= 3 && J.yol(p, 1.5) >= 1.5 && J.pad(p, 1.5) >= 1.5 && !J.oraliq(p) && fits(t.sp, c) && !(THORNY.has(t.sp.lat) && dPlay[k] <= 15 && dPlay[k] < dP0[k])) qosh(t); }
    canopy = canopyOf(cur); eski = asl.shrubs; const d = distance(G, oz); navbat = [...order.filter(c => d[c.k] <= 15), ...order.filter(c => d[c.k] > 15)]; }
  const near = (p: XY, r: number) => trees.some(t => Math.hypot(t.p[0] - p[0], t.p[1] - p[1]) < (t.crown / 2 + r) * 0.85);
  for (const c of navbat) {
    if (canopy >= target || trees.length >= maxNew) break;
    const p = c.p, sp = pick(c, igna, trees.length); if (!sp) continue;
    const cr = crownOf(sp.size), r = cr / 2;
    if (dCrown[c.k] < 0.6 * r || near(p, r)) continue;
    qosh({ p, sp, crown: cr, zone: c.z }); canopy = canopyOf(cur);
  }
  // ---- 6. butalar ----
  const shrubs: ShrubGroup[] = [], SH = ASSORT.filter(s => s.g === 'buta');
  const d2 = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const bush = (p: XY) => { const k = G.idx(p[0], p[1]); return k >= 0 && !block[k] && J.uy(p, BUY) >= BUY && J.yol(p, 1.5) >= 1.5 && J.pad(p, 1.5) >= 1.5 && J.yongin(p, 1.5) >= 1.5
    && !V.gates.some(g => d2(g.p, p) < 4) && !shrubs.some(s => d2(s.p, p) < 14) && !trees.some(t => d2(t.p, p) < t.crown / 2); };
  let si = 0; const put = (p: XY) => { const dp = dPlay[G.idx(p[0], p[1])], okSp = SH.filter(s => dp > 8 || !THORNY.has(s.lat)); if (okSp.length) shrubs.push({ p, sp: okSp[si++ % okSp.length], n: 5 }); };
  // 22.12: guruh eshikning oʻziga emas, eng yaqin boʻsh joyga (4 → 8,5 m halqalar): kirish yoʻli va manzara ochiq qoladi
  for (const s of eski) if (bush(s.p) && (dPlay[G.idx(s.p[0], s.p[1])] > 8 || !THORNY.has(s.sp.lat))) { shrubs.push(s); si++; }   // tahrirda: sigʻadigan butalar joyida
  for (const g of V.gates) { if (shrubs.some(s => d2(s.p, g.p) <= 9 && eski.includes(s))) continue; let q: XY | undefined; for (let r = 4; !q && r <= 8.5; r += 1.5) for (let a = 0; !q && a < 16; a++) { const p: XY = [g.p[0] + r * Math.cos(a * Math.PI / 8), g.p[1] + r * Math.sin(a * Math.PI / 8)]; if (bush(p)) q = p; } if (q) put(q); }
  for (let k = 0; k < G.n; k += 7) if (dPlay[k] >= 3 && dPlay[k] <= 6) { const p: XY = [G.cx(k % G.nx), G.cy((k / G.nx) | 0)]; if (bush(p)) put(p); }
  // ---- 7. koʻrsatkichlar ----
  const top = (m: Map<string, number>): [string, number] => { let b: [string, number] = ['', 0]; for (const [k, v] of m) if (v > b[1]) b = [k, v]; return [b[0], b[1] / Math.max(1, N) * 100]; };
  const r22 = { sp: top(comp.sp), genus: top(comp.ge), family: top(comp.fa), ok: false }; r22.ok = r22.sp[1] <= 5 && r22.genus[1] <= 10 && r22.family[1] <= 20;
  const mixM = new Map<string, { lat: string; ru: string; n: number; nNew: number }>();
  for (const t of trees) { const m = mixM.get(t.sp.lat) ?? { lat: t.sp.lat, ru: t.sp.ru, n: 0, nNew: 0 }; m.nNew++; mixM.set(t.sp.lat, m); }
  for (const m of mixM.values()) m.n = comp.sp.get(m.lat) ?? m.nNew;
  const zones = { soya: 0, bolalar: 0, suv: 0, qiyalik: 0, ochiq: 0 } as Record<Zone, number>; for (const t of trees) zones[t.zone]++;
  return {
    decisions, counts, law, lawBal: lawBalOf(law), trees, shrubs, canopy0, canopy1: canopy, target,
    mix: [...mixM.values()].sort((a, b) => b.nNew - a.nNew).map(m => ({ ...m, share: m.n / Math.max(1, N) * 100 })),
    r22, r22_0, native: trees.filter(t => t.sp.native).length / Math.max(1, trees.length) * 100, lowWater: trees.filter(t => t.sp.water === 'НТ').length / Math.max(1, trees.length) * 100, zones,
  };
}
