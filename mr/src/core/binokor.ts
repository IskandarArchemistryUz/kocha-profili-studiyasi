/**
 * Master reja ↔ Binokor: bitta binoni Binokorda tahrirlab, joyiga qaytarish (24.12.2026).
 *
 * Borishda bino oʻz rejasi tilida yuboriladi (BkPaket): konstruktiv oʻqlar, tipik va 1-qavat xonadonlari, yoʻlak, zina, liftlar,
 *   qavat balandliklari, oynasiz toretslar. Devor, eshik va xonaga aylantirish Binokorning ishi (public/binokor/mrulash.js).
 * Qaytishda binoning yangi oʻlchami, qavatlari va yengil shakli keladi (BkNatija). Toʻliq loyiha (xonalar, jihozlar) Binokorda qoladi.
 */
import type { Building, LngLat, Project, Ring } from './doc';
import { frame, signedArea, type XY } from './geo';
import { binoRejasi, floorParts, type SecPlan } from './apartments';
import { useDef } from './uses';
import { binoMaydoni } from './tiers';
import { floorVariant, type RulePlan } from './sectionplan';
import { bLevels } from './levels';
import { computePlan, pointIn } from './plan';
import { ringD } from './parkgeo';
import { bkDunyo, bkEgriNuqta, bkEgriOqi, bkKontNuqta, bkKontOqi, egriBir, kontBir, bkQavati, bkReja, bkRejaga, bkL, bkLNuqta, bkLshOqi, bkQiyaNuqta, bkQiyaOqi, bkQiyaRomi, bkRomi, bkShakl, bkTort, bkBurchaklar, bkXonadon, bkYengil, IZ, qiyaBir, son, type Bk, type BkEgri, type BkKont, type BkLsh, type BkQiya, type BkRom, type P2 } from './bkshakl';

/* ================= borish: Master reja → Binokor ================= */
export interface BkXona { /** kv — kvartira, qolgani xona turi */ t: string; r: P2[]; /** eshik */ e?: P2; /** kvartiradagi xonalar soni */ n?: number }
export interface BkQavat { xona: BkXona[]; yol: P2[][]; zina: P2[][]; lift: { r: P2[]; e?: P2 }[] }
export interface BkPaket {
  v: 1; /** yuborilgan vaqti */ t: number; /** Binokor loyihasi */ id: string; /** Master reja loyihasi va binosi */ p: string; b: string; loyiha: string; nom: string;
  /** ramka: hovli tomondagi chap burchak (oyoq izi nuqtasining raqami) va aylanish tomoni */ i: number; dir: 1 | -1;
  /** tashqi oʻlchami va qavatlari */ L: number; B: number; /** L shaklli bino: kesilgan burchagi */ lsh?: BkLsh; /** yon uchi qiya kesilgan bino */ qiya?: BkQiya[]; /** yoysimon bino yoki halqa (L va B — toʻgʻrilangan holida) */ egri?: BkEgri; /** tashqi devori egilgan bino: doira, oval, yoy tomon */ kont?: BkKont; n: number; h1: number; h: number; nonRes: number;
  /** asosiy oʻqlar (oyoq izining chap va hovli tomonidan, mm) */ ox: number[]; oy: number[];
  /** 1 — ustunli karkas */ kar: 0 | 1;
  /** oynasiz yon fasadlar (H — L shaklida hovli qanotining uchi) */ berk: { O: 0 | 1; C: 0 | 1; H?: 0 | 1; /** qiya devorlar: oʻng va chap uchi */ Q?: 0 | 1; R?: 0 | 1 }; /** qoʻshni bino tegib turgan yonlari: fasad boʻrtmasi ham boʻlmaydi */ tut: { O: 0 | 1; C: 0 | 1; H?: 0 | 1 };
  q: { L1: BkQavat; L2: BkQavat } | null;
  /** shu enli binoning halqaga yetadigan uzunligi uchun tayyor reja: «halqa qil» deyilsa xonadonlar choʻzilmaydi, qaytadan boʻlinadi */ halqa?: Pick<BkPaket, 'L' | 'ox' | 'oy' | 'kar' | 'berk' | 'tut' | 'q'>;
  /** hozirgi maydoni va xonadonlari — qaytganda nima oʻzgargani shundan aytiladi */ um: number; xon: number;
  /** koʻrinishi */ mat?: string; col?: string; win?: string; bal?: string; tom?: string;
  /** Master rejada hozir Binokordan qaytgan shakl turibdi: toʻliq loyihasining xeshi va oyoq izining chetlari Binokor koordinatasida */ iz?: string; x?: number; y0?: number; /** 1 — Master rejadagi qavat rejasi ham Binokordan kelgan */ rj?: 1;
}
const h32 = (s: string, h = 0x811c9dc5) => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
/** Binokor loyihasining id si: bitta bino doim bitta loyihaga ochiladi */
export const bkId = (p: string, b: Pick<Building, 'id' | 'bk'>): string => b.bk?.id ?? 's_mr' + h32(`${p}|${b.id}`).toString(36) + h32(`${b.id}|${p}`, 0x9dc5811c).toString(36);

