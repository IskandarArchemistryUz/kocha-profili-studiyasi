/**
 * «Qatlamlarga ajratish» uchun loyiha modeli: chizma qaysi varaqlardan iborat va har varaqda nima bor.
 * Hamma narsa Lab hisobidan olinadi (daha rejasi, koʻcha geometriyasi, hovli landshafti, qavat sathlari) — bu yerda yangi hisob yoʻq,
 * faqat uchastka oʻqlariga burish va raqamlarni yozish. Maʼlumoti yoʻq varaq chiqmaydi.
 * Koordinata: x — uchastkaning uzun tomoni boʻylab, y — qisqa tomoni boʻylab, boshi oʻrtada, metr.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import { frame, obb2, polyArea, signedArea, type XY } from '../core/geo';
import type { Building, LngLat, Project } from '../core/doc';
import { computePlan, pointIn, safeUnion } from '../core/plan';
import { profileById } from '../core/profiles';
import { bLevels } from '../core/levels';
import { tierParts } from '../core/tiers';
import { seams } from '../core/seams';
import { useDef } from '../core/uses';
import { buildingGfa } from '../core/derive';
import { landscape, landscapeCached, type Yard } from '../core/landscape';
import { endShapes } from '../core/streetends';
import { existTrees, streetTrees } from '../core/treespots';
import { bufferLocal, hatchSegs, isActive, LIMIT_NAMES, OBJ_BY, SUV_NAMES, type Limit } from '../core/limits';
import { suvEn } from '../core/pasport';
import { markLines } from '../core/parkplan';
import { clipLineToRings, CURB_R, CURB_R_RECON, projectStreetsGeo, type StreetIn } from '../scene/streets3d';
import { bgOverlay } from '../bogshunos/mroverlay';
import { getLang, tr } from '../i18n';
import { fmt } from '../ui/dom';
import { halqa, type Daraxt, type Hajm, type Kesma } from './chizuvchi';
import type { RangNom } from './rang';
import { qatlamBor } from './bor';

export type QId = 'mavjud' | 'kocha' | 'daha' | 'hovli' | 'bino';
/** Boʻyalgan yuza: koʻpburchaklar yoki tayyor uchburchaklar. ust — soyadan keyin qoʻyiladi (bino izi) */
export interface Yuza { rang: RangNom; z: number; p?: XY[][][]; uch?: number[]; ust?: true }
/** yoyilgan — faqat qatlamlar ajralganda koʻrinadi (koʻcha tagidagi kanal) */
export interface Chizgi { rang: RangNom; s: Kesma[]; w: number; op?: number; uzuq?: XY; yoyilgan?: true }
/** qavat — qavat chiziqlari balandligi; chok — shu tomoni boʻyi teng qoʻshni seksiyaga tegib turadi; mavjud — saqlanadigan eski bino */
export interface QBino extends Hajm { qavat: number[]; chok: boolean[]; mavjud?: true }
export interface Qatlam { id: QId; nom: string; sonlar: string[]; yuza: Yuza[]; chiziq: Chizgi[]; daraxt: Daraxt[]; /** bogʻ belgisi: mayda daraxtlar */ mayda?: Daraxt[]; bino: QBino[] }
export interface QModel { nom: string; site: XY[][]; qatlamlar: Qatlam[] }
export interface ModelOpts {
  /** uchastkadagi mavjud binolar va atrof yoʻllari (sahna konteksti yuklangan boʻlsa), loyiha boshiga nisbatan metrda */
  mavjud?: { id: number; rings: XY[][]; h: number }[]; yollar?: StreetIn[];
}