/** Nega ochib boʻlmaydi: matn (interfeys uchun) yoki null */
export function bkTosiq(r: XY[], b: Building): string | null {
  if (b.hall) return 'Ombor va zallar hali Binokorda ochilmaydi';
  if (b.gen?.kind === 'uy' || b.gen?.kind === 'taunhaus') return 'Past qavatli uylar hali Binokorda ochilmaydi';
  if (b.gen?.kind === 'stilobat' || (b.z0 ?? 0) > 0) return 'Stilobat ustidagi bino hali Binokorda ochilmaydi';
  if (b.tiers?.length || b.slant) return 'Terrasali va qiya kesilgan bino hali Binokorda ochilmaydi';
  if ((b.bk?.egri || b.bk?.kont) && bkRomi(r, b.bk, null)) return null;   // Binokorda egilgan bino oʻz yozuvi bilan qaytadan ochiladi
  const R = bkL(r, true) && bkRomi(r, b.bk, null), q = R?.lsh;
  if (q && R) { const L = R.L * 1000, B = R.B * 1000; return Math.min(q.t === 'O' ? q.x : L - q.x, B - q.y) < 5400 || Math.min(q.t === 'O' ? L - q.x : q.x, q.y) < 3000 ? 'Bu L shaklli binoning qanoti Binokor uchun juda ensiz' : null; }
  const Q = !bkTort(r) && bkRomi(r, b.bk, null);
  if (Q && Q.qiya) { // Binokordagi chegaralar (qiyshiq.js: KAM, CHIZIQ, QOLSIN, YON) tashqi yuzada, devor qalinligi hisobga olingan
    const L = Math.round(Q.L * 1000), B = Math.round(Q.B * 1000), qol = (s: string) => L - Q.qiya!.filter(q => q.t[0] === s).reduce((s, q) => s + q.x, 0); if (Q.qiya.some(q => q.x < 1500 || q.y < 1500 || Math.hypot(q.x, q.y) < 3500)) return 'Bu binoning qiya burchagi Binokor uchun juda kichik';
    return Math.min(qol('K'), qol('H')) < 6500 || Q.qiya.some(q => q.y < B && B - q.y < 3500) || B < 6000 ? 'Bu qiyshiq bino Binokor uchun juda ensiz' : null;
  }
  if (!bkTort(r)) return bkBurchaklar(r).length === 4 ? 'Qiyshiq burchakli bino hali Binokorda ochilmaydi' : 'Bu shakldagi bino hali Binokorda ochilmaydi';
  return null;
}
function qavat(P: RulePlan, T: (p: XY) => P2): BkQavat {
  const R = (r: XY[]) => r.map(T), orta = (l: [XY, XY]): XY => [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2], ichida = (r: XY[], p: XY) => { const x = r.map(q => q[0]), y = r.map(q => q[1]); return p[0] > Math.min(...x) - 0.1 && p[0] < Math.max(...x) + 0.1 && p[1] > Math.min(...y) - 0.1 && p[1] < Math.max(...y) + 0.1; };
  return {
    xona: [...P.apts.map(a => ({ t: 'kv', r: R(a.ring), e: T(a.door), n: a.rooms })), ...P.rooms.map(q => ({ t: q.kind, r: R(q.ring), e: T(q.door) }))],
    yol: P.mop.map(R), zina: P.stairs.map(R),
    lift: P.lifts.map((l, i) => { const E = P.liftDoors ?? [], e = [E[i], ...E].find(z => z && ichida(l, orta(z))); return { r: R(l), ...(e ? { e: T(orta(e)) } : {}) }; }),
  };
}
/**
 * Hovli qaysi tomonda: binoning uzun tomonlaridan kvartal chegarasidan uzoqrogʻi oldidagi nuqta. Kvartira rejasi hovlini butun uchastkaning markazidan oladi,
 * bir nechta kvartalli loyihada bu teskari tomon boʻlib chiqishi mumkin — fasad nomlari (koʻcha, hovli) esa joydagidek boʻlishi kerak. Farqi 3 m dan kam boʻlsa null
 */
export function bkHovli(r: XY[], kvartallar: { rings: XY[][] }[]): XY | null {
  const c = bkTort(r), qr = c ? null : bkQiyaRomi(r, null); if (!c && !qr) return null; const P: XY[] = c ? c.map(i => r[i]) : [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => bkDunyo(qr!, x * qr!.L * 1000, y * qr!.B * 1000)), m: XY = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2], k = kvartallar.find(q => pointIn(m, q.rings)); if (!k) return null;
  const uz = (j: number) => Math.hypot(P[(j + 1) % 4][0] - P[j][0], P[(j + 1) % 4][1] - P[j][1]), J = qr ? [0, 2] : Math.abs(uz(0) - uz(1)) < 0.05 ? [0, 1, 2, 3] : uz(0) > uz(1) ? [0, 2] : [1, 3];
  const T = J.map(j => { const o: XY = [(P[j][0] + P[(j + 1) % 4][0]) / 2, (P[j][1] + P[(j + 1) % 4][1]) / 2]; return { d: ringD(o, k.rings[0]), o }; }).sort((a, b) => a.d - b.d), koch = T[0], h = T[T.length - 1];
  return h.d - koch.d < 3 ? null : [2 * m[0] - koch.o[0], 2 * m[1] - koch.o[1]];
}
/** rejaning asosiy oʻqlari va qavatlari Binokor koordinatasida (mm) */
function rejadan(pl: SecPlan | null, R: BkRom, T: (p: XY) => P2, L: number, B: number): Pick<BkPaket, 'ox' | 'oy' | 'kar' | 'q'> {
  const P = pl?.layout.plan ?? null, ox = new Set<number>(), oy = new Set<number>();
  for (const g of pl?.grid?.blocks ?? []) for (const [A, W, w] of [[g.x, g.U, (g.v0 + g.v1) / 2], [g.y, g.V, (g.u0 + g.u1) / 2]] as const) for (const a of A) {
    if (a.kind === 'sub') continue; const Z = W === g.U ? g.V : g.U, q = T([W[0] * a.pos + Z[0] * w, W[1] * a.pos + Z[1] * w]); (Math.abs(W[0] * R.u[0] + W[1] * R.u[1]) > 0.7 ? ox : oy).add(Math.abs(W[0] * R.u[0] + W[1] * R.u[1]) > 0.7 ? q[0] : q[1]);
  }
  const oraliq = (S: Set<number>, uz: number) => [...S].filter(v => v > 300 && v < uz - 300).sort((p, q) => p - q);
  return { ox: oraliq(ox, L), oy: oraliq(oy, B), kar: pl?.grid?.system === 'frame' ? 1 : 0, q: P && pl ? { L2: qavat(P, T), L1: qavat(floorVariant(P, pl.f0 > 0 ? 'ground' : 'first', pl.layout.mods), T) } : null };
}
/** Halqa uchun reja: bino shu joyda, shu enda, ichki doirasi 5 m boʻladigan uzunlikda, ikki uchi qoʻshniga tegib turgandek (halqada uchi yoʻq). Radius qoidasi public/binokor/egri.js dagi bilan bitta */
const HALQA_ICHKI = 5000, HALQA_UZUN = 90000, DEVOR = 200;
function halqaRejasi(doc: Project, b: Building, R: BkRom): BkPaket['halqa'] {
  const B = Math.round(R.B * 1000), kerak = Math.ceil(2 * Math.PI * ((B - 2 * DEVOR) / 2 + DEVOR + HALQA_ICHKI) / 100) * 100 + 2 * DEVOR, L = Math.max(kerak, Math.round(R.L * 1000)); if (L > HALQA_UZUN + 2 * DEVOR || B > 18000) return undefined;
  const soat = (r: XY[]) => signedArea(r) < 0 ? r.reverse() : r;   // reja konturni soatga teskari kutadi, aks holda xonadonga deraza yozilmaydi va hammasi 1 xonali chiqadi
  const fr = frame(doc.origin), Q: BkRom = { ...R, L: L / 1000, O: [0, 1].map(i => R.O[i] - R.u[i] * (L / 1000 - R.L) / 2) as XY }, bino = (id: string, x0: number, x1: number): Building => ({ ...b, id, bk: undefined, planEdit: undefined, tiers: undefined, footprint: soat(([[x0, 0], [x1, 0], [x1, B], [x0, B]] as const).map(([x, y]) => bkDunyo(Q, x, y))).map(fr.toGeo) });
  const hovli = ([[-1000, -20000], [1000, -20000], [0, -22000]] as const).map(([x, y]) => fr.toGeo(bkDunyo(Q, L / 2 + x, y))), d2: Project = { ...doc, nbrs: [], buildings: [bino(b.id, 0, L), bino('halqa-c', -8000, 0), bino('halqa-o', L, L + 8000)], ...(doc.site ? { site: { ...doc.site, rings: [hovli] } } : {}) };
  const pl = binoRejasi(d2, b.id), r = pl && rejadan(pl, Q, bkRejaga(Q), L, B); return r?.q ? { ...r, L, berk: { O: 1, C: 1 }, tut: { O: 0, C: 0 } } : undefined;
}
/** Binoni Binokorga tayyorlash. pl — uning kvartira rejasi (planApartments); yoʻq boʻlsa faqat oʻqlar va qavatlar yuboriladi. t — hozirgi vaqt */
export function bkPaket(doc: Project, b: Building, pl: SecPlan | null, nom: string, t: number): BkPaket | null {
  const fr = frame(doc.origin), r = b.footprint.map(fr.toLocal); if (bkTosiq(r, b)) return null;
  const hamma = doc.buildings.flatMap(x => x.footprint).map(fr.toLocal), marka: XY = [hamma.reduce((s, p) => s + p[0], 0) / hamma.length, hamma.reduce((s, p) => s + p[1], 0) / hamma.length];
  const R = bkRomi(r, b.bk, bkHovli(r, computePlan(doc).blocks) ?? pl?.court ?? marka), bor = bkShakl(b, r) ? b.bk : undefined; if (!R) return null;
  const egri = R.egri, kont = R.kont, T = bkRejaga(R), LV = bLevels(doc.settings, b), mm = (v: number) => Math.round(v * 1000), L = mm(R.L), B = mm(R.B);
  const reja = rejadan(egri || kont ? null : pl, R, T, L, B);   // egilgan rejadan toʻgʻri oʻqlar oʻqilmaydi: loyihasi bu qurilmada boʻlmasa, faqat hajmi ochiladi
  const kdev = kont ? { O: kont.h[1], C: kont.h[3] } : null, kegri = (x: number) => !!kdev && Math.abs(kdev[x > 0 ? 'O' : 'C']) >= 100;   // egilgan yon tomonga qoʻshni tegmaydi, u oynasiz ham boʻlmaydi
  const yon = (x: number): 0 | 1 => { if (egri || kegri(x)) return 0; const m = (pl?.layout.mods ?? []).filter(q => { const k = T([(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2]); return Math.abs(k[0] - x) < 200; }); return m.length ? (m.every(q => q.blind) ? 1 : 0) : 1; };
  const oxiri = (): 0 | 1 => { const m = (pl?.layout.mods ?? []).filter(q => Math.abs(T([(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2])[1]) < 200); return m.length ? (m.every(q => q.blind) ? 1 : 0) : 1; }, lsh = R.lsh, uchi = lsh && (lsh.t === 'O' ? [0, lsh.x] : [lsh.x, L]);   // hovli qanotining uchi
  // yon uch qiya kesilgan boʻlsa: yon devorning qolgani va qiya devorning oʻzi oynasizmi
  const qiya = R.qiya, qk = (s: 'O' | 'C') => qiya?.find(q => q.t[1] === s), devori = (s: 'O' | 'C') => B - (qk(s)?.y ?? 0);
  const qiyaBerk = (s: 'O' | 'C'): 0 | 1 => { const q = qk(s); if (!q) return 0; const X = s === 'O' ? L : 0, i = s === 'O' ? -1 : 1, A: P2 = [X + i * q.x, q.t[0] === 'K' ? B : 0], E: P2 = [X, q.t[0] === 'K' ? B - q.y : q.y], l = Math.hypot(E[0] - A[0], E[1] - A[1]), m = (pl?.layout.mods ?? []).filter(z => { const p = T([(z.a[0] + z.b[0]) / 2, (z.a[1] + z.b[1]) / 2]), t = ((p[0] - A[0]) * (E[0] - A[0]) + (p[1] - A[1]) * (E[1] - A[1])) / l; return t > 0 && t < l && Math.abs((p[0] - A[0]) * (E[1] - A[1]) - (p[1] - A[1]) * (E[0] - A[0])) / l < 200; }); return m.length && m.every(z => z.blind) ? 1 : 0; };
  // yon devorning yarmidan koʻpiga boshqa binoning devori tegib tursa, u tomon — qoʻshni
  const atrof = egri ? [] : doc.buildings.filter(x => x !== b && x.id !== b.id).map(x => x.footprint.map(p => T(fr.toLocal(p))));
  const tegadi = (x: number): 0 | 1 => { if (kegri(x)) return 0; let s = 0; for (const N of atrof) N.forEach((p, i) => { const q = N[(i + 1) % N.length]; if (Math.abs(p[0] - x) < 400 && Math.abs(q[0] - x) < 400) s += Math.max(0, Math.min(B, Math.max(p[1], q[1])) - Math.max(0, Math.min(p[1], q[1]))); }); return s > (kont ? kont.q[3] + 2 * DEVOR : lsh && (lsh.t === 'O') === (x > 0) ? B - lsh.y : devori(x > 0 ? 'O' : 'C') || Infinity) / 2 ? 1 : 0; };
  const uchTegadi = (): 0 | 1 => { let s = 0; if (uchi) for (const N of atrof) N.forEach((p, i) => { const q = N[(i + 1) % N.length]; if (Math.abs(p[1]) < 400 && Math.abs(q[1]) < 400) s += Math.max(0, Math.min(uchi[1], Math.max(p[0], q[0])) - Math.max(uchi[0], Math.min(p[0], q[0]))); }); return uchi && s > (uchi[1] - uchi[0]) / 2 ? 1 : 0; };
  const tut = { O: tegadi(L), C: tegadi(0), ...(lsh ? { H: uchTegadi() } : {}) }, halqa = reja.q && !egri && !kont && !lsh && !qiya && !tut.O && !tut.C ? halqaRejasi(doc, b, R) : undefined;
  return {
    v: 1, t: Math.max(t, (b.bk?.t ?? 0) + 1), id: bkId(doc.id, b), p: doc.id, b: b.id, loyiha: doc.name, nom, i: R.c[0], dir: R.dir, L, B, n: b.floors, h1: mm(LV.fh1), h: mm(b.floors > 1 ? LV.at(2) - LV.at(1) : LV.fh1), nonRes: b.nonRes,
    ...reja, berk: { O: yon(L), C: yon(0), ...(lsh ? { H: oxiri() } : {}), ...(qk('O') ? { Q: qiyaBerk('O') } : {}), ...(qk('C') ? { R: qiyaBerk('C') } : {}) }, tut, ...(halqa ? { halqa } : {}), ...(lsh ? { lsh } : {}), ...(qiya ? { qiya } : {}), ...(egri ? { egri } : {}), ...(kont ? { kont } : {}),
    um: Math.round(binoMaydoni(b, r)), xon: bkXonadon(b, r) ?? (pl ? floorParts(pl).reduce((s, x) => s + x.layout.apts.length * (x.f1 - x.f0), 0) : 0),
    ...(b.mat ? { mat: b.mat } : {}), ...(b.col ? { col: b.col } : {}), ...(b.win ? { win: b.win } : {}), ...(b.bal ? { bal: b.bal } : {}), ...(b.roof ? { tom: b.roof } : {}), ...(bor ? { iz: bor.iz, x: bor.x, y0: bor.y0 } : {}), ...(pl?.edited === 'binokor' ? { rj: 1 as const } : {}),
  };
}

/* ================= qaytish: Binokor → Master reja ================= */
/** Binokor qaytargan natija (localStorage orqali keladi) */
export interface BkNatija extends Bk { v: 1; p: string; b: string; /** Master rejadagi oyoq izidan chapga-oʻngga va hovliga-koʻchaga surilgani, mm */ dx: number; dy: number; /** 1-qavat va andoza qavat balandligi */ h1: number; h: number }
export function bkNatija(d: any): BkNatija | null {
  const y = d && d.v === 1 ? bkYengil(d.y) : null; if (!y || ![d.id, d.p, d.b].every(v => typeof v === 'string' && v) || ![d.L, d.B, d.x, d.y0, d.dx, d.dy, d.h1, d.h, d.t].every(son) || d.L < 3000 || d.B < 3000 || d.L > 200000 || d.B > 200000 || !Number.isInteger(d.i) || d.i < 0 || (d.dir !== 1 && d.dir !== -1) || typeof d.iz !== 'string' || !IZ.test(d.iz)) return null;
  const lsh = bkLshOqi(d.lsh, d.L, d.B); if (lsh === null) return null; const qiya = bkQiyaOqi(d.qiya, d.L, d.B); if (qiya === null || lsh && qiya) return null; const egri = bkEgriOqi(d.egri, d.L, d.B); if (egri === null || egri && (lsh || qiya)) return null; const kont = bkKontOqi(d.kont, d.L, d.B); if (kont === null || kont && (lsh || qiya || egri)) return null;
  const j = d.j ? bkReja(d.j) : null; return { v: 1, ...(lsh ? { lsh } : {}), ...(qiya ? { qiya } : {}), ...(egri ? { egri } : {}), ...(kont ? { kont } : {}), id: d.id, p: d.p, b: d.b, y, i: d.i, dir: d.dir, L: d.L, B: d.B, x: d.x, y0: d.y0, dx: d.dx, dy: d.dy, h1: d.h1, h: d.h, iz: d.iz, t: d.t, ...(j ? { j } : {}) };
}
/** Natijani binoga qoʻyish: oʻzgargan maydonlar (updateBuilding uchun). Oʻlcham oʻzgarmagan boʻlsa, oyoq izi aynan joyida qoladi */
export function bkQabul(doc: Pick<Project, 'origin' | 'settings'>, b: Building, N: BkNatija): Partial<Building> | null {
  const fr = frame(doc.origin), r = b.footprint.map(fr.toLocal), k = b.bk && bkShakl(b, r) ? b.bk : N, R = k.i < r.length ? bkRomi(r, k === N ? { i: N.i, dir: N.dir } : k, null) : null; if (!R) return null;
  const { dx, dy } = N, ozg = Math.abs(dx) > 20 || Math.abs(dy) > 20 || Math.abs(N.L - R.L * 1000) > 20 || Math.abs(N.B - R.B * 1000) > 20 || !!N.lsh !== !!R.lsh || !!N.lsh && !!R.lsh && (N.lsh.t !== R.lsh.t || Math.abs(N.lsh.x - R.lsh.x) > 20 || Math.abs(N.lsh.y - R.lsh.y) > 20) || !qiyaBir(N.qiya, R.qiya, 20) || !egriBir(N.egri, R.egri, 5) || !kontBir(N.kont, R.kont, 20), n = bkQavati(N.y), burchakli = !!(N.lsh || R.lsh || N.qiya || R.qiya || N.egri || R.egri || N.kont || R.kont);
  const O = bkDunyo(R, dx, dy), Q: BkRom = { ...R, O, L: N.L / 1000, B: N.B / 1000 }, burchak: P2[] = N.lsh ? bkLNuqta(N.L, N.B, N.lsh, R.dir) : N.qiya ? bkQiyaNuqta(N.L, N.B, N.qiya, R.dir) : N.egri ? bkEgriNuqta(N.L, N.B, N.egri, R.dir) : N.kont ? bkKontNuqta(N.kont, R.dir) : R.dir === 1 ? [[0, 0], [N.L, 0], [N.L, N.B], [0, N.B]] : [[0, 0], [0, N.B], [N.L, N.B], [N.L, 0]];
  // oyoq izi: burchaklar oʻz raqamida qoladi, orasidagi (toʻgʻri chiziqdagi) nuqtalar yangi tomonga nisbati bilan koʻchadi
  // L shaklida va qiya kesilgan binoda (yoki shakl toʻrtburchakdan shularga, shulardan toʻrtburchakka oʻtganda) kontur burchaklardan yangidan quriladi, birinchi burchagi — ramkaniki
  const footprint: Ring = ozg && burchakli ? burchak.map(p => fr.toGeo(bkDunyo(Q, ...p))) : ozg ? r.map((p, i): LngLat => { const k = R.c.indexOf(i); if (k >= 0) return fr.toGeo(bkDunyo(Q, ...burchak[k])); const t = bkRejaga(R)(p); return fr.toGeo(bkDunyo(Q, t[0] * N.L / (R.L * 1000), t[1] * N.B / (R.B * 1000))); }) : b.footprint;
  const fh1 = bLevels(doc.settings, { ...b, floors: n, gh: undefined, bk: undefined }).fh1, gh = Math.abs(fh1 * 1000 - N.h1) > 20 ? N.h1 / 1000 : undefined;
  // 1-qavat: Binokorda doʻkonga aylangan boʻlsa — noturar, doʻkonlar kvartiraga aylangan boʻlsa — turar qavat
  const xon1 = N.y.q[0][6], nonRes = b.nonRes === 1 && xon1 > 0 && useDef(b.use).res > 0 ? 0 : b.nonRes === 0 && !xon1 && N.y.s.savdo > 0 && N.y.s.xon > 0 ? 1 : Math.min(n, b.nonRes);
  return { ...(ozg ? { footprint } : {}), ...(n !== b.floors ? { floors: n } : {}), ...(nonRes !== b.nonRes ? { nonRes } : {}), ...(gh !== b.gh ? { gh } : {}), ...(N.j && b.planEdit ? { planEdit: undefined } : {}),
    bk: { id: N.id, y: N.y, i: ozg && burchakli ? 0 : R.c[0], dir: R.dir, ...(N.lsh ? { lsh: N.lsh } : {}), ...(N.qiya ? { qiya: N.qiya } : {}), ...(N.egri ? { egri: N.egri } : {}), ...(N.kont ? { kont: N.kont } : {}), L: N.L, B: N.B, x: N.x, y0: N.y0, iz: N.iz, t: N.t, ...(N.j ? { j: N.j } : {}) } };
}