type P = XY[][][];
const yop = (r: XY[]): XY[] => [...r, r[0]], och = (m: MultiPolygon): P => m.map(p => p.map(r => r.slice(0, -1).map(q => [q[0], q[1]] as XY)));
const mp = (p: P): Polygon[] => p.filter(r => r[0]?.length > 2).map(r => r.filter(q => q.length > 2).map(yop));
/** Koʻpburchaklar amali; kutubxona yiqilsa — asl shakl (varaq chegarasidan chiqqanini chizma oʻzi kesadi) */
const amal = (nima: 'intersection' | 'difference', a: P, b: P): P => { const A = mp(a), B = mp(b); if (!A.length) return []; if (!B.length) return nima === 'difference' ? a : []; try { return och(polygonClipping[nima](A, B)); } catch { return a; } };
const jami = (p: P): number => p.reduce((s, r) => s + polyArea(r), 0), uzunlik = (l: XY[]): number => l.reduce((s, p, i) => i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
const kesmalar = (l: XY[], z: number): Kesma[] => l.slice(1).map((b, i): Kesma => [l[i][0], l[i][1], z, b[0], b[1], z]);
/** Bir toʻgʻri chiziqdagi ortiqcha nuqtalarsiz, soat miliga teskari halqa */
const toza = (r: XY[]): XY[] => {
  const o = r.filter((p, i) => { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L > .02; });
  const q = o.length > 2 ? o : r; return signedArea(q) < 0 ? [...q].reverse() : q;
};
const chetgacha = (p: XY, rings: XY[][]): number => { let m = Infinity; for (const r of rings) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1])); } return m; };
/** Daraxt: toj radiusi 2,4–3,3 m, qator bir xil koʻrinmasin uchun tartibi bilan almashadi */
const daraxt = (p: XY, i: number): Daraxt => { const r = 2.4 + i * 7 % 10 / 10; return [p[0], p[1], r, r + 1.5]; };

/* ---------- raqamlar ---------- */
/** Qatorning oʻzi boʻlinmasin (son birligidan ajralmaydi) */
const yaxlit = (s: string): string => s.replace(/ /g, '\u00a0');
/** «3 улицы», «1 street»: shakllari lugʻatda «|» bilan yozilgan (bitta | bir nechta | koʻp), tilning oʻz qoidasi tanlaydi */
const dona = (n: number, kalit: string): string => { const f = tr(kalit).split('|'), k = new Intl.PluralRules(getLang()).select(n); return f[Math.min(f.length - 1, k === 'one' ? 0 : k === 'few' ? 1 : 2)].replace('{n}', fmt(n)); };
const yuzaSon = (m2: number): string => tr(m2 >= 1e4 ? `${fmt(m2 / 1e4, 2)} ga` : `${fmt(m2)} m²`), metr = (m: number): string => tr(`${fmt(m)} m`);

export function qatlamModel(doc: Project, o: ModelOpts = {}): QModel | null {
  if (!qatlamBor(doc)) return null;
  /* ---------- uchastka oʻqlari ---------- */
  const fr = frame(doc.origin), L = (r: LngLat[]): XY[] => r.map(fr.toLocal), binolar = doc.buildings.filter(b => b.floors > 0), kochalar = doc.streets.filter(s => s.axis.length > 1).map(s => ({ ...s, o: L(s.axis) }));
  const asos = doc.site ? doc.site.rings.map(L) : [[...binolar.flatMap(b => L(b.footprint)), ...kochalar.flatMap(s => s.o)]], u = obb2(asos[0]).U, k = u[0] < -1e-6 || Math.abs(u[0]) <= 1e-6 && u[1] < 0 ? -1 : 1, c = u[0] * k, s = u[1] * k;
  const bur = (p: XY): XY => [p[0] * c + p[1] * s, p[1] * c - p[0] * s], q0 = asos[0].map(bur), chet = (i: 0 | 1): [number, number] => q0.reduce((m, p) => [Math.min(m[0], p[i]), Math.max(m[1], p[i])], [Infinity, -Infinity]), [x0, x1] = chet(0), [y0, y1] = chet(1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const B = (p: XY): XY => { const q = bur(p); return [q[0] - mx, q[1] - my]; }, G = (r: LngLat[]): XY[] => L(r).map(B), BP = (p: P): P => p.map(r => r.map(h => h.map(B)));
  const X = mx - x0 + 12, Y = my - y0 + 12, site: XY[][] = doc.site ? asos.map((r, i) => { const t = toza(r.map(B)); return i ? t.reverse() : t; }) : [[[-X, -Y], [X, -Y], [X, Y], [-X, Y]]];
  const ichida = (p: XY): boolean => pointIn(p, site), kes = (p: P): P => amal('intersection', p, [site]), plan = computePlan(doc), yol = kes(BP(plan.corridors)), yoldami = (p: XY): boolean => yol.some(r => pointIn(p, r));

  /* ---------- binolar ---------- */
  const mavjudlar = (o.mavjud ?? []).filter(b => b.rings[0]?.length > 2), saqla = new Set(doc.keep);
  const eski = (l: typeof mavjudlar): QBino[] => l.map(b => ({ r: toza(b.rings[0].map(B)), z0: 0, h: b.h, tur: 0, qavat: [], chok: [], mavjud: true }));
  const hajm = (b: Building): QBino[] => {
    const l = bLevels(doc.settings, b), ijt = useDef(b.use).group === 'Ijtimoiy', nr = Math.min(b.nonRes, b.floors);
    return tierParts(L(b.footprint), b.floors, b.tiers).map(t => ({ r: toza(t.ring.map(B)), z0: l.at(t.f0), h: l.at(t.f1), tur: ijt ? 2 : nr > 0 ? 1 : 0, ...(nr > 0 && !ijt ? { past: l.at(nr) } : {}), qavat: Array.from({ length: t.f1 - t.f0 - 1 }, (_, i) => l.at(t.f0 + 1 + i)), chok: [] }));
  };
  const choklar = (l: QBino[]): QBino[] => { const S = seams(l.map(b => ({ ring: b.r, base: b.z0, top: b.h }))); l.forEach((b, i) => { b.chok = b.r.map((_, j) => Math.abs(S[i].edgeTop[j] - b.h) < .6); }); return l; };
  const hajmlar = choklar([...binolar.flatMap(hajm), ...eski(mavjudlar.filter(b => saqla.has(b.id)))]);

  /* ---------- hovlilar va daraxtlar ---------- */
  const yards: Yard[] = doc.settings.yards && doc.site ? bgOverlay(doc, landscapeCached(doc) ?? landscape(doc), fr) : [], tomda = new Set(yards.map(y => y.roofOf));
  const izlar: P = [...binolar.filter(b => !tomda.has(b.id)).map(b => [toza(G(b.footprint))]), ...eski(mavjudlar.filter(b => saqla.has(b.id))).map(b => [b.r])];   // tomida hovlisi bor stilobat hovlini yopmasin
  const bor = existTrees(doc), qoladi = bor.pts.map(B).filter(ichida), terak = (l: XY[]): Daraxt[] => l.map(daraxt);

  const varaq: Qatlam[] = [], qosh = (id: QId, nom: string, sonlar: string[], q: Partial<Qatlam>): void => { varaq.push({ id, nom: tr(nom), sonlar: sonlar.filter(Boolean).map(yaxlit), yuza: [], chiziq: [], daraxt: [], bino: [], ...q }); };

  /* ---------- 1. mavjud holat ---------- */
  const m = mavjudHolat(doc.limits ?? [], G, site, kes), daraxtlar = (doc.treeInv ?? []).filter(t => !t.atrof).map(t => B(fr.toLocal(t.at))).filter(ichida), eskiBino = choklar(eski(mavjudlar));
  const sanoq = [eskiBino.length ? dona(eskiBino.length, '{n} ta bino') : '', daraxtlar.length ? dona(daraxtlar.length, '{n} daraxt') : ''].filter(Boolean).join(', ');
  if (m.sonlar.length || sanoq) qosh('mavjud', 'Mavjud holat', [...m.sonlar.slice(0, sanoq ? 1 : 2), sanoq], { yuza: m.yuza, chiziq: m.chiziq, mayda: m.mayda, daraxt: terak(daraxtlar), bino: eskiBino });

  /* ---------- 2. koʻchalar ---------- */
  if (kochalar.length) {
    const g = projectStreetsGeo(kochalar.map(s => ({ id: s.id, axis: s.o, parts: profileById(s.profile).parts })), () => 0, o.yollar ?? [], { site: doc.site ? asos : undefined, rounds: endShapes(doc), curbR: doc.settings.recon ? CURB_R_RECON : CURB_R }), uchlar = endShapes(doc).filter(e => e.kind !== 'halqa');
    const tekis = (rang: RangNom, z: number, ...nom: string[]): Yuza => ({ rang, z, uch: nom.flatMap(n => { const a = g.layers[n] ?? [], u: number[] = []; for (let i = 0; i < a.length; i += 3) u.push(...B([a[i], -a[i + 2]])); return u; }) });
    const shakl = (rang: RangNom, z: number, r: (XY[] | undefined | false)[]): Yuza => ({ rang, z, p: r.filter((x): x is XY[] => !!x).map(x => [x.map(B)]) });
    const ekilgan = streetTrees(g.trees, uchlar, doc.site ? asos : null, yards.flatMap(y => y.z ? [] : (y.fire?.cross ?? []).map(p => p[0]))).filter(p => !bor.near(p)).map(B), hammasi = [...ekilgan, ...qoladi.filter(yoldami)];
    qosh('kocha', 'Koʻchalar', [`${dona(kochalar.length, '{n} ta koʻcha')}, ${metr(kochalar.reduce((t, s) => t + uzunlik(s.o), 0))}`, hammasi.length ? dona(hammasi.length, '{n} daraxt') : ''], {
      yuza: [{ rang: 'yol', z: .02, p: yol }, tekis('yol', .03, 'trotuar'), tekis('yashil', .06, 'yashil'), tekis('parkovka', .07, 'parkovka'), tekis('qatnov', .08, 'qatnov'), tekis('qatnov', .082, 'avtobus', 'tramvay'), tekis('parkovka', .083, 'velo'),
        shakl('yol', .085, uchlar.map(e => e.outer)), shakl('qatnov', .09, uchlar.map(e => e.carriage)), shakl('yashil', .095, uchlar.map(e => !e.paint && e.island)), shakl('yol', .095, uchlar.map(e => !!e.paint && e.island)), tekis('chiziq', .1, 'chiziq')],
      chiziq: [{ rang: 'nozik', w: .7, s: halqa(yol, .11) }, { rang: 'nozik', w: .7, uzuq: [3, 3], s: halqa(izlar, .13), yoyilgan: true }], daraxt: terak(hammasi),
    });
  }

  /* ---------- 3. hovlilar; ular hali yoʻq boʻlsa — dahalar ---------- */
  const iz: Pick<Qatlam, 'yuza' | 'chiziq'> = { yuza: [{ rang: 'varaq', z: .18, p: izlar, ust: true }], chiziq: [{ rang: 'xira', w: .7, s: halqa(izlar, .2) }] }, ochiqSuv = amal('difference', m.ochiq, yol), quvur = amal('intersection', m.ochiq, yol).filter(p => polyArea(p) > 2);
  const suvYuza: Yuza = { rang: 'suv', z: .13, p: ochiqSuv }, suvOsti: Chizgi[] = quvur.length ? [{ rang: 'suv', w: .8, uzuq: [3, 3], s: halqa(quvur, .05), yoyilgan: true }] : [], hovlida = qoladi.filter(p => !yoldami(p));
  if (yards.length) {
    const oyin = (t: Yard['play'][number]['kind'][]): P => yards.flatMap(y => y.play.filter(p => t.includes(p.kind)).map(p => [p.ring])), jihoz = yards.flatMap(y => [...y.play.flatMap(p => p.kit ?? []), ...(y.kit ?? [])]), sport = yards.flatMap(y => y.sport ?? []), suzish = sport.filter(p => p.k === 'basseyn');
    const turar = (doc.garages ?? []).filter(g => g.kind === 'yer_usti'), joylar = turar.flatMap(g => markLines((g.stalls ?? []).map(L), (g.aisles ?? []).map(L))), yongin = yards.flatMap(y => y.fire ? [...y.fire.lane, ...(y.fire.turns ?? [])] : []), hovliBor = new Set(yards.map(y => y.block));
    const qatlamlar: [RangNom, P][] = [['qoplama', yards.flatMap(y => y.paving)], ['maysa', [...yards.flatMap(y => y.green), ...plan.blocks.filter((b, i) => !hovliBor.has(i) && /^(yashil|himoya)$/.test(b.use)).map(b => b.rings)]], ['yolak', yards.flatMap(y => y.paths)], ['qoplama', yongin],
      ['xojalik', oyin(['xojalik'])], ['tajriba', oyin(['tajriba', 'kattalar'])], ['bolalar', oyin(['bolalar'])], ['sport', [...oyin(['sport']), ...sport.filter(p => p.k !== 'basseyn').map(p => [p.ring])]], ['suv', suzish.map(p => [p.ring])], ['qum', jihoz.filter(p => p.c === 'qum' && p.f).map(p => [p.f!])], ['yashil', jihoz.filter(p => (p.c === 'gul' || p.c === 'ekin') && p.f).map(p => [p.f!])]];
    const avto: [RangNom, P][] = [['parkovka', turar.map(g => [L(g.ring)])], ['maysa', turar.flatMap(g => (g.islands ?? []).map(r => [L(r)]))]];
    const oq = [...jihoz.filter(p => p.c === 'oq' && p.l).map(p => p.l!), ...sport.filter(p => p.k !== 'basseyn').flatMap(p => p.lines), ...joylar].flatMap(l => kesmalar(l.map(B), .24));
    const ekilgan = [...yards.flatMap(y => y.trees), ...turar.flatMap(g => (g.trees ?? []).map(fr.toLocal))].filter(p => !bor.near(p)).map(B).filter(ichida), hammasi = [...ekilgan, ...hovlida], maydoncha = yards.reduce((t, y) => t + y.play.filter(p => p.kind !== 'xojalik' && p.kind !== 'tajriba').length + (y.sport?.length ?? 0), 0);
    qosh('hovli', 'Hovlilar', [maydoncha ? dona(maydoncha, '{n} ta maydoncha') : '', hammasi.length ? dona(hammasi.length, '{n} daraxt') : ''], {
      yuza: [...[...qatlamlar, ...avto].filter(q => q[1].length).map(([rang, p], i): Yuza => ({ rang, z: .02 + i * .008, p: BP(p) })), ...(ochiqSuv.length ? [suvYuza] : []), ...iz.yuza],
      chiziq: [...iz.chiziq, { rang: 'nozik', w: .7, s: halqa(BP(yards.flatMap(y => (y.fences ?? []).map(r => [r]))), .2) }, { rang: 'oq', w: .8, s: oq }, ...suvOsti].filter(q => q.s.length) as Chizgi[], daraxt: terak(hammasi),
    });
  } else if (plan.blocks.length > 1) {
    const yam = (p: boolean): P => BP(plan.blocks.filter(b => /^(yashil|himoya|sport)$/.test(b.use) === p).map(b => b.rings));
    qosh('daha', 'Dahalar', [`${dona(plan.blocks.length, '{n} ta daha')}, ${yuzaSon(plan.blocks.reduce((t, b) => t + b.area, 0))}`, hovlida.length ? dona(hovlida.length, '{n} daraxt') : ''], {
      yuza: [{ rang: 'yol', z: .02, p: yam(false) }, { rang: 'maysa', z: .02, p: yam(true) }, suvYuza, ...iz.yuza], chiziq: [{ rang: 'xira', w: .7, s: halqa(BP(plan.blocks.map(b => b.rings)), .1) }, ...iz.chiziq, ...suvOsti].filter(q => q.s.length) as Chizgi[], daraxt: terak(hovlida),
    });
  }

  /* ---------- 4. binolar ---------- */
  if (hajmlar.length) {
    const jins = (f: (b: Building) => boolean): number => binolar.filter(f).length, uy = binolar.filter(b => b.use !== 'mtm' && b.use !== 'maktab' && b.gen?.kind !== 'stilobat'), seksiya = uy.length > 0 && uy.every(b => /^(oddiy|burchak|arka|minora|qator)$/.test(b.gen?.kind ?? ''));
    const son: [number, string][] = [[uy.length, seksiya ? '{n} ta seksiya' : '{n} ta bino'], [jins(b => b.use === 'mtm'), '{n} ta bogʻcha'], [jins(b => b.use === 'maktab'), '{n} ta maktab']], gfa = Math.round(binolar.reduce((t, b) => t + buildingGfa(doc.settings, b, L(b.footprint)), 0));
    qosh('bino', 'Binolar', [son.filter(x => x[0]).map(x => dona(...x)).join(', '), gfa ? tr(`${fmt(gfa)} m²`) : ''], { yuza: yol.length ? [{ rang: 'arvoh', z: .02, p: yol }] : [], bino: hajmlar });
  }
  return { nom: doc.name, site, qatlamlar: varaq };
}

/* ---------- mavjud holat: yer foydalanish, suv, temir yoʻl, elektr liniyasi ---------- */
const BOG = /(^|\s)(bogʻ(?!cha)|сад|garden|orchard)/i, UZUM = /uzum|виноград|vineyard/i, EKIN = /ekin|paxta|bugʻdoy|farmland/i;
const nomi = (l: Limit): string => l.obj && OBJ_BY[l.obj] ? tr(OBJ_BY[l.obj].t).split(',')[0] : l.kind === 'suv' ? tr(SUV_NAMES[l.suv?.t ?? 'daryo']).split(/[,(]/)[0].trim() : l.kind === 'boshqa' && l.name ? tr(l.name) : tr(LIMIT_NAMES[l.kind]);

function mavjudHolat(limits: Limit[], G: (r: LngLat[]) => XY[], site: XY[][], kes: (p: P) => P): Pick<Qatlam, 'yuza' | 'chiziq'> & { mayda: Daraxt[]; sonlar: string[]; /** loyihadan keyin ham ochiq qoladigan suv */ ochiq: P } {
  const xs = site[0].map(p => p[0]), ys = site[0].map(p => p[1]), e = 30, x0 = Math.min(...xs) - e, x1 = Math.max(...xs) + e, y0 = Math.min(...ys) - e, y1 = Math.max(...ys) + e, atrof: XY[][] = [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]];
  const maydon = new Map<string, number>(), uzun = new Map<string, number>(), yoz = (m: Map<string, number>, l: Limit, v: number): void => { const n = nomi(l); m.set(n, (m.get(n) ?? 0) + v); };
  const bog: P = [], uzum: P = [], ekin: P = [], boshqa: P = [], suv: P = [], qirgoq: P = [], ochiq: P = [], elu: Kesma[] = [], temir: Kesma[] = [];
  const birlash = (p: P): P => p.length > 1 ? och(safeUnion(mp(p))) : p;
  for (const l of limits) {
    if (l.elu === 'demontaj') continue;
    if (l.axis && l.axis.length > 1) {   // chiziqli obyekt: uchastka ichida kamida 5 m boʻlsa
      const o = G(l.axis), ich = clipLineToRings(o, site), m = ich.reduce((s, q) => s + uzunlik(q), 0); if (m < 5) continue;
      yoz(uzun, l, m);
      if (l.kind === 'suv') { const en = suvEn(l) / 2, yaqin = clipLineToRings(o, atrof), S = yaqin.flatMap(q => och(bufferLocal(q, en, false))); suv.push(...S); qirgoq.push(...yaqin.flatMap(q => och(bufferLocal(q, en + 2.6, false)))); if (isActive(l) && !l.suv?.yopiq) ochiq.push(...S); }
      else (l.kind === 'temiryol' ? temir : elu).push(...ich.flatMap(q => kesmalar(q, .3)));
    } else if (l.rings?.[0] && l.rings[0].length > 2) {
      const p = kes([l.rings.map(G)]), a = jami(p); if (a < 20) continue;
      yoz(maydon, l, a); const nom = l.name ?? '';
      if (l.kind === 'suv') { suv.push(...p); if (isActive(l) && !l.suv?.yopiq) ochiq.push(...p); }
      else (l.kind !== 'boshqa' ? boshqa : BOG.test(nom) ? bog : UZUM.test(nom) ? uzum : EKIN.test(nom) ? ekin : boshqa).push(...p);
    }
  }
  const S = kes(birlash(suv)), Q = kes(birlash(qirgoq)), O = kes(birlash(ochiq)), deg = -17, a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  // bogʻ — daraxtlar toʻri (juda katta bogʻda siyrakroq), ekin va uzumzor — egatlar; kanal qirgʻogʻiga chiqmaydi
  const mayda: Daraxt[] = [], suvda = (p: XY, m: number): boolean => Q.some(r => pointIn(p, r) || chetgacha(p, r) < m);
  for (const r of bog) {
    const h = r[0], d = Math.max(8.4, Math.sqrt(polyArea(r) / 900)), R = Math.max(...h.map(p => Math.hypot(p[0], p[1]))), n = Math.ceil(R / d) + 1;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const v = i * d, w = j * d + (i % 2 ? d / 2 : 0), p: XY = [v * ca - w * sa, v * sa + w * ca]; if (pointIn(p, r) && chetgacha(p, r) > 3.2 && !suvda(p, 2)) mayda.push([p[0], p[1], 1.55, 2.25]); }
  }
  const qator = (p: P, qadam: number): Kesma[] => p.flatMap(r => hatchSegs(amal('difference', [r], Q), Math.max(qadam, Math.sqrt(polyArea(r)) / 50), deg)).flatMap(([p, q]): Kesma[] => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 6.4) return []; const t = 1.2 / l, d: XY = [(q[0] - p[0]) * t, (q[1] - p[1]) * t]; return [[p[0] + d[0], p[1] + d[1], .06, q[0] - d[0], q[1] - d[1], .06]]; });
  const yuza: Yuza[] = ([['bog', .02, [...bog, ...uzum]], ['ekin', .02, ekin], ['xojalik', .04, boshqa], ['qirgoq', .07, Q], ['suv', .1, S]] as [RangNom, number, P][]).filter(q => q[2].length).map(([rang, z, p]) => ({ rang, z, p }));
  const chiziq: Chizgi[] = ([['egat', .7, qator(ekin, 4.6)], ['bargS', .9, qator(uzum, 5)], ['xira', .7, halqa(boshqa, .1)], ['siyoh', 1.2, temir]] as [RangNom, number, Kesma[]][]).filter(q => q[2].length).map(([rang, w, s]) => ({ rang, w, s }));
  if (elu.length) chiziq.push({ rang: 'xira', w: 1, uzuq: [7, 4], s: elu });
  const tartib = (m: Map<string, number>, f: (v: number) => string): string[] => [...m].sort((p, q) => q[1] - p[1]).map(([n, v]) => `${n} ${f(v)}`);
  return { yuza, chiziq, mayda, ochiq: O, sonlar: [...tartib(maydon, yuzaSon), ...tartib(uzun, metr)] };
}
